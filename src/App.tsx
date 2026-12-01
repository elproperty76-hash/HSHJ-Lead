import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPlus,
  FileSpreadsheet,
  ListChecks,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ConfirmDialogState, ConfirmSheetModal } from './components/ConfirmSheetModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LeadForm } from './components/LeadForm';
import { LeadList } from './components/LeadList';
import { SheetAndExportPanel } from './components/SheetAndExportPanel';
import { exportLeadsToExcel, exportLeadsToPdf } from './services/exportService';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import {
  appendLeadsToGoogleSheet,
  createHarmoniaSpreadsheet,
  inspectSpreadsheet,
} from './services/googleSheetsService';
import {
  isValidAppsScriptUrl,
  sendLeadsViaWebhook,
} from './services/webhookSheetService';
import {
  DEFAULT_SPREADSHEET_TITLE,
  LeadFormInput,
  LeadRecord,
  SheetConfig,
  TARGET_OWNER_EMAIL,
} from './types/lead';
import { formatSlashDate, formatSurveySummary, generateLeadId } from './utils/formatters';

const LEADS_STORAGE_KEY = 'harmonia_leads_v1';
const SALES_NAMES_STORAGE_KEY = 'harmonia_sales_names_v1';
const SHEET_CONFIG_STORAGE_KEY = 'harmonia_sheet_config_v1';
const WEBHOOK_URL_STORAGE_KEY = 'harmonia_webhook_url_v1';

type MobileTab = 'input' | 'list' | 'sheet';
type DesktopRightTab = 'list' | 'sheet';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getInitialWebhookUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('webhook')?.trim() || '';
    if (isValidAppsScriptUrl(fromQuery)) {
      localStorage.setItem(WEBHOOK_URL_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
  } catch {
    // Ignore URL parse error
  }
  const envUrl = (import.meta.env.VITE_GOOGLE_SHEET_WEBHOOK_URL as string | undefined)?.trim() || '';
  if (isValidAppsScriptUrl(envUrl)) {
    return envUrl;
  }
  try {
    const stored = localStorage.getItem(WEBHOOK_URL_STORAGE_KEY) || '';
    if (isValidAppsScriptUrl(stored)) return stored;
  } catch {
    // Ignore storage error
  }
  return '';
}

