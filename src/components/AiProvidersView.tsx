import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  ExternalLink,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface ProviderStatus {
  id: string;
  name: string;
  protocol: string;
  tokenConfigured: boolean;
  envVarName: string;
  models: string[];
  available: boolean;
}

export function AiProvidersView() {
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [selected, setSelected] = useState<ProviderStatus | null>(null);
  const [model, setModel] = useState('');
  const [prompt, setPrompt] = useState('Explique em uma frase o que é DRAGON CODER.');
  const [response, setResponse] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/providers');
      const data = await res.json();
      setProviders(data.providers ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const test = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!selected) return;
    setBusy('test');
    setError(null);
    setResponse(null);
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: selected.id, model: model || selected.models[0] }),
      });
      const data = await res.json();
      setResponse(
        data.reachable
          ? `✅ ${selected.name} respondeu: ${data.sample}`
          : `❌ ${data.message ?? 'Não foi possível conectar.'}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const generate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    if (prompt.trim().length < 3) {
      setError('Escreva um prompt com pelo menos 3 caracteres.');
      return;
    }
    setBusy('generate');
    setError(null);
    setResponse(null);
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selected.id,
          model: model || selected.models[0],
          prompt,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'Falha na geração.');
      setResponse(`${data.text}\n\n— ${data.providerId}/${data.model} · ${data.usage.totalTokens} tokens`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const choose = (provider: ProviderStatus) => {
    setSelected(provider);
    setModel(provider.models[0] ?? '');
    setResponse(null);
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ background: 'radial-gradient(700px circle at 0% 0%, var(--dragao-accent-soft), transparent 55%)' }}
          aria-hidden="true"
        />
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
            IAs & Tokens
          </p>
          <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            <KeyRound className="h-6 w-6 text-blue-600" />
            Múltiplas IAs dentro do DRAGON CODER
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Configure tokens de outras IAs (OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter) e
            deixe os 4 agentes escolherem o melhor modelo para cada missão. Ollama roda local sem token.
          </p>
          <code className="mt-2 block text-[10px] text-slate-400">
            GET /api/ai/providers · POST /api/ai/generate · POST /api/ai/test
          </code>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="dragao-surface rounded-2xl border p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Server className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              Provedores disponíveis
            </h2>
            <button type="button" onClick={() => void load()} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tokens lidos de variáveis de ambiente no servidor (.env.local).
          </p>

          <div className="mt-4 space-y-2">
            {providers.map((provider) => {
              const active = selected?.id === provider.id;
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => choose(provider)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                    active
                      ? 'border-blue-400 bg-blue-50 dark:bg-blue-500/10'
                      : 'border-slate-200 hover:border-blue-300 dark:border-slate-800'
                  }`}
                >
                  <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    provider.available
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
                  }`}>
                    {provider.available ? <CheckCircle2 className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <strong className="truncate text-sm text-slate-900 dark:text-white">{provider.name}</strong>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {provider.protocol}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[10px] text-slate-400">
                      {provider.envVarName === 'NONE' ? '_local_' : provider.envVarName}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[10px] font-semibold ${
                    provider.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}>
                    {provider.available ? 'pronto' : 'sem token'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-300" />
            Usar {selected?.name ?? 'uma IA'}
          </h2>
          {selected ? (
            <>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Modelo
                  <select
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                  >
                    {selected.models.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void test()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
                >
                  {busy === 'test' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CircleDot className="h-3.5 w-3.5" />}
                  Testar conexão
                </button>
              </div>

              <form onSubmit={generate} className="mt-4 space-y-3">
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={4}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
                >
                  {busy === 'generate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Gerar com {selected.name}
                </button>
              </form>

              {response && (
                <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
                  {response}
                </pre>
              )}
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Selecione um provedor à esquerda para testar e gerar.
            </p>
          )}
        </section>
      </div>

      <section className="dragao-surface rounded-2xl border p-5">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Como adicionar um token</h2>
        <ol className="mt-3 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <li>Crie uma chave de API no site do provedor (ex.: OpenAI, Anthropic, DeepSeek).</li>
          <li>Adicione a variável no arquivo <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.env.local</code> do servidor: <code>OPENAI_API_KEY=sk-...</code>.</li>
          <li>Ou configure no painel da plataforma de deploy (Render/Cloudflare) em Environment Variables.</li>
          <li>Reinicie o servidor e clique em atualizar: o provedor aparecerá como <strong>pronto</strong>.</li>
          <li>Os 4 agentes podem então gerar código com qualquer provedor via <code>/api/ai/generate</code>.</li>
        </ol>
        <a
          href="/api/ai/providers"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300"
        >
          <ExternalLink className="h-3 w-3" /> Ver status bruto dos provedores
        </a>
      </section>
    </div>
  );
}
