create extension if not exists pgcrypto;
create type public.member_role as enum ('크루장','매니저','운영진','운영스태프','소모임운영진','후원회원','정회원','게스트');
create type public.attendance_status as enum ('예정','출석','지각','노쇼');
create table public.members (
 id uuid primary key default gen_random_uuid(), name text not null, role public.member_role not null default '게스트',
 auth_user_id uuid unique references auth.users(id) on delete set null, qr_token uuid not null default gen_random_uuid(), created_at timestamptz not null default now(),
 constraint members_name_unique unique(name), constraint valid_member_name check (char_length(trim(name)) between 2 and 30)
);
create table public.events (
 id uuid primary key default gen_random_uuid(), title text not null, event_date date not null, start_time time not null, location text not null default '',
 created_by uuid references auth.users(id), created_at timestamptz not null default now(), archived_at timestamptz,
 constraint event_title_present check (char_length(trim(title)) between 1 and 120)
);
create table public.event_attendees (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id) on delete cascade,
 member_id uuid not null references public.members(id), status public.attendance_status not null default '예정', checked_in_at timestamptz,
 created_at timestamptz not null default now(), unique(event_id,member_id),
 constraint checked_in_consistent check ((status in ('출석','지각') and checked_in_at is not null) or (status in ('예정','노쇼') and checked_in_at is null))
);
create table public.integration_settings (
 id uuid primary key default gen_random_uuid(), provider text not null check(provider in ('google_sheets','qr')), settings jsonb not null default '{}', enabled boolean not null default false, created_at timestamptz not null default now()
);
create index event_attendees_member_idx on public.event_attendees(member_id);
create index events_date_idx on public.events(event_date desc);
create or replace function public.current_member_role() returns public.member_role language sql stable security definer set search_path=public as $$ select role from public.members where auth_user_id=auth.uid() limit 1 $$;
create or replace function public.is_attendance_editor() returns boolean language sql stable security definer set search_path=public as $$ select coalesce(public.current_member_role() in ('크루장','매니저','운영진'),false) $$;
alter table public.members enable row level security;
alter table public.events enable row level security;
alter table public.event_attendees enable row level security;
alter table public.integration_settings enable row level security;
create policy "members visible to authenticated" on public.members for select to authenticated using (true);
create policy "members editable by managers" on public.members for all to authenticated using (public.is_attendance_editor()) with check (public.is_attendance_editor());
create policy "events visible to authenticated" on public.events for select to authenticated using (true);
create policy "events managed by managers" on public.events for all to authenticated using (public.is_attendance_editor()) with check (public.is_attendance_editor());
create policy "attendees visible to authenticated" on public.event_attendees for select to authenticated using (true);
create policy "attendance updates by managers" on public.event_attendees for update to authenticated using (public.is_attendance_editor()) with check (public.is_attendance_editor());
create policy "attendance managed by managers" on public.event_attendees for insert to authenticated with check (public.is_attendance_editor());
create policy "attendance removed by managers" on public.event_attendees for delete to authenticated using (public.is_attendance_editor());
create policy "integration settings managers only" on public.integration_settings for all to authenticated using(public.is_attendance_editor()) with check(public.is_attendance_editor());
create or replace function public.check_in(p_event_id uuid) returns public.event_attendees language plpgsql security definer set search_path=public as $$
declare v_member public.members; v_event public.events; v_att public.event_attendees; v_diff interval;
begin
 select * into v_member from public.members where auth_user_id=auth.uid();
 if v_member.id is null then raise exception '회원 계정이 연결되지 않았습니다.'; end if;
 select * into v_event from public.events where id=p_event_id and archived_at is null;
 if v_event.id is null then raise exception '행사를 찾을 수 없습니다.'; end if;
 v_diff := now() - ((v_event.event_date + v_event.start_time) at time zone 'Asia/Seoul');
 if v_diff < interval '0' then raise exception '행사 시작 전에는 출석 체크할 수 없습니다.'; end if;
 if v_diff > interval '3 hours' then raise exception '출석 체크 시간이 지났습니다.'; end if;
 update public.event_attendees set status=case when v_diff<=interval '30 minutes' then '출석'::public.attendance_status else '지각'::public.attendance_status end, checked_in_at=now() where event_id=p_event_id and member_id=v_member.id returning * into v_att;
 if v_att.id is null then raise exception '참석 명단에 등록되지 않았습니다.'; end if;
 return v_att;
end $$;
revoke all on function public.check_in(uuid) from public;
grant execute on function public.check_in(uuid) to authenticated;
create or replace function public.finalize_event(p_event_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_attendance_editor() then raise exception '권한이 없습니다.'; end if;
 update public.event_attendees set status='노쇼' where event_id=p_event_id and status='예정' and now() >= ((select event_date + start_time from public.events where id=p_event_id) at time zone 'Asia/Seoul') + interval '3 hours';
 update public.events set archived_at=now() where id=p_event_id and archived_at is null and now() >= ((event_date + start_time) at time zone 'Asia/Seoul') + interval '3 hours';
end $$;
create or replace function public.archive_previous_events() returns void language sql security definer set search_path=public as $$
 update public.events set archived_at=coalesce(archived_at,now()) where event_date < (now() at time zone 'Asia/Seoul')::date;
$$;
create or replace view public.individual_attendance_stats with (security_invoker=true) as
 select m.id member_id,m.name,m.role,count(a.id) filter(where a.status in ('예정','출석','지각','노쇼'))::int applications,
 count(a.id) filter(where a.status='출석')::int present,count(a.id) filter(where a.status='지각')::int late,count(a.id) filter(where a.status='노쇼')::int no_show,
 case when count(a.id) filter(where a.status in ('출석','지각','노쇼'))=0 then 0 else round(100.0*count(a.id) filter(where a.status in ('출석','지각'))/count(a.id) filter(where a.status in ('출석','지각','노쇼')),1) end attendance_rate,
 max(e.event_date) filter(where a.status in ('출석','지각')) recent_attendance
 from public.members m left join public.event_attendees a on a.member_id=m.id left join public.events e on e.id=a.event_id group by m.id,m.name,m.role;
create or replace view public.event_attendance_stats with (security_invoker=true) as
 select e.id event_id,e.event_date,e.title,count(a.id)::int planned,count(a.id) filter(where a.status='출석')::int present,count(a.id) filter(where a.status='지각')::int late,count(a.id) filter(where a.status='노쇼')::int no_show
 from public.events e left join public.event_attendees a on a.event_id=e.id group by e.id,e.event_date,e.title;
