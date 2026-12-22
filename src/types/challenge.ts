export type Difficulty = 'easy' | 'medium' | 'hard';
export type DifficultySelection = Difficulty | 'adaptive';

export type RunnerType =
  | 'js-worker'
  | 'web-lab'
  | 'python-hybrid'
  | 'java-deterministic'
  | 'generic';

export type CodeLanguage = 'python' | 'html' | 'css' | 'javascript' | 'java' | 'text';

export type ChallengeType =
  | 'mcq'
  | 'output-trace'
  | 'bug-hunt'
  | 'fill-code'
  | 'live-code';

export interface BaseChallenge {
  id: string;
  subjectId: string;
  topic: string;
  difficulty: Difficulty;
  title: string;
  prompt: string;
  explanation: string;
  language: CodeLanguage;
  tags?: string[];
}

export interface McqChallenge extends BaseChallenge {
  type: 'mcq';
  code?: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export interface OutputTraceChallenge extends BaseChallenge {
  type: 'output-trace';
  code: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  exactOutput?: string;
}

export interface BugHuntChallenge extends BaseChallenge {
  type: 'bug-hunt';
  code: string;
  buggyLine: number; // 1-indexed
  hint?: string;
  fixSnippet: string;
}

export interface FillCodeBlank {
  id: string;
  placeholder: string;
  accepted: string[]; // normalized comparisons
}

export interface FillCodeChallenge extends BaseChallenge {
  type: 'fill-code';
  codeTemplate: string; // uses {{0}}, {{1}} markers
  blanks: FillCodeBlank[];
  solutionCode: string;
  hint?: string;
}

export interface JsAssertion {
  description: string;
  testCode: string; // returns boolean or throws; can inspect `consoleOutput` and user-defined functions
}

export interface WebLabAssertion {
  description: string;
  kind: 'selector-exists' | 'selector-count' | 'attr-equals' | 'attr-exists' | 'text-includes' | 'css-prop' | 'html-regex';
  selector?: string;
  attr?: string;
  value?: string;
  minCount?: number;
  cssProp?: string;
  cssValueIncludes?: string;
  pattern?: string;
}

export interface PythonRuleCheck {
  description: string;
  pattern: string;
  flags?: string;
}

export interface LiveCodeChallenge extends BaseChallenge {
  type: 'live-code';
  starterCode: string;
  solutionCode: string;
  hint?: string;
  // JS worker assertions
  jsAssertions?: JsAssertion[];
  // HTML/CSS live sandbox
  webLabMode?: 'html' | 'css';
  targetHtml?: string;
  targetCss?: string;
  starterCss?: string;
  webAssertions?: WebLabAssertion[];
  // Python / Java deterministic fallback checks
  ruleChecks?: PythonRuleCheck[];
  acceptedSnippets?: string[];
}

export type Challenge =
  | McqChallenge
  | OutputTraceChallenge
  | BugHuntChallenge
  | FillCodeChallenge
  | LiveCodeChallenge;

export interface TopicDef {
  id: string;
  name: string;
  description: string;
}

export interface SubjectDefinition {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  gradient: string;
  iconName:
    | 'terminal'
    | 'code-2'
    | 'palette'
    | 'zap'
    | 'coffee'
    | 'cpu'
    | 'database'
    | 'layers'
    | 'git-branch'
    | 'braces';
  runnerType: RunnerType;
  topics: TopicDef[];
  enabled: boolean;
  order: number;
  questions: Challenge[];
}
