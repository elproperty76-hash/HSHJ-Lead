import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  LogOut,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  APPS_SCRIPT_TEMPLATE,
  isValidAppsScriptUrl,
} from '../services/webhookSheetService';
import { LeadRecord, SheetConfig, TARGET_OWNER_EMAIL } from '../types/lead';
import { extractSpreadsheetId, getTodayIsoDate } from '../utils/formatters';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SheetAndExportPanelProps {
  user: User | null;
  hasAccessToken: boolean;
  isLoggingIn: boolean;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  sheetConfig: SheetConfig | null;
  webhookUrl: string;
  onSaveWebhookUrl: (url: string) => void;
  onClearWebhookUrl: () => void;
  onCreateAutoSheet: () => void;
  onLinkSpreadsheetById: (spreadsheetId: string) => Promise<void>;
  leads: LeadRecord[];
  onSyncAllPending: (pendingLeads: LeadRecord[]) => void;
  onDownloadExcel: (filtered: LeadRecord[], filterLabel: string) => void;
  onDownloadPdf: (filtered: LeadRecord[], filterLabel: string) => void;
  isSyncing: boolean;
}

type ExportScope = 'all' | 'today' | 'hot_warm';

export const SheetAndExportPanel: React.FC<SheetAndExportPanelProps> = ({
  user,
  hasAccessToken,
  isLoggingIn,
  onGoogleLogin,
  onGoogleLogout,
  sheetConfig,
  webhookUrl,
  onSaveWebhookUrl,
  onClearWebhookUrl,
  onCreateAutoSheet,
  onLinkSpreadsheetById,
  leads,
  onSyncAllPending,
  onDownloadExcel,
  onDownloadPdf,
  isSyncing,
}) => {
  const [webhookInput, setWebhookInput] = useState(webhookUrl);
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [showScriptGuide, setShowScriptGuide] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [showOAuthSection, setShowOAuthSection] = useState(hasAccessToken);

  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [exportScope, setExportScope] = useState<ExportScope>('all');

  const isWebhookActive = isValidAppsScriptUrl(webhookUrl);
  const isReadyToAutoExport = isWebhookActive || hasAccessToken;

  const pendingLeads = useMemo(
    () => leads.filter((l) => l.syncStatus !== 'synced'),
    [leads]
  );

  const exportTargetLeads = useMemo(() => {
    const today = getTodayIsoDate();
    if (exportScope === 'today') {
      return leads.filter((l) => l.reportDate === today);
    }
    if (exportScope === 'hot_warm') {
      return leads.filter((l) => l.status === 'Hot' || l.status === 'Warm');
    }
    return leads;
  }, [leads, exportScope]);

  const exportScopeLabel =
    exportScope === 'today'
      ? 'Hari Ini'
      : exportScope === 'hot_warm'
      ? 'Hot & Warm'
      : 'Semua Data';

  const handleSaveWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    setWebhookError(null);
    const clean = webhookInput.trim();
    if (!isValidAppsScriptUrl(clean)) {
      setWebhookError(
        'Masukkan URL Web App Google Apps Script yang valid (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    onSaveWebhookUrl(clean);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handleCopyShareLink = async () => {
    if (!isWebhookActive) return;
    const url = new URL(window.location.href);
    url.searchParams.set('webhook', webhookUrl.trim());
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2500);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) {
      setLinkError('Masukkan URL Google Sheet atau ID Spreadsheet yang valid.');
      return;
    }
    setIsLinking(true);
    try {
      await onLinkSpreadsheetById(id);
      setSheetUrlInput('');
    } catch (err: unknown) {
      setLinkError(
        err instanceof Error ? err.message : 'Gagal menghubungkan spreadsheet.'
      );
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Download Excel & PDF Card (Always Available Without Login) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Download File Excel & PDF</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Siap diunduh langsung tanpa perlu login akun Google
          </p>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            Pilih Cakupan Data
          </span>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'today', label: 'Hari Ini' },
                { id: 'hot_warm', label: 'Hot & Warm' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setExportScope(item.id)}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  exportScope === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {exportTargetLeads.length} prospek siap diunduh ({exportScopeLabel})
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onDownloadExcel(exportTargetLeads, exportScopeLabel)}
            disabled={exportTargetLeads.length === 0}
            className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#0F5132]" />
            <span>Download Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadPdf(exportTargetLeads, exportScopeLabel)}
            disabled={exportTargetLeads.length === 0}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-40"
          >
            <FileText className="w-4 h-4" />
            <span>Download PDF (.pdf)</span>
          </button>
        </div>
      </section>

      {/* Google Sheets Auto-Export Section (Zero-Login Primary Mode + Optional Google Sign-In) */}
      <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Ekspor Otomatis ke Google Sheet
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tujuan:{' '}
                <span className="font-mono text-slate-700">{TARGET_OWNER_EMAIL}</span> · Tanpa
                wajib login Google
              </p>
            </div>
            {isReadyToAutoExport && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5132] shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Otomatis Aktif</span>
              </span>
            )}
          </div>

          {isWebhookActive ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F5132]">
                    Jalur Kirim Tanpa Login Aktif
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearWebhookUrl();
                      setWebhookInput('');
                    }}
                    className="min-h-[32px] px-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-100/70 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ganti</span>
                  </button>
                </div>
                <p className="text-xs text-slate-700 font-mono break-all">
                  {webhookUrl}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors"
              >
                {copiedShareLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#0F5132]" />
                    <span>Link Aplikasi Tim Sales Tersalin</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Salin Link Aplikasi Tanpa Login untuk HP Sales</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveWebhook} className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Agar seluruh tim sales bisa langsung submit ke Google Sheet{' '}
                <span className="font-mono text-slate-800">{TARGET_OWNER_EMAIL}</span> dari HP{' '}
                <strong>tanpa harus login akun Google</strong>, pasang URL Web App Google Apps
                Script (1x setup):
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => {
                    setWebhookInput(e.target.value);
                    setWebhookError(null);
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132]"
                />
                <button
                  type="submit"
                  disabled={!webhookInput.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Aktifkan</span>
                </button>
              </div>
              {webhookError && (
                <p className="text-xs text-rose-600 font-medium">{webhookError}</p>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setShowScriptGuide((v) => !v)}
                  className="min-h-[40px] text-xs font-semibold text-[#0F5132] hover:underline inline-flex items-center gap-1"
                >
                  <span>Cara buat link otomatis di Google Sheet {TARGET_OWNER_EMAIL}</span>
                  {showScriptGuide ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showScriptGuide && (
                  <div className="mt-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
                    <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                      <li>
                        Buka Google Sheet milik{' '}
                        <span className="font-mono">{TARGET_OWNER_EMAIL}</span>, lalu klik{' '}
                        <strong>Ekstensi &gt; Apps Script</strong>.
                      </li>
                      <li>Hapus kode lama, tempel kode di bawah ini, lalu klik Simpan.</li>
                      <li>
                        Klik <strong>Terapkan &gt; Deployment baru &gt; Aplikasi Web</strong>,
                        pilih Akses: <strong>Siapa saja (Anyone)</strong>, lalu salin URL{' '}
                        <span className="font-mono">/exec</span> ke kolom di atas.
                      </li>
                    </ol>
                    <button
                      type="button"
                      onClick={() => void handleCopyScript()}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800"
                    >
                      {copiedScript ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Kode Apps Script Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Kode Apps Script</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </form>
          )}

          {pendingLeads.length > 0 && isReadyToAutoExport && (
            <button
              type="button"
              onClick={() => onSyncAllPending(pendingLeads)}
              disabled={isSyncing}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudUpload className="w-4 h-4" />
              )}
              <span>Kirim {pendingLeads.length} Lead Belum Terkirim ke Google Sheet</span>
            </button>
          )}
        </div>

        {/* Optional Admin Direct Google Login Mode */}
        <div className="p-4 sm:p-6">
          <button
            type="button"
            onClick={() => setShowOAuthSection((v) => !v)}
            className="w-full min-h-[40px] flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <span>
              Opsi Alternatif: Hubungkan Langsung dengan Akun Google ({TARGET_OWNER_EMAIL})
            </span>
            {showOAuthSection ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          {showOAuthSection && (
            <div className="mt-3 space-y-4">
              {!hasAccessToken ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Khusus admin yang ingin membuat atau menautkan Google Sheet secara langsung
                    dari Google Drive tanpa Apps Script.
                  </p>
                  <GoogleSignInButton
                    onClick={onGoogleLogin}
                    loading={isLoggingIn}
                    fullWidth
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">Akun Google Aktif</div>
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {user?.email || user?.displayName || 'Terhubung'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onGoogleLogout}
                      className="min-h-[40px] px-3 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>

                  {sheetConfig ? (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">Spreadsheet Terhubung</div>
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {sheetConfig.spreadsheetTitle}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 font-mono truncate">
                          Tab: {sheetConfig.sheetTabName}
                        </div>
                      </div>
                      <a
                        href={sheetConfig.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
                      >
                        <span>Buka Sheet</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onCreateAutoSheet}
                      disabled={isSyncing}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {isSyncing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Buat Google Sheet Harmonia Otomatis</span>
                    </button>
                  )}

                  <form onSubmit={handleLinkSubmit} className="space-y-2">
                    <label
                      htmlFor="sheet-url-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Atau Tautkan URL / ID Google Sheet
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="sheet-url-input"
                        type="text"
                        value={sheetUrlInput}
                        onChange={(e) => setSheetUrlInput(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132]"
                      />
                      <button
                        type="submit"
                        disabled={isLinking || !sheetUrlInput.trim()}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        {isLinking ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Link2 className="w-4 h-4" />
                        )}
                        <span>Tautkan</span>
                      </button>
                    </div>
                    {linkError && (
                      <p className="text-xs text-rose-600 font-medium">{linkError}</p>
                    )}
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
