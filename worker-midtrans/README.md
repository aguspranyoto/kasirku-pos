# Worker Midtrans (Sandbox) — deploy terpisah dari aplikasi.
#
# 1. cd worker-midtrans && npm install
# 2. npx wrangler secret put MIDTRANS_SERVER_KEY   (isi: SB-Mid-server-xxxx dari dashboard Midtrans Sandbox)
#    opsional: npx wrangler secret put ALLOWED_ORIGIN  (isi: https://domain-aplikasi-kamu)
# 3. npx wrangler deploy  → catat URL https://kasirku-midtrans.<akun>.workers.dev
# 4. Isi EXPO_PUBLIC_MIDTRANS_WORKER_URL di .env aplikasi dengan URL itu.
#
# Endpoint:
#   POST /snap/token   { orderId, amount, items?, customer? } → { order_id, transaction_id, transaction_status, qr_string, qr_image_url }
#   GET  /snap/status/:orderId → { paid, transaction_status, ... }
# Core API QRIS langsung (qr_string asli, bukan link Snap) — lihat docs/gopay-qris-pos-integration.
