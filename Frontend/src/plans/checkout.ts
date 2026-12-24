/**
 * Razorpay Checkout in the browser (Phase 25). The card or UPI details are
 * typed into Razorpay's own window; this app never sees them.
 * Docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/
 */

/** What POST /payments/order returns. */
export type CheckoutOrder = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  plan: 'STARTER' | 'PRO';
  name: string;
  email: string;
};

/** What Checkout gives back after a successful payment; the server checks the signature. */
export type CheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
  theme: { color: string };
  handler: (result: CheckoutResult) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: 'payment.failed', cb: (e: { error?: { description?: string } }) => void) => void;
    };
  }
}

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let loading: Promise<void> | null = null;

/** Adds Razorpay's script once, the first time someone pays. */
export function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error('Could not load the payment window. Check your connection.'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

export class PaymentCancelled extends Error {
  constructor() {
    super('Payment cancelled.');
  }
}

/** Opens Checkout for the order; resolves with the signed result. */
export async function payWithCheckout(order: CheckoutOrder, description: string): Promise<CheckoutResult> {
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Could not load the payment window.');

  return new Promise<CheckoutResult>((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: 'TUCF',
      description,
      prefill: { name: order.name, email: order.email },
      theme: { color: '#4f46e5' },
      handler: resolve,
      modal: { ondismiss: () => reject(new PaymentCancelled()) },
    });
    checkout.on('payment.failed', (e) => reject(new Error(e.error?.description ?? 'The payment failed.')));
    checkout.open();
  });
}

/** "₹199" from 19900 paise. */
export function formatPrice(paise: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(paise / 100);
}
