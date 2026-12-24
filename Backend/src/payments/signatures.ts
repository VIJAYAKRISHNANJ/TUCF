import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 of `data` with `secret`, as lower-case hex (what Razorpay sends). */
export function hmacHex(secret: string, data: string | Buffer) {
  return createHmac('sha256', secret).update(data).digest('hex');
}

/**
 * Compares two signatures in constant time. A plain `===` stops at the first
 * different character, and how long it took can leak how much was right.
 */
export function safeEqual(expected: string, received: string | undefined) {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(received, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Checkout's signature: HMAC(order_id + "|" + payment_id, key secret).
 * Only Razorpay and this server know the key secret, so a browser can't
 * make up a valid one for a payment that never happened.
 */
export function checkoutSignature(
  keySecret: string,
  orderId: string,
  paymentId: string,
) {
  return hmacHex(keySecret, `${orderId}|${paymentId}`);
}

/**
 * A webhook's signature (X-Razorpay-Signature): HMAC of the exact raw body
 * with the webhook secret. It must be checked on the bytes as received:
 * parsing and re-serialising the JSON can change them.
 */
export function webhookSignature(webhookSecret: string, rawBody: Buffer) {
  return hmacHex(webhookSecret, rawBody);
}
