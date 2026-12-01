import { DEFAULT_SHEET_TAB, LeadRecord, TARGET_OWNER_EMAIL } from '../types/lead';
import { formatSlashDate, formatTimestampId } from '../utils/formatters';

export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var rows = payload.rows || [];
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('${DEFAULT_SHEET_TAB}') || ss.getSheets()[0];

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'ID Lead', 'Waktu Input', 'Nama Sales', 'Tanggal Laporan',
        'Nama Prospek', 'Nomor Telepon', 'Sumber', 'Status Prospek',
        'Tanggal Survey', 'Hari Survey', 'Jam Survey', 'Keterangan Tambahan'
      ]);
      sheet.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#0F5132').setFontColor('#FFFFFF');
    }

    rows.forEach(function(r) {
      sheet.appendRow([
        r.id, r.waktuInput, r.namaSales, r.tanggalLaporan,
        r.namaProspek, r.nomorTelepon, r.sumber, r.statusProspek,
        r.tanggalSurvey, r.hariSurvey, r.jamSurvey, r.keterangan
      ]);
    });

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, added: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec/.test(trimmed);
}

export async function sendLeadsViaWebhook(
  webhookUrl: string,
  leads: LeadRecord[]
): Promise<{ appendedCount: number }> {
  if (!isValidAppsScriptUrl(webhookUrl)) {
    throw new Error(
      'URL Google Apps Script tidak valid. Pastikan berakhiran /exec dari Google Apps Script.'
    );
  }
  if (leads.length === 0) {
    throw new Error('Tidak ada data prospek untuk dikirim.');
  }

  const rows = leads.map((lead) => ({
    id: lead.id.slice(0, 8).toUpperCase(),
    waktuInput: formatTimestampId(lead.createdAt),
    namaSales: lead.salesName,
    tanggalLaporan: formatSlashDate(lead.reportDate),
    namaProspek: lead.prospectName,
    nomorTelepon: lead.phoneNumber,
    sumber: lead.source,
    statusProspek: lead.status,
    tanggalSurvey: lead.surveyDate ? formatSlashDate(lead.surveyDate) : '-',
    hariSurvey: lead.surveyDay || '-',
    jamSurvey: lead.surveyTime ? `${lead.surveyTime} WIB` : '-',
    keterangan: lead.notes || '-',
  }));

  // Use text/plain to avoid CORS preflight failures on Google Apps Script Web Apps
  const res = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      targetOwner: TARGET_OWNER_EMAIL,
      property: 'Harmonia Student House Jatinangor',
      rows,
    }),
  });

  if (!res.ok) {
    throw new Error(`Pengiriman ke Google Sheet gagal (HTTP ${res.status}).`);
  }

  try {
    const data = (await res.json()) as { ok?: boolean; error?: string; added?: number };
    if (data && data.ok === false) {
      throw new Error(data.error || 'Apps Script mengembalikan error.');
    }
    return { appendedCount: data?.added ?? rows.length };
  } catch (err) {
    if (err instanceof Error && err.message.includes('Apps Script')) {
      throw err;
    }
    // Some Apps Script deployments redirect and return opaque/empty JSON on success
    return { appendedCount: rows.length };
  }
}
