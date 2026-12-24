import { supabase } from '@/lib/supabase';
import type { Student } from '@/store/useDataStore';

export interface PromotionApiResult {
  ok: true;
  session: string;
  updated: Array<{ id: string; data: Student }>;
  skipped: Array<{ id: string; reason: string }>;
}

/**
 * Promote selected pupils through the server-side Supabase RPC. The function
 * checks the signed-in staff role and division, computes the next class from
 * the canonical progression, records promotion history and returns the rows
 * it changed. The client never chooses the destination class itself.
 */
export async function promoteStudents(
  studentIds: string[],
  targetSession: string,
): Promise<PromotionApiResult> {
  if (!supabase) {
    throw new Error('Promotion needs the secure school database connection. Check your connection and sign in again.');
  }
  const { data, error } = await supabase.rpc('promote_students', {
    p_student_ids: studentIds,
    p_target_session: targetSession,
  });
  if (error) {
    const message = error.message || 'Could not promote the selected students.';
    if (/not allowed/i.test(message)) {
      throw new Error('Your account is not allowed to promote these students.');
    }
    if (/authentication required|jwt|session/i.test(message)) {
      throw new Error('Your session has expired. Sign in again and retry the promotion.');
    }
    if (/function|schema cache/i.test(message) && /promote_students/i.test(message)) {
      throw new Error('The promotion service is not available yet. Please try again shortly.');
    }
    throw new Error(message);
  }

  const result = data as Partial<PromotionApiResult> | null;
  if (!result?.ok) {
    throw new Error('The promotion service did not confirm the changes. Please retry.');
  }
  return {
    ok: true,
    session: result.session ?? targetSession,
    updated: Array.isArray(result.updated) ? result.updated : [],
    skipped: Array.isArray(result.skipped) ? result.skipped : [],
  };
}
