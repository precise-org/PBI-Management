-- 0009_lab_entry.sql — หน้ากรอกข้อมูล LAB (/lab/): ยืนยันด้วยอีเมลอย่างเดียว + สร้าง Lot ใหม่
-- ต้องรันหลัง 0006 (ตาราง rnd_*) และ 0008 (lab_staff / app_role_perms / audit_log)
-- เพิ่มอย่างเดียว รันซ้ำได้
--
-- อีเมลที่ใช้ได้ (CLAUDE.md ข้อตกลง (7)):
--   (ก) อยู่ใน lab_staff ที่เปิดใช้งาน ของ BU นั้น
--   (ข) เป็นอีเมลของบัญชี (profiles.is_active) ที่ Role มีสิทธิ์ lab_entry ของ BU นั้น
-- ทุก RPC เขียนตรวจอีเมลซ้ำเองทุกครั้ง (ไม่เชื่อหน้าเว็บ) และบันทึก audit_log (actor_kind = 'lab_email')
--
-- ⚠️ rnd_sync_apply (0006) ลบแล้วโหลดข้อมูลจาก Excel ใหม่ทั้งชุด — ต้องปิดการดึง Excel ก่อนเปิดใช้หน้านี้
--    ไม่งั้น Lot ที่สร้างจากหน้าเว็บจะถูกลบทิ้งในรอบดึงถัดไป

alter table public.rnd_lots add column if not exists created_at timestamptz;
alter table public.rnd_lots add column if not exists backdated boolean not null default false;

-- ---------- ใครคืออีเมลนี้ (ใช้ภายในเท่านั้น ไม่ grant) ----------
create or replace function public.lab_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.name from public.lab_staff s
      where s.email = lower(btrim(p_email)) and s.bu = p_bu and s.is_active),
    (select coalesce(nullif(btrim(p.display_name), ''), u.email)
       from auth.users u
       join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
      where lower(u.email) = lower(btrim(p_email))
        and exists (select 1 from public.app_user_roles ur
                      join public.app_role_perms rp on rp.role_id = ur.role_id
                     where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
      limit 1));
$$;
revoke all on function public.lab_resolve_email(text, text) from public, anon, authenticated;

-- ---------- หน้า /lab/ เรียกตอนกรอกอีเมลเข้า: คืนชื่อผู้บันทึก หรือ error ----------
create or replace function public.lab_check_email(p_email text, p_bu text default 'BU102')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if p_email is null or lower(btrim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'รูปแบบอีเมลไม่ถูกต้อง';
  end if;
  v_name := public.lab_resolve_email(p_email, p_bu);
  if v_name is null then
    raise exception 'อีเมลนี้ยังไม่มีสิทธิ์กรอกข้อมูล LAB — ติดต่อผู้ดูแลระบบ';
  end if;
  return jsonb_build_object('email', lower(btrim(p_email)), 'name', v_name, 'bu', p_bu);
end;
$$;
revoke all on function public.lab_check_email(text, text) from public;
grant execute on function public.lab_check_email(text, text) to anon, authenticated;

-- ---------- สร้าง Lot ใหม่ ----------
-- รหัส: [สายพันธุ์]-[แหล่งที่มา]-[B|S]-[DDMMYY วันเริ่มเพาะ]-[ลำดับ 3 หลัก]
-- ลำดับ = ลำดับวิ่งต่อของ สายพันธุ์+แหล่งที่มา (ตามข้อมูลเดิม เช่น DG69-CN-S 001–010 แล้ว DG69-CN-B 011)
create or replace function public.lab_create_lot(
  p_email text, p_bu text, p_variety text, p_tissue text, p_start date,
  p_bottles int, p_medium text, p_source text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email));
  v_type text; v_seq int; v_id text; v_back boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  v_name := public.lab_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  if not exists (select 1 from public.rnd_varieties where code = p_variety and active) then
    raise exception 'ไม่พบสายพันธุ์ %', coalesce(p_variety, '');
  end if;
  if p_tissue not in ('กิ่งพันธุ์', 'เมล็ด') then raise exception 'ประเภทเนื้อเยื่อไม่ถูกต้อง'; end if;
  if p_start is null then raise exception 'กรุณาระบุวันที่เริ่มเพาะ'; end if;
  if p_start > v_today then raise exception 'วันที่เริ่มเพาะต้องไม่เกินวันนี้'; end if;
  if p_bottles is null or p_bottles <= 0 then raise exception 'จำนวนขวดเริ่มต้นต้องมากกว่า 0'; end if;
  if p_source is null or p_source !~ '^[A-Z]{2}$' then raise exception 'แหล่งที่มาไม่ถูกต้อง'; end if;
  if nullif(btrim(p_medium), '') is not null
     and not exists (select 1 from public.rnd_media where name = p_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', p_medium;
  end if;

  v_type := case p_tissue when 'กิ่งพันธุ์' then 'B' else 'S' end;
  -- กันสองคนกดสร้างพร้อมกันได้ลำดับเดียวกัน
  perform pg_advisory_xact_lock(hashtext('rnd_lot_seq:' || p_variety || '-' || p_source));
  select coalesce(max(substring(lot_id from '-(\d+)$')::int), 0) + 1 into v_seq
    from public.rnd_lots
   where lot_id ~ ('^' || p_variety || '-' || p_source || '-[BS]-\d{6}-\d+$');
  v_id := p_variety || '-' || p_source || '-' || v_type || '-' || to_char(p_start, 'DDMMYY') || '-' || lpad(v_seq::text, 3, '0');
  if exists (select 1 from public.rnd_lots where lot_id = v_id) then
    raise exception 'รหัส Lot % ซ้ำ — ลองใหม่อีกครั้ง', v_id;
  end if;
  v_back := p_start <> v_today;

  insert into public.rnd_lots (lot_id, variety_code, tissue_type, start_date, start_bottles, start_medium, source,
                               recorder, created_at, backdated)
  values (v_id, p_variety, p_tissue, p_start, p_bottles, nullif(btrim(p_medium), ''), p_source,
          v_name, now(), v_back);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'สร้าง Lot', v_id,
          format('%s · %s · เริ่ม %s · %s ขวด%s%s',
                 p_variety, p_tissue, to_char(p_start, 'DD/MM/YYYY'), p_bottles,
                 coalesce(' · ' || nullif(btrim(p_medium), ''), ''),
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));

  return jsonb_build_object('lot_id', v_id, 'backdated', v_back);
end;
$$;
revoke all on function public.lab_create_lot(text, text, text, text, date, int, text, text) from public;
grant execute on function public.lab_create_lot(text, text, text, text, date, int, text, text) to anon, authenticated;
