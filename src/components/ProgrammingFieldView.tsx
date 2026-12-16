import { useCallback, useMemo, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Crown,
  FileCode2,
  FolderOpen,
  Hammer,
  Loader2,
  MousePointer2,
  Plus,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AgentId } from '../types/agents';
import { readFolderFromFileList } from '../utils/folderLoader';

interface ProgrammingFieldProps {
  onEnterEmpty: () => void;
  onOpenFolder: () => void;
  onAskAgent: (prompt: string) => void;
  onCommandOutono: (command: string) => void;
  recentProjects: string[];
  onPickProject: (name: string) => void;
}

const AGENTS: Array<{
  id: AgentId | 'outono';
  name: string;
  role: string;
  icon: typeof BrainCircuit;
  color: string;
  idea: string;
}> = [
  {
    id: 'outono',
    name: 'OUTONO',
    role: 'Líder · Mãozinha que mexe em tudo',
    icon: Crown,
    color: 'from-amber-500/25 to-orange-500/5 text-amber-600 dark:text-amber-300',
    idea: 'Diga uma ideia e eu ativo os motores,coordeno a equipe e cuido de tudo — inclusive sites externos, pedindo permissão de forma legal.',
  },
  {
    id: 'architect',
    name: 'Blue Architect',
    role: 'Arquiteto · planeja antes de escrever',
    icon: BrainCircuit,
    color: 'from-violet-500/20 to-violet-500/5 text-violet-600 dark:text-violet-300',
    idea: 'Vamos desenhar a estrutura antes de codar: contratos, módulos e o menor caminho correto.',
  },
  {
    id: 'core',
    name: 'Blue Core',
    role: 'Engenheiro · transforma plano em código',
    icon: Code2,
    color: 'from-blue-500/20 to-blue-500/5 text-blue-600 dark:text-blue-300',
    idea: 'Diga o que quer construir e eu escrevo o código completo, limpo e compilável.',
  },
  {
    id: 'shield',
    name: 'Blue Shield',
    role: 'Auditor · caça bugs e protege',
    icon: ShieldCheck,
    color: 'from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-300',
    idea: 'Traga um código ou erro: eu encontro a causa raiz, corrijo e valido a segurança.',
  },
  {
    id: 'forge',
    name: 'Blue Forge',
    role: 'Qualidade · testa e entrega',
    icon: Hammer,
    color: 'from-rose-500/20 to-rose-500/5 text-rose-600 dark:text-rose-300',
    idea: 'Quer garantia? Eu crio os testes, passo o typecheck e entrego com commit limpo.',
  },
];

