import { useEffect, useState } from 'react';
import { getGroceryMeta } from '../api/groceries.js';

// { categories: [{value,label}], units: [...], categoryLabel(value) }
export function useGroceryMeta() {
  const [meta, setMeta] = useState({ categories: [], units: [] });

  useEffect(() => {
    let alive = true;
    getGroceryMeta()
      .then((m) => alive && setMeta(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const categoryLabel = (value) => meta.categories.find((c) => c.value === value)?.label ?? value;
  return { ...meta, categoryLabel };
}
