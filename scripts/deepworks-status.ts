import { loadDeepWorksEnv } from '../server/engines/env';
import {
  getDaemonState,
  listRuns,
  listTasks,
  loadConfig,
  readLogTail,
} from '../server/engines/store';
import { isInstalled } from '../server/engines/installer';

loadDeepWorksEnv();

const [daemon, tasks, runs, config, installed, log] = await Promise.all([
  getDaemonState(),
  listTasks(),
  listRuns(5),
  loadConfig(),
  isInstalled(),
  readLogTail(10),
]);

console.log('DEEPWORKS — status');
console.log(`instalado: ${installed ? 'sim' : 'não'}`);
console.log(`daemon: ${daemon.running ? `ativo (pid ${daemon.info?.pid})` : 'parado'}`);
console.log(`config: autoRun=${config.autoRun} autoCommit=${config.autoCommit} selfDirected=${config.selfDirected} modelo=${config.model}`);
console.log(`fila: ${tasks.filter((task) => task.status === 'queued').length} pendente(s), ${tasks.length} total`);
if (runs.length > 0) {
  console.log('últimas execuções:');
  for (const run of runs) {
    console.log(`- ${run.id} [${run.status}] ${run.taskTitle}${run.commitHash ? ` commit=${run.commitHash}` : ''}`);
  }
}
if (log.length > 0) {
  console.log('log:');
  for (const line of log) console.log(`  ${line}`);
}
