import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { log } from '../lib/log';

type Props = { children: ReactNode };
type State = { crashed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }) {
    log.error('app.crash', { message: error.message, stack: info.componentStack });
  }

  render() {
    if (this.state.crashed) {
      return (
        <View style={styles.root}>
          <Text variant="headlineSmall">Kasir aman, data tersimpan.</Text>
          <Text variant="bodyMedium" style={styles.sub}>
            Terjadi kesalahan tampilan. Transaksi dan stok lokal tidak hilang — tutup lalu buka kembali layar ini.
          </Text>
          <Button mode="contained" onPress={() => this.setState({ crashed: false })}>
            Muat Ulang Layar
          </Button>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  sub: { textAlign: 'center', opacity: 0.8 },
});
