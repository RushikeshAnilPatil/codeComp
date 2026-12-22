# Adding a New Subject to CodeComp

CodeComp uses a **plug-and-play subject registry**. Adding a brand-new subject (like C++, SQL, React, DSA, or Git) requires **zero changes** to UI pages, routing, the battle engine, or the leaderboard.

## Quick 4-Step Guide

1. **Copy the starter template:**
   ```bash
   cp src/data/subjects/_template.ts src/data/subjects/<your-subject-id>.ts
   ```

2. **Fill out the `SubjectDefinition` contract:**
   - `id`: unique lowercase slug (e.g. `"sql"`)
   - `name`: display name (e.g. `"SQL"`)
   - `shortName`: compact badge text (e.g. `"SQL"`)
   - `tagline`: 4–6 word card description
   - `color` & `gradient`: hex accent + Tailwind gradient classes
   - `iconName`: one of `'terminal' | 'code-2' | 'palette' | 'zap' | 'coffee' | 'cpu' | 'database' | 'layers' | 'git-branch' | 'braces'`
   - `runnerType`: `'js-worker' | 'web-lab' | 'python-hybrid' | 'java-deterministic' | 'generic'`
   - `topics[]`: list of topic definitions
   - `questions[]`: strongly typed `Challenge` array (`mcq`, `output-trace`, `bug-hunt`, `fill-code`, `live-code`)
   - Set `enabled: true` and pick a unique `order` number.

3. **Register it in `src/data/subjects/registry.ts`:**
   ```ts
   import { sqlSubject } from './sql';

   export const SUBJECT_REGISTRY: SubjectDefinition[] = [
     pythonSubject,
     htmlSubject,
     cssSubject,
     javascriptSubject,
     javaSubject,
     sqlSubject, // <-- add here
   ]
   ```

4. **Validate & build:**
   ```bash
   npm run validate:subjects
   npm run typecheck
   npm run build
   ```

The validator checks for duplicate subject/question IDs, valid difficulty values, valid topic references, non-empty explanations, valid MCQ answer indices (`0–3`), and in-bounds `buggyLine` numbers for `bug-hunt` questions.
