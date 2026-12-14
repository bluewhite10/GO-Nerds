import {
  appendLog,
  clearHeartbeat,
  getDaemonState,
  listTasks,
  loadConfig,
  recoverInterruptedTasks,
  touchHeartbeat,
  writeHeartbeat,
} from './store';
import { maybePlanSelfTask, processNextTask } from './orchestrator';
import { sleep } from './paths';

export interface DaemonOptions {
  once?: boolean;
}

let stopping = false;

export async function runDaemonLoop(options: DaemonOptions = {}): Promise<void> {
  if (options.once) {
    await writeHeartbeat('execução única');
    try {
      const result = await processNextTask();
      await appendLog(`ONCE: ${result.message ?? 'sem tarefas'}`);
    } finally {
      await clearHeartbeat();
    }
    return;
  }

  const current = await getDaemonState();
  if (current.running && current.info?.pid !== process.pid) {
    await appendLog(`DAEMON já está ativo (pid ${current.info?.pid}). Encerrando duplicado.`);
    return;
  }

  await writeHeartbeat('iniciando');
  await appendLog('DAEMON iniciado. Automação local do DeepWorks ativa.');
  await recoverInterruptedTasks().catch(() => undefined);

  stopping = false;
  const onSignal = () => {
    stopping = true;
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  let lastAction = 'aguardando tarefas';
  let lastPlanAttempt = 0;
  let heartbeatBusy = false;

  const heartbeatTimer = setInterval(() => {
    if (heartbeatBusy) return;
    heartbeatBusy = true;
    void touchHeartbeat(lastAction)
      .catch(() => undefined)
      .finally(() => {
        heartbeatBusy = false;
      });
  }, 5_000);

  try {
    while (!stopping) {
      try {
        const config = await loadConfig();
        await touchHeartbeat(lastAction);

        if (config.autoRun) {
          const tasks = await listTasks();
          const hasQueued = tasks.some((task) => task.status === 'queued');
          if (hasQueued) {
            lastAction = 'executando uma tarefa da fila';
            const result = await processNextTask();
            lastAction = result.processed
              ? `última execução: ${result.runStatus ?? 'concluída'}`
              : (result.message ?? 'aguardando');
          } else if (config.selfDirected) {
            const now = Date.now();
            if (now - lastPlanAttempt > 5 * 60_000) {
              lastPlanAttempt = now;
              lastAction = 'Architect avaliando próxima melhoria';
              const planned = await maybePlanSelfTask();
              lastAction = planned
                ? `Architect enfileirou: ${planned.title}`
                : 'autonomia aguardando janela';
            }
          } else {
            lastAction = 'aguardando tarefas da fila';
          }
        } else {
          lastAction = 'automação pausada (autoRun desligado)';
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await appendLog(`LOOP erro: ${message.slice(0, 400)}`);
        lastAction = 'erro no ciclo; tentando novamente';
        await sleep(2_000);
      }
      await sleep(4_000);
    }
  } finally {
    clearInterval(heartbeatTimer);
    await clearHeartbeat();
    await appendLog('DAEMON encerrado.');
  }
}
