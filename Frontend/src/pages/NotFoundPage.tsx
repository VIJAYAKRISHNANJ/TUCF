import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link to="/" className="text-indigo-600 hover:underline dark:text-indigo-400">
        Back to the home page
      </Link>
    </section>
  );
}
