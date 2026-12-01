import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Flame,
  Loader2,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Snowflake,
  Sun,
} from 'lucide-react';
import { LeadFormInput, LeadRecord, LeadSource, LeadStatus } from '../types/lead';
import {
  formatIndonesianDate,
  formatSlashDate,
  getIndonesianDayName,
  getOffsetIsoDate,
  getTodayIsoDate,
} from '../utils/formatters';

interface LeadFormProps {
  editingLead: LeadRecord | null;
  recentSalesNames: string[];
  onCancelEdit: () => void;
  onSaveLocal: (input: LeadFormInput, existingId?: string) => void;
  onSubmitToSheet: (input: LeadFormInput, existingId?: string) => void;
  isSubmittingSheet: boolean;
}

const SOURCES: LeadSource[] = ['Form', 'CTWA', 'Mandiri'];

const STATUS_OPTIONS: Array<{
  value: LeadStatus;
  label: string;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
}> = [
  {
    value: 'Cold',
    label: 'Cold',
    icon: Snowflake,
    activeClass: 'bg-slate-800 text-white border-slate-800',
  },
  {
    value: 'Warm',
    label: 'Warm',
    icon: Sun,
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  {
    value: 'Hot',
    label: 'Hot',
    icon: Flame,
    activeClass: 'bg-[#0F5132] text-white border-[#0F5132]',
  },
  {
    value: 'Spam',
    label: 'Spam',
    icon: ShieldAlert,
    activeClass: 'bg-rose-700 text-white border-rose-700',
  },
];

const QUICK_SURVEY_TIMES = ['09:00', '11:00', '14:00', '16:00'];

function createEmptyForm(defaultSalesName = ''): LeadFormInput {
  return {
    salesName: defaultSalesName,
    reportDate: getTodayIsoDate(),
    prospectName: '',
    phoneNumber: '',
    source: 'Form',
    status: 'Warm',
    surveyDate: '',
    surveyDay: '',
    surveyTime: '',
    notes: '',
  };
}

export const LeadForm: React.FC<LeadFormProps> = ({
  editingLead,
  recentSalesNames,
  onCancelEdit,
  onSaveLocal,
  onSubmitToSheet,
  isSubmittingSheet,
}) => {
  const [form, setForm] = useState<LeadFormInput>(() =>
    createEmptyForm(recentSalesNames[0] || '')
  );
  const [errors, setErrors] = useState<Partial<Record<keyof LeadFormInput, string>>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (editingLead) {
      setForm({
        salesName: editingLead.salesName,
        reportDate: editingLead.reportDate,
        prospectName: editingLead.prospectName,
        phoneNumber: editingLead.phoneNumber,
        source: editingLead.source,
        status: editingLead.status,
        surveyDate: editingLead.surveyDate,
        surveyDay: editingLead.surveyDay,
        surveyTime: editingLead.surveyTime,
        notes: editingLead.notes,
      });
      setErrors({});
    }
  }, [editingLead]);

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof LeadFormInput, string>> = {};
    if (!form.salesName.trim()) {
      nextErrors.salesName = 'Nama sales wajib diisi.';
    }
    if (!form.reportDate) {
      nextErrors.reportDate = 'Tanggal laporan wajib dipilih.';
    }
    if (!form.prospectName.trim()) {
      nextErrors.prospectName = 'Nama prospek wajib diisi.';
    }
    const digitsOnly = form.phoneNumber.replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length < 8) {
      nextErrors.phoneNumber = 'Nomor telepon minimal 8 digit angka.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSurveyDateChange = (isoDate: string) => {
    const autoDay = getIndonesianDayName(isoDate);
    setForm((prev) => ({
      ...prev,
      surveyDate: isoDate,
      surveyDay: autoDay,
    }));
  };

  const resetFormKeepSales = () => {
    setForm(createEmptyForm(form.salesName.trim() || recentSalesNames[0] || ''));
    setErrors({});
  };

  const handleLocalSaveClick = () => {
    if (!validate()) return;
    onSaveLocal(
      {
        ...form,
        salesName: form.salesName.trim(),
        prospectName: form.prospectName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        notes: form.notes.trim(),
      },
      editingLead?.id
    );
    if (!editingLead) {
      resetFormKeepSales();
    }
    setSavedNotice('Tersimpan di perangkat');
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleSubmitSheetClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmitToSheet(
      {
        ...form,
        salesName: form.salesName.trim(),
        prospectName: form.prospectName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        notes: form.notes.trim(),
      },
      editingLead?.id
    );
  };

  return (
    <form
      onSubmit={handleSubmitSheetClick}
      className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200"
      noValidate
    >
      {/* Form Header */}
      <div className="px-4 py-4 sm:px-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {editingLead ? 'Edit Data Prospek' : 'Input Laporan Lead Sales'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {editingLead ? (
            <button
              type="button"
              onClick={() => {
                onCancelEdit();
                resetFormKeepSales();
              }}
              className="min-h-[44px] px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
            >
              Batal Edit
            </button>
          ) : (
            <button
              type="button"
              onClick={resetFormKeepSales}
              title="Reset isian prospek"
              className="min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Section 1: Sales & Tanggal Laporan */}
      <div className="p-4 sm:p-6 space-y-4">
        <div>
          <label
            htmlFor="sales-name"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            Nama Sales <span className="text-rose-600">*</span>
          </label>
          <input
            id="sales-name"
            type="text"
            value={form.salesName}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, salesName: e.target.value }));
              if (errors.salesName) setErrors((prev) => ({ ...prev, salesName: undefined }));
            }}
            placeholder="Masukkan nama sales"
            autoComplete="name"
            className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors ${
              errors.salesName ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.salesName && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{errors.salesName}</p>
          )}
          {recentSalesNames.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Cepat:</span>
              {recentSalesNames.slice(0, 4).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, salesName: name }));
                    setErrors((prev) => ({ ...prev, salesName: undefined }));
                  }}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    form.salesName.trim().toLowerCase() === name.toLowerCase()
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="report-date"
              className="block text-sm font-semibold text-slate-800"
            >
              Tanggal / Bulan / Tahun <span className="text-rose-600">*</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, reportDate: getTodayIsoDate() }))
                }
                className="min-h-[32px] px-2.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, reportDate: getOffsetIsoDate(-1) }))
                }
                className="min-h-[32px] px-2.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Kemarin
              </button>
            </div>
          </div>

          <div className="relative">
            <input
              id="report-date"
              type="date"
              value={form.reportDate}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, reportDate: e.target.value }));
                if (errors.reportDate) setErrors((prev) => ({ ...prev, reportDate: undefined }));
              }}
              className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors ${
                errors.reportDate ? 'border-rose-500' : 'border-slate-300'
              }`}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Format laporan: {formatSlashDate(form.reportDate)} ·{' '}
            <span className="font-sans">
              {getIndonesianDayName(form.reportDate)}, {formatIndonesianDate(form.reportDate)}
            </span>
          </p>
          {errors.reportDate && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{errors.reportDate}</p>
          )}
        </div>
      </div>

      {/* Section 2: Data Prospek */}
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Data Prospek</h3>
          <span className="text-xs text-slate-500">Wajib diisi</span>
        </div>

        <div>
          <label
            htmlFor="prospect-name"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            a. Nama Prospek <span className="text-rose-600">*</span>
          </label>
          <input
            id="prospect-name"
            type="text"
            value={form.prospectName}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, prospectName: e.target.value }));
              if (errors.prospectName)
                setErrors((prev) => ({ ...prev, prospectName: undefined }));
            }}
            placeholder="Contoh: Nadia Putri Maharani"
            className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors ${
              errors.prospectName ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.prospectName && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{errors.prospectName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="prospect-phone"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            b. Nomor Telepon / WhatsApp <span className="text-rose-600">*</span>
          </label>
          <input
            id="prospect-phone"
            type="tel"
            inputMode="tel"
            value={form.phoneNumber}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, phoneNumber: e.target.value }));
              if (errors.phoneNumber)
                setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
            }}
            placeholder="Contoh: 081234567890"
            className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm font-mono tabular-nums text-slate-900 bg-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors ${
              errors.phoneNumber ? 'border-rose-500' : 'border-slate-300'
            }`}
          />
          {errors.phoneNumber && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{errors.phoneNumber}</p>
          )}
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">
            c. Sumber Lead
          </span>
          <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl">
            {SOURCES.map((src) => {
              const active = form.source === src;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, source: src }))}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {src}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 3: Status Prospek */}
      <div className="p-4 sm:p-6 space-y-2.5">
        <span className="block text-sm font-bold text-slate-900">Status Prospek</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STATUS_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = form.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, status: option.value }))}
                className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap ${
                  active
                    ? option.activeClass
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 4: Jadwal Survey */}
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Jadwal Survey</h3>
            <p className="text-xs text-slate-500">Opsional jika sudah ada janji survei lokasi</p>
          </div>
          {(form.surveyDate || form.surveyDay || form.surveyTime) && (
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  surveyDate: '',
                  surveyDay: '',
                  surveyTime: '',
                }))
              }
              className="min-h-[36px] px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg transition-colors"
            >
              Kosongkan
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="survey-date"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Tanggal Survey</span>
            </label>
            <input
              id="survey-date"
              type="date"
              value={form.surveyDate}
              onChange={(e) => handleSurveyDateChange(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132]"
            />
          </div>

          <div>
            <label
              htmlFor="survey-day"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Hari
            </label>
            <select
              id="survey-day"
              value={form.surveyDay}
              onChange={(e) => setForm((prev) => ({ ...prev, surveyDay: e.target.value }))}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132]"
            >
              <option value="">Pilih hari</option>
              <option value="Senin">Senin</option>
              <option value="Selasa">Selasa</option>
              <option value="Rabu">Rabu</option>
              <option value="Kamis">Kamis</option>
              <option value="Jumat">Jumat</option>
              <option value="Sabtu">Sabtu</option>
              <option value="Minggu">Minggu</option>
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="survey-time"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Jam Survey (WIB)</span>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="survey-time"
              type="time"
              value={form.surveyTime}
              onChange={(e) => setForm((prev) => ({ ...prev, surveyTime: e.target.value }))}
              className="w-full sm:w-40 min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132]"
            />
            <div className="grid grid-cols-4 gap-1.5 flex-1">
              {QUICK_SURVEY_TIMES.map((time) => (
                <button
                  key={time}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, surveyTime: time }))}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-mono tabular-nums font-medium transition-colors ${
                    form.surveyTime === time
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {time}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 5: Keterangan Tambahan */}
      <div className="p-4 sm:p-6">
        <label
          htmlFor="lead-notes"
          className="block text-sm font-bold text-slate-900 mb-1.5"
        >
          Keterangan Tambahan
        </label>
        <textarea
          id="lead-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="Catatan minat kamar, kampus tujuan (Unpad/ITB/IPDN/Ikopin), budget, atau hasil follow-up..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-colors resize-y"
        />
      </div>

      {/* Section 6: Pilihan Simpan & Submit */}
      <div className="p-4 sm:p-6 bg-slate-50/70 rounded-b-2xl space-y-3">
        {savedNotice && (
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F5132]">
            <Check className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleLocalSaveClick}
            disabled={isSubmittingSheet}
            className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{editingLead ? 'Simpan Perubahan' : 'Simpan Lokal'}</span>
          </button>

          <button
            type="submit"
            disabled={isSubmittingSheet}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {isSubmittingSheet ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Send className="w-4 h-4 shrink-0" />
            )}
            <span>Submit ke Google Sheet</span>
          </button>
        </div>

        <p className="text-xs text-slate-500 text-center sm:text-left">
          Otomatis dikirim ke Google Sheet untuk{' '}
          <span className="font-mono text-slate-700">el.property76@gmail.com</span>
        </p>
      </div>
    </form>
  );
};
