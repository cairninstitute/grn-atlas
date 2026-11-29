import { cp, mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const staging = resolve(root, '.cairn-static-public');

await rm(staging, { force: true, recursive: true });
await mkdir(resolve(staging, 'docs'), { recursive: true });

// Keep the CAIRN artifact limited to files used by the offline demonstrations.
await cp(resolve(root, 'public', 'static-data'), resolve(staging, 'static-data'), { recursive: true });
await cp(resolve(root, 'public', 'docs', 'benchmarks'), resolve(staging, 'docs', 'benchmarks'), { recursive: true });
await cp(resolve(root, 'public', 'darwin-logo.svg'), resolve(staging, 'darwin-logo.svg'));

await new Promise((resolveBuild, rejectBuild) => {
  const child = spawn('npm', ['run', 'build'], {
    cwd: root,
    env: { ...process.env, CAIRN_STATIC_DEPLOY: 'true', VITE_STATIC_DEMO: 'true' },
    stdio: 'inherit',
  });
  child.on('error', rejectBuild);
  child.on('exit', (code) => code === 0 ? resolveBuild() : rejectBuild(new Error('Vite exited with code ' + code)));
});
