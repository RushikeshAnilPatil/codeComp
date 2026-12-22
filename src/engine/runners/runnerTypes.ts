export interface AssertionResult {
  description: string;
  passed: boolean;
  detail?: string;
}

export interface RunnerExecutionResult {
  passed: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  assertions: AssertionResult[];
  timedOut?: boolean;
  engine: 'js-worker' | 'web-lab' | 'python-deterministic' | 'python-pyodide' | 'java-deterministic' | 'remote-adapter';
}
