import { SUBJECT_REGISTRY } from '../data/subjects/registry';

interface ValidationError {
  scope: string;
  message: string;
}

export function validateSubjectRegistry(): { ok: boolean; errors: ValidationError[]; summary: Array<{ id: string; name: string; count: number; byDifficulty: Record<string, number> }> } {
  const errors: ValidationError[] = [];
  const seenSubjectIds = new Set<string>();
  const seenQuestionIds = new Set<string>();
  const summary: Array<{ id: string; name: string; count: number; byDifficulty: Record<string, number> }> = [];

  for (const subject of SUBJECT_REGISTRY) {
    if (seenSubjectIds.has(subject.id)) {
      errors.push({ scope: subject.id, message: `Duplicate subject ID: ${subject.id}` });
    }
    seenSubjectIds.add(subject.id);

    if (!subject.topics.length) {
      errors.push({ scope: subject.id, message: 'Subject has zero topics.' });
    }

    const topicIds = new Set(subject.topics.map((t) => t.id));
    const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };

    for (const q of subject.questions) {
      if (seenQuestionIds.has(q.id)) {
        errors.push({ scope: q.id, message: `Duplicate question ID: ${q.id}` });
      }
      seenQuestionIds.add(q.id);

      if (q.subjectId !== subject.id) {
        errors.push({ scope: q.id, message: `subjectId "${q.subjectId}" does not match parent "${subject.id}"` });
      }

      if (!topicIds.has(q.topic)) {
        errors.push({ scope: q.id, message: `Unknown topic "${q.topic}" in subject "${subject.id}"` });
      }

      if (!['easy', 'medium', 'hard'].includes(q.difficulty)) {
        errors.push({ scope: q.id, message: `Invalid difficulty: ${q.difficulty}` });
      } else {
        byDifficulty[q.difficulty]++;
      }

      if (!q.explanation || q.explanation.trim().length < 5) {
        errors.push({ scope: q.id, message: 'Explanation is missing or too short.' });
      }

      if (q.type === 'mcq' || q.type === 'output-trace') {
        if (q.options.length !== 4) {
          errors.push({ scope: q.id, message: `Expected 4 options, got ${q.options.length}` });
        }
        if (q.correctIndex < 0 || q.correctIndex > 3) {
          errors.push({ scope: q.id, message: `Invalid correctIndex: ${q.correctIndex}` });
        }
      }

      if (q.type === 'bug-hunt') {
        const lineCount = q.code.split('\n').length;
        if (q.buggyLine < 1 || q.buggyLine > lineCount) {
          errors.push({
            scope: q.id,
            message: `buggyLine ${q.buggyLine} out of bounds for code with ${lineCount} lines.`,
          });
        }
      }

      if (q.type === 'fill-code') {
        if (q.blanks.length === 0) {
          errors.push({ scope: q.id, message: 'fill-code question has no blanks.' });
        }
        for (const b of q.blanks) {
          if (!b.accepted.length) {
            errors.push({ scope: q.id, message: `Blank ${b.id} has no accepted answers.` });
          }
        }
      }
    }

    summary.push({
      id: subject.id,
      name: subject.name,
      count: subject.questions.length,
      byDifficulty,
    });
  }

  return { ok: errors.length === 0, errors, summary };
}

// CLI execution via `npm run validate:subjects`
const nodeProcess = (
  globalThis as unknown as {
    process?: { argv?: string[]; exit?: (code: number) => void };
  }
).process;

const isCli =
  Boolean(nodeProcess) &&
  Array.isArray(nodeProcess?.argv) &&
  Boolean(nodeProcess?.argv?.[1]?.includes('validateSubjects'));

if (isCli) {
  const result = validateSubjectRegistry();
  const total = result.summary.reduce((acc, s) => acc + s.count, 0);
  console.log('\nCodeComp Subject Registry Audit');
  console.log('================================');
  for (const s of result.summary) {
    console.log(
      `- ${s.name} (${s.id}): ${s.count} questions [E:${s.byDifficulty.easy} / M:${s.byDifficulty.medium} / H:${s.byDifficulty.hard}]`
    );
  }
  console.log(`Total: ${total} questions across ${result.summary.length} subjects.`);

  if (!result.ok) {
    console.error('\nVALIDATION FAILED:');
    for (const e of result.errors) {
      console.error(`  [${e.scope}] ${e.message}`);
    }
    nodeProcess?.exit?.(1);
  } else {
    console.log('Status: PASS (0 errors)\n');
  }
}
