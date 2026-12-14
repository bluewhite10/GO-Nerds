import { loadDeepWorksEnv } from '../server/engines/env';
import { uninstallDaemon } from '../server/engines/installer';

loadDeepWorksEnv();
const result = await uninstallDaemon();
console.log(JSON.stringify(result, null, 2));
