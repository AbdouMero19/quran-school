-- Installs a private weekly Supabase Cron schedule for cleanup-old-data.
-- Call configure_cleanup_old_data_job once with the same generated secret
-- stored in the Edge Function, then drop the helper function.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

create or replace function public.configure_cleanup_old_data_job(
  target_cleanup_secret text
)
returns bigint
language plpgsql
security definer
set search_path = public, vault, cron
as $function$
declare
  cleanup_secret_id uuid;
  scheduled_job_id bigint;
begin
  if length(coalesce(target_cleanup_secret, '')) < 32 then
    raise exception 'A strong cleanup secret is required.';
  end if;

  select id
  into cleanup_secret_id
  from vault.secrets
  where name = 'cleanup_job_secret'
  order by created_at desc
  limit 1;

  if cleanup_secret_id is null then
    perform vault.create_secret(
      target_cleanup_secret,
      'cleanup_job_secret',
      'Authenticates the weekly cleanup-old-data Edge Function'
    );
  else
    perform vault.update_secret(cleanup_secret_id, target_cleanup_secret);
  end if;

  perform cron.unschedule(job.jobid)
  from cron.job as job
  where job.jobname = 'cleanup-old-data-weekly';

  select cron.schedule(
    'cleanup-old-data-weekly',
    '0 3 * * 0',
    $job$
      select net.http_post(
        url := 'https://vqezljfhqlxekyzfqtyo.supabase.co/functions/v1/cleanup-old-data',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cleanup-secret', (
            select decrypted_secret
            from vault.decrypted_secrets
            where name = 'cleanup_job_secret'
            order by created_at desc
            limit 1
          )
        ),
        body := jsonb_build_object('scheduled', true),
        timeout_milliseconds := 30000
      );
    $job$
  ) into scheduled_job_id;

  return scheduled_job_id;
end;
$function$;

revoke all on function public.configure_cleanup_old_data_job(text) from public;
