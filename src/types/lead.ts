export type LeadSource = 'Form' | 'CTWA' | 'Mandiri';

export type LeadStatus = 'Cold' | 'Warm' | 'Hot' | 'Spam';

export type SyncStatus = 'local' | 'synced' | 'error';

export interface LeadRecord {
  id: string;
  salesName: string;
  reportDate: string; // YYYY-MM-DD
  prospectName: string;
  phoneNumber: string;
  source: LeadSource;
  status: LeadStatus;
  surveyDate: string; // YYYY-MM-DD or ''
  surveyDay: string; // e.g., 'Senin' or ''
  surveyTime: string; // HH:mm or ''
  notes: string;
  syncStatus: SyncStatus;
  syncedAt?: string;
  spreadsheetId?: string;
  syncError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadFormInput {
  salesName: string;
  reportDate: string;
  prospectName: string;
  phoneNumber: string;
  source: LeadSource;
  status: LeadStatus;
  surveyDate: string;
  surveyDay: string;
  surveyTime: string;
  notes: string;
}

export interface SheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTabName: string;
  targetOwnerEmail: string;
  sharedWithOwner: boolean;
}

export const TARGET_OWNER_EMAIL = 'el.property76@gmail.com';
export const DEFAULT_SPREADSHEET_TITLE = 'Laporan Lead Sales - Harmonia Student House Jatinangor';
export const DEFAULT_SHEET_TAB = 'Data Lead Sales';
