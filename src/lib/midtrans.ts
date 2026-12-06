import Constants from 'expo-constants';
import { log } from './log';

const workerUrl = (): string =>
  process.env.EXPO_PUBLIC_MIDTRANS_WORKER_URL ??
  (Constants.expoConfig?.extra as { midtransWorkerUrl?: string } | undefined)?.midtransWorkerUrl ??
  '';

export const isMidtransConfigured = (): boolean => workerUrl().length > 0;

export type QrisChargeResponse = {
  order_id: string;
  transaction_id?: string;
  transaction_status?: string;
  qr_string: string;
  qr_image_url: string | null;
};
export type SnapStatusResponse = {
  paid: boolean;
  transaction_status?: string;
  fraud_status?: string;
  raw?: unknown;
};

export async function createSnapToken(input: {
  orderId: string;
  amount: number;
  items: { id?: string; name: string; price: number; quantity: number }[];
  customerName?: string;
}): Promise<QrisChargeResponse> {
  const base = workerUrl();
  if (!base) throw new Error('EXPO_PUBLIC_MIDTRANS_WORKER_URL belum diset.');
  const res = await fetch(`${base.replace(/\/$/, '')}/snap/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: input.orderId,
      amount: Math.round(input.amount),
      items: input.items,
      customer: input.customerName ? { name: input.customerName } : undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    log.error('midtrans.token_failed', data);
    throw new Error((data as { error?: string }).error ?? 'Gagal membuat QRIS');
  }
  return data as QrisChargeResponse;
}

export async function checkSnapStatus(orderId: string): Promise<SnapStatusResponse> {
  const base = workerUrl();
  if (!base) throw new Error('EXPO_PUBLIC_MIDTRANS_WORKER_URL belum diset.');
  const res = await fetch(`${base.replace(/\/$/, '')}/snap/status/${encodeURIComponent(orderId)}`);
  const data = await res.json();
  if (!res.ok) {
    log.error('midtrans.status_failed', data);
    throw new Error((data as { error?: string }).error ?? 'Gagal cek status pembayaran');
  }
  return data as SnapStatusResponse;
}
