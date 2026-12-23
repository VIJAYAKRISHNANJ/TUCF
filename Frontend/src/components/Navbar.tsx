import { NavLink } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';

const links = [
  { to: '/jobs', label: 'Jobs' },
  { to: '/dashboard', label: 'Dashboard' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive
      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
  }`;

export function Navbar() {
  return (
    <header className="border-b border-slate-200 dark:border-slate-800">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <NavLink to="/" className="mr-4 text-lg font-bold text-indigo-600 dark:text-indigo-400">
          TUCF
        </NavLink>
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} className={linkClass}>
            {link.label}
          </NavLink>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <NavLink to="/login" className={linkClass}>
            Log in
          </NavLink>
          <NavLink
            to="/register"
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Sign up
          </NavLink>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
