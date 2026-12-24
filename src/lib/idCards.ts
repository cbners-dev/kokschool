import qrcode from 'qrcode-generator';
import type { PortalPerson, Student } from '@/store/useDataStore';
import { ROLE_LABELS, type Role } from '@/store/useAuthStore';
import { school } from '@/data/school';

export type IdCardKind = 'student' | 'staff';
export type IdCardSide = 'front' | 'back';

export interface IdCardField {
  label: string;
  value: string;
}

export interface IdCardRecord {
  kind: IdCardKind;
  id: string;
  cardNumber: string;
  fullName: string;
  roleLine: string;
  divisionLabel: string;
  initials: string;
  fields: IdCardField[];
  qrPayload: string;
  session: string;
  /** Extra contact line shown on the back for pupils/staff. */
  contactLine?: string;
}

export const ID_CARD_WIDTH = 1012;
export const ID_CARD_HEIGHT = 638;
export const ID_CARD_ASPECT = ID_CARD_WIDTH / ID_CARD_HEIGHT;

export function initialsFor(name: string): string {
  const parts = name
    .replace(/[^A-Za-z0-9\s.]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((part) => !/^(mr|mrs|ms|dr|miss|prof|rev)\.?$/i.test(part));
  const letters = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '');
  return letters.join('') || 'KOK';
}

/**
 * Build the printable identity-card model for a pupil. The QR payload is a
 * compact, non-secret verification string the school office can scan to match
 * the card with the pupil record.
 */
export function buildStudentIdCard(student: Student, session: string): IdCardRecord {
  const name = `${student.firstName} ${student.surname}`;
  const divisionLabel =
    student.division === 'NURSERY_PRIMARY' ? 'Nursery & Primary School' : 'International High School';
  const fields: IdCardField[] = [
    { label: 'Admission No', value: student.admissionNo },
    { label: 'Class', value: student.className },
    { label: 'Division', value: divisionLabel },
    { label: 'Session', value: session },
  ];
  return {
    kind: 'student',
    id: student.id,
    cardNumber: student.admissionNo,
    fullName: name,
    roleLine: `Student · ${student.className}`,
    divisionLabel,
    initials: initialsFor(name),
    fields,
    qrPayload: `KOK|STUDENT|${student.id}|${student.admissionNo}|${name}|${student.division}|${session}`,
    session,
    contactLine: student.guardianPhone
      ? `${student.guardianName} · ${student.guardianPhone}`
      : student.guardianName,
  };
}

/** Build the printable identity-card model for a staff member. */
export function buildStaffIdCard(person: PortalPerson, session: string): IdCardRecord {
  const roleLabel = ROLE_LABELS[person.role as Role] ?? person.role;
  const divisionLabel =
    person.division === 'ALL'
      ? 'All divisions'
      : person.division === 'NURSERY_PRIMARY'
        ? 'Nursery & Primary School'
        : 'International High School';
  const safeId = person.id.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cardNumber = `KOK-STF-${safeId.slice(-10) || 'STAFF'}`;
  const roleLine = person.title?.trim() || roleLabel;
  const fields: IdCardField[] = [
    { label: 'Staff ID', value: cardNumber },
    { label: 'Role', value: roleLabel },
    { label: 'Division', value: divisionLabel },
    { label: 'Session', value: session },
  ];
  return {
    kind: 'staff',
    id: person.id,
    cardNumber,
    fullName: person.name,
    roleLine,
    divisionLabel,
    initials: initialsFor(person.name),
    fields,
    qrPayload: `KOK|STAFF|${person.id}|${person.email}|${session}`,
    session,
    contactLine: person.phone ? `${person.email} · ${person.phone}` : person.email,
  };
}

export function makeQrSvg(payload: string, cellSize = 4, margin = 1): string {
  const qr = qrcode(0, 'M');
  qr.addData(payload);
  qr.make();
  return qr.createSvgTag({ cellSize, margin, scalable: true });
}

