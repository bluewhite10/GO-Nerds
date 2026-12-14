import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock3,
  Code2,
  Cpu,
  Download,
  FileCode2,
  GitCommit,
  Hammer,
  KeyRound,
  ListChecks,
  Loader2,
  Pause,
  Play,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  User,
  Wand2,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { deepworksService } from '../services/deepworksService';
import type {
  DeepWorksEngineId,
  DeepWorksPhase,
  DeepWorksPhaseStatus,
  DeepWorksRun,
  DeepWorksRunStatus,
  DeepWorksSnapshot,
  DeepWorksTaskKind,
  DeepWorksTaskStatus,
} from '../types/deepworks';

type DisplayStatus = DeepWorksTaskStatus | DeepWorksRunStatus;

const STATUS_META: Record<DisplayStatus, { label: string; className: string }> = {
  queued: {
    label: 'Na fila',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  running: {
    label: 'Executando',
    className: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  },
  passed: {
    label: 'Validado',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  failed: {
    label: 'Falhou',
    className: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  cancelled: {
    label: 'Cancelado',
    className: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  },
  committed: {
    label: 'Commitado',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  blocked: {
    label: 'Bloqueado',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
};

const PHASE_META: Record<
  DeepWorksPhaseStatus,
  { icon: LucideIcon; className: string; dot: string }
> = {
  pending: { icon: Clock3, className: 'text-slate-400 dark:text-slate-500', dot: 'bg-slate-300 dark:bg-slate-600' },
  running: { icon: Loader2, className: 'text-blue-600 dark:text-blue-300', dot: 'bg-blue-500' },
  passed: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  failed: { icon: XCircle, className: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
  skipped: { icon: CircleDot, className: 'text-slate-400 dark:text-slate-500', dot: 'bg-slate-400' },
};

const ENGINE_META: Record<
  DeepWorksEngineId,
  { title: string; subtitle: string; icon: LucideIcon }
> = {
  architect: { title: 'Architect', subtitle: 'Planeja a entrega', icon: BrainCircuit },
  core: { title: 'Core', subtitle: 'Gera o código', icon: Code2 },
  shield: { title: 'Shield', subtitle: 'Sandbox + typecheck', icon: ShieldCheck },
  forge: { title: 'Forge', subtitle: 'Testes + commit', icon: Hammer },
};

const ENGINE_ORDER: DeepWorksEngineId[] = ['architect', 'core', 'shield', 'forge'];

const KIND_LABELS: Record<DeepWorksTaskKind, string> = {
  auto: 'Automático',
  component: 'Componente React',
  module: 'Módulo TypeScript',
  test: 'Testes',
  docs: 'Documentação',
};

const PRESETS: Array<{ id: string; label: string; title: string; prompt: string; kind: DeepWorksTaskKind }> = [
  {
    id: 'component',
    label: 'Componente',
    title: 'Cartão de status dos motores',
    prompt:
      'Crie um componente React chamado MotoresStatusCard em src/components/generated/ que mostre o status dos quatro motores (Architect, Core, Shield, Forge) com ícones, cores por estado e layout responsivo. Props tipadas, acessível, visual bluewhite e sem novas dependências.',
    kind: 'component',
  },
  {
    id: 'test',
    label: 'Testes',
    title: 'Testes do utilitário de texto',
    prompt:
      'Crie src/utils/generated/texto.test.ts com testes usando node:test para funções de normalização de espaços, contagem de palavras e truncamento de texto. Crie o módulo correspondente em src/utils/generated/ se ele ainda não existir.',
    kind: 'test',
  },
  {
    id: 'docs',
    label: 'Documentação',
    title: 'Guia dos motores DeepWorks',
    prompt:
      'Crie docs/generated/deepworks-guia.md explicando o pipeline dos quatro motores, as regras de segurança, o auto-commit após testes e como enfileirar tarefas pela interface.',
    kind: 'docs',
  },
  {
    id: 'module',
    label: 'Utilitário',
    title: 'Formatação de datas em pt-BR',
    prompt:
      'Crie src/utils/generated/datas.ts com funções puras e tipadas para formatar data curta e tempo relativo em português do Brasil, com testes unitários em src/utils/generated/datas.test.ts.',
    kind: 'module',
  },
];

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function timeAgo(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return `${seconds}s atrás`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}min atrás`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h atrás`;
  return formatDateTime(value);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function StatusPill({ status }: { status: DisplayStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.queued;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
    >
      {status === 'running' && <Loader2 className="h-3 w-3 animate-spin" />}
      {meta.label}
    </span>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 py-3 last:border-b-0 dark:border-slate-800">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-white">{label}</p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 ${
          checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function EngineCard({ engine, phase }: { engine: DeepWorksEngineId; phase?: DeepWorksPhase }) {
  const meta = ENGINE_META[engine];
  const status = phase?.status ?? 'pending';
  const statusMeta = PHASE_META[status];
  const Icon = meta.icon;
  const StatusIcon = statusMeta.icon;
  const active = status === 'running';

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        active
          ? 'border-blue-400/60 bg-blue-50/70 dark:border-blue-500/40 dark:bg-blue-500/10'
          : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-blue-300">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${statusMeta.className}`}>
          <StatusIcon className={`h-3.5 w-3.5 ${active ? 'animate-spin' : ''}`} />
          {status === 'pending' ? 'Aguardando' : status === 'passed' ? 'Concluído' : status === 'failed' ? 'Falhou' : status === 'running' ? 'Em curso' : 'Ignorado'}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{meta.title}</p>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
        {meta.subtitle}
      </p>
      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {phase?.summary || 'Aguardando a próxima execução.'}
      </p>
    </div>
  );
}

function ValidationBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        ok
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
      {label}
    </span>
  );
}

function RunDetails({ run }: { run: DeepWorksRun }) {
  return (
    <div className="space-y-4 border-t border-slate-200 px-4 pb-4 pt-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Cpu className="h-3.5 w-3.5" />
          {run.provider} · {run.model || '—'}
        </span>
        <span className="inline-flex items-center gap-1">
          <FileCode2 className="h-3.5 w-3.5" />
          {run.files.length} arquivo(s)
        </span>
        {run.commitHash && (
          <span className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400">
            <GitCommit className="h-3.5 w-3.5" />
            {run.commitHash}
          </span>
        )}
        <span>{formatDateTime(run.startedAt)}</span>
      </div>

      {run.plan && (
        <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
          <p className="mb-1 font-semibold text-slate-900 dark:text-white">Plano do Architect</p>
          <p className="whitespace-pre-wrap">{run.plan}</p>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {run.phases.map((phase) => {
          const meta = PHASE_META[phase.status];
          const Icon = meta.icon;
          return (
            <div
              key={phase.engine}
              className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
            >
              <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${meta.className}`} />
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {ENGINE_META[phase.engine].title}
                </p>
                <p className="mt-0.5 break-words text-slate-500 dark:text-slate-400">{phase.summary}</p>
              </div>
            </div>
          );
        })}
      </div>

      {run.validation && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <ValidationBadge ok={run.validation.typecheck} label="typecheck" />
            <ValidationBadge ok={run.validation.tests} label="testes" />
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {Math.round(run.validation.durationMs / 1000)}s de validação
            </span>
          </div>
          <details className="rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800">
            <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-200">
              Saída do typecheck
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[11px] text-slate-600 dark:text-slate-300">
              {run.validation.typecheckOutput || '—'}
            </pre>
          </details>
          <details className="rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800">
            <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-200">
              Saída dos testes
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[11px] text-slate-600 dark:text-slate-300">
              {run.validation.testsOutput || '—'}
            </pre>
          </details>
        </div>
      )}

      {run.files.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">Arquivos gerados</p>
          {run.files.map((file) => (
            <details
              key={file.path}
              className="rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800"
            >
              <summary className="cursor-pointer">
                <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300">{file.path}</span>
                <span className="ml-2 text-[10px] uppercase tracking-wide text-slate-400">
                  {file.action} · {formatBytes(file.bytes)}
                </span>
                <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  {file.summary}
                </span>
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-950/95 p-3 text-[11px] leading-relaxed text-slate-100">
                {file.preview}
              </pre>
            </details>
          ))}
        </div>
      )}

      {run.error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" />
            Erro da execução
          </p>
          <p className="whitespace-pre-wrap break-words">{run.error}</p>
        </div>
      )}

      {run.sandboxPath && (
        <p className="break-all text-[10px] text-slate-400 dark:text-slate-500">
          Sandbox preservado: {run.sandboxPath}
        </p>
      )}
    </div>
  );
}

export function EnginesView() {
  const [snapshot, setSnapshot] = useState<DeepWorksSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<DeepWorksTaskKind>('auto');
  const [expandedRun, setExpandedRun] = useState<string | null>(null);

  const refresh = useCallback(async (silent = false) => {
    try {
      const data = await deepworksService.snapshot();
      setSnapshot(data);
      setError(null);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async (silent: boolean) => {
      try {
        const data = await deepworksService.snapshot();
        if (!mounted) return;
        setSnapshot(data);
        setError(null);
      } catch (err) {
        if (!mounted) return;
        if (!silent) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load(false);
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') void load(true);
    }, 5_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6_000);
    return () => clearTimeout(timer);
  }, [notice]);

  const perform = useCallback(
    async (key: string, action: () => Promise<unknown>, success?: string) => {
      setBusy(key);
      setError(null);
      try {
        await action();
        await refresh(true);
        if (success) setNotice(success);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(null);
      }
    },
    [refresh],
  );

  const status = snapshot?.status;
  const config = status?.config;
  const tasks = snapshot?.tasks ?? [];
  const runs = snapshot?.runs ?? [];
  const lastRun = status?.lastRun ?? runs[0] ?? null;
  const daemonRunning = Boolean(status?.daemonRunning);

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3) {
      setError('Dê um título com pelo menos 3 caracteres para a tarefa.');
      return;
    }
    if (prompt.trim().length < 10) {
      setError('Descreva a entrega com pelo menos 10 caracteres.');
      return;
    }
    void perform(
      'create',
      async () => {
        await deepworksService.createTask({ title: title.trim(), prompt: prompt.trim(), kind }, true);
        setTitle('');
        setPrompt('');
      },
      'Tarefa enfileirada. O pipeline inicia em instantes.',
    );
  };

  const handleConfig = (patch: Parameters<typeof deepworksService.updateConfig>[0], key: string) => {
    void perform(key, () => deepworksService.updateConfig(patch), 'Configuração atualizada.');
  };

  const handleDaemon = (action: 'install' | 'start' | 'stop' | 'uninstall') => {
    void perform(
      `daemon-${action}`,
      async () => {
        const result = await deepworksService.daemonAction(action);
        if (!result.result.ok) throw new Error(result.result.message);
        setNotice(result.result.message);
      },
      undefined,
    );
  };

  if (loading && !snapshot) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Conectando aos motores DeepWorks…
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(600px circle at 0% 0%, var(--dragao-accent-soft), transparent 55%)',
          }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
              DeepWorks · motores locais
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              <Sparkles className="h-6 w-6 text-amber-500" />
              Fábrica autônoma de código
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Quatro motores planejam, geram, validam em sandbox e só então criam o commit.
              A autonomia contínua propõe melhorias sozinha, com limites diários e pastas protegidas.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                  daemonRunning
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    daemonRunning ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {daemonRunning ? 'Daemon ativo' : 'Daemon parado'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                  status?.agentKeyConfigured
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                <KeyRound className="h-3 w-3" />
                {status?.agentKeyConfigured ? 'Gemini conectado' : 'Motor local (sem chave)'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                  status?.gitDirty
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <GitCommit className="h-3 w-3" />
                {status?.gitDirty ? 'Git com alterações' : 'Git limpo'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <GitCommit className="h-3 w-3" />
                {status?.commitsToday ?? 0} commit(s) hoje
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void perform('run', () => deepworksService.runNow(), 'Execução disparada.')}
              disabled={busy !== null}
              className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {busy === 'run' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Gerar agora
            </button>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="shrink-0 text-xs font-semibold underline"
          >
            fechar
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="dragao-surface rounded-2xl border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Wand2 className="h-4 w-4 text-blue-600 dark:text-blue-300" />
                  Pipeline dos quatro motores
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {lastRun
                    ? `Última execução: ${lastRun.taskTitle}`
                    : 'Nenhuma execução ainda. Envie a primeira tarefa abaixo.'}
                </p>
              </div>
              {lastRun && <StatusPill status={lastRun.status} />}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {ENGINE_ORDER.map((engine) => (
                <EngineCard
                  key={engine}
                  engine={engine}
                  phase={lastRun?.phases.find((phase) => phase.engine === engine)}
                />
              ))}
            </div>

            {lastRun && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3" />
                  {lastRun.provider} · {lastRun.model || '—'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <FileCode2 className="h-3 w-3" />
                  {lastRun.files.length} arquivo(s)
                </span>
                {lastRun.commitHash && (
                  <span className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400">
                    <GitCommit className="h-3 w-3" />
                    {lastRun.commitHash}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3 w-3" />
                  {formatDateTime(lastRun.startedAt)}
                </span>
              </div>
            )}
          </section>

          <section className="dragao-surface rounded-2xl border p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Nova entrega
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Descreva o que deve ser criado. O Core gera, o Shield valida em sandbox e o Forge
              commita apenas se typecheck e testes passarem.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setTitle(preset.title);
                    setPrompt(preset.prompt);
                    setKind(preset.kind);
                  }}
                  className="rounded-full border border-slate-300 px-3 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="deepworks-title"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Título
                </label>
                <input
                  id="deepworks-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={140}
                  placeholder="Ex.: Cartão de status dos motores"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="deepworks-prompt"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Instrução para os motores
                </label>
                <textarea
                  id="deepworks-prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={4}
                  maxLength={8_000}
                  placeholder="Descreva arquivos, comportamento, critérios de aceite e o que não pode ser alterado."
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="deepworks-kind"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Tipo
                  </label>
                  <select
                    id="deepworks-kind"
                    value={kind}
                    onChange={(event) => setKind(event.target.value as DeepWorksTaskKind)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200"
                  >
                    {(Object.keys(KIND_LABELS) as DeepWorksTaskKind[]).map((value) => (
                      <option key={value} value={value}>
                        {KIND_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="dragao-accent-btn inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
                >
                  {busy === 'create' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  Enfileirar e gerar
                </button>
              </div>
            </form>
          </section>

          <section className="dragao-surface rounded-2xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                <ListChecks className="h-4 w-4 text-blue-600 dark:text-blue-300" />
                Fila de tarefas
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {status?.counts.queued ?? 0} na fila · {status?.counts.running ?? 0} em execução ·{' '}
                {status?.counts.total ?? 0} no total
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Nenhuma tarefa ainda. Use os atalhos acima ou ligue a autonomia contínua.
              </div>
            ) : (
              <ul className="mt-4 max-h-[430px] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
                {tasks.map((task) => (
                  <li key={task.id} className="py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                            {task.title}
                          </p>
                          <StatusPill status={task.status} />
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              task.source === 'self'
                                ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {task.source === 'self' ? (
                              <Bot className="h-3 w-3" />
                            ) : (
                              <User className="h-3 w-3" />
                            )}
                            {task.source === 'self' ? 'autônomo' : 'você'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {KIND_LABELS[task.kind]} · {formatDateTime(task.createdAt)} · tentativa{' '}
                          {task.attempts + 1}
                        </p>
                        {task.error && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-rose-600 dark:text-rose-400">
                            {task.error}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {(task.status === 'failed' || task.status === 'cancelled') && (
                          <button
                            type="button"
                            title="Tentar novamente"
                            onClick={() => {
                              void perform(
                                `retry-${task.id}`,
                                () => deepworksService.retryTask(task.id),
                                'Tarefa reenfileirada.',
                              );
                            }}
                            disabled={busy !== null}
                            className="rounded-lg border border-slate-300 p-1.5 text-slate-500 transition hover:text-blue-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:text-blue-300"
                          >
                            {busy === `retry-${task.id}` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        {task.status !== 'running' && (
                          <button
                            type="button"
                            title="Excluir tarefa"
                            onClick={() => {
                              void perform(
                                `delete-${task.id}`,
                                () => deepworksService.deleteTask(task.id),
                                'Tarefa removida.',
                              );
                            }}
                            disabled={busy !== null}
                            className="rounded-lg border border-slate-300 p-1.5 text-slate-500 transition hover:text-rose-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="dragao-surface rounded-2xl border p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              Autonomia
            </h2>
            {config ? (
              <div className="mt-2">
                <ToggleRow
                  label="Processar fila automaticamente"
                  description="O daemon executa as tarefas pendentes em segundo plano."
                  checked={config.autoRun}
                  disabled={busy !== null}
                  onChange={(value) => handleConfig({ autoRun: value }, 'config-autoRun')}
                />
                <ToggleRow
                  label="Auto-commit após validação"
                  description="Só cria commit se typecheck e testes passarem. Push nunca é automático."
                  checked={config.autoCommit}
                  disabled={busy !== null}
                  onChange={(value) => handleConfig({ autoCommit: value }, 'config-autoCommit')}
                />
                <ToggleRow
                  label="Autonomia contínua"
                  description="O Architect propõe e enfileira melhorias sozinho, dentro do limite diário."
                  checked={config.selfDirected}
                  disabled={busy !== null}
                  onChange={(value) => handleConfig({ selfDirected: value }, 'config-self')}
                />

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Tarefas autônomas/dia
                    <input
                      key={`self-limit-${config.maxSelfTasksPerDay}`}
                      type="number"
                      min={0}
                      max={20}
                      defaultValue={config.maxSelfTasksPerDay}
                      disabled={busy !== null}
                      onBlur={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value) && value !== config.maxSelfTasksPerDay) {
                          handleConfig({ maxSelfTasksPerDay: value }, 'config-self-limit');
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Máx. arquivos/execução
                    <input
                      key={`files-limit-${config.maxFilesPerRun}`}
                      type="number"
                      min={1}
                      max={12}
                      defaultValue={config.maxFilesPerRun}
                      disabled={busy !== null}
                      onBlur={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value) && value !== config.maxFilesPerRun) {
                          handleConfig({ maxFilesPerRun: value }, 'config-files-limit');
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                    />
                  </label>
                </div>

                <label className="mt-3 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Modelo do Gemini
                  <select
                    value={config.model}
                    disabled={busy !== null}
                    onChange={(event) => handleConfig({ model: event.target.value }, 'config-model')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                  >
                    <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (padrão)</option>
                    <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (rápido)</option>
                    <option value="gemini-3.8-flash">Gemini 3.8 Flash</option>
                  </select>
                </label>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Sem chave ou sem internet, o motor local determinístico assume e registra a
                  execução como fallback.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Configuração indisponível.
              </p>
            )}
          </section>

          <section className="dragao-surface rounded-2xl border p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Terminal className="h-4 w-4 text-blue-600 dark:text-blue-300" />
                  Daemon do Windows
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Gera código mesmo com o app fechado, ao iniciar o Windows.
                </p>
              </div>
              <span
                className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                  daemonRunning ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <dt className="text-slate-400 dark:text-slate-500">Instalado</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">
                  {status?.installed ? 'na inicialização' : 'não'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 dark:text-slate-500">Heartbeat</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">
                  {daemonRunning ? timeAgo(status?.daemon?.heartbeatAt) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 dark:text-slate-500">PID</dt>
                <dd className="font-mono font-medium text-slate-700 dark:text-slate-200">
                  {status?.daemon?.pid ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 dark:text-slate-500">Última ação</dt>
                <dd className="truncate font-medium text-slate-700 dark:text-slate-200" title={status?.daemon?.lastAction}>
                  {status?.daemon?.lastAction ?? '—'}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex flex-wrap gap-2">
              {!status?.installed ? (
                <button
                  type="button"
                  onClick={() => handleDaemon('install')}
                  disabled={busy !== null}
                  className="dragao-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                >
                  {busy === 'daemon-install' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Instalar e iniciar
                </button>
              ) : (
                <>
                  {daemonRunning ? (
                    <button
                      type="button"
                      onClick={() => handleDaemon('stop')}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {busy === 'daemon-stop' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Pause className="h-3.5 w-3.5" />
                      )}
                      Parar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDaemon('start')}
                      disabled={busy !== null}
                      className="dragao-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                    >
                      {busy === 'daemon-start' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      Iniciar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDaemon('uninstall')}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 disabled:opacity-60 dark:border-slate-700 dark:text-slate-400 dark:hover:text-rose-300"
                  >
                    <Power className="h-3.5 w-3.5" />
                    Desinstalar
                  </button>
                </>
              )}
            </div>

            <details className="mt-3 rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800">
              <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-200">
                Log do daemon
              </summary>
              <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-950/95 p-2 text-[10px] leading-relaxed text-slate-100">
                {(snapshot?.log ?? []).slice(-14).join('\n') || 'Sem registros ainda.'}
              </pre>
            </details>
          </section>

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4" />
              Guarda-corpos ativos
            </h2>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200/90">
              <li>• Auto-commit só depois de typecheck e testes passarem no sandbox.</li>
              <li>• Rollback automático se a escrita ou o commit falhar.</li>
              <li>• Push para o GitHub nunca é automático.</li>
              <li>• Núcleo protegido: App, main, CSS global, configs, server e contexts.</li>
              <li>• Autonomia contínua só cria arquivos novos em pastas <code>generated/</code>.</li>
              <li>• Limite diário de tarefas autônomas e de arquivos por execução.</li>
            </ul>
          </section>
        </div>
      </div>

      <section className="dragao-surface rounded-2xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <GitCommit className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            Histórico de execuções
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {runs.length} execução(ões) registradas
          </span>
        </div>

        {runs.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            O histórico aparece aqui após a primeira execução.
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {runs.map((run) => {
              const expanded = expandedRun === run.id;
              return (
                <div
                  key={run.id}
                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedRun(expanded ? null : run.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/60"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {run.taskTitle}
                        </p>
                        <StatusPill status={run.status} />
                        <span className="text-[10px] uppercase tracking-wide text-slate-400">
                          {run.provider}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDateTime(run.startedAt)} · {run.files.length} arquivo(s)
                        {run.commitHash ? ` · commit ${run.commitHash}` : ''}
                      </p>
                    </div>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>
                  {expanded && <RunDetails run={run} />}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-4 text-[10px] text-slate-400 dark:text-slate-500">
        <span>
          DeepWorks v{status?.version ?? '1.0.0'} · raiz:{' '}
          <code className="break-all">{status?.projectRoot ?? '—'}</code>
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3 w-3" />
          {status?.allowedPaths.join(' ')}
        </span>
      </footer>
    </div>
  );
}
