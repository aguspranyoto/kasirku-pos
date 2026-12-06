import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { checkSnapStatus } from '../lib/midtrans';
import { log } from '../lib/log';

type Props = {
  redirectUrl: string;
  orderId: string;
  amount: number;
  onPaid: () => void;
  onCancel: () => void;
};

// QR langsung (tanpa WebView): scan pakai e-wallet / buka link Snap.
// Web: WebView RN tidak didukung, jadi QR + tombol buka tab baru.
export function SnapPay({ redirectUrl, orderId, amount, onPaid, onCancel }: Props) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [autoNote, setAutoNote] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const done = useRef(false);

  const markPaid = () => {
    if (done.current) return;
    done.current = true;
    if (timer.current) clearInterval(timer.current);
    onPaid();
  };

  const poll = async (silent = false) => {
    if (!silent) {
      setChecking(true);
      setError('');
    }
    try {
      const s = await checkSnapStatus(orderId);
      if (s.paid) {
        markPaid();
      } else if (!silent) {
        setError(`Status: ${s.transaction_status ?? 'pending'} — belum dibayar.`);
      } else {
        setAutoNote(`Terakhir dicek: ${s.transaction_status ?? 'pending'}`);
      }
    } catch (e) {
      if (!silent) {
        log.error('snap.poll_failed', e);
        setError('Gagal cek status. Coba lagi.');
      }
    } finally {
      if (!silent) setChecking(false);
    }
  };

  useEffect(() => {
    timer.current = setInterval(() => poll(true), 8000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const openSnap = async () => {
    try {
      if (Platform.OS === 'web') {
        window.open(redirectUrl, '_blank', 'noopener');
      } else {
        await Linking.openURL(redirectUrl);
      }
    } catch (e) {
      log.error('snap.open_failed', e);
      setError('Gagal membuka halaman bayar. Salin link manual dari konsol bila perlu.');
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.qrBox}>
        <QRCode value={redirectUrl} size={220} />
      </View>
      <Text style={styles.amount}>Rp {amount.toLocaleString('id-ID')}</Text>
      <Text style={styles.hint}>Scan QR dengan GoPay / OVO / DANA / m-banking, atau buka link bayar.</Text>
      <Button mode="contained" onPress={openSnap} style={{ marginTop: 8 }}>
        Buka Halaman Bayar
      </Button>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!autoNote && !error && <Text style={styles.note}>{autoNote} (auto-cek 8 dtk)</Text>}
      <View style={styles.row}>
        {checking ? <ActivityIndicator /> : <Button mode="contained-tonal" onPress={() => poll(false)}>Cek Status Pembayaran</Button>}
        <Button onPress={onCancel}>Batal</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 6, paddingVertical: 8 },
  qrBox: { padding: 12, backgroundColor: '#FFFFFF', borderRadius: 12 },
  amount: { fontWeight: '700', fontSize: 18, fontVariant: ['tabular-nums'] },
  hint: { textAlign: 'center', opacity: 0.75, fontSize: 13 },
  error: { color: '#BA1A1A', marginTop: 8, textAlign: 'center' },
  note: { opacity: 0.6, fontSize: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 8, alignItems: 'center' },
});
