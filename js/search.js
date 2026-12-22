// ---------- Text search (no DOM) ----------
// Ignores case and accents, so "cientifico" finds "Científico".
export function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Items where every word of the query appears in some field. The first field is the
// name: items whose name matches come before the rest.
export function search(items, query, fieldsOf) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  const byName = [];
  const rest = [];
  for (const item of items) {
    const [name, ...others] = fieldsOf(item).map(normalize);
    if (words.every(w => name.includes(w))) byName.push(item);
    else if (words.every(w => name.includes(w) || others.some(f => f.includes(w)))) rest.push(item);
  }
  return [...byName, ...rest];
}
