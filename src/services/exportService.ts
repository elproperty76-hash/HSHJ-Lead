import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { LeadRecord, TARGET_OWNER_EMAIL } from '../types/lead';
import {
  formatIndonesianDate,
  formatSlashDate,
  formatSurveySummary,
  formatTimestampId,
  getTodayIsoDate,
} from '../utils/formatters';

export interface ExportMeta {
  filterLabel?: string;
}

export function exportLeadsToExcel(leads: LeadRecord[], meta?: ExportMeta): void {
  const today = getTodayIsoDate();
  const rows = leads.map((lead, idx) => ({
    No: idx + 1,
    'Tanggal Laporan': formatSlashDate(lead.reportDate),
    'Nama Sales': lead.salesName,
    'Nama Prospek': lead.prospectName,
    'Nomor Telepon': lead.phoneNumber,
    Sumber: lead.source,
    'Status Prospek': lead.status,
    'Tanggal Survey': lead.surveyDate ? formatSlashDate(lead.surveyDate) : '-',
    'Hari Survey': lead.surveyDay || '-',
    'Jam Survey': lead.surveyTime ? `${lead.surveyTime} WIB` : '-',
    'Keterangan Tambahan': lead.notes || '-',
    'Status Sheet': lead.syncStatus === 'synced' ? 'Terkirim ke Google Sheet' : 'Tersimpan Lokal',
    'Waktu Input': formatTimestampId(lead.createdAt),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 20 },
    { wch: 24 },
    { wch: 18 },
    { wch: 11 },
    { wch: 14 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 32 },
    { wch: 22 },
    { wch: 18 },
  ];

  const summaryRows = [
    { Keterangan: 'Properti', Nilai: 'Harmonia Student House Jatinangor' },
    { Keterangan: 'Email Tujuan Laporan', Nilai: TARGET_OWNER_EMAIL },
    { Keterangan: 'Tanggal Ekspor', Nilai: formatIndonesianDate(today) },
    { Keterangan: 'Cakupan Data', Nilai: meta?.filterLabel || 'Semua Lead' },
    { Keterangan: 'Total Prospek', Nilai: leads.length },
    { Keterangan: 'Status Hot', Nilai: leads.filter((l) => l.status === 'Hot').length },
    { Keterangan: 'Status Warm', Nilai: leads.filter((l) => l.status === 'Warm').length },
    { Keterangan: 'Status Cold', Nilai: leads.filter((l) => l.status === 'Cold').length },
    { Keterangan: 'Status Spam', Nilai: leads.filter((l) => l.status === 'Spam').length },
    {
      Keterangan: 'Jadwal Survey Terisi',
      Nilai: leads.filter((l) => Boolean(l.surveyDate)).length,
    },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 24 }, { wch: 42 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Lead Sales');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');

  XLSX.writeFile(workbook, `Laporan_Lead_Harmonia_Jatinangor_${today}.xlsx`);
}

export function exportLeadsToPdf(leads: LeadRecord[], meta?: ExportMeta): void {
  const today = getTodayIsoDate();
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Header bar
  doc.setFillColor(15, 81, 50);
  doc.rect(0, 0, 297, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN LEAD SALES — HARMONIA STUDENT HOUSE JATINANGOR', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Dicetak: ${formatIndonesianDate(today)}  |  Target Sheet: ${TARGET_OWNER_EMAIL}  |  Filter: ${meta?.filterLabel || 'Semua Data'}`,
    14,
    18.5
  );

  // Summary strip
  const hotCount = leads.filter((l) => l.status === 'Hot').length;
  const warmCount = leads.filter((l) => l.status === 'Warm').length;
  const coldCount = leads.filter((l) => l.status === 'Cold').length;
  const spamCount = leads.filter((l) => l.status === 'Spam').length;
  const surveyCount = leads.filter((l) => Boolean(l.surveyDate)).length;

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `Ringkasan: Total ${leads.length} Prospek   •   Hot: ${hotCount}   •   Warm: ${warmCount}   •   Cold: ${coldCount}   •   Spam: ${spamCount}   •   Terjadwal Survey: ${surveyCount}`,
    14,
    34
  );

  const tableBody = leads.map((lead, idx) => [
    String(idx + 1),
    formatSlashDate(lead.reportDate),
    lead.salesName,
    lead.prospectName,
    lead.phoneNumber,
    lead.source,
    lead.status,
    formatSurveySummary(lead.surveyDate, lead.surveyDay, lead.surveyTime),
    lead.notes || '-',
  ]);

  autoTable(doc, {
    startY: 39,
    head: [
      [
        'No',
        'Tgl Laporan',
        'Nama Sales',
        'Nama Prospek',
        'No. Telepon',
        'Sumber',
        'Status',
        'Jadwal Survey',
        'Keterangan',
      ],
    ],
    body: tableBody,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      lineColor: [203, 213, 225],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 22 },
      2: { cellWidth: 28 },
      3: { cellWidth: 34 },
      4: { cellWidth: 28 },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 16, halign: 'center' },
      7: { cellWidth: 42 },
      8: { cellWidth: 'auto' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 6) {
        const val = String(data.cell.raw);
        if (val === 'Hot') {
          data.cell.styles.textColor = [15, 81, 50];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Warm') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Spam') {
          data.cell.styles.textColor = [185, 28, 28];
        } else {
          data.cell.styles.textColor = [71, 85, 105];
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Harmonia Student House Jatinangor  —  Halaman ${data.pageNumber} dari ${pageCount}`,
        14,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  doc.save(`Laporan_Lead_Harmonia_Jatinangor_${today}.pdf`);
}
