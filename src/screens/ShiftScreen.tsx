import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { useState } from 'react';
import { fmt, parseRp } from '../format';
import { useStore } from '../store';
import { exportShiftCsv } from '../lib/export';
import { log } from '../lib/log';

export default function ShiftScreen({ onCloseShift }: { onCloseShift: () => void }) {
  const theme = useTheme();
  const store = useStore();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const paid = store.transactions.filter((t) => t.status === 'Lunas');
  const voided = store.transactions.filter((t) => t.status === 'Batal');
  const cashTxs = paid.filter((t) => t.method === 'Tunai');
  const qrisTxs = paid.filter((t) => t.method === 'QRIS');
  const cardTxs = paid.filter((t) => t.method === 'Kartu' || t.method === 'Split Bill');
  const cashSales = cashTxs.reduce((s, t) => s + t.total, 0);
  const qrisSales = qrisTxs.reduce((s, t) => s + t.total, 0);
  const cardSales = cardTxs.reduce((s, t) => s + t.total, 0);
  const gross = cashSales + qrisSales + cardSales;
  const expected = store.openingCash + cashSales;
  const diff = store.actualCash - expected;

  const doClose = async () => {
    setBusy(true);
    try {
      await exportShiftCsv({
        cashier: store.activeCashier.name,
        openingCash: store.openingCash,
        cashTxs: cashTxs.length,
        cashSales,
        qrisTxs: qrisTxs.length,
        qrisSales,
        cardTxs: cardTxs.length,
        cardSales,
        gross,
        expected,
        actual: store.actualCash,
        diff,
        voided: voided.length,
        paid: paid.length,
      });
    } catch (e) {
      log.error('shift.export_failed', e);
    } finally {
      setBusy(false);
      setConfirm(false);
      await store.closeShift();
      onCloseShift();
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <View style={{ flex: 1 }}>
        <Text variant="headlineSmall">Shift Pagi • {store.activeCashier.name}</Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>07:00 – 15:00 • Kopi Nusantara Kemang</Text>
        <Card style={{ marginTop: 12 }}><Card.Content>
          <Text variant="titleSmall" style={{ marginBottom: 8 }}>Ringkasan Keuangan Shift</Text>
          <Row label="Modal Awal Laci" value={fmt(store.openingCash)} />
          <Row label={`Penjualan Tunai (${cashTxs.length} trx)`} value={fmt(cashSales)} />
          <Row label={`Penjualan QRIS (${qrisTxs.length} trx)`} value={fmt(qrisSales)} />
          <Row label={`Kartu EDC & Split (${cardTxs.length} trx)`} value={fmt(cardSales)} />
          <Row label="Total Penjualan Kotor" value={fmt(gross)} strong />
          <Row label="Ekspektasi Tunai di Laci" value={fmt(expected)} strong highlight />
        </Card.Content></Card>
        <Card style={{ marginTop: 12 }}><Card.Content>
          <Text variant="titleSmall" style={{ marginBottom: 8 }}>Statistik Operasional</Text>
          <Row label="Transaksi Lunas" value={`${paid.length} pesanan`} />
          <Row label="Dibatalkan / Refund" value={`${voided.length} pesanan`} />
          <Row label="Rata-rata Nilai Pesanan" value={paid.length ? fmt(gross / paid.length) : 'Rp 0'} />
        </Card.Content></Card>
      </View>

      <View style={[styles.side, { backgroundColor: theme.colors.surfaceContainerLowest }]}>
        <Text variant="titleSmall">Uang Tunai Aktual di Laci</Text>
        <TextInput
          mode="outlined"
          value={store.actualCash.toLocaleString('id-ID')}
          onChangeText={(v) => store.setActualCash(parseRp(v))}
          keyboardType="numeric"
          left={<TextInput.Affix text="Rp" />}
          style={{ marginTop: 8 }}
        />
        <View style={{ marginTop: 12 }}>
          {diff === 0 ? (
            <Chip icon="check-circle">Kas Sesuai — Selisih Rp 0</Chip>
          ) : diff > 0 ? (
            <Chip icon="alert">Kas Lebih {fmt(diff)} dari ekspektasi</Chip>
          ) : (
            <Chip icon="alert-circle">Kas Kurang {fmt(Math.abs(diff))} dari ekspektasi</Chip>
          )}
        </View>
        <Button mode="contained" onPress={() => setConfirm(true)} style={{ marginTop: 16, borderRadius: 999 }} contentStyle={{ height: 56 }}>
          Tutup Shift & Cetak Laporan
        </Button>
      </View>

      <Portal>
        <Dialog visible={confirm} onDismiss={() => setConfirm(false)}>
          <Dialog.Title>Tutup Shift Pagi Sekarang?</Dialog.Title>
          <Dialog.Content>
            <Text>Laporan shift akan dicetak dan layar kembali ke Login untuk shift berikutnya.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirm(false)}>Batal</Button>
            <Button mode="contained" loading={busy} disabled={busy} onPress={doClose}>
              Tutup Shift & Cetak
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

function Row({ label, value, strong, highlight }: { label: string; value: string; strong?: boolean; highlight?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text variant={strong ? 'titleSmall' : 'bodyMedium'} style={strong && { fontWeight: '700' }}>{label}</Text>
      <Text
        variant={strong ? 'titleSmall' : 'bodyMedium'}
        style={[{ fontVariant: ['tabular-nums'] }, strong && { fontWeight: '700' }, highlight && { color: theme.colors.primary }]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', padding: 16, gap: 16 },
  side: { width: 340, padding: 16, borderRadius: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 },
});
