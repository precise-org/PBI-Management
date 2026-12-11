-- 0043: สายพันธุ์ใช้สิทธิ์ lab_variety แทน lab_recipe (Data Entry, ตามคำสั่ง Admin หลัง 0041)
-- lab_save_variety / lab_delete_variety ตรวจ has_perm('lab_variety'); lab_whoami คืน can_variety เพิ่ม (can_recipe คงเดิม)
-- GRANT: ฟังก์ชันเดิม ACL คงเดิม (authenticated เท่านั้น) — ตรวจหลังรัน
do $$
declare f text; d text;
begin
  for f in select unnest(array['lab_save_variety(text,text,jsonb)','lab_delete_variety(text,text,text)','lab_whoami(text)']) loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if f like 'lab_whoami%' then
      d := replace(d, '''can_recipe'', public.has_perm(''lab_recipe'', p_bu)',
                      '''can_recipe'', public.has_perm(''lab_recipe'', p_bu), ''can_variety'', public.has_perm(''lab_variety'', p_bu)');
      if d not like '%can_variety%' then raise exception 'lab_whoami pattern not found'; end if;
    else
      d := replace(d, '''lab_recipe''', '''lab_variety''');
      if d not like '%lab_variety%' then raise exception '% pattern not found', f; end if;
    end if;
    execute d;
  end loop;
end $$;
