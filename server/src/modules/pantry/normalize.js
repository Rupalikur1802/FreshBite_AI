// Words that end in "s" but are already singular (or should be left alone).
const KEEP = new Set(['hummus', 'asparagus', 'couscous', 'molasses', 'swiss', 'grass', 'glass', 'chips', 'oats', 'peas', 'lentils', 'noodles', 'cress', 'citrus', 'octopus', 'series', 'species']);

function singular(word) {
  if (word.length <= 3 || KEEP.has(word)) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`; // berries → berry
  if (word.endsWith('oes')) return word.slice(0, -2); // tomatoes → tomato
  if (/(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2); // peaches → peach
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word;
  if (word.endsWith('s')) return word.slice(0, -1); // onions → onion
  return word;
}

/**
 * "  Cherry   Tomatoes " → "cherry tomato". Used for matching and search.
 * Only the last word is singularised ("green beans" → "green bean").
 */
export function normalizeName(name) {
  const words = String(name ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  words[words.length - 1] = singular(words[words.length - 1]);
  return words.join(' ');
}
