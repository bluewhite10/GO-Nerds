import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';

interface Zone {
  id: string;
  name: string;
  status: string;
  plan: string;
  nameservers: string[];
}

interface DnsRecord {
  id: string;
  type: string;
  name: string;
  content: string;
  proxied: boolean;
  ttl: number;
}

interface Status {
  configured: boolean;
  authenticated: boolean;
  zones: number;
  error?: string;
}

export function CloudflareView() {
  const [status, setStatus] = useState<Status | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [selected, setSelected] = useState<Zone | null>(null);
  const [records, setRecords] = useState<DnsRecord[]>([]);
  const [type, setType] = useState('A');
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [statusRes, zonesRes] = await Promise.all([
        fetch('/api/cloudflare').then((r) => r.json()),
        fetch('/api/cloudflare/zones').then((r) => r.json()),
      ]);
      setStatus(statusRes.status ?? null);
      setZones(zonesRes.zones ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRecords = async (zone: Zone) => {
    setSelected(zone);
    setBusy('records');
    try {
      const res = await fetch(`/api/cloudflare/zones/${encodeURIComponent(zone.id)}/dns`).then((r) => r.json());
      if (!res.ok) throw new Error(res.message ?? 'Falha ao listar DNS.');
      setRecords(res.records ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const addRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !name || !content) {
      setError('Informe nome e conteúdo do registro.');
      return;
    }
    setBusy('add');
    try {
      const res = await fetch(`/api/cloudflare/zones/${encodeURIComponent(selected.id)}/dns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, name, content }),
      }).then((r) => r.json());
      if (!res.ok) throw new Error(res.message ?? 'Falha ao criar registro.');
      setNotice(`Registro ${type} ${name} criado.`);
      setName('');
      setContent('');
      await loadRecords(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const removeRecord = async (recordId: string) => {
    if (!selected) return;
    setBusy(`del-${recordId}`);
    try {
      const res = await fetch(
        `/api/cloudflare/zones/${encodeURIComponent(selected.id)}/dns/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' },
      ).then((r) => r.json());
      if (!res.ok) throw new Error(res.message ?? 'Falha ao remover.');
      await loadRecords(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="dragao-surface rounded-2xl border p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-blue-300">
          Cloudflare · DRAGON CODER
        </p>
        <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          <Cloud className="h-6 w-6 text-orange-500" />
          Domínios, DNS e deploy
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
          Gerencie zonas e registros DNS da sua conta Cloudflare. O token vem do Cofre — nunca do chat.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${status?.authenticated ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'}`}>
            {status?.authenticated ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
            {status?.authenticated ? 'Autenticado' : 'Sem token'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
            <Globe className="h-3 w-3" /> {zones.length} zona(s)
          </span>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="dragao-surface rounded-2xl border p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Zonas (domínios)</h2>
            <button type="button" onClick={() => void load()} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          {zones.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Nenhuma zona nesta conta. Adicione um domínio no painel da Cloudflare para aparecer aqui.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {zones.map((zone) => (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => void loadRecords(zone)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left ${
                    selected?.id === zone.id ? 'border-blue-400 bg-blue-50 dark:bg-blue-500/10' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <span>
                    <strong className="block text-sm text-slate-900 dark:text-white">{zone.name}</strong>
                    <span className="text-[10px] text-slate-400">{zone.plan} · {zone.status}</span>
                  </span>
                  <Server className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="dragao-surface rounded-2xl border p-5">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            DNS {selected ? `· ${selected.name}` : ''}
          </h2>
          {selected ? (
            <>
              <form onSubmit={addRecord} className="mt-4 flex flex-wrap gap-2">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                >
                  {['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'].map((item) => <option key={item}>{item}</option>)}
                </select>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="www.exemplo.com"
                  className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
                <input
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="151.101.1.1"
                  className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                />
                <button type="submit" disabled={busy !== null} className="dragao-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60">
                  {busy === 'add' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Adicionar
                </button>
              </form>
              <div className="mt-4 space-y-1.5">
                {records.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum registro DNS nesta zona.</p>
                ) : (
                  records.map((record) => (
                    <div key={record.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                      <div className="min-w-0">
                        <span className="mr-2 rounded bg-blue-100 px-1.5 py-0.5 font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">{record.type}</span>
                        <code className="text-slate-700 dark:text-slate-200">{record.name}</code>
                        <span className="mx-1 text-slate-400">→</span>
                        <code className="text-slate-500 dark:text-slate-400">{record.content}</code>
                      </div>
                      <button type="button" onClick={() => void removeRecord(record.id)} className="text-slate-400 hover:text-rose-600">
                        {busy === `del-${record.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Selecione uma zona à esquerda para ver e editar o DNS.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
