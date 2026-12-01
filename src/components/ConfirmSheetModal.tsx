import React from 'react';
import { AlertTriangle, FileSpreadsheet, Loader2, X } from 'lucide-react';

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  isProcessing?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmSheetModalProps {
  state: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmSheetModal: React.FC<ConfirmSheetModalProps> = ({ state, onClose }) => {
  if (!state || !state.isOpen) return null;

  const isDanger = state.tone === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-[fadeIn_150ms_ease-out]">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 pt-4 pb-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isDanger
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {isDanger ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <FileSpreadsheet className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3
                  id="confirm-modal-title"
                  className="text-base font-bold text-slate-900 leading-snug"
                >
                  {state.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={state.isProcessing}
              aria-label="Tutup dialog"
              className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-3 text-sm text-slate-600 leading-relaxed">{state.description}</p>

          {state.details.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-b border-slate-200 py-3 text-xs text-slate-700 font-mono tabular-nums">
              {state.details.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              disabled={state.isProcessing}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void state.onConfirm()}
              disabled={state.isProcessing}
              className={`min-h-[48px] px-4 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60 ${
                isDanger
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-[#0F5132] hover:bg-[#0B3D26]'
              }`}
            >
              {state.isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{state.isProcessing ? 'Memproses...' : state.confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
