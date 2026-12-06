import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { IconButton, PaperProvider, Text } from 'react-native-paper';
import { useAppTheme as useTheme } from './src/useAppTheme';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import CheckoutScreen from './src/screens/CheckoutScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import LoginScreen from './src/screens/LoginScreen';
import PosScreen from './src/screens/PosScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import ShiftScreen from './src/screens/ShiftScreen';
import { StoreProvider, useStore } from './src/store';
import { darkTheme, lightTheme } from './src/theme';

import { ErrorBoundary } from './src/components/ErrorBoundary';
import { log } from './src/lib/log';
import { runSync } from './src/sync/engine';

import NetInfo from '@react-native-community/netinfo';

function SyncWatcher() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => setOnline(!!s.isConnected));
    return () => unsub();
  }, []);
  useEffect(() => {
    if (!online) return;
    const t = setTimeout(() => {
      runSync(online).then((r) => {
        if (!r.skipped && (r.pushed > 0 || r.pulled > 0)) log.info('sync.done', r);
      });
    }, 5000);
    return () => clearTimeout(t);
  }, [online]);
  return null;
}

type Route = 'pos' | 'history' | 'products' | 'shift' | 'checkout';

const RAIL: { key: Route; label: string; icon: string }[] = [
  { key: 'pos', label: 'Kasir', icon: 'point-of-sale' },
  { key: 'history', label: 'Riwayat', icon: 'receipt-text' },
  { key: 'products', label: 'Produk', icon: 'package-variant' },
  { key: 'shift', label: 'Shift', icon: 'calendar-clock' },
];

function Shell({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const theme = useTheme();
  const store = useStore();
  const { width } = useWindowDimensions();
  const [route, setRoute] = useState<Route>('pos');
  const compact = width < 600;

  if (!store.loggedIn) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.colors.surface }]} edges={['top', 'bottom']}>
        <LoginScreen onLogin={() => setRoute('pos')} />
      </SafeAreaView>
    );
  }

  const activeRail = route === 'checkout' ? 'pos' : route;

  if (!store.ready) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.colors.surface }]} edges={['top', 'bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text>Menyiapkan database kasir…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: theme.colors.surface }]} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.fillRow}>
        {!compact && (
          <View style={[styles.rail, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
            <IconButton icon="storefront" size={26} iconColor={theme.colors.primary} />
            {RAIL.map((r) => {
              const active = activeRail === r.key;
              return (
                <View key={r.key} style={styles.railItem}>
                  <IconButton
                    icon={r.icon}
                    size={24}
                    iconColor={active ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant}
                    containerColor={active ? theme.colors.primaryContainer : undefined}
                    onPress={() => setRoute(r.key)}
                  />
                  <Text variant="labelSmall" style={{ color: active ? theme.colors.onSurface : theme.colors.onSurfaceVariant }}>
                    {r.label}
                  </Text>
                </View>
              );
            })}
            <View style={{ flex: 1 }} />
            <IconButton icon={dark ? 'weather-sunny' : 'weather-night'} onPress={toggleTheme} />
            <IconButton
              icon="logout"
              onPress={() => {
                store.logout();
                setRoute('pos');
              }}
            />
          </View>
        )}
        <View style={{ flex: 1 }}>
          {route === 'pos' && <PosScreen onCheckout={() => setRoute('checkout')} />}
          {route === 'checkout' && <CheckoutScreen onBack={() => setRoute('pos')} onDone={() => setRoute('pos')} />}
          {route === 'history' && <HistoryScreen />}
          {route === 'products' && <ProductsScreen />}
          {route === 'shift' && (
            <ShiftScreen
              onCloseShift={() => {
                setRoute('pos');
              }}
            />
          )}
        </View>
      </View>
      {compact && store.loggedIn && (
        <View style={[styles.bottomBar, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
          {RAIL.map((r) => {
            const active = activeRail === r.key;
            return (
              <View key={r.key} style={styles.bottomItem}>
                <IconButton
                  icon={r.icon}
                  size={22}
                  iconColor={active ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant}
                  containerColor={active ? theme.colors.primaryContainer : undefined}
                  onPress={() => setRoute(r.key)}
                />
                <Text variant="labelSmall" style={{ color: active ? theme.colors.onSurface : theme.colors.onSurfaceVariant }}>
                  {r.label}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [dark, setDark] = useState(false);
  return (
    <SafeAreaProvider>
      <PaperProvider theme={dark ? darkTheme : lightTheme}>
        <StoreProvider>
          <ErrorBoundary>
            <SyncWatcher />
            <Shell dark={dark} toggleTheme={() => setDark((d) => !d)} />
          </ErrorBoundary>
        </StoreProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fillRow: { flex: 1, flexDirection: 'row' },
  rail: { width: 80, borderRightWidth: 1, alignItems: 'center', paddingVertical: 8 },
  railItem: { alignItems: 'center', marginVertical: 2 },
  bottomBar: { flexDirection: 'row', borderTopWidth: 1, paddingVertical: 4, justifyContent: 'space-around' },
  bottomItem: { alignItems: 'center' },
});
