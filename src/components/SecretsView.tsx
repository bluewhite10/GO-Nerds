import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Rocket,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';

interface SecretRecord {
  id: string;
  name: string;
  kind: string;
  provider: string;
  masked: string;
  envVarName: string;
  hint: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

interface ProviderStatus {
  id: string;
  name: string;
  tokenConfigured: boolean;
  envVarName: string;
  available: boolean;
}

const KIND_LABELS: Record<string, string> = {
  api_key: 'Chave de API',
  project_id: 'ID de projeto',
  token: 'Token',
  id: 'ID',
  other: 'Outro',
};

const PROVIDER_OPTIONS = [
  { value: 'google-gemini', label: 'Google Gemini', env: 'GEMINI_API_KEY' },
  { value: 'openai', label: 'OpenAI', env: 'OPENAI_API_KEY' },
  { value: 'anthropic', label: 'Anthropic', env: 'ANTHROPIC_API_KEY' },
  { value: 'deepseek', label: 'DeepSeek', env: 'DEEPSEEK_API_KEY' },
  { value: 'mistral', label: 'Mistral AI', env: 'MISTRAL_API_KEY' },
  { value: 'openrouter', label: 'OpenRouter', env: 'OPENROUTER_API_KEY' },
  { value: 'github', label: 'GitHub', env: 'GITHUB_TOKEN' },
  { value: 'cloudflare', label: 'Cloudflare', env: 'CLOUDFLARE_API_TOKEN' },
  { value: 'outro', label: 'Outro', env: '' },
];

export function SecretsView() {
  const [secrets, setSecrets] = useState<SecretRecord[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [servers, setServers] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('api_key');
  const [provider, setProvider] = useState('google-gemini');
  const [value, setValue] = useState('');
  const [envVarName, setEnvVarName] = useState('GEMINI_API_KEY');
  const [hint, setHint] = useState('');
  const [showValue, setShowValue] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [secretsRes, providersRes, systemsRes] = await Promise.all([
        fetch('/api/secrets').then((r) => r.json()),
        fetch('/api/secrets/providers').then((r) => r.json()),
        fetch('/api/systems/servers').then((r) => r.json()),
      ]);
      setSecrets(secretsRes.secrets ?? []);
      setProviders(providersRes.providers ?? []);
      setServers(systemsRes.servers ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2 || value.trim().length < 4) {
      setError('Informe um nome e um valor com pelo menos 4 caracteres.');
      return;
    }
    setBusy('save');
    setError(null);
    try {
      const res = await fetch('/api/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          provider,
          value: value.trim(),
          envVarName: envVarName.trim(),
          hint: hint.trim(),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'Falha ao guardar.');
      setNotice(`${data.secret.name} guardado no cofre (${data.secret.masked}).`);
      setName('');
      setValue('');
      setHint('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const apply = async () => {
    setBusy('apply');
    setError(null);
    try {
      const res = await fetch('/api/secrets/apply', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'Falha ao aplicar.');
      setNotice(data.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const launch = async () => {
    setBusy('launch');
    setError(null);
    try {
      const res = await fetch('/api/systems/servers/launch', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'Falha ao iniciar.');
      setNotice(data.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: string) => {
    setBusy(`del-${id}`);
    try {
      const res = await fetch(`/api/secrets/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'Falha ao remover.');
      setNotice('Segredo removido.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const chooseProvider = (value: string) => {
    setProvider(value);
    const option = PROVIDER_OPTIONS.find((item) => item.value === value);
    setEnvVarName(option?.env ?? '');
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ background: 'radial-gradient(700px circle at 0% 0%, var(--dragao-accent-soft), transparent 55%)' }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
              Cofre · DRAGON CODER
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              <Lock className="h-6 w-6 text-blue-600" />
              Guarde APIs e IDs em lugar secreto
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              As chaves ficam criptografadas (AES-256-GCM) em <code>.deepworks/vault</code>, fora do chat e do git.
              O valor completo nunca aparece na lista — só uma máscara. Depois aplique ao ambiente e decole.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void launch()}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
            >
              {busy === 'launch' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
              Decolar servidores
            </button>
            <button
              type="button"
              onClick={() => void apply()}
              disabled={busy !== null}
              className="dragao-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {busy === 'apply' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlock className="h-3.5 w-3.5" />}
              Aplicar ao projeto
            </button>
          </div>
        </div>

        {servers && (
          <div className="relative mt-4 flex flex-wrap gap-2 text-[11px]">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${(servers.readyToLaunch as boolean) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'}`}>
              <Server className="h-3 w-3" />
              {(servers.readyToLaunch as boolean) ? 'Pronto para decolar' : 'Daemon parado'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              <KeyRound className="h-3 w-3" />
              {providers.filter((p) => p.available).length}/{providers.length} IAs disponíveis
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-1 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
              <ShieldCheck className="h-3 w-3" />
              {secrets.length} segredo(s) guardado(s)
            </span>
          </div>
        )}
      </header>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />{notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            Guardar novo segredo
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Este formulário fica fora do chat. O valor é criptografado antes de tocar no disco.
          </p>
          <form onSubmit={save} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nome
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Chave Gemini principal"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tipo
                <select
                  value={kind}
                  onChange={(event) => setKind(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                >
                  {Object.entries(KIND_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Destino
                <select
                  value={provider}
                  onChange={(event) => chooseProvider(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                >
                  {PROVIDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Variável de ambiente
                <input
                  value={envVarName}
                  onChange={(event) => setEnvVarName(event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                  placeholder="GEMINI_API_KEY"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Valor secreto
              <div className="relative mt-1">
                <input
                  type={showValue ? 'text' : 'password'}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder="Cole aqui a chave ou ID"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-10 font-mono text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowValue((show) => !show)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showValue ? 'Ocultar valor' : 'Mostrar valor'}
                >
                  {showValue ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Dica (opcional)
              <input
                value={hint}
                onChange={(event) => setHint(event.target.value)}
                placeholder="Ex.: projeto Blue, criado em 12/2026"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
              />
            </label>
            <button
              type="submit"
              disabled={busy !== null}
              className="dragao-accent-btn inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar no cofre
            </button>
          </form>
        </section>

        <section className="dragao-surface rounded-2xl border p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Database className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              Segredos guardados
            </h2>
            <span className="text-xs text-slate-400">{secrets.length} item(s)</span>
          </div>
          {secrets.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Nenhum segredo ainda. Guarde uma chave de API ou ID de projeto ao lado.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {secrets.map((secret) => (
                <div key={secret.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-300" />
                        {secret.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {KIND_LABELS[secret.kind] ?? secret.kind} · {secret.provider}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void remove(secret.id)}
                      disabled={busy !== null}
                      className="text-slate-400 hover:text-rose-600 disabled:opacity-50"
                      aria-label="Remover segredo"
                    >
                      {busy === `del-${secret.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {secret.masked}
                    </code>
                    <code className="text-[10px] text-slate-400">{secret.envVarName || 'sem env'}</code>
                  </div>
                  {secret.hint && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{secret.hint}</p>}
                  <p className="mt-1 text-[9px] text-slate-400">
                    Guardado em {new Date(secret.createdAt).toLocaleString('pt-BR')}
                    {secret.lastUsedAt ? ` · usado em ${new Date(secret.lastUsedAt).toLocaleString('pt-BR')}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="dragao-surface rounded-2xl border p-5">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Como funciona</h2>
        <ol className="mt-3 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <li>Este painel fica <strong>fora do chat</strong> — as chaves não passam pela conversa com os agentes.</li>
          <li>Escolha o destino (Gemini, OpenAI, GitHub, Cloudflare…) e cole o valor.</li>
          <li>O valor é criptografado com <strong>AES-256-GCM</strong> e salvo em <code>.deepworks/vault</code> (ignorado pelo git).</li>
          <li>Clique em <strong>Aplicar ao projeto</strong> para carregar os segredos no ambiente.</li>
          <li>Clique em <strong>Decolar servidores</strong> para ativar daemon, motores e agentes.</li>
          <li>Os 4 agentes passam a usar as IAs configuradas para programar.</li>
        </ol>
      </section>
    </div>
  );
}
