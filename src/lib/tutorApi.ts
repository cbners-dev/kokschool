import { supabase } from './supabase';

export type TutorLevel = 'nursery' | 'primary' | 'secondary';

export interface TutorTurn {
  role: 'student' | 'tutor';
  text: string;
}

export interface TutorReply {
  reply: string;
  /** Questions left today according to the server (null when unknown). */
  remaining: number | null;
}

/**
 * Ask the server-side tutor proxy (Supabase Edge Function).
 *
 * Returns `null` when the function is not configured, unreachable or the
 * caller is offline, so the page can fall back to its built-in lesson engine
 * instead of failing. The API key never reaches the browser.
 */
export async function askTutor(
  question: string,
  level: TutorLevel,
  history: TutorTurn[],
): Promise<TutorReply | null> {
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.functions.invoke('tutor', {
      body: {
        question: question.slice(0, 1000),
        level,
        history: history.slice(-6).map((turn) => ({ role: turn.role, text: turn.text.slice(0, 1200) })),
      },
    });

    if (error || !data || typeof data.reply !== 'string') return null;

    return {
      reply: data.reply,
      remaining: typeof data.remaining === 'number' ? data.remaining : null,
    };
  } catch {
    return null;
  }
}
