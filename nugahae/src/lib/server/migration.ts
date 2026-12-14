// 상조체크 DB 안의 nugahae 스키마에 표를 만든다(여러 번 실행해도 안전)
export const MIGRATION = `-- 우리의 AI v5 스키마 — 중심 객체: 신청표(sheets) · 칸(slots) · 신청(signups)
-- 접근 모델: 서버만 DATABASE_URL(소유자)로 접근. anon/authenticated 는 RLS(정책 0개)+권한 회수로 전면 차단.

create extension if not exists pgcrypto;

-- ───────── 모임(고정 링크) ─────────
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[A-Za-z0-9]{10}$'),
  admin_token_hash text not null,
  name text not null check (char_length(name) between 1 and 20),
  genre text not null check (genre in ('church','family','club','school','welfare')),
  creator_device_id uuid not null,
  ref_slug text,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

create table if not exists group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 10),
  device_id uuid,
  created_at timestamptz not null default now(),
  unique (group_id, name)
);

-- ───────── 신청표 ─────────
-- mode: claim(맡기, 칸 정원 기본 1) | attend(참석/불참 2칸, 무제한, 1개 선택) | choose(정하기, 보기=칸, 무제한)
create table if not exists sheets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[A-Za-z0-9]{10}$'),
  admin_token_hash text not null,
  group_id uuid references groups(id) on delete cascade,
  genre text not null check (genre in ('church','family','club','school','welfare','free')),
  mode text not null check (mode in ('claim','attend','choose')),
  title text not null check (char_length(title) between 1 and 40),
  creator_name text check (creator_name is null or char_length(creator_name) <= 12),  -- 만든 분(미리보기·공지에 표시)
  memo text check (memo is null or char_length(memo) <= 200),
  location text check (location is null or char_length(location) <= 40),
  starts_at timestamptz,
  deadline_at timestamptz,
  multi_select boolean not null default true,      -- 한 사람이 여러 칸 가능?
  ask_phone4 boolean not null default false,       -- 전화 뒷자리 4자리 받기(본인 확인용, 선택)
  waitlist boolean not null default true,          -- 정원 초과 시 대기 신청 허용(무료)
  hide_names boolean not null default false,       -- 이름 가리기(신청자끼리는 '신청 완료'만, 총무는 다 봄)
  decided_slot_id uuid,                            -- 정하기 확정 결과
  roster text[],                                   -- 총무가 붙여 넣은 명단(미응답 계산용)
  status text not null default 'open' check (status in ('open','closed')),
  creator_device_id uuid not null,
  ref_slug text,
  source_text text check (source_text is null or char_length(source_text) <= 200),
  ai_used boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sheets_created_idx on sheets (created_at);
create index if not exists sheets_group_idx on sheets (group_id, created_at desc) where group_id is not null;
create index if not exists sheets_ref_idx on sheets (ref_slug) where ref_slug is not null;
create index if not exists sheets_creator_idx on sheets (creator_device_id);

create table if not exists slots (
  id uuid primary key default gen_random_uuid(),
  sheet_id uuid not null references sheets(id) on delete cascade,
  position int not null check (position between 0 and 49),
  label text not null check (char_length(label) between 1 and 30),
  slot_date date,
  time_text text check (time_text is null or char_length(time_text) <= 20),   -- "오전", "10:00~12:00"
  capacity int check (capacity is null or capacity between 1 and 200),       -- null = 무제한
  note text check (note is null or char_length(note) <= 60),
  unique (sheet_id, position)
);
create index if not exists slots_sheet_idx on slots (sheet_id);

do $$ begin alter table sheets add constraint sheets_decided_fk foreign key (decided_slot_id) references slots(id) on delete set null; exception when duplicate_object then null; end $$;

create table if not exists signups (
  id uuid primary key default gen_random_uuid(),
  sheet_id uuid not null references sheets(id) on delete cascade,
  slot_id uuid not null references slots(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 10),
  phone4 text check (phone4 is null or phone4 ~ '^[0-9]{4}$'),
  device_id uuid not null,
  status text not null check (status in ('confirmed','waitlist')),
  note text check (note is null or char_length(note) <= 30),   -- 한마디
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (slot_id, name)
);
create index if not exists signups_sheet_idx on signups (sheet_id);
create index if not exists signups_slot_idx on signups (slot_id, status, created_at);
alter table signups add column if not exists swap boolean not null default false;


create table if not exists sheet_views (
  sheet_id uuid not null references sheets(id) on delete cascade,
  device_id uuid not null,
  day date not null,
  primary key (sheet_id, device_id, day)
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  genre text not null,
  text text not null check (char_length(text) between 1 and 100),
  device_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

create table if not exists ai_usage_daily (
  day date primary key,
  count int not null default 0
);

-- ───────── 접근 차단 ─────────
do $$
declare t text;
begin
  foreach t in array array['groups','group_members','sheets','slots','signups','sheet_views','feedback','rate_limits','ai_usage_daily'] loop
    execute format('alter table %I enable row level security', t);   -- 정책 0개
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon;
    alter default privileges in schema public revoke all on tables from anon;
    alter default privileges in schema public revoke all on functions from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables in schema public from authenticated;
    alter default privileges in schema public revoke all on tables from authenticated;
    alter default privileges in schema public revoke all on functions from authenticated;
  end if;
end $$;

-- ───────── 함수 ─────────
create or replace function hit_rate_limit(p_key text, p_window_seconds int, p_max int)
returns boolean language plpgsql as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  c int;
begin
  insert into rate_limits(key, window_start, count) values (p_key, w, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into c;
  return c <= p_max;
end $$;

create or replace function consume_ai_daily(p_cost int, p_max int)
returns boolean language plpgsql as $$
declare d date := (now() at time zone 'Asia/Seoul')::date; ok boolean := false;
begin
  insert into ai_usage_daily(day, count) values (d, 0) on conflict (day) do nothing;
  update ai_usage_daily set count = count + p_cost
   where day = d and count + p_cost <= p_max
  returning true into ok;
  return coalesce(ok, false);
end $$;

create or replace function sheet_is_closed(s sheets)
returns boolean language sql stable as $$
  select s.status = 'closed' or (s.deadline_at is not null and s.deadline_at <= now())
$$;

-- 칸에서 빈자리가 생겼으면 대기자를 먼저 온 순서대로 확정
create or replace function promote_waitlist(p_slot uuid)
returns void language plpgsql as $$
declare cap int; used int; w record;
begin
  select capacity into cap from slots where id = p_slot;
  if cap is null then return; end if;
  select count(*) into used from signups where slot_id = p_slot and status = 'confirmed';
  for w in select id from signups where slot_id = p_slot and status = 'waitlist'
           order by created_at, id limit greatest(cap - used, 0) loop
    update signups set status = 'confirmed', updated_at = now() where id = w.id;
  end loop;
end $$;

-- 한 사람의 신청을 통째로 바꾼다(빈 배열 = 전부 취소). 신청표 행 잠금으로 정원 검사를 원자적으로.
-- 본인 판정: 같은 기기 → 본인. 다른 기기라도 ask_phone4 이고 이름+뒷자리 일치 → 본인(기기 갱신).
-- 반환: result = ok | not_found | closed | invalid | name_taken | slot_full
--       slot_states = [{slot_id, state: confirmed|waitlist|full}] (ok 일 때)
create or replace function sign_up(
  p_sheet uuid, p_name text, p_phone4 text, p_device uuid, p_slot_ids uuid[], p_note text
) returns table(result text, slot_states jsonb)
language plpgsql as $$
declare
  s sheets;
  want uuid[] := coalesce(p_slot_ids, '{}');
  mine_device uuid;
  mine_phone text;
  sl record;
  used int;
  states jsonb := '[]'::jsonb;
  freed uuid[];
  st text;
  f uuid;
begin
  select * into s from sheets where id = p_sheet for update;
  if not found then return query select 'not_found'::text, null::jsonb; return; end if;
  if sheet_is_closed(s) then return query select 'closed'::text, null::jsonb; return; end if;

  -- 값 검증
  if cardinality(want) <> (select count(distinct x) from unnest(want) x)
     or exists (select 1 from unnest(want) x where not exists (select 1 from slots where id = x and sheet_id = p_sheet))
     or ((not s.multi_select or s.mode = 'attend') and cardinality(want) > 1)
     or (s.ask_phone4 and (p_phone4 is null or p_phone4 !~ '^[0-9]{4}$'))
  then
    return query select 'invalid'::text, null::jsonb; return;
  end if;

  -- 본인 판정
  select device_id, phone4 into mine_device, mine_phone
    from signups where sheet_id = p_sheet and name = p_name order by created_at limit 1;
  if mine_device is not null and mine_device <> p_device then
    if s.ask_phone4 and mine_phone is not null and mine_phone = p_phone4 then
      update signups set device_id = p_device where sheet_id = p_sheet and name = p_name;
    else
      return query select 'name_taken'::text, null::jsonb; return;
    end if;
  end if;

  -- 1차: 판정만 (쓰기 없음). 대기 불가 신청표에서 만석 칸이 있으면 아무것도 바꾸지 않고 slot_full
  for sl in select * from slots where id = any(want) order by position loop
    if exists (select 1 from signups where slot_id = sl.id and name = p_name) then
      select status into st from signups where slot_id = sl.id and name = p_name;
    else
      select count(*) into used from signups where slot_id = sl.id and status = 'confirmed';
      st := case when sl.capacity is null or used < sl.capacity then 'confirmed'
                 when s.waitlist then 'waitlist' else 'full' end;
    end if;
    states := states || jsonb_build_object('slot_id', sl.id, 'state', st);
  end loop;
  if exists (select 1 from jsonb_array_elements(states) e where e->>'state' = 'full') then
    return query select 'slot_full'::text, states; return;
  end if;

  -- 2차: 빠지는 칸 삭제 → 새 칸 저장 → 빈자리 대기자 승계
  select coalesce(array_agg(slot_id), '{}') into freed from signups
   where sheet_id = p_sheet and name = p_name and not (slot_id = any(want));
  delete from signups where sheet_id = p_sheet and name = p_name and not (slot_id = any(want));

  for sl in select * from slots where id = any(want) order by position loop
    st := (select e->>'state' from jsonb_array_elements(states) e where (e->>'slot_id')::uuid = sl.id);
    insert into signups(sheet_id, slot_id, name, phone4, device_id, status, note)
    values (p_sheet, sl.id, p_name, p_phone4, p_device, st, p_note)
    on conflict (slot_id, name) do update
      set note = excluded.note, phone4 = coalesce(excluded.phone4, signups.phone4), updated_at = now();
  end loop;

  foreach f in array freed loop perform promote_waitlist(f); end loop;

  if s.group_id is not null and cardinality(want) > 0 then
    insert into group_members(group_id, name, device_id) values (s.group_id, p_name, p_device)
    on conflict (group_id, name) do nothing;
    update groups set last_active_at = now() where id = s.group_id;
  end if;
  update sheets set updated_at = now() where id = p_sheet;

  return query select 'ok'::text, states;
end $$;

-- 총무가 신청을 지우면 대기자 자동 승계
create or replace function admin_remove_signup(p_signup uuid)
returns boolean language plpgsql as $$
declare sid uuid; slid uuid;
begin
  select sheet_id, slot_id into sid, slid from signups where id = p_signup;
  if sid is null then return false; end if;
  perform 1 from sheets where id = sid for update;
  delete from signups where id = p_signup;
  perform promote_waitlist(slid);
  return true;
end $$;

-- 총무가 대신 적기(종이·전화 신청). 전화 뒷자리 검사 없이, 기기 없이(임의 기기 ID) 넣는다.
-- 반환: confirmed | waitlist | full | exists | not_found
create or replace function admin_add_signup(p_sheet uuid, p_slot uuid, p_name text, p_note text)
returns text language plpgsql as $$
declare s sheets; cap int; used int; st text;
begin
  select * into s from sheets where id = p_sheet for update;
  if not found then return 'not_found'; end if;
  select capacity into cap from slots where id = p_slot and sheet_id = p_sheet;
  if not found then return 'not_found'; end if;
  if exists (select 1 from signups where slot_id = p_slot and name = p_name) then return 'exists'; end if;
  select count(*) into used from signups where slot_id = p_slot and status = 'confirmed';
  st := case when cap is null or used < cap then 'confirmed' when s.waitlist then 'waitlist' else 'full' end;
  if st = 'full' then return st; end if;
  insert into signups(sheet_id, slot_id, name, device_id, status, note)
  values (p_sheet, p_slot, p_name, gen_random_uuid(), st, p_note);
  update sheets set updated_at = now() where id = p_sheet;
  return st;
end $$;

-- 보관 기간 정리 (매일 04:00 KST)
create or replace function cleanup_expired()
returns void language plpgsql as $$
begin
  update sheets set status = 'closed', updated_at = now()
   where status = 'open' and deadline_at is not null and deadline_at <= now();
  -- 모임에 속한 신청표는 장부로 남기고(모임 수명 따라감), 단독 신청표만 90일 후 삭제
  delete from sheets
   where group_id is null
     and greatest(coalesce(deadline_at, starts_at, created_at), updated_at) < now() - interval '90 days';
  delete from groups where last_active_at < now() - interval '1 year';
  delete from rate_limits where window_start < now() - interval '2 days';
  delete from sheet_views where day < (now() - interval '180 days')::date;
  delete from feedback where created_at < now() - interval '1 year';
end $$;

do $$
begin
  revoke all on all functions in schema public from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all functions in schema public from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all functions in schema public from authenticated;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('wooriai-cleanup', '0 19 * * *', 'select public.cleanup_expired()');
  end if;
exception when others then
  raise notice 'pg_cron 등록 생략: %', sqlerrm;
end $$;
`;
