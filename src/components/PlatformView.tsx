import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  ExternalLink,
  Eye,
  Fingerprint,
  Grid2X2,
  Laptop,
  LayoutTemplate,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  ThumbsUp,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AdaptationProfile,
  DeviceProfile,
  PlatformStats,
  PreviewSnapshot,
  Topic,
  TopicCategory,
  UserIdentity,
} from '../types/platform';
import { platformService } from '../services/platformService';

const CATEGORY_LABELS: Record<TopicCategory, string> = {
  programacao: 'Programação',
  arquitetura: 'Arquitetura',
  bugfix: 'Correção de bugs',
  seguranca: 'Segurança',
  testes: 'Testes',
  ui: 'Interface',
  dados: 'Dados',
  infra: 'Infraestrutura',
  negocio: 'Negócio',
  geral: 'Geral',
};

const STARTER_HTML = `<!doctype html>
<html lang="pt-BR">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width" /></head>
  <body>
    <main>
      <span class="badge">DRAGÃO AZUL · PREVIEW</span>
      <h1>Uma ideia, um projeto, um clique.</h1>
      <p>Este preview é seu: edite o HTML e o CSS e veja o resultado ao vivo.</p>
      <button>Explorar</button>
    </main>
  </body>
</html>`;

const STARTER_CSS = `body { margin: 0; font-family: system-ui, sans-serif; background: #061024; color: #e8f1ff; display: grid; place-items: center; min-height: 100vh; }
main { max-width: 520px; padding: 32px; text-align: center; }
.badge { display: inline-block; padding: 6px 12px; border-radius: 999px; background: #2563eb33; color: #93c5fd; font-size: 12px; letter-spacing: .12em; }
h1 { font-size: 32px; line-height: 1.15; margin: 18px 0 8px; }
p { color: #93a4c0; line-height: 1.6; }
button { margin-top: 16px; padding: 12px 24px; border: 0; border-radius: 12px; background: #2563eb; color: white; font-weight: 700; cursor: pointer; }`;

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function deviceIcon(platform: string) {
  const value = platform.toLowerCase();
  if (value.includes('android') || value.includes('ios') || value.includes('mobile')) return Smartphone;
  if (value.includes('ipad') || value.includes('tablet')) return Tablet;
  if (value.includes('mac') || value.includes('windows') || value.includes('linux')) return Laptop;
  return Monitor;
}

interface DeviceInfo {
  platform: string;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  touch: boolean;
  reducedMotion: boolean;
  language: string;
  capabilities: string[];
}

function detectDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      platform: 'unknown',
      screenWidth: 1280,
      screenHeight: 800,
      pixelRatio: 1,
      touch: false,
      reducedMotion: false,
      language: 'pt-BR',
      capabilities: [],
    };
  }
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua)
    ? 'android'
    : /iPhone|iPad|iOS/i.test(ua)
      ? 'ios'
      : /Mac/i.test(ua)
        ? 'macos'
        : /Windows/i.test(ua)
          ? 'windows'
          : /Linux/i.test(ua)
            ? 'linux'
            : 'web';
  return {
    platform,
    screenWidth: window.innerWidth,
    screenHeight: window.innerHeight,
    pixelRatio: window.devicePixelRatio || 1,
    touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    language: navigator.language || 'pt-BR',
    capabilities: [
      'speech',
      ...(typeof WebGLRenderingContext !== 'undefined' ? ['webgl'] : []),
      ...('serviceWorker' in navigator ? ['serviceWorker'] : []),
      ...(typeof OffscreenCanvas !== 'undefined' ? ['offscreen'] : []),
    ],
  };
}

