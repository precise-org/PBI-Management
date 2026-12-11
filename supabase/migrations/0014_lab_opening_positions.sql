-- 0014_lab_opening_positions.sql — ยอดยกมาหลาย "ตำแหน่ง" ต่อ Lot (รันหลัง 0012) — รันซ้ำได้
--
-- 2026-10-09 ผู้ใช้สั่ง "ตัดล็อตที่ไม่มีเหลืออยู่แล้วออก เริ่มนับหนึ่งใหม่จากปัจจุบัน" → ข้อมูลเดิมจาก Excel ถูกล้าง เหลือเฉพาะ Lot ที่ยังมีขวด
--   และแถวเดิม (created_at is null) ใน rnd_moves เหลือเพียง "ยอดยกมา" 1 แถวต่อตำแหน่ง (from_step = null, note ขึ้นต้น "ยอดยกมา")
--   — Lot หนึ่งอาจมีขวดอยู่หลายขั้นพร้อมกัน (เช่น ขั้นที่ 5 กับ 10B) view เดิมของ 0012 เก็บได้แค่การย้ายเดิมครั้งล่าสุดต่อ Lot
--   จึงเปลี่ยนเป็น: แต่ละ (Lot, Cycle, ขั้น) ของแถวเดิม = 1 ตำแหน่งยอดยกมา, ขวด = ผลรวม, ตั้งแต่ = วันที่เก่าสุด
--   Lot ที่ไม่มีแถวเดิมเลย (สร้างจากหน้า LAB) = ขวดเริ่มต้นที่ C0 ขั้นที่ 1 เหมือนเดิม
-- ⚠️ view นี้ถือว่าแถวเดิมทุกแถวเป็นยอดยกมา — ห้ามนำเข้าข้อมูล Excel แบบเป็นลำดับการย้าย (chain) กลับเข้ามาอีก
--   (การดึง Excel ปิดไปแล้วตั้งแต่ 0010) ถ้าต้องนำเข้าใหม่ ต้องแปลงเป็นยอดคงเหลือ 1 แถวต่อตำแหน่งก่อน

create or replace view public.lab_lot_opening with (security_invoker = true) as
with old_pos as (
  select m.lot_id,
         coalesce(m.to_cycle, m.cycle, 'C0')                                                          as cycle,
         m.to_step                                                                                    as step,
         sum(coalesce(m.new_bottles, m.good_bottles, 0))                                              as base,
         min(m.moved_on)                                                                              as since,
         (array_agg(m.medium   order by coalesce(m.new_bottles, m.good_bottles, 0) desc, m.id))[1]   as medium,
         (array_agg(m.new_size order by coalesce(m.new_bottles, m.good_bottles, 0) desc, m.id))[1]   as size
    from public.rnd_moves m
   where m.created_at is null
   group by m.lot_id, coalesce(m.to_cycle, m.cycle, 'C0'), m.to_step
)
select p.lot_id, p.cycle, p.step, greatest(0, p.base) as bottles, p.since, p.medium, p.size, true as from_old_moves
  from old_pos p
union all
select l.lot_id, 'C0', '1',
       greatest(0,
         coalesce(l.start_bottles, 0)::numeric
         - coalesce((select sum(x.bottles) from public.rnd_losses x
                      where x.lot_id = l.lot_id and x.created_at is null), 0)
         - coalesce((select sum(d.sent_bottles) from public.rnd_deliveries d
                      where d.lot_id = l.lot_id and d.created_at is null and d.status <> 'ตีกลับ'), 0)),
       l.start_date, l.start_medium, null::text, false
  from public.rnd_lots l
 where not exists (select 1 from public.rnd_moves m where m.lot_id = l.lot_id and m.created_at is null);

grant select on public.lab_lot_opening to anon, authenticated;
