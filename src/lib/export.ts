import { Platform } from 'react-native';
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

export type ReceiptData = {
  id: string;
  orderNo: string;
  orderType: string;
  cashier: string;
  method: string;
  items: { name: string; qty: number; price: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  change: number;
  createdAt: string;
};

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const rp = (n: number): string => 'Rp ' + Math.round(n).toLocaleString('id-ID');

export async function printReceiptPdf(r: ReceiptData): Promise<void> {
  const itemsHtml = r.items
    .map(
      (i) => `
      <div class="row">
        <span>${i.qty}x ${esc(i.name)}</span>
        <span class="num">${rp(i.price * i.qty)}</span>
      </div>`,
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Struk ${esc(r.orderNo)}</title>
<style>
  @page { size: 80mm auto; margin: 6mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; margin: 0; padding: 16px; display: flex; justify-content: center; background: #f5f5f5; }
  .paper { width: 300px; background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); }
  @media print { body { background: #fff; padding: 0; } .paper { box-shadow: none; width: 100%; padding: 0; } }
  .center { text-align: center; }
  .brand { font-weight: 700; font-size: 15px; letter-spacing: 0.4px; }
  .muted { color: #666; font-size: 12px; margin-top: 2px; }
  .meta { display: flex; justify-content: space-between; font-size: 11px; color: #555; background: #f4f6f5; padding: 6px 8px; border-radius: 6px; margin-top: 10px; }
  .div { border-bottom: 1px dashed #ccc; margin: 12px 0; }
  .row { display: flex; justify-content: space-between; font-size: 13px; margin: 4px 0; gap: 8px; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .total { font-weight: 700; font-size: 15px; border-top: 1px solid #ddd; padding-top: 8px; margin-top: 8px; }
</style>
</head>
<body>
  <div class="paper">
    <div class="center">
      <div class="brand">KOPI NUSANTARA KEMANG</div>
      <div class="muted">Jl. Kemang Raya No. 42, Jakarta</div>
      <div class="muted">${esc(r.createdAt)}</div>
    </div>
    <div class="meta">
      <span>#${esc(r.orderNo)} • ${esc(r.orderType)}</span>
      <span>Kasir: ${esc(r.cashier)}</span>
    </div>
    <div class="div"></div>
    ${itemsHtml}
    <div class="div"></div>
    <div class="row"><span>Subtotal</span><span class="num">${rp(r.subtotal)}</span></div>
    ${r.discount > 0 ? `<div class="row"><span>Promo Pagi</span><span class="num">-${rp(r.discount)}</span></div>` : ''}
    <div class="row"><span>PB1 (10%)</span><span class="num">${rp(r.tax)}</span></div>
    <div class="row total"><span>TOTAL</span><span class="num">${rp(r.total)}</span></div>
    <div class="div"></div>
    <div class="row"><span>Metode</span><span><b>${esc(r.method)}</b></span></div>
    ${r.method === 'Tunai' ? `<div class="row"><span>Tunai</span><span class="num">${rp(r.paid)}</span></div><div class="row"><span>Kembali</span><span class="num">${rp(r.change)}</span></div>` : ''}
    <div class="center muted" style="margin-top: 14px;">Terima kasih sudah berkunjung!</div>
  </div>
</body>
</html>`;

  if (Platform.OS === 'web') {
    const win = window.open('', '_blank', 'width=420,height=640');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Struk ${r.orderNo}` });
  }
}
