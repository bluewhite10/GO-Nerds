import { Router } from 'express';
import { analyzeIntent, clarifyPrompt } from './intentEngine';
import {
  composeGroup,
  composeScript,
  detectLanguages,
  flattenScript,
  WHITE_LANGUAGES,
} from './whitecodeEngine';

const router = Router();

/** Interpreta o que o usuário quis dizer — usado pelo Campo e pelo chat. */
router.post('/intent', (req, res) => {
  try {
    const body = (req.body ?? {}) as { message?: string; clarify?: boolean };
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length === 0) {
      res.status(400).json({ ok: false, error: 'EMPTY_MESSAGE', message: 'Informe uma mensagem.' });
      return;
    }
    const analysis = analyzeIntent(message);
    res.json({
      ok: true,
      analysis,
      ...(body.clarify ? { clarifiedPrompt: clarifyPrompt(message) } : {}),
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'INTENT_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/** Compõe um Whitecode (grupo de linguagens) a partir de blocos. */
router.post('/compose', (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      name?: string;
      blocks?: Array<{ language: string; name: string; content: string; enabled?: boolean }>;
      groups?: Array<{ name: string; blocks: Array<{ language: string; name: string; content: string; enabled?: boolean }> }>;
    };
    if (Array.isArray(body.groups) && body.groups.length > 0) {
      const groups = body.groups.map((group) =>
        composeGroup({
          name: group.name,
          blocks: (group.blocks ?? []).map((block) => ({
            language: block.language as never,
            name: block.name,
            content: String(block.content ?? ''),
            enabled: block.enabled,
          })),
        }),
      );
      const script = composeScript(body.name ?? 'whitecode', groups);
      res.status(201).json({ ok: true, script, output: script.output });
      return;
    }

    const blocks = Array.isArray(body.blocks) ? body.blocks : [];
    if (blocks.length === 0) {
      res.status(400).json({ ok: false, error: 'NO_BLOCKS', message: 'Informe ao menos um bloco.' });
      return;
    }
    const group = composeGroup({
      name: body.name ?? 'Grupo',
      blocks: blocks.map((block) => ({
        language: block.language as never,
        name: block.name,
        content: String(block.content ?? ''),
        enabled: block.enabled,
      })),
    });
    const script = composeScript(body.name ?? 'whitecode', [group]);
    res.status(201).json({ ok: true, group, script, output: script.output });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'COMPOSE_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

router.get('/languages', (_req, res) => {
  res.json({ ok: true, languages: WHITE_LANGUAGES });
});

router.post('/detect', (req, res) => {
  const body = (req.body ?? {}) as { text?: string };
  const text = typeof body.text === 'string' ? body.text : '';
  res.json({ ok: true, languages: detectLanguages(text) });
});

export default router;
