import { Bookmark, CalendarDays, FileText, Lock, Map, Send, Sparkles, User } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf } from '../lib/errors';
import { FEATURES, hasPlan, PLAN_LABEL, type FeatureKey } from '../plans/plans';
import { useSubscription } from '../plans/useSubscription';

/** What GET /dashboard returns in `data`. */
export type DashboardData = {
  userName: string;
  plan: 'FREE' | 'STARTER' | 'PRO';
  isTrial: boolean;
  daysLeft: number;
  jobsSaved: number;
  jobsApplied: number;
  appliedLast7Days: number;
  topCompanies: { company: string; applications: number }[];
  recentApplications: { jobId: string; title: string; company: string; appliedAt: string }[];
  /** Latest ATS analysis; null before the first one. */
  atsScore: number | null;
  portfolioViews: number;
  roadmapProgress: number;
};

function StatCard({ label, value, icon, to }: { label: string; value: ReactNode; icon: ReactNode; to?: string }) {
  const body = (
    <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        {icon} {label}
      </div>
      <div className="text-3xl font-bold">{value}</div>
    </div>
  );
  return to ? (
    <Link to={to} className="block hover:opacity-80">
      {body}
    </Link>
  ) : (
    body
  );
}

const TOOLS: { feature: FeatureKey; to: string; icon: ReactNode }[] = [
  { feature: 'ats', to: '/ats', icon: <Sparkles size={18} aria-hidden /> },
  { feature: 'portfolio', to: '/portfolio', icon: <User size={18} aria-hidden /> },
  { feature: 'roadmaps', to: '/roadmaps', icon: <Map size={18} aria-hidden /> },
];

export function DashboardPage() {
  const { plan } = useSubscription();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ data: DashboardData }>('/dashboard')
      .then((res) => setData(res.data.data))
      .catch((e: unknown) => setError(messageOf(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <p className="text-slate-500">Loading your dashboard…</p>;

  const full = data.plan !== 'FREE';

  return (
    <section className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Hi, {data.userName}</h1>
        <p className="text-slate-500">
          {full
            ? `${PLAN_LABEL[data.plan]}${data.isTrial ? ' trial' : ''} · ${data.daysLeft} ${data.daysLeft === 1 ? 'day' : 'days'} left`
            : 'Free plan'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Saved jobs" value={data.jobsSaved} icon={<Bookmark size={16} aria-hidden />} to="/saved" />
        <StatCard label="Applied" value={data.jobsApplied} icon={<Send size={16} aria-hidden />} to="/applied" />
        <StatCard
          label="Applied in the last 7 days"
          value={data.appliedLast7Days}
          icon={<CalendarDays size={16} aria-hidden />}
        />
      </div>

      {full && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Latest ATS score"
            value={data.atsScore ?? '—'}
            icon={<Sparkles size={16} aria-hidden />}
            to="/ats"
          />
          <StatCard
            label="Portfolio views"
            value={data.portfolioViews}
            icon={<User size={16} aria-hidden />}
            to="/portfolio"
          />
          <StatCard
            label="Roadmap progress"
            value={`${data.roadmapProgress}%`}
            icon={<Map size={16} aria-hidden />}
            to="/roadmaps"
          />
        </div>
      )}

      {full ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Recent applications</h2>
            {data.recentApplications.length === 0 ? (
              <p className="text-sm text-slate-500">
                No applications yet.{' '}
                <Link to="/jobs" className="text-indigo-600 hover:underline dark:text-indigo-400">
                  Find jobs
                </Link>
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {data.recentApplications.map((a) => (
                  <li key={a.jobId} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{a.title}</span> · {a.company}
                    </span>
                    <span className="shrink-0 text-slate-500">{new Date(a.appliedAt).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Where you applied most</h2>
            {data.topCompanies.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.topCompanies.map((c) => (
                  <li key={c.company} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900">
                    <span>{c.company}</span>
                    <span className="font-semibold">{c.applications}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <Alert tone="info">
          Recent applications and more appear on Starter and Pro.{' '}
          <Link to="/pricing" className="font-medium underline">
            See plans
          </Link>
        </Alert>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Tools</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {TOOLS.map(({ feature, to, icon }) => {
            const locked = !hasPlan(plan, FEATURES[feature].plan);
            return (
              <Link
                key={feature}
                to={locked ? '/pricing' : to}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                <span className="flex items-center gap-2 font-medium">
                  {icon} {FEATURES[feature].label}
                </span>
                {locked && <Lock size={16} className="text-amber-600" aria-label="Locked" />}
              </Link>
            );
          })}
          <Link
            to="/resumes"
            className="flex items-center gap-2 rounded-xl border border-slate-200 p-4 font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            <FileText size={18} aria-hidden /> Resume builder
          </Link>
        </div>
      </div>
    </section>
  );
}