export function PlatformView() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [device, setDevice] = useState<DeviceProfile | null>(null);
  const [adaptation, setAdaptation] = useState<AdaptationProfile | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [previews, setPreviews] = useState<PreviewSnapshot[]>([]);
  const [categories, setCategories] = useState<TopicCategory[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [selectedPreview, setSelectedPreview] = useState<PreviewSnapshot | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<TopicCategory | 'all'>('all');
  const [handle, setHandle] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [html, setHtml] = useState(STARTER_HTML);
  const [css, setCss] = useState(STARTER_CSS);
  const [previewTitle, setPreviewTitle] = useState('Meu primeiro preview');
  const [viewport, setViewport] = useState({ width: 800, height: 520 });
  const [previewTab, setPreviewTab] = useState<'edit' | 'result'>('edit');

  const refresh = useCallback(async (silent = false) => {
    try {
      const [statsRes, topicsRes, previewsRes, categoriesRes] = await Promise.all([
        platformService.stats(),
        platformService.topics({ limit: 50 }),
        platformService.previews(),
        platformService.categories(),
      ]);
      setStats(statsRes.stats);
      setTopics(topicsRes.topics);
      setPreviews(previewsRes.previews);
      setCategories(categoriesRes.categories);
      setError(null);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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

  const filteredTopics = useMemo(
    () =>
      topics.filter((topic) => {
        if (category !== 'all' && topic.category !== category) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return [topic.title, topic.summary, topic.content, ...topic.tags].join(' ').toLowerCase().includes(q);
      }),
    [topics, category, search],
  );

  const identify = (event: FormEvent) => {
    event.preventDefault();
    if (handle.trim().length < 2) {
      setError('Informe um nome de usuário com pelo menos 2 caracteres.');
      return;
    }
    void run(
      'identify',
      async () => {
        const result = await platformService.ensureUser(handle.trim());
        setUser(result.user);
        const detected = detectDevice();
        const registration = await platformService.registerDevice({
          userId: result.user.id,
          label: `${detected.platform} · ${detected.screenWidth}x${detected.screenHeight}`,
          ...detected,
        });
        setDevice(registration.device);
        setAdaptation(registration.adaptation);
      },
      'Identidade única criada e dispositivo adaptado automaticamente.',
    );
  };

  const loadTopic = (topic: Topic) => {
    setSelectedTopic(topic);
    setSelectedPreview(null);
  };

  const loadPreview = (preview: PreviewSnapshot) => {
    setSelectedPreview(preview);
    setSelectedTopic(null);
    setHtml(preview.html);
    setCss(preview.css);
    setPreviewTitle(preview.title);
    setViewport(preview.viewport);
    setPreviewTab('result');
  };

  const srcDoc = useMemo(
    () => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html.replace(/<!doctype[^>]*>|<html[^>]*>|<\/?head[^>]*>|<\/?body[^>]*>|<meta[^>]*>/gi, '')}</body></html>`,
    [html, css],
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ background: 'radial-gradient(700px circle at 0% 0%, var(--dragao-accent-soft), transparent 60%)' }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
              Plataforma · multi-usuário
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              <Database className="h-6 w-6 text-blue-600" />
              Um sistema. Muitos usuários. Adaptado a cada tela.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              IDs únicos, banco persistente, biblioteca de conhecimento, previews amplos e
              auto-adaptação para celular, tablet, desktop e outros dispositivos.
            </p>
            <code className="mt-2 block text-[10px] text-slate-400">GET /api/platform · BASE URL da plataforma</code>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Usuários', value: stats?.users ?? 0, icon: Users },
              { label: 'Dispositivos', value: stats?.devices ?? 0, icon: Laptop },
              { label: 'Tópicos', value: stats?.topics ?? 0, icon: BookOpen },
              { label: 'Previews', value: stats?.previews ?? 0, icon: LayoutTemplate },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-white/60 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-950/40">
                <item.icon className="mx-auto h-4 w-4 text-blue-600 dark:text-blue-300" />
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{item.value}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{item.label}</p>
              </div>
            ))}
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

      {/* Identidade + auto-adaptação */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Fingerprint className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            Sua identidade única
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Um ID global para você em qualquer dispositivo. Seus dados e preferências viajam com você.
          </p>
          <form onSubmit={identify} className="mt-4 flex gap-2">
            <input
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
              placeholder="Seu nome de usuário"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
            <button
              type="submit"
              disabled={busy !== null}
              className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {busy === 'identify' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Entrar
            </button>
          </form>
          {user && (
            <dl className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">ID</dt>
                <dd className="break-all font-mono text-[10px] text-slate-800 dark:text-slate-200">{user.id}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Handle</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-200">@{user.handle}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Reputação</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-200">{user.reputation}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Dispositivos</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-200">{user.deviceIds.length}</dd>
              </div>
            </dl>
          )}
        </div>

        <div className="dragao-surface rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-300" />
            Auto-adaptação em tempo real
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            O sistema detecta a tela, o tema do sistema, movimento reduzido e recursos do navegador.
          </p>
          {adaptation ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { label: 'Layout', value: adaptation.layout },
                { label: 'Colunas', value: String(adaptation.columns) },
                { label: 'Fonte', value: `${adaptation.fontSize}px` },
                { label: 'Preview', value: adaptation.previewMode },
                { label: 'Densidade', value: adaptation.density },
                { label: 'Plataforma', value: device?.platform ?? '—' },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">{item.label}</p>
                  <p className="mt-0.5 text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">{item.value}</p>
                </div>
              ))}
              <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                {Object.entries(adaptation.features).map(([name, enabled]) => (
                  <span
                    key={name}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      enabled
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {enabled ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Entre com um nome para registrar este dispositivo e receber a adaptação ideal.
            </p>
          )}
        </div>
      </section>

      {/* Biblioteca de conhecimento */}
      <section className="dragao-surface rounded-2xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              Biblioteca de conhecimento
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {stats?.topics ?? 0} tópico(s) · {stats?.totalViews ?? 0} leitura(s). Compartilhado entre todos os usuários.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedTopic(null);
              setSelectedPreview(null);
              setPreviewTab('edit');
              document.getElementById('novo-topico')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Novo tópico
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`rounded-full px-3 py-1 text-[11px] font-medium ${category === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
          >
            Todos
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium ${category === item ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
            >
              {CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar conhecimento…"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
          />
        </div>

        {filteredTopics.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Nenhum tópico encontrado.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => loadTopic(topic)}
                className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-blue-400 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {CATEGORY_LABELS[topic.category]}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Eye className="h-3 w-3" /> {topic.views}
                  </span>
                </div>
                <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 dark:text-white">{topic.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{topic.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {topic.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">#{tag}</span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}

        {selectedTopic && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">{CATEGORY_LABELS[selectedTopic.category]}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{selectedTopic.title}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  ID {selectedTopic.id} · {formatDate(selectedTopic.createdAt)} · {selectedTopic.views} leitura(s)
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTopic(null)} className="text-xs font-semibold text-slate-500 hover:text-rose-600">fechar</button>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{selectedTopic.summary}</p>
            <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-white/70 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/60 dark:text-slate-200">
              {selectedTopic.content}
            </pre>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
              <ThumbsUp className="h-3 w-3" /> {selectedTopic.helpful} achou útil
            </p>
          </div>
        )}
      </section>

      {/* Preview ampliado */}
      <section className="dragao-surface rounded-2xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <LayoutTemplate className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              Preview ampliado
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              HTML + CSS + scripts, viewport ajustável, temas e salvamento com ID único por versão.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(['edit', 'result'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPreviewTab(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${previewTab === tab ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
              >
                {tab === 'edit' ? 'Editar' : 'Resultado'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className={`space-y-3 ${previewTab === 'result' ? 'hidden xl:block' : ''}`}>
            <input
              value={previewTitle}
              onChange={(event) => setPreviewTitle(event.target.value)}
              placeholder="Título do preview"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              HTML
              <textarea
                value={html}
                onChange={(event) => setHtml(event.target.value)}
                rows={9}
                className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              CSS
              <textarea
                value={css}
                onChange={(event) => setCss(event.target.value)}
                rows={7}
                className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-slate-500 dark:text-slate-400">
                largura
                <input
                  type="number"
                  min={200}
                  max={4096}
                  value={viewport.width}
                  onChange={(event) => setViewport((v) => ({ ...v, width: Number(event.target.value) || 800 }))}
                  className="ml-1 w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </label>
              <label className="text-[11px] text-slate-500 dark:text-slate-400">
                altura
                <input
                  type="number"
                  min={200}
                  max={4096}
                  value={viewport.height}
                  onChange={(event) => setViewport((v) => ({ ...v, height: Number(event.target.value) || 520 }))}
                  className="ml-1 w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
              </label>
              <button
                type="button"
                disabled={busy !== null || !user}
                onClick={() =>
                  void run(
                    'save-preview',
                    async () => {
                      const result = await platformService.savePreview({
                        id: selectedPreview?.id,
                        ownerId: user!.id,
                        title: previewTitle,
                        html,
                        css,
                        viewport,
                        published: true,
                      });
                      setSelectedPreview(result.preview);
                    },
                    'Preview salvo com ID único.',
                  )
                }
                className="dragao-accent-btn inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {busy === 'save-preview' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Salvar preview
              </button>
            </div>
            {!user && <p className="text-[10px] text-amber-600">Entre com um usuário acima para salvar.</p>}
          </div>

          <div className={previewTab === 'edit' ? 'hidden xl:block' : ''}>
            <div className="mb-2 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1"><Grid2X2 className="h-3 w-3" /> viewport {viewport.width}×{viewport.height}</span>
              <span>render isolado (sandbox)</span>
            </div>
            <iframe
              title="Preview ampliado"
              srcDoc={srcDoc}
              sandbox="allow-scripts"
              className="w-full rounded-xl border border-slate-200 bg-white dark:border-slate-800"
              style={{ height: Math.min(700, Math.max(300, viewport.height * 0.7)) }}
            />
          </div>
        </div>

        {previews.length > 0 && (
          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Previews salvos</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {previews.map((preview) => (
                <button
                  key={preview.id}
                  type="button"
                  onClick={() => loadPreview(preview)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:text-slate-200"
                >
                  <ExternalLink className="h-3 w-3" />
                  {preview.title}
                  <span className="text-[9px] text-slate-400">v{preview.version}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-4 text-[10px] text-slate-400">
        <span className="flex items-center gap-1"><Activity className="h-3 w-3" /> Banco persistente em .deepworks/db · versão {stats?.version ?? '1.0.0'}</span>
        <span className="flex items-center gap-1"><Code2 className="h-3 w-3" /> GET /api/platform/stats · POST /api/platform/users · POST /api/platform/devices</span>
      </footer>
    </div>
  );
}