export function ProgrammingFieldView({
  onEnterEmpty,
  onOpenFolder,
  onAskAgent,
  onCommandOutono,
  recentProjects,
  onPickProject,
}: ProgrammingFieldProps) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'agent' | 'outono'>('outono');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [interpretation, setInterpretation] = useState<string | null>(null);

  const interpret = useCallback(async (text: string) => {
    try {
      const response = await fetch('/api/coder/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, clarify: true }),
      });
      const data = await response.json();
      if (data.ok) {
        const a = data.analysis;
        setInterpretation(
          a.needsClarification
            ? `🤔 ${a.clarification ?? 'Pode detalhar?'}`
            : `🎯 Entendi: ${a.intent} · agente ${a.agent}${a.targetLanguage !== 'auto' ? ` · ${a.targetLanguage}` : ''}`,
        );
        return data.clarifiedPrompt as string;
      }
    } catch {
      // segue com o texto original se a API estiver offline
    }
    return text;
  }, []);

  const suggestions = useMemo(
    () => [
      'Crie uma landing page bonita para meu produto',
      'Encontre e corrija bugs deste projeto',
      'Crie um componente React com testes',
      'Ative todos os motores e melhore o projeto',
    ],
    [],
  );

  const submit = useCallback(
    async (value: string) => {
      const text = value.trim();
      if (text.length < 4) {
        setNotice('Escreva uma ideia com pelo menos 4 caracteres.');
        return;
      }
      setSending(true);
      setNotice(null);
      const clarified = await interpret(text);
      if (mode === 'outono') onCommandOutono(clarified);
      else onAskAgent(clarified);
      setInput('');
      setTimeout(() => setSending(false), 900);
    },
    [mode, onAskAgent, onCommandOutono, interpret],
  );

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;
    const bundle = await readFolderFromFileList(fileList);
    if (bundle.files.length > 0) onOpenFolder();
  };

  return (
    <div className="dragao-shell min-h-screen overflow-y-auto">
      <div className="relative mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Cabeçalho limpo — "tudo vazio, comece do zero" */}
        <div className="text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-300">
            <Sparkles className="h-3 w-3" />
            Campo de Programação
          </p>
          <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            Tudo limpo. Tudo seu.
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400 sm:text-base">
            Você atravessou a porta. Aqui o campo está vazio — comece do zero o que quiser.
            Os 4 agentes e o líder OUTONO estão prontos para transformar suas ideias em código,
            e a Mãozinha atua até em sites externos, pedindo permissão de forma legal.
          </p>
        </div>

        {/* Ações iniciais */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onEnterEmpty}
            className="dragao-accent-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-lg"
          >
            <Plus className="h-4 w-4" />
            Começar do zero
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-400 dark:border-slate-700 dark:text-slate-200">
            <FolderOpen className="h-4 w-4" />
            Abrir projeto inacabado
            <input type="file" multiple className="hidden" onChange={handleFiles} {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} />
          </label>
        </div>

        {recentProjects.length > 0 && (
          <div className="mx-auto mt-5 max-w-2xl">
            <p className="text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">Projetos por terminar</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {recentProjects.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onPickProject(name)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/60 px-3 py-1.5 text-xs text-slate-600 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                >
                  <FileCode2 className="h-3 w-3" />
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Os 5 — equipe de cara */}
        <div className="mt-12">
          <div className="mb-4 flex items-center justify-center gap-2">
            <Bot className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Conheça sua equipe
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => {
                    setMode(agent.id === 'outono' ? 'outono' : 'agent');
                    setNotice(
                      agent.id === 'outono'
                        ? 'OUTONO selecionado. Escreva uma ordem abaixo.'
                        : `${agent.name} selecionado. Conte a sua ideia abaixo.`,
                    );
                  }}
                  className={`group rounded-2xl border border-slate-200 bg-gradient-to-br p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 ${agent.color}`}
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 shadow-sm dark:bg-slate-900/60">
                    <Icon className="h-4 w-4" />
                  </span>
                  <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{agent.name}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">{agent.role}</p>
                  <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {agent.idea}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold opacity-70 group-hover:opacity-100">
                    Conversar <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat de ideias no centro do campo */}
        <div className="mx-auto mt-10 max-w-3xl">
          <div className="dragao-surface rounded-2xl border p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Wand2 className="h-4 w-4 text-amber-500" />
                Conte sua ideia aos agentes
              </h3>
              <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                {(['outono', 'agent'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md px-3 py-1 text-[11px] font-semibold ${
                      mode === m ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-blue-300' : 'text-slate-500'
                    }`}
                  >
                    {m === 'outono' ? '🍂 OUTONO' : '🤖 Equipe'}
                  </button>
                ))}
              </div>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submit(input);
              }}
              className="flex gap-2"
            >
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                rows={2}
                placeholder={
                  mode === 'outono'
                    ? 'Ex.: ative tudo e crie uma landing page para meu produto…'
                    : 'Ex.: crie um componente React com testes e deixe bonito…'
                }
                className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
              />
              <button
                type="submit"
                disabled={sending}
                className="dragao-accent-btn inline-flex items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-60"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            {notice && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> {notice}
              </p>
            )}
            {interpretation && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-600 dark:text-blue-300">
                <BrainCircuit className="h-3 w-3" /> {interpretation}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {suggestions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => submit(item)}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-[10px] text-slate-500 hover:border-blue-400 dark:border-slate-700 dark:text-slate-400"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[11px] text-slate-400">
          <MousePointer2 className="h-3 w-3" />
          campo limpo · sem código · sem bagagem · comece do zero
        </p>
      </div>
    </div>
  );
}
