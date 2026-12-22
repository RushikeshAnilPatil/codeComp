import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { SUBJECT_REGISTRY, getSubjectById } from '../src/data/subjects/registry';
import type { Challenge, Difficulty } from '../src/types/challenge';

const RequestSchema = z.object({
  roomId: z.string().uuid(),
  subjectId: z.string().min(1).max(40),
  customTopic: z.string().min(2).max(80),
  questionCount: z.number().int().min(5).max(15).default(8),
  difficultyMode: z.enum(['progressive', 'easy', 'medium', 'hard']).default('progressive'),
  styleMode: z.enum(['leetcode_hackerrank', 'interview', 'mixed']).default('leetcode_hackerrank'),
});

const BaseAiQuestionSchema = z.object({
  title: z.string().min(3).max(90),
  platformStyle: z.enum(['LeetCode-style', 'HackerRank-style']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  tags: z.array(z.string().min(1).max(28)).min(1).max(4),
  prompt: z.string().min(10).max(600),
  language: z.enum(['python', 'html', 'css', 'javascript', 'java', 'text']),
  code: z.string().min(3).max(1800),
  constraints: z.array(z.string().min(1).max(120)).min(1).max(4),
  sampleIO: z.object({
    input: z.string().max(240),
    output: z.string().max(240),
    explanation: z.string().max(240).optional(),
  }),
  explanation: z.string().min(10).max(500),
  timeComplexity: z.string().max(40).default('O(n)'),
  spaceComplexity: z.string().max(40).default('O(1)'),
  solutionSnippet: z.string().max(800).optional(),
});

const McqAiSchema = BaseAiQuestionSchema.extend({
  type: z.enum(['mcq', 'output-trace']),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.number().int().min(0).max(3),
  exactOutput: z.string().optional(),
});

const BugHuntAiSchema = BaseAiQuestionSchema.extend({
  type: z.literal('bug-hunt'),
  buggyLine: z.number().int().min(1),
  hint: z.string().max(180).optional(),
  fixSnippet: z.string().min(1).max(240),
});

const FillCodeAiSchema = BaseAiQuestionSchema.extend({
  type: z.literal('fill-code'),
  codeTemplate: z.string().min(5).max(1800),
  blanks: z
    .array(
      z.object({
        id: z.string().min(1),
        placeholder: z.string().min(1).max(30),
        accepted: z.array(z.string().min(1).max(60)).min(1).max(4),
      })
    )
    .min(1)
    .max(2),
});

const AiQuestionSchema = z.union([McqAiSchema, BugHuntAiSchema, FillCodeAiSchema]).superRefine((q, ctx) => {
  if (q.type === 'bug-hunt') {
    const lines = q.code.split('\n').length;
    if (q.buggyLine < 1 || q.buggyLine > lines) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `buggyLine ${q.buggyLine} out of bounds for ${lines} lines`,
      });
    }
  }
});

const AiResponseSchema = z.object({
  questions: z.array(AiQuestionSchema).min(1).max(15),
});

type ValidAiQuestion = z.infer<typeof AiQuestionSchema>;

function buildDifficultyDistribution(count: number, mode: 'progressive' | Difficulty): Difficulty[] {
  if (mode !== 'progressive') {
    return Array.from({ length: count }, () => mode);
  }
  const easy = Math.floor(count / 3);
  const hard = Math.floor(count / 3);
  const medium = count - easy - hard;
  return [
    ...Array.from({ length: easy }, () => 'easy' as Difficulty),
    ...Array.from({ length: medium }, () => 'medium' as Difficulty),
    ...Array.from({ length: hard }, () => 'hard' as Difficulty),
  ];
}

function pointsForDifficulty(diff: Difficulty): number {
  if (diff === 'hard') return 220;
  if (diff === 'medium') return 150;
  return 100;
}

function difficultyOrder(diff: Difficulty): number {
  return diff === 'easy' ? 0 : diff === 'medium' ? 1 : 2;
}