export default function App() {
  const [leads, setLeads] = useState<LeadRecord[]>(() =>
    loadStoredJson<LeadRecord[]>(LEADS_STORAGE_KEY, [])
  );
  const [recentSalesNames, setRecentSalesNames] = useState<string[]>(() =>
    loadStoredJson<string[]>(SALES_NAMES_STORAGE_KEY, [])
  );
  const [sheetConfig, setSheetConfig] = useState<SheetConfig | null>(() =>
    loadStoredJson<SheetConfig | null>(SHEET_CONFIG_STORAGE_KEY, null)
  );
  const [webhookUrl, setWebhookUrl] = useState<string>(() => getInitialWebhookUrl());

  const [mobileTab, setMobileTab] = useState<MobileTab>('input');
  const [desktopRightTab, setDesktopRightTab] = useState<DesktopRightTab>('list');
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [pendingLeadsAfterLogin, setPendingLeadsAfterLogin] = useState<LeadRecord[] | null>(
    null
  );
  const [showAuthPromptModal, setShowAuthPromptModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isWebhookActive = isValidAppsScriptUrl(webhookUrl);
  const isReadyToAutoExport = isWebhookActive || hasAccessToken;

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage quota errors
    }
  }, [leads]);

  useEffect(() => {
    try {
      localStorage.setItem(SALES_NAMES_STORAGE_KEY, JSON.stringify(recentSalesNames));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSalesNames]);

  useEffect(() => {
    try {
      if (sheetConfig) {
        localStorage.setItem(SHEET_CONFIG_STORAGE_KEY, JSON.stringify(sheetConfig));
      } else {
        localStorage.removeItem(SHEET_CONFIG_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [sheetConfig]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setHasAccessToken(Boolean(getAccessToken()));
      },
      (firebaseUser) => {
        setUser(firebaseUser);
        setHasAccessToken(Boolean(getAccessToken()));
      }
    );
    return () => unsubscribe();
  }, []);

  const handleSaveWebhookUrl = (url: string) => {
    const clean = url.trim();
    setWebhookUrl(clean);
    try {
      localStorage.setItem(WEBHOOK_URL_STORAGE_KEY, clean);
    } catch {
      // Ignore storage error
    }
    showToast(
      'success',
      `Link otomatis Google Sheet (${TARGET_OWNER_EMAIL}) aktif tanpa login.`
    );
  };

  const handleClearWebhookUrl = () => {
    setWebhookUrl('');
    try {
      localStorage.removeItem(WEBHOOK_URL_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const rememberSalesName = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setRecentSalesNames((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== clean.toLowerCase());
      return [clean, ...filtered].slice(0, 8);
    });
  }, []);

  const upsertLeadRecord = useCallback(
    (input: LeadFormInput, existingId?: string): LeadRecord => {
      const now = new Date().toISOString();
      rememberSalesName(input.salesName);

      if (existingId) {
        let updatedRecord: LeadRecord | null = null;
        setLeads((prev) =>
          prev.map((item) => {
            if (item.id !== existingId) return item;
            updatedRecord = {
              ...item,
              ...input,
              syncStatus: 'local',
              updatedAt: now,
            };
            return updatedRecord;
          })
        );
        if (updatedRecord) {
          setEditingLead(null);
          return updatedRecord;
        }
      }

      const newRecord: LeadRecord = {
        id: generateLeadId(),
        ...input,
        syncStatus: 'local',
        createdAt: now,
        updatedAt: now,
      };
      setLeads((prev) => [newRecord, ...prev]);
      return newRecord;
    },
    [rememberSalesName]
  );

  const openConfirmSyncLeads = useCallback(
    (targetLeads: LeadRecord[]) => {
      if (targetLeads.length === 0) return;

      const token = getAccessToken();
      const canSendViaWebhook = isValidAppsScriptUrl(webhookUrl);

      if (!canSendViaWebhook && !token) {
        setPendingLeadsAfterLogin(targetLeads);
        setShowAuthPromptModal(true);
        return;
      }

      const sheetName = canSendViaWebhook
        ? `Google Sheet ${TARGET_OWNER_EMAIL} (Tanpa Login)`
        : sheetConfig?.spreadsheetTitle || DEFAULT_SPREADSHEET_TITLE;
      const isSingle = targetLeads.length === 1;
      const first = targetLeads[0];

      const details = isSingle
        ? [
            `Prospek: ${first.prospectName} (${first.phoneNumber})`,
            `Sales: ${first.salesName} · Tgl: ${formatSlashDate(first.reportDate)}`,
            `Sumber: ${first.source} · Status: ${first.status}`,
            `Survey: ${formatSurveySummary(first.surveyDate, first.surveyDay, first.surveyTime)}`,
            `Tujuan: ${sheetName}`,
          ]
        : [
            `Jumlah data: ${targetLeads.length} prospek`,
            `Daftar: ${targetLeads
              .slice(0, 3)
              .map((l) => l.prospectName)
              .join(', ')}${targetLeads.length > 3 ? ` +${targetLeads.length - 3} lainnya` : ''}`,
            `Tujuan: ${sheetName}`,
          ];

      setConfirmDialog({
        isOpen: true,
        title: isSingle
          ? 'Kirim Lead ke Google Sheet?'
          : `Kirim ${targetLeads.length} Lead ke Google Sheet?`,
        description: `Data berikut akan ditambahkan ke Google Sheet untuk ${TARGET_OWNER_EMAIL}.`,
        details,
        confirmLabel: 'Konfirmasi & Kirim',
        tone: 'primary',
        onConfirm: async () => {
          setConfirmDialog((prev) => (prev ? { ...prev, isProcessing: true } : null));
          setIsSyncing(true);
          try {
            let appendedCount = 0;
            let syncedSpreadsheetId: string | undefined;

            if (canSendViaWebhook) {
              const res = await sendLeadsViaWebhook(webhookUrl, targetLeads);
              appendedCount = res.appendedCount;
            } else {
              const activeToken = getAccessToken();
              if (!activeToken) {
                setConfirmDialog(null);
                setPendingLeadsAfterLogin(targetLeads);
                setShowAuthPromptModal(true);
                return;
              }
              const result = await appendLeadsToGoogleSheet(
                activeToken,
                targetLeads,
                sheetConfig,
                user?.email
              );
              setSheetConfig(result.config);
              appendedCount = result.appendedCount;
              syncedSpreadsheetId = result.config.spreadsheetId;
            }

            const syncedIds = new Set(targetLeads.map((l) => l.id));
            const syncedAt = new Date().toISOString();
            setLeads((prev) =>
              prev.map((item) =>
                syncedIds.has(item.id)
                  ? {
                      ...item,
                      syncStatus: 'synced',
                      syncedAt,
                      spreadsheetId: syncedSpreadsheetId ?? item.spreadsheetId,
                      syncError: undefined,
                    }
                  : item
              )
            );
            setConfirmDialog(null);
            showToast(
              'success',
              `${appendedCount} data lead berhasil dikirim ke Google Sheet.`
            );
          } catch (err: unknown) {
            const msg =
              err instanceof Error ? err.message : 'Gagal mengirim data ke Google Sheet.';
            if (msg.toLowerCase().includes('sesi akses google berakhir')) {
              clearCachedToken();
              setHasAccessToken(false);
            }
            setConfirmDialog(null);
            showToast('error', msg);
          } finally {
            setIsSyncing(false);
          }
        },
      });
    },
    [sheetConfig, showToast, user?.email, webhookUrl]
  );

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasAccessToken(true);
      setShowAuthPromptModal(false);
      showToast('success', `Terhubung sebagai ${result.user.email || 'Akun Google'}.`);

      if (pendingLeadsAfterLogin && pendingLeadsAfterLogin.length > 0) {
        const queued = pendingLeadsAfterLogin;
        setPendingLeadsAfterLogin(null);
        openConfirmSyncLeads(queued);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Coba lagi.';
      showToast('error', msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setUser(null);
    setHasAccessToken(false);
    showToast('success', 'Akun Google telah keluar.');
  };

  const handleSaveLocal = (input: LeadFormInput, existingId?: string) => {
    upsertLeadRecord(input, existingId);
    showToast(
      'success',
      existingId
        ? 'Perubahan data prospek disimpan.'
        : 'Data prospek tersimpan di perangkat.'
    );
  };

  const handleSubmitFormToSheet = (input: LeadFormInput, existingId?: string) => {
    const saved = upsertLeadRecord(input, existingId);
    openConfirmSyncLeads([saved]);
  };

  const handleDeleteLead = (lead: LeadRecord) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Hapus Data Prospek Lokal?',
      description:
        'Data ini akan dihapus dari daftar lokal perangkat Anda. Data yang sudah masuk ke Google Sheet tidak ikut terhapus.',
      details: [
        `Prospek: ${lead.prospectName}`,
        `Telepon: ${lead.phoneNumber} · Status: ${lead.status}`,
      ],
      confirmLabel: 'Hapus Data',
      tone: 'danger',
      onConfirm: () => {
        setLeads((prev) => prev.filter((item) => item.id !== lead.id));
        if (editingLead?.id === lead.id) {
          setEditingLead(null);
        }
        setConfirmDialog(null);
        showToast('success', 'Data prospek dihapus dari perangkat.');
      },
    });
  };

  const handleCreateAutoSheet = () => {
    const token = getAccessToken();
    if (!token) {
      setShowAuthPromptModal(true);
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Buat Google Sheet Baru?',
      description: `Aplikasi akan membuat spreadsheet baru berjudul "${DEFAULT_SPREADSHEET_TITLE}" dan membagikannya dengan izin edit ke ${TARGET_OWNER_EMAIL}.`,
      details: [
        `Judul: ${DEFAULT_SPREADSHEET_TITLE}`,
        `Akses Edit: ${TARGET_OWNER_EMAIL}`,
      ],
      confirmLabel: 'Buat Sekarang',
      tone: 'primary',
      onConfirm: async () => {
        const activeToken = getAccessToken();
        if (!activeToken) return;
        setConfirmDialog((prev) => (prev ? { ...prev, isProcessing: true } : null));
        setIsSyncing(true);
        try {
          const created = await createHarmoniaSpreadsheet(activeToken, user?.email);
          setSheetConfig(created);
          setConfirmDialog(null);
          showToast('success', 'Google Sheet Harmonia berhasil dibuat & ditautkan.');
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : 'Gagal membuat Google Sheet.';
          setConfirmDialog(null);
          showToast('error', msg);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleLinkSpreadsheetById = async (spreadsheetId: string) => {
    const token = getAccessToken();
    if (!token) {
      setShowAuthPromptModal(true);
      throw new Error('Silakan masuk dengan Google terlebih dahulu.');
    }
    const config = await inspectSpreadsheet(token, spreadsheetId);
    setSheetConfig(config);
    showToast('success', `Spreadsheet "${config.spreadsheetTitle}" berhasil ditautkan.`);
  };

  const handleDownloadExcel = (filtered: LeadRecord[], filterLabel: string) => {
    if (filtered.length === 0) return;
    exportLeadsToExcel(filtered, { filterLabel });
    showToast('success', `File Excel (${filtered.length} lead) diunduh.`);
  };

  const handleDownloadPdf = (filtered: LeadRecord[], filterLabel: string) => {
    if (filtered.length === 0) return;
    exportLeadsToPdf(filtered, { filterLabel });
    showToast('success', `File PDF (${filtered.length} lead) diunduh.`);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Compact Sticky Top Bar (48px on mobile, 64px on desktop) */}
      <header className="sticky top-0 z-30 h-12 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="font-display text-base lg:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Harmonia Jatinangor
          </span>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setDesktopRightTab('list')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                desktopRightTab === 'list'
                  ? 'border-[#0F5132] text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Daftar Prospek ({leads.length})
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('sheet')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                desktopRightTab === 'sheet'
                  ? 'border-[#0F5132] text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Sheet & File
            </button>
          </nav>

          {/* Zone 3: Single Primary Shortcut */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileTab('sheet');
                setDesktopRightTab('sheet');
              }}
              className={`min-h-[36px] lg:min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                isReadyToAutoExport
                  ? 'bg-emerald-50 text-[#0F5132] hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              {isReadyToAutoExport ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Sheet Aktif</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>Sheet & File</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 lg:py-8">
        <div className="mb-4 lg:mb-6">
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
            Laporan Lead Sales Harmonia Student House Jatinangor
          </h1>
        </div>

        {/* Mobile Single-Tab View (< lg) */}
        <div className="lg:hidden">
          {mobileTab === 'input' && (
            <LeadForm
              editingLead={editingLead}
              recentSalesNames={recentSalesNames}
              onCancelEdit={() => setEditingLead(null)}
              onSaveLocal={handleSaveLocal}
              onSubmitToSheet={handleSubmitFormToSheet}
              isSubmittingSheet={isSyncing}
            />
          )}

          {mobileTab === 'list' && (
            <LeadList
              leads={leads}
              onEditLead={(lead) => {
                setEditingLead(lead);
                setMobileTab('input');
              }}
              onDeleteLead={handleDeleteLead}
              onSyncSingleLead={(lead) => openConfirmSyncLeads([lead])}
              onSyncAllPending={openConfirmSyncLeads}
              onDownloadExcel={handleDownloadExcel}
              onDownloadPdf={handleDownloadPdf}
              isSyncing={isSyncing}
            />
          )}

          {mobileTab === 'sheet' && (
            <SheetAndExportPanel
              user={user}
              hasAccessToken={hasAccessToken}
              isLoggingIn={isLoggingIn}
              onGoogleLogin={() => void handleGoogleLogin()}
              onGoogleLogout={() => void handleGoogleLogout()}
              sheetConfig={sheetConfig}
              webhookUrl={webhookUrl}
              onSaveWebhookUrl={handleSaveWebhookUrl}
              onClearWebhookUrl={handleClearWebhookUrl}
              onCreateAutoSheet={handleCreateAutoSheet}
              onLinkSpreadsheetById={handleLinkSpreadsheetById}
              leads={leads}
              onSyncAllPending={openConfirmSyncLeads}
              onDownloadExcel={handleDownloadExcel}
              onDownloadPdf={handleDownloadPdf}
              isSyncing={isSyncing}
            />
          )}
        </div>

        {/* Desktop Two-Column Layout (lg:) */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-8 items-start">
          <div className="lg:col-span-5">
            <LeadForm
              editingLead={editingLead}
              recentSalesNames={recentSalesNames}
              onCancelEdit={() => setEditingLead(null)}
              onSaveLocal={handleSaveLocal}
              onSubmitToSheet={handleSubmitFormToSheet}
              isSubmittingSheet={isSyncing}
            />
          </div>

          <div className="lg:col-span-7">
            {desktopRightTab === 'list' ? (
              <LeadList
                leads={leads}
                onEditLead={(lead) => setEditingLead(lead)}
                onDeleteLead={handleDeleteLead}
                onSyncSingleLead={(lead) => openConfirmSyncLeads([lead])}
                onSyncAllPending={openConfirmSyncLeads}
                onDownloadExcel={handleDownloadExcel}
                onDownloadPdf={handleDownloadPdf}
                isSyncing={isSyncing}
              />
            ) : (
              <SheetAndExportPanel
                user={user}
                hasAccessToken={hasAccessToken}
                isLoggingIn={isLoggingIn}
                onGoogleLogin={() => void handleGoogleLogin()}
                onGoogleLogout={() => void handleGoogleLogout()}
                sheetConfig={sheetConfig}
                webhookUrl={webhookUrl}
                onSaveWebhookUrl={handleSaveWebhookUrl}
                onClearWebhookUrl={handleClearWebhookUrl}
                onCreateAutoSheet={handleCreateAutoSheet}
                onLinkSpreadsheetById={handleLinkSpreadsheetById}
                leads={leads}
                onSyncAllPending={openConfirmSyncLeads}
                onDownloadExcel={handleDownloadExcel}
                onDownloadPdf={handleDownloadPdf}
                isSyncing={isSyncing}
              />
            )}
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (56px height) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-14 items-center">
          <button
            type="button"
            onClick={() => setMobileTab('input')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'input' ? 'text-[#0F5132]' : 'text-slate-500'
            }`}
          >
            <ClipboardPlus className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Input Lead
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('list')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'list' ? 'text-[#0F5132]' : 'text-slate-500'
            }`}
          >
            <ListChecks className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap font-mono tabular-nums">
              Daftar ({leads.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('sheet')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'sheet' ? 'text-[#0F5132]' : 'text-slate-500'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Sheet & File
            </span>
          </button>
        </div>
      </nav>

      {/* Connection Choice Sheet (when neither Webhook nor Google Sign-In is configured yet) */}
      {showAuthPromptModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-auth-modal-title"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="sm:hidden flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="google-auth-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Pilih Jalur Kirim ke Google Sheet
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthPromptModal(false);
                    setPendingLeadsAfterLogin(null);
                  }}
                  aria-label="Tutup"
                  className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Data prospek Anda sudah tersimpan di perangkat. Agar langsung terkirim ke Google
                Sheet <span className="font-mono text-slate-800">{TARGET_OWNER_EMAIL}</span>,
                aktifkan jalur tanpa login (1x setup Apps Script) atau masuk dengan Google:
              </p>

              <div className="mt-4 space-y-3 pb-safe">
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthPromptModal(false);
                    setPendingLeadsAfterLogin(null);
                    setMobileTab('sheet');
                    setDesktopRightTab('sheet');
                  }}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Pasang Link Tanpa Login (Apps Script)</span>
                </button>

                <div className="text-center text-xs text-slate-400">atau</div>

                <GoogleSignInButton
                  onClick={() => void handleGoogleLogin()}
                  loading={isLoggingIn}
                  fullWidth
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Dialog before Google Sheets / Drive Mutation or Deletion */}
      <ConfirmSheetModal
        state={confirmDialog}
        onClose={() => {
          if (!confirmDialog?.isProcessing) {
            setConfirmDialog(null);
          }
        }}
      />

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div className="fixed bottom-18 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-40">
          <div
            className={`px-4 py-3 rounded-xl border shadow-lg flex items-center justify-between gap-3 text-xs sm:text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-rose-700 text-white border-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
              )}
              <span className="leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
