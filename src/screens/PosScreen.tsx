import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Divider,
  HelperText,
  IconButton,
  Portal,
  Searchbar,
  SegmentedButtons,
  Text,
} from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { Product, categories, tables } from '../data';
import { fmt } from '../format';
import { useStore } from '../store';

const ART_BG: Record<string, string> = {
  coffee: '#006B5B22',
  iced: '#7D570022',
  tea: '#006B5B18',
  food: '#7D570018',
  pastry: '#7D570020',
};

function ModifierDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { addToCart } = useStore();
  const [temp, setTemp] = useState('Es');
  const [size, setSize] = useState('Regular');
  const [sugar, setSugar] = useState('Normal');
  const [oat, setOat] = useState(false);
  if (!product) return null;
  const extra = (size === 'Large' ? 6000 : 0) + (oat ? 8000 : 0);
  const confirm = () => {
    addToCart(product, [temp, size, sugar, oat ? 'Oat Milk' : ''].filter(Boolean).join(' • '), extra);
    onClose();
  };
  return (
    <Portal>
      <Dialog visible={!!product} onDismiss={onClose}>
        <Dialog.Title>{product.name}</Dialog.Title>
        <Dialog.Content>
          <Text variant="labelLarge" style={styles.modLabel}>Suhu</Text>
          <View style={styles.chipRow}>
            {['Es', 'Panas'].map((v) => (
              <Chip key={v} selected={temp === v} onPress={() => setTemp(v)} showSelectedOverlay>{v}</Chip>
            ))}
          </View>
          <Text variant="labelLarge" style={styles.modLabel}>Ukuran</Text>
          <View style={styles.chipRow}>
            <Chip selected={size === 'Regular'} onPress={() => setSize('Regular')} showSelectedOverlay>Regular</Chip>
            <Chip selected={size === 'Large'} onPress={() => setSize('Large')} showSelectedOverlay>Large (+Rp 6.000)</Chip>
          </View>
          <Text variant="labelLarge" style={styles.modLabel}>Tingkat Gula</Text>
          <View style={styles.chipRow}>
            {['Normal', 'Sedikit Gula', 'Tanpa Gula'].map((v) => (
              <Chip key={v} selected={sugar === v} onPress={() => setSugar(v)} showSelectedOverlay>{v}</Chip>
            ))}
          </View>
          <Text variant="labelLarge" style={styles.modLabel}>Tambahan</Text>
          <Chip selected={oat} onPress={() => setOat(!oat)} showSelectedOverlay>Ganti Oat Milk (+Rp 8.000)</Chip>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onClose}>Batal</Button>
          <Button mode="contained" onPress={confirm}>Tambah • {fmt(product.price + extra)}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

