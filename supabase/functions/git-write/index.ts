// ProcessCap — Edge Function: git-write
//
// Keeps the ONE real Codeberg Personal Access Token entirely server-side (as the
// `CODEBERG_PAT` secret) so it never reaches a browser again — the security
// improvement this migration exists to deliver. Front-end code no longer holds any
// git token at all; `window.pslGitApi(path, opts)` in supabase-client.js calls this
// function instead, passing along the caller's Supabase session JWT.
//
// This is the successor to the client-side pslGitApi() in flow-engine.js — same
// GET-sha-then-PUT/POST shape against Codeberg's Forgejo contents API, just run in
// Deno instead of the browser, with the token never leaving this process.
//
// Deploy: `supabase functions deploy git-write`
// Secrets (set once, never commit these):
//   supabase secrets set CODEBERG_PAT=<the token, same one vault.js used to hold>
//   supabase secrets set SB_SERVICE_ROLE_KEY=<Settings → API → service_role key>
// (SUPABASE_URL is already available automatically inside every Edge Function.)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CODEBERG_API_BASE = 'https://codeberg.org/api/v1';
const REPO = 'ChadaF/ProcessCap';
const BRANCH = 'pages';

// Only these two paths may ever be written through this function. Org Chart data no
// longer touches git at all once migrated (it writes straight to org_levels/
// org_nodes via RLS), so only Process flow's per-BU overrides.js remains here.
// This allowlist is the one thing standing between "an editor JWT" and "write
// access to the whole repository" — never relax it to a prefix match or drop it.
const ALLOWED_PATH = /^(BU101|BU102)\/overrides\.js$/;

const CORS_ORIGIN = 'https://chadaf.codeberg.page';
const corsHeaders = {
  'Access-Control-Allow-Origin': CORS_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') || '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'ต้องเข้าสู่ระบบก่อน' }, 401);

  // Verify the JWT is a real, current Supabase session — anon key + the caller's
  // own JWT is enough for this check, it doesn't need service-role privileges.
  const authClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData, error: userErr } = await authClient.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: 'session ไม่ถูกต้องหรือหมดอายุ' }, 401);

  // Role lookup uses a service-role client deliberately — this is a trusted server
  // context, and it keeps this check independent of profiles' own RLS shape.
  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SB_SERVICE_ROLE_KEY')!,
  );
  const { data: profile } = await adminClient
    .from('profiles')
    .select('role')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  // Fail closed: missing row, null role, or any role other than admin/editor — all
  // 403. Never treat "no explicit denial" as permission.
  if (!profile || (profile.role !== 'admin' && profile.role !== 'editor')) {
    return json({ error: 'ไม่มีสิทธิ์แก้ไข — รอ admin ตั้งสิทธิ์ให้ก่อน' }, 403);
  }

  let body: { path?: string; content?: string; message?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid JSON body' }, 400);
  }
  const { path, content, message } = body;
  if (!path || typeof content !== 'string') return json({ error: 'ต้องระบุ path และ content' }, 400);
  if (!ALLOWED_PATH.test(path)) return json({ error: 'path นี้ไม่ได้รับอนุญาตให้เขียนผ่านช่องทางนี้' }, 400);

  const pat = Deno.env.get('CODEBERG_PAT')!;
  const apiUrl = `${CODEBERG_API_BASE}/repos/${REPO}/contents/${path}`;
  const gitHeaders = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `token ${pat}`,
  };

  // Same GET-sha-then-PUT/POST dance as the old client-side pslGitApi()/publish()
  // logic — Codeberg's contents API requires the current blob's sha on every
  // update, 404 on the GET means "create new file" instead.
  const getRes = await fetch(`${apiUrl}?ref=${BRANCH}`, { headers: gitHeaders });
  const sha = getRes.status === 200 ? (await getRes.json()).sha : undefined;

  const commitMessage = message || `อัปเดต ${path} (โดย ${userData.user.email})`;
  const putBody = JSON.stringify({
    message: commitMessage,
    content: btoa(unescape(encodeURIComponent(content))),
    branch: BRANCH,
    ...(sha ? { sha } : {}),
  });

  const writeRes = await fetch(apiUrl, {
    method: sha ? 'PUT' : 'POST',
    headers: gitHeaders,
    body: putBody,
  });

  if (!writeRes.ok) {
    const errText = await writeRes.text();
    // never echo the raw Codeberg error body back — Forgejo has been observed to
    // quote a malformed token back verbatim in its error messages, and even though
    // no client-supplied token ever reaches this function, scrubbing on principle
    // costs nothing and matches this repo's existing pslScrubSecrets() convention.
    console.error('Codeberg write failed:', errText);
    return json({ error: 'เขียนไฟล์ไม่สำเร็จ — ลองใหม่อีกครั้ง' }, 502);
  }

  return json({ ok: true });
});
