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
