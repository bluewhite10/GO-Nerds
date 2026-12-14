import { Router } from 'express';
import { runStaticDiagnostics, extractCodeSymbols } from '../../src/utils/codeAnalyzer';

const router = Router();

interface DiagnoseBody {
  files?: Array<{ path: string; content: string; language?: string }>;
  content?: string;
  language?: string;
}

function inferLanguage(filePath: string): string {
  if (/\.tsx$/i.test(filePath)) return 'TSX';
  if (/\.ts$/i.test(filePath)) return 'TypeScript';
  if (/\.json$/i.test(filePath)) return 'JSON';
  if (/\.md$/i.test(filePath)) return 'Markdown';
  if (/\.jsx?$/i.test(filePath)) return 'JavaScript';
  if (/\.css$/i.test(filePath)) return 'CSS';
  return 'TypeScript';
}

/** Diagnóstico estático robusto, usado pelo Motor Offline e pelos agentes. */
router.post('/diagnose', (req, res) => {
  try {
    const body = (req.body ?? {}) as DiagnoseBody;
    const files: Array<{ path: string; content: string; language: string }> = [];

    if (Array.isArray(body.files)) {
      for (const file of body.files.slice(0, 200)) {
        if (typeof file?.path === 'string' && typeof file.content === 'string') {
          files.push({
            path: file.path,
            content: file.content,
            language: file.language ?? inferLanguage(file.path),
          });
        }
      }
    } else if (typeof body.content === 'string') {
      files.push({
        path: 'workspace',
        content: body.content,
        language: body.language ?? 'TypeScript',
      });
    }

    if (files.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'NO_FILES',
        message: 'Envie `content` ou uma lista `files`.',
      });
      return;
    }

    const report = files.map((file) => {
      const diagnostics = runStaticDiagnostics(file.content, file.language);
      return {
        path: file.path,
        language: file.language,
        errors: diagnostics.filter((item) => item.severity === 'error').length,
        warnings: diagnostics.filter((item) => item.severity === 'warning').length,
        notes: diagnostics.filter((item) => item.severity === 'info').length,
        diagnostics,
        symbols: extractCodeSymbols(file.content, file.language).length,
      };
    });

    res.json({
      ok: true,
      filesAnalyzed: report.length,
      totalErrors: report.reduce((sum, item) => sum + item.errors, 0),
      totalWarnings: report.reduce((sum, item) => sum + item.warnings, 0),
      report,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: 'DIAGNOSE_ERROR',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

export default router;
