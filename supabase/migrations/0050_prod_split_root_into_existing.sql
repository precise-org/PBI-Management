-- 0050_prod_split_root_into_existing.sql — Production: แบ่งแม่พันธุ์ไปเร่งรากได้หลายครั้ง และเลือกเติมเข้า Batch เร่งรากที่แบ่งไว้แล้วได้
-- (Production, ผู้ใช้สั่ง 2026-12-14) prod_split_root เพิ่มพารามิเตอร์ท้าย p_target (null = ตั้ง Batch เร่งรากใหม่เหมือนเดิม)
--   เติมเข้าได้เฉพาะ Batch kind 'root' ของ BU เดียวกัน ที่เคยแบ่งมาจากแม่พันธุ์ Batch นี้ ยังอยู่ขั้น 10B และยังมีขวดคงเหลือ
--   ผล: start_qty ของ Batch เร่งรากเพิ่มตามขวดที่ได้ + บันทึกที่มาใน prod_batch_sources (สูตร/ขนาดขวดคงตามของ Batch เดิม)
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated (ตรวจสิทธิ์ Production ข้างใน)

drop function if exists public.prod_split_root(text, text, text, date, integer, integer, text, text, text);

create or replace function public.prod_split_root(p_email text, p_bu text, p_batch text, p_on date, p_qty int, p_got int,
                                                  p_medium text, p_size text, p_note text, p_target text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; p record; v_left int; v_back boolean; v_id text; v_got int; t public.prod_batches; tp record;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  if b.kind <> 'mother' then raise exception 'แบ่งไปเร่งรากได้เฉพาะ Batch แม่พันธุ์'; end if;
  select * into p from public.prod_batch_pos(b.batch_id);
  if p.step not in ('6','7','8','9') then raise exception 'แบ่งไปเร่งรากได้ตั้งแต่ขั้นที่ 6'; end if;
  v_left := public.prod_batch_left(b.batch_id);
  if p_qty is null or p_qty < 1 or p_qty > v_left then raise exception 'จำนวนขวดที่แบ่งต้องอยู่ระหว่าง 1 ถึง %', v_left; end if;
  v_got := coalesce(p_got, p_qty);
  if v_got < 1 then raise exception 'จำนวนขวดในเร่งรากต้องมากกว่า 0'; end if;
  v_back := public.prod_check_date(p_on, p.since, 'วันที่เข้าขั้นปัจจุบัน');
  if p_target is null then
    perform public.prod_check_medium(p_medium);
    v_id := public.prod_new_batch(p_bu, p_on, 'root', b.variety, 'ขวด', v_got, '10B', p.cycle, b.batch_id, btrim(p_medium), nullif(btrim(p_size), ''), v_name, p_note, v_back);
  else
    select * into t from public.prod_batches where batch_id = p_target and bu = p_bu for update;
    if not found then raise exception 'ไม่พบ Batch %', p_target; end if;
    if t.kind <> 'root' or not exists (select 1 from public.prod_batch_sources s where s.batch_id = t.batch_id and s.parent_batch = b.batch_id) then
      raise exception 'เติมเข้าได้เฉพาะ Batch เร่งรากที่แบ่งมาจาก % แล้ว', b.batch_id; end if;
    select * into tp from public.prod_batch_pos(t.batch_id);
    if tp.step <> '10B' then raise exception 'Batch % ย้ายขั้นไปแล้ว — เติมเพิ่มไม่ได้', t.batch_id; end if;
    if public.prod_batch_left(t.batch_id) < 1 then raise exception 'Batch % ไม่มีขวดคงเหลือ — เติมเพิ่มไม่ได้', t.batch_id; end if;
    update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_got where batch_id = t.batch_id;
    v_id := t.batch_id;
  end if;
  insert into public.prod_batch_sources (batch_id, parent_batch, qty) values (v_id, b.batch_id, p_qty);
  perform public.prod_log(p_email, case when p_target is null then 'แบ่งแม่พันธุ์ไปเร่งราก' else 'แบ่งแม่พันธุ์เติมเข้า Batch เร่งราก' end, v_id,
    format('จาก %s (ขั้นที่ %s %s) · %s ขวด → %s ขวด · %s', b.batch_id, p.step, coalesce(p.cycle, ''), p_qty, v_got, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', v_id, 'backdated', v_back, 'added', p_target is not null);
end $$;

revoke all on function public.prod_split_root(text, text, text, date, integer, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_split_root(text, text, text, date, integer, integer, text, text, text, text) to authenticated;
