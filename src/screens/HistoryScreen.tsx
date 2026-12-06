import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Searchbar, Text } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { useState } from 'react';
import { Transaction } from '../data';
import { fmt } from '../format';
import { useStore } from '../store';

const STATUSES = ['Semua', 'Lunas', 'Pending', 'Batal'];

function badge(
  status: string,
  theme: { colors: { primaryContainer: string; onPrimaryContainer: string; tertiaryContainer: string; onTertiaryContainer: string; errorContainer: string; onErrorContainer: string } },
) {
  if (status === 'Lunas') return { bg: theme.colors.primaryContainer, fg: theme.colors.onPrimaryContainer };
  if (status === 'Pending') return { bg: theme.colors.tertiaryContainer, fg: theme.colors.onTertiaryContainer };
  return { bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer };
}

export default function HistoryScreen() {
  const theme = useTheme();
  const store = useStore();
  const { transactions, historyStatus, historyQuery, selectedTxId } = store;
  const [confirmRefund, setConfirmRefund] = useState(false);

  const list = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      const mS = historyStatus === 'Semua' || tx.status === historyStatus;
      const mQ = !q || tx.id.toLowerCase().includes(q) || tx.method.toLowerCase().includes(q);
      return mS && mQ;
    });
  }, [transactions, historyStatus, historyQuery]);

  const selected: Transaction | undefined =
    transactions.find((t) => t.id === selectedTxId) ?? list[0];
  const selBadge = selected ? badge(selected.status, theme) : null;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.listPane}>
        <Searchbar placeholder="Cari no. order / metode…" value={historyQuery} onChangeText={store.setHistoryQuery} />
        <View style={styles.chips}>
          {STATUSES.map((s) => (
            <Chip key={s} selected={historyStatus === s} onPress={() => store.setHistoryStatus(s)} showSelectedOverlay compact>
              {s}
            </Chip>
          ))}
        </View>
        <FlatList
          data={list}
          keyExtractor={(t) => t.id}
          ListEmptyComponent={<Text style={styles.empty}>Tidak ada transaksi. Ubah filter atau kata kunci.</Text>}
          renderItem={({ item: tx }) => {
            const b = badge(tx.status, theme);
            return (
              <Card
                onPress={() => store.setSelectedTxId(tx.id)}
                style={[styles.tx, tx.id === selected?.id && { borderColor: theme.colors.primary, borderWidth: 2 }]}
              >
                <Card.Content>
                  <View style={styles.row}>
                    <Text variant="titleMedium" style={styles.tabular}>#{tx.id}</Text>
                    <View style={[styles.pill, { backgroundColor: b.bg }]}>
                      <Text variant="labelSmall" style={{ color: b.fg, fontWeight: '700' }}>{tx.status}</Text>
                    </View>
                  </View>
                  <View style={styles.row}>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {tx.time} • {tx.method} • {tx.type}
                    </Text>
                    <Text variant="titleSmall" style={styles.tabular}>{fmt(tx.total)}</Text>
                  </View>
                </Card.Content>
              </Card>
            );
          }}
        />
      </View>

      <View style={[styles.detail, { backgroundColor: theme.colors.surfaceContainerLowest }]}>
        {!selected || !selBadge ? (
          <Text style={styles.empty}>Pilih transaksi di sebelah kiri</Text>
        ) : (
          <>
            <View style={styles.row}>
              <View>
                <Text variant="headlineSmall" style={styles.tabular}>Pesanan #{selected.id}</Text>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  {selected.time} • Kasir: {selected.cashier} • {selected.type}
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: selBadge.bg }]}>
                <Text style={{ color: selBadge.fg, fontWeight: '700' }}>{selected.status}</Text>
              </View>
            </View>
            <Card style={{ marginTop: 12 }}><Card.Content>
              <Text variant="titleSmall" style={{ marginBottom: 8 }}>Rincian Item</Text>
              {selected.items.map((i, idx) => (
                <View key={idx} style={styles.row}>
                  <Text>{i.qty}x {i.name}</Text>
                  <Text style={styles.tabular}>{fmt(i.qty * i.price)}</Text>
                </View>
              ))}
              <View style={styles.row}><Text>Subtotal</Text><Text style={styles.tabular}>{fmt(selected.subtotal)}</Text></View>
              <View style={styles.row}><Text>PB1 (10%)</Text><Text style={styles.tabular}>{fmt(selected.tax)}</Text></View>
              <View style={styles.row}>
                <Text style={{ fontWeight: '700' }}>Total ({selected.method})</Text>
                <Text style={[styles.tabular, { fontWeight: '700' }]}>{fmt(selected.total)}</Text>
              </View>
            </Card.Content></Card>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Button mode="contained-tonal">Cetak Ulang Struk</Button>
              {selected.status !== 'Batal' && (
                <Button mode="outlined" textColor={theme.colors.error} onPress={() => setConfirmRefund(true)}>
                  Batalkan & Refund
                </Button>
              )}
            </View>
          </>
        )}
      </View>

      <Portal>
        <Dialog visible={confirmRefund} onDismiss={() => setConfirmRefund(false)}>
          <Dialog.Title>Batalkan Pesanan #{selected?.id}?</Dialog.Title>
          <Dialog.Content>
            <Text>Pesanan sebesar {selected && fmt(selected.total)} akan ditandai dibatalkan dan tercatat di laporan shift.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmRefund(false)}>Batal</Button>
            <Button
              mode="contained"
              buttonColor={theme.colors.error}
              onPress={() => {
                if (selected) store.refundTx(selected.id);
                setConfirmRefund(false);
              }}
            >
              Batalkan & Refund
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  listPane: { flex: 42, padding: 16, gap: 8 },
  detail: { flex: 58, padding: 16 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  tx: { marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 2 },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  empty: { textAlign: 'center', marginTop: 40, opacity: 0.7 },
  tabular: { fontVariant: ['tabular-nums'] },
});
