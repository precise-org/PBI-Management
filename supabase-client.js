/* ProcessCap — Supabase client + site-wide per-user auth.
   Replaces vault.js's shared-password-decrypts-a-token scheme entirely. Must load
   AFTER the Supabase CDN script (window.supabase.createClient) and BEFORE
   flow-engine.js/org-chart.js — both call window.pslIsEditor()/window.pslGitApi()
   defined here, and org-chart.js reads org-chart data from window.sb directly.

   Project URL + anon public key below are safe to hardcode in shipped JS — Row
   Level Security is the actual access gate, not secrecy of these values — this is
   the same model Firebase's public client config uses. */
(function(){
  var SUPABASE_URL = 'https://sqxmqbtcfszklbluvrhr.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxeG1xYnRjZnN6a2xibHV2cmhyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4NjQ2OTQsImV4cCI6MjEwNTQ0MDY5NH0.DjSYaX9espWzM3U7FEtTIRtGQ4sf8dGWh8ZwOKHWuLE';
  var EDGE_FUNCTION_URL = SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/git-write';

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.sb = sb;

  var session = null;
  // per-BU permissions from the Role system (migration 0008, managed on /admin/) — a list of
  // {perm, bu} rows; bu '*' = every BU. Replaces profiles.role ('admin'/'editor') as the edit gate
  // (migration 0011 switched the write RLS of both charts to has_perm(..., bu) as well).
  var perms = [];

  function refreshRole(){
    if (!session) { perms = []; return Promise.resolve(perms); }
    return Promise.resolve(sb.rpc('my_permissions'))
      .then(function(res){ perms = (res && !res.error && res.data) || []; return perms; })
      .catch(function(){ perms = []; return perms; }); // fail closed on any lookup error
  }

  function pageBu(){ return (window.FLOW_CONFIG && window.FLOW_CONFIG.bu) || null; }
  // bu omitted/null = "this perm for ANY BU" (pages without a BU, e.g. the Portal)
  window.pslCan = function(perm, bu){
    return perms.some(function(p){ return p.perm === perm && (!bu || p.bu === '*' || p.bu === bu); });
  };
  window.pslCanEditOrg = function(){ return window.pslCan('org_edit', pageBu()); };
  window.pslCanEditProcess = function(){ return window.pslCan('process_edit', pageBu()); };
  // "may edit something on this page" — the shared [data-editor-only]/body.is-editor sweep
  window.pslIsEditor = function(){ return window.pslCanEditOrg() || window.pslCanEditProcess(); };
  window.pslIsAdmin = function(){ return window.pslCan('manage_users', '*'); };
  window.pslIsSignedIn = function(){ return !!session; };
  window.pslCurrentUserEmail = function(){ return session ? session.user.email : null; };

  window.pslLogin = function(email, password){
    return sb.auth.signInWithPassword({ email: email, password: password }).then(function(res){
      if (res.error) throw res.error;
      session = res.data.session;
      return refreshRole();
    });
  };
  window.pslLogout = function(){
    return sb.auth.signOut().then(function(){ session = null; perms = []; });
  };

  /* Successor to the old client-held-token pslGitApi(token, path, opts) — no git
     token ever reaches this browser now. Sends the final file content straight to
     the git-write Edge Function, which does its own GET-sha-then-PUT/POST against
     Codeberg using a token that only exists as a server-side secret. Only Process
     flow's <BU>/overrides.js still goes through here; Org Chart data no longer
     touches git at all (see the direct org_nodes/org_levels calls in org-chart.js). */
  window.pslGitApi = function(path, content, message){
    if (!session) return Promise.reject(new Error('ต้องเข้าสู่ระบบก่อน'));
    return fetch(EDGE_FUNCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify({ path: path, content: content, message: message })
    }).then(function(res){
      return res.json().catch(function(){ return {}; }).then(function(data){
        if (!res.ok) throw new Error(window.pslScrubSecrets ? window.pslScrubSecrets(data.error || ('HTTP ' + res.status)) : (data.error || ('HTTP ' + res.status)));
        return data;
      });
    });
  };

  /* Auth state resolves asynchronously (checking a persisted session costs a round
     trip), unlike the old memory-only vault which was always synchronously correct.
     Every editor-gated render must treat "not yet resolved" as "not an editor" (the
     safe default) and then re-sync once this resolves — see pslAuthReady below.
     onAuthStateChange fires once immediately with the current state (event
     'INITIAL_SESSION') and again on every future login/logout/token refresh. */
  var readyResolve;
  window.pslAuthReady = new Promise(function(resolve){ readyResolve = resolve; });
  var firstEvent = true;
  // supabase-js re-fires SIGNED_IN / TOKEN_REFRESHED whenever a tab regains focus. Re-rendering every
  // chart on those made the page flash after minimising/restoring the window — so only notify the
  // page (pslOnAuthChange) when who is signed in, or what they may do, actually changed.
  var lastKey = null;
  sb.auth.onAuthStateChange(function(_event, newSession){
    session = newSession;
    refreshRole().then(function(){
      var key = (session && session.user ? session.user.id : '') + '|' + JSON.stringify(perms);
      var changed = key !== lastKey; lastKey = key;
      if (firstEvent) { firstEvent = false; readyResolve(); }
      else if (!changed) return;
      if (window.pslOnAuthChange) window.pslOnAuthChange();
    });
  });
})();
