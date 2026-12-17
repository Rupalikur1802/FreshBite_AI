import { Loader2 } from 'lucide-react';

export default function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin ${className}`} aria-label="Loading" />;
}

export function FullPageSpinner() {
  return (
    <div className="flex justify-center py-24 text-brand-600">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
