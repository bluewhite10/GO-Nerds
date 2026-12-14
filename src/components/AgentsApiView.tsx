import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock3,
  Code2,
  Crown,
  ExternalLink,
  FileCode2,
  Hammer,
  Loader2,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type {
  AgentId,
  AgentMission,
  AgentPublicProfile,
  LearningInsight,
  OutonoOperation,
  ResearchReport,
} from '../types/agents';
import { agentsService } from '../services/agentsService';

const AGENT_ICONS: Record<string, LucideIcon> = {
  architect: BrainCircuit,
  core: Code2,
  shield: ShieldCheck,
  forge: Hammer,
  outono: Crown,
};

const AGENT_COLORS: Record<string, string> = {
  architect: 'from-violet-500/20 to-violet-500/5 text-violet-600 dark:text-violet-300',
  core: 'from-blue-500/20 to-blue-500/5 text-blue-600 dark:text-blue-300',
  shield: 'from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-300',
  forge: 'from-amber-500/20 to-amber-500/5 text-amber-600 dark:text-amber-300',
  outono: 'from-orange-500/25 to-amber-500/5 text-orange-600 dark:text-orange-300',
};

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  queued: { label: 'Na fila', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  researching: { label: 'Pesquisando', className: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  planning: { label: 'Planejando', className: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  building: { label: 'Codificando', className: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300' },
  reviewing: { label: 'Auditando', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  delivered: { label: 'Entregue', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  failed: { label: 'Falhou', className: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusPill({ status }: { status: string }) {
  const meta = STATUS_LABELS[status] ?? STATUS_LABELS.queued;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}>
      {['researching', 'planning', 'building', 'reviewing'].includes(status) && (
        <Loader2 className="h-3 w-3 animate-spin" />
      )}
      {status === 'delivered' && <CheckCircle2 className="h-3 w-3" />}
      {status === 'failed' && <XCircle className="h-3 w-3" />}
      {meta.label}
    </span>
  );
}

function AgentCard({ agent, onAsk }: { agent: AgentPublicProfile; onAsk: (agent: AgentPublicProfile) => void }) {
  const Icon = AGENT_ICONS[agent.id] ?? Bot;
  const isCommander = agent.role === 'commander';
  return (
    <div className={`rounded-2xl border border-slate-200 bg-gradient-to-br p-5 dark:border-slate-800 ${AGENT_COLORS[agent.id]}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/70 shadow-sm dark:bg-slate-900/60">
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
          {isCommander ? 'Comandante' : `Etapa ${agent.stageOrder}`}
        </span>
      </div>
      <p className="mt-4 text-2xl" aria-hidden="true">{agent.emoji}</p>
      <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{agent.name}</h3>
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{agent.title}</p>
      <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{agent.description}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {agent.specialties.slice(0, 4).map((item) => (
          <span key={item} className="rounded-full bg-white/60 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-900/50 dark:text-slate-300">
            {item}
          </span>
        ))}
      </div>
      <div className="mt-4 space-y-1">
        {agent.capabilities.map((cap) => (
          <p key={cap.id} className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 opacity-60" />
            <span><strong>{cap.label}:</strong> {cap.description}</span>
          </p>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onAsk(agent)}
        className="dragao-accent-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold"
      >
        <Play className="h-3.5 w-3.5" />
        {isCommander ? 'Comandar' : `Pedir a ${agent.name}`}
      </button>
      <code className="mt-2 block break-all text-[9px] text-slate-400 dark:text-slate-500">
        {agent.endpoint}
      </code>
    </div>
  );
}

export function AgentsApiView() {
  const [agents, setAgents] = useState<AgentPublicProfile[]>([]);
  const [missions, setMissions] = useState<AgentMission[]>([]);
  const [research, setResearch] = useState<ResearchReport[]>([]);
  const [goal, setGoal] = useState('');
  const [mode, setMode] = useState('auto');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [expandedResearch, setExpandedResearch] = useState<string | null>(null);
  const [outonoCommand, setOutonoCommand] = useState('');
  const [operations, setOperations] = useState<OutonoOperation[]>([]);
  const [insights, setInsights] = useState<LearningInsight[]>([]);

  const refresh = useCallback(async (silent = false) => {
    try {
      const [catalog, missionList, researchList, operationList, insightList] = await Promise.all([
        agentsService.catalog(),
        agentsService.missions(30),
        agentsService.research(10),
        agentsService.outonoOperations(),
        agentsService.learning(),
      ]);
      setAgents(catalog.agents);
      setMissions(missionList.missions);
      setResearch(researchList.reports);
      setOperations(operationList.operations);
      setInsights(insightList.insights);
      setError(null);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async (silent: boolean) => {
      try {
        const [catalog, missionList, researchList, operationList, insightList] = await Promise.all([
          agentsService.catalog(),
          agentsService.missions(30),
          agentsService.research(10),
          agentsService.outonoOperations(),
          agentsService.learning(),
        ]);
        if (!mounted) return;
        setAgents(catalog.agents);
        setMissions(missionList.missions);
        setResearch(researchList.reports);
        setOperations(operationList.operations);
        setInsights(insightList.insights);
        setError(null);
      } catch (err) {
        if (!mounted) return;
        if (!silent) setError(err instanceof Error ? err.message : String(err));
      }
    };
    void load(false);
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') void load(true);
    }, 6_000);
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

  const run = useCallback(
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

  const submitMission = (event: FormEvent) => {
    event.preventDefault();
    if (goal.trim().length < 10) {
      setError('Descreva a missão com pelo menos 10 caracteres.');
      return;
    }
    void run(
      'mission',
      async () => {
        await agentsService.submitMission({ goal: goal.trim(), mode: mode as never });
        setGoal('');
      },
      'Missão enviada. Os 4 agentes estão pesquisando e resolvendo.',
    );
  };

  const askAgent = (agent: AgentPublicProfile) => {
    if (agent.role === 'commander') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setNotice('OUTONO selecionado. Dê uma ordem no painel de comando abaixo.');
      return;
    }
    setGoal(agent.recommendedMission);
    setMode(agent.defaultMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setNotice(`${agent.name} selecionado. Ajuste a missão e envie.`);
  };

  const commandOutono = (event: FormEvent) => {
    event.preventDefault();
    if (outonoCommand.trim().length < 3) {
      setError('Dê uma ordem com pelo menos 3 caracteres.');
      return;
    }
    void run(
      'outono',
      async () => {
        await agentsService.outono(outonoCommand.trim());
        setOutonoCommand('');
      },
      'OUTONO assumiu o comando e está coordenando a equipe.',
    );
  };

  const triggerLearning = () => {
    void run('learning', () => agentsService.learn(), 'Ciclo de aprendizado concluído. Lições distribuídas aos agentes.');
  };

  const doResearch = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 3) {
      setError('Informe uma busca com pelo menos 3 caracteres.');
      return;
    }
    void run(
      'research',
      async () => {
        await agentsService.researchQuery(query.trim());
        setQuery('');
      },
      'Pesquisa concluída. O relatório alimentará os agentes.',
    );
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ background: 'radial-gradient(600px circle at 100% 0%, var(--dragao-accent-soft), transparent 55%)' }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
              Agents API · DRAGÃO AZUL - BLUE
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              <Bot className="h-6 w-6 text-blue-600" />
              Quatro agentes. Uma missão. Código entregue.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Conheça os agentes profundos, use a API pública ou peça uma missão: eles pesquisam, decidem,
              programam, auditam e entregam — de forma autônoma e com commit limpo.
            </p>
            <a
              href="/api/agents"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300"
            >
              <Terminal className="h-3.5 w-3.5" />
              Ver documentação da API
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {agents.length || 4} agentes online
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
              <Search className="h-3 w-3" />
              Motor de pesquisa ativo
            </span>
          </div>
        </div>
      </header>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span className="flex items-start gap-2"><XCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</span>
          <button type="button" onClick={() => setError(null)} className="shrink-0 text-xs font-semibold underline">fechar</button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />{notice}
        </div>
      )}

      <section className="dragao-surface rounded-2xl border p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
          <Sparkles className="h-4 w-4 text-amber-500" />
          Conheça a equipe
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Cada agente é especialista em uma etapa. Juntos, cooperam em pipeline autônomo.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {agents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} onAsk={askAgent} />
          ))}
        </div>
      </section>

      {/* OUTONO — comandante das operações */}
      <section className="relative overflow-hidden rounded-2xl border border-orange-300/60 bg-gradient-to-br from-orange-500/10 via-amber-500/5 to-transparent p-5 dark:border-orange-500/30">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-orange-600 dark:text-orange-300">
              <Crown className="h-3.5 w-3.5" />
              Comando central · OUTONO
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              🍂 OUTONO — Líder e Comandante das Operações
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Uma "mãozinha" que mexe em tudo e ativa tudo: interpreta sua ordem, ativa os motores,
              delega aos 4 agentes e supervisiona a entrega. Chefe das operações.
            </p>
            <code className="mt-2 block text-[10px] text-slate-500 dark:text-slate-400">
              POST /api/agents/outono/command · GET /api/agents/outono/operations
            </code>
          </div>
          <form onSubmit={commandOutono} className="flex w-full max-w-xl flex-col gap-2 sm:flex-row">
            <input
              value={outonoCommand}
              onChange={(event) => setOutonoCommand(event.target.value)}
              placeholder="Ex.: ative tudo e melhore o projeto"
              className="min-w-0 flex-1 rounded-lg border border-orange-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-orange-500/30 dark:bg-slate-950/60 dark:text-white"
            />
            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-60"
            >
              {busy === 'outono' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
              Comandar
            </button>
          </form>
        </div>

        {operations.length > 0 && (
          <div className="mt-4 border-t border-orange-300/40 pt-3 dark:border-orange-500/20">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Últimas operações do OUTONO</p>
            <div className="mt-2 space-y-1.5">
              {operations.slice(0, 5).map((operation) => (
                <div key={operation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/60 px-3 py-2 text-xs dark:bg-slate-950/40">
                  <span className="truncate text-slate-700 dark:text-slate-200">“{operation.command}”</span>
                  <div className="flex items-center gap-2">
                    <StatusPill status={operation.status === 'executing' ? 'building' : operation.status === 'done' ? 'delivered' : operation.status} />
                    <span className="text-[10px] text-slate-400">{operation.steps.filter((step) => step.status === 'done').length}/{operation.steps.length} passos</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Auto-aprendizado */}
      <section className="dragao-surface rounded-2xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <BrainCircuit className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              Auto-aprendizado dos agentes
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Eles aprendem com os scripts dos usuários e com as dificuldades dos projetos. As lições são injetadas nos prompts.
            </p>
            <code className="mt-1 block text-[10px] text-slate-400">POST /api/agents/learning · GET /api/agents/learning</code>
          </div>
          <button
            type="button"
            onClick={triggerLearning}
            disabled={busy !== null}
            className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {busy === 'learning' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BrainCircuit className="h-3.5 w-3.5" />}
            Aprender agora
          </button>
        </div>

        {insights.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Nenhuma lição ainda. Clique em "Aprender agora" para analisar scripts e dificuldades.
          </p>
        ) : (
          <ul className="mt-4 max-h-64 space-y-1.5 overflow-y-auto">
            {insights.map((insight) => (
              <li key={insight.id} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                <span className={`mt-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                  insight.category === 'pitfall'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    : insight.category === 'fix'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                }`}>
                  {insight.category}
                </span>
                <span className="min-w-0 flex-1 text-slate-600 dark:text-slate-300">{insight.text}</span>
                <span className="shrink-0 text-[10px] text-slate-400" title={`${insight.occurrences} ocorrência(s)`}>
                  {Math.round(insight.confidence * 100)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Play className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            Enviar missão autônoma
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Descreva o problema ou a melhoria. O motor de pesquisa recolhe dados e os 4 agentes resolvem.
          </p>
          <form onSubmit={submitMission} className="mt-4 space-y-3">
            <textarea
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              rows={4}
              placeholder="Ex.: Encontre e corrija bugs no cálculo de pontuação do jogo, com testes de regressão."
              className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="mission-mode" className="text-xs font-semibold text-slate-600 dark:text-slate-300">Modo</label>
                <select
                  id="mission-mode"
                  value={mode}
                  onChange={(event) => setMode(event.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200"
                >
                  <option value="auto">Auto (equipe completa)</option>
                  <option value="fix">Corrigir bug</option>
                  <option value="build">Implementar</option>
                  <option value="plan">Planejar</option>
                  <option value="research">Pesquisar</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy !== null}
                className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                {busy === 'mission' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Enviar aos agentes
              </button>
            </div>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Search className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              Motor de pesquisa
            </h3>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Usa a API: <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">POST /api/agents/research</code>
            </p>
            <form onSubmit={doResearch} className="mt-3 flex gap-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="O que os agentes devem pesquisar?"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
              />
              <button
                type="submit"
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {busy === 'research' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Pesquisar
              </button>
            </form>
          </div>
        </section>

        <section className="dragao-surface rounded-2xl border p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Terminal className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              API rápida
            </h2>
            <button type="button" onClick={() => void refresh()} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Use estes endpoints de qualquer lugar.</p>
          <ul className="mt-3 space-y-1.5 text-[11px]">
            {[
              ['GET', '/api/agents', 'Documentação e catálogo'],
              ['GET', '/api/agents/status', 'Status dos agentes'],
              ['GET', '/api/agents/knowledge', 'Conhecimento profundo'],
              ['POST', '/api/agents/mission', 'Enviar missão autônoma'],
              ['POST', '/api/agents/outono/command', 'Comandar o OUTONO'],
              ['GET', '/api/agents/outono/operations', 'Operações do líder'],
              ['GET', '/api/agents/learning', 'Lições aprendidas'],
              ['POST', '/api/agents/learning', 'Ensinar com scripts'],
              ['GET', '/api/agents/missions', 'Acompanhar missões'],
              ['POST', '/api/agents/research', 'Pesquisar dados'],
              ['POST', '/api/agents/core/ask', 'Perguntar a um agente'],
            ].map(([method, endpoint, label]) => (
              <li key={endpoint} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${method === 'POST' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'}`}>
                  {method}
                </span>
                <code className="font-mono text-[10px] text-slate-700 dark:text-slate-200">{endpoint}</code>
                <span className="text-slate-400 dark:text-slate-500">— {label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="dragao-surface rounded-2xl border p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
          <Clock3 className="h-4 w-4 text-blue-600 dark:text-blue-300" />
          Missões recentes
        </h2>
        {missions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Nenhuma missão ainda. Envie a primeira acima ou use <code>POST /api/agents/mission</code>.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {missions.map((mission) => {
              const open = expanded === mission.id;
              return (
                <div key={mission.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : mission.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{mission.goal}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDate(mission.createdAt)} · modo {mission.mode} · {mission.requestedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={mission.status} />
                      {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                    </div>
                  </button>
                  {open && (
                    <div className="space-y-3 border-t border-slate-200 px-4 py-4 dark:border-slate-800">
                      <div className="grid gap-2 sm:grid-cols-4">
                        {mission.steps.map((step) => {
                          const Icon = AGENT_ICONS[step.agent];
                          return (
                            <div key={step.agent} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2 text-[11px] dark:border-slate-800">
                              {step.status === 'done' ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" /> : step.status === 'failed' ? <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" /> : step.status === 'running' ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-500" /> : <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800 dark:text-slate-200">{step.agent}</p>
                                <p className="mt-0.5 break-words text-slate-500 dark:text-slate-400">{step.summary}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {mission.result && (
                        <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{mission.result}</p>
                      )}
                      {mission.error && (
                        <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{mission.error}</p>
                      )}
                      {mission.researchId && (
                        <p className="flex items-center gap-1.5 text-[10px] text-violet-600 dark:text-violet-300">
                          <Search className="h-3 w-3" /> Pesquisa: {mission.researchId}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="dragao-surface rounded-2xl border p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
          <FileCode2 className="h-4 w-4 text-violet-600 dark:text-violet-300" />
          Relatórios de pesquisa
        </h2>
        {research.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Nenhuma pesquisa ainda.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {research.map((report) => {
              const open = expandedResearch === report.id;
              return (
                <div key={report.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setExpandedResearch(open ? null : report.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900/60"
                  >
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-white">“{report.query}”</span>
                    <span className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span className="rounded bg-violet-100 px-1.5 py-0.5 font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">{report.provider}</span>
                      {report.sources.length} fontes · {formatDate(report.createdAt)}
                      {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </button>
                  {open && (
                    <div className="space-y-3 border-t border-slate-200 px-4 py-4 text-xs dark:border-slate-800">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Intenção</p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">{report.intent}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Resumo</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">{report.summary}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Descobertas</p>
                        <ul className="mt-1 list-inside list-disc text-slate-600 dark:text-slate-300">
                          {report.keyFindings.map((finding, index) => <li key={index}>{finding}</li>)}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Abordagem recomendada</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">{report.recommendedApproach}</p>
                      </div>
                      <details className="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                        <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-200">Fontes coletadas ({report.sources.length})</summary>
                        <ul className="mt-2 space-y-1">
                          {report.sources.map((source) => (
                            <li key={source.id} className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                              <CircleDot className="h-3 w-3 shrink-0 text-violet-500" />
                              <code className="font-mono">{source.locator}</code>
                              <span className="text-slate-400">relevância {source.relevance}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
