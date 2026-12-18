import { Router } from 'express';
import {
  cloudflareStatus,
  createDnsRecord,
  deleteDnsRecord,
  listDnsRecords,
  listZones,
} from './cloudflareService';
import { applySecretsToEnv } from './secretsVault';

const router = Router();

function errorResponse(res: import('express').Response, error: unknown): void {
  res.status(500).json({
    ok: false,
    error: 'CLOUDFLARE_ERROR',
    message: error instanceof Error ? error.message : String(error),
  });
}

/** Aplica segredos do cofre antes de usar a API. */
async function ensureToken(): Promise<void> {
  await applySecretsToEnv();
}

router.get('/', async (_req, res) => {
  try {
    await ensureToken();
    res.json({
      ok: true,
      name: 'DRAGON CODER · Cloudflare',
      status: await cloudflareStatus(),
      endpoints: {
        zones: 'GET /api/cloudflare/zones',
        dns: 'GET /api/cloudflare/zones/:id/dns',
        addDns: 'POST /api/cloudflare/zones/:id/dns',
        deleteDns: 'DELETE /api/cloudflare/zones/:id/dns/:recordId',
      },
    });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/zones', async (_req, res) => {
  try {
    await ensureToken();
    res.json({ ok: true, zones: await listZones() });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/zones/:id/dns', async (req, res) => {
  try {
    await ensureToken();
    res.json({ ok: true, records: await listDnsRecords(req.params.id) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/zones/:id/dns', async (req, res) => {
  try {
    await ensureToken();
    const body = (req.body ?? {}) as {
      type?: string;
      name?: string;
      content?: string;
      proxied?: boolean;
      ttl?: number;
    };
    if (!body.type || !body.name || !body.content) {
      res.status(400).json({ ok: false, error: 'INVALID_RECORD', message: 'Informe type, name e content.' });
      return;
    }
    const record = await createDnsRecord({
      zoneId: req.params.id,
      type: String(body.type),
      name: String(body.name),
      content: String(body.content),
      proxied: body.proxied,
      ttl: body.ttl,
    });
    res.status(201).json({ ok: true, record });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.delete('/zones/:id/dns/:recordId', async (req, res) => {
  try {
    await ensureToken();
    await deleteDnsRecord(req.params.id, req.params.recordId);
    res.json({ ok: true, message: 'Registro DNS removido.' });
  } catch (error) {
    errorResponse(res, error);
  }
});

export default router;
