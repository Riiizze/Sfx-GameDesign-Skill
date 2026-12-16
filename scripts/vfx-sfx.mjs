#!/usr/bin/env node
// Prefer the user's selected interpreter, then compatible local Python runtimes.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const win = process.platform === 'win32';
const script = fileURLToPath(new URL('./vfx_sfx.py', import.meta.url));
const runtime = join(homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime',
                     'dependencies', 'python', win ? 'python.exe' : 'bin/python3');
const choices = process.env.SFX_PYTHON ? [[process.env.SFX_PYTHON]] : [
  ...(process.env.VIRTUAL_ENV ? [[join(process.env.VIRTUAL_ENV, win ? 'Scripts/python.exe' : 'bin/python')]] : []),
  ...(existsSync(runtime) ? [[runtime]] : []),
  ...(win ? [['py', '-3'], ['python']] : [['python3'], ['python']])
];
const options = {windowsHide:true, env:{...process.env, PYTHONDONTWRITEBYTECODE:'1'}};
const found = choices.find(([exe,...args]) => spawnSync(exe, [...args, '-c',
  'import sys,numpy;sys.exit(sys.version_info<(3,10))'], {...options, timeout:10000}).status === 0);
if (!found) {
  console.error('Python 3.10+ dan NumPy diperlukan. Atur SFX_PYTHON ke interpreter yang sesuai.');
  process.exitCode=1;
} else {
  const [exe, ...prefix] = found;
  const p = spawnSync(exe, [...prefix, '-B', script, ...process.argv.slice(2)], {...options, stdio:'inherit'});
  if (p.error) console.error(p.error.message);
  process.exitCode = p.status ?? 1;
}
