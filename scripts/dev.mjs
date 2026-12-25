import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function resolvePython() {
  const candidates = [
    path.join(rootDir, '.venv312', 'Scripts', 'python.exe'),
    path.join(rootDir, '.venv', 'Scripts', 'python.exe'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore permission errors probing external paths
    }
  }
  return 'python';
}

function resolveNpmCli() {
  if (process.env.npm_execpath && fs.existsSync(process.env.npm_execpath)) {
    return process.env.npm_execpath;
  }
  const localNpmCli = path.join(rootDir, '.tools', 'node', 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (fs.existsSync(localNpmCli)) {
    return localNpmCli;
  }
  return null;
}

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function killTree(child) {
  if (!child || child.killed || !child.pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function main() {
  const children = [];
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      killTree(child);
    }
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  const backendUp = await isPortOpen(8000);
  if (backendUp) {
    console.log('[JARVIS] Backend already listening on http://127.0.0.1:8000');
  } else {
    const pythonExe = resolvePython();
    console.log(`[JARVIS] Starting FastAPI backend (${pythonExe}) on http://127.0.0.1:8000 ...`);
    const backend = spawn(
      pythonExe,
      ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', '8000'],
      { cwd: rootDir, stdio: 'inherit' }
    );
    backend.on('exit', (code) => {
      if (!shuttingDown && code !== 0 && code !== null) {
        console.error(`[JARVIS] Backend exited with code ${code}`);
        shutdown(code);
      }
    });
    children.push(backend);
  }

  const npmCli = resolveNpmCli();
  console.log('[JARVIS] Starting Vite frontend on http://127.0.0.1:5173 ...');
  const frontendCmd = npmCli ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
  const frontendArgs = npmCli
    ? [npmCli, '--prefix', 'frontend', 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173']
    : ['--prefix', 'frontend', 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'];
  const frontend = spawn(frontendCmd, frontendArgs, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: false,
  });
  frontend.on('exit', (code) => {
    if (!shuttingDown) {
      shutdown(code ?? 0);
    }
  });
  children.push(frontend);

  console.log('==========================================================');
  console.log(' JARVIS URL      : http://127.0.0.1:5173');
  console.log(' Backend Health  : http://127.0.0.1:8000/api/health');
  console.log('==========================================================');
}

main().catch((err) => {
  console.error('[JARVIS] Failed to launch dev environment:', err);
  process.exit(1);
});
