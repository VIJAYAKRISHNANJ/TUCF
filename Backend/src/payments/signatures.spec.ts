import { createHmac } from 'node:crypto';
import {
  checkoutSignature,
  hmacHex,
  safeEqual,
  webhookSignature,
} from './signatures';

describe('payment signatures', () => {
  it('matches the HMAC-SHA256 hex Razorpay documents', () => {
    const expected = createHmac('sha256', 'secret')
      .update('order_1|pay_1')
      .digest('hex');
    expect(checkoutSignature('secret', 'order_1', 'pay_1')).toBe(expected);
    expect(hmacHex('secret', 'order_1|pay_1')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('signs the exact raw bytes of a webhook', () => {
    const body = Buffer.from('{"event":"payment.captured"}');
    const spaced = Buffer.from('{ "event": "payment.captured" }'); // same JSON
    expect(webhookSignature('whsec', body)).not.toBe(
      webhookSignature('whsec', spaced),
    );
  });

  it('safeEqual is true only for the same string', () => {
    const sig = checkoutSignature('secret', 'order_1', 'pay_1');
    expect(safeEqual(sig, sig)).toBe(true);
    expect(
      safeEqual(
        sig,
        sig.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a')),
      ),
    ).toBe(false);
    expect(safeEqual(sig, sig.slice(1))).toBe(false); // different length
    expect(safeEqual(sig, undefined)).toBe(false);
  });

  it('a different secret gives a different signature', () => {
    expect(checkoutSignature('a', 'order_1', 'pay_1')).not.toBe(
      checkoutSignature('b', 'order_1', 'pay_1'),
    );
  });
});
