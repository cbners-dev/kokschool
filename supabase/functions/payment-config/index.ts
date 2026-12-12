import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function mask(value: string): string {
  if (!value) return '';
  if (value.length <= 10) return `${value.slice(0, 2)}***${value.slice(-2)}`;
  return `${value.slice(0, 7)}...${value.slice(-4)}`;
}

function normalizePublicConfig(input: unknown) {
  const raw = (input ?? {}) as Record<string, unknown>;
  const mode = raw.mode === 'live' ? 'live' : 'test';
  return {
    provider: 'paystack' as const,
    mode,
    testPublicKey: asString(raw.testPublicKey),
    livePublicKey: asString(raw.livePublicKey),
    enabled: raw.enabled !== false,
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: 'server_misconfigured' }, 500);

  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return json({ error: 'unauthorized' }, 401);

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await callerClient.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();
  const role = asString(profile?.role);
  if (role !== 'SUPER_ADMIN') return json({ error: 'forbidden' }, 403);

  const [{ data: publicRow }, { data: secretRow }] = await Promise.all([
    admin.from('documents').select('data').eq('collection', 'settings').eq('record_id', 'paymentPublicConfig').maybeSingle(),
    admin.from('documents').select('data').eq('collection', 'paymentSecrets').eq('record_id', 'paystack').maybeSingle(),
  ]);

  const publicConfig = normalizePublicConfig(publicRow?.data);
  const secrets = (secretRow?.data ?? {}) as { testSecretKey?: unknown; liveSecretKey?: unknown };
  const current = {
    testSecretKey: asString(secrets.testSecretKey),
    liveSecretKey: asString(secrets.liveSecretKey),
  };

  if (request.method === 'GET') {
    return json({
      ok: true,
      config: publicConfig,
      secrets: {
        testSecretKeySet: Boolean(current.testSecretKey),
        liveSecretKeySet: Boolean(current.liveSecretKey),
        testSecretKeyMask: mask(current.testSecretKey),
        liveSecretKeyMask: mask(current.liveSecretKey),
      },
    });
  }

  let body: { config?: unknown; secrets?: { testSecretKey?: unknown; liveSecretKey?: unknown } } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const nextPublic = normalizePublicConfig(body.config ?? publicConfig);
  const nextSecrets = {
    testSecretKey: asString(body.secrets?.testSecretKey) || current.testSecretKey,
    liveSecretKey: asString(body.secrets?.liveSecretKey) || current.liveSecretKey,
  };

  // Basic safety checks to avoid mixing test/live keys.
  const pubTest = nextPublic.testPublicKey;
  const pubLive = nextPublic.livePublicKey;
  if (pubTest && !pubTest.startsWith('pk_test_')) return json({ error: 'invalid_test_public_key' }, 400);
  if (pubLive && !pubLive.startsWith('pk_live_')) return json({ error: 'invalid_live_public_key' }, 400);
  if (nextSecrets.testSecretKey && !nextSecrets.testSecretKey.startsWith('sk_test_')) return json({ error: 'invalid_test_secret_key' }, 400);
  if (nextSecrets.liveSecretKey && !nextSecrets.liveSecretKey.startsWith('sk_live_')) return json({ error: 'invalid_live_secret_key' }, 400);

  const { error: publicError } = await admin.from('documents').upsert({
    collection: 'settings',
    record_id: 'paymentPublicConfig',
    division: null,
    owner_ids: [],
    data: nextPublic,
  }, { onConflict: 'collection,record_id' });
  if (publicError) return json({ error: 'save_failed', detail: publicError.message }, 500);

  const { error: secretError } = await admin.from('documents').upsert({
    collection: 'paymentSecrets',
    record_id: 'paystack',
    division: null,
    owner_ids: [],
    data: nextSecrets,
  }, { onConflict: 'collection,record_id' });
  if (secretError) return json({ error: 'save_failed', detail: secretError.message }, 500);

  return json({
    ok: true,
    config: nextPublic,
    secrets: {
      testSecretKeySet: Boolean(nextSecrets.testSecretKey),
      liveSecretKeySet: Boolean(nextSecrets.liveSecretKey),
      testSecretKeyMask: mask(nextSecrets.testSecretKey),
      liveSecretKeyMask: mask(nextSecrets.liveSecretKey),
    },
  });
});
