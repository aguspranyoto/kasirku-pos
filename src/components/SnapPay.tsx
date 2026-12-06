import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { checkSnapStatus, type QrisChargeResponse } from '../lib/midtrans';
import { log } from '../lib/log';

type Props = {
  charge: QrisChargeResponse;
  amount: number;
  onPaid: () => void;
  onCancel: () => void;
};

// QRIS asli dari Core API: qr_string di-render langsung jadi QR yang bisa
// di-scan e-wallet apa pun. qr_image_url (bila ada) sebagai fallback gambar.
export function SnapPay({ charge, amount, onPaid, onCancel }: Props) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [autoNote, setAutoNote] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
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
      const s = await checkSnapStatus(charge.order_id);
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
  }, [charge.order_id]);

  return (
    <View style={styles.root}>
      <View style={styles.qrBox}>
        {charge.qr_image_url && !imgFailed ? (
          <Image
            source={{ uri: charge.qr_image_url }}
            style={{ width: 220, height: 220 }}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <QRCode value={charge.qr_string} size={220} />
        )}
      </View>
      <Text style={styles.amount}>Rp {amount.toLocaleString('id-ID')}</Text>
      <Text style={styles.hint}>Scan dengan GoPay / OVO / DANA / m-banking apa pun.</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!autoNote && !error && <Text style={styles.note}>{autoNote} (auto-cek 8 dtk)</Text>}
      <View style={styles.row}>
        {checking ? <ActivityIndicator /> : <Button mode="contained-tonal" onPress={() => poll(false)}>Cek Status Pembayaran</Button>}
        <Button onPress={onCancel}>Batal</Button>
      </View>
      {!!charge.qr_image_url && (
        <Button
          mode="text"
          compact
          icon={copied ? 'check' : 'content-copy'}
          onPress={async () => {
            const url = charge.qr_image_url!;
            if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } else {
              await Share.share({ message: url });
            }
          }}
        >
          {copied ? 'URL QR Disalin' : 'Salin URL QR (Simulator)'}
        </Button>
      )}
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
