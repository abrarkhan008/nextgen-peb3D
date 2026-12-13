import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  BookmarkPlus,
  Clock,
  Download,
  FolderOpen,
  History,
  PlusCircle,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, ProjectInputs } from '../types/peb';
import { formatMoney } from '../utils/format';

export interface SavedQuotationEntry {
  id: string;
  savedAt: string;
  updatedAtMs: number;
  inputs: ProjectInputs;
  totalSteelTonnes?: number;
  grandTotal?: number;
  currency?: CurrencyCode;
}

interface Props {
  open: boolean;
  onClose: () => void;
  currentInputs: ProjectInputs;
  currentSteelTonnes: number;
  currentGrandTotal: number;
  activeSavedId: string | null;
  savedQuotations: SavedQuotationEntry[];
  workHistory: SavedQuotationEntry[];
  presets: Array<{ key: string; name: string; badge: string }>;
  onContinueEntry: (entry: SavedQuotationEntry) => void;
  onSaveAsNew: (customLabel?: string) => void;
  onUpdateExisting: (id: string) => void;
  onDeleteSaved: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onPromoteHistory: (entry: SavedQuotationEntry) => void;
  onLoadPreset: (key: string) => void;
  onImportJson: (entries: SavedQuotationEntry[]) => void;
}

export const HistoryProjectsModal: React.FC<Props> = ({
  open,
  onClose,
  currentInputs,
  currentSteelTonnes,
  currentGrandTotal,
  activeSavedId,
  savedQuotations,
  workHistory,
  presets,
  onContinueEntry,
  onSaveAsNew,
  onUpdateExisting,
  onDeleteSaved,
  onDeleteHistory,
  onClearHistory,
  onPromoteHistory,
  onLoadPreset,
  onImportJson,
}) => {
  const [tab, setTab] = useState<'saved' | 'history' | 'presets'>('saved');
  const [search, setSearch] = useState('');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedQuotations;
    return savedQuotations.filter(
      (s) =>
        s.inputs.projectCode.toLowerCase().includes(q) ||
        s.inputs.projectName.toLowerCase().includes(q) ||
        s.inputs.clientName.toLowerCase().includes(q) ||
        s.inputs.clientLocation.toLowerCase().includes(q)
    );
  }, [savedQuotations, search]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workHistory;
    return workHistory.filter(
      (s) =>
        s.inputs.projectCode.toLowerCase().includes(q) ||
        s.inputs.projectName.toLowerCase().includes(q) ||
        s.inputs.clientName.toLowerCase().includes(q) ||
        s.inputs.clientLocation.toLowerCase().includes(q)
    );
  }, [workHistory, search]);

  if (!open) return null;

  const triggerToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2600);
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify({ savedQuotations, workHistory }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NextGen-Prefab-Saved-Quotations-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.savedQuotations)
            ? parsed.savedQuotations
            : [];
        if (list.length > 0) {
          onImportJson(list);
          triggerToast(`Imported ${list.length} quotation(s) into local storage`);
        }
      } catch {
        triggerToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeEntry = activeSavedId ? savedQuotations.find((s) => s.id === activeSavedId) : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90dvh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-900/95">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                Local Storage · Saved Quotations &amp; Work History
              </h2>
              <p className="text-[11px] text-slate-400">
                Click any saved quotation to continue editing, exporting PDF/Excel/CAD, or save updates locally
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Working Draft Bar */}
        <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-emerald-300 font-semibold">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Current Open Work ({currentInputs.projectCode})
              {activeEntry && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[10px]">
                  Linked to Saved #{activeEntry.inputs.projectCode}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-300 truncate mt-0.5">
              <span className="font-semibold text-white">{currentInputs.projectName}</span> ·{' '}
              {currentInputs.clientName} · {currentInputs.width}×{currentInputs.length}×{currentInputs.eaveHeight}m ·{' '}
              <span className="font-mono text-emerald-300">{currentSteelTonnes.toFixed(2)} MT</span> ·{' '}
              <span className="font-mono text-amber-300">{formatMoney(currentGrandTotal, currentInputs.currency)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeEntry && (
              <button
                onClick={() => {
                  onUpdateExisting(activeEntry.id);
                  triggerToast(`Updated "${activeEntry.inputs.projectCode}" in Local Storage`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Update Saved
              </button>
            )}
            <button
              onClick={() => {
                onSaveAsNew();
                triggerToast(`Saved "${currentInputs.projectCode}" to Saved Quotations`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Save Current Quotation
            </button>
          </div>
        </div>

        {saveToast && (
          <div className="px-4 py-1.5 bg-emerald-500/20 border-b border-emerald-500/40 text-xs font-medium text-emerald-200">
            {saveToast}
          </div>
        )}

        {/* Tabs & Search */}
        <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/70">
          <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
            <button
              onClick={() => setTab('saved')}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === 'saved' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Saved Quotations ({savedQuotations.length})
            </button>
            <button
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === 'history' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Auto History ({workHistory.length})
            </button>
            <button
              onClick={() => setTab('presets')}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === 'presets' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Templates ({presets.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {tab !== 'presets' && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search project, client, code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none w-48 sm:w-56"
                />
              </div>
            )}

            <button
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
              title="Download JSON backup of all saved quotations"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Backup</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
              title="Restore quotations from JSON backup"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {tab === 'saved' && (
            <>
              {filteredSaved.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl bg-slate-950/50">
                  <FolderOpen className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-300">No Saved Quotations Found</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Click &ldquo;Save Current Quotation&rdquo; above to store a permanent copy in this device&rsquo;s Local Storage.
                  </p>
                </div>
              ) : (
                filteredSaved.map((entry) => {
                  const isActive = entry.id === activeSavedId;
                  const cur = entry.currency || entry.inputs.currency;
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-3.5 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-sky-950/30 border-sky-500/60'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                            {entry.inputs.projectCode}
                          </span>
                          <span className="text-xs font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {entry.inputs.buildingType === 'decking'
                              ? 'Decking'
                              : entry.inputs.buildingType === 'multistorey'
                                ? 'Multi-Storey'
                                : 'PEB'}
                          </span>
                          <span className="text-sm font-bold text-white truncate">{entry.inputs.projectName}</span>
                          {isActive && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>Client: <strong className="text-slate-200">{entry.inputs.clientName}</strong></span>
                          <span>Size: <strong className="text-slate-200 font-mono">{entry.inputs.width}×{entry.inputs.length}×{entry.inputs.eaveHeight}m</strong></span>
                          {entry.totalSteelTonnes !== undefined && (
                            <span>Steel: <strong className="text-emerald-300 font-mono">{entry.totalSteelTonnes.toFixed(2)} MT</strong></span>
                          )}
                          {entry.grandTotal !== undefined && (
                            <span>Quote: <strong className="text-amber-300 font-mono">{formatMoney(entry.grandTotal, cur)}</strong></span>
                          )}
                          <span className="text-slate-500">Saved: {entry.savedAt}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            onContinueEntry(entry);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition cursor-pointer"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          Continue Work
                        </button>
                        <button
                          onClick={() => onDeleteSaved(entry.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/20 text-slate-400 hover:text-rose-400 border border-slate-700 transition cursor-pointer"
                          title="Delete saved quotation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs text-slate-400">
                  Automatic snapshots recorded locally as you work across projects &amp; edits.
                </span>
                {workHistory.length > 0 && (
                  <button
                    onClick={onClearHistory}
                    className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
              </div>

              {filteredHistory.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl bg-slate-950/50">
                  <Clock className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-300">No Auto History Entries Yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    As you work on projects or switch presets, automatic restore points appear here.
                  </p>
                </div>
              ) : (
                filteredHistory.map((entry) => {
                  const cur = entry.currency || entry.inputs.currency;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:border-slate-700"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-300">{entry.inputs.projectCode}</span>
                          <span className="text-xs font-semibold text-white truncate">{entry.inputs.projectName}</span>
                          <span className="text-[10px] text-slate-500">{entry.savedAt}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3">
                          <span>{entry.inputs.clientName}</span>
                          <span className="font-mono">{entry.inputs.width}×{entry.inputs.length}×{entry.inputs.eaveHeight}m</span>
                          {entry.totalSteelTonnes !== undefined && (
                            <span className="font-mono text-emerald-300">{entry.totalSteelTonnes.toFixed(2)} MT</span>
                          )}
                          {entry.grandTotal !== undefined && (
                            <span className="font-mono text-amber-300">{formatMoney(entry.grandTotal, cur)}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            onPromoteHistory(entry);
                            triggerToast(`Saved "${entry.inputs.projectCode}" to Saved Quotations`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-600/30 border border-slate-700 text-xs text-amber-300 font-medium cursor-pointer"
                          title="Save permanently into Saved Quotations"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Pin
                        </button>
                        <button
                          onClick={() => {
                            onContinueEntry(entry);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          Resume
                        </button>
                        <button
                          onClick={() => onDeleteHistory(entry.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/20 text-slate-400 hover:text-rose-400 border border-slate-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'presets' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {presets.map((p) => (
                <button
                  key={p.key}
                  onClick={() => {
                    onLoadPreset(p.key);
                    onClose();
                  }}
                  className="text-left p-3.5 rounded-xl border border-slate-800 bg-slate-950/70 hover:border-sky-500/60 hover:bg-slate-800/70 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-amber-300 uppercase tracking-wide">{p.badge}</div>
                  <div className="text-sm font-bold text-white mt-0.5">{p.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Click to start a new quotation from this preset</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
