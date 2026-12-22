import type { RunnerExecutionResult } from './runnerTypes';

export interface RemoteCompileRequest {
  language: 'java' | 'python' | 'javascript' | 'cpp';
  code: string;
  stdin?: string;
}

/**
 * Dormant Judge0/Piston-style remote compiler adapter.
 * Zero network calls are ever made unless VITE_COMPILER_API_URL is explicitly configured.
 */
export function isRemoteCompilerEnabled(): boolean {
  return Boolean(import.meta.env.VITE_COMPILER_API_URL);
}

export async function executeRemoteCompile(
  req: RemoteCompileRequest
): Promise<RunnerExecutionResult> {
  const apiUrl = import.meta.env.VITE_COMPILER_API_URL as string | undefined;
  if (!apiUrl) {
    return {
      passed: false,
      stdout: '',
      stderr: 'Remote compiler API is not configured (VITE_COMPILER_API_URL not set).',
      durationMs: 0,
      assertions: [],
      engine: 'remote-adapter',
    };
  }

  const start = performance.now();
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw new Error(`Compiler API returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      stdout?: string;
      stderr?: string;
      exitCode?: number;
    };
    const passed = (data.exitCode ?? 0) === 0 && !data.stderr;
    return {
      passed,
      stdout: data.stdout ?? '',
      stderr: data.stderr ?? '',
      durationMs: Math.round(performance.now() - start),
      assertions: [{ description: 'Remote compilation exited cleanly', passed }],
      engine: 'remote-adapter',
    };
  } catch (err) {
    return {
      passed: false,
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - start),
      assertions: [],
      engine: 'remote-adapter',
    };
  }
}