/** Inline SVG data URL for rendering a QR code in an `<img>` or on canvas. */
export function makeQrDataUrl(payload: string, cellSize = 4, margin = 1): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(makeQrSvg(payload, cellSize, margin))}`;
}

/* --------------------------- canvas PNG renderer --------------------------- */

const NAVY = '#0B0B0F';
const NAVY_2 = '#1C1C22';
const GOLD = '#FED104';
const GOLD_LIGHT = '#FFF3B8';
const CREAM = '#FFF6E7';
const INK = '#0B0B0F';
const SANS = '"Segoe UI", Arial, Helvetica, sans-serif';
const DISPLAY = 'Georgia, "Times New Roman", serif';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 2 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

function drawCrest(
  ctx: CanvasRenderingContext2D,
  crest: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
) {
  roundedRect(ctx, x, y, size, size, size * 0.2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (crest) {
    const pad = size * 0.12;
    const inner = size - pad * 2;
    const ratio = Math.min(inner / crest.width, inner / crest.height);
    const w = crest.width * ratio;
    const h = crest.height * ratio;
    ctx.drawImage(crest, x + (size - w) / 2, y + (size - h) / 2, w, h);
  } else {
    ctx.fillStyle = NAVY;
    ctx.font = `700 ${Math.round(size * 0.34)}px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KOK', x + size / 2, y + size / 2 + 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

