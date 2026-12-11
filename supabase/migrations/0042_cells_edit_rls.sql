-- 0042 — หน่วยการผลิต (process_cells / process_cell_meta) ตรวจสิทธิ์ cells_edit แทน process_edit
-- (Session กลุ่มการผลิต, ตามงานส่งต่อจาก Session Admin หลัง migration 0041)
-- publish_process_cells เป็น security invoker จึงโดน policy นี้เอง ไม่ต้องแก้ฟังก์ชัน/GRANT
-- Role เดิมที่มี process_edit ได้ cells_edit อัตโนมัติจาก 0041 แล้ว ไม่มีใครเสียสิทธิ์
drop policy if exists process_cells_write on public.process_cells;
create policy process_cells_write on public.process_cells for all to authenticated
  using (public.has_perm('cells_edit', bu)) with check (public.has_perm('cells_edit', bu));

drop policy if exists process_cell_meta_write on public.process_cell_meta;
create policy process_cell_meta_write on public.process_cell_meta for all to authenticated
  using (public.has_perm('cells_edit', bu)) with check (public.has_perm('cells_edit', bu));
