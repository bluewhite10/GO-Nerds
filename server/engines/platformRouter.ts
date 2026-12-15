import { Router } from 'express';
import type { CreateTopicInput, RegisterDeviceInput } from '../../src/types/platform';
import {
  adaptDevice,
  createTopic,
  ensureUser,
  getAdaptation,
  getPreview,
  getTopic,
  getUser,
  interactTopic,
  listDevices,
  listPreviews,
  listTopics,
  listUsers,
  platformStats,
  registerDevice,
  savePreview,
  TOPIC_CATEGORIES,
} from './platformService';

const router = Router();

function errorResponse(res: import('express').Response, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  res.status(500).json({ ok: false, error: 'PLATFORM_ERROR', message });
}

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    name: 'DRAGÃO AZUL - BLUE Platform',
    tagline: 'IDs únicos, banco de dados, conhecimento compartilhado, preview amplo e auto-adaptação.',
    endpoints: {
      stats: 'GET /api/platform/stats',
      user: 'POST /api/platform/users',
      userGet: 'GET /api/platform/users/:id',
      users: 'GET /api/platform/users',
      device: 'POST /api/platform/devices',
      adaptation: 'GET /api/platform/devices/:id/adaptation',
      devices: 'GET /api/platform/devices',
      topics: 'GET /api/platform/topics',
      topic: 'GET /api/platform/topics/:id',
      topicCreate: 'POST /api/platform/topics',
      topicInteract: 'POST /api/platform/topics/:id/interact',
      preview: 'POST /api/platform/previews',
      previews: 'GET /api/platform/previews',
      previewGet: 'GET /api/platform/previews/:id',
      categories: 'GET /api/platform/categories',
    },
  });
});

router.get('/stats', async (_req, res) => {
  try {
    res.json({ ok: true, stats: await platformStats() });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/categories', (_req, res) => {
  res.json({ ok: true, categories: TOPIC_CATEGORIES });
});

/* --------------------------- usuários --------------------------- */

router.post('/users', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { handle?: string; displayName?: string };
    const handle = typeof body.handle === 'string' ? body.handle.trim() : '';
    if (handle.length < 2) {
      res.status(400).json({ ok: false, error: 'INVALID_HANDLE', message: 'Informe um handle com pelo menos 2 caracteres.' });
      return;
    }
    const user = await ensureUser({ handle, displayName: body.displayName });
    res.status(201).json({ ok: true, user });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/users', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(500, Number(req.query.limit) || 100));
    res.json({ ok: true, users: await listUsers(limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/users/:id', async (req, res) => {
  try {
    const user = await getUser(req.params.id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Usuário não encontrado.' });
      return;
    }
    res.json({ ok: true, user });
  } catch (error) {
    errorResponse(res, error);
  }
});

/* --------------------------- dispositivos --------------------------- */

router.post('/devices', async (req, res) => {
  try {
    const body = (req.body ?? {}) as RegisterDeviceInput;
    if (typeof body.userId !== 'string' || body.userId.trim().length === 0) {
      res.status(400).json({ ok: false, error: 'INVALID_USER', message: 'Informe o userId.' });
      return;
    }
    const result = await registerDevice(body);
    res.status(201).json({ ok: true, ...result });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/devices', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(500, Number(req.query.limit) || 100));
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    res.json({ ok: true, devices: await listDevices(userId, limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/devices/:id/adaptation', async (req, res) => {
  try {
    const adaptation = (await getAdaptation(req.params.id)) ?? (await adaptDevice(req.params.id));
    res.json({ ok: true, adaptation });
  } catch (error) {
    errorResponse(res, error);
  }
});

/* --------------------------- tópicos --------------------------- */

router.get('/topics', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 50));
    res.json({ ok: true, topics: await listTopics({ category: category as never, search, limit }) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/topics/:id', async (req, res) => {
  try {
    const topic = await getTopic(req.params.id);
    if (!topic) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Tópico não encontrado.' });
      return;
    }
    await interactTopic(topic.id, 'view');
    res.json({ ok: true, topic: { ...topic, views: topic.views + 1 } });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/topics', async (req, res) => {
  try {
    const body = (req.body ?? {}) as CreateTopicInput;
    if (typeof body.title !== 'string' || body.title.trim().length < 3) {
      res.status(400).json({ ok: false, error: 'INVALID_TITLE', message: 'Título muito curto.' });
      return;
    }
    if (typeof body.content !== 'string' || body.content.trim().length < 10) {
      res.status(400).json({ ok: false, error: 'INVALID_CONTENT', message: 'Conteúdo muito curto.' });
      return;
    }
    const topic = await createTopic(body);
    res.status(201).json({ ok: true, topic });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/topics/:id/interact', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { kind?: string };
    const kind = body.kind === 'helpful' ? 'helpful' : 'view';
    const topic = await interactTopic(req.params.id, kind);
    if (!topic) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Tópico não encontrado.' });
      return;
    }
    res.json({ ok: true, topic });
  } catch (error) {
    errorResponse(res, error);
  }
});

/* --------------------------- previews --------------------------- */

router.get('/previews', async (req, res) => {
  try {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : undefined;
    const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 50));
    res.json({ ok: true, previews: await listPreviews(ownerId, limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/previews/:id', async (req, res) => {
  try {
    const preview = await getPreview(req.params.id);
    if (!preview) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Preview não encontrado.' });
      return;
    }
    res.json({ ok: true, preview });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/previews', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Parameters<typeof savePreview>[0];
    if (typeof body?.ownerId !== 'string' || body.ownerId.trim().length === 0) {
      res.status(400).json({ ok: false, error: 'INVALID_OWNER', message: 'Informe o ownerId.' });
      return;
    }
    if (typeof body.html !== 'string') {
      res.status(400).json({ ok: false, error: 'INVALID_HTML', message: 'Informe o HTML do preview.' });
      return;
    }
    const preview = await savePreview(body);
    res.status(201).json({ ok: true, preview });
  } catch (error) {
    errorResponse(res, error);
  }
});

export default router;
