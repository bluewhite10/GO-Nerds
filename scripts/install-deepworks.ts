import { loadDeepWorksEnv } from '../server/engines/env';
import { installDaemon } from '../server/engines/installer';

loadDeepWorksEnv();
const result = await installDaemon();
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
