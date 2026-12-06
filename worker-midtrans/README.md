# Worker Midtrans (Sandbox) — deploy terpisah dari aplikasi.
#
# 1. cd worker-midtrans && npm install
# 2. npx wrangler secret put MIDTRANS_SERVER_KEY   (isi: SB-Mid-server-xxxx dari dashboard Midtrans Sandbox)
#    opsional: npx wrangler secret put ALLOWED_ORIGIN  (isi: https://domain-aplikasi-kamu)
# 3. npx wrangler deploy  → catat URL https://kasirku-midtrans.<akun>.workers.dev
# 4. Isi EXPO_PUBLIC_MIDTRANS_WORKER_URL di .env aplikasi dengan URL itu.
#
# Endpoint:
#   POST /snap/token   { orderId, amount, items?, customer? } → { token, redirect_url }
#   GET  /snap/status/:orderId → { paid, transaction_status, ... }
# Hanya QRIS yang diaktifkan (enabled_payments: ["qris"]) agar sesuai kebutuhan POS.
