import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Text } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { useState } from 'react';
import { fmt } from '../format';
import { useStore } from '../store';
import { log } from '../lib/log';
import { SnapPay } from '../components/SnapPay';
import { printReceiptPdf, type ReceiptData } from '../lib/export';
import { createSnapToken, isMidtransConfigured, type QrisChargeResponse } from '../lib/midtrans';

const METHODS = ['Tunai', 'QRIS', 'Kartu', 'Split Bill'];

export default function CheckoutScreen({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const theme = useTheme();
  const store = useStore();
  const { cartTotals, payMethod, cashGiven } = store;
  const [successTx, setSuccessTx] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);
  const [busy, setBusy] = useState(false);
  const [snap, setSnap] = useState<QrisChargeResponse | null>(null);
  const [snapError, setSnapError] = useState('');
  const midtransReady = isMidtransConfigured();
  const total = cartTotals.total;
  const change = cashGiven - total;

  const suggestions = [total, Math.ceil(total / 50000) * 50000, Math.ceil(total / 50000) * 50000 + 50000, 200000]
    .filter((v, i, a) => v >= total && a.indexOf(v) === i)
    .slice(0, 4);

  const pressCash = (k: string) => {
    if (k === 'C') store.setCashGiven(0);
    else store.setCashGiven(parseInt(String(store.cashGiven || '') + k, 10) || 0);
  };

  const canComplete =
    total > 0 &&
    (payMethod === 'Tunai' ? change >= 0 : payMethod === 'QRIS' ? store.qrisConfirmed : true);

  const startQris = async () => {
    setBusy(true);
    setSnapError('');
    try {
      const orderId = `${store.orderNo}-${Date.now()}`;
      const t = await createSnapToken({
        orderId,
        amount: total,
        items: store.cart.map((i, idx) => ({
          id: `${i.productId}-${idx}`,
          name: i.mod ? `${i.name} (${i.mod})` : i.name,
          price: i.unitPrice,
          quantity: i.qty,
        })),
        customerName: store.activeCashier.name,
      });
      setSnap(t);
    } catch (e) {
      log.error('qris.token_failed', e);
      setSnapError('Gagal membuat QRIS. Pastikan Worker Midtrans sudah deploy & URL di .env benar.');
    } finally {
      setBusy(false);
    }
  };

  const complete = async () => {
    setBusy(true);
    try {
      const orderTypeLabel = store.orderType === 'Dine-In' && store.table ? `Dine-In • ${store.table}` : store.orderType;
      const itemsSnapshot = store.cart.map((i) => ({ name: i.mod ? `${i.name} (${i.mod})` : i.name, qty: i.qty, price: i.unitPrice }));
      const paidAmt = payMethod === 'Tunai' ? cashGiven : total;
      const changeAmt = payMethod === 'Tunai' ? Math.max(0, change) : 0;
      const orderNoSnapshot = store.orderNo;

      const created = await store.completePayment({
        cashier: store.activeCashier.name,
        type: orderTypeLabel,
        method: payMethod,
        items: itemsSnapshot,
        productQty: store.cart.map((i) => ({ productId: i.productId, qty: i.qty })),
        subtotal: cartTotals.subtotal,
        discount: cartTotals.discount,
        tax: cartTotals.tax,
        total,
        paid: paidAmt,
        change: changeAmt,
      });
      setLastReceipt({
        id: created?.id ?? orderNoSnapshot,
        orderNo: orderNoSnapshot,
        orderType: orderTypeLabel,
        cashier: store.activeCashier.name.split(' ')[0],
        method: payMethod,
        items: itemsSnapshot,
        subtotal: cartTotals.subtotal,
        discount: cartTotals.discount,
        tax: cartTotals.tax,
        total,
        paid: paidAmt,
        change: changeAmt,
        createdAt: new Date().toLocaleString('id-ID'),
      });
      setSuccessTx(created?.id ?? null);
    } catch (e) {
      log.error('checkout.complete_failed', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.leading}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 4, flexGrow: 1 }}>
        <Button mode="text" icon="arrow-left" onPress={onBack} style={{ alignSelf: 'flex-start' }}>
          Kembali ke Kasir
        </Button>
        <Text variant="headlineSmall">Total Tagihan: {fmt(total)}</Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          #{store.orderNo} • {store.orderType}
          {store.orderType === 'Dine-In' && store.table ? ` • ${store.table}` : ''} • {cartTotals.count} item
        </Text>
        <Text variant="titleSmall" style={styles.label}>Metode Pembayaran</Text>
        <View style={styles.methods}>
          {METHODS.map((m) => (
            <Chip key={m} selected={payMethod === m} onPress={() => store.setPayMethod(m)} showSelectedOverlay>
              {m}
            </Chip>
          ))}
        </View>

        {payMethod === 'Tunai' && (
          <>
            <View style={styles.cashRow}>
              <Card style={styles.cashBox}><Card.Content>
                <Text variant="labelMedium">Uang Diterima</Text>
                <Text variant="titleLarge" style={styles.tabular}>{fmt(cashGiven)}</Text>
              </Card.Content></Card>
              <Card style={styles.cashBox}><Card.Content>
                <Text variant="labelMedium">{change >= 0 ? 'Kembalian' : 'Kurang Bayar'}</Text>
                <Text variant="titleLarge" style={[styles.tabular, { color: change >= 0 ? theme.colors.primary : theme.colors.error }]}>
                  {fmt(Math.abs(change))}
                </Text>
              </Card.Content></Card>
            </View>
            <View style={styles.methods}>
              {suggestions.map((amt, idx) => (
                <Chip key={amt} selected={cashGiven === amt} onPress={() => store.setCashGiven(amt)} showSelectedOverlay>
                  {idx === 0 ? 'Uang Pas' : fmt(amt)}
                </Chip>
              ))}
            </View>
            <View style={styles.numpad}>
              {['1','2','3','4','5','6','7','8','9','C','0','000'].map((k) => (
                <Button key={k} mode="contained-tonal" onPress={() => pressCash(k)} style={styles.key} contentStyle={{ height: 52 }}>
                  {k}
                </Button>
              ))}
            </View>
          </>
        )}

        {payMethod === 'QRIS' && (
          <Card style={{ marginTop: 12 }}><Card.Content style={{ alignItems: 'center', gap: 8 }}>
            <Chip icon={store.qrisConfirmed ? 'check-circle' : 'clock-outline'}>
              {store.qrisConfirmed ? 'Pembayaran QRIS Terverifikasi' : 'QRIS Midtrans Sandbox'}
            </Chip>
            {!midtransReady ? (
              <Text>Set EXPO_PUBLIC_MIDTRANS_WORKER_URL di .env setelah deploy Worker.</Text>
            ) : !snap ? (
              <>
                {!!snapError && <Text style={{ color: theme.colors.error }}>{snapError}</Text>}
                <Button mode="contained" loading={busy} disabled={busy || total <= 0} onPress={startQris}>
                  Buat QR Bayar {fmt(total)}
                </Button>
              </>
            ) : (
              <SnapPay
                charge={snap}
                amount={total}
                onPaid={() => {
                  store.setQrisConfirmed(true);
                  setSnap(null);
                }}
                onCancel={() => setSnap(null)}
              />
            )}
            {!store.qrisConfirmed && !snap && midtransReady && (
              <Button mode="text" onPress={() => store.setQrisConfirmed(true)}>
                Tandai Lunas Manual (demo)
              </Button>
            )}
          </Card.Content></Card>
        )}

        {payMethod === 'Kartu' && (
          <Card style={{ marginTop: 12 }}><Card.Content style={{ gap: 4 }}>
            <Chip icon="check-circle">Terminal EDC Terhubung</Chip>
            <Text>Tap atau masukkan kartu Debit / Kredit pada mesin EDC</Text>
            <Text style={styles.tabular}>Nominal dikirim ke EDC: {fmt(total)}</Text>
          </Card.Content></Card>
        )}

        {payMethod === 'Split Bill' && (
          <Card style={{ marginTop: 12 }}><Card.Content style={{ gap: 8 }}>
            <Text>Bagian Tunai sudah termasuk; sisa via QRIS: {fmt(Math.max(0, total - store.splitCash))}</Text>
            <View style={styles.methods}>
              {[25000, 50000, 75000, 100000].filter((v) => v <= total).map((v) => (
                <Chip key={v} selected={store.splitCash === v} onPress={() => store.setSplitCash(v)} showSelectedOverlay>
                  {fmt(v)}
                </Chip>
              ))}
            </View>
          </Card.Content></Card>
        )}
        </ScrollView>
      </View>

      <View style={[styles.receiptPane, { backgroundColor: theme.colors.surfaceContainerLow, borderLeftColor: theme.colors.outlineVariant }]}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.receiptScroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.receiptCard, { backgroundColor: theme.colors.surfaceContainerLowest, borderColor: theme.colors.outlineVariant }]}>
            <View style={styles.receiptHeader}>
              <Text variant="titleMedium" style={styles.receiptBrand}>KOPI NUSANTARA KEMANG</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
                Jl. Kemang Raya No. 42, Jakarta
              </Text>
              <View style={[styles.receiptMeta, { backgroundColor: theme.colors.surfaceContainerLow }]}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  #{store.orderNo} • {store.orderType}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Kasir: {store.activeCashier.name.split(' ')[0]}
                </Text>
              </View>
            </View>

            <View style={[styles.dashedDiv, { borderColor: theme.colors.outlineVariant }]} />

            <View style={{ gap: 8 }}>
              {store.cart.map((i) => (
                <View key={i.key} style={styles.rRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text variant="bodyMedium" style={{ fontWeight: '500' }}>
                      {i.qty}× {i.name}
                    </Text>
                    {!!i.mod && (
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {i.mod}
                      </Text>
                    )}
                  </View>
                  <Text variant="bodyMedium" style={styles.tabular}>{fmt(i.unitPrice * i.qty)}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.dashedDiv, { borderColor: theme.colors.outlineVariant }]} />

            <View style={{ gap: 6 }}>
              <View style={styles.rRow}>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>Subtotal</Text>
                <Text variant="bodyMedium" style={styles.tabular}>{fmt(cartTotals.subtotal)}</Text>
              </View>
              {cartTotals.discount > 0 && (
                <View style={styles.rRow}>
                  <Text variant="bodyMedium" style={{ color: theme.colors.primary }}>Promo Pagi</Text>
                  <Text variant="bodyMedium" style={[styles.tabular, { color: theme.colors.primary }]}>-{fmt(cartTotals.discount)}</Text>
                </View>
              )}
              <View style={styles.rRow}>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>PB1 (10%)</Text>
                <Text variant="bodyMedium" style={styles.tabular}>{fmt(cartTotals.tax)}</Text>
              </View>
              <View style={[styles.rRow, { marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant }]}>
                <Text variant="titleMedium" style={{ fontWeight: '700' }}>TOTAL</Text>
                <Text variant="titleLarge" style={[styles.tabular, { fontWeight: '700', color: theme.colors.primary }]}>{fmt(total)}</Text>
              </View>
            </View>

            <View style={[styles.dashedDiv, { borderColor: theme.colors.outlineVariant }]} />

            <View style={styles.rRow}>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>Metode</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>{payMethod}</Text>
                {payMethod === 'QRIS' && store.qrisConfirmed && (
                  <Text variant="labelSmall" style={{ color: theme.colors.primary, fontWeight: '700' }}>• LUNAS</Text>
                )}
              </View>
            </View>
            {payMethod === 'Tunai' && cashGiven > 0 && (
              <View style={[styles.rRow, { marginTop: 4 }]}>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Tunai / Kembali</Text>
                <Text variant="bodySmall" style={styles.tabular}>
                  {fmt(cashGiven)} / {fmt(Math.max(0, change))}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <View style={[styles.receiptFooter, { borderTopColor: theme.colors.outlineVariant }]}>
          {!canComplete && total > 0 && (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginBottom: 8 }}>
              {payMethod === 'QRIS' ? 'Verifikasi pembayaran QRIS terlebih dahulu' : 'Nominal uang diterima masih kurang'}
            </Text>
          )}
          <Button
            mode="contained"
            icon="printer-check"
            disabled={!canComplete || busy}
            loading={busy}
            onPress={complete}
            style={{ borderRadius: 14 }}
            contentStyle={{ height: 52 }}
          >
            Selesaikan & Cetak Struk
          </Button>
        </View>
      </View>

      <Portal>
        <Dialog visible={!!successTx} onDismiss={() => { setSuccessTx(null); onDone(); }}>
          <Dialog.Title>Pesanan #{successTx} Lunas</Dialog.Title>
          <Dialog.Content>
            <Text>Kembalian: {fmt(payMethod === 'Tunai' ? Math.max(0, change) : 0)}</Text>
            <Text style={{ color: theme.colors.onSurfaceVariant }}>Struk dikirim ke printer thermal Bluetooth.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            {lastReceipt && (
              <Button icon="file-pdf-box" onPress={() => printReceiptPdf(lastReceipt)}>
                Print to PDF
              </Button>
            )}
            <Button onPress={() => setSuccessTx(null)}>Cetak Ulang</Button>
            <Button mode="contained" onPress={() => { setSuccessTx(null); onDone(); }}>Transaksi Baru</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', minWidth: 0 },
  leading: { flex: 58, minWidth: 0 },
  receiptPane: { flex: 42, minWidth: 280, borderLeftWidth: 1 },
  receiptScroll: { padding: 16, flexGrow: 1 },
  receiptCard: { borderRadius: 16, borderWidth: 1, padding: 20 },
  receiptHeader: { alignItems: 'center', gap: 4 },
  receiptBrand: { fontWeight: '700', letterSpacing: 0.6, textAlign: 'center' },
  receiptMeta: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, marginTop: 8 },
  dashedDiv: { borderBottomWidth: 1, borderStyle: 'dashed', marginVertical: 14 },
  receiptFooter: { padding: 16, borderTopWidth: 1 },
  label: { marginTop: 12, fontWeight: '600' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  cashRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  cashBox: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  numpad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  key: { width: '30%', borderRadius: 12 },
  rRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginVertical: 2 },
});
