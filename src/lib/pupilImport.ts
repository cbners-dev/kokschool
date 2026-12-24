/**
 * Pupil register parsing for the student directory's PDF import.
 *
 * The parser works on positioned text items extracted from a PDF page, so it
 * can rebuild table rows from column headers and coordinates without relying
 * on brittle line-by-line text extraction.
 */

export type PdfTextItem = {
  str: string;
  x: number;
  y: number;
  fontSize: number;
  page?: number;
};

export type PupilGender = '' | 'Male' | 'Female';

export type PupilDivisionHint = '' | 'NURSERY_PRIMARY' | 'HIGH_SCHOOL';

export interface ParsedPupil {
  row: number;
  serial: string;
  surname: string;
  otherNames: string;
  firstName: string;
  middleName: string;
  gender: PupilGender;
  rawGender: string;
  dateOfBirth: string;
  rawDateOfBirth: string;
  address: string;
  phone: string;
  notes: string[];
}

export interface PupilRegisterParseResult {
  title: string;
  classNameHint: string;
  divisionHint: PupilDivisionHint;
  pupils: ParsedPupil[];
  warnings: string[];
}

type ColumnKey = 'sn' | 'surname' | 'otherNames' | 'dob' | 'sex' | 'address' | 'phone' | 'unknown';

type Column = { key: ColumnKey; x: number };

type Chunk = { text: string; x: number; y: number; width: number };

type Line = { y: number; chunks: Chunk[] };

const HIGH_SCHOOL_CLASSES = new Set([
  'JSS 1',
  'JSS 2',
  'JSS 3',
  'SSS 1',
  'SSS 2',
  'SSS 3',
]);

const CLASS_HINTS: Array<{ pattern: RegExp; className: string }> = [
  { pattern: /\bK\s*I\s*N\s*D\s*E\s*R\s*G\s*A\s*R\s*T\s*E\s*N\b|\bK\s*G(\s*[\s.-]*\s*[12])?\b/i, className: 'Kindergarten' },
  { pattern: /\bN\s*U\s*R\s*S\s*E\s*R\s*Y\s*1\b/i, className: 'Nursery 1' },
  { pattern: /\bN\s*U\s*R\s*S\s*E\s*R\s*Y\s*2\b/i, className: 'Nursery 2' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*1\b|\bP\s*R\s*Y\s*1\b/i, className: 'Primary 1' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*2\b|\bP\s*R\s*Y\s*2\b/i, className: 'Primary 2' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*3\b|\bP\s*R\s*Y\s*3\b/i, className: 'Primary 3' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*4\b|\bP\s*R\s*Y\s*4\b/i, className: 'Primary 4' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*5\b|\bP\s*R\s*Y\s*5\b/i, className: 'Primary 5' },
  { pattern: /\bP\s*R\s*I\s*M\s*A\s*R\s*Y\s*6\b|\bP\s*R\s*Y\s*6\b/i, className: 'Primary 6' },
  { pattern: /\bJ\s*S\s*S\s*1\b/i, className: 'JSS 1' },
  { pattern: /\bJ\s*S\s*S\s*2\b/i, className: 'JSS 2' },
  { pattern: /\bJ\s*S\s*S\s*3\b/i, className: 'JSS 3' },
  { pattern: /\bS\s*S\s*S\s*1\b/i, className: 'SSS 1' },
  { pattern: /\bS\s*S\s*S\s*2\b/i, className: 'SSS 2' },
  { pattern: /\bS\s*S\s*S\s*3\b/i, className: 'SSS 3' },
];

function cleanCell(value: string): string {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  // Em dashes, en dashes and lone hyphens are used for blank cells in the
  // exported register. Real hyphenated names keep their inner hyphen.
  if (/^[—–\-_]+$/.test(trimmed)) return '';
  return trimmed;
}

