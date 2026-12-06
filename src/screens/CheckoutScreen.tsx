import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Text } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { useState } from 'react';
import { fmt } from '../format';
import { useStore } from '../store';
import { log } from '../lib/log';
import { SnapPay } from '../components/SnapPay';
import { createSnapToken, isMidtransConfigured } from '../lib/midtrans';

const METHODS = ['Tunai', 'QRIS', 'Kartu', 'Split Bill'];

export default function CheckoutScreen({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const theme = useTheme();
  const store = useStore();
  const { cartTotals, payMethod, cashGiven } = store;
  const [successTx, setSuccessTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [snap, setSnap] = useState<{ token: string; redirect_url: string } | null>(null);
  const [snapOrderId, setSnapOrderId] = useState('');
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
      setSnapOrderId(orderId);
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
      const created = await store.completePayment({
        cashier: store.activeCashier.name,
        type: store.orderType === 'Dine-In' && store.table ? `Dine-In • ${store.table}` : store.orderType,
        method: payMethod,
        items: store.cart.map((i) => ({ name: i.mod ? `${i.name} (${i.mod})` : i.name, qty: i.qty, price: i.unitPrice })),
        productQty: store.cart.map((i) => ({ productId: i.productId, qty: i.qty })),
        subtotal: cartTotals.subtotal,
        discount: cartTotals.discount,
        tax: cartTotals.tax,
        total,
        paid: payMethod === 'Tunai' ? cashGiven : total,
        change: payMethod === 'Tunai' ? Math.max(0, change) : 0,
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
      <ScrollView style={styles.leading} contentContainerStyle={{ padding: 16, gap: 4, flexGrow: 1 }}>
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
                redirectUrl={snap.redirect_url}
                orderId={snapOrderId}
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

      <ScrollView style={[styles.receipt, { backgroundColor: theme.colors.surfaceContainerLowest }]} contentContainerStyle={{ padding: 16, minWidth: 280 }}>
        <Text style={styles.receiptCenter}>KOPI NUSANTARA KEMANG{'\n'}Jl. Kemang Raya No. 42, Jakarta{'\n'}Kasir: {store.activeCashier.name.split(' ')[0]}</Text>
        <Text style={styles.div}>- - - - - - - - - - - - -</Text>
        {store.cart.map((i) => (
          <View key={i.key} style={styles.rRow}>
            <Text style={{ flex: 1 }}>{i.qty}x {i.name}</Text>
            <Text style={styles.tabular}>{fmt(i.unitPrice * i.qty)}</Text>
          </View>
        ))}
        <Text style={styles.div}>- - - - - - - - - - - - -</Text>
        <View style={styles.rRow}><Text>Subtotal</Text><Text style={styles.tabular}>{fmt(cartTotals.subtotal)}</Text></View>
        {cartTotals.discount > 0 && (
          <View style={styles.rRow}><Text>Promo Pagi</Text><Text style={styles.tabular}>-{fmt(cartTotals.discount)}</Text></View>
        )}
        <View style={styles.rRow}><Text>PB1 (10%)</Text><Text style={styles.tabular}>{fmt(cartTotals.tax)}</Text></View>
        <View style={styles.rRow}><Text style={{ fontWeight: '700' }}>TOTAL</Text><Text style={[styles.tabular, { fontWeight: '700' }]}>{fmt(total)}</Text></View>
        <Text style={styles.div}>- - - - - - - - - - - - -</Text>
        <View style={styles.rRow}><Text>Metode</Text><Text>{payMethod}</Text></View>
        <Button mode="contained" disabled={!canComplete || busy} loading={busy} onPress={complete} style={{ marginTop: 16, borderRadius: 999 }} contentStyle={{ height: 56 }}>
          Selesaikan & Cetak Struk
        </Button>
      </ScrollView>

      <Portal>
        <Dialog visible={!!successTx} onDismiss={() => { setSuccessTx(null); onDone(); }}>
          <Dialog.Title>Pesanan #{successTx} Lunas</Dialog.Title>
          <Dialog.Content>
            <Text>Kembalian: {fmt(payMethod === 'Tunai' ? Math.max(0, change) : 0)}</Text>
            <Text style={{ color: theme.colors.onSurfaceVariant }}>Struk dikirim ke printer thermal Bluetooth.</Text>
          </Dialog.Content>
          <Dialog.Actions>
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
  receipt: { flex: 42, minWidth: 0 },
  label: { marginTop: 12, fontWeight: '600' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  cashRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  cashBox: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  numpad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  key: { width: '30%', borderRadius: 12 },
  receiptCenter: { textAlign: 'center', fontWeight: '600' },
  div: { textAlign: 'center', marginVertical: 8, opacity: 0.5 },
  rRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 },
});
