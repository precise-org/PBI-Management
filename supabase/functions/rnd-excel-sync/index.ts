// Supabase Edge Function: download BU102_RnD_List_Data.xlsx from its OneDrive/SharePoint share link,
// validate it (core.js) and replace the rnd_* tables in one transaction (rnd_sync_apply).
// Called by pg_cron at 07:00 and 18:00 Asia/Bangkok (see supabase/migrations/0007_rnd_sync_schedule.sql).
//
// Secrets (Edge Function env): RND_EXCEL_URL = the share link (view-only "Anyone with the link"),
// RND_SYNC_KEY = shared key the cron job sends in the x-sync-key header (deploy with verify_jwt = false).
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
import * as XLSX from 'npm:xlsx@0.18.5';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { parseWorkbook } from './core.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// A OneDrive share link answers with a redirect that sets an access cookie, then redirects again to the
// file; fetch's automatic redirects drop cookies, so follow the hops by hand.
async function download(url: string): Promise<ArrayBuffer> {
  const u = new URL(url);
  u.searchParams.set('download', '1');
  let next = u.toString();
  const jar = new Map<string, string>();
  for (let hop = 0; hop < 8; hop++) {
    const res = await fetch(next, {
      redirect: 'manual',
      headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
    });
    for (const [k, v] of res.headers) {
      if (k.toLowerCase() !== 'set-cookie') continue;
      const [pair] = v.split(';');
      const i = pair.indexOf('=');
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      next = new URL(res.headers.get('location')!, next).toString();
      await res.body?.cancel();
      continue;
    }
    if (!res.ok) throw new Error(`ดาวน์โหลดไฟล์ไม่สำเร็จ (HTTP ${res.status}) — ลิงก์อาจหมดอายุหรือถูกปิดการแชร์`);
    const type = res.headers.get('content-type') || '';
    if (type.includes('text/html')) throw new Error('ลิงก์เปิดเป็นหน้าเว็บแทนไฟล์ — ตรวจว่าแชร์แบบ "ทุกคนที่มีลิงก์" อยู่');
    return await res.arrayBuffer();
  }
  throw new Error('ดาวน์โหลดไฟล์ไม่สำเร็จ (redirect มากเกินไป)');
}

Deno.serve(async (req) => {
  if (req.headers.get('x-sync-key') !== Deno.env.get('RND_SYNC_KEY')) {
    return new Response('forbidden', { status: 403 });
  }
  const trigger = new URL(req.url).searchParams.get('trigger') || 'manual';
  const fail = async (message: string, issues: unknown = null) => {
    await sb.rpc('rnd_sync_fail', { p_trigger: trigger, p_message: message, p_issues: issues });
    return Response.json({ ok: false, message }, { status: 200 });
  };
  try {
    const data = await download(Deno.env.get('RND_EXCEL_URL')!);
    const payload = parseWorkbook(XLSX, data, trigger);
    // a missing sheet/column means the file isn't the expected workbook: keep the current data
    const structural = payload.issues.filter((i: { level: string; row: number | null }) =>
      i.level === 'error' && (i.row === null || i.row === 3));
    if (structural.length) return await fail('โครงไฟล์ไม่ตรงกับแบบฟอร์ม (แผ่นหรือคอลัมน์หายไป) — ยังไม่อัปเดตข้อมูล', structural);
    // an empty D1 would wipe every lot; refuse unless the database is empty too
    if (!payload.lots.length) {
      const { count } = await sb.from('rnd_lots').select('lot_id', { count: 'exact', head: true });
      if (count) return await fail('แผ่น D1 ไม่มี Lot ที่ใช้ได้เลย — ยังไม่อัปเดตข้อมูล (กันข้อมูลเดิมถูกลบ)', payload.issues);
    }
    const { data: logId, error } = await sb.rpc('rnd_sync_apply', { p: payload });
    if (error) return await fail('บันทึกลงฐานข้อมูลไม่สำเร็จ: ' + error.message);
    return Response.json({ ok: true, log: logId, counts: payload.counts });
  } catch (e) {
    return await fail(String((e as Error).message || e));
  }
});
