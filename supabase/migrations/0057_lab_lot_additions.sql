-- 0057_lab_lot_additions.sql — เพิ่มขวดเข้า Lot เดิมในวันถัดๆ ไป (ผู้ใช้สั่ง 2026-12-23) — รันซ้ำได้
--
-- เดิม Lot หนึ่งมีขวดเริ่มต้นได้ครั้งเดียว (rnd_lots.start_bottles) — งานจริงวันนี้ทำ Lot001 5 ขวด พรุ่งนี้ทำเพิ่มอีก 3 ขวดของ Lot เดิม
-- โดยไม่ต้องสร้าง Lot ใหม่ → ตาราง rnd_lot_additions เก็บ "ขวดที่เพิ่มเข้า Lot เดิม" แยกแถวต่อครั้ง (วันที่/จำนวน/สูตรอาหาร/ผู้บันทึก)
--   • ขวดที่เพิ่มเข้าไปอยู่ที่ขั้นเริ่มต้นของ Lot (rnd_lots.start_step, ไม่มี = ขั้นที่ 1) รอบ C0 — สมุดบัญชีขวดฝั่งเว็บ (lab/lab.js ledger) รวมให้
--   • รหัส Lot ไม่เปลี่ยน (รหัสมีวันที่เริ่มเพาะของครั้งแรก)
--   • ไม่แก้/ไม่ลบข้อมูลเดิมใดๆ — เพิ่มตาราง + ฟังก์ชันใหม่เท่านั้น
--   • GRANT/REVOKE ตามกฎใน CLAUDE.md: ตารางอ่านสาธารณะ เขียนผ่าน RPC เท่านั้น, RPC เรียกได้เฉพาะ authenticated (ตรวจสิทธิ์อีเมล LAB ข้างใน)

create table if not exists public.rnd_lot_additions (
  id          bigserial primary key,
  lot_id      text not null references public.rnd_lots(lot_id),
  added_on    date not null,
  bottles     integer not null check (bottles > 0),
  medium      text,
  note        text,
  recorder    text,
  created_at  timestamptz not null default now(),
  backdated   boolean not null default false
);
create index if not exists rnd_lot_additions_lot_idx on public.rnd_lot_additions (lot_id, added_on);

alter table public.rnd_lot_additions enable row level security;
drop policy if exists rnd_lot_additions_read on public.rnd_lot_additions;
create policy rnd_lot_additions_read on public.rnd_lot_additions for select to anon, authenticated using (true);

revoke all on table public.rnd_lot_additions from public, anon, authenticated;
grant select on table public.rnd_lot_additions to anon, authenticated;
revoke all on sequence public.rnd_lot_additions_id_seq from public, anon, authenticated;

create or replace function public.lab_add_lot_bottles(p_email text, p_bu text, p_lot text, p_date date, p_bottles integer,
                                                      p_medium text default null, p_note text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_name text; v_email text := lower(btrim(p_email));
  v_lot public.rnd_lots%rowtype;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_medium text := nullif(btrim(p_medium), '');
  v_note text := nullif(btrim(p_note), '');
  v_back boolean; v_id bigint;
begin
  v_name := public.lab_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  select * into v_lot from public.rnd_lots where lot_id = p_lot for update;
  if not found then raise exception 'ไม่พบ Lot %', coalesce(p_lot, ''); end if;
  if exists (select 1 from public.rnd_closures where lot_id = p_lot) then raise exception 'Lot นี้ปิดแล้ว เพิ่มขวดไม่ได้'; end if;
  if p_date is null then raise exception 'กรุณาระบุวันที่'; end if;
  if p_date > v_today then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  if p_date < v_lot.start_date then raise exception 'วันที่ต้องไม่ก่อนวันที่เริ่มเพาะของ Lot (%)', to_char(v_lot.start_date, 'DD/MM/YYYY'); end if;
  if p_bottles is null or p_bottles <= 0 then raise exception 'จำนวนขวดต้องมากกว่า 0'; end if;
  if v_note is not null and length(v_note) > 300 then raise exception 'หมายเหตุยาวเกินไป'; end if;
  if v_medium is not null and not exists (select 1 from public.rnd_media where name = v_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', v_medium;
  end if;
  v_back := p_date <> v_today;

  insert into public.rnd_lot_additions (lot_id, added_on, bottles, medium, note, recorder, backdated)
  values (p_lot, p_date, p_bottles, v_medium, v_note, v_name, v_back)
  returning id into v_id;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'เพิ่มขวดเข้า Lot', p_lot,
          format('%s · เพิ่ม %s ขวด · ขั้นที่ %s%s%s%s', to_char(p_date, 'DD/MM/YYYY'), p_bottles, coalesce(v_lot.start_step, '1'),
                 coalesce(' · ' || v_medium, ''), coalesce(' · ' || v_note, ''), case when v_back then ' · บันทึกย้อนหลัง' else '' end));

  return jsonb_build_object('id', v_id, 'lot_id', p_lot, 'backdated', v_back);
end;
$function$;

revoke all on function public.lab_add_lot_bottles(text, text, text, date, integer, text, text) from public, anon, authenticated;
grant execute on function public.lab_add_lot_bottles(text, text, text, date, integer, text, text) to authenticated;
