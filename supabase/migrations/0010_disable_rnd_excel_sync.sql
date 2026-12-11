-- 0010_disable_rnd_excel_sync.sql — ปิดการดึงข้อมูล R&D จาก Excel (ผู้ใช้สั่ง 2026-10-08)
-- ตั้งแต่นี้ Supabase เป็นที่เก็บหลักของข้อมูล LAB — กรอกผ่านหน้า /lab/ เท่านั้น
-- rnd_sync_apply เดิม (0006) ลบตาราง rnd_* ทั้งหมดแล้วโหลดจาก Excel ใหม่ — ถ้ายังเรียกได้จะลบข้อมูลที่กรอกจากเว็บทิ้ง
-- จึงเปลี่ยนให้ปฏิเสธทุกครั้ง (ไม่ลบฟังก์ชัน เพื่อให้ผู้เรียกเก่าได้ข้อความชัดเจนแทน "function does not exist")
-- ไม่แตะข้อมูลในตารางใดๆ — รันซ้ำได้

create or replace function public.rnd_sync_apply(p jsonb) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  raise exception 'ปิดการดึงข้อมูลจาก Excel แล้ว (0010) — ข้อมูล LAB กรอกผ่านหน้า /lab/ เท่านั้น';
end;
$$;
revoke all on function public.rnd_sync_apply(jsonb) from public, anon, authenticated, service_role;

-- เผื่อเคยตั้งเวลาไว้ (0007) — ลบงานตั้งเวลาถ้ามี
do $$
begin
  if to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname in ('rnd-excel-sync-0700', 'rnd-excel-sync-1800');
  end if;
end;
$$;
