-- 0053_prod_supplier_po_dn.sql — Production: รับจาก Supplier เก็บเลขที่ใบสั่งซื้อ (PO) และเลขที่ใบส่งของ (ผู้ใช้สั่ง 2026-12-15 "กรอกเลขใบสั่งซื้อ ใบส่ง")
-- prod_supplier_intakes + po_no/dn_no; prod_receive_supplier เพิ่มพารามิเตอร์ท้าย p_po, p_dn (null = ไม่ระบุ)
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated

alter table public.prod_supplier_intakes add column if not exists po_no text;
alter table public.prod_supplier_intakes add column if not exists dn_no text;

drop function if exists public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text);

CREATE OR REPLACE FUNCTION public.prod_receive_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text, p_sent integer, p_rejected integer, p_reason text, p_unit_cost numeric, p_note text, p_batch text DEFAULT NULL::text, p_po text DEFAULT NULL::text, p_dn text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_name text; v_in jsonb; v_pass int; v_id text; v_back boolean; b public.prod_batches%rowtype;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception using message = U&'\0E44\0E21\0E48\0E21\0E35\0E2A\0E34\0E17\0E18\0E34\0E4C\0E01\0E23\0E2D\0E01\0E02\0E49\0E2D\0E21\0E39\0E25 Production'; end if;
  if p_batch is not null then
    select * into b from public.prod_batches where batch_id = p_batch and bu = p_bu for update;
    if not found then raise exception using message = format(U&'\0E44\0E21\0E48\0E1E\0E1A Batch %s',p_batch); end if;
    if b.kind <> 'in_sup' then raise exception using message = U&'\0E40\0E15\0E34\0E21\0E40\0E02\0E49\0E32\0E44\0E14\0E49\0E40\0E09\0E1E\0E32\0E30 Batch \0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E16\0E38\0E07 (\0E08\0E32\0E01 Supplier)'; end if;
    if b.variety is distinct from btrim(p_variety) then raise exception using message = format(U&'\0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E44\0E21\0E48\0E15\0E23\0E07\0E01\0E31\0E1A Batch %s \2014 \0E40\0E15\0E34\0E21\0E44\0E14\0E49\0E40\0E09\0E1E\0E32\0E30\0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E40\0E14\0E35\0E22\0E27\0E01\0E31\0E19',p_batch); end if;
    if public.prod_batch_left(p_batch) < 1 then raise exception using message = format(U&'Batch %s \0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E16\0E38\0E07\0E40\0E2A\0E23\0E47\0E08\0E2A\0E34\0E49\0E19\0E41\0E25\0E49\0E27 \2014 \0E40\0E15\0E34\0E21\0E40\0E1E\0E34\0E48\0E21\0E44\0E21\0E48\0E44\0E14\0E49',p_batch); end if;
  end if;
  v_in := public.prod_intake_supplier(p_email, p_bu, p_on, p_supplier, p_variety, p_sent, p_rejected, p_reason, p_unit_cost, p_note);
  update public.prod_supplier_intakes set po_no = nullif(btrim(p_po), ''), dn_no = nullif(btrim(p_dn), '') where intake_no = v_in->>'intake_no' and bu = p_bu;
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  v_pass := p_sent - coalesce(p_rejected, 0);
  if v_pass > 0 then
    if p_batch is null then
      v_id := public.prod_new_batch(p_bu, p_on, 'in_sup', btrim(p_variety), U&'\0E15\0E49\0E19', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    else
      v_id := p_batch;
      update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_pass where batch_id = v_id;
    end if;
    insert into public.prod_batch_sources (batch_id, intake_no, qty) values (v_id, v_in->>'intake_no', v_pass);
    perform public.prod_log(p_email, case when p_batch is null then U&'\0E23\0E31\0E1A\0E08\0E32\0E01 Supplier \0E40\0E1B\0E47\0E19 Batch (\0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E16\0E38\0E07)' else U&'\0E23\0E31\0E1A\0E08\0E32\0E01 Supplier \0E40\0E15\0E34\0E21\0E40\0E02\0E49\0E32 Batch \0E40\0E14\0E34\0E21 (\0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E16\0E38\0E07)' end, v_id,
      format(U&'\0E1C\0E48\0E32\0E19\0E40\0E01\0E13\0E11\0E4C %s \0E15\0E49\0E19 \00B7 %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  return jsonb_build_object('intake_no', v_in->>'intake_no', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id, 'added', p_batch is not null);
end $function$;

revoke all on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, text, text) to authenticated;
