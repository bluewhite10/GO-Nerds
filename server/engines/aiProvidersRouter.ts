import { Router } from 'express';
import {
  allProviderStatuses,
  findProvider,
  generateWithProvider,
  KNOWN_PROVIDERS,
  statusOf,
} from './aiProviders';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    name: 'DRAGON CODER AI Providers',
    description: 'Tokens e APIs de múltiplas IAs atuando dentro do sistema.',
    endpoints: {
      providers: 'GET /api/ai/providers',
      generate: 'POST /api/ai/generate',
      test: 'POST /api/ai/test',
    },
    providers: allProviderStatuses(),
  });
});

router.get('/providers', (_req, res) => {
  res.json({
    ok: true,
    providers: KNOWN_PROVIDERS.map(statusOf),
    note: 'Configure tokens via variáveis de ambiente no servidor (.env.local) ou painel da plataforma.',
  });
});

/** Gera texto/JSON com qualquer IA configurada. */
router.post('/generate', async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      provider?: string;
      model?: string;
      system?: string;
      prompt?: string;
      timeoutMs?: number;
    };
    const provider = findProvider(body.provider ?? 'google-gemini');
    if (!provider) {
      res.status(404).json({ ok: false, error: 'PROVIDER_NOT_FOUND', message: 'Provedor não encontrado.' });
      return;
    }
    const status = statusOf(provider);
    if (!status.available) {
      res.status(400).json({
        ok: false,
        error: 'TOKEN_MISSING',
        message: `Configure ${provider.envVarName} para usar ${provider.name}.`,
        provider: status,
      });
      return;
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3) {
      res.status(400).json({ ok: false, error: 'EMPTY_PROMPT', message: 'Informe um prompt.' });
      return;
    }
    let result;
    try {
      result = await generateWithProvider({
        provider,
        model: body.model || provider.models[0],
        system: typeof body.system === 'string' ? body.system : 'Você é um engenheiro de software sênior. Responda em português do Brasil.',
        prompt,
        timeoutMs: body.timeoutMs,
      });
    } catch (firstError) {
      // Gemini principal (ex.: 4-hydrogen) pode ser lento: tenta o modelo rápido
      const fallback = provider.protocol === 'google-gemini'
        ? provider.models.find((item) => /flash-lite/i.test(item))
        : undefined;
      if (!fallback) throw firstError;
      result = await generateWithProvider({
        provider,
        model: fallback,
        system: typeof body.system === 'string' ? body.system : 'Você é um engenheiro de software sênior. Responda em português do Brasil.',
        prompt,
        timeoutMs: 60_000,
      });
    }
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'GENERATION_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/** Teste rápido de conectividade com um provedor. */
router.post('/test', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { provider?: string; model?: string };
    const provider = findProvider(body.provider ?? 'google-gemini');
    if (!provider) {
      res.status(404).json({ ok: false, error: 'PROVIDER_NOT_FOUND' });
      return;
    }
    const result = await generateWithProvider({
      provider,
      model: body.model || provider.models[0],
      system: 'Responda com JSON: {"status":"ok","provider":"..."}.',
      prompt: 'Teste de conexão. Responda apenas o JSON.',
      timeoutMs: 20_000,
    });
    res.json({ ok: true, provider: provider.id, reachable: true, sample: result.text.slice(0, 300) });
  } catch (error) {
    res.status(200).json({
      ok: true,
      reachable: false,
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

export default router;
