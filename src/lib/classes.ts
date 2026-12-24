import type { DivisionKey } from '@/store/useDataStore';

/**
 * Canonical class lists for the portal and admissions forms.
 * Keep the order aligned with the school's progression: Nursery 1 is youngest.
 */
export const NURSERY_PRIMARY_CLASSES = [
  'Nursery 1',
  'Nursery 2',
  'Kindergarten',
  'Primary 1',
  'Primary 2',
  'Primary 3',
  'Primary 4',
  'Primary 5',
  'Primary 6',
];

export const HIGH_SCHOOL_CLASSES = ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'];

export const CLASSES_BY_DIVISION: Record<DivisionKey, string[]> = {
  NURSERY_PRIMARY: NURSERY_PRIMARY_CLASSES,
  HIGH_SCHOOL: HIGH_SCHOOL_CLASSES,
};

/**
 * Maps legacy or alternate spellings to the current class names. King of Kings
 * uses a single "Kindergarten" class; older data or imported registers may
 * spell it "KG", "KG 1" or "KG 2", which all map to "Kindergarten".
 */
export function normaliseClassName(className: string): string {
  const trimmed = className.trim();
  if (/^(kindergarten|kg[\s.-]*(1|2)?)$/i.test(trimmed)) return 'Kindergarten';
  return trimmed;
}

export type PromotionOutcome = 'Promoted' | 'Graduated';

export interface PromotionTarget {
  fromClass: string;
  fromDivision: DivisionKey;
  toClass: string;
  toDivision: DivisionKey;
  outcome: PromotionOutcome;
}

/**
 * The next class for a pupil in the school's progression.
 *
 * - Nursery & Primary follows Nursery 1 -> Nursery 2 -> Kindergarten
 *   -> Primary 1 ... Primary 6.
 * - Primary 6 transitions into JSS 1 at the International High School.
 * - SSS 3 is the final class and graduates.
 *
 * Returns null for unknown or non-canonical classes so they are never guessed
 * into the wrong year group.
 */
export function promotionTarget(className: string): PromotionTarget | null {
  const current = normaliseClassName(className);
  const nurseryPrimary = NURSERY_PRIMARY_CLASSES;
  const highSchool = HIGH_SCHOOL_CLASSES;

  const primaryIndex = nurseryPrimary.indexOf(current);
  if (primaryIndex !== -1) {
    if (current === 'Primary 6') {
      return {
        fromClass: current,
        fromDivision: 'NURSERY_PRIMARY',
        toClass: 'JSS 1',
        toDivision: 'HIGH_SCHOOL',
        outcome: 'Promoted',
      };
    }
    return {
      fromClass: current,
      fromDivision: 'NURSERY_PRIMARY',
      toClass: nurseryPrimary[primaryIndex + 1],
      toDivision: 'NURSERY_PRIMARY',
      outcome: 'Promoted',
    };
  }

  const highIndex = highSchool.indexOf(current);
  if (highIndex !== -1) {
    if (current === 'SSS 3') {
      return {
        fromClass: current,
        fromDivision: 'HIGH_SCHOOL',
        toClass: 'Graduated',
        toDivision: 'HIGH_SCHOOL',
        outcome: 'Graduated',
      };
    }
    return {
      fromClass: current,
      fromDivision: 'HIGH_SCHOOL',
      toClass: highSchool[highIndex + 1],
      toDivision: 'HIGH_SCHOOL',
      outcome: 'Promoted',
    };
  }

  return null;
}

/** Suggest the next academic session label, e.g. 2026/2027 -> 2027/2028. */
export function nextSessionLabel(session: string | undefined | null): string {
  const match = /(\d{4})\s*\/\s*(\d{4})/.exec((session ?? '').trim());
  if (!match) return '';
  const end = Number(match[2]);
  if (!Number.isFinite(end)) return '';
  return `${end}/${end + 1}`;
}
