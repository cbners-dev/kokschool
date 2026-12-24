import { constants as zlibConstants, inflateSync } from 'node:zlib';
import {
  parsePupilRegisterPages,
  type PdfTextItem,
  type PupilRegisterParseResult,
} from './pupilImport.js';

/**
 * Dependency-free PDF text extraction for pupil registers exported as simple
 * text tables (ReportLab / PDF 1.4 style with FlateDecode or ASCII85+Flate
 * content streams). It reads text-showing operators together with the current
 * transformation matrix so table rows can be reconstructed by coordinates.
 */

type PdfObject = { dict: string; stream: Buffer | null };
type Matrix = [number, number, number, number, number, number];
type Operand =
  | number
  | { kind: 'name'; name: string }
  | { kind: 'string'; bytes: Buffer }
  | Operand[];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m1: Matrix, m2: Matrix): Matrix {
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ];
}

function transform(matrix: Matrix, x: number, y: number): [number, number] {
  return [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]];
}

function parsePdfObjects(buffer: Buffer): Map<number, PdfObject> {
  const raw = buffer.toString('latin1');
  const objects = new Map<number, PdfObject>();
  const objectPattern = /(\d+)\s+\d+\s+obj\b/g;
  let match: RegExpExecArray | null;
  while ((match = objectPattern.exec(raw))) {
    const number = Number(match[1]);
    const start = match.index + match[0].length;
    const streamPos = raw.indexOf('stream', start);
    const endObjPos = raw.indexOf('endobj', start);
    const hasStream = streamPos !== -1 && (endObjPos === -1 || streamPos < endObjPos);

    if (!hasStream) {
      const end = endObjPos === -1 ? raw.length : endObjPos;
      objects.set(number, { dict: raw.slice(start, end), stream: null });
      objectPattern.lastIndex = endObjPos === -1 ? raw.length : endObjPos + 6;
      continue;
    }

    const dict = raw.slice(start, streamPos);
    let dataStart = streamPos + 'stream'.length;
    if (raw[dataStart] === '\r') dataStart += 1;
    if (raw[dataStart] === '\n') dataStart += 1;

    const lengthMatch = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
    let dataEnd: number;
    if (lengthMatch) {
      dataEnd = dataStart + Number(lengthMatch[1]);
      const check = raw.indexOf('endstream', dataEnd);
      if (check === -1 || check - dataEnd > 16) {
        const fallback = raw.indexOf('endstream', dataStart);
        dataEnd = fallback === -1 ? dataEnd : fallback;
      }
    } else {
      const endStream = raw.indexOf('endstream', dataStart);
      dataEnd = endStream === -1 ? raw.length : endStream;
    }
    while (dataEnd > dataStart && (raw[dataEnd - 1] === '\n' || raw[dataEnd - 1] === '\r')) dataEnd -= 1;

    const objectEnd = raw.indexOf('endobj', dataEnd);
    objects.set(number, { dict, stream: buffer.subarray(dataStart, dataEnd) });
    objectPattern.lastIndex = objectEnd === -1 ? dataEnd : objectEnd + 6;
  }
  return objects;
}

function decodeAscii85(input: Buffer): Buffer {
  const source = input.toString('latin1');
  const output: number[] = [];
  let tuple = 0;
  let count = 0;

  for (let index = 0; index < source.length; index += 1) {
    const code = source.charCodeAt(index);
    if (code <= 32) continue;
    const ch = source[index];
    if (ch === '~') break;
    if (ch === 'z' && count === 0) {
      output.push(0, 0, 0, 0);
      continue;
    }
    if (code < 33 || code > 117) throw new Error('Invalid ASCII85 stream');
    tuple = (tuple * 85 + (code - 33)) >>> 0;
    count += 1;
    if (count === 5) {
      output.push((tuple >>> 24) & 0xff, (tuple >>> 16) & 0xff, (tuple >>> 8) & 0xff, tuple & 0xff);
      tuple = 0;
      count = 0;
    }
  }

  if (count > 0) {
    for (let pad = count; pad < 5; pad += 1) tuple = (tuple * 85 + 84) >>> 0;
    const bytes = [(tuple >>> 24) & 0xff, (tuple >>> 16) & 0xff, (tuple >>> 8) & 0xff, tuple & 0xff];
    output.push(...bytes.slice(0, count - 1));
  }
  return Buffer.from(output);
}

