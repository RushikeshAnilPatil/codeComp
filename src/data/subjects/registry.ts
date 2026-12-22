import type { Challenge, SubjectDefinition } from './types';
import { pythonSubject } from './python';
import { htmlSubject } from './html';
import { cssSubject } from './css';
import { javascriptSubject } from './javascript';
import { javaSubject } from './java';

/**
 * Single source of truth for all CodeComp subjects.
 * To add a new subject:
 *   1. Create src/data/subjects/<id>.ts (copy from _template.ts)
 *   2. Import and add it to this array.
 */
export const SUBJECT_REGISTRY: SubjectDefinition[] = [
  pythonSubject,
  htmlSubject,
  cssSubject,
  javascriptSubject,
  javaSubject,
]
  .filter((s) => s.enabled)
  .sort((a, b) => a.order - b.order);

export function getSubjectById(id: string): SubjectDefinition | undefined {
  return SUBJECT_REGISTRY.find((s) => s.id === id);
}

export function getAllQuestions(): Challenge[] {
  return SUBJECT_REGISTRY.flatMap((s) => s.questions);
}

export function getQuestionById(id: string): Challenge | undefined {
  for (const subject of SUBJECT_REGISTRY) {
    const found = subject.questions.find((q) => q.id === id);
    if (found) return found;
  }
  return undefined;
}
