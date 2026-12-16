import { Router } from 'express';
import { BOOK_CATEGORIES, PROGRAMMING_BOOKS, buildBooksKnowledge } from './programmingBooks';
import { getDaemonState, loadConfig } from './store';
import { startDaemon, isInstalled } from './installer';
import { agentsApiStatus } from './agentsService';
import { allProviderStatuses } from './aiProviders';

const router = Router();

/** Biblioteca de livros de programação que alimenta os agentes. */
router.get('/books', (_req, res) => {
  res.json({
    ok: true,
    count: PROGRAMMING_BOOKS.length,
    categories: BOOK_CATEGORIES,
    books: PROGRAMMING_BOOKS.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      category: book.category,
      level: book.level,
      description: book.description,
      chapters: book.chapters.map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        summary: chapter.summary,
      })),
    })),
  });
});

router.get('/books/:id', (req, res) => {
  const book = PROGRAMMING_BOOKS.find((item) => item.id === req.params.id);
  if (!book) {
    res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Livro não encontrado.' });
    return;
  }
  res.json({ ok: true, book });
});

router.get('/books-knowledge', (_req, res) => {
  res.json({ ok: true, knowledge: buildBooksKnowledge(20_000) });
});

/** Status dos servidores e motores — sempre pronto para decolar. */
router.get('/servers', async (_req, res) => {
  try {
    const [daemon, config, installed, agents, providers] = await Promise.all([
      getDaemonState(),
      loadConfig(),
      isInstalled(),
      agentsApiStatus(),
      Promise.resolve(allProviderStatuses()),
    ]);
    res.json({
      ok: true,
      servers: {
        daemon: {
          running: daemon.running,
          installed,
          pid: daemon.info?.pid ?? null,
          heartbeat: daemon.info?.heartbeatAt ?? null,
          action: daemon.info?.lastAction ?? null,
        },
        engines: {
          autoRun: config.autoRun,
          autoCommit: config.autoCommit,
          selfDirected: config.selfDirected,
          model: config.model,
        },
        agents: {
          online: agents.agentsOnline,
          autonomous: agents.autonomous,
          missionsTotal: agents.missionsTotal,
        },
        ai: {
          providers: providers.length,
          available: providers.filter((item) => item.available).length,
        },
        readyToLaunch: daemon.running && config.autoRun,
      },
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'SERVERS_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/** Ativa todos os servidores — "decolar". */
router.post('/servers/launch', async (_req, res) => {
  try {
    const result = await startDaemon();
    res.json({ ok: result.ok, message: result.message, result });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'LAUNCH_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

export default router;
