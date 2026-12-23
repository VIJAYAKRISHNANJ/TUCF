import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { PlanBadge } from '../plans/PlanBadge';
import { ThemeToggle } from './ThemeToggle';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive
      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const links = user
    ? [
        { to: '/jobs', label: 'Jobs' },
        { to: '/saved', label: 'Saved' },
        { to: '/applied', label: 'Applied' },
        { to: '/resumes', label: 'Resumes' },
        { to: '/dashboard', label: 'Dashboard' },
      ]
    : [
        { to: '/jobs', label: 'Jobs' },
        { to: '/pricing', label: 'Plans' },
      ];

  return (
    <header className="border-b border-slate-200 dark:border-slate-800">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-1 overflow-x-auto px-4">
        <NavLink to="/" className="mr-3 text-lg font-bold text-indigo-600 dark:text-indigo-400">
          TUCF
        </NavLink>
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} className={linkClass}>
            {link.label}
          </NavLink>
        ))}
        <div className="ml-auto flex items-center gap-1">
          {user ? (
            <>
              <PlanBadge />
              <span className="hidden px-2 text-sm text-slate-500 sm:inline">{user.name}</span>
              <button
                type="button"
                onClick={() => {
                  navigate('/'); // leave protected pages first
                  logout();
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                Log in
              </NavLink>
              <NavLink
                to="/register"
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                Sign up
              </NavLink>
            </>
          )}
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
