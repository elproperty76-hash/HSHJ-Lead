import {
  DEFAULT_SHEET_TAB,
  DEFAULT_SPREADSHEET_TITLE,
  LeadRecord,
  SheetConfig,
  TARGET_OWNER_EMAIL,
} from '../types/lead';
import { formatSlashDate, formatTimestampId } from '../utils/formatters';

const SHEET_HEADERS = [
  'ID Lead',
  'Waktu Input',
  'Nama Sales',
  'Tanggal Laporan',
  'Nama Prospek',
  'Nomor Telepon',
  'Sumber',
  'Status Prospek',
  'Tanggal Survey',
  'Hari Survey',
  'Jam Survey',
  'Keterangan Tambahan',
];

interface GoogleApiErrorPayload {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

async function parseGoogleError(res: Response): Promise<Error> {
  try {
    const data = (await res.json()) as GoogleApiErrorPayload;
    const msg = data?.error?.message || `HTTP ${res.status}`;
    if (res.status === 401) {
      return new Error('Sesi akses Google berakhir. Silakan masuk ulang dengan akun Google Anda.');
    }
    if (res.status === 403) {
      return new Error(`Akses ditolak Google Sheets/Drive: ${msg}`);
    }
    if (res.status === 404) {
      return new Error('Spreadsheet tidak ditemukan atau Anda belum memiliki izin akses.');
    }
    return new Error(msg);
  } catch {
    return new Error(`Permintaan Google API gagal (HTTP ${res.status}).`);
  }
}

function escapeSheetRangeName(tabName: string): string {
  const safe = tabName.replace(/'/g, "''");
  return `'${safe}'`;
}

export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetConfig> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    throw await parseGoogleError(res);
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const firstTab = data.sheets?.[0]?.properties?.title || DEFAULT_SHEET_TAB;

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data.properties?.title || DEFAULT_SPREADSHEET_TITLE,
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheetTabName: firstTab,
    targetOwnerEmail: TARGET_OWNER_EMAIL,
    sharedWithOwner: true,
  };
}

export async function findAppSpreadsheetInDrive(
  accessToken: string
): Promise<SheetConfig | null> {
  const query = encodeURIComponent(
    `mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and name='${DEFAULT_SPREADSHEET_TITLE.replace(/'/g, "\\'")}'`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)&orderBy=modifiedTime desc&pageSize=1`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    throw await parseGoogleError(res);
  }
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };
  const found = data.files?.[0];
  if (!found) return null;
  return inspectSpreadsheet(accessToken, found.id);
}

export async function shareSpreadsheetWithOwner(
  accessToken: string,
  spreadsheetId: string,
  ownerEmail = TARGET_OWNER_EMAIL
): Promise<boolean> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}/permissions?sendNotificationEmail=true`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'writer',
        type: 'user',
        emailAddress: ownerEmail,
      }),
    }
  );
  if (!res.ok) {
    // Non-fatal if already owner or sharing restricted by workspace policy
    return false;
  }
  return true;
}

export async function createHarmoniaSpreadsheet(
  accessToken: string,
  currentUserEmail?: string | null
): Promise<SheetConfig> {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: DEFAULT_SPREADSHEET_TITLE,
        locale: 'id_ID',
      },
      sheets: [
        {
          properties: {
            title: DEFAULT_SHEET_TAB,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const created = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const tabName = created.sheets?.[0]?.properties?.title || DEFAULT_SHEET_TAB;
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  // Write headers to row 1
  const headerRange = encodeURIComponent(`${escapeSheetRangeName(tabName)}!A1:L1`);
  const headerRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${headerRange}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [SHEET_HEADERS],
      }),
    }
  );
  if (!headerRes.ok) {
    throw await parseGoogleError(headerRes);
  }

  // Format header row nicely (bold, emerald header tint)
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: SHEET_HEADERS.length,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.059, green: 0.318, blue: 0.196 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    bold: true,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  ).catch(() => undefined);

  let sharedWithOwner = true;
  if (
    currentUserEmail &&
    currentUserEmail.toLowerCase() !== TARGET_OWNER_EMAIL.toLowerCase()
  ) {
    sharedWithOwner = await shareSpreadsheetWithOwner(
      accessToken,
      created.spreadsheetId,
      TARGET_OWNER_EMAIL
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetTitle: created.properties?.title || DEFAULT_SPREADSHEET_TITLE,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheetTabName: tabName,
    targetOwnerEmail: TARGET_OWNER_EMAIL,
    sharedWithOwner,
  };
}

async function ensureSheetHeaders(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetRangeName(tabName)}!A1:L1`);
  const checkRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!checkRes.ok) {
    throw await parseGoogleError(checkRes);
  }
  const existing = (await checkRes.json()) as { values?: string[][] };
  if (!existing.values || existing.values.length === 0 || existing.values[0].length === 0) {
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [SHEET_HEADERS],
        }),
      }
    );
    if (!putRes.ok) {
      throw await parseGoogleError(putRes);
    }
  }
}

export async function ensureTargetSpreadsheet(
  accessToken: string,
  existingConfig: SheetConfig | null,
  currentUserEmail?: string | null
): Promise<SheetConfig> {
  if (existingConfig?.spreadsheetId) {
    try {
      return await inspectSpreadsheet(accessToken, existingConfig.spreadsheetId);
    } catch {
      // Fallback to searching Drive or creating a new sheet
    }
  }

  const found = await findAppSpreadsheetInDrive(accessToken);
  if (found) {
    return found;
  }

  return createHarmoniaSpreadsheet(accessToken, currentUserEmail);
}

function leadToSheetRow(lead: LeadRecord): string[] {
  return [
    lead.id.slice(0, 8).toUpperCase(),
    formatTimestampId(lead.createdAt),
    lead.salesName,
    formatSlashDate(lead.reportDate),
    lead.prospectName,
    lead.phoneNumber,
    lead.source,
    lead.status,
    lead.surveyDate ? formatSlashDate(lead.surveyDate) : '-',
    lead.surveyDay || '-',
    lead.surveyTime ? `${lead.surveyTime} WIB` : '-',
    lead.notes || '-',
  ];
}

export async function appendLeadsToGoogleSheet(
  accessToken: string,
  leads: LeadRecord[],
  sheetConfig: SheetConfig | null,
  currentUserEmail?: string | null
): Promise<{ config: SheetConfig; appendedCount: number }> {
  if (leads.length === 0) {
    throw new Error('Tidak ada data prospek untuk dikirim.');
  }

  const config = await ensureTargetSpreadsheet(accessToken, sheetConfig, currentUserEmail);
  await ensureSheetHeaders(accessToken, config.spreadsheetId, config.sheetTabName);

  const range = encodeURIComponent(`${escapeSheetRangeName(config.sheetTabName)}!A:L`);
  const rows = leads.map(leadToSheetRow);

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: rows,
      }),
    }
  );

  if (!appendRes.ok) {
    throw await parseGoogleError(appendRes);
  }

  return {
    config,
    appendedCount: rows.length,
  };
}
