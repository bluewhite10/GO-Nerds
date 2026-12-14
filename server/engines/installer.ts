import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  DAEMON_CMD_FILE,
  DAEMON_LOG_FILE,
  DAEMON_SCRIPT,
  NODE_EXE,
  PROJECT_ROOT,
  STARTUP_DIR,
  STARTUP_FILE,
  TSX_CLI,
  ensureDeepWorksDirs,
  sleep,
} from './paths';
import {
  appendLog,
  clearHeartbeat,
  getDaemonState,
  isPidAlive,
  loadConfig,
  readHeartbeat,
} from './store';

export interface DaemonAction {
  ok: boolean;
  message: string;
  installed: boolean;
  running: boolean;
  pid: number | null;
}

function quote(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

async function writeDaemonCmd(): Promise<void> {
  const content = [
    '@echo off',
    `cd /d ${quote(PROJECT_ROOT)}`,
    `${quote(NODE_EXE)} ${quote(TSX_CLI)} ${quote(DAEMON_SCRIPT)} >> ${quote(DAEMON_LOG_FILE)} 2>&1`,
    '',
  ].join('\r\n');
  await fsp.mkdir(path.dirname(DAEMON_CMD_FILE), { recursive: true });
  await fsp.writeFile(DAEMON_CMD_FILE, content, 'utf8');
}

async function writeStartupEntry(): Promise<void> {
  const content = [
    'Set WshShell = CreateObject("WScript.Shell")',
    `WshShell.Run Chr(34) & ${quote(DAEMON_CMD_FILE)} & Chr(34), 0, False`,
    '',
  ].join('\r\n');
  await fsp.mkdir(STARTUP_DIR, { recursive: true });
  await fsp.writeFile(STARTUP_FILE, content, 'utf8');
}

export async function isInstalled(): Promise<boolean> {
  try {
    await fsp.access(STARTUP_FILE);
    return true;
  } catch {
    return false;
  }
}

export async function daemonActionState(): Promise<DaemonAction> {
  const state = await getDaemonState();
  return {
    ok: true,
    message: state.running ? 'Daemon ativo.' : 'Daemon parado.',
    installed: await isInstalled(),
    running: state.running,
    pid: state.info?.pid ?? null,
  };
}

export async function startDaemon(): Promise<DaemonAction> {
  await ensureDeepWorksDirs();
  await writeDaemonCmd().catch(() => undefined);
  const state = await getDaemonState();
  if (state.running) {
    return {
      ok: true,
      message: 'O daemon já está em execução.',
      installed: await isInstalled(),
      running: true,
      pid: state.info?.pid ?? null,
    };
  }

  try {
    const child = spawn(NODE_EXE, [TSX_CLI, DAEMON_SCRIPT], {
      cwd: PROJECT_ROOT,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: process.env,
    });
    child.unref();
  } catch (error) {
    return {
      ok: false,
      message: `Falha ao iniciar o daemon: ${error instanceof Error ? error.message : String(error)}`,
      installed: await isInstalled(),
      running: false,
      pid: null,
    };
  }

  await sleep(1_500);
  const after = await getDaemonState();
  if (after.running) {
    await appendLog('DAEMON iniciado pelo app.');
  }
  return {
    ok: after.running,
    message: after.running
      ? 'Daemon iniciado e gerando em segundo plano.'
      : 'O daemon foi disparado, mas ainda não enviou heartbeat. Verifique o log.',
    installed: await isInstalled(),
    running: after.running,
    pid: after.info?.pid ?? null,
  };
}

export async function stopDaemon(): Promise<DaemonAction> {
  const info = await readHeartbeat();
  const installed = await isInstalled();
  if (!info || !isPidAlive(info.pid)) {
    await clearHeartbeat();
    return {
      ok: true,
      message: 'O daemon já estava parado.',
      installed,
      running: false,
      pid: null,
    };
  }

  const pid = info.pid;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    // already gone
  }
  await sleep(1_200);
  if (isPidAlive(pid)) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // already gone
    }
    await sleep(400);
  }
  await clearHeartbeat();
  await appendLog('DAEMON interrompido pelo app.');
  return {
    ok: !isPidAlive(pid),
    message: isPidAlive(pid)
      ? 'Não foi possível encerrar o processo do daemon.'
      : 'Daemon interrompido.',
    installed,
    running: false,
    pid: null,
  };
}

export async function installDaemon(): Promise<DaemonAction> {
  await ensureDeepWorksDirs();
  await writeDaemonCmd();
  await writeStartupEntry();
  await appendLog('DAEMON instalado na inicialização do Windows.');
  const started = await startDaemon();
  return {
    ...started,
    installed: true,
    message: `Instalado na inicialização do Windows. ${started.message}`,
  };
}

export async function uninstallDaemon(): Promise<DaemonAction> {
  await stopDaemon();
  await fsp.rm(STARTUP_FILE, { force: true }).catch(() => undefined);
  await fsp.rm(DAEMON_CMD_FILE, { force: true }).catch(() => undefined);
  await appendLog('DAEMON removido da inicialização do Windows.');
  return {
    ok: true,
    message: 'Daemon removido da inicialização. A fila e os históricos foram preservados.',
    installed: false,
    running: false,
    pid: null,
  };
}

export async function maybeAutoStartDaemon(): Promise<void> {
  try {
    if (!(await isInstalled())) return;
    const config = await loadConfig();
    if (!config.autoRun) return;
    const state = await getDaemonState();
    if (state.running) return;
    await appendLog('DAEMON ausente na inicialização do servidor; iniciando automaticamente.');
    await startDaemon();
  } catch {
    // never block server startup
  }
}
