import fs from 'fs';

const COOLDOWN_FILE = '/tmp/uquiz_gemini_model_cooldowns.json';
const memoryCooldowns = new Map<string, number>();

function loadCooldownsFromDisk() {
  try {
    if (!fs.existsSync(COOLDOWN_FILE)) return;
    const raw = fs.readFileSync(COOLDOWN_FILE, 'utf8');
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    for (const [model, until] of Object.entries(parsed)) {
      if (typeof until === 'number' && until > now) {
        const existing = memoryCooldowns.get(model) || 0;
        if (until > existing) {
          memoryCooldowns.set(model, until);
        }
      }
    }
  } catch {
    // Ignore read-only / tmp FS issues
  }
}

function saveCooldownsToDisk() {
  try {
    const now = Date.now();
    const out: Record<string, number> = {};
    for (const [model, until] of memoryCooldowns.entries()) {
      if (until > now) {
        out[model] = until;
      }
    }
    fs.writeFileSync(COOLDOWN_FILE, JSON.stringify(out), 'utf8');
  } catch {
    // Ignore read-only / tmp FS issues
  }
}

export function isRateLimitError(err: any): boolean {
  const status = Number(err?.status || err?.code || err?.response?.status || 0);
  if (status === 429) return true;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('rate-limit') ||
    msg.includes('rate limit')
  );
}

export function isDailyQuotaError(err: any): boolean {
  if (!isRateLimitError(err)) return false;
  const msg = String(err?.message || err || '').toLowerCase();
  if (
    msg.includes('perday') ||
    msg.includes('per day') ||
    msg.includes('free_tier_requests') ||
    msg.includes('generaterequestsperday')
  ) {
    return true;
  }
  const delayMatch = msg.match(/"retrydelay"\s*:\s*"(\d+)s"/i) || msg.match(/retry in\s+(\d+)h/i);
  if (delayMatch) {
    const num = Number(delayMatch[1]);
    if (/retry in\s+\d+h/i.test(delayMatch[0]) || num >= 120) {
      return true;
    }
  }
  return false;
}

export function isTransientDemandError(err: any): boolean {
  if (isDailyQuotaError(err)) return false; // Never retry immediately on daily quota exhaustion
  const status = Number(err?.status || err?.code || err?.response?.status || 0);
  if ([429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('temporarily') ||
    msg.includes('timeout')
  );
}

function parseCooldownMs(err: any): number {
  const msg = String(err?.message || err || '');
  const secondsMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (secondsMatch) {
    const secs = Number(secondsMatch[1]);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(secs * 1000, 12 * 60 * 60 * 1000);
    }
  }
  if (isDailyQuotaError(err)) {
    return 60 * 60 * 1000; // 1 hour default cooldown when daily quota exhausted
  }
  if (isRateLimitError(err)) {
    return 60 * 1000; // 60s cooldown on short RPM rate limits
  }
  return 0;
}

export function markModelRateLimited(modelName: string, err: any): void {
  if (!isRateLimitError(err)) return;
  const cooldownMs = parseCooldownMs(err);
  if (cooldownMs <= 0) return;
  const until = Date.now() + cooldownMs;
  const current = memoryCooldowns.get(modelName) || 0;
  if (until > current) {
    memoryCooldowns.set(modelName, until);
    saveCooldownsToDisk();
  }
}

export function isModelInCooldown(modelName: string): boolean {
  loadCooldownsFromDisk();
  const until = memoryCooldowns.get(modelName);
  if (!until) return false;
  if (Date.now() >= until) {
    memoryCooldowns.delete(modelName);
    return false;
  }
  return true;
}

/**
 * Returns candidate models prioritizing models that are NOT currently in quota cooldown.
 * If all models are in cooldown, moves the one with the earliest expiry first so errors
 * still surface naturally when quotas are genuinely exhausted across all models.
 */
export function getOrderedCandidateModels(preferredModels: readonly string[]): string[] {
  loadCooldownsFromDisk();
  const now = Date.now();
  const available: string[] = [];
  const cooledDown: { model: string; until: number }[] = [];

  for (const model of preferredModels) {
    const until = memoryCooldowns.get(model) || 0;
    if (until > now) {
      cooledDown.push({ model, until });
    } else {
      memoryCooldowns.delete(model);
      available.push(model);
    }
  }

  if (available.length > 0) {
    // Also append cooledDown fallback at the end only if needed? Better: only try available first,
    // and only fall back to earliest-expiry cooled model if nothing in `available` worked.
    cooledDown.sort((a, b) => a.until - b.until);
    return [...available, ...cooledDown.map((c) => c.model)];
  }

  cooledDown.sort((a, b) => a.until - b.until);
  return cooledDown.length > 0 ? [cooledDown[0].model] : [...preferredModels];
}
