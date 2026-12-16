import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCode2,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { WhiteLanguage, WhiteScript } from '../types/whitecode';
import { WHITE_LANGUAGES } from '../types/whitecode';

interface ComposeResponse {
  ok: boolean;
  script?: WhiteScript;
  output?: string;
  error?: string;
  message?: string;
}

const LANGUAGE_COLORS: Record<WhiteLanguage, string> = {
  html: 'text-orange-600 dark:text-orange-300',
  css: 'text-blue-600 dark:text-blue-300',
  javascript: 'text-amber-600 dark:text-amber-300',
  typescript: 'text-blue-700 dark:text-blue-400',
  tsx: 'text-cyan-600 dark:text-cyan-300',
  python: 'text-emerald-600 dark:text-emerald-300',
  sql: 'text-violet-600 dark:text-violet-300',
  json: 'text-yellow-600 dark:text-yellow-400',
  markdown: 'text-slate-600 dark:text-slate-300',
  shell: 'text-green-600 dark:text-green-300',
  text: 'text-slate-500 dark:text-slate-400',
};

interface DraftBlock {
  language: WhiteLanguage;
  name: string;
  content: string;
  enabled: boolean;
}

const STARTER_BLOCKS: DraftBlock[] = [
  {
    language: 'html',
    name: 'index.html',
    content: '<main>\n  <h1>DRAGON CODER</h1>\n  <p>Um script, várias linguagens.</p>\n</main>',
    enabled: true,
  },
  {
    language: 'css',
    name: 'estilo.css',
    content: 'main { font-family: system-ui; padding: 32px; }\nh1 { color: #2563eb; }',
    enabled: true,
  },
  {
    language: 'javascript',
    name: 'app.js',
    content: "document.querySelector('h1')?.addEventListener('click', () => alert('Olá!'));",
    enabled: true,
  },
];

export function WhitecodeView() {
  const [name, setName] = useState('Meu Whitecode');
  const [blocks, setBlocks] = useState<DraftBlock[]>(STARTER_BLOCKS);
  const [script, setScript] = useState<WhiteScript | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const languages = useMemo(() => Array.from(new Set(blocks.map((block) => block.language))), [blocks]);

  const updateBlock = (index: number, patch: Partial<DraftBlock>) => {
    setBlocks((prev) => prev.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  };

  const compose = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      setBusy(true);
      setError(null);
      try {
        const response = await fetch('/api/coder/compose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, blocks }),
        });
        const data = (await response.json()) as ComposeResponse;
        if (!data.ok || !data.script) throw new Error(data.message ?? 'Falha ao compor.');
        setScript(data.script);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    },
    [name, blocks],
  );

  const download = () => {
    if (!script) return;
    const blob = new Blob([script.output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${script.name.replace(/\s+/g, '-').toLowerCase()}.whitecode.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ background: 'radial-gradient(700px circle at 100% 0%, var(--dragao-accent-soft), transparent 55%)' }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
              Whitecode · DRAGON CODER
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              <FileCode2 className="h-6 w-6 text-violet-600" />
              Um script. Todas as linguagens.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Junte HTML, CSS, JavaScript, TypeScript, Python, SQL e mais em blocos nomeados.
              O Whitecode concatena tudo em um único script e permite combinar grupos diferentes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
              <Layers className="h-3 w-3" /> {languages.length} linguagem(ns)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {WHITE_LANGUAGES.length} suportadas
            </span>
          </div>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={compose} className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="dragao-surface rounded-2xl border p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Wand2 className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              Blocos do script
            </h2>
            <button
              type="button"
              onClick={() =>
                setBlocks((prev) => [
                  ...prev,
                  { language: 'typescript', name: `bloco-${prev.length + 1}.ts`, content: '', enabled: true },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Bloco
            </button>
          </div>

          <label className="mt-4 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Nome do Whitecode
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
          </label>

          <div className="mt-4 space-y-3">
            {blocks.map((block, index) => {
              const open = expanded === `${index}`;
              return (
                <div key={index} className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : `${index}`)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      {open ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" /> : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
                      <span className={`text-xs font-bold uppercase ${LANGUAGE_COLORS[block.language]}`}>
                        {block.language}
                      </span>
                      <span className="truncate font-mono text-xs text-slate-700 dark:text-slate-200">{block.name}</span>
                    </button>
                    <label className="flex items-center gap-1 text-[10px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={block.enabled}
                        onChange={(event) => updateBlock(index, { enabled: event.target.checked })}
                        className="accent-blue-600"
                      />
                      ativo
                    </label>
                    <button
                      type="button"
                      onClick={() => setBlocks((prev) => prev.filter((_, i) => i !== index))}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label="Remover bloco"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {open && (
                    <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={block.name}
                          onChange={(event) => updateBlock(index, { name: event.target.value })}
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                        />
                        <select
                          value={block.language}
                          onChange={(event) => updateBlock(index, { language: event.target.value as WhiteLanguage })}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                        >
                          {WHITE_LANGUAGES.map((language) => (
                            <option key={language} value={language}>{language}</option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        value={block.content}
                        onChange={(event) => updateBlock(index, { content: event.target.value })}
                        rows={7}
                        placeholder={`Código ${block.language}…`}
                        className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Compor Whitecode
            </button>
            {script && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(script.output).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
                <button
                  type="button"
                  onClick={download}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" /> Baixar
                </button>
              </>
            )}
          </div>
        </section>

        <section className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Code2 className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            Script resultante
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Gerado com ID único e versionamento. Pronto para o mercado internacional.
          </p>
          {script ? (
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono">{script.id}</span>
                <span>v{script.version} · {new Date(script.updatedAt).toLocaleString('pt-BR')}</span>
              </div>
              <pre className="mt-2 max-h-[560px] overflow-auto rounded-xl bg-slate-950 p-4 text-[11px] leading-relaxed text-slate-100">
                {script.output}
              </pre>
            </div>
          ) : (
            <div className="mt-4 flex min-h-[300px] items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Monte seus blocos e clique em <strong className="mx-1">Compor Whitecode</strong> para ver o script.
            </div>
          )}
        </section>
      </form>
    </div>
  );
}