function headerKey(text: string): ColumnKey | null {
  const value = cleanCell(text).toLowerCase();
  if (!value) return null;
  if (/^s\s*\/?\s*n\.?$/.test(value) || /^(serial(?:\s*(?:no|number))?|no\.?|number)$/.test(value)) return 'sn';
  if (/\bsurname\b|\blast name\b|\bfamily name\b/.test(value)) return 'surname';
  if (/other\s*names?|first\s*names?|given\s*names?|middle\s*names?/.test(value)) return 'otherNames';
  if (/date\s*of\s*birth|\bd\.?o\.?b\.?\b|birth\s*date/.test(value)) return 'dob';
  if (/\b(sex|gender)\b/.test(value)) return 'sex';
  if (/address|residence/.test(value)) return 'address';
  if (/phone|telephone|mobile|contact/.test(value)) return 'phone';
  return null;
}

function buildLines(items: PdfTextItem[]): Line[] {
  const sorted = items
    .filter((item) => item.str.trim().length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const rawLines: Array<{ y: number; items: PdfTextItem[] }> = [];
  for (const item of sorted) {
    const line = rawLines.find((candidate) => Math.abs(candidate.y - item.y) <= 3);
    if (line) line.items.push(item);
    else rawLines.push({ y: item.y, items: [item] });
  }

  return rawLines
    .sort((a, b) => b.y - a.y)
    .map((line) => {
      const chunks: Chunk[] = [];
      for (const item of [...line.items].sort((a, b) => a.x - b.x)) {
        const text = item.str.replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const fontSize = item.fontSize > 0 ? item.fontSize : 8;
        // Approximate glyph width for merging words that the PDF emitted as
        // separate text runs inside the same table cell.
        const width = Math.max(fontSize, text.length * fontSize * 0.52);
        const previous = chunks[chunks.length - 1];
        if (previous && item.x - (previous.x + previous.width) < 6) {
          previous.text = `${previous.text} ${text}`;
          previous.width = Math.max(previous.width, item.x + width - previous.x);
        } else {
          chunks.push({ text, x: item.x, y: item.y, width });
        }
      }
      return { y: line.y, chunks };
    })
    .filter((line) => line.chunks.length > 0);
}

function inferClassHint(heading: string): string {
  const match = CLASS_HINTS.find((hint) => hint.pattern.test(heading));
  return match?.className ?? '';
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function cleanName(value: string): string {
  return cleanCell(value);
}

function splitOtherNames(otherNames: string): { firstName: string; middleName: string } {
  const parts = cleanName(otherNames).split(' ').filter(Boolean);
  return {
    firstName: parts[0] ?? '',
    middleName: parts.slice(1).join(' '),
  };
}

function parseGender(raw: string): PupilGender {
  const value = cleanCell(raw).toLowerCase();
  if (value === 'm' || value === 'male' || value === 'boy') return 'Male';
  if (value === 'f' || value === 'female' || value === 'girl') return 'Female';
  return '';
}

export function parsePupilDate(raw: string): { iso: string; repairedFrom: string | null } {
  const original = raw.trim();
  if (!original || /^[—–\-_]+$/.test(original)) return { iso: '', repairedFrom: null };

  let normalized = original.replace(/\s+/g, '');
  let repairedFrom: string | null = null;
  // A stray 'q' (or Q) in the day part is a common typo in exported registers,
  // e.g. "q4:03:2023" for "04:03:2023". Repair only this unambiguous case.
  if (/^[qQ](?=\d)/.test(normalized)) {
    normalized = `0${normalized.slice(1)}`;
    repairedFrom = original;
  }

  const match = /^(\d{1,2})[:/.;-](\d{1,2})[:/.;-](\d{2,4})$/.exec(normalized);
  if (!match) return { iso: '', repairedFrom: null };

  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = Number(match[3]);
  if (match[3].length === 2) year += 2000;
  else if (match[3].length !== 4) return { iso: '', repairedFrom: null };

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { iso: '', repairedFrom: null };
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { iso: '', repairedFrom: null };
  }

  return {
    iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    repairedFrom,
  };
}

function formatDateForNote(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function parsePage(items: PdfTextItem[]): {
  title: string;
  classNameHint: string;
  divisionHint: PupilDivisionHint;
  pupils: ParsedPupil[];
  warnings: string[];
} {
  const lines = buildLines(items);
  let headerIndex = -1;
  let columns: Column[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const keys = lines[index].chunks.map((chunk) => headerKey(chunk.text));
    const recognised = keys.filter((key): key is ColumnKey => Boolean(key));
    const looksLikeHeader =
      recognised.includes('surname') &&
      recognised.length >= 4 &&
      (recognised.includes('dob') || recognised.includes('sex') || recognised.includes('otherNames'));
    if (looksLikeHeader) {
      headerIndex = index;
      columns = lines[index].chunks.map((chunk, chunkIndex) => ({
        key: keys[chunkIndex] ?? 'unknown',
        x: chunk.x,
      }));
      break;
    }
  }

  if (headerIndex < 0 || columns.length === 0) {
    return {
      title: '',
      classNameHint: '',
      divisionHint: '',
      pupils: [],
      warnings: [
        'No pupil register table header was found. Expected a table with columns such as Surname, Other Name(s), Date of Birth, Sex, Address and Phone Number.',
      ],
    };
  }

  const headingLines = lines
    .slice(0, headerIndex)
    .map((line) => line.chunks.map((chunk) => chunk.text).join(' ').trim())
    .filter(Boolean);
  const heading = headingLines.join(' ');
  const title = headingLines[0] ?? '';
  const classNameHint = inferClassHint(heading);
  const divisionHint: PupilDivisionHint = classNameHint
    ? HIGH_SCHOOL_CLASSES.has(classNameHint)
      ? 'HIGH_SCHOOL'
      : 'NURSERY_PRIMARY'
    : '';

  const dataLines = lines.slice(headerIndex + 1);
  const columnCount = columns.length;

  // Data cells are left-aligned in this register format. Complete rows give
  // the x position of each column; midpoints between those starts let us map
  // partial or wrapped rows without relying on header centring.
  const xSamples: number[][] = columns.map(() => []);
  for (const line of dataLines) {
    if (line.chunks.length !== columnCount) continue;
    line.chunks.forEach((chunk, index) => xSamples[index].push(chunk.x));
  }
  const columnStarts = columns.map((column, index) =>
    xSamples[index].length ? median(xSamples[index]) : column.x,
  );
  const boundaries: number[] = [];
  for (let index = 1; index < columnCount; index += 1) {
    boundaries.push((columnStarts[index - 1] + columnStarts[index]) / 2);
  }
  const columnForX = (x: number): number => {
    for (let index = 0; index < boundaries.length; index += 1) {
      if (x < boundaries[index]) return index;
    }
    return columnCount - 1;
  };

  const rowValues: string[][] = [];
  let currentRow: string[] | null = null;

  for (const line of dataLines) {
    const chunks = line.chunks;
    if (chunks.length === 0) continue;

    const headerKeys = chunks.map((chunk) => headerKey(chunk.text));
    const headerMatches = headerKeys.filter(Boolean).length;
    const firstIsSerial = /^\d{1,4}$/.test(chunks[0].text);
    if (headerMatches >= Math.max(3, Math.ceil(columnCount / 2)) && !firstIsSerial) {
      // Repeated table header on a later page.
      continue;
    }

    let startsRow = false;
    let assigned: Array<{ index: number; text: string }>;
    if (chunks.length === columnCount) {
      assigned = chunks.map((chunk, index) => ({ index, text: chunk.text }));
      startsRow = true;
    } else {
      assigned = chunks.map((chunk) => ({ index: columnForX(chunk.x), text: chunk.text }));
      const first = assigned[0];
      const serialColumn = columns.findIndex((column) => column.key === 'sn');
      const firstInSerialColumn = serialColumn >= 0 ? first.index === serialColumn : first.index === 0;
      // A continuation line (wrapped address or names) must append to the
      // previous pupil rather than starting a new row.
      startsRow = Boolean((firstIsSerial && firstInSerialColumn) || !currentRow);
    }

    if (startsRow || !currentRow) {
      currentRow = Array.from({ length: columnCount }, () => '');
      rowValues.push(currentRow);
    }
    for (const { index, text } of assigned) {
      const value = text.replace(/\s+/g, ' ').trim();
      if (!value) continue;
      currentRow[index] = currentRow[index] ? `${currentRow[index]} ${value}` : value;
    }
  }

  const columnIndex = (key: ColumnKey) => columns.findIndex((column) => column.key === key);
  const cell = (row: string[], key: ColumnKey) => {
    const index = columnIndex(key);
    return index >= 0 ? cleanCell(row[index] ?? '') : '';
  };

  const pupils: ParsedPupil[] = [];
  const warnings: string[] = [];

  for (const row of rowValues) {
    const serial = cell(row, 'sn');
    const surname = cell(row, 'surname');
    const otherNames = cleanCell(cell(row, 'otherNames'));
    const rawDateOfBirth = cell(row, 'dob');
    const rawGender = cell(row, 'sex');
    const address = cleanCell(cell(row, 'address'));
    const phone = cleanCell(cell(row, 'phone')).replace(/\s+/g, ' ');

    if (!surname && !otherNames && !rawDateOfBirth && !address && !phone) continue;

    const { firstName, middleName } = splitOtherNames(otherNames);
    const gender = parseGender(rawGender);
    const parsedDate = parsePupilDate(rawDateOfBirth);
    const notes: string[] = [];

    if (parsedDate.repairedFrom && parsedDate.iso) {
      notes.push(
        `Date of birth corrected from "${parsedDate.repairedFrom}" to ${formatDateForNote(parsedDate.iso)}.`,
      );
    } else if (rawDateOfBirth && !parsedDate.iso) {
      notes.push(`Date of birth "${rawDateOfBirth}" could not be read.`);
    } else if (!rawDateOfBirth) {
      notes.push('Date of birth is missing in the PDF.');
    }
    if (!phone) notes.push('Phone number is missing in the PDF.');
    if (!surname) notes.push('Surname is missing in the PDF.');
    if (!firstName) notes.push('First name is missing in the PDF.');
    if (!gender) notes.push(rawGender ? `Sex "${rawGender}" was not recognised.` : 'Sex is missing in the PDF.');

    pupils.push({
      row: pupils.length + 1,
      serial: serial || String(pupils.length + 1),
      surname,
      otherNames,
      firstName,
      middleName,
      gender,
      rawGender,
      dateOfBirth: parsedDate.iso,
      rawDateOfBirth,
      address,
      phone,
      notes,
    });
  }

  if (pupils.length === 0) {
    warnings.push('The table header was found, but no pupil rows could be read below it.');
  }

  return { title, classNameHint, divisionHint, pupils, warnings };
}

export function parsePupilRegisterPages(pages: PdfTextItem[][]): PupilRegisterParseResult {
  const pupils: ParsedPupil[] = [];
  const warnings: string[] = [];
  let title = '';
  let classNameHint = '';
  let divisionHint: PupilDivisionHint = '';

  pages.forEach((items, pageIndex) => {
    const parsed = parsePage(items);
    if (pageIndex === 0) {
      title = parsed.title;
      classNameHint = parsed.classNameHint;
      divisionHint = parsed.divisionHint;
    }
    warnings.push(...parsed.warnings.map((warning) => `Page ${pageIndex + 1}: ${warning}`));
    for (const pupil of parsed.pupils) {
      pupils.push({ ...pupil, row: pupils.length + 1 });
    }
  });

  const result = { title, classNameHint, divisionHint, pupils, warnings };
  if (pupils.length > 0 && !classNameHint) {
    result.warnings = [
      'The class could not be matched from the PDF title. Choose the class to import these pupils into.',
      ...warnings,
    ];
  }
  return result;
}

/** Returns a usable ISO date, accepting only a strict YYYY-MM-DD calendar date. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
