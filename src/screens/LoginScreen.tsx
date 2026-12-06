import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { useAppTheme as useTheme } from '../useAppTheme';
import { cashiers } from '../data';
import { fmt, parseRp } from '../format';
import { useStore } from '../store';
import { log } from '../lib/log';
import { isCloudConfigured, supervisorLogin, getSupervisorUser, onSupervisorAuthChange } from '../sync/firebase';

const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export default function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const theme = useTheme();
  const { activeCashier, setActiveCashier, login, verifyPin } = useStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [supervisorEmail, setSupervisorEmail] = useState('');
  const [supervisorPassword, setSupervisorPassword] = useState('');
  const [supervisorUid, setSupervisorUid] = useState<string | null>(getSupervisorUser()?.uid ?? null);
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => onSupervisorAuthChange((u) => setSupervisorUid(u?.uid ?? null)), []);

  const cloudReady = isCloudConfigured();

  const pressKey = (k: string) => {
    setError('');
    if (k === 'C') setPin('');
    else if (k === '⌫') setPin((p) => p.slice(0, -1));
    else if (pin.length < 6) setPin((p) => p + k);
  };

  const connectSupervisor = async () => {
    if (!supervisorEmail.trim() || !supervisorPassword) {
      setError('Isi email dan password supervisor untuk mengaktifkan sync cloud.');
      return;
    }
    setCloudBusy(true);
    setError('');
    try {
      await supervisorLogin(supervisorEmail.trim(), supervisorPassword);
      setSupervisorPassword('');
    } catch (e) {
      log.error('supervisor.login_failed', e);
      setError('Login supervisor gagal. Periksa email/password.');
    } finally {
      setCloudBusy(false);
    }
  };

  const submit = async () => {
    if (pin.length < 6) {
      setError('Masukkan 6 digit PIN kasir terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyPin(activeCashier.id, pin);
      if (!ok) {
        setError(`PIN salah untuk ${activeCashier.name}.`);
        setPin('');
        return;
      }
      await login(activeCashier, parseRp(openingCash));
      onLogin();
    } catch (e) {
      log.error('login.failed', e);
      setError('Gagal membuka shift. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.cols}>
        <View style={styles.col}>
          <Text variant="headlineSmall" style={{ fontWeight: '700' }}>
            Kopi Nusantara — Cabang Kemang
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
            Shift Pagi • Buka shift untuk mulai melayani
          </Text>
          <Text variant="titleSmall" style={styles.sectionLabel}>
            Pilih Kasir
          </Text>
          {cashiers.map((c) => (
            <Card
              key={c.id}
              mode={c.id === activeCashier.id ? 'elevated' : 'outlined'}
              onPress={() => {
                setActiveCashier(c);
                setPin('');
                setError('');
              }}
              style={[styles.cashier, c.id === activeCashier.id && { borderColor: theme.colors.primary, borderWidth: 2 }]}
            >
              <Card.Content style={styles.cashierRow}>
                <View style={[styles.avatar, { backgroundColor: theme.colors.primaryContainer }]}>
                  <Text style={{ color: theme.colors.onPrimaryContainer, fontWeight: '700' }}>{c.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="titleMedium">{c.name}</Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{c.role}</Text>
                </View>
              </Card.Content>
            </Card>
          ))}
          <Text variant="titleSmall" style={styles.sectionLabel}>
            Modal Awal Kas (Rp)
          </Text>
          <TextInput
            mode="outlined"
            value={openingCash ? parseRp(openingCash).toLocaleString('id-ID') : ''}
            onChangeText={(v) => setOpeningCash(String(parseRp(v)))}
            keyboardType="numeric"
            left={<TextInput.Affix text="Rp" />}
          />
        </View>

        <View style={styles.col}>
          <Text variant="titleMedium">Masukkan PIN — {activeCashier.name}</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            PIN 6 digit kasir yang bertugas
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    backgroundColor: i < pin.length ? theme.colors.primary : theme.colors.surfaceContainerHigh,
                    borderColor: error ? theme.colors.error : 'transparent',
                  },
                ]}
              />
            ))}
          </View>
          {!!error && <HelperText type="error" visible>{error}</HelperText>}
          <View style={styles.numpad}>
            {PIN_KEYS.map((k) => (
              <Button
                key={k}
                mode="contained-tonal"
                onPress={() => pressKey(k)}
                style={styles.key}
                contentStyle={styles.keyContent}
                labelStyle={styles.keyLabel}
              >
                {k}
              </Button>
            ))}
          </View>
          <Button mode="contained" onPress={submit} loading={busy} disabled={busy} style={{ marginTop: 12 }} contentStyle={{ height: 56 }}>
            {parseRp(openingCash) > 0 ? `Buka Shift • ${fmt(parseRp(openingCash))}` : 'Buka Shift'}
          </Button>
          {cloudReady && (
            <Card style={{ marginTop: 16 }} mode="outlined">
              <Card.Content>
                <Text variant="titleSmall">Sync Cloud (Supervisor)</Text>
                {supervisorUid ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.primary, marginTop: 4 }}>
                    Terhubung • {supervisorUid.slice(0, 8)}…
                  </Text>
                ) : (
                  <>
                    <TextInput
                      mode="outlined"
                      label="Email supervisor"
                      value={supervisorEmail}
                      onChangeText={setSupervisorEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={{ marginTop: 8 }}
                    />
                    <TextInput
                      mode="outlined"
                      label="Password"
                      value={supervisorPassword}
                      onChangeText={setSupervisorPassword}
                      secureTextEntry
                      style={{ marginTop: 8 }}
                    />
                    <Button mode="contained-tonal" onPress={connectSupervisor} loading={cloudBusy} disabled={cloudBusy} style={{ marginTop: 8 }}>
                      Hubungkan Cloud
                    </Button>
                  </>
                )}
              </Card.Content>
            </Card>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, padding: 24 },
  cols: { flexDirection: 'row', gap: 32, maxWidth: 920, alignSelf: 'center', width: '100%' },
  col: { flex: 1 },
  sectionLabel: { marginTop: 20, marginBottom: 8, fontWeight: '600' },
  cashier: { marginBottom: 8 },
  cashierRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 10, marginVertical: 16 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  numpad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: { width: '30%', borderRadius: 12 },
  keyContent: { height: 56 },
  keyLabel: { fontSize: 20, fontVariant: ['tabular-nums'] },
});