function decodeStream(object: PdfObject): Buffer | null {
  if (!object.stream) return null;
  const filterMatch = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(object.dict);
  const filters: string[] = [];
  if (filterMatch) {
    for (const name of filterMatch[1].matchAll(/\/(\w+)/g)) filters.push(name[1]);
  }
  let data = object.stream;
  for (const filter of filters) {
    if (filter === 'ASCII85Decode' || filter === 'A85') {
      data = decodeAscii85(data);
    } else if (filter === 'FlateDecode' || filter === 'Fl') {
      // Cap decompressed output so a crafted PDF cannot exhaust server memory.
      const options = { maxOutputLength: 24 * 1024 * 1024 };
      try {
        data = inflateSync(data, options);
      } catch {
        data = inflateSync(data, {
          ...options,
          finishFlush: zlibConstants.Z_SYNC_FLUSH,
        });
      }
    } else {
      return null;
    }
  }
  return data;
}

function looksLikeContentStream(buffer: Buffer): boolean {
  const text = buffer.toString('latin1');
  return /\bBT\b/.test(text) && /\b(Tj|TJ)\b/.test(text);
}

function findPageContentStreams(objects: Map<number, PdfObject>): Buffer[] {
  const pageNumbers: number[] = [];
  for (const [number, object] of objects) {
    if (/\/Type\s*\/Page\b(?!s)/.test(object.dict)) pageNumbers.push(number);
  }
  pageNumbers.sort((a, b) => a - b);

  const streams: Buffer[] = [];
  for (const number of pageNumbers) {
    const dict = objects.get(number)?.dict ?? '';
    const contents = /\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(dict);
    if (!contents) continue;
    const refs = [...contents[1].matchAll(/(\d+)\s+\d+\s+R/g)].map((ref) => Number(ref[1]));
    for (const ref of refs) {
      const object = objects.get(ref);
      if (!object) continue;
      try {
        const decoded = decodeStream(object);
        if (decoded && looksLikeContentStream(decoded)) streams.push(decoded);
      } catch {
        // Skip streams that cannot be decoded; a later object may still work.
      }
    }
  }
  if (streams.length > 0) return streams;

  // Fallback for PDFs without an easily resolved page tree.
  for (const object of objects.values()) {
    if (!object.stream) continue;
    try {
      const decoded = decodeStream(object);
      if (decoded && looksLikeContentStream(decoded)) streams.push(decoded);
    } catch {
      // Ignore non-content objects such as embedded metadata.
    }
  }
  return streams;
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t' || ch === '\f' || ch === '\0';
}

function isDelimiter(ch: string): boolean {
  return ch === '(' || ch === ')' || ch === '<' || ch === '>' || ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === '/' || ch === '%';
}

class ContentScanner {
  position = 0;

  constructor(private readonly source: string) {}

  skipWhitespace() {
    while (this.position < this.source.length) {
      const ch = this.source[this.position];
      if (isWhitespace(ch)) {
        this.position += 1;
      } else if (ch === '%') {
        while (this.position < this.source.length && this.source[this.position] !== '\n' && this.source[this.position] !== '\r') {
          this.position += 1;
        }
      } else {
        break;
      }
    }
  }

