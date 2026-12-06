// Cloudflare Worker — Midtrans Snap proxy (Sandbox).
// Server Key TIDAK PERNAH ke aplikasi. Deploy: `npx wrangler deploy`.
// Secrets: MIDTRANS_SERVER_KEY (Sandbox SB-...), ALLOWED_ORIGIN (opsional).

type Env = {
  MIDTRANS_SERVER_KEY: string;
  ALLOWED_ORIGIN?: string;
};

const SNAP_BASE = 'https://app.sandbox.midtrans.com/snap/v1';
const CORE_BASE = 'https://api.sandbox.midtrans.com/v2';

const cors = (env: Env, req: Request): Record<string, string> => {
  const origin = req.headers.get('Origin') ?? '*';
  const allowed = env.ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allowed && origin !== allowed ? allowed : origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
};

const authHeader = (env: Env): string =>
  'Basic ' + btoa(env.MIDTRANS_SERVER_KEY + ':');

const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

// Core API charge QRIS: mengembalikan qr_string + URL gambar QR yang
// langsung bisa di-render di app (bayar via e-wallet apa pun).
// Docs: https://docs.midtrans.com/docs/gopay-qris-pos-integration
async function handleQrisCharge(req: Request, env: Env, origin: string): Promise<Response> {
  const body = (await req.json()) as {
    orderId: string;
    amount: number;
    items?: { id?: string; name: string; price: number; quantity: number }[];
    customer?: { name?: string };
    acquirer?: string;
  };
  if (!body.orderId || !Number.isFinite(body.amount) || body.amount < 100) {
    return json({ error: 'orderId dan amount (>=100) wajib' }, 400);
  }
  const rawItems = (body.items ?? []).slice(0, 48).map((i, idx) => ({
    id: i.id ?? `item-${idx}`,
    price: Math.round(i.price),
    quantity: i.quantity,
    name: i.name.slice(0, 50),
  }));
  const itemsSum = rawItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const gross = Math.round(body.amount);
  const diff = gross - itemsSum;
  const item_details = diff === 0 ? rawItems : [...rawItems, {
    id: 'adjustment',
    price: diff,
    quantity: 1,
    name: diff > 0 ? 'Pajak & Biaya' : 'Diskon',
  }];
  // Sandbox: 'airpay shopee' menghasilkan QRIS EMVCo valid dan lolos di simulator Midtrans
  // (acquirer default / 'gopay' di sandbox sering memicu error=2603 di simulator).
  const payload = {
    payment_type: 'qris',
    transaction_details: { order_id: body.orderId, gross_amount: gross },
    item_details,
    qris: { acquirer: body.acquirer ?? 'airpay shopee' },
    customer_details: body.customer?.name ? { first_name: body.customer.name.slice(0, 50) } : undefined,
  };
  const res = await fetch(`${CORE_BASE}/charge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: authHeader(env) },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    status_code?: string;
    transaction_status?: string;
    qr_string?: string;
    actions?: { name: string; method: string; url: string }[];
    transaction_id?: string;
    status_message?: string;
  };
  if (!res.ok || data.transaction_status === 'deny') {
    return json({ error: 'midtrans_charge_failed', detail: data }, 502);
  }
  const qrImageUrl = data.actions?.find((a) => a.name === 'generate-qr-code')?.url ?? null;
  return json({
    order_id: body.orderId,
    transaction_id: data.transaction_id,
    transaction_status: data.transaction_status,
    qr_string: data.qr_string,
    qr_image_url: qrImageUrl,
  });
}

// Proxy gambar QR agar bisa dibaca publik (simulator QRIS, <img>, dsb).
// URL Midtrans asli butuh auth Server Key → tidak bisa di-fetch pihak ketiga.
async function handleQrImage(req: Request, env: Env, transactionId: string): Promise<Response> {
  const res = await fetch(
    `${CORE_BASE}/qris/${encodeURIComponent(transactionId)}/qr-code`,
    { headers: { Accept: 'image/png', Authorization: authHeader(env) } },
  );
  if (!res.ok) return json({ error: 'qr_image_failed' }, 502);
  const buf = await res.arrayBuffer();
  return new Response(buf, {
    headers: {
      'Content-Type': res.headers.get('Content-Type') ?? 'image/png',
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function handleStatus(req: Request, env: Env, orderId: string): Promise<Response> {
  const res = await fetch(`${CORE_BASE}/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: authHeader(env) },
  });
  const data = await res.json();
  if (!res.ok) return json({ error: 'midtrans_status_failed', detail: data }, 502);
  const d = data as { transaction_status?: string; fraud_status?: string };
  const paid =
    d.transaction_status === 'capture' || d.transaction_status === 'settlement';
  return json({ paid, transaction_status: d.transaction_status, fraud_status: d.fraud_status, raw: data });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (!env.MIDTRANS_SERVER_KEY) return json({ error: 'MIDTRANS_SERVER_KEY belum diset' }, 500, headers);
    const url = new URL(req.url);
    try {
      if (req.method === 'POST' && url.pathname === '/snap/token') {
        const res = await handleQrisCharge(req, env, url.origin);
        return new Response(res.body, { status: res.status, headers: { ...headers, 'Content-Type': 'application/json' } });
      }
      const m = url.pathname.match(/^\/snap\/status\/(.+)$/);
      if (req.method === 'GET' && m) {
        const res = await handleStatus(req, env, decodeURIComponent(m[1]));
        return new Response(res.body, { status: res.status, headers: { ...headers, 'Content-Type': 'application/json' } });
      }
      const q = url.pathname.match(/^\/snap\/qr\/(.+)\.png$/);
      if (req.method === 'GET' && q) {
        return handleQrImage(req, env, decodeURIComponent(q[1]));
      }
      return json({ error: 'not_found', routes: ['POST /snap/token', 'GET /snap/status/:orderId', 'GET /snap/qr/:transactionId.png'] }, 404, headers);
    } catch (e) {
      return json({ error: 'worker_error', detail: String(e) }, 500, headers);
    }
  },
};
