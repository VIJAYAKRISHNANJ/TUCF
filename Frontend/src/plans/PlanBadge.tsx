import { Link } from 'react-router-dom';
import { daysLeft, PLAN_LABEL } from './plans';
import { useSubscription } from './useSubscription';

/** "Starter trial · 2 days left", "Pro · 30 days left" or "Free · Upgrade". */
export function PlanBadge() {
  const { status } = useSubscription();
  if (!status) return null;

  const left = daysLeft(status.subscriptionEnd);
  const paid = status.plan !== 'FREE';
  const text = paid
    ? `${PLAN_LABEL[status.plan]}${status.isTrial ? ' trial' : ''} · ${left} ${left === 1 ? 'day' : 'days'} left`
    : 'Free · Upgrade';

  return (
    <Link
      to="/pricing"
      data-testid="plan-badge"
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        paid
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
      }`}
    >
      {text}
    </Link>
  );
}