  next(): { kind: 'operand'; value: Operand | null } | { kind: 'op'; value: string } | null {
    this.skipWhitespace();
    if (this.position >= this.source.length) return null;
    const ch = this.source[this.position];

    if (ch === '(') return { kind: 'operand', value: { kind: 'string', bytes: this.readLiteral() } };
    if (ch === '<') {
      if (this.source[this.position + 1] === '<') {
        this.position += 2;
        this.skipDictionary();
        return { kind: 'operand', value: null };
      }
      return { kind: 'operand', value: { kind: 'string', bytes: this.readHexString() } };
    }
    if (ch === '[') return { kind: 'operand', value: this.readArray() };
    if (ch === '/') return { kind: 'operand', value: { kind: 'name', name: this.readName() } };
    if (ch === ']' || ch === '>' || ch === ')' || ch === '{' || ch === '}') {
      this.position += 1;
      return null;
    }

    const start = this.position;
    while (this.position < this.source.length) {
      const current = this.source[this.position];
      if (isWhitespace(current) || isDelimiter(current)) break;
      this.position += 1;
    }
    const word = this.source.slice(start, this.position);
    if (!word) {
      this.position += 1;
      return null;
    }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
      return { kind: 'operand', value: Number(word) };
    }
    return { kind: 'op', value: word };
  }

  private readLiteral(): Buffer {
    this.position += 1; // opening '('
    const bytes: number[] = [];
    let depth = 1;
    while (this.position < this.source.length) {
      const ch = this.source[this.position];
      this.position += 1;
      if (ch === '\\') {
        if (this.position >= this.source.length) break;
        const escaped = this.source[this.position];
        this.position += 1;
        if (escaped === 'n') bytes.push(10);
        else if (escaped === 'r') bytes.push(13);
        else if (escaped === 't') bytes.push(9);
        else if (escaped === 'b') bytes.push(8);
        else if (escaped === 'f') bytes.push(12);
        else if (escaped === '(' || escaped === ')' || escaped === '\\') bytes.push(escaped.charCodeAt(0));
        else if (escaped === '\r') {
          if (this.source[this.position] === '\n') this.position += 1;
        } else if (escaped === '\n') {
          // line continuation
        } else if (escaped >= '0' && escaped <= '7') {
          let octal = escaped;
          for (let digits = 0; digits < 2; digits += 1) {
            const next = this.source[this.position];
            if (next && next >= '0' && next <= '7') {
              octal += next;
              this.position += 1;
            } else {
              break;
            }
          }
          bytes.push(Number.parseInt(octal, 8) & 0xff);
        } else {
          bytes.push(escaped.charCodeAt(0) & 0xff);
        }
      } else if (ch === '(') {
        depth += 1;
        bytes.push(40);
      } else if (ch === ')') {
        depth -= 1;
        if (depth === 0) break;
        bytes.push(41);
      } else {
        bytes.push(ch.charCodeAt(0) & 0xff);
      }
    }
    return Buffer.from(bytes);
  }

  private readHexString(): Buffer {
    this.position += 1; // '<'
    let hex = '';
    while (this.position < this.source.length) {
      const ch = this.source[this.position];
      this.position += 1;
      if (ch === '>') break;
      if (/[0-9a-fA-F]/.test(ch)) hex += ch;
    }
    if (hex.length % 2 === 1) hex += '0';
    const bytes: number[] = [];
    for (let index = 0; index < hex.length; index += 2) {
      bytes.push(Number.parseInt(hex.slice(index, index + 2), 16));
    }
    return Buffer.from(bytes);
  }

  private readName(): string {
    this.position += 1; // '/'
    let name = '';
    while (this.position < this.source.length) {
      const ch = this.source[this.position];
      if (isWhitespace(ch) || isDelimiter(ch)) break;
      if (ch === '#') {
        const hex = this.source.slice(this.position + 1, this.position + 3);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          name += String.fromCharCode(Number.parseInt(hex, 16));
          this.position += 3;
          continue;
        }
      }
      name += ch;
      this.position += 1;
    }
    return name;
  }

  private readArray(): Operand[] {
    this.position += 1; // '['
    const values: Operand[] = [];
    while (this.position < this.source.length) {
      this.skipWhitespace();
      const ch = this.source[this.position];
      if (ch === ']') {
        this.position += 1;
        break;
      }
      if (ch === '(') {
        values.push({ kind: 'string', bytes: this.readLiteral() });
        continue;
      }
      if (ch === '<') {
        values.push({ kind: 'string', bytes: this.readHexString() });
        continue;
      }
      if (ch === '/') {
        values.push({ kind: 'name', name: this.readName() });
        continue;
      }
      if (ch === '[') {
        values.push(this.readArray());
        continue;
      }
      const start = this.position;
      while (this.position < this.source.length) {
        const current = this.source[this.position];
        if (isWhitespace(current) || isDelimiter(current)) break;
        this.position += 1;
      }
      const word = this.source.slice(start, this.position);
      if (!word) {
        this.position += 1;
        continue;
      }
      if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) values.push(Number(word));
      else values.push({ kind: 'name', name: word });
    }
    return values;
  }

  private skipDictionary() {
    let depth = 1;
    while (this.position < this.source.length && depth > 0) {
      this.skipWhitespace();
      if (this.position >= this.source.length) break;
      const ch = this.source[this.position];
      if (ch === '(') {
        this.readLiteral();
        continue;
      }
      if (ch === '<') {
        if (this.source[this.position + 1] === '<') {
          this.position += 2;
          depth += 1;
        } else {
          this.readHexString();
        }
        continue;
      }
      if (ch === '>') {
        if (this.source[this.position + 1] === '>') {
          this.position += 2;
          depth -= 1;
        } else {
          this.position += 1;
        }
        continue;
      }
      if (ch === '/') {
        this.readName();
        continue;
      }
      this.position += 1;
    }
  }
}

function decodePdfText(bytes: Buffer): string {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  try {
    return new TextDecoder('windows-1252').decode(bytes);
  } catch {
    return bytes.toString('latin1');
  }
}

function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.5;
}

