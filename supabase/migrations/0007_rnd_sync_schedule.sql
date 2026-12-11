-- Run rnd-excel-sync at 07:00 and 18:00 Asia/Bangkok (= 00:00 and 11:00 UTC; pg_cron runs in UTC).
-- Apply after the Edge Function is deployed. :sync_key is the RND_SYNC_KEY secret — substitute it when
-- running this file; never commit the real key.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname in ('rnd-excel-sync-0700', 'rnd-excel-sync-1800');

select cron.schedule('rnd-excel-sync-0700', '0 0 * * *', $$
  select net.http_post(
    url := 'https://sqxmqbtcfszklbluvrhr.supabase.co/functions/v1/rnd-excel-sync?trigger=schedule',
    headers := jsonb_build_object('x-sync-key', ':sync_key', 'content-type', 'application/json'),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$);
select cron.schedule('rnd-excel-sync-1800', '0 11 * * *', $$
  select net.http_post(
    url := 'https://sqxmqbtcfszklbluvrhr.supabase.co/functions/v1/rnd-excel-sync?trigger=schedule',
    headers := jsonb_build_object('x-sync-key', ':sync_key', 'content-type', 'application/json'),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$);
