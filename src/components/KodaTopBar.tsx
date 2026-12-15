import type { KodaView } from '../types/koda';

interface KodaTopBarProps {
  activeView: KodaView;
  onNavigate: (view: KodaView) => void;
  onNewSession: () => void;
}

const NAV_ITEMS: Array<{ id: KodaView; label: string }> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'game', label: 'Ir para o Céu' },
  { id: 'engines', label: 'Motores' },
  { id: 'agents-api', label: 'Agentes API' },
  { id: 'platform', label: 'Plataforma' },
  { id: 'agents', label: 'Agentes' },
  { id: 'radar', label: 'Radar' },
  { id: 'deploy', label: 'Servidores' },
  { id: 'plugins', label: 'Plugins' },
  { id: 'permissions', label: 'Permissões' },
];

export function KodaTopBar({ activeView, onNavigate, onNewSession }: KodaTopBarProps) {
  return (
    <header className="sticky top-0 z-30 dragao-surface dragao-glass border-b">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-5 py-2 md:py-0 md:h-14 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-2 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="text-sm sm:text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          style={{ color: 'var(--dragao-text)' }}
        >
          DRAGÃO AZUL - BLUE
        </button>

        {/* Zone 3 (mobile row-1 right, desktop right) */}
        <div className="flex items-center shrink-0 md:order-3">
          <button
            type="button"
            onClick={onNewSession}
            className="dragao-accent-btn px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Nova sessão
          </button>
        </div>

        {/* Zone 2: Navigation links (full scrollable row on mobile, centered on desktop) */}
        <nav className="order-3 md:order-2 w-full md:w-auto flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto pb-0.5 md:pb-0">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                style={{
                  color: active ? 'var(--dragao-text)' : 'var(--dragao-muted)',
                  borderColor: active ? 'var(--dragao-accent)' : 'transparent',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
