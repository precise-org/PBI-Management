// ProcessCap — Edge Function "admin-users": งานบัญชีที่ต้องใช้สิทธิ์ service_role (เบราว์เซอร์ห้ามถือ service_role key)
// ดัดแปลงจาก v2-admin-users ของระบบขอใช้งบประมาณ (precise-org/Budgeting) — คู่กับ supabase/migrations/0037_admin_add_user_activate.sql
// Deploy: Supabase Dashboard → Edge Functions → Deploy a new function → ชื่อ admin-users → วางไฟล์นี้ → Deploy (ไม่ต้องตั้ง secret)
//
//   ต้องเป็นผู้มีสิทธิ์ "จัดการผู้ใช้" (แนบ Authorization: Bearer <access token> — supabase-js ใส่ให้เองเมื่อเข้าระบบอยู่):
//     { action: 'create', email, name, role_ids }  → { user_id }  เพิ่มบัญชี (รหัสผ่านสุ่มที่ไม่มีใครรู้ → รอเจ้าของ "เปิดใช้ครั้งแรก")
//     { action: 'reset', user_id }                 → { ok }       ล้างรหัสผ่านเดิม → เจ้าของตั้งรหัสใหม่เองที่หน้าเปิดใช้ครั้งแรก
//     { action: 'sync_ban', user_id }              → { ok }       ทำให้การ ban ใน Auth ตรงกับ "เปิด/ปิดใช้งาน" ในหน้า Admin
//   สาธารณะ (ยังไม่เข้าระบบ — ใช้ anon key):
//     { action: 'activate', email, password }      → { ok }       เจ้าของบัญชีตั้งรหัสผ่านของตัวเองครั้งแรก (ได้ครั้งเดียว)
//
// งานฝั่งฐานข้อมูล (โปรไฟล์/Role/ประวัติ/ออกจากระบบ) อยู่ในฟังก์ชัน admin_svc_* ของ migration 0037
// Admin ไม่เห็นและไม่ตั้งรหัสผ่านให้ใคร
//
// ข้อควรรู้: ใครรู้อีเมลที่ Admin เพิ่มไว้ และเปิดใช้ก่อนเจ้าของอีเมล จะได้ตั้งรหัสผ่านและยึดบัญชีนั้น — หน้า Admin แสดงสถานะ
// "รอตั้งรหัสผ่าน" และกด "รีเซ็ตรหัสผ่าน" เพื่อล้างได้ · ควรแจ้งผู้ใช้ให้เปิดใช้ทันทีหลังเพิ่มบัญชี

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const BAN_FOREVER = '876000h';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (message: string, status = 400) => json({ message }, status);

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const str = (v: unknown) => String(v ?? '').trim();
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** รหัสผ่านสุ่มที่ไม่มีใครรู้ — บัญชีที่ยังไม่เปิดใช้ / ถูกรีเซ็ต ล็อกอินไม่ได้จนกว่าเจ้าของจะตั้งรหัสผ่านเอง */
const randomPassword = () => crypto.randomUUID() + crypto.randomUUID();

/** เงื่อนไขรหัสผ่าน (ตรงกับ admin/activate.js): 8–72 ตัว มีทั้งตัวอักษรและตัวเลข ไม่ซ้ำอีเมล */
function passwordProblem(pw: string, email: string): string {
  if (pw.length < 8) return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร';
  if (pw.length > 72) return 'รหัสผ่านยาวเกิน 72 ตัวอักษร';
  if (!/[A-Za-z฀-๿]/.test(pw) || !/\d/.test(pw)) return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
  if (pw.toLowerCase() === email.toLowerCase()) return 'รหัสผ่านต้องไม่ซ้ำกับอีเมล';
  return '';
}

