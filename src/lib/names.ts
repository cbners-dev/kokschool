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

/** Salutations offered when recording how a parent or staff member is addressed. */
export const SALUTATION_OPTIONS = [
  'Mr.',
  'Mrs.',
  'Miss',
  'Ms.',
  'Dr.',
  'Prof.',
  'Rev.',
  'Pastor',
  'Engr.',
  'Chief',
  'Alhaji',
  'Alhaja',
  'Mr. & Mrs.',
] as const;

const SALUTATION_CANONICAL: Record<string, string> = {
  mr: 'Mr.',
  mrs: 'Mrs.',
  miss: 'Miss',
  ms: 'Ms.',
  dr: 'Dr.',
  prof: 'Prof.',
  professor: 'Prof.',
  rev: 'Rev.',
  pastor: 'Pastor',
  engr: 'Engr.',
  chief: 'Chief',
  alhaji: 'Alhaji',
  alhaja: 'Alhaja',
  'mr & mrs': 'Mr. & Mrs.',
};

/** Normalise a typed or selected salutation ("mrs" -> "Mrs."). Unknown values
 *  are kept as typed so schools can use local titles too. */
export function normaliseSalutation(value: string | null | undefined): string {
  const raw = (value ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) return '';
  const key = raw
    .toLowerCase()
    .replace(/\band\b/g, '&')
    .replace(/\./g, '')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s+/g, ' ')
    .trim();
  return SALUTATION_CANONICAL[key] ?? raw;
}

function isTitleToken(token: string): boolean {
  const cleaned = token.replace(/[().,]/g, '').toLowerCase();
  return cleaned === '&' || TITLES.has(cleaned);
}

/**
 * Returns the leading honorific phrase embedded in a name.
 * "Dr. (Mrs.) Elizabeth Ogunleye" -> "Dr. (Mrs.)"
 * "Mr. & Mrs. Ibrahim" -> "Mr. & Mrs."
 * "Adaeze Okafor" -> ""
 */
export function embeddedTitleOf(name: string): string {
  const tokens = name.trim().split(/\s+/).filter(Boolean);
  const found: string[] = [];
  for (const token of tokens) {
    if (!isTitleToken(token)) break;
    found.push(token);
  }
  return found.join(' ');
}

/**
 * Returns a person's surname (the last name part), skipping honorifics.
 * "Mrs. Folake Adeyemi" -> "Adeyemi"
 * "Dr. (Mrs.) Elizabeth Ogunleye" -> "Ogunleye"
 * "Mr. & Mrs. Ibrahim" -> "Ibrahim"
 */
export function surnameOf(name: string): string {
  const tokens = name
    .replace(/,/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const rest = tokens.filter((token) => {
    const cleaned = token.replace(/[().,]/g, '').toLowerCase();
    return cleaned && cleaned !== '&' && !TITLES.has(cleaned);
  });
  return rest[rest.length - 1] ?? tokens[tokens.length - 1] ?? '';
}

/**
 * Formal address using the recorded title (salutation) and surname.
 * "Mrs. Folake Adeyemi" with title "Mrs." -> "Mrs. Adeyemi"
 * "Mr. Daniel Mbah" with no separate title -> "Mr. Mbah"
 */
export function addressedName(name: string, salutation?: string | null): string {
  const title = normaliseSalutation(salutation) || embeddedTitleOf(name);
  const surname = surnameOf(name);
  if (title && surname) return `${title} ${surname}`;
  return name.trim();
}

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
  return embeddedTitleOf(name);
}
