-- 0045: ขั้น "FG" (พร้อมส่ง) เป็นปลายทางของ Batch เร่งราก/เปลี่ยนถุง (Data Entry, ผู้ใช้สั่ง 2026-12-02)
-- ย้ายไป FG ผ่าน prod_move_batch เดิม (ย้ายไปข้างหน้าได้จากทุกขั้น ไม่ต้องครบขั้นที่ 15) — แม่พันธุ์ไม่มี FG
-- GRANT: create or replace คง ACL เดิมของ prod_steps (internal, ไม่ grant ใคร) — ตรวจหลังรัน
create or replace function public.prod_steps(p_kind text) returns text[] language sql immutable set search_path = '' as $$
  select case p_kind when 'mother' then array['6','7','8','9'] when 'root' then array['10B','11','12','13','14','15','FG']
                     when 'bag' then array['14','15','FG'] else array[]::text[] end $$;
