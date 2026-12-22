import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getOrderedCandidateModels, markModelRateLimited } from './_geminiModels.js';

export interface ChatFollowUpItem {
  label: string;
  prompt: string;
}

export interface ChatFollowUpInput {
  messages: { role: 'user' | 'model'; content?: string; text?: string }[];
  questionContext?: {
    questionIndex?: number;
    question?: string;
    options?: string[];
    correctAnswer?: string;
    userAnswer?: string | null;
    explanation?: string;
    subject?: string;
    className?: string;
  } | null;
  classContext?: string;
  subjectContext?: string;
}

/**
 * Generates contextual follow-up suggestions using a high-RPD model (gemini-3.5-flash-lite)
 * so interactive follow-ups match the exact discussion without burning low-RPD quota.
 */
export async function generateContextualFollowUps(
  ai: GoogleGenAI,
  input: ChatFollowUpInput
): Promise<{ followUps: ChatFollowUpItem[]; modelUsed: string | null }> {
  const recentMessages = Array.isArray(input.messages)
    ? input.messages
        .map((m) => ({
          role: m?.role,
          body: typeof m?.content === 'string' ? m.content : typeof m?.text === 'string' ? m.text : '',
        }))
        .filter((m) => m.body.trim().length > 0)
        .slice(-4)
        .map((m) => `${m.role === 'model' ? 'Mentor' : 'Student'}: ${m.body.trim().slice(0, 650)}`)
        .join('\n')
    : '';

  const qCtx = input.questionContext && typeof input.questionContext === 'object' ? input.questionContext : null;

  if (!recentMessages && !qCtx?.question) {
    return { followUps: [], modelUsed: null };
  }

  const questionBlock = qCtx?.question
    ? `ACTIVE QUIZ QUESTION CONTEXT:
- Subject: ${qCtx.subject || input.subjectContext || 'Academic'}
- Class: ${qCtx.className || input.classContext || 'General'}
- Question: ${String(qCtx.question).slice(0, 500)}
- Options: ${Array.isArray(qCtx.options) ? qCtx.options.slice(0, 4).join(' | ') : 'N/A'}
- Correct Answer: ${String(qCtx.correctAnswer || '').slice(0, 220)}
- Student Selected: ${qCtx.userAnswer ? String(qCtx.userAnswer).slice(0, 220) : 'Skipped / Not Answered'}
- Rationale Snippet: ${String(qCtx.explanation || '').slice(0, 400)}`
    : `ACTIVE STUDY CHAT CONTEXT:
- Class: ${input.classContext || 'Classes 1-12'}
- Subject: ${input.subjectContext || 'All Subjects'}`;

  const prompt = `You suggest smart next follow-up questions a student can tap right now during an interactive academic tutoring session.

${questionBlock}

RECENT DISCUSSION:
${recentMessages || '(Opening explanation just started)'}

INSTRUCTIONS:
1. Generate 3 or 4 natural, high-value follow-up suggestions specifically tailored to THIS exact question/topic and what was just explained above.
2. Each suggestion must have:
   - "label": ultra-short clickable button label (3 to 6 words, plain text, no quotes or emojis, e.g. "Why option B fails", "Solve without shortcut", "Real-life example", "Check common exam trap").
   - "prompt": exact natural question (1 clear sentence) referencing the specific concept, formula, value, or option from this conversation.
3. Make every suggestion distinct (e.g. one clarifying a misconception/wrong option if applicable, one deeper step/formula check, one quick practice variation or exam tip).
4. NEVER produce generic filler unrelated to the active context.`;

  // Prioritize high-RPD Flash-Lite first to conserve low-RPD daily quota
  const modelsToTry = getOrderedCandidateModels(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);

  for (const model of modelsToTry) {
    try {
      const res: any = await Promise.race([
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                },
                required: ['label', 'prompt'],
              },
            },
          },
        }),
        new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error(`Follow-up timeout on ${model}`)), 8000)
        ),
      ]);

      const rawText = (res?.text || '').trim();
      if (!rawText) continue;

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) continue;

      const followUps: ChatFollowUpItem[] = [];
      const seenLabels = new Set<string>();
      for (const item of parsed) {
        const label = typeof item?.label === 'string' ? item.label.replace(/\s+/g, ' ').trim().slice(0, 48) : '';
        const promptText = typeof item?.prompt === 'string' ? item.prompt.replace(/\s+/g, ' ').trim().slice(0, 260) : '';
        if (label.length >= 3 && promptText.length >= 8 && !seenLabels.has(label.toLowerCase())) {
          seenLabels.add(label.toLowerCase());
          followUps.push({ label, prompt: promptText });
        }
        if (followUps.length >= 4) break;
      }

      if (followUps.length > 0) {
        return { followUps, modelUsed: model };
      }
    } catch (err: any) {
      markModelRateLimited(model, err);
    }
  }

  return { followUps: [], modelUsed: null };
}