function extractItemsFromContent(source: string, page: number): PdfTextItem[] {
  const scanner = new ContentScanner(source);
  const items: PdfTextItem[] = [];
  const ctmStack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;
  let textMatrix: Matrix = IDENTITY;
  let lineMatrix: Matrix = IDENTITY;
  let leading = 0;
  let fontSize = 10;
  let operands: Operand[] = [];

  const operandNumber = (value: Operand | undefined): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null;

  const recordItem = (bytes: Buffer, matrix: Matrix) => {
    const text = decodePdfText(bytes);
    if (!text.trim()) return;
    const [localX, localY] = transform(matrix, 0, 0);
    const [x, y] = transform(ctm, localX, localY);
    items.push({ str: text, x, y, fontSize, page });
  };

  const showText = (bytes: Buffer) => {
    recordItem(bytes, textMatrix);
    const text = decodePdfText(bytes);
    const advance = estimateTextWidth(text, fontSize);
    textMatrix = multiply([1, 0, 0, 1, advance, 0], textMatrix);
  };

  const showArray = (array: Operand[]) => {
    const startMatrix = textMatrix;
    let combined = '';
    for (const element of array) {
      if (typeof element === 'number') {
        textMatrix = multiply([1, 0, 0, 1, (-element / 1000) * fontSize, 0], textMatrix);
      } else if (element && !Array.isArray(element) && element.kind === 'string') {
        const segment = decodePdfText(element.bytes);
        combined += segment;
        if (segment) {
          textMatrix = multiply([1, 0, 0, 1, estimateTextWidth(segment, fontSize), 0], textMatrix);
        }
      }
    }
    const [localX, localY] = transform(startMatrix, 0, 0);
    const [x, y] = transform(ctm, localX, localY);
    if (combined.trim()) items.push({ str: combined, x, y, fontSize, page });
  };

  while (true) {
    const token = scanner.next();
    if (!token) break;
    if (token.kind === 'operand') {
      if (token.value !== null) operands.push(token.value);
      continue;
    }

    const operator = token.value;
    switch (operator) {
      case 'q':
        ctmStack.push([...ctm] as Matrix);
        break;
      case 'Q':
        ctm = ctmStack.pop() ?? IDENTITY;
        break;
      case 'cm': {
        if (operands.length >= 6) {
          const values = operands.slice(-6).map(operandNumber);
          if (values.every((value) => value !== null)) {
            ctm = multiply(values as Matrix, ctm);
          }
        }
        break;
      }
      case 'BT':
        textMatrix = IDENTITY;
        lineMatrix = IDENTITY;
        break;
      case 'ET':
        break;
      case 'Tf': {
        const size = operandNumber(operands[operands.length - 1]);
        if (size !== null && size > 0) fontSize = size;
        break;
      }
      case 'TL': {
        const value = operandNumber(operands[operands.length - 1]);
        if (value !== null) leading = value;
        break;
      }
      case 'Tm': {
        if (operands.length >= 6) {
          const values = operands.slice(-6).map(operandNumber);
          if (values.every((value) => value !== null)) {
            lineMatrix = values as Matrix;
            textMatrix = [...lineMatrix] as Matrix;
          }
        }
        break;
      }
      case 'Td':
      case 'TD': {
        const tx = operandNumber(operands[operands.length - 2]);
        const ty = operandNumber(operands[operands.length - 1]);
        if (tx !== null && ty !== null) {
          if (operator === 'TD') leading = -ty;
          lineMatrix = multiply([1, 0, 0, 1, tx, ty], lineMatrix);
          textMatrix = [...lineMatrix] as Matrix;
        }
        break;
      }
      case 'T*':
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix);
        textMatrix = [...lineMatrix] as Matrix;
        break;
      case 'Tj': {
        const value = operands[operands.length - 1];
        if (value && !Array.isArray(value) && typeof value === 'object' && value.kind === 'string') {
          showText(value.bytes);
        }
        break;
      }
      case 'TJ': {
        const value = operands[operands.length - 1];
        if (Array.isArray(value)) showArray(value);
        break;
      }
      case "'": {
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix);
        textMatrix = [...lineMatrix] as Matrix;
        const value = operands[operands.length - 1];
        if (value && !Array.isArray(value) && typeof value === 'object' && value.kind === 'string') {
          showText(value.bytes);
        }
        break;
      }
      case '"': {
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix);
        textMatrix = [...lineMatrix] as Matrix;
        const value = operands[operands.length - 1];
        if (value && !Array.isArray(value) && typeof value === 'object' && value.kind === 'string') {
          showText(value.bytes);
        }
        break;
      }
      default:
        break;
    }
    operands = [];
  }

  return items;
}

export function extractPdfTextPages(buffer: Buffer): PdfTextItem[][] {
  if (buffer.length < 8 || buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new Error('The uploaded file is not a valid PDF document.');
  }
  const objects = parsePdfObjects(buffer);
  const streams = findPageContentStreams(objects);
  if (streams.length === 0) {
    throw new Error('No readable text was found in this PDF. Only text-based pupil register PDFs can be imported.');
  }
  const pages = streams
    .map((stream, index) => extractItemsFromContent(stream.toString('latin1'), index + 1))
    .filter((items) => items.length > 0);
  if (pages.length === 0) {
    throw new Error('No readable text was found in this PDF. Only text-based pupil register PDFs can be imported.');
  }
  return pages;
}

export function parsePupilRegisterPdf(buffer: Buffer): PupilRegisterParseResult {
  return parsePupilRegisterPages(extractPdfTextPages(buffer));
}
