import { appendLog } from '../server/engines/store';
import { loadDeepWorksEnv } from '../server/engines/env';
import { runDaemonLoop } from '../server/engines/daemon';

loadDeepWorksEnv();

const once = process.argv.includes('--once');

try {
  await runDaemonLoop({ once });
} catch (error) {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  await appendLog(`DAEMON falhou: ${message.slice(0, 1_500)}`);
  console.error(message);
  process.exitCode = 1;
}
