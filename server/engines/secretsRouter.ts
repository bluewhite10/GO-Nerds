import { Router } from 'express';
import {
  applySecretsToEnv,
  deleteSecret,
  listSecrets,
  saveSecret,
} from './secretsVault';
import { allProviderStatuses } from './aiProviders';

const router = Router();

router.get('/info', (_req, res) => {
  res.json({
    ok: true,
    name: 'DRAGON CODER Secrets Vault',
    description: 'Guarde chaves de API e IDs em local secreto, fora do chat e do git.',
    security: 'Criptografado com AES-256-GCM em .deepworks/vault/ — valores nunca retornados completos.',
    endpoints: {
      info: 'GET /api/secrets/info',
      list: 'GET /api/secrets',
      save: 'POST /api/secrets',
      delete: 'DELETE /api/secrets/:id',
      apply: 'POST /api/secrets/apply',
      providers: 'GET /api/secrets/providers',
    },
  });
});

router.get('/providers', (_req, res) => {
  res.json({ ok: true, providers: allProviderStatuses() });
});

router.get('/', async (_req, res) => {
  try {
    res.json({ ok: true, secrets: await listSecrets() });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'VAULT_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

router.post('/', async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      name?: string;
      kind?: 'api_key' | 'project_id' | 'token' | 'id' | 'other';
      provider?: string;
      value?: string;
      envVarName?: string;
      hint?: string;
    };
    if (typeof body.value !== 'string' || body.value.trim().length < 4) {
      res.status(400).json({ ok: false, error: 'INVALID_VALUE', message: 'Informe o valor do segredo.' });
      return;
    }
    const secret = await saveSecret({
      name: String(body.name ?? ''),
      kind: body.kind ?? 'api_key',
      provider: String(body.provider ?? 'geral'),
      value: body.value,
      envVarName: body.envVarName,
      hint: body.hint,
    });
    res.status(201).json({ ok: true, secret });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'SAVE_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

router.post('/apply', async (_req, res) => {
  try {
    const result = await applySecretsToEnv();
    const providers = allProviderStatuses();
    res.json({
      ok: true,
      message: `${result.applied.length} segredo(s) aplicado(s) ao ambiente.`,
      applied: result.applied,
      providers,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'APPLY_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await deleteSecret(req.params.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Segredo não encontrado.' });
      return;
    }
    res.json({ ok: true, message: 'Segredo removido.' });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'DELETE_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

export default router;
