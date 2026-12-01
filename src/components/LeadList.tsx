import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  MessageCircle,
  Pencil,
  Search,
  ShieldAlert,
  Snowflake,
  Sun,
  Trash2,
} from 'lucide-react';
import { LeadRecord, LeadStatus } from '../types/lead';
import {
  formatSlashDate,
  formatSurveySummary,
  normalizePhoneForWhatsApp,
} from '../utils/formatters';

interface LeadListProps {
  leads: LeadRecord[];
  onEditLead: (lead: LeadRecord) => void;
  onDeleteLead: (lead: LeadRecord) => void;
  onSyncSingleLead: (lead: LeadRecord) => void;
  onSyncAllPending: (pendingLeads: LeadRecord[]) => void;
  onDownloadExcel: (filtered: LeadRecord[], filterLabel: string) => void;
  onDownloadPdf: (filtered: LeadRecord[], filterLabel: string) => void;
  isSyncing: boolean;
}

type FilterOption = 'Semua' | LeadStatus | 'Belum Terkirim';

const FILTER_OPTIONS: FilterOption[] = [
  'Semua',
  'Hot',
  'Warm',
  'Cold',
  'Spam',
  'Belum Terkirim',
];

function renderStatusInline(status: LeadStatus) {
  switch (status) {
    case 'Hot':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F5132]">
          <Flame className="w-3.5 h-3.5 shrink-0" />
          <span>Hot</span>
        </span>
      );
    case 'Warm':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
          <Sun className="w-3.5 h-3.5 shrink-0" />
          <span>Warm</span>
        </span>
      );
    case 'Spam':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Spam</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
          <Snowflake className="w-3.5 h-3.5 shrink-0" />
          <span>Cold</span>
        </span>
      );
  }
}

export const LeadList: React.FC<LeadListProps> = ({
  leads,
  onEditLead,
  onDeleteLead,
  onSyncSingleLead,
  onSyncAllPending,
  onDownloadExcel,
  onDownloadPdf,
  isSyncing,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterOption>('Semua');

  const stats = useMemo(() => {
    return {
      total: leads.length,
      hot: leads.filter((l) => l.status === 'Hot').length,
      warm: leads.filter((l) => l.status === 'Warm').length,
      survey: leads.filter((l) => Boolean(l.surveyDate)).length,
      pending: leads.filter((l) => l.syncStatus !== 'synced').length,
    };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (activeFilter === 'Belum Terkirim' && lead.syncStatus === 'synced') {
        return false;
      }
      if (
        activeFilter !== 'Semua' &&
        activeFilter !== 'Belum Terkirim' &&
        lead.status !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        lead.prospectName.toLowerCase().includes(q) ||
        lead.phoneNumber.toLowerCase().includes(q) ||
        lead.salesName.toLowerCase().includes(q) ||
        lead.notes.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, activeFilter]);

  const pendingLeads = useMemo(
    () => leads.filter((l) => l.syncStatus !== 'synced'),
    [leads]
  );

  return (
    <div className="space-y-4">
      {/* 4-column Summary Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 grid grid-cols-4 divide-x divide-slate-200">
        <div className="p-3 sm:p-4">
          <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Total Lead</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.total}
          </div>
        </div>
        <div className="p-3 sm:p-4">
          <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Hot</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F5132]">
            {stats.hot}
          </div>
        </div>
        <div className="p-3 sm:p-4">
          <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Warm</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-700">
            {stats.warm}
          </div>
        </div>
        <div className="p-3 sm:p-4">
          <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Survey</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.survey}
          </div>
        </div>
      </div>

      {/* Main List Container */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Search & Export Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Daftar Lead Prospek</h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {filteredLeads.length} data ditampilkan · {stats.pending} belum terkirim ke Sheet
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onDownloadExcel(filteredLeads, activeFilter)}
                disabled={filteredLeads.length === 0}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#0F5132]" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={() => onDownloadPdf(filteredLeads, activeFilter)}
                disabled={filteredLeads.length === 0}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-rose-700" />
                <span>PDF</span>
              </button>

              {pendingLeads.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSyncAllPending(pendingLeads)}
                  disabled={isSyncing}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold flex items-center gap-1.5 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>Kirim ({pendingLeads.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama prospek, nomor telepon, sales, atau catatan..."
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors"
            />
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setActiveFilter(opt)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filteredLeads.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Download className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              {leads.length === 0
                ? 'Belum ada data prospek tersimpan'
                : 'Tidak ada prospek sesuai filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              {leads.length === 0
                ? 'Isi formulir laporan lead sales untuk menyimpan data secara lokal atau mengirim ke Google Sheet.'
                : 'Coba ubah kata kunci pencarian atau pilih filter status lainnya.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredLeads.map((lead) => {
              const waNumber = normalizePhoneForWhatsApp(lead.phoneNumber);
              const surveyLabel = formatSurveySummary(
                lead.surveyDate,
                lead.surveyDay,
                lead.surveyTime
              );

              return (
                <div key={lead.id} className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                          {lead.prospectName}
                        </h3>
                        {renderStatusInline(lead.status)}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                        <span className="font-mono tabular-nums text-slate-800 font-medium">
                          {lead.phoneNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{lead.source}</span>
                        <span aria-hidden="true">·</span>
                        <span>Sales: {lead.salesName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatSlashDate(lead.reportDate)}
                        </span>
                      </div>
                    </div>

                    {/* Sync Status Unboxed Text */}
                    <div className="shrink-0 text-right">
                      {lead.syncStatus === 'synced' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Terkirim</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500">
                          Lokal
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Survey & Notes Details */}
                  {(lead.surveyDate || lead.surveyTime || lead.notes) && (
                    <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                      {(lead.surveyDate || lead.surveyTime || lead.surveyDay) && (
                        <div className="font-mono tabular-nums text-slate-700">
                          Survey: {surveyLabel}
                        </div>
                      )}
                      {lead.notes && (
                        <p className="text-slate-600 leading-relaxed">{lead.notes}</p>
                      )}
                    </div>
                  )}

                  {/* Row Actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {waNumber && (
                        <a
                          href={`https://wa.me/${waNumber}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-[#0F5132] hover:bg-emerald-50 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp</span>
                        </a>
                      )}

                      {lead.syncStatus !== 'synced' && (
                        <button
                          type="button"
                          onClick={() => onSyncSingleLead(lead)}
                          disabled={isSyncing}
                          className="min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <CloudUpload className="w-4 h-4" />
                          <span>Kirim Sheet</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditLead(lead)}
                        aria-label={`Edit ${lead.prospectName}`}
                        className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLead(lead)}
                        aria-label={`Hapus ${lead.prospectName}`}
                        className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium text-rose-600 hover:text-rose-800 hover:bg-rose-50 inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Hapus</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