async function drawFront(
  ctx: CanvasRenderingContext2D,
  record: IdCardRecord,
  crest: HTMLImageElement | null,
  qr: HTMLImageElement | null,
) {
  const W = ID_CARD_WIDTH;
  const H = ID_CARD_HEIGHT;
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, NAVY);
  grad.addColorStop(0.55, NAVY_2);
  grad.addColorStop(1, '#050507');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Decorative rings and gold accents.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(W - 40, -30, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W - 40, -30, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(340, H);
  ctx.lineTo(0, H - 250);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Gold top strip.
  const strip = ctx.createLinearGradient(0, 0, W, 0);
  strip.addColorStop(0, GOLD);
  strip.addColorStop(0.5, GOLD_LIGHT);
  strip.addColorStop(1, GOLD);
  ctx.fillStyle = strip;
  ctx.fillRect(0, 0, W, 14);

  // Crest + school identity.
  drawCrest(ctx, crest, 44, 42, 116);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 34px ${DISPLAY}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('King of Kings International City Schools', 184, 91);
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText('TWO SCHOOLS. ONE FAMILY. A WORLD OF OPPORTUNITY.', 186, 121);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText(record.divisionLabel.toUpperCase(), 186, 146);

  // Identity badge label.
  roundedRect(ctx, 186, 162, record.kind === 'student' ? 228 : 196, 34, 17);
  ctx.fillStyle = 'rgba(254,209,4,0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254,209,4,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    record.kind === 'student' ? 'STUDENT IDENTITY CARD' : 'STAFF IDENTITY CARD',
    186 + (record.kind === 'student' ? 114 : 98),
    184,
  );
  ctx.textAlign = 'left';

  // Portrait / initials.
  const photoCx = 138;
  const photoCy = 342;
  const photoR = 82;
  ctx.beginPath();
  ctx.arc(photoCx, photoCy, photoR + 7, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(photoCx, photoCy, photoR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 56px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(record.initials, photoCx, photoCy + 3);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Name + role.
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 42px ${DISPLAY}`;
  ctx.fillText(fitText(ctx, record.fullName, 570), 252, 300);
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText(fitText(ctx, record.roleLine, 570), 254, 338);

  // Key fields.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const leftFields = record.fields.slice(0, 2);
  let y = 392;
  for (const field of leftFields) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `700 12px ${SANS}`;
    ctx.fillText(field.label.toUpperCase(), 254, y);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText(fitText(ctx, field.value, 420), 254, y + 27);
    y += 64;
  }

  // Bottom card number line.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText('CARD NO.', 44, H - 58);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 20px ${SANS}`;
  ctx.fillText(fitText(ctx, record.cardNumber, 480), 44, H - 30);
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `600 13px ${SANS}`;
  ctx.fillText(`VALID FOR SESSION ${record.session || '—'}`, 44, H - 12);

  // QR block.
  roundedRect(ctx, W - 214, 262, 170, 196, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (qr) {
    ctx.drawImage(qr, W - 202, 274, 146, 146);
  }
  ctx.fillStyle = NAVY;
  ctx.font = `700 12px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCAN TO VERIFY', W - 129, 438);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = `600 12px ${SANS}`;
  ctx.fillText(record.kind === 'student' ? 'PUPIL' : 'STAFF', W - 214, 240);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lines = 0;
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      lines += 1;
      cy += lineHeight;
      line = word;
      if (lines >= maxLines) return cy;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

async function drawBack(
  ctx: CanvasRenderingContext2D,
  record: IdCardRecord,
  crest: HTMLImageElement | null,
  qr: HTMLImageElement | null,
) {
  const W = ID_CARD_WIDTH;
  const H = ID_CARD_HEIGHT;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, W, 132);

  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, 108);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 108, W, 8);
  drawCrest(ctx, crest, 34, 18, 72);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 27px ${DISPLAY}`;
  ctx.fillText('King of Kings International City Schools', 122, 52);
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText(record.kind === 'student' ? 'STUDENT IDENTITY CARD · REVERSE' : 'STAFF IDENTITY CARD · REVERSE', 124, 76);

  // Left: fields + holder details.
  let y = 164;
  ctx.fillStyle = NAVY;
  ctx.font = `700 18px ${DISPLAY}`;
  ctx.fillText(record.fullName, 44, y);
  ctx.fillStyle = '#64708A';
  ctx.font = `600 13px ${SANS}`;
  ctx.fillText(record.roleLine, 44, y + 24);

  y += 62;
  const fields = record.fields.filter((f) => !(record.kind === 'student' && f.label === 'Session'));
  for (const field of fields) {
    ctx.fillStyle = '#7A8499';
    ctx.font = `700 11px ${SANS}`;
    ctx.fillText(field.label.toUpperCase(), 44, y);
    ctx.fillStyle = INK;
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(fitText(ctx, field.value, 330), 44, y + 23);
    y += 52;
  }

  if (record.kind === 'student' && record.session) {
    ctx.fillStyle = '#7A8499';
    ctx.font = `700 11px ${SANS}`;
    ctx.fillText('SESSION', 44, y);
    ctx.fillStyle = INK;
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(record.session, 44, y + 23);
    y += 52;
  }

  // Right: contact + terms.
  const rightX = 450;
  ctx.fillStyle = NAVY;
  ctx.font = `700 16px ${DISPLAY}`;
  ctx.fillText('SCHOOL CONTACT', rightX, 170);
  ctx.fillStyle = '#3A4660';
  ctx.font = `600 14px ${SANS}`;
  let cy = 196;
  cy = drawWrappedText(ctx, school.contact.address, rightX, cy, 500, 20, 2) + 8;
  ctx.fillText(`Tel: ${school.contact.phone}`, rightX, cy);
  cy += 22;
  ctx.fillText(school.contact.email, rightX, cy);
  cy += 34;

  if (record.contactLine) {
    ctx.fillStyle = NAVY;
    ctx.font = `700 16px ${DISPLAY}`;
    ctx.fillText(record.kind === 'student' ? 'PARENT / GUARDIAN' : 'STAFF CONTACT', rightX, cy);
    cy += 24;
    ctx.fillStyle = '#3A4660';
    ctx.font = `600 14px ${SANS}`;
    cy = drawWrappedText(ctx, record.contactLine, rightX, cy, 500, 20, 2) + 12;
  }

  const terms =
    'This card is the property of King of Kings International City Schools. It must be presented on request and returned when the holder leaves the school. If found, please return it to the school office using the contact details above.';
  ctx.fillStyle = '#7A8499';
  ctx.font = `700 11px ${SANS}`;
  ctx.fillText('CARD CONDITIONS', rightX, cy);
  cy += 8;
  ctx.fillStyle = '#4B5568';
  ctx.font = `500 13px ${SANS}`;
  cy = drawWrappedText(ctx, terms, rightX, cy + 14, 470, 19, 5) + 6;

  // QR + signature strip.
  roundedRect(ctx, rightX, H - 172, 116, 116, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(11,11,15,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (qr) {
    ctx.drawImage(qr, rightX + 8, H - 164, 100, 100);
  }

  ctx.strokeStyle = 'rgba(11,11,15,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightX + 150, H - 78);
  ctx.lineTo(W - 44, H - 78);
  ctx.stroke();
  ctx.fillStyle = '#7A8499';
  ctx.font = `700 11px ${SANS}`;
  ctx.fillText('AUTHORISED SIGNATURE', rightX + 150, H - 58);
  ctx.fillStyle = NAVY;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText(`CARD NO. ${record.cardNumber}`, rightX + 150, H - 32);

  ctx.fillStyle = 'rgba(254,209,4,0.9)';
  ctx.fillRect(0, H - 8, W, 8);
}

async function renderCardCanvas(record: IdCardRecord, side: IdCardSide): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = ID_CARD_WIDTH;
  canvas.height = ID_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('The browser could not prepare the ID card canvas.');
  const [crest, qr] = await Promise.all([
    loadImage('/brand/kok-logo-256.png'),
    loadImage(makeQrDataUrl(record.qrPayload, 4, 1)),
  ]);
  if (side === 'front') await drawFront(ctx, record, crest, qr);
  else await drawBack(ctx, record, crest, qr);
  return canvas;
}

/** Render one side of an ID card to PNG for downloading. */
export async function renderIdCardPng(record: IdCardRecord, side: IdCardSide): Promise<Blob> {
  const canvas = await renderCardCanvas(record, side);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create the ID card image.'));
    }, 'image/png');
  });
}

