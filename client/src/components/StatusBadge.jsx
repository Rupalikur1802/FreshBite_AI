const STYLES = {
  fresh: 'bg-green-100 text-green-700 ring-green-600/20',
  expiring_soon: 'bg-orange-100 text-orange-700 ring-orange-600/20',
  expired: 'bg-red-100 text-red-700 ring-red-600/20',
};

const LABELS = { fresh: 'Fresh', expiring_soon: 'Expiring soon', expired: 'Expired' };

export function expiryText(daysLeft) {
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft === 1) return 'Expires tomorrow';
  if (daysLeft > 1) return `Expires in ${daysLeft} days`;
  if (daysLeft === -1) return 'Expired yesterday';
  return `Expired ${Math.abs(daysLeft)} days ago`;
}

export default function StatusBadge({ expiryStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[expiryStatus]}`}>
      {LABELS[expiryStatus]}
    </span>
  );
}
