export * from './runnerTypes';
export * from './jsRunner';
export * from './webLabRunner';
export * from './pythonRunner';
export * from './javaRunner';
export * from './remoteCompilerAdapter';

export function normalizeFillAnswer(input: string): string {
  return input
    .trim()
    .replace(/"/g, "'")
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
