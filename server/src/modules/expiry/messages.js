// Reminder text for an item, from its days left.
export function reminderMessage(name, daysLeft) {
  if (daysLeft === 0) return `${name} expires today`;
  if (daysLeft === 1) return `${name} expires tomorrow`;
  if (daysLeft > 1) return `${name} expires in ${daysLeft} days`;
  if (daysLeft === -1) return `${name} expired yesterday`;
  return `${name} expired ${Math.abs(daysLeft)} days ago`;
}
