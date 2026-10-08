-- 0011: สิทธิ์แก้ไขผังองค์กร/ผังกระบวนการ เป็นราย BU ตาม Role (หน้า /admin/, migration 0008)
-- แทน profiles.role ('admin'/'editor') ที่ใช้ทั้งเว็บเดิม (0001/0002/0004)
--   ผังองค์กร   (org_levels, org_nodes, org_meta)                                   → has_perm('org_edit', bu)
--   ผังกระบวนการ (process_roles, process_zones, process_nodes, process_connections,
--                process_meta)                                                       → has_perm('process_edit', bu)
-- publish_org_chart / publish_process เป็น security invoker อยู่แล้ว จึงโดน policy ใหม่นี้บังคับเอง:
-- ไม่มีสิทธิ์ BU นั้น → DELETE ลบไม่ได้สักแถว และ INSERT ล้ม (with check) ทั้ง transaction ถูกยกเลิก
-- has_perm ตรวจ profiles.is_active ด้วย — บัญชีที่ปิดใช้งานในหน้า Admin แก้ไม่ได้ทันที
-- ตาราง read policy (select using true) ไม่แตะ — ทุกคนยังดูผังได้โดยไม่ต้องเข้าระบบ
-- รันซ้ำได้ (drop policy if exists แล้วสร้างใหม่)

grant execute on function public.has_perm(text, text) to authenticated;

drop policy if exists org_levels_write on public.org_levels;
create policy org_levels_write on public.org_levels for all to authenticated
  using (public.has_perm('org_edit', bu)) with check (public.has_perm('org_edit', bu));

drop policy if exists org_nodes_write on public.org_nodes;
create policy org_nodes_write on public.org_nodes for all to authenticated
  using (public.has_perm('org_edit', bu)) with check (public.has_perm('org_edit', bu));

drop policy if exists org_meta_write on public.org_meta;
create policy org_meta_write on public.org_meta for all to authenticated
  using (public.has_perm('org_edit', bu)) with check (public.has_perm('org_edit', bu));

drop policy if exists process_roles_write on public.process_roles;
create policy process_roles_write on public.process_roles for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

drop policy if exists process_zones_write on public.process_zones;
create policy process_zones_write on public.process_zones for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

drop policy if exists process_nodes_write on public.process_nodes;
create policy process_nodes_write on public.process_nodes for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

drop policy if exists process_connections_write on public.process_connections;
create policy process_connections_write on public.process_connections for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

drop policy if exists process_meta_write on public.process_meta;
create policy process_meta_write on public.process_meta for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));
