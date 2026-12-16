import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Heart,
  Shield,
  Sword,
  Coins,
  Gem,
  Bomb,
  Snowflake,
  Magnet,
  Package,
  Bot,
  AlertTriangle,
  Crown,
  Volume2,
  VolumeX,
  RotateCcw,
  HelpCircle,
  Zap,
  Compass,
  Trophy,
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Flame,
} from 'lucide-react';
import { gameAudio, isGameAudioMuted, setGameAudioMuted } from '../services/gameAudio';
import { triggerHaptic } from '../services/haptics';

type TileKind =
  | 'player'
  | 'coin'
  | 'gem'
  | 'medkit'
  | 'shield'
  | 'blade'
  | 'bomb'
  | 'cryo'
  | 'magnet'
  | 'crate'
  | 'portal'
  | 'bot'
  | 'fuse_bot'
  | 'spike'
  | 'boss';

interface BoardTile {
  uid: number;
  kind: TileKind;
  value: number;
  timer?: number;
  maxTimer?: number;
}

type MutatorId = 'balanced' | 'overcharge' | 'crossfire' | 'cryo' | 'countdown' | 'treasure';

interface MutatorInfo {
  id: MutatorId;
  name: string;
  rule: string;
  accentClass: string;
}

const MUTATORS: Record<MutatorId, MutatorInfo> = {
  balanced: {
    id: 'balanced',
    name: 'Open Sector',
    rule: 'Standard tiles, bombs, and bots.',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
  },
  overcharge: {
    id: 'overcharge',
    name: 'Overcharge Surge',
    rule: 'Extra Gems & Bombs; blasts drop coins.',
    accentClass: 'text-amber-700 dark:text-amber-400',
  },
  crossfire: {
    id: 'crossfire',
    name: 'Crossfire Grid',
    rule: 'Laser lines lock for 1 turn before firing.',
    accentClass: 'text-rose-700 dark:text-rose-400',
  },
  cryo: {
    id: 'cryo',
    name: 'Cryo Vault',
    rule: 'Tougher bots, +50% points & frequent freezes.',
    accentClass: 'text-cyan-700 dark:text-cyan-400',
  },
  countdown: {
    id: 'countdown',
    name: 'Countdown Rush',
    rule: 'Fuse bots tick fast — clear them for combo bursts.',
    accentClass: 'text-orange-700 dark:text-orange-400',
  },
  treasure: {
    id: 'treasure',
    name: 'Treasure Vault',
    rule: 'Crates, Magnets, and bonus coins flood the grid.',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
  },
};

type UpgradeId =
  | 'plating'
  | 'kinetic'
  | 'blast3x3'
  | 'vampire'
  | 'magnetism'
  | 'blade_edge'
  | 'diagonal'
  | 'cryo_core';

interface UpgradeOption {
  id: UpgradeId;
  name: string;
  description: string;
  tag: string;
}

const ALL_UPGRADES: UpgradeOption[] = [
  {
    id: 'plating',
    name: 'Hull Plating',
    description: '+2 Max HP and heal 1 HP immediately.',
    tag: 'Vitality',
  },
  {
    id: 'kinetic',
    name: 'Kinetic Barrier',
    description: 'Gain +1 Shield now and at every new wave.',
    tag: 'Defense',
  },
  {
    id: 'blast3x3',
    name: 'Wide Blast',
    description: 'Volt Bombs clear a full 3x3 area around them.',
    tag: 'Explosive',
  },
  {
    id: 'vampire',
    name: 'Energy Drain',
    description: 'Defeating any Bot restores +1 HP (or +1 Shield if full).',
    tag: 'Sustain',
  },
  {
    id: 'magnetism',
    name: 'Combo Boost',
    description: 'Coins & Gems give +40% points and hold Combo longer.',
    tag: 'Score',
  },
  {
    id: 'blade_edge',
    name: 'Blade Temper',
    description: 'Every Blade tile picked up grants +2 bonus ATK.',
    tag: 'Offense',
  },
  {
    id: 'diagonal',
    name: 'Diagonal Step',
    description: 'Move diagonally as well as up, down, left, and right.',
    tag: 'Mobility',
  },
  {
    id: 'cryo_core',
    name: 'Deep Freeze',
    description: 'Cryo Crystals freeze bots for +2 extra turns.',
    tag: 'Control',
  },
];

interface EmitterWarning {
  axis: 'row' | 'col';
  index: number;
  turnsLeft: number;
}

interface FloatingBadge {
  id: number;
  row: number;
  col: number;
  text: string;
  tone: 'emerald' | 'amber' | 'rose' | 'cyan';
}

interface PlayerStats {
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  frozenTurns: number;
}

const HIGH_SCORE_KEY = 'uquiz_grid_shift_highscore';
const BEST_WAVE_KEY = 'uquiz_grid_shift_bestwave';
const BOARD_SIZE = 4;
const MOVES_PER_WAVE = 14;

let nextTileUid = 100;
function makeUid(): number {
  nextTileUid += 1;
  return nextTileUid;
}

function readStoredNumber(key: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const val = Number(localStorage.getItem(key) || '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeStoredNumber(key: string, value: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, String(Math.max(0, Math.floor(value))));
  } catch {
    // ignore storage quota errors
  }
}

function spawnTile(
  wave: number,
  mutator: MutatorId,
  forceSafe = false
): BoardTile {
  const scale = Math.max(0, wave - 1);
  const roll = Math.random();

  if (forceSafe) {
    if (roll < 0.50) return { uid: makeUid(), kind: 'coin', value: 15 + scale * 6 };
    if (roll < 0.70) return { uid: makeUid(), kind: 'medkit', value: 1 + Math.floor(scale / 5) };
    if (roll < 0.85) return { uid: makeUid(), kind: 'shield', value: 1 + Math.floor(scale / 4) };
    return { uid: makeUid(), kind: 'blade', value: 2 + Math.floor(scale / 3) };
  }

  // Weighted procedural tables tailored per mutator with escalating tactical pressure
  const botWeight = Math.min(
    0.56,
    (mutator === 'treasure'
      ? 0.30
      : mutator === 'overcharge'
      ? 0.40
      : mutator === 'countdown'
      ? 0.48
      : 0.42) + scale * 0.025
  );

  const coinWeight =
    mutator === 'treasure'
      ? 0.25
      : mutator === 'overcharge'
      ? 0.20
      : 0.17;

  const bombWeight = mutator === 'overcharge' ? 0.12 : 0.07;
  const cryoWeight = mutator === 'cryo' ? 0.09 : 0.035;
  const crateWeight = mutator === 'treasure' ? 0.10 : 0.05;
  const magnetWeight = mutator === 'treasure' ? 0.05 : 0.025;
  const portalWeight = wave >= 2 ? 0.025 : 0.01;

  let cursor = coinWeight;
  if (roll < cursor) {
    if (Math.random() < (mutator === 'overcharge' ? 0.42 : 0.22)) {
      return { uid: makeUid(), kind: 'gem', value: 65 + scale * 15 };
    }
    return { uid: makeUid(), kind: 'coin', value: 20 + scale * 8 };
  }

  cursor += botWeight;
  if (roll < cursor) {
    const enemyRoll = Math.random();
    const cryoArmor = mutator === 'cryo' ? 2 : 0;
    const baseHp =
      2 +
      Math.floor(Math.random() * Math.min(5, 2 + wave)) +
      Math.floor(scale * 0.9) +
      cryoArmor;

    if (enemyRoll < (mutator === 'countdown' ? 0.45 : 0.24)) {
      const fuse = mutator === 'countdown' ? 2 : 3;
      return {
        uid: makeUid(),
        kind: 'fuse_bot',
        value: Math.max(2, baseHp - 1),
        timer: fuse,
        maxTimer: fuse,
      };
    }
    if (enemyRoll < 0.38) {
      return {
        uid: makeUid(),
        kind: 'spike',
        value: 2 + Math.floor(scale * 0.7),
      };
    }
    return {
      uid: makeUid(),
      kind: 'bot',
      value: baseHp,
    };
  }

  cursor += bombWeight;
  if (roll < cursor) {
    return { uid: makeUid(), kind: 'bomb', value: 4 + scale * 2 };
  }

  cursor += cryoWeight;
  if (roll < cursor) {
    return { uid: makeUid(), kind: 'cryo', value: 3 };
  }

  cursor += crateWeight;
  if (roll < cursor) {
    return { uid: makeUid(), kind: 'crate', value: 50 + scale * 15 };
  }

  cursor += magnetWeight;
  if (roll < cursor) {
    return { uid: makeUid(), kind: 'magnet', value: 1 };
  }

  cursor += portalWeight;
  if (roll < cursor) {
    return { uid: makeUid(), kind: 'portal', value: 1 };
  }

  // Scarcer sustain: 50% Blade, 25% Shield, 25% Medkit
  const utilRoll = Math.random();
  if (utilRoll < 0.25) {
    return { uid: makeUid(), kind: 'medkit', value: 1 + Math.floor(scale / 4) };
  }
  if (utilRoll < 0.50) {
    return { uid: makeUid(), kind: 'shield', value: 1 + Math.floor(scale / 3) };
  }
  return { uid: makeUid(), kind: 'blade', value: 2 + Math.floor(scale / 2) };
}