/** เรียกฟังก์ชัน admin_svc_* ด้วย service_role — error จากฐานข้อมูลส่งต่อเป็นข้อความเดิม */
async function svc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(fn, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

/** ผู้เรียกต้องเข้าระบบอยู่ (token ถูกต้อง) + เปิดใช้งาน + มีสิทธิ์ manage_users — ใช้ has_perm ตัวเดียวกับ RLS */
async function caller(req: Request): Promise<{ id: string; email: string } | null> {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  const { data: ok } = await userClient.rpc('has_perm', { p_perm: 'manage_users', p_bu: '*' });
  if (ok !== true) return null;
  return { id: data.user.id, email: data.user.email || '' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('method not allowed', 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail('ข้อมูลไม่ถูกต้อง'); }

  // ---------- สาธารณะ: เปิดใช้ครั้งแรก ----------
  if (body.action === 'activate') {
    try {
      const email = str(body.email).toLowerCase();
      const password = String(body.password ?? '');
      if (!validEmail(email)) return fail('รูปแบบอีเมลไม่ถูกต้อง');
      const problem = passwordProblem(password, email);
      if (problem) return fail(problem);
      let userId: string;
      try {
        userId = await svc<string>('admin_svc_claim_activation', { p_email: email });   // จองแบบอะตอมมิก ได้ครั้งเดียว
      } catch (e) {
        const code = (e as { code?: string }).code;
        return fail((e as Error).message, code === 'P0002' ? 404 : code === '42501' ? 403 : code === '23505' ? 409 : 400);
      }
      const { error: ue } = await admin.auth.admin.updateUserById(userId, { password });
      await svc('admin_svc_finish_activation', { p_user: userId, p_ok: !ue });   // ไม่สำเร็จ = คืนสถานะให้ลองใหม่ได้
      if (ue) return fail('ตั้งรหัสผ่านไม่สำเร็จ: ' + ue.message);
      return json({ ok: true });
    } catch (e) {
      return fail((e as Error).message || 'เกิดข้อผิดพลาด', 500);
    }
  }

  // ---------- ต้องมีสิทธิ์จัดการผู้ใช้ ----------
  const me = await caller(req);
  if (!me) return fail('ไม่มีสิทธิ์จัดการผู้ใช้', 403);

  try {
    if (body.action === 'create') {
      const email = str(body.email).toLowerCase();
      const name = str(body.name);
      const roleIds = [...new Set((Array.isArray(body.role_ids) ? (body.role_ids as unknown[]) : []).map(str).filter(isUuid))];
      if (!validEmail(email)) return fail('รูปแบบอีเมลไม่ถูกต้อง');
      if (name.length > 120) return fail('ชื่อยาวเกินไป');
      if (email.endsWith('@labstaff.psl.invalid')) return fail('ใช้อีเมลนี้ไม่ได้');
      const created = await admin.auth.admin.createUser({ email, email_confirm: true, password: randomPassword() });
      if (created.error || !created.data.user) {
        const msg = created.error?.message || '';
        return fail(/already|registered|exists/i.test(msg) ? 'อีเมลนี้มีอยู่ในระบบแล้ว' : 'สร้างบัญชีไม่สำเร็จ: ' + msg);
      }
      const id = created.data.user.id;
      try {
        await svc('admin_svc_after_create', { p_user: id, p_display_name: name, p_role_ids: roleIds, p_actor_id: me.id, p_actor: me.email });
      } catch (e) {
        await admin.auth.admin.deleteUser(id);   // ไม่ให้เหลือบัญชีที่ตั้งโปรไฟล์ไม่สำเร็จ
        return fail('บันทึกโปรไฟล์ไม่สำเร็จ: ' + (e as Error).message);
      }
      return json({ user_id: id });
    }

    if (body.action === 'reset') {
      const id = str(body.user_id);
      if (!isUuid(id)) return fail('ไม่พบบัญชี');
      const active = await svc<boolean | null>('admin_svc_profile_active', { p_user: id });
      if (active === null) return fail('ไม่พบบัญชี');
      if (!active) return fail('บัญชีนี้ถูกปิดการใช้งาน — เปิดใช้งานก่อนแล้วค่อยรีเซ็ต');
      const { error: ue } = await admin.auth.admin.updateUserById(id, { password: randomPassword() });
      if (ue) return fail('รีเซ็ตรหัสผ่านไม่สำเร็จ: ' + ue.message);
      await svc('admin_svc_after_reset', { p_user: id, p_actor: me.email });
      return json({ ok: true });
    }

    if (body.action === 'sync_ban') {
      // หน้า Admin บันทึก "เปิด/ปิดใช้งาน" ด้วย RPC admin_set_user (ตรวจ Admin คนสุดท้าย + บันทึกประวัติ) แล้วเรียกข้อนี้ต่อ
      // ให้บัญชีที่ปิดใช้งานเข้าระบบไม่ได้จริง (ban ใน Auth) — ค่าที่ใช้มาจากฐานข้อมูล ไม่ได้มาจากผู้เรียก
      const id = str(body.user_id);
      if (!isUuid(id)) return fail('ไม่พบบัญชี');
      const active = await svc<boolean | null>('admin_svc_profile_active', { p_user: id });
      if (active === null) return fail('ไม่พบบัญชี');
      if (!active && id === me.id) return fail('ปิดบัญชีของตัวเองไม่ได้');
      const { error: be } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : BAN_FOREVER });
      if (be) return fail('ปรับสถานะบัญชีใน Auth ไม่สำเร็จ: ' + be.message);
      return json({ ok: true });
    }

    return fail('ไม่รู้จักคำสั่ง');
  } catch (e) {
    return fail((e as Error).message || 'เกิดข้อผิดพลาด', 500);
  }
});
