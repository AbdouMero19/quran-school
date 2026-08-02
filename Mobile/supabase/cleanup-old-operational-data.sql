-- Retains academic records while removing disposable operational data.
-- The cleanup-old-data Edge Function invokes this function once a week.

create index if not exists announcements_published_retention_idx
  on public.announcements (published_at)
  where is_published = true;

create index if not exists push_tokens_inactive_retention_idx
  on public.push_tokens (updated_at)
  where is_active = false;

create or replace function public.cleanup_old_operational_data(
  announcement_retention_days integer default 180,
  inactive_push_token_retention_days integer default 90
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  announcement_cutoff timestamptz;
  push_token_cutoff timestamptz;
  removed_announcement_reads integer := 0;
  removed_push_tokens integer := 0;
  unpublished_announcements integer := 0;
begin
  if announcement_retention_days < 30
    or announcement_retention_days > 3650 then
    raise exception 'Announcement retention must be between 30 and 3650 days.';
  end if;

  if inactive_push_token_retention_days < 30
    or inactive_push_token_retention_days > 3650 then
    raise exception 'Push-token retention must be between 30 and 3650 days.';
  end if;

  announcement_cutoff := now() - make_interval(days => announcement_retention_days);
  push_token_cutoff := now() - make_interval(days => inactive_push_token_retention_days);

  update public.announcements
  set is_published = false
  where is_published = true
    and published_at is not null
    and published_at < announcement_cutoff;
  get diagnostics unpublished_announcements = row_count;

  delete from public.announcement_reads
  using public.announcements
  where announcement_reads.announcement_id = announcements.id
    and announcements.is_published = false
    and announcements.published_at is not null
    and announcements.published_at < announcement_cutoff;
  get diagnostics removed_announcement_reads = row_count;

  delete from public.push_tokens
  where is_active = false
    and updated_at < push_token_cutoff;
  get diagnostics removed_push_tokens = row_count;

  return jsonb_build_object(
    'announcementRetentionDays', announcement_retention_days,
    'inactivePushTokenRetentionDays', inactive_push_token_retention_days,
    'removedAnnouncementReads', removed_announcement_reads,
    'removedPushTokens', removed_push_tokens,
    'unpublishedAnnouncements', unpublished_announcements
  );
end;
$$;

revoke all on function public.cleanup_old_operational_data(integer, integer)
  from public;
grant execute on function public.cleanup_old_operational_data(integer, integer)
  to service_role;