/** Print a batch of ID cards as front and reverse sheets for cutting. */
export function printIdCardSheet(records: IdCardRecord[]) {
  if (!records.length) return;
  const win = window.open('', '_blank', 'width=1100,height=820');
  if (!win) return;
  const crestUrl = `${window.location.origin}/brand/kok-logo-256.png`;
  const esc = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fronts = records
    .map((record) => {
      const qrUrl = makeQrDataUrl(record.qrPayload, 4, 1);
      return `<div class="card front">
        <div class="strip"></div>
        <div class="content">
          <div class="head">
            <img class="crest" src="${crestUrl}" alt="King of Kings International City Schools crest" />
            <div>
              <div class="school">King of Kings International City Schools</div>
              <div class="tag">TWO SCHOOLS. ONE FAMILY. A WORLD OF OPPORTUNITY.</div>
              <div class="division">${esc(record.divisionLabel.toUpperCase())}</div>
            </div>
          </div>
          <div class="body">
            <div class="photo">${esc(record.initials)}</div>
            <div>
              <div class="name">${esc(record.fullName)}</div>
              <div class="role">${esc(record.roleLine)}</div>
              <div class="fields">${record.fields
                .slice(0, 2)
                .map((field) => `<div><span>${esc(field.label)}</span><strong>${esc(field.value)}</strong></div>`)
                .join('')}</div>
            </div>
          </div>
          <div class="qr-wrap"><img src="${qrUrl}" alt="QR code" /><span>SCAN TO VERIFY</span></div>
          <div class="cardfoot">${esc(record.cardNumber)} · SESSION ${esc(record.session || '—')}</div>
        </div>
      </div>`;
    })
    .join('');
  const backs = records
    .map((record) => {
      const qrUrl = makeQrDataUrl(record.qrPayload, 4, 1);
      return `<div class="card back">
        <div class="top">
          <img class="crest" src="${crestUrl}" alt="King of Kings International City Schools crest" />
          <div><div class="school">King of Kings International City Schools</div><div class="sub">${record.kind === 'student' ? 'STUDENT' : 'STAFF'} IDENTITY CARD · REVERSE</div></div>
        </div>
        <div class="inner">
          <div>
            <h4>${esc(record.fullName)}</h4>
            <p>${esc(record.roleLine)}</p>
            <div class="fields">${record.fields
              .map((field) => `<div><span>${esc(field.label)}</span><strong>${esc(field.value)}</strong></div>`)
              .join('')}</div>
          </div>
          <div>
            <h4>School contact</h4>
            <p>${esc(school.contact.address)}<br/>${esc(school.contact.phone)}<br/>${esc(school.contact.email)}</p>
            ${record.contactLine ? `<p style="margin-top:1mm"><strong>${record.kind === 'student' ? 'Parent / guardian' : 'Staff contact'}:</strong> ${esc(record.contactLine)}</p>` : ''}
            <img class="qr" src="${qrUrl}" alt="QR code" />
            <div class="sign">AUTHORISED SIGNATURE · ${esc(record.cardNumber)}</div>
          </div>
        </div>
      </div>`;
    })
    .join('');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>King of Kings International City Schools ID card batch</title>
  <style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #eef0f4; padding: 12px; }
    .sheet { display: grid; grid-template-columns: repeat(2, 85.6mm); gap: 4mm; justify-content: center; align-content: start; }
    .pagebreak { break-after: page; page-break-after: always; height: 0; }
    .card { width: 85.6mm; height: 54mm; border-radius: 3.2mm; overflow: hidden; position: relative; color: #fff;
      background: linear-gradient(135deg, #0B0B0F 0%, #1C1C22 55%, #050507 100%); }
    .card.back { background: #fff; color: #0B0B0F; }
    .front::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 94% 0%, rgba(254,209,4,.28), transparent 48%); }
    .strip { height: 1.6mm; background: linear-gradient(90deg,#FED104,#FFF3B8,#FED104); }
    .content { position: relative; padding: 3mm 3.4mm; }
    .head { display: flex; align-items: center; gap: 2.4mm; }
    .crest { width: 13mm; height: 13mm; border-radius: 2.4mm; background: #fff; padding: 1mm; object-fit: contain; }
    .school { font-family: Georgia, serif; font-size: 4.4mm; font-weight: 700; line-height: 1.1; }
    .tag { font-size: 1.55mm; font-weight: 700; letter-spacing: .1em; color: #FFF3B8; margin-top: .6mm; }
    .division { font-size: 1.8mm; color: rgba(255,255,255,.72); margin-top: .5mm; }
    .body { display: flex; gap: 3mm; margin-top: 2.6mm; align-items: center; }
    .photo { width: 19mm; height: 19mm; border-radius: 50%; border: 1.2mm solid #FED104; background: rgba(255,255,255,.1);
      display: flex; align-items: center; justify-content: center; font-family: Georgia, serif; font-size: 6.4mm; font-weight: 700; color: #FFF3B8; flex-shrink: 0; }
    .name { font-family: Georgia, serif; font-size: 4.6mm; font-weight: 700; line-height: 1.08; }
    .role { font-size: 2.6mm; color: #FFF3B8; margin-top: .8mm; font-weight: 600; }
    .fields { display: grid; grid-template-columns: 1fr 1fr; gap: .8mm 3mm; margin-top: 1.8mm; }
    .fields span { display: block; font-size: 1.5mm; letter-spacing: .08em; text-transform: uppercase; color: rgba(255,255,255,.55); font-weight: 700; }
    .fields strong { display: block; font-size: 2.2mm; color: #fff; margin-top: .3mm; }
    .qr-wrap { position: absolute; right: 3.4mm; bottom: 4.6mm; background: #fff; border-radius: 2mm; padding: 1.4mm; text-align: center; }
    .qr-wrap img { width: 15.5mm; height: 15.5mm; display: block; }
    .qr-wrap span { display: block; font-size: 1.35mm; font-weight: 700; color: #0B0B0F; margin-top: .5mm; letter-spacing: .05em; }
    .cardfoot { position: absolute; left: 3.4mm; bottom: 3mm; font-size: 1.8mm; color: rgba(255,255,255,.75); font-weight: 700; }
    .back .top { background: #0B0B0F; padding: 3mm 3.4mm 2.6mm; display: flex; gap: 2.4mm; align-items: center; }
    .back .top .school { color: #fff; font-size: 3.8mm; }
    .back .top .sub { font-size: 1.6mm; color: #FFF3B8; font-weight: 700; letter-spacing: .08em; margin-top: .5mm; }
    .back .inner { padding: 2.4mm 3.4mm; display: grid; grid-template-columns: 1fr 1.2fr; gap: 3mm; }
    .back h4 { margin: 0 0 1mm; font-size: 2.4mm; color: #0B0B0F; font-family: Georgia, serif; }
    .back p { margin: 0; font-size: 1.8mm; line-height: 1.35; color: #3A4660; }
    .back .fields span { color: #7A8499; }
    .back .fields strong { color: #0B0B0F; }
    .back .qr { width: 11mm; height: 11mm; display: block; margin-top: 1.2mm; }
    .sign { border-top: .3mm solid rgba(11,11,15,.35); margin-top: 1.4mm; padding-top: .7mm; font-size: 1.5mm; color: #7A8499; font-weight: 700; }
    @media print { body { background: #fff; padding: 0; } .sheet { gap: 3mm 4mm; } .card { border-radius: 0; } }
  </style></head><body>
    <div class="sheet">${fronts}</div>
    <div class="pagebreak"></div>
    <div class="sheet">${backs}</div>
    <script>window.onload=function(){window.print()}</script>
  </body></html>`);
  win.document.close();
}

/** Open a print-ready sheet containing the front and back of one ID card. */
export function printIdCard(record: IdCardRecord) {
  const win = window.open('', '_blank', 'width=920,height=700');
  if (!win) return;
  const qrUrl = makeQrDataUrl(record.qrPayload, 4, 1);
  const crestUrl = `${window.location.origin}/brand/kok-logo-256.png`;
  const fieldsHtml = record.fields
    .slice(0, 4)
    .map((field) => `<div><span>${field.label}</span><strong>${field.value}</strong></div>`)
    .join('');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>ID Card - ${record.fullName}</title>
  <style>
    @page { size: 85.6mm 54mm; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #eef0f4; padding: 14px; }
    .sheet { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; }
    .card { width: 85.6mm; height: 54mm; border-radius: 3.2mm; overflow: hidden; position: relative; color: #fff;
      background: linear-gradient(135deg, #0B0B0F 0%, #1C1C22 55%, #050507 100%); }
    .card.back { background: #fff; color: #0B0B0F; }
    .front::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 94% 0%, rgba(254,209,4,.28), transparent 48%); }
    .strip { height: 1.6mm; background: linear-gradient(90deg,#FED104,#FFF3B8,#FED104); }
    .content { position: relative; padding: 3mm 3.4mm; }
    .head { display: flex; align-items: center; gap: 2.4mm; }
    .crest { width: 13mm; height: 13mm; border-radius: 2.4mm; background: #fff; padding: 1mm; object-fit: contain; }
    .school { font-family: Georgia, serif; font-size: 4.4mm; font-weight: 700; line-height: 1.1; }
    .tag { font-size: 1.55mm; font-weight: 700; letter-spacing: .1em; color: #FFF3B8; margin-top: .6mm; }
    .division { font-size: 1.8mm; color: rgba(255,255,255,.72); margin-top: .5mm; }
    .body { display: flex; gap: 3mm; margin-top: 2.6mm; align-items: center; }
    .photo { width: 19mm; height: 19mm; border-radius: 50%; border: 1.2mm solid #FED104; background: rgba(255,255,255,.1);
      display: flex; align-items: center; justify-content: center; font-family: Georgia, serif; font-size: 6.4mm; font-weight: 700; color: #FFF3B8; flex-shrink: 0; }
    .name { font-family: Georgia, serif; font-size: 4.6mm; font-weight: 700; line-height: 1.08; }
    .role { font-size: 2.6mm; color: #FFF3B8; margin-top: .8mm; font-weight: 600; }
    .fields { display: grid; grid-template-columns: 1fr 1fr; gap: .8mm 3mm; margin-top: 1.8mm; }
    .fields span { display: block; font-size: 1.5mm; letter-spacing: .08em; text-transform: uppercase; color: rgba(255,255,255,.55); font-weight: 700; }
    .fields strong { display: block; font-size: 2.2mm; color: #fff; margin-top: .3mm; }
    .qr-wrap { position: absolute; right: 3.4mm; bottom: 4.6mm; background: #fff; border-radius: 2mm; padding: 1.4mm; text-align: center; }
    .qr-wrap img { width: 15.5mm; height: 15.5mm; display: block; }
    .qr-wrap span { display: block; font-size: 1.35mm; font-weight: 700; color: #0B0B0F; margin-top: .5mm; letter-spacing: .05em; }
    .cardfoot { position: absolute; left: 3.4mm; bottom: 3mm; font-size: 1.8mm; color: rgba(255,255,255,.75); font-weight: 700; }
    .back .top { background: #0B0B0F; padding: 3mm 3.4mm 2.6mm; display: flex; gap: 2.4mm; align-items: center; }
    .back .top .school { color: #fff; font-size: 3.8mm; }
    .back .top .sub { font-size: 1.6mm; color: #FFF3B8; font-weight: 700; letter-spacing: .08em; margin-top: .5mm; }
    .back .inner { padding: 2.4mm 3.4mm; display: grid; grid-template-columns: 1fr 1.2fr; gap: 3mm; }
    .back h4 { margin: 0 0 1mm; font-size: 2.4mm; color: #0B0B0F; font-family: Georgia, serif; }
    .back p { margin: 0; font-size: 1.8mm; line-height: 1.35; color: #3A4660; }
    .back .fields span { color: #7A8499; }
    .back .fields strong { color: #0B0B0F; }
    .back .qr { width: 11mm; height: 11mm; display: block; margin-top: 1.2mm; }
    .sign { border-top: .3mm solid rgba(11,11,15,.35); margin-top: 2.2mm; padding-top: .7mm; font-size: 1.5mm; color: #7A8499; font-weight: 700; }
    @media print { body { background: #fff; padding: 0; } .sheet { gap: 0; } .card { border-radius: 0; page-break-after: always; } .card:last-child { page-break-after: auto; } }
  </style></head><body>
  <div class="sheet">
    <div class="card front">
      <div class="strip"></div>
      <div class="content">
        <div class="head">
          <img class="crest" src="${crestUrl}" alt="King of Kings International City Schools crest" />
          <div>
            <div class="school">King of Kings International City Schools</div>
            <div class="tag">TWO SCHOOLS. ONE FAMILY. A WORLD OF OPPORTUNITY.</div>
            <div class="division">${record.divisionLabel.toUpperCase()}</div>
          </div>
        </div>
        <div class="body">
          <div class="photo">${record.initials}</div>
          <div>
            <div class="name">${record.fullName}</div>
            <div class="role">${record.roleLine}</div>
            <div class="fields">${fieldsHtml}</div>
          </div>
        </div>
        <div class="qr-wrap"><img src="${qrUrl}" alt="QR code" /><span>SCAN TO VERIFY</span></div>
        <div class="cardfoot">CARD NO. ${record.cardNumber} · SESSION ${record.session || '—'}</div>
      </div>
    </div>
    <div class="card back">
      <div class="top">
        <img class="crest" src="${crestUrl}" alt="King of Kings International City Schools crest" />
        <div><div class="school">King of Kings International City Schools</div><div class="sub">${record.kind === 'student' ? 'STUDENT' : 'STAFF'} IDENTITY CARD · REVERSE</div></div>
      </div>
      <div class="inner">
        <div>
          <h4>${record.fullName}</h4>
          <p>${record.roleLine}</p>
          <div class="fields">${record.fields.map((f) => `<div><span>${f.label}</span><strong>${f.value}</strong></div>`).join('')}</div>
        </div>
        <div>
          <h4>School contact</h4>
          <p>${school.contact.address}<br/>${school.contact.phone}<br/>${school.contact.email}</p>
          ${record.contactLine ? `<h4 style="margin-top:1.6mm">${record.kind === 'student' ? 'Parent / guardian' : 'Staff contact'}</h4><p>${record.contactLine}</p>` : ''}
          <img class="qr" src="${qrUrl}" alt="QR code" />
          <div class="sign">AUTHORISED SIGNATURE · ${record.cardNumber}</div>
        </div>
      </div>
    </div>
  </div>
  <script>window.onload=function(){window.print()}</script>
  </body></html>`);
  win.document.close();
}
