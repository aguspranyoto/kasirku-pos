import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export type ShiftSummary = {
  cashier: string;
  openingCash: number;
  cashTxs: number;
  cashSales: number;
  qrisTxs: number;
  qrisSales: number;
  cardTxs: number;
  cardSales: number;
  gross: number;
  expected: number;
  actual: number;
  diff: number;
  voided: number;
  paid: number;
};

export async function exportShiftCsv(s: ShiftSummary): Promise<void> {
  const rows = [
    ['Kasir', s.cashier],
    ['Modal Awal', s.openingCash],
    ['Penjualan Tunai (trx)', s.cashTxs],
    ['Penjualan Tunai (Rp)', s.cashSales],
    ['Penjualan QRIS (trx)', s.qrisTxs],
    ['Penjualan QRIS (Rp)', s.qrisSales],
    ['Kartu/Split (trx)', s.cardTxs],
    ['Kartu/Split (Rp)', s.cardSales],
    ['Total Kotor', s.gross],
    ['Ekspektasi Laci', s.expected],
    ['Aktual Laci', s.actual],
    ['Selisih', s.diff],
    ['Transaksi Lunas', s.paid],
    ['Dibatalkan', s.voided],
    ['Waktu', new Date().toISOString()],
  ];
  const csv = rows.map(([k, v]) => `${k},${v}`).join('\n');
  const html = `<pre>${csv}</pre>`;
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Laporan Shift' });
  }
}
