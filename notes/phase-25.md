# Phase 25 — Real payments

**Result:** plans are bought with **Razorpay in test mode**. Nobody can upgrade for free anymore: `POST /subscription/upgrade`, `/upgrade/starter` and `/upgrade/pro` are gone (404). A plan changes in exactly one place, `PaymentsService.markPaid()`, and only after a signature the server can check.

**The flow:**
1. `POST /payments/order {plan}`: the server checks the plan rules (not the same plan, no downgrade from Pro), creates a Razorpay order at the plan price, and stores a `Payment` row as `CREATED`. It returns the order id and the **public** key id. The key secret never leaves the server.
2. The browser loads `checkout.razorpay.com/v1/checkout.js` and opens Razorpay's window. Card or UPI details go to Razorpay, never to TUCF.
3. Confirmation, by either path (or both):
   - **Checkout:** the browser sends `POST /payments/verify` with `order_id`, `payment_id` and `signature`. The server recomputes `HMAC-SHA256(order_id|payment_id, key secret)`.
   - **Webhook:** Razorpay calls `POST /payments/webhook` with `X-Razorpay-Signature = HMAC-SHA256(raw body, webhook secret)`. This path works even if the user closed the tab. Only `payment.captured` upgrades.
4. `markPaid()` runs in a transaction: `updateMany where { orderId, status: 'CREATED' }` → `PAID`. If 0 rows change, the order was already paid, so it returns without upgrading again. That is the **idempotency** check. If 1 row changes, it sets the plan for 30 days.

**Safety details:**
- Signatures are compared with `crypto.timingSafeEqual`.
- The webhook signature is checked on the **raw bytes** (`NestFactory.create(AppModule, { rawBody: true })`), before the body is parsed.
- A paid amount that differs from the stored price doesn't upgrade.
- A valid signature on someone else's order gives 404.
- Live keys (`rzp_live_…`) are refused unless `PAYMENTS_LIVE=true`.
- Without keys, ordering gives 503 "Payments are not set up yet".
- Prices are placeholders (₹199 Starter, ₹499 Pro), set by `PLAN_PRICE_*_PAISE`. `GET /payments/prices` is public, for the pricing page.

**Tests without Razorpay:** the e2e test replaces `RazorpayClient` with a fake and signs webhooks with a test secret. It checks the upgrade, a tampered signature (401), a replay (no change), Checkout verify, a forged signature (400), someone else's order (404), a wrong amount, and that the old endpoints are gone.

**Still to do with your keys** (Razorpay Dashboard → Test Mode → API Keys, put into `Backend\.env`):
1. Pay with a [test card](https://razorpay.com/docs/payments/payments/test-card-details/) on the Plans page. The plan should change after Checkout verify.
2. Webhooks need a public URL (for example an ngrok tunnel to `localhost:3000/payments/webhook`) with the `payment.captured` event and your webhook secret.

## Questions to answer in your own words

1. Before this phase, any logged-in user could call `POST /subscription/upgrade/pro`. Hiding the button wouldn't have fixed it. Why? What is the general rule?
2. The browser could send `POST /payments/verify` with any ids. Explain exactly why it can't produce a valid `razorpay_signature` for a payment that never happened. What single leak would break this?
3. Why must the webhook signature be checked on the raw body and not on `JSON.stringify(req.body)`? Give a concrete byte difference that would break it.
4. Razorpay retries a webhook if it doesn't get a 2xx. Why does the endpoint answer 200 for events it ignores, and 401 only for a bad signature? What would happen if it answered 500 for unknown orders?
5. Walk through the webhook and the Checkout verify arriving at the same moment for one order. Which line makes sure only one upgrades the plan? Why is "read the status, then update" without the `status: 'CREATED'` condition not enough?
6. `safeEqual` uses `timingSafeEqual` instead of `===`. Describe the timing attack it prevents. Why must it check the lengths first?
7. The amount check compares the paid amount with the stored price. Which attack does that stop? Why is the price taken from server config and never from the request?

## Try it yourself

- `curl -X POST localhost:3000/subscription/upgrade/pro` and see 404
- Run `npx jest --config ./test/jest-e2e.json payments` and read the test names
- With test keys in `.env`, buy Starter with a test card and watch the badge change
