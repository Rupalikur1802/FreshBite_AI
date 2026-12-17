import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="text-center py-16">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-slate-500">This page does not exist.</p>
      <Link to="/" className="mt-4 inline-block text-brand-600 hover:underline">Go home</Link>
    </section>
  );
}