function createInitialBoard(wave = 1, mutator: MutatorId = 'balanced'): {
  grid: BoardTile[][];
  playerPos: { r: number; c: number };
} {
  const startR = 1;
  const startC = 1;
  const grid: BoardTile[][] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    const row: BoardTile[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (r === startR && c === startC) {
        row.push({ uid: makeUid(), kind: 'player', value: 1 });
      } else {
        row.push(spawnTile(wave, mutator, false));
      }
    }
    grid.push(row);
  }

  // Controlled opening: one coin, one modest blade, one bot nearby
  grid[startR][startC + 1] = { uid: makeUid(), kind: 'coin', value: 20 };
  grid[startR + 1][startC] = { uid: makeUid(), kind: 'blade', value: 3 };
  grid[startR - 1][startC] = { uid: makeUid(), kind: 'bot', value: 3 };

  return { grid, playerPos: { r: startR, c: startC } };
}

function pickUpgradeChoices(ownedCounts: Partial<Record<UpgradeId, number>>): UpgradeOption[] {
  const pool = ALL_UPGRADES.filter((u) => {
    if (u.id === 'diagonal' && (ownedCounts.diagonal || 0) >= 1) return false;
    if (u.id === 'blast3x3' && (ownedCounts.blast3x3 || 0) >= 1) return false;
    return true;
  });
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}

