import { cleanupSandbox, prepareSandbox, runTests, runTypecheck } from '../server/engines/sandbox';
import { isGitRepo } from '../server/engines/git';
import { PROJECT_ROOT, TSC_BIN, TSX_CLI, DAEMON_SCRIPT } from '../server/engines/paths';
import fsp from 'node:fs/promises';

const runId = `selfcheck_${Date.now().toString(36)}`;
let failed = false;

async function exists(filePath: string): Promise<boolean> {
  try {
    await fsp.access(filePath);
    return true;
  } catch {
    return false;
  }
}

console.log('DEEPWORKS — autodiagnóstico');
console.log(`raiz: ${PROJECT_ROOT}`);
console.log(`git: ${(await isGitRepo()) ? 'ok' : 'AUSENTE'}`);
for (const [label, filePath] of [
  ['tsx', TSX_CLI],
  ['tsc', TSC_BIN],
  ['daemon', DAEMON_SCRIPT],
] as const) {
  const ok = await exists(filePath);
  console.log(`${label}: ${ok ? 'ok' : 'AUSENTE'} (${filePath})`);
  if (!ok) failed = true;
}

const startedAt = Date.now();
console.log('\npreparando sandbox isolado…');
const sandboxRoot = await prepareSandbox(runId);
console.log(`sandbox pronto em ${Date.now() - startedAt}ms`);

const typecheck = await runTypecheck(sandboxRoot);
console.log(`typecheck: ${typecheck.ok ? 'OK' : 'FALHOU'} (${typecheck.durationMs}ms)`);
if (!typecheck.ok) {
  console.log(typecheck.output.slice(-2_000));
  failed = true;
}

const tests = await runTests(sandboxRoot);
console.log(`testes: ${tests.ok ? 'OK' : 'FALHOU'} (${tests.durationMs}ms, ${tests.files.length} arquivo(s))`);
if (!tests.ok) {
  console.log(tests.output.slice(-2_000));
  failed = true;
}

if (process.argv.includes('--keep')) {
  console.log(`sandbox preservado: ${sandboxRoot}`);
} else {
  await cleanupSandbox(runId);
  console.log('sandbox removido.');
}

console.log(failed ? '\nRESULTADO: FALHOU' : '\nRESULTADO: OK');
if (failed) process.exitCode = 1;
