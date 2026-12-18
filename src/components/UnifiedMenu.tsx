import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  Cloud,
  Code2,
  Crown,
  Database,
  FolderOpen,
  Gamepad2,
  Hammer,
  KeyRound,
  Lock,
  Menu,
  Radar,
  Rocket,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { KodaView } from '../types/koda';

interface UnifiedMenuProps {
  activeView: KodaView;
  onNavigate: (view: KodaView) => void;
  onNewSession: () => void;
  onOpenFolder: () => void;
}

interface MenuEntry {
  id: KodaView | 'field';
  label: string;
  detail: string;
  icon: LucideIcon;
  group: 'campo' | 'equipe' | 'plataforma' | 'sistema';
}

const ENTRIES: MenuEntry[] = [
  { id: 'field', label: 'Campo de Programação', detail: 'Compor qualquer projeto do zero', icon: Sparkles, group: 'campo' },
  { id: 'workspace', label: 'Workspace', detail: 'Ajustar e ver o código', icon: FolderOpen, group: 'campo' },
  { id: 'agents-api', label: 'Agentes API', detail: 'OUTONO + os 4 agentes', icon: Crown, group: 'equipe' },
  { id: 'agents', label: 'Catálogo de Agentes', detail: 'Conheça a equipe', icon: Bot, group: 'equipe' },
  { id: 'engines', label: 'Motores DeepWorks', detail: 'Geração autônoma', icon: Hammer, group: 'equipe' },
  { id: 'game', label: 'Ir para o Céu', detail: 'Jogo bíblico', icon: Gamepad2, group: 'equipe' },
  { id: 'platform', label: 'Plataforma', detail: 'Usuários, banco e adaptação', icon: Database, group: 'plataforma' },
  { id: 'ai', label: 'IAs & Tokens', detail: 'OpenAI, Anthropic, DeepSeek…', icon: KeyRound, group: 'plataforma' },
  { id: 'secrets', label: 'Cofre de Segredos', detail: 'APIs e IDs em lugar seguro', icon: Lock, group: 'plataforma' },
  { id: 'cloudflare', label: 'Cloudflare', detail: 'Domínios, DNS e deploy', icon: Cloud, group: 'plataforma' },
  { id: 'whitecode', label: 'Whitecode', detail: 'Script multi-linguagem', icon: Code2, group: 'plataforma' },
  { id: 'deploy', label: 'Servidores & Deploy', detail: 'Publicar projetos', icon: Rocket, group: 'plataforma' },
  { id: 'radar', label: 'Radar', detail: 'Redes e provedores', icon: Radar, group: 'plataforma' },
  { id: 'plugins', label: 'Plugins & Temas', detail: 'Aparência', icon: ShieldCheck, group: 'sistema' },
  { id: 'permissions', label: 'Permissões', detail: 'Autonomia', icon: Settings, group: 'sistema' },
  { id: 'sessions', label: 'Sessões', detail: 'Histórico', icon: User, group: 'sistema' },
];

const GROUP_LABELS: Record<MenuEntry['group'], string> = {
  campo: 'CAMPO',
  equipe: 'EQUIPE DRAGON CODER',
  plataforma: 'PLATAFORMA',
  sistema: 'SISTEMA',
};

export function UnifiedMenu({ activeView, onNavigate, onNewSession, onOpenFolder }: UnifiedMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const activeEntry = ENTRIES.find((entry) => entry.id === activeView) ?? ENTRIES[0];
  const ActiveIcon = activeEntry.icon;

  const select = (id: KodaView | 'field') => {
    setOpen(false);
    if (id === 'field') {
      window.dispatchEvent(new CustomEvent('dragao:open-field'));
      return;
    }
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-30 dragao-surface dragao-glass border-b">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2 md:h-14 md:py-0">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label="Abrir menu"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span className="hidden sm:inline">Menu</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-blue-600 dark:text-blue-300">
              <ActiveIcon className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
              DRAGON CODER <span className="text-blue-600 dark:text-blue-300">- BLUE</span>
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 lg:inline-flex">
            <Sparkles className="h-3 w-3" />
            {activeEntry.label}
          </span>
          <button
            type="button"
            onClick={onOpenFolder}
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Abrir pasta
          </button>
          <button
            type="button"
            onClick={onNewSession}
            className="dragao-accent-btn rounded-lg px-3 py-1.5 text-xs font-semibold sm:text-sm"
          >
            Nova sessão
          </button>
        </div>
      </div>

      {open && (
        <div ref={containerRef} className="fixed inset-0 z-40" aria-hidden="true">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <nav
            className="absolute left-2 top-2 max-h-[86vh] w-[min(92vw,420px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            aria-label="Menu principal"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">DRAGON CODER - BLUE</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar menu" className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            {(['campo', 'equipe', 'plataforma', 'sistema'] as const).map((group) => (
              <div key={group} className="mb-2">
                <p className="px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  {GROUP_LABELS[group]}
                </p>
                <div className="space-y-0.5">
                  {ENTRIES.filter((entry) => entry.group === group).map((entry) => {
                    const Icon = entry.icon;
                    const active = entry.id === activeView;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => select(entry.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{entry.label}</span>
                          <span className={`block truncate text-[10px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                            {entry.detail}
                          </span>
                        </span>
                        <ChevronDown className="h-3 w-3 shrink-0 -rotate-90 opacity-50" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="mt-2 border-t border-slate-200 px-2 pt-2 text-[10px] text-slate-400 dark:border-slate-700">
              Um menu · todas as abas · campo limpo para criar.
            </p>
          </nav>
        </div>
      )}
    </header>
  );
}
