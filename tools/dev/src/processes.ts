import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

type Settings = Readonly<Record<string, string>>;

/** Runs one of the repository's own scripts and waits until it has finished. */
export async function runScript(name: string): Promise<void> {
  const child = spawn('pnpm', [name], { cwd: ROOT, stdio: 'inherit' });
  const code = await new Promise((resolve) => child.once('exit', resolve));
  if (code !== 0) throw new Error(`pnpm ${name} failed`);
}

export interface Background {
  readonly stop: () => void;
}

/** Runs a package's script until it is stopped. If it ends by itself, `onExit` hears of it. */
export function startScript(
  packageName: string,
  script: string,
  settings: Settings,
  onExit: () => void,
): Background {
  const child = spawn('pnpm', ['--filter', packageName, 'run', script], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...settings },
  });
  child.once('exit', onExit);
  return { stop: () => child.kill() };
}
