import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, IconButton, Portal, Searchbar, Switch, Text, TextInput } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { useState } from 'react';
import { Product } from '../data';
import { fmt, parseRp } from '../format';
import { useStore } from '../store';

const FILTERS = ['Semua', 'Menipis', 'Habis'];

export default function ProductsScreen() {
  const theme = useTheme();
  const store = useStore();
  const { products, invFilter, invQuery } = store;
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('30.000');

  const list = useMemo(() => {
    const q = invQuery.trim().toLowerCase();
    return products.filter((p) => {
      const mQ = !q || p.name.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q);
      if (invFilter === 'Menipis') return mQ && p.available && p.stock > 0 && p.stock <= 5;
      if (invFilter === 'Habis') return mQ && (!p.available || p.stock === 0);
      return mQ;
    });
  }, [products, invFilter, invQuery]);

  const badge = (p: Product) => {
    if (!p.available || p.stock === 0) return { label: 'Habis', bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer };
    if (p.stock <= 5) return { label: `Menipis (${p.stock})`, bg: theme.colors.tertiaryContainer, fg: theme.colors.onTertiaryContainer };
    return { label: `Stok ${p.stock}`, bg: theme.colors.surfaceContainerHigh, fg: theme.colors.onSurfaceVariant };
  };

  const saveNew = () => {
    const price = parseRp(newPrice);
    if (!newName.trim() || price <= 0) return;
    store.addProduct({
      id: 'p' + Date.now(),
      name: newName.trim(),
      cat: 'Kopi',
      price,
      stock: 15,
      available: true,
      configurable: true,
      art: 'iced',
    });
    setNewName('');
    setNewPrice('30.000');
    setShowAdd(false);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.header}>
        <Searchbar placeholder="Cari menu…" value={invQuery} onChangeText={store.setInvQuery} style={{ flex: 1 }} />
        <Button mode="contained" icon="plus" onPress={() => setShowAdd(true)}>
          Tambah Menu
        </Button>
      </View>
      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f} selected={invFilter === f} onPress={() => store.setInvFilter(f)} showSelectedOverlay>
            {f}
          </Chip>
        ))}
      </View>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        numColumns={2}
        contentContainerStyle={styles.grid}
        ListEmptyComponent={<Text style={styles.empty}>Tidak ada produk pada filter ini.</Text>}
        renderItem={({ item: p }) => {
          const b = badge(p);
          return (
            <Card style={styles.card}>
              <Card.Content>
                <View style={styles.top}>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleMedium">{p.name}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {p.cat} • <Text style={[styles.tabular, { color: theme.colors.primary }]}>{fmt(p.price)}</Text>
                    </Text>
                  </View>
                  <View style={[styles.pill, { backgroundColor: b.bg }]}>
                    <Text variant="labelSmall" style={{ color: b.fg, fontWeight: '700' }}>{b.label}</Text>
                  </View>
                </View>
                <View style={styles.bottom}>
                  <View style={styles.stepper}>
                    <IconButton icon="minus" mode="contained-tonal" size={18} onPress={() => store.changeStock(p.id, -1)} />
                    <Text style={[styles.tabular, { minWidth: 32, textAlign: 'center' }]}>{p.stock}</Text>
                    <IconButton icon="plus" mode="contained-tonal" size={18} onPress={() => store.changeStock(p.id, 5)} />
                  </View>
                  <View style={styles.avail}>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {p.available ? 'Tersedia' : 'Nonaktif'}
                    </Text>
                    <Switch value={p.available} onValueChange={() => store.toggleAvailability(p.id)} />
                  </View>
                </View>
              </Card.Content>
            </Card>
          );
        }}
      />

      <Portal>
        <Dialog visible={showAdd} onDismiss={() => setShowAdd(false)}>
          <Dialog.Title>Tambah Menu Baru</Dialog.Title>
          <Dialog.Content>
            <TextInput label="Nama Menu" value={newName} onChangeText={setNewName} mode="outlined" placeholder="Contoh: Es Kopi Pandan" />
            <TextInput label="Harga (Rp)" value={newPrice} onChangeText={setNewPrice} mode="outlined" keyboardType="numeric" style={{ marginTop: 12 }} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowAdd(false)}>Batal</Button>
            <Button mode="contained" onPress={saveNew}>Simpan Menu</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  chips: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  grid: { gap: 8, paddingBottom: 24 },
  card: { flex: 1 / 2, margin: 6 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  avail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  empty: { textAlign: 'center', marginTop: 40, opacity: 0.7 },
  tabular: { fontVariant: ['tabular-nums'] },
});