export const InfiniteGridGame: React.FC = () => {
  const initialSetup = useRef(createInitialBoard(1, 'balanced'));

  const [grid, setGrid] = useState<BoardTile[][]>(() => initialSetup.current.grid);
  const [playerPos, setPlayerPos] = useState<{ r: number; c: number }>(() => initialSetup.current.playerPos);
  const [stats, setStats] = useState<PlayerStats>({
    hp: 6,
    maxHp: 6,
    shield: 1,
    atk: 2,
    frozenTurns: 0,
  });

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => readStoredNumber(HIGH_SCORE_KEY));
  const [bestWave, setBestWave] = useState<number>(() => Math.max(1, readStoredNumber(BEST_WAVE_KEY)));
  const [wave, setWave] = useState(1);
  const [waveMoves, setWaveMoves] = useState(0);
  const [totalMoves, setTotalMoves] = useState(0);
  const [combo, setCombo] = useState(1);
  const [comboDecay, setComboDecay] = useState(0);
  const [mutator, setMutator] = useState<MutatorId>('balanced');
  const [emitterWarning, setEmitterWarning] = useState<EmitterWarning | null>(null);

  const [upgrades, setUpgrades] = useState<Partial<Record<UpgradeId, number>>>({});
  const [upgradeChoices, setUpgradeChoices] = useState<UpgradeOption[] | null>(null);
  const [gameOver, setGameOver] = useState(false);

  const [muted, setMuted] = useState<boolean>(() => isGameAudioMuted());
  const [showHelp, setShowHelp] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [lastEventText, setLastEventText] = useState('Step onto adjacent tiles to collect gear, chain bombs, and clear waves.');
  const [badges, setBadges] = useState<FloatingBadge[]>([]);

  const badgeIdRef = useRef(1);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el) return;
    const preventTouchScroll = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => {
      el.removeEventListener('touchmove', preventTouchScroll);
    };
  }, []);

  const addBadge = useCallback(
    (row: number, col: number, text: string, tone: FloatingBadge['tone']) => {
      const id = badgeIdRef.current++;
      setBadges((prev) => [...prev.slice(-6), { id, row, col, text, tone }]);
      setTimeout(() => {
        setBadges((prev) => prev.filter((b) => b.id !== id));
      }, 850);
    },
    []
  );

  const triggerShake = useCallback(() => {
    setBoardShake(true);
    setTimeout(() => setBoardShake(false), 240);
  }, []);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      writeStoredNumber(HIGH_SCORE_KEY, score);
    }
  }, [score, highScore]);

  useEffect(() => {
    if (wave > bestWave) {
      setBestWave(wave);
      writeStoredNumber(BEST_WAVE_KEY, wave);
    }
  }, [wave, bestWave]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setGameAudioMuted(next);
    triggerHaptic('selection');
    if (!next) {
      gameAudio.collect(2);
    }
  };

  const handleRestart = useCallback(() => {
    const fresh = createInitialBoard(1, 'balanced');
    setGrid(fresh.grid);
    setPlayerPos(fresh.playerPos);
    setStats({
      hp: 6,
      maxHp: 6,
      shield: 1,
      atk: 2,
      frozenTurns: 0,
    });
    setScore(0);
    setWave(1);
    setWaveMoves(0);
    setTotalMoves(0);
    setCombo(1);
    setComboDecay(0);
    setMutator('balanced');
    setEmitterWarning(null);
    setUpgrades({});
    setUpgradeChoices(null);
    setGameOver(false);
    setBadges([]);
    setLastEventText('New run started. Build your combo and unlock wave upgrades.');
    triggerHaptic('selection');
    gameAudio.step();
  }, []);

  const canStepTo = useCallback(
    (targetR: number, targetC: number): boolean => {
      if (gameOver || upgradeChoices) return false;
      if (targetR < 0 || targetR >= BOARD_SIZE || targetC < 0 || targetC >= BOARD_SIZE) {
        return false;
      }
      const dr = Math.abs(targetR - playerPos.r);
      const dc = Math.abs(targetC - playerPos.c);
      if (dr === 0 && dc === 0) return false;
      const allowDiag = (upgrades.diagonal || 0) >= 1;
      if (allowDiag) {
        return dr <= 1 && dc <= 1;
      }
      return dr + dc === 1;
    },
    [gameOver, upgradeChoices, playerPos, upgrades.diagonal]
  );

  const handleStep = useCallback(
    (targetR: number, targetC: number) => {
      if (!canStepTo(targetR, targetC)) return;

      // Deep clone grid for pure update
      const nextGrid: BoardTile[][] = grid.map((row) => row.map((cell) => ({ ...cell })));
      let nextStats: PlayerStats = { ...stats };
      let nextScore = score;
      let nextCombo = combo;
      let nextComboDecay = comboDecay;
      let scoredThisTurn = false;
      let bossDefeated = false;
      let eventLog = '';

      const curR = playerPos.r;
      const curC = playerPos.c;
      const dr = targetR - curR;
      const dc = targetC - curC;

      const scoreMult = 1 + (upgrades.magnetism || 0) * 0.4;
      const awardPoints = (base: number, bumpCombo = false) => {
        if (bumpCombo) {
          nextCombo = Math.min(8, nextCombo + 1);
        }
        const pts = Math.round(base * nextCombo * scoreMult);
        nextScore += pts;
        scoredThisTurn = true;
        nextComboDecay = 0;
        return pts;
      };

      const applyDamage = (rawDmg: number, r: number, c: number) => {
        if (rawDmg <= 0) return;
        let rem = rawDmg;
        if (nextStats.shield > 0) {
          const absorbed = Math.min(nextStats.shield, rem);
          nextStats.shield -= absorbed;
          rem -= absorbed;
        }
        if (rem > 0) {
          nextStats.hp = Math.max(0, nextStats.hp - rem);
          addBadge(r, c, `-${rem} HP`, 'rose');
          triggerShake();
          triggerHaptic('warning');
          gameAudio.hurt();
        } else {
          addBadge(r, c, 'BLOCKED', 'cyan');
          triggerHaptic('selection');
          gameAudio.shield();
        }
        nextCombo = 1;
      };

      const explodeAt = (centerR: number, centerC: number, visited: Set<string>) => {
        const key = `${centerR},${centerC}`;
        if (visited.has(key)) return;
        visited.add(key);

        const isWide = (upgrades.blast3x3 || 0) >= 1;
        const deltas: [number, number][] = isWide
          ? [
              [-1, -1], [-1, 0], [-1, 1],
              [0, -1], [0, 0], [0, 1],
              [1, -1], [1, 0], [1, 1],
            ]
          : [
              [-1, 0], [1, 0], [0, -1], [0, 1], [0, 0],
            ];

        for (const [er, ec] of deltas) {
          const nr = centerR + er;
          const nc = centerC + ec;
          if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
          if (nr === targetR && nc === targetC) continue;

          const cell = nextGrid[nr][nc];
          if (cell.kind === 'bomb') {
            nextGrid[nr][nc] = spawnTile(wave, mutator, false);
            explodeAt(nr, nc, visited);
          } else if (
            cell.kind === 'bot' ||
            cell.kind === 'fuse_bot' ||
            cell.kind === 'spike' ||
            cell.kind === 'boss' ||
            cell.kind === 'crate'
          ) {
            if (cell.kind === 'boss') {
              const newBossHp = cell.value - 4;
              if (newBossHp > 0) {
                nextGrid[nr][nc] = { ...cell, value: newBossHp };
                addBadge(nr, nc, '-4 BOSS', 'amber');
                continue;
              }
              bossDefeated = true;
            }
            const pts = awardPoints(cell.kind === 'boss' ? 180 : 45, true);
            addBadge(nr, nc, `+${pts}`, 'amber');
            nextGrid[nr][nc] =
              mutator === 'overcharge'
                ? { uid: makeUid(), kind: 'coin', value: 20 + wave * 4 }
                : spawnTile(wave, mutator, false);
          }
        }
      };

      const targetTile = nextGrid[targetR][targetC];
      let finalPlayerR = targetR;
      let finalPlayerC = targetC;
      let warped = false;

      switch (targetTile.kind) {
        case 'coin': {
          const pts = awardPoints(targetTile.value, true);
          addBadge(targetR, targetC, `+${pts}`, 'amber');
          gameAudio.collect(nextCombo);
          triggerHaptic('selection');
          eventLog = `Collected coin for +${pts} pts (Combo x${nextCombo}).`;
          break;
        }
        case 'gem': {
          nextCombo = Math.min(8, nextCombo + 1);
          const pts = awardPoints(targetTile.value, false);
          addBadge(targetR, targetC, `+${pts} GEM`, 'emerald');
          gameAudio.collect(nextCombo);
          triggerHaptic('success');
          eventLog = `Prism Gem! Combo jumped to x${nextCombo} (+${pts} pts).`;
          break;
        }
        case 'medkit': {
          const missing = nextStats.maxHp - nextStats.hp;
          if (missing > 0) {
            const gained = Math.min(missing, targetTile.value);
            nextStats.hp += gained;
            addBadge(targetR, targetC, `+${gained} HP`, 'emerald');
            eventLog = `Repaired +${gained} HP.`;
          } else {
            const pts = awardPoints(65, false);
            addBadge(targetR, targetC, `+${pts} FULL`, 'emerald');
            eventLog = `Full HP bonus: +${pts} pts.`;
          }
          gameAudio.heal();
          triggerHaptic('selection');
          break;
        }
        case 'shield': {
          const bonus = targetTile.value;
          nextStats.shield = Math.min(8, nextStats.shield + bonus);
          addBadge(targetR, targetC, `+${bonus} SHD`, 'cyan');
          gameAudio.shield();
          triggerHaptic('selection');
          eventLog = `Shield charged (+${bonus} Shield).`;
          break;
        }
        case 'blade': {
          const gainedAtk = targetTile.value + (upgrades.blade_edge || 0) * 2;
          nextStats.atk += gainedAtk;
          addBadge(targetR, targetC, `+${gainedAtk} ATK`, 'amber');
          gameAudio.blade();
          triggerHaptic('selection');
          eventLog = `Armed Blade (+${gainedAtk} ATK).`;
          break;
        }
        case 'bomb': {
          explodeAt(targetR, targetC, new Set<string>());
          const pts = awardPoints(40, false);
          addBadge(targetR, targetC, `BLAST +${pts}`, 'amber');
          triggerShake();
          gameAudio.bomb();
          triggerHaptic('success');
          eventLog = upgrades.blast3x3 ? 'Wide 3x3 Volt Blast cleared nearby hazards!' : 'Volt Blast cleared surrounding lanes!';
          break;
        }
        case 'cryo': {
          const turns = targetTile.value + (upgrades.cryo_core || 0) * 2;
          nextStats.frozenTurns += turns;
          for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
              const cell = nextGrid[r][c];
              if (cell.kind === 'bot' || cell.kind === 'fuse_bot' || cell.kind === 'boss') {
                nextGrid[r][c] = {
                  ...cell,
                  value: Math.max(1, Math.ceil(cell.value / 2)),
                };
              }
            }
          }
          const pts = awardPoints(35, false);
          addBadge(targetR, targetC, `FREEZE ${turns}T`, 'cyan');
          gameAudio.freeze();
          triggerHaptic('selection');
          eventLog = `Cryo Freeze active for ${turns} turns (+${pts} pts). Enemy HP halved!`;
          break;
        }
        case 'magnet': {
          let pulled = 0;
          let ptsSum = 0;
          for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
              if (r === targetR && c === targetC) continue;
              if (r === curR && c === curC) continue;
              const cell = nextGrid[r][c];
              if (cell.kind === 'coin' || cell.kind === 'gem') {
                const pts = awardPoints(cell.value, true);
                ptsSum += pts;
                pulled += 1;
                nextGrid[r][c] = spawnTile(wave, mutator, false);
              } else if (cell.kind === 'shield') {
                nextStats.shield = Math.min(8, nextStats.shield + cell.value);
                pulled += 1;
                nextGrid[r][c] = spawnTile(wave, mutator, false);
              } else if (cell.kind === 'medkit') {
                const heal = Math.min(nextStats.maxHp - nextStats.hp, cell.value);
                if (heal > 0) nextStats.hp += heal;
                else ptsSum += awardPoints(40, false);
                pulled += 1;
                nextGrid[r][c] = spawnTile(wave, mutator, false);
              }
            }
          }
          const basePts = awardPoints(30, false);
          addBadge(targetR, targetC, pulled > 0 ? `PULLED ${pulled}!` : `+${basePts}`, 'cyan');
          gameAudio.collect(nextCombo);
          triggerHaptic('success');
          eventLog =
            pulled > 0
              ? `Magnet swept ${pulled} resource tile${pulled === 1 ? '' : 's'} (+${ptsSum + basePts} pts)!`
              : `Magnet pulse (+${basePts} pts).`;
          break;
        }
        case 'crate': {
          const lootRoll = Math.random();
          if (lootRoll < 0.20) {
            const trapDmg = 2 + Math.floor(wave / 3);
            applyDamage(trapDmg, targetR, targetC);
            addBadge(targetR, targetC, 'TRAP!', 'rose');
            eventLog = `Vault Crate triggered a shock trap (-${trapDmg} impact)!`;
          } else if (lootRoll < 0.50) {
            const pts = awardPoints(90 + wave * 15, true);
            addBadge(targetR, targetC, `+${pts} LOOT`, 'amber');
            eventLog = `Vault Crate opened: Jackpot +${pts} pts!`;
            gameAudio.collect(nextCombo);
            triggerHaptic('success');
          } else if (lootRoll < 0.75) {
            const atkAdd = 3 + (upgrades.blade_edge || 0) * 2;
            nextStats.atk += atkAdd;
            addBadge(targetR, targetC, `+${atkAdd} ATK`, 'amber');
            eventLog = `Vault Crate yielded a +${atkAdd} ATK Blade!`;
            gameAudio.collect(nextCombo);
            triggerHaptic('success');
          } else if (lootRoll < 0.90) {
            nextStats.shield = Math.min(8, nextStats.shield + 2);
            nextStats.hp = Math.min(nextStats.maxHp, nextStats.hp + 1);
            addBadge(targetR, targetC, '+1 HP +2 SHD', 'emerald');
            eventLog = 'Vault Crate restored +1 HP and +2 Shield!';
            gameAudio.collect(nextCombo);
            triggerHaptic('success');
          } else {
            explodeAt(targetR, targetC, new Set<string>());
            const pts = awardPoints(60, true);
            addBadge(targetR, targetC, `NOVA +${pts}`, 'amber');
            eventLog = 'Vault Crate unleashed an Overload Shockwave!';
            gameAudio.collect(nextCombo);
            triggerHaptic('success');
          }
          break;
        }
        case 'portal': {
          const destR = BOARD_SIZE - 1 - targetR;
          const destC = BOARD_SIZE - 1 - targetC;
          finalPlayerR = destR;
          finalPlayerC = destC;
          warped = true;

          // Shockwave at destination deals 2 impact to adjacent bots/mines
          for (const [er, ec] of [
            [0, 0],
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ] as [number, number][]) {
            const nr = destR + er;
            const nc = destC + ec;
            if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
            if (nr === curR && nc === curC) continue;
            const dCell = nextGrid[nr][nc];
            if (dCell.kind === 'bot' || dCell.kind === 'fuse_bot' || dCell.kind === 'spike') {
              const rem = dCell.value - 2;
              if (rem <= 0) {
                nextGrid[nr][nc] = { uid: makeUid(), kind: 'coin', value: 25 + wave * 4 };
              } else {
                nextGrid[nr][nc] = { ...dCell, value: rem };
                addBadge(nr, nc, '-2', 'cyan');
              }
            }
          }
          const pts = awardPoints(40, false);
          addBadge(destR, destC, `WARP +${pts}`, 'cyan');
          gameAudio.warp();
          triggerHaptic('success');
          eventLog = 'Warped across the arena and shocked nearby threats (-2)!';
          break;
        }
        case 'spike': {
          const dmg = targetTile.value;
          applyDamage(dmg, targetR, targetC);
          eventLog = `Triggered a Thorn Mine (-${dmg} impact).`;
          break;
        }
        case 'bot':
        case 'fuse_bot':
        case 'boss': {
          const enemyHp = targetTile.value;
          const cryoBonus = mutator === 'cryo' ? 1.5 : 1;
          if (nextStats.atk >= enemyHp) {
            nextStats.atk -= enemyHp;
            const rawPts = targetTile.kind === 'boss' ? 220 + wave * 35 : targetTile.kind === 'fuse_bot' ? 75 : 55;
            const pts = awardPoints(Math.round(rawPts * cryoBonus), true);
            if ((upgrades.vampire || 0) >= 1) {
              if (nextStats.hp < nextStats.maxHp) {
                nextStats.hp += 1;
              } else {
                nextStats.shield = Math.min(8, nextStats.shield + 1);
              }
            }
            if (targetTile.kind === 'boss') {
              bossDefeated = true;
            }
            addBadge(targetR, targetC, `+${pts}`, 'emerald');
            gameAudio.attack();
            triggerHaptic('selection');
            eventLog =
              targetTile.kind === 'boss'
                ? `Sector Boss defeated cleanly (+${pts} pts)!`
                : `Defeated ${targetTile.kind === 'fuse_bot' ? 'Fuse Bot' : 'Scout Bot'} (+${pts} pts).`;
          } else {
            const leftover = enemyHp - nextStats.atk;
            nextStats.atk = 0;
            applyDamage(leftover, targetR, targetC);
            if (nextStats.hp > 0) {
              const pts = awardPoints(targetTile.kind === 'boss' ? 140 : 35, false);
              if (targetTile.kind === 'boss') bossDefeated = true;
              eventLog = `Broke through enemy, taking ${leftover} impact (+${pts} pts).`;
            } else {
              eventLog = 'Defeated by enemy defense.';
            }
          }
          break;
        }
        default:
          gameAudio.step();
          triggerHaptic('navigate');
      }

      if (nextStats.hp <= 0) {
        setStats(nextStats);
        setScore(nextScore);
        setGameOver(true);
        setLastEventText('Core depleted! Start a new run to climb higher.');
        triggerHaptic('error');
        gameAudio.gameOver();
        return;
      }

      // Update player position & slide trailing tiles cleanly
      if (warped) {
        nextGrid[curR][curC] = spawnTile(wave, mutator, true);
        if (targetR !== finalPlayerR || targetC !== finalPlayerC) {
          nextGrid[targetR][targetC] = spawnTile(wave, mutator, false);
        }
        nextGrid[finalPlayerR][finalPlayerC] = { uid: makeUid(), kind: 'player', value: 1 };
      } else {
        nextGrid[finalPlayerR][finalPlayerC] = { uid: makeUid(), kind: 'player', value: 1 };
        let slideR = curR;
        let slideC = curC;
        while (true) {
          const backR = slideR - dr;
          const backC = slideC - dc;
          if (backR >= 0 && backR < BOARD_SIZE && backC >= 0 && backC < BOARD_SIZE) {
            nextGrid[slideR][slideC] = { ...nextGrid[backR][backC] };
            slideR = backR;
            slideC = backC;
          } else {
            nextGrid[slideR][slideC] = spawnTile(wave, mutator, false);
            break;
          }
        }
      }

      // Tick Laser Emitter if active
      let nextWarning: EmitterWarning | null = emitterWarning ? { ...emitterWarning } : null;
      const laserPlayerDmg = 3 + Math.floor((wave - 1) / 2);
      if (nextWarning) {
        nextWarning.turnsLeft -= 1;
        if (nextWarning.turnsLeft <= 0) {
          // Fire beam across row or column
          for (let i = 0; i < BOARD_SIZE; i++) {
            const rr = nextWarning.axis === 'row' ? nextWarning.index : i;
            const cc = nextWarning.axis === 'col' ? nextWarning.index : i;
            if (rr === finalPlayerR && cc === finalPlayerC) {
              applyDamage(laserPlayerDmg, rr, cc);
              eventLog = `Laser line hit your Core (-${laserPlayerDmg})! Watch dashed ZAP lanes.`;
            } else {
              const cell = nextGrid[rr][cc];
              if (cell.kind === 'bot' || cell.kind === 'fuse_bot' || cell.kind === 'spike' || cell.kind === 'boss') {
                const remHp = cell.value - 5;
                if (remHp <= 0) {
                  if (cell.kind === 'boss') bossDefeated = true;
                  const pts = awardPoints(50, false);
                  addBadge(rr, cc, `ZAP +${pts}`, 'amber');
                  nextGrid[rr][cc] = { uid: makeUid(), kind: 'coin', value: 20 + wave * 5 };
                } else {
                  nextGrid[rr][cc] = { ...cell, value: remHp };
                  addBadge(rr, cc, '-5 ZAP', 'amber');
                }
              }
            }
          }
          gameAudio.bomb();
          triggerShake();
          nextWarning = null;
        }
      }

      // Tick Fuse Bots, Boss Enrage, & Flanking Ambush unless Frozen
      const wasFrozen = nextStats.frozenTurns > 0;
      if (wasFrozen) {
        nextStats.frozenTurns -= 1;
      } else {
        for (let r = 0; r < BOARD_SIZE; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) {
            const cell = nextGrid[r][c];
            if (cell.kind === 'fuse_bot' && typeof cell.timer === 'number') {
              const nextT = cell.timer - 1;
              if (nextT <= 0) {
                // Fuse exploded on board
                const dist = Math.abs(r - finalPlayerR) + Math.abs(c - finalPlayerC);
                const blastDmg = dist <= 1 ? 4 : 2;
                applyDamage(blastDmg, finalPlayerR, finalPlayerC);
                addBadge(r, c, 'BOOM!', 'rose');
                nextGrid[r][c] = spawnTile(wave, mutator, false);
                eventLog = `A Fuse Bot detonated for ${blastDmg} shockwave impact!`;
              } else {
                nextGrid[r][c] = { ...cell, timer: nextT };
              }
            }
          }
        }

        // Boss Enrage every 3rd move while Boss stays alive
        if ((waveMoves + 1) % 3 === 0) {
          for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
              const cell = nextGrid[r][c];
              if (cell.kind === 'boss') {
                nextGrid[r][c] = { ...cell, value: cell.value + 1 };
                addBadge(r, c, '+1 RAGE', 'rose');
                if (!nextWarning) {
                  const axis: 'row' | 'col' = Math.random() < 0.5 ? 'row' : 'col';
                  const index = axis === 'row' ? finalPlayerR : finalPlayerC;
                  nextWarning = { axis, index, turnsLeft: 1 };
                }
              }
            }
          }
        }

        // Orthogonal Flanking Ambush if boxed in by 2+ enemies or adjacent to Boss
        let adjEnemyCount = 0;
        let hasAdjBoss = false;
        for (const [ar, ac] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as [number, number][]) {
          const nr = finalPlayerR + ar;
          const nc = finalPlayerC + ac;
          if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
          const adjCell = nextGrid[nr][nc];
          if (adjCell.kind === 'bot' || adjCell.kind === 'fuse_bot') {
            adjEnemyCount += 1;
          } else if (adjCell.kind === 'boss') {
            adjEnemyCount += 1;
            hasAdjBoss = true;
          }
        }

        if (hasAdjBoss || adjEnemyCount >= 2) {
          const ambushDmg = Math.min(3, Math.max(0, adjEnemyCount - 1) + (hasAdjBoss ? 1 : 0));
          if (ambushDmg > 0) {
            applyDamage(ambushDmg, finalPlayerR, finalPlayerC);
            addBadge(finalPlayerR, finalPlayerC, 'AMBUSH', 'rose');
            eventLog = hasAdjBoss
              ? `Boss struck from close range (-${ambushDmg} impact)!`
              : `Boxed in! ${adjEnemyCount} adjacent enemies ambushed (-${ambushDmg} impact).`;
          }
        }
      }

      if (nextStats.hp <= 0) {
        setGrid(nextGrid);
        setPlayerPos({ r: finalPlayerR, c: finalPlayerC });
        setStats(nextStats);
        setScore(nextScore);
        setGameOver(true);
        setLastEventText('Core depleted! Play again to beat your record.');
        triggerHaptic('error');
        gameAudio.gameOver();
        return;
      }

      // Combo decay window
      const maxDecayTurns = (upgrades.magnetism || 0) >= 1 ? 4 : 2;
      if (!scoredThisTurn) {
        nextComboDecay += 1;
        if (nextComboDecay > maxDecayTurns && nextCombo > 1) {
          nextCombo = Math.max(1, nextCombo - 1);
          nextComboDecay = 0;
        }
      }

      const nextWaveMoves = waveMoves + 1;
      const nextTotalMoves = totalMoves + 1;

      // Spawn Emitter telegraph periodically starting Wave 1
      const emitterCadence = mutator === 'crossfire' ? 3 : wave >= 3 ? 3 : 4;
      if (!nextWarning && nextWaveMoves % emitterCadence === 0) {
        const axis: 'row' | 'col' = Math.random() < 0.5 ? 'row' : 'col';
        const index = axis === 'row' ? finalPlayerR : finalPlayerC;
        nextWarning = { axis, index, turnsLeft: 1 };
      }

      // Spawn Sector Boss around move 10 of each wave if none present
      const hasBoss = nextGrid.some((row) => row.some((c) => c.kind === 'boss'));
      if (!bossDefeated && !hasBoss && nextWaveMoves === MOVES_PER_WAVE - 4) {
        // Pick farthest corner from player
        const corners = [
          [0, 0],
          [0, 3],
          [3, 0],
          [3, 3],
        ];
        corners.sort(
          (a, b) =>
            Math.abs(b[0] - finalPlayerR) +
            Math.abs(b[1] - finalPlayerC) -
            (Math.abs(a[0] - finalPlayerR) + Math.abs(a[1] - finalPlayerC))
        );
        const [br, bc] = corners[0];
        if (br !== finalPlayerR || bc !== finalPlayerC) {
          nextGrid[br][bc] = {
            uid: makeUid(),
            kind: 'boss',
            value: 8 + wave * 3,
          };
          addBadge(br, bc, 'BOSS!', 'rose');
          eventLog = 'Sector Boss entered! Defeat it to unlock the next wave.';
        }
      }

      const bossStillAlive = nextGrid.some((row) => row.some((c) => c.kind === 'boss'));

      // Advance Wave only when Boss is defeated, or 14 moves complete with no Boss on the board
      if (bossDefeated || (nextWaveMoves >= MOVES_PER_WAVE && !bossStillAlive)) {
        nextScore += 100 + wave * 35;
        setGrid(nextGrid);
        setPlayerPos({ r: finalPlayerR, c: finalPlayerC });
        setStats(nextStats);
        setScore(nextScore);
        setCombo(nextCombo);
        setComboDecay(nextComboDecay);
        setTotalMoves(nextTotalMoves);
        setWaveMoves(0);
        setEmitterWarning(null);
        setUpgradeChoices(pickUpgradeChoices(upgrades));
        setLastEventText(`Wave ${wave} cleared! Choose an upgrade for Wave ${wave + 1}.`);
        triggerHaptic('success');
        gameAudio.waveClear();
        return;
      }

      if (nextWaveMoves >= MOVES_PER_WAVE && bossStillAlive && !eventLog.includes('Boss')) {
        eventLog = 'Sector Boss locks the exit! Defeat the Boss to clear the wave.';
      }

      setGrid(nextGrid);
      setPlayerPos({ r: finalPlayerR, c: finalPlayerC });
      setStats(nextStats);
      setScore(nextScore);
      setCombo(nextCombo);
      setComboDecay(nextComboDecay);
      setWaveMoves(nextWaveMoves);
      setTotalMoves(nextTotalMoves);
      setEmitterWarning(nextWarning);
      if (eventLog) setLastEventText(eventLog);
    },
    [
      canStepTo,
      grid,
      stats,
      score,
      combo,
      comboDecay,
      playerPos,
      upgrades,
      wave,
      mutator,
      emitterWarning,
      waveMoves,
      totalMoves,
      addBadge,
      triggerShake,
    ]
  );

  const handleSelectUpgrade = (chosen: UpgradeOption) => {
    const nextUpgrades: Partial<Record<UpgradeId, number>> = {
      ...upgrades,
      [chosen.id]: (upgrades[chosen.id] || 0) + 1,
    };

    const nextStats: PlayerStats = { ...stats };
    if (chosen.id === 'plating') {
      nextStats.maxHp += 2;
      nextStats.hp = Math.min(nextStats.maxHp, nextStats.hp + 1);
    }
    if ((nextUpgrades.kinetic || 0) >= 1) {
      nextStats.shield = Math.min(8, nextStats.shield + 1 * (nextUpgrades.kinetic || 0));
    }

    const mutatorPool: MutatorId[] = ['overcharge', 'crossfire', 'cryo', 'countdown', 'treasure', 'balanced'];
    const filteredPool = mutatorPool.filter((m) => m !== mutator);
    const nextMutator = filteredPool[Math.floor(Math.random() * filteredPool.length)];
    const nextWave = wave + 1;

    setUpgrades(nextUpgrades);
    setStats(nextStats);
    setWave(nextWave);
    setMutator(nextMutator);
    setUpgradeChoices(null);
    setLastEventText(`Wave ${nextWave} (${MUTATORS[nextMutator].name}): ${chosen.name} equipped!`);
    triggerHaptic('success');
    gameAudio.collect(4);
  };

  // Keyboard navigation (Arrow keys / WASD, plus R to restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        if (gameOver) {
          e.preventDefault();
          handleRestart();
        }
        return;
      }

      let dr = 0;
      let dc = 0;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dr = -1;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dr = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dc = -1;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dc = 1;
      else return;

      e.preventDefault();
      handleStep(playerPos.r + dr, playerPos.c + dc);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameOver, handleRestart, handleStep, playerPos]);

  // Mobile Touch Swipe support on the game grid (locked against page scroll)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    e.preventDefault();
    if (Math.abs(dx) > Math.abs(dy)) {
      handleStep(playerPos.r, playerPos.c + (dx > 0 ? 1 : -1));
    } else {
      handleStep(playerPos.r + (dy > 0 ? 1 : -1), playerPos.c);
    }
  };

  const currentMutatorInfo = MUTATORS[mutator];
  const ownedUpgradeList = Object.entries(upgrades)
    .filter(([, count]) => (count || 0) > 0)
    .map(([id, count]) => {
      const def = ALL_UPGRADES.find((u) => u.id === id);
      return def ? `${def.name}${count && count > 1 ? ` x${count}` : ''}` : id;
    });

  return (
    <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 relative overscroll-contain shadow-sm dark:shadow-none">
      {/* Compact Header & Live Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white tracking-tight">
              Grid Shift
            </h3>
            <span className={`text-xs font-mono font-semibold truncate ${currentMutatorInfo.accentClass}`}>
              &middot; Wave {wave}: {currentMutatorInfo.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {currentMutatorInfo.rule}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-haptic="custom"
            onClick={() => {
              setShowHelp((prev) => !prev);
              triggerHaptic('selection');
            }}
            aria-label="How to play Grid Shift"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              showHelp
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Rules</span>
          </button>

          <button
            type="button"
            data-haptic="custom"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound On'}</span>
          </button>

          <button
            type="button"
            data-haptic="custom"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Run</span>
          </button>
        </div>
      </div>

      {/* Unboxed Clean HUD Strip (Tabular Figures) */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
            <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Score {score.toLocaleString()}</span>
          </span>
          <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">/</span>
          <span className="text-slate-500 dark:text-slate-400">
            Best {highScore.toLocaleString()}
          </span>
          <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">&middot;</span>
          <span className={combo > 1 ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'}>
            Combo x{combo}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
            <Heart className="w-3.5 h-3.5" />
            <span>HP {stats.hp}/{stats.maxHp}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 font-semibold">
            <Shield className="w-3.5 h-3.5" />
            <span>SHD {stats.shield}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
            <Sword className="w-3.5 h-3.5" />
            <span>ATK {stats.atk}</span>
          </span>
          {stats.frozenTurns > 0 && (
            <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-300 font-semibold">
              <Snowflake className="w-3.5 h-3.5" />
              <span>Freeze {stats.frozenTurns}T</span>
            </span>
          )}
        </div>
      </div>

      {/* Wave Progress Bar */}
      {(() => {
        const hasBossOnBoard = grid.some((row) => row.some((c) => c.kind === 'boss'));
        const isBossLocked = waveMoves >= MOVES_PER_WAVE && hasBossOnBoard;
        return (
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex-1 h-1.5 bg-slate-200 dark:bg-[#111722] rounded-full overflow-hidden border border-slate-300/80 dark:border-slate-800/80">
              <div
                className={`h-full transition-transform duration-200 origin-left ${
                  isBossLocked ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ transform: `scaleX(${Math.min(1, waveMoves / MOVES_PER_WAVE)})` }}
              />
            </div>
            <span
              className={`text-[11px] font-mono tabular-nums shrink-0 ${
                isBossLocked ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {isBossLocked ? 'BOSS LOCK · Kill Boss' : `Wave ${Math.min(waveMoves, MOVES_PER_WAVE)}/${MOVES_PER_WAVE}`}
            </span>
          </div>
        );
      })()}

      {/* Main 4x4 Interactive Arena (touch-none locks board under fingers) */}
      <div className="mt-4 relative touch-none overscroll-none">
        <div
          ref={gridContainerRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`grid grid-cols-4 gap-2 sm:gap-2.5 max-w-[440px] mx-auto select-none touch-none overscroll-none transition-transform duration-150 ${
            boardShake ? 'translate-x-0.5' : ''
          }`}
          role="grid"
          aria-label="Grid Shift 4 by 4 game board"
        >
          {grid.map((row, r) =>
            row.map((tile, c) => {
              const movable = canStepTo(r, c);
              const isEmitterDanger =
                emitterWarning &&
                ((emitterWarning.axis === 'row' && emitterWarning.index === r) ||
                  (emitterWarning.axis === 'col' && emitterWarning.index === c));
              const cellBadges = badges.filter((b) => b.row === r && b.col === c);

              // Compute directional arrow hint for player-adjacent movable cells
              const dr = r - playerPos.r;
              const dc = c - playerPos.c;

              let tileBg = 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200';
              let iconEl: React.ReactNode = null;
              let primaryLabel = '';
              let subLabel = '';

              switch (tile.kind) {
                case 'player':
                  tileBg = 'bg-emerald-50 dark:bg-[#0F2922] border-emerald-500 text-emerald-950 dark:text-white';
                  iconEl = <Compass className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400" />;
                  primaryLabel = 'YOU';
                  subLabel = `HP ${stats.hp} · ATK ${stats.atk}`;
                  break;
                case 'coin':
                  tileBg = 'bg-amber-50 dark:bg-[#161B22] border-amber-300 dark:border-slate-700/80 text-amber-800 dark:text-amber-300';
                  iconEl = <Coins className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
                  primaryLabel = 'Coin';
                  subLabel = `+${tile.value}`;
                  break;
                case 'gem':
                  tileBg = 'bg-emerald-50/80 dark:bg-[#112224] border-emerald-400 dark:border-emerald-600/60 text-emerald-800 dark:text-emerald-300';
                  iconEl = <Gem className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
                  primaryLabel = 'Gem';
                  subLabel = `+${tile.value}`;
                  break;
                case 'medkit':
                  tileBg = 'bg-teal-50 dark:bg-[#12201C] border-teal-400 dark:border-emerald-700/60 text-teal-800 dark:text-emerald-300';
                  iconEl = <Heart className="w-5 h-5 text-teal-600 dark:text-emerald-400" />;
                  primaryLabel = 'Heal';
                  subLabel = `+${tile.value} HP`;
                  break;
                case 'shield':
                  tileBg = 'bg-cyan-50 dark:bg-[#111E2B] border-cyan-400 dark:border-cyan-700/60 text-cyan-800 dark:text-cyan-300';
                  iconEl = <Shield className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />;
                  primaryLabel = 'Shield';
                  subLabel = `+${tile.value}`;
                  break;
                case 'blade':
                  tileBg = 'bg-amber-50/90 dark:bg-[#1F1A12] border-amber-400 dark:border-amber-700/60 text-amber-900 dark:text-amber-300';
                  iconEl = <Sword className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
                  primaryLabel = 'Blade';
                  subLabel = `+${tile.value + (upgrades.blade_edge || 0) * 2} ATK`;
                  break;
                case 'bomb':
                  tileBg = 'bg-orange-50 dark:bg-[#251713] border-orange-400 dark:border-orange-600/70 text-orange-800 dark:text-orange-300';
                  iconEl = <Bomb className="w-5 h-5 text-orange-600 dark:text-orange-400" />;
                  primaryLabel = 'Bomb';
                  subLabel = upgrades.blast3x3 ? '3x3' : 'Cross';
                  break;
                case 'cryo':
                  tileBg = 'bg-sky-50 dark:bg-[#102129] border-sky-400 dark:border-cyan-500/60 text-sky-900 dark:text-cyan-200';
                  iconEl = <Snowflake className="w-5 h-5 text-sky-600 dark:text-cyan-300" />;
                  primaryLabel = 'Cryo';
                  subLabel = `${tile.value + (upgrades.cryo_core || 0) * 2}T`;
                  break;
                case 'magnet':
                  tileBg = 'bg-indigo-50 dark:bg-[#161C2C] border-indigo-400 dark:border-indigo-500/60 text-indigo-900 dark:text-indigo-300';
                  iconEl = <Magnet className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />;
                  primaryLabel = 'Magnet';
                  subLabel = 'Sweep';
                  break;
                case 'crate':
                  tileBg = 'bg-amber-100/70 dark:bg-[#1E1914] border-amber-400 dark:border-amber-500/60 text-amber-900 dark:text-amber-200';
                  iconEl = <Package className="w-5 h-5 text-amber-700 dark:text-amber-400" />;
                  primaryLabel = 'Crate';
                  subLabel = 'Loot';
                  break;
                case 'portal':
                  tileBg = 'bg-sky-50 dark:bg-[#121B29] border-sky-400 dark:border-sky-500/60 text-sky-900 dark:text-sky-300';
                  iconEl = <Flame className="w-5 h-5 text-sky-600 dark:text-sky-400" />;
                  primaryLabel = 'Warp';
                  subLabel = 'Jump';
                  break;
                case 'spike':
                  tileBg = 'bg-rose-50 dark:bg-[#211319] border-rose-400 dark:border-rose-800/70 text-rose-800 dark:text-rose-300';
                  iconEl = <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
                  primaryLabel = 'Mine';
                  subLabel = `${tile.value} DMG`;
                  break;
                case 'bot': {
                  const canOneShot = stats.atk >= tile.value;
                  tileBg = canOneShot
                    ? 'bg-slate-100 dark:bg-[#1A1A22] border-emerald-500/70 dark:border-emerald-500/60 text-slate-900 dark:text-slate-200'
                    : 'bg-rose-50 dark:bg-[#24131A] border-rose-400 dark:border-rose-700/70 text-rose-900 dark:text-rose-200';
                  iconEl = <Bot className={`w-5 h-5 ${canOneShot ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`} />;
                  primaryLabel = 'Bot';
                  subLabel = `HP ${tile.value}`;
                  break;
                }
                case 'fuse_bot': {
                  const urgent = (tile.timer || 3) <= 1;
                  tileBg = urgent
                    ? 'bg-rose-100 dark:bg-[#2E1318] border-rose-500 text-rose-900 dark:text-rose-200'
                    : 'bg-orange-50 dark:bg-[#261616] border-orange-400 dark:border-orange-600/80 text-orange-900 dark:text-orange-200';
                  iconEl = <Bot className="w-5 h-5 text-orange-600 dark:text-orange-400" />;
                  primaryLabel = `Fuse ${tile.timer ?? 3}T`;
                  subLabel = `HP ${tile.value}`;
                  break;
                }
                case 'boss': {
                  const canOneShot = stats.atk >= tile.value;
                  tileBg = canOneShot
                    ? 'bg-amber-50 dark:bg-[#241E12] border-emerald-500 dark:border-emerald-400 text-amber-950 dark:text-amber-200'
                    : 'bg-rose-100 dark:bg-[#2D1119] border-rose-500 text-rose-950 dark:text-rose-100';
                  iconEl = <Crown className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
                  primaryLabel = 'BOSS';
                  subLabel = `HP ${tile.value}`;
                  break;
                }
              }

              return (
                <button
                  key={tile.uid}
                  type="button"
                  data-haptic="custom"
                  disabled={!movable}
                  onClick={() => handleStep(r, c)}
                  aria-label={`${primaryLabel} ${subLabel}${movable ? ', click to move here' : ''}`}
                  className={`relative min-h-[72px] sm:min-h-[84px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-0.5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:focus-visible:ring-emerald-400 touch-none ${tileBg} ${
                    movable
                      ? 'cursor-pointer ring-1 ring-emerald-500/50 dark:ring-emerald-400/50 hover:border-emerald-500 dark:hover:border-emerald-400 active:scale-[0.97]'
                      : tile.kind === 'player'
                      ? 'cursor-default'
                      : 'cursor-not-allowed opacity-85'
                  } ${isEmitterDanger ? 'outline-2 outline-dashed outline-rose-500 -outline-offset-4' : ''}`}
                >
                  {/* Step Direction Micro-Cue on Valid Adjacent Moves */}
                  {movable && dr === -1 && dc === 0 && (
                    <ArrowUp className="w-2.5 h-2.5 text-emerald-600/80 dark:text-emerald-400/80 absolute top-1 right-1" aria-hidden="true" />
                  )}
                  {movable && dr === 1 && dc === 0 && (
                    <ArrowDown className="w-2.5 h-2.5 text-emerald-600/80 dark:text-emerald-400/80 absolute top-1 right-1" aria-hidden="true" />
                  )}
                  {movable && dr === 0 && dc === -1 && (
                    <ArrowLeft className="w-2.5 h-2.5 text-emerald-600/80 dark:text-emerald-400/80 absolute top-1 right-1" aria-hidden="true" />
                  )}
                  {movable && dr === 0 && dc === 1 && (
                    <ArrowRight className="w-2.5 h-2.5 text-emerald-600/80 dark:text-emerald-400/80 absolute top-1 right-1" aria-hidden="true" />
                  )}

                  {isEmitterDanger && (
                    <span className="absolute top-1 left-1 text-[9px] font-mono font-bold text-rose-600 dark:text-rose-400">
                      ZAP
                    </span>
                  )}

                  {iconEl}
                  <span className="text-[11px] sm:text-xs font-bold leading-tight truncate max-w-full">
                    {primaryLabel}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-mono tabular-nums opacity-90 leading-tight truncate max-w-full">
                    {subLabel}
                  </span>

                  {/* Floating Combat / Pickup Badges */}
                  {cellBadges.map((b) => (
                    <span
                      key={b.id}
                      className={`pointer-events-none absolute -top-2 z-20 px-1.5 py-0.5 rounded bg-white dark:bg-[#07090E] border text-[10px] font-mono font-bold tabular-nums anim-slide-down shadow-sm ${
                        b.tone === 'emerald'
                          ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300'
                          : b.tone === 'amber'
                          ? 'border-amber-500 text-amber-700 dark:text-amber-300'
                          : b.tone === 'rose'
                          ? 'border-rose-500 text-rose-700 dark:text-rose-300'
                          : 'border-cyan-500 text-cyan-700 dark:text-cyan-300'
                      }`}
                    >
                      {b.text}
                    </span>
                  ))}
                </button>
              );
            })
          )}
        </div>

        {/* Wave Clear 1-of-3 Upgrade Draft Overlay */}
        {upgradeChoices && !gameOver && (
          <div className="absolute inset-0 z-20 bg-white/95 dark:bg-[#07090E]/92 backdrop-blur-sm rounded-xl border border-emerald-500/40 p-4 flex flex-col items-center justify-center gap-3 anim-modal-panel">
            <div className="text-center space-y-1">
              <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                Wave {wave} Cleared (+{100 + wave * 35} pts)
              </p>
              <h4 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
                Choose One Upgrade
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-lg">
              {upgradeChoices.map((up) => (
                <button
                  key={up.id}
                  type="button"
                  data-haptic="custom"
                  onClick={() => handleSelectUpgrade(up)}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-[#172030] border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-400 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div>
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mb-0.5">
                      {up.tag}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {up.name}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                      {up.description}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Select
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Game Over End-State Overlay */}
        {gameOver && (
          <div className="absolute inset-0 z-20 bg-white/95 dark:bg-[#07090E]/92 backdrop-blur-sm rounded-xl border border-rose-500/40 p-5 flex flex-col items-center justify-center text-center gap-3 anim-modal-panel">
            <div className="space-y-1">
              <p className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400">Run Ended</p>
              <h4 className="text-xl font-extrabold font-display text-slate-900 dark:text-white">
                Final Score: {score.toLocaleString()}
              </h4>
              <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Reached Wave {wave} &middot; {totalMoves} Moves &middot; Best {highScore.toLocaleString()}
              </p>
            </div>

            <button
              type="button"
              data-haptic="custom"
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}

        {/* Non-shifting In-Board Rules Overlay */}
        {showHelp && (
          <div className="absolute inset-0 z-30 bg-white/95 dark:bg-[#07090E]/95 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col justify-between gap-3 overflow-y-auto anim-modal-panel touch-pan-y">
            <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="font-bold text-slate-900 dark:text-white text-sm">How to Play Grid Shift</span>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="Close rules"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Tap any glowing adjacent tile, use Arrow keys / WASD, or swipe across the board to move. Everything behind your previous tile slides forward into the gap so you can line up chains.
              </p>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
                <li><strong className="text-amber-700 dark:text-amber-300">Coins &amp; Gems:</strong> Build Combo multipliers up to x8, though Vault Crates carry a small trap risk.</li>
                <li><strong className="text-amber-700 dark:text-amber-400">Blades (+ATK):</strong> Slice through Bots unscathed. Avoid letting 2+ Bots flank you or standing beside a Boss!</li>
                <li><strong className="text-orange-700 dark:text-orange-300">Bombs, Cryo &amp; Lasers:</strong> Dodge dashed ZAP lanes, freeze fuses &amp; ambushes with Cryo, and chain blasts.</li>
                <li><strong className="text-emerald-700 dark:text-emerald-300">Boss Wave-Lock:</strong> Sector Bosses lock wave progression and gain Rage until defeated.</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              Back to Board
            </button>
          </div>
        )}
      </div>

      {/* Live Event Feed & Owned Upgrades Strip */}
      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <p className="text-slate-700 dark:text-slate-300 truncate">{lastEventText}</p>
        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0 truncate max-w-full sm:max-w-[240px]">
          {ownedUpgradeList.length > 0
            ? `Active: ${ownedUpgradeList.join(' · ')}`
            : 'Tap adjacent tiles or use Arrow / WASD'}
        </div>
      </div>
    </div>
  );
};
