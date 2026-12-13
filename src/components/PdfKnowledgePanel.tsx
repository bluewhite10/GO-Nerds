import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  FileText,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PdfKnowledgeDoc } from '../types/koda';

interface PdfKnowledgePanelProps {
  docs: PdfKnowledgeDoc[];
  uploading: boolean;
  errorMsg: string | null;
  lastFailedFile: File | null;
  isOnline: boolean;
  onUploadFiles: (files: FileList | File[]) => Promise<void>;
  onFallbackLocalExtract: (file: File) => Promise<void>;
  onToggleDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onApplyWithTeam: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PdfKnowledgePanel({
  docs,
  uploading,
  errorMsg,
  lastFailedFile,
  isOnline,
  onUploadFiles,
  onFallbackLocalExtract,
  onToggleDoc,
  onDeleteDoc,
  onApplyWithTeam,
}: PdfKnowledgePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const activeDocs = docs.filter((d) => d.enabled);
  const totalIdeasCount = docs.reduce(
    (sum, d) => sum + d.codingIdeas.length + d.patternsAndPractices.length,
    0,
  );

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    try {
      await onUploadFiles(list);
    } finally {
      e.target.value = '';
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const dropped = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    if (dropped.length > 0) {
      await onUploadFiles(dropped);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-blue-600 dark:text-blue-400">
            <BookOpen className="w-3.5 h-3.5" />
            <span>BASE DE CONHECIMENTO PDF · 4 AGENTES PIONEIROS</span>
          </div>
          <h2 className="text-base sm:text-lg font-display font-semibold text-slate-900 dark:text-white">
            Leitura de PDFs, Ideias &amp; Padrões de Programação
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Envie manuais, livros técnicos, specs de design ou guias em PDF. Os 4 agentes
            (Architect, Core, Shield e Forge) extraem ideias e aplicam automaticamente ao modo de programar.
          </p>
        </div>

        {activeDocs.length > 0 && (
          <button
            type="button"
            onClick={onApplyWithTeam}
            className="dragao-accent-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium shrink-0 self-start sm:self-center"
          >
            <Layers className="w-3.5 h-3.5" />
            Aplicar ideias nos 4 Agentes
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border dragao-surface-alt px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">PDFs carregados</p>
          <p className="text-lg font-display font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {docs.length}
          </p>
        </div>
        <div className="rounded-xl border dragao-surface-alt px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Ativos nos 4 agentes</p>
          <p className="text-lg font-display font-semibold tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
            {activeDocs.length}
          </p>
        </div>
        <div className="rounded-xl border dragao-surface-alt px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Ideias &amp; padrões</p>
          <p className="text-lg font-display font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {totalIdeasCount}
          </p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          dragging
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-slate-300 dark:border-slate-700 dragao-surface-alt'
        }`}
      >
        <input
          ref={inputRef}
          id="dragao-pdf-upload-input"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleFileChange}
          aria-label="Selecionar arquivos PDF para os 4 agentes"
          className="sr-only"
        />

        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg border border-blue-500/30 bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <FileText className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {uploading
                ? isOnline
                  ? 'Analisando PDF com Gemini Multimodal para os 4 agentes...'
                  : 'Extraindo texto local offline do PDF para os 4 agentes...'
                : 'Arraste PDFs aqui ou escolha do computador'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOnline
                ? 'Leitura semântica direta via Gemini (até 10 MB por PDF) + sincronia Local, Servidor e Nuvem.'
                : 'Modo offline ativo: extração local instantânea de texto do PDF no navegador.'}
            </p>
          </div>
        </div>

        <label
          htmlFor="dragao-pdf-upload-input"
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium shrink-0 cursor-pointer transition-colors ${
            uploading
              ? 'opacity-50 pointer-events-none border border-slate-300 dark:border-slate-700 text-slate-500'
              : 'dragao-accent-btn'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Processando...' : 'Carregar PDFs'}
        </label>
      </div>

      {/* Honest Error Feedback + Optional User-Triggered Offline Reader */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-700 dark:text-red-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
          {lastFailedFile && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => onFallbackLocalExtract(lastFailedFile)}
              className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-white/70 dark:bg-slate-900/70 text-red-700 dark:text-red-200 font-medium hover:bg-red-500/15 shrink-0"
            >
              Extrair texto básico localmente
            </button>
          )}
        </div>
      )}

      {/* Loaded PDF Cards */}
      {docs.length === 0 ? (
        <div className="rounded-xl border dragao-surface-alt p-8 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-blue-500 mx-auto" />
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
            Nenhum PDF adicionado ainda
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Suba um PDF de arquitetura, guia de UI/UX, documentação técnica ou padrão de código para enriquecer automaticamente as sugestões dos 4 agentes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {docs.map((doc) => (
            <article
              key={doc.id}
              className={`rounded-xl border p-4 space-y-4 transition-colors ${
                doc.enabled
                  ? 'border-blue-500/45 dragao-surface'
                  : 'border-slate-200/70 dark:border-slate-800 dragao-surface-alt opacity-75'
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span className="truncate text-blue-600 dark:text-blue-400 font-medium">
                      {doc.fileName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFileSize(doc.sizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {doc.extractionMode === 'gemini-multimodal'
                        ? 'Gemini Multimodal'
                        : 'Leitura Local Offline'}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-display font-semibold text-slate-900 dark:text-white">
                    {doc.title}
                  </h3>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={doc.enabled}
                    aria-label={
                      doc.enabled
                        ? `Desativar conhecimento de "${doc.title}" nos 4 agentes`
                        : `Ativar conhecimento de "${doc.title}" nos 4 agentes`
                    }
                    onClick={() => onToggleDoc(doc.id)}
                    className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        doc.enabled ? 'bg-blue-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                    </span>
                    <span>{doc.enabled ? 'Ativo' : 'Pausado'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDoc(doc.id)}
                    aria-label={`Remover PDF "${doc.title}"`}
                    title={`Remover ${doc.fileName}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {doc.summary && (
                <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  {doc.summary}
                </p>
              )}

              {/* Ideas & Patterns Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 dragao-surface-alt p-3 space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    Ideias de programação &amp; estética ({doc.codingIdeas.length})
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {doc.codingIdeas.map((idea, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="font-mono text-blue-500">·</span>
                        <span>{idea}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 dragao-surface-alt p-3 space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    Padrões &amp; boas práticas ({doc.patternsAndPractices.length})
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {doc.patternsAndPractices.map((pat, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="font-mono text-emerald-500">·</span>
                        <span>{pat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 4 Deep Agent Directives */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Diretrizes absorvidas pelos 4 Agentes Profundos
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1 dragao-surface-alt">
                    <p className="text-[11px] font-mono font-medium text-blue-600 dark:text-blue-400">
                      01 · Blue Architect
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {doc.agentDirectives.architect}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1 dragao-surface-alt">
                    <p className="text-[11px] font-mono font-medium text-sky-600 dark:text-sky-400">
                      02 · Blue Core
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {doc.agentDirectives.core}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1 dragao-surface-alt">
                    <p className="text-[11px] font-mono font-medium text-emerald-600 dark:text-emerald-400">
                      03 · Blue Shield
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {doc.agentDirectives.shield}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1 dragao-surface-alt">
                    <p className="text-[11px] font-mono font-medium text-indigo-600 dark:text-indigo-400">
                      04 · Blue Forge
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {doc.agentDirectives.forge}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
