import type { SubjectDefinition } from './types';

/**
 * Starter template for adding a new subject to CodeComp.
 * Steps:
 * 1. Copy this file to src/data/subjects/<your-subject-id>.ts
 * 2. Update id, name, shortName, tagline, color, gradient, iconName, runnerType, topics, and questions.
 * 3. Import and add it to SUBJECT_REGISTRY in src/data/subjects/registry.ts
 * 4. Run `npm run validate:subjects` to verify IDs, answers, and bug-hunt line bounds.
 */
export const templateSubject: SubjectDefinition = {
  id: 'template-subject',
  name: 'Template Subject',
  shortName: 'TMP',
  tagline: 'Short 4-6 word arena tagline',
  color: '#38bdf8',
  gradient: 'from-sky-500/20 via-cyan-500/10 to-transparent',
  iconName: 'cpu',
  runnerType: 'generic',
  enabled: false,
  order: 99,
  topics: [
    {
      id: 'basics',
      name: 'Basics',
      description: 'Core fundamentals and syntax.',
    },
  ],
  questions: [
    {
      id: 'tmp-mcq-1',
      subjectId: 'template-subject',
      topic: 'basics',
      difficulty: 'easy',
      type: 'mcq',
      language: 'text',
      title: 'Sample Question',
      prompt: 'Replace this prompt with a real question.',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex: 0,
      explanation: 'Explain clearly why Option A is correct.',
    },
  ],
};
