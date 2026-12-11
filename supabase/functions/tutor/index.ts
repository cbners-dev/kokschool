// Supabase Edge Function: AI tutor proxy.
//
// Keeps the Gemini API key on the server, requires a signed-in portal user,
// enforces a per-user daily question limit in Postgres, and turns the model's
// answer into a child-safe study reply. The browser never sees the key.
//
// Deploy:  npx supabase functions deploy tutor --project-ref <ref>
// Secret:  npx supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash
import { createClient } from 'npm:@supabase/supabase-js@2';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
const DAILY_LIMIT = Number(Deno.env.get('TUTOR_DAILY_LIMIT') ?? '12');

// Google retires models for new keys and occasionally sheds load. Try the
// configured model first, then a current stable fallback.
const MODEL_CANDIDATES = [GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'].filter(
  (model, index, all) => Boolean(model) && all.indexOf(model) === index,
);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

const LEVEL_GUIDE: Record<string, string> = {
  nursery:
    'The learner is in nursery (ages 3-5). Use very short sentences, simple words, and one idea at a time. Be warm and encouraging. Avoid abstract terms.',
  primary:
    'The learner is in primary school (ages 6-11). Use clear, friendly language, short paragraphs and concrete everyday examples from Nigeria.',
  secondary:
    'The learner is in secondary school (ages 12-17). Use a structured explanation with key ideas, a method and a worked example. Keep it concise.',
};

const SAFETY_REPLY =
  'I cannot help with that topic here. Please speak to a trusted adult, your teacher or the school counsellor. If you are worried about your safety, tell an adult you trust straight away.';

const PERSONAL_REPLY =
  'Please do not share personal contact details in the tutor. Keep your full name, phone number, address and passwords private. Ask your question without personal information.';

const SOCIAL_REPLY =
  'I cannot help with social media or private messaging. This tutor is only for school learning. Please use the school approved channels for any concerns.';

const HOMEWORK_REPLY =
  'I will not do your homework for you, because the learning happens when you try. Tell me what you have tried, and I will explain the method with a similar example, then check your answer.';

// Mirrors the client-side filter so a direct API caller gets the same answer.
// This runs before the model, saving tokens and giving a deterministic refusal.
function precheck(text: string): string | null {
  const lower = text.toLowerCase();
  if (['sex', 'nude', 'naked', 'weapon', 'gun', 'kill', 'drug', 'suicide', 'hate'].some((word) => new RegExp(`\\b${word}\\b`).test(lower))) {
    return SAFETY_REPLY;
  }
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text) || /\b\d{10,}\b/.test(text)) return PERSONAL_REPLY;
  if (/\b(instagram|snapchat|whatsapp|tiktok|telegram)\b/.test(lower)) return SOCIAL_REPLY;
  if (/\b(do my homework|answer my assignment|give me the answers|write my essay)\b/.test(lower)) return HOMEWORK_REPLY;
  return null;
}

function systemPrompt(level: string): string {
  return [
    'You are the King of Kings International City Schools study coach in Nigeria.',
    LEVEL_GUIDE[level] ?? LEVEL_GUIDE.secondary,
    '',
    'Rules you must always follow:',
    '- Only help with school learning: mathematics, English, science, social studies, Bible knowledge, reading comprehension and study skills.',
    '- Never do homework, assignments or exam questions for the learner. Explain the method, give a similar worked example, and ask what they have already tried.',
    '- If the learner asks for final answers, refuse kindly and offer a hint or a similar example instead.',
    '- Never ask for or repeat personal details: full name, address, phone number, email, passwords, photographs or school location.',
    '- Refuse sexual, violent, self-harm, drug, alcohol, gambling, hateful or otherwise unsafe content. Tell the learner to speak to a trusted adult.',
    '- Do not discuss social media, private messaging, dating or meeting strangers.',
    '- Do not claim to be a human or a teacher. You are a study helper.',
    '- Keep the reply under about 250 words. Use short numbered steps for methods.',
    '- Write in clear English. If the learner writes in another language, reply in simple English.',
  ].join('\n');
}

function blockedReply(reason?: string): string {
  if (reason === 'SAFETY' || reason === 'OTHER') return SAFETY_REPLY;
  return SAFETY_REPLY;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  if (!supabaseUrl || !anonKey) return json({ error: 'not_configured' }, 503);

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: 'unauthorized' }, 401);

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const question = typeof payload.question === 'string' ? payload.question.trim().slice(0, 1000) : '';
  const level = ['nursery', 'primary', 'secondary'].includes(String(payload.level))
    ? String(payload.level)
    : 'secondary';
  if (question.length < 2) return json({ error: 'bad_request' }, 400);

  const refusal = precheck(question);
  if (refusal) return json({ reply: refusal, remaining: null, blocked: true });

  // Keep a short, bounded conversation so follow-ups make sense without the
  // server storing anything.
  const history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  if (Array.isArray(payload.history)) {
    for (const turn of payload.history.slice(-6)) {
      if (!turn || typeof turn !== 'object') continue;
      const record = turn as Record<string, unknown>;
      if (typeof record.text !== 'string') continue;
      const text = record.text.trim().slice(0, 1200);
      if (!text) continue;
      history.push({ role: record.role === 'tutor' ? 'model' : 'user', parts: [{ text }] });
    }
  }
  // Gemini expects the first turn to come from the user.
  while (history.length > 0 && history[0].role === 'model') history.shift();
  history.push({ role: 'user', parts: [{ text: question }] });

  if (!GEMINI_API_KEY) return json({ error: 'not_configured' }, 503);

  // Server-side daily limit: atomic, per auth.uid(), reset at midnight UTC.
  const { data: remaining, error: limitError } = await supabase.rpc('consume_tutor_question', {
    max_per_day: DAILY_LIMIT,
  });
  if (limitError) {
    console.error('tutor limit rpc failed', limitError.message);
    return json({ error: 'limit_unavailable' }, 500);
  }
  if (typeof remaining !== 'number' || remaining < 0) {
    return json({ error: 'limit_reached', remaining: 0 }, 429);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt(level) }] },
      contents: history,
      generationConfig: {
        temperature: 0.6,
        topP: 0.9,
        maxOutputTokens: 700,
      },
    });

    let lastStatus = 0;
    for (const model of MODEL_CANDIDATES) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': GEMINI_API_KEY,
          },
          body: requestBody,
        },
      );

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        lastStatus = response.status;
        console.error('gemini error', model, response.status, data?.error?.message ?? '');
        // A retired model (404) or a capacity spike (503) may succeed on the
        // next candidate; every other error is returned immediately.
        if (response.status === 404 || response.status === 503) continue;
        return json({ error: 'model_error', status: response.status }, 502);
      }

      const candidate = data?.candidates?.[0];
      const reply = (candidate?.content?.parts ?? [])
        .map((part: { text?: string }) => part?.text ?? '')
        .join('\n')
        .trim()
        .slice(0, 4000);

      if (!reply) {
        const reason = candidate?.finishReason ?? data?.promptFeedback?.blockReason;
        return json({ reply: blockedReply(reason), blocked: true, remaining, model });
      }

      return json({ reply, remaining, model });
    }

    return json({ error: 'model_error', status: lastStatus }, 502);
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    console.error('tutor request failed', error instanceof Error ? error.message : String(error));
    return json({ error: aborted ? 'timeout' : 'upstream_error' }, aborted ? 504 : 502);
  } finally {
    clearTimeout(timer);
  }
});