function buildFallbackQuestions(
  subjectId: string,
  customTopic: string,
  count: number,
  difficultyMode: 'progressive' | Difficulty
): {
  publicRows: Array<Record<string, unknown>>;
  secretRows: Array<Record<string, unknown>>;
} {
  const subject = getSubjectById(subjectId);
  const pool: Challenge[] = (subject ? subject.questions : SUBJECT_REGISTRY.flatMap((s) => s.questions)).filter(
    (q) => q.type !== 'live-code'
  );

  const sortedByDiff =
    difficultyMode === 'progressive'
      ? [...pool].sort((a, b) => difficultyOrder(a.difficulty) - difficultyOrder(b.difficulty))
      : [
          ...pool.filter((q) => q.difficulty === difficultyMode),
          ...pool.filter((q) => q.difficulty !== difficultyMode),
        ];

  // Spread across difficulties when progressive
  const picked: Challenge[] = [];
  if (difficultyMode === 'progressive') {
    const plan = buildDifficultyDistribution(count, 'progressive');
    for (const targetDiff of plan) {
      const candidate =
        sortedByDiff.find((q) => q.difficulty === targetDiff && !picked.some((p) => p.id === q.id)) ??
        sortedByDiff.find((q) => !picked.some((p) => p.id === q.id));
      if (candidate) picked.push(candidate);
    }
  } else {
    for (const q of sortedByDiff) {
      if (picked.length >= count) break;
      picked.push(q);
    }
  }

  const finalPicked = picked.sort((a, b) => difficultyOrder(a.difficulty) - difficultyOrder(b.difficulty));

  const publicRows = finalPicked.map((q, idx) => {
    const basePublic: Record<string, unknown> = {
      type: q.type,
      title: q.title,
      prompt: q.prompt,
      language: q.language,
      tags: [customTopic.slice(0, 24), q.topic.replace(/-/g, ' ')].slice(0, 3),
      constraints: ['No external libraries required', `Difficulty: ${q.difficulty.toUpperCase()}`],
      sampleIO: {
        input: 'See snippet above',
        output: q.type === 'output-trace' && q.exactOutput ? q.exactOutput : 'Depends on your answer',
      },
    };
    if (q.type === 'mcq' || q.type === 'output-trace') {
      basePublic.code = q.code ?? '';
      basePublic.options = q.options;
    } else if (q.type === 'bug-hunt') {
      basePublic.code = q.code;
      basePublic.hint = q.hint;
    } else if (q.type === 'fill-code') {
      basePublic.codeTemplate = q.codeTemplate;
      basePublic.blanks = q.blanks.map((b) => ({ id: b.id, placeholder: b.placeholder }));
      basePublic.hint = q.hint;
    }

    return {
      round_index: idx,
      subject_id: q.subjectId,
      topic: customTopic,
      difficulty: q.difficulty,
      platform_style: idx % 2 === 0 ? 'LeetCode-style' : 'HackerRank-style',
      points_value: pointsForDifficulty(q.difficulty),
      question_public: basePublic,
    };
  });

  const secretRows = finalPicked.map((q, idx) => {
    let correctAnswer: Record<string, unknown> = {};
    let solutionSnippet = '';
    if (q.type === 'mcq' || q.type === 'output-trace') {
      correctAnswer = {
        choiceIndex: q.correctIndex,
        exactOutput: q.type === 'output-trace' ? q.exactOutput : undefined,
      };
      solutionSnippet = q.options[q.correctIndex];
    } else if (q.type === 'bug-hunt') {
      correctAnswer = { buggyLine: q.buggyLine };
      solutionSnippet = q.fixSnippet;
    } else if (q.type === 'fill-code') {
      correctAnswer = { blanks: q.blanks.map((b) => b.accepted) };
      solutionSnippet = q.solutionCode;
    }

    return {
      round_index: idx,
      correct_answer: correctAnswer,
      explanation: q.explanation,
      time_complexity: 'O(n)',
      space_complexity: 'O(1)',
      solution_snippet: solutionSnippet,
    };
  });

  return { publicRows, secretRows };
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  subjectId: string;
  customTopic: string;
  count: number;
  difficultyMode: 'progressive' | Difficulty;
  styleMode: string;
}): Promise<ValidAiQuestion[]> {
  const { apiKey, model, subjectId, customTopic, count, difficultyMode, styleMode } = params;
  const plan = buildDifficultyDistribution(count, difficultyMode);
  const languageHint = ['python', 'html', 'css', 'javascript', 'java'].includes(subjectId)
    ? subjectId
    : 'python';

  const promptText = `You are a competitive programming contest author creating ORIGINAL questions inspired by LeetCode and HackerRank styles (DO NOT copy copyrighted problem statements verbatim).

Generate EXACTLY ${count} questions for a live 10-player coding battle.
- Subject: ${subjectId}
- Preferred code language: ${languageHint}
- Topic: ${customTopic}
- Style: ${styleMode}
- Exact difficulty progression order: [${plan.map((d) => `"${d}"`).join(', ')}]
- Mix question types across: "mcq", "output-trace", "bug-hunt", and "fill-code". Every question must be unambiguously auto-gradable.

STRICT JSON SCHEMA:
Return ONLY valid JSON of shape:
{
  "questions": [
    {
      "type": "mcq" | "output-trace" | "bug-hunt" | "fill-code",
      "title": "Concise algorithmic title",
      "platformStyle": "LeetCode-style" | "HackerRank-style",
      "difficulty": "easy" | "medium" | "hard",
      "tags": ["Tag1", "Tag2"],
      "prompt": "Clear problem statement",
      "language": "${languageHint}",
      "code": "Multi-line clean code snippet (for bug-hunt, buggyLine MUST be 1-indexed within code lines!)",
      "constraints": ["1 <= n <= 10^5", "Expected Time: O(n)"],
      "sampleIO": { "input": "...", "output": "...", "explanation": "..." },
      "options": ["A","B","C","D"],     // REQUIRED ONLY for mcq & output-trace
      "correctIndex": 0,                 // REQUIRED ONLY for mcq & output-trace (0..3)
      "exactOutput": "...",              // optional for output-trace
      "buggyLine": 2,                    // REQUIRED ONLY for bug-hunt (1-indexed line in code)
      "fixSnippet": "...",               // REQUIRED ONLY for bug-hunt
      "hint": "...",                     // optional
      "codeTemplate": "... {{0}} ...",   // REQUIRED ONLY for fill-code
      "blanks": [{ "id": "b0", "placeholder": "expr", "accepted": ["answer1"] }], // REQUIRED ONLY for fill-code
      "explanation": "Why the answer works",
      "timeComplexity": "O(n)",
      "spaceComplexity": "O(1)",
      "solutionSnippet": "Clean fix/solution snippet"
    }
  ]
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.55,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned empty response');
  }

  const parsedJson = JSON.parse(rawText);
  const validated = AiResponseSchema.parse(parsedJson);
  return validated.questions
    .slice(0, count)
    .sort((a, b) => difficultyOrder(a.difficulty) - difficultyOrder(b.difficulty));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(503).json({
      error: 'Server Supabase configuration missing (SUPABASE_SERVICE_ROLE_KEY / VITE_SUPABASE_URL).',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token.' });
  }
  const token = authHeader.slice(7).trim();

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return res.status(401).json({ error: 'Invalid or expired Supabase session.' });
  }

  const parsedReq = RequestSchema.safeParse(req.body);
  if (!parsedReq.success) {
    return res.status(400).json({ error: 'Invalid request body', details: parsedReq.error.flatten() });
  }

  const { roomId, subjectId, customTopic, questionCount, difficultyMode, styleMode } = parsedReq.data;

  // Verify room ownership and status
  const { data: room, error: roomErr } = await admin
    .from('rooms')
    .select('id, host_id, status, last_generated_at')
    .eq('id', roomId)
    .single();

  if (roomErr || !room) {
    return res.status(404).json({ error: 'Room not found.' });
  }
  if (room.host_id !== userData.user.id) {
    return res.status(403).json({ error: 'Only the room host can generate questions.' });
  }
  if (!['waiting', 'generating'].includes(room.status)) {
    return res.status(409).json({ error: 'Cannot regenerate questions after match has started.' });
  }

  // Cooldown check (10s)
  if (room.last_generated_at) {
    const elapsed = Date.now() - new Date(room.last_generated_at).getTime();
    if (elapsed < 10_000) {
      return res.status(429).json({
        error: `Please wait ${Math.ceil((10_000 - elapsed) / 1000)}s before regenerating.`,
      });
    }
  }

  await admin.from('rooms').update({ status: 'generating' }).eq('id', roomId);

  const geminiKey = process.env.GEMINI_API_KEY;
  const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  let aiSource: 'gemini' | 'fallback_bank' = 'gemini';
  let notice: string | null = null;
  let publicRows: Array<Record<string, unknown>> = [];
  let secretRows: Array<Record<string, unknown>> = [];

  if (geminiKey) {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const aiQuestions = await callGemini({
          apiKey: geminiKey,
          model: geminiModel,
          subjectId,
          customTopic,
          count: questionCount,
          difficultyMode,
          styleMode,
        });

        publicRows = aiQuestions.map((q, idx) => {
          const questionPublic: Record<string, unknown> = {
            type: q.type,
            title: q.title,
            prompt: q.prompt,
            language: q.language,
            code: q.code,
            tags: q.tags,
            constraints: q.constraints,
            sampleIO: q.sampleIO,
          };
          if (q.type === 'mcq' || q.type === 'output-trace') {
            questionPublic.options = q.options;
          } else if (q.type === 'bug-hunt') {
            questionPublic.hint = q.hint;
          } else if (q.type === 'fill-code') {
            questionPublic.codeTemplate = q.codeTemplate;
            questionPublic.blanks = q.blanks.map((b) => ({ id: b.id, placeholder: b.placeholder }));
            questionPublic.hint = 'hint' in q ? (q as { hint?: string }).hint : undefined;
          }

          return {
            round_index: idx,
            subject_id: subjectId,
            topic: customTopic,
            difficulty: q.difficulty,
            platform_style: q.platformStyle,
            points_value: pointsForDifficulty(q.difficulty),
            question_public: questionPublic,
          };
        });

        secretRows = aiQuestions.map((q, idx) => {
          let correctAnswer: Record<string, unknown> = {};
          if (q.type === 'mcq' || q.type === 'output-trace') {
            correctAnswer = {
              choiceIndex: q.correctIndex,
              exactOutput: q.exactOutput,
            };
          } else if (q.type === 'bug-hunt') {
            correctAnswer = { buggyLine: q.buggyLine };
          } else if (q.type === 'fill-code') {
            correctAnswer = { blanks: q.blanks.map((b) => b.accepted) };
          }

          return {
            round_index: idx,
            correct_answer: correctAnswer,
            explanation: q.explanation,
            time_complexity: q.timeComplexity,
            space_complexity: q.spaceComplexity,
            solution_snippet:
              q.solutionSnippet ??
              (q.type === 'bug-hunt'
                ? q.fixSnippet
                : q.type === 'mcq' || q.type === 'output-trace'
                ? q.options[q.correctIndex]
                : ''),
          };
        });
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (lastError) {
      aiSource = 'fallback_bank';
      notice = 'AI generation unavailable right now — loaded verified campus bank instead.';
      const fb = buildFallbackQuestions(subjectId, customTopic, questionCount, difficultyMode);
      publicRows = fb.publicRows;
      secretRows = fb.secretRows;
    }
  } else {
    aiSource = 'fallback_bank';
    notice = 'GEMINI_API_KEY not configured — loaded verified campus question bank instead.';
    const fb = buildFallbackQuestions(subjectId, customTopic, questionCount, difficultyMode);
    publicRows = fb.publicRows;
    secretRows = fb.secretRows;
  }

  // Replace room questions & secrets atomically with service role
  await admin.from('room_question_secrets').delete().eq('room_id', roomId);
  await admin.from('room_questions').delete().eq('room_id', roomId);

  const { error: qInsertErr } = await admin
    .from('room_questions')
    .insert(publicRows.map((r) => ({ ...r, room_id: roomId })));
  if (qInsertErr) {
    await admin.from('rooms').update({ status: 'waiting' }).eq('id', roomId);
    return res.status(500).json({ error: 'Failed to persist generated questions.' });
  }

  const { error: sInsertErr } = await admin
    .from('room_question_secrets')
    .insert(secretRows.map((r) => ({ ...r, room_id: roomId })));
  if (sInsertErr) {
    await admin.from('rooms').update({ status: 'waiting' }).eq('id', roomId);
    return res.status(500).json({ error: 'Failed to persist grading secrets.' });
  }

  await admin
    .from('rooms')
    .update({
      status: 'waiting',
      subject_id: subjectId,
      custom_topic: customTopic,
      difficulty_mode: difficultyMode,
      style_mode: styleMode,
      question_count: publicRows.length,
      ai_source: aiSource,
      last_generated_at: new Date().toISOString(),
    })
    .eq('id', roomId);

  // Return sanitized metadata preview ONLY (never answers or explanations)
  return res.status(200).json({
    ok: true,
    aiSource,
    notice,
    count: publicRows.length,
    preview: publicRows.map((r) => ({
      roundIndex: r.round_index,
      difficulty: r.difficulty,
      platformStyle: r.platform_style,
      type: (r.question_public as Record<string, unknown>).type,
      tags: (r.question_public as Record<string, unknown>).tags,
    })),
  });
}
