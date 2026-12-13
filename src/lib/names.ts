const TITLES = new Set([
  'mr',
  'mrs',
  'miss',
  'ms',
  'dr',
  'prof',
  'professor',
  'sir',
  'madam',
  'chief',
  'engr',
  'rev',
  'pastor',
  'hon',
]);

/**
 * Returns a person's first name, skipping common honorifics/titles.
 * "Mrs. Adaeze Okafor" -> "Adaeze", "Mr. & Mrs. Ibrahim" -> "Ibrahim".
 */
export function firstNameOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part && part !== '&');

  const found = parts.find(
    (part) => !TITLES.has(part.replace(/[.,]/g, '').toLowerCase()),
  );

  return found ?? parts[0] ?? '';
}

/**
 * Returns the leading honorific for a name, if present.
 * "Mrs. Adaeze Okafor" -> "Mrs.", "Adaeze Okafor" -> "".
 */
export function honorificOf(name: string): string {
  const first = name.trim().split(/\s+/).filter(Boolean)[0] ?? '';
  const normalized = first.replace(/[.,]/g, '').toLowerCase();
  return TITLES.has(normalized) ? first : '';
}