export default function PosScreen({ onCheckout }: { onCheckout: () => void }) {
  const theme = useTheme();
  const store = useStore();
  const { cart, cartTotals, products, category, searchQuery } = store;
  const [modifierFor, setModifierFor] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const mCat = category === 'Semua' || p.cat === category;
      const mQ = !q || p.name.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q);
      return mCat && mQ;
    });
  }, [products, category, searchQuery]);

  const tapProduct = (p: Product) => {
    if (!p.available || p.stock <= 0) return;
    if (p.configurable) setModifierFor(p);
    else store.addToCart(p, '', 0);
  };

  const needTable = store.orderType === 'Dine-In' && !store.table;
  const canCheckout = cartTotals.count > 0 && !needTable;

  const stockBadge = (p: Product) => {
    if (!p.available || p.stock <= 0) return { label: 'Habis', bg: theme.colors.errorContainer, fg: theme.colors.onErrorContainer };
    if (p.stock <= 5) return { label: `Sisa ${p.stock}`, bg: theme.colors.tertiaryContainer, fg: theme.colors.onTertiaryContainer };
    return null;
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.main}>
        <View style={styles.topBar}>
          <Searchbar
            placeholder="Cari menu atau scan barcode…"
            value={searchQuery}
            onChangeText={store.setSearchQuery}
            style={{ flex: 1 }}
          />
          <Chip icon="clock-outline" style={{ alignSelf: 'center' }}>
            Shift Pagi • {store.activeCashier.name.split(' ')[0]}
          </Chip>
        </View>
        <ScrollView
          horizontal
          contentContainerStyle={styles.chips}
          style={styles.chipList}
          showsHorizontalScrollIndicator={false}
        >
          {categories.map((c) => (
            <Chip
              key={c}
              selected={category === c}
              onPress={() => store.setCategory(c)}
              showSelectedOverlay
              style={styles.chip}
            >
              {c}
            </Chip>
          ))}
        </ScrollView>
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          numColumns={3}
          contentContainerStyle={styles.grid}
          ListEmptyComponent={<Text style={styles.empty}>Menu tidak ditemukan. Coba kata kunci lain.</Text>}
          renderItem={({ item: p }) => {
            const qty = cart.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
            const disabled = !p.available || p.stock <= 0;
            const badge = stockBadge(p);
            return (
              <Card
                onPress={() => tapProduct(p)}
                disabled={disabled}
                style={[styles.card, disabled && { opacity: 0.55 }, qty > 0 && { borderColor: theme.colors.primary, borderWidth: 2 }]}
              >
                <View style={[styles.thumb, { backgroundColor: ART_BG[p.art] ?? ART_BG.coffee }]}>
                  <Text variant="headlineMedium">{p.name.charAt(0)}</Text>
                  {qty > 0 && (
                    <View style={[styles.qtyPill, { backgroundColor: theme.colors.primary }]}>
                      <Text style={{ color: theme.colors.onPrimary, fontWeight: '700' }}>{qty}</Text>
                    </View>
                  )}
                  {badge && (
                    <View style={[styles.stockBadge, { backgroundColor: badge.bg }]}>
                      <Text variant="labelSmall" style={{ color: badge.fg, fontWeight: '700' }}>{badge.label}</Text>
                    </View>
                  )}
                </View>
                <Card.Content>
                  <Text variant="titleMedium" numberOfLines={1}>{p.name}</Text>
                  <View style={styles.metaRow}>
                    <Text variant="titleSmall" style={[styles.price, { color: theme.colors.primary }]}>{fmt(p.price)}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{p.cat}</Text>
                  </View>
                </Card.Content>
              </Card>
            );
          }}
        />
      </View>

      <View style={[styles.ticket, { backgroundColor: theme.colors.surfaceContainerLowest, borderColor: theme.colors.outlineVariant }]}>
        <Text variant="labelLarge" style={{ fontVariant: ['tabular-nums'] }}>#{store.orderNo}</Text>
        <SegmentedButtons
          value={store.orderType}
          onValueChange={store.setOrderType}
          buttons={[{ value: 'Dine-In', label: 'Dine-In' }, { value: 'Takeaway', label: 'Takeaway' }]}
          style={{ marginVertical: 8 }}
        />
        {store.orderType === 'Dine-In' && (
          <View style={styles.chipRow}>
            {tables.map((t) => (
              <Chip key={t} selected={store.table === t} onPress={() => store.setTable(t)} showSelectedOverlay compact>
                {t}
              </Chip>
            ))}
          </View>
        )}
        <Text variant="labelMedium" style={{ marginTop: 8 }}>{cartTotals.count} item</Text>
        <FlatList
          data={cart}
          keyExtractor={(i) => i.key}
          style={{ flex: 1 }}
          ListEmptyComponent={<Text style={styles.empty}>Keranjang masih kosong. Ketuk menu di sebelah kiri.</Text>}
          renderItem={({ item }) => (
            <View style={styles.cartItem}>
              <View style={styles.cartTop}>
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall">{item.name}</Text>
                  {!!item.mod && <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{item.mod}</Text>}
                </View>
                <Text variant="titleSmall" style={{ fontVariant: ['tabular-nums'] }}>{fmt(item.unitPrice * item.qty)}</Text>
              </View>
              <View style={styles.cartBottom}>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{fmt(item.unitPrice)} / pcs</Text>
                <View style={styles.stepper}>
                  <IconButton icon="minus" mode="contained-tonal" size={20} onPress={() => store.updateQty(item.key, -1)} />
                  <Text variant="titleMedium" style={{ fontVariant: ['tabular-nums'], minWidth: 28, textAlign: 'center' }}>{item.qty}</Text>
                  <IconButton icon="plus" mode="contained-tonal" size={20} onPress={() => store.updateQty(item.key, 1)} />
                </View>
              </View>
              <Divider style={{ marginTop: 8 }} />
            </View>
          )}
        />
        <View style={styles.totals}>
          <Row label="Subtotal" value={fmt(cartTotals.subtotal)} />
          {cartTotals.discount > 0 && <Row label="Promo Pagi (10%)" value={'-' + fmt(cartTotals.discount)} />}
          <Row label="PB1 (10%)" value={fmt(cartTotals.tax)} />
          <Row label="Total" value={fmt(cartTotals.total)} strong />
          <Chip
            selected={store.promoActive}
            onPress={() => store.setPromoActive(!store.promoActive)}
            showSelectedOverlay
            style={{ alignSelf: 'flex-start', marginTop: 4 }}
          >
            Promo Pagi 10%
          </Chip>
          {needTable && cartTotals.count > 0 && (
            <HelperText type="error" visible>Pilih meja dulu sebelum bayar.</HelperText>
          )}
          <Button
            mode="contained"
            disabled={!canCheckout}
            onPress={onCheckout}
            style={{ marginTop: 12, borderRadius: 999 }}
            contentStyle={{ height: 56 }}
          >
            {!cartTotals.count ? 'Pilih Menu' : needTable ? 'Pilih Meja Dulu' : `Bayar ${fmt(cartTotals.total)}`}
          </Button>
          <Button mode="text" disabled={cartTotals.count === 0} onPress={store.clearCart}>
            Kosongkan
          </Button>
        </View>
      </View>

      <ModifierDialog product={modifierFor} onClose={() => setModifierFor(null)} />
    </View>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text variant={strong ? 'titleMedium' : 'bodyMedium'} style={strong && { fontWeight: '700' }}>{label}</Text>
      <Text variant={strong ? 'titleMedium' : 'bodyMedium'} style={[{ fontVariant: ['tabular-nums'] }, strong && { fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, padding: 16 },
  topBar: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  chips: { gap: 8, paddingVertical: 12 },
  chipList: { flexGrow: 0, flexShrink: 0, height: 72 },
  chip: { marginRight: 8, height: 48, justifyContent: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { gap: 12, paddingBottom: 24 },
  card: { flex: 1 / 3, margin: 6, borderRadius: 16, overflow: 'hidden' },
  thumb: { height: 110, alignItems: 'center', justifyContent: 'center' },
  qtyPill: { position: 'absolute', top: 8, right: 8, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  stockBadge: { position: 'absolute', bottom: 8, left: 8, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  price: { fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', marginTop: 40, opacity: 0.7 },
  ticket: { width: 380, borderLeftWidth: 1, padding: 16 },
  cartItem: { paddingVertical: 8 },
  cartTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cartBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  totals: { paddingTop: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 },
  modLabel: { marginTop: 12, marginBottom: 6, fontWeight: '600' },
});
