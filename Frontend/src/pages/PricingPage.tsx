import { Check, Minus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { Role } from '../auth/types';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf } from '../lib/errors';
import { formatPrice, PaymentCancelled } from '../plans/checkout';
import { hasPlan, PLAN_LABEL, PLAN_ROWS } from '../plans/plans';
import { useSubscription } from '../plans/useSubscription';

const PLANS: Role[] = ['FREE', 'STARTER', 'PRO'];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check size={18} className="mx-auto text-emerald-600" aria-label="Included" />;
  if (value === false) return <Minus size={18} className="mx-auto text-slate-400" aria-label="Not included" />;
  return <span>{value}</span>;
}

export function PricingPage() {
  const { status: authStatus } = useAuth();
  const { status, plan, upgrade } = useSubscription();
  const [busy, setBusy] = useState<Role | null>(null);
  const [message, setMessage] = useState<{ tone: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [prices, setPrices] = useState<{ currency: string; STARTER: number; PRO: number } | null>(null);

  useEffect(() => {
    api
      .get<{ currency: string; STARTER: number; PRO: number }>('/payments/prices')
      .then((res) => setPrices(res.data))
      .catch(() => setPrices(null)); // the table still works without prices
  }, []);

  async function onUpgrade(target: 'STARTER' | 'PRO') {
    setBusy(target);
    setMessage(null);
    try {
      await upgrade(target);
      setMessage({ tone: 'success', text: `You are now on ${PLAN_LABEL[target]} for 30 days.` });
    } catch (error) {
      if (error instanceof PaymentCancelled) setMessage({ tone: 'info', text: 'Payment cancelled. Nothing was charged.' });
      else setMessage({ tone: 'error', text: messageOf(error, error instanceof Error ? error.message : undefined) });
    } finally {
      setBusy(null);
    }
  }

  // A trial user is FREE in the database, so they can still buy Starter.
  const paidRole = status && !status.isTrial && status.isActive ? status.role : 'FREE';

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Plans</h1>
        <p className="text-slate-500">
          Plans last 30 days. You pay in Razorpay's secure window (test mode: no real money); your plan changes once the payment is confirmed.
        </p>
      </div>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="p-3 text-left font-medium text-slate-500">Feature</th>
              {PLANS.map((p) => (
                <th key={p} className="p-3 text-center">
                  <div className="text-base font-semibold">{PLAN_LABEL[p]}</div>
                  <div className="text-xs font-normal text-slate-500">
                    {p === 'FREE' ? 'Free' : prices ? `${formatPrice(prices[p], prices.currency)} / 30 days` : ''}
                  </div>
                  {authStatus === 'authenticated' && plan === p && (
                    <div className="text-xs font-normal text-emerald-600">{status?.isTrial ? 'Your trial' : 'Your plan'}</div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map((row) => (
              <tr key={row.label} className="border-t border-slate-200 dark:border-slate-800">
                <td className="p-3">{row.label}</td>
                {PLANS.map((p) => (
                  <td key={p} className="p-3 text-center">
                    <Cell value={row.values[p]} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-slate-200 dark:border-slate-800">
              <td className="p-3" />
              <td className="p-3" />
              {(['STARTER', 'PRO'] as const).map((p) => (
                <td key={p} className="p-3 text-center">
                  {authStatus !== 'authenticated' ? (
                    <Link to="/register" className="text-indigo-600 hover:underline dark:text-indigo-400">
                      Sign up
                    </Link>
                  ) : hasPlan(paidRole, p) ? (
                    <span className="text-xs text-slate-500">{paidRole === p ? 'Current plan' : 'Included'}</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => onUpgrade(p)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      {busy === p ? 'Opening payment…' : `Upgrade to ${PLAN_LABEL[p]}`}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
