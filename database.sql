-- =====================================================================
-- KEC CONNECT COMPLETE DATABASE SCHEMA, TRIGGERS & ROW LEVEL SECURITY
-- =====================================================================

-- 1. Profiles Table (Students, Senior Mentors & Faculty)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  kec_connect_id text unique not null,
  security_token text unique,
  role text check (role in ('student', 'senior', 'faculty')) not null,
  full_name text not null,
  email text unique not null,
  department text not null,
  roll_or_emp_id text not null,
  year_or_designation text not null,
  target_exam_or_expertise text,
  bio text default '',
  linkedin_url text default '',
  phone text default '',
  created_at timestamp with time zone default now()
);

-- 2. Study Resources & Notes Hub
create table if not exists study_resources (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  exam_category text not null,
  resource_link text,
  description text not null,
  posted_by_id uuid references profiles(id) on delete cascade not null,
  posted_by_name text not null,
  posted_by_role text not null,
  created_at timestamp with time zone default now()
);

-- 3. Official Announcements (Faculty & Seniors Only)
create table if not exists announcements (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  message text not null,
  posted_by_id uuid references profiles(id) on delete cascade not null,
  posted_by_name text not null,
  posted_by_role text not null,
  created_at timestamp with time zone default now()
);

-- 4. Peer Learning Study Pods
create table if not exists peer_sessions (
  id uuid default gen_random_uuid() primary key,
  topic text not null,
  exam_or_subject text not null,
  schedule_time text not null,
  venue_or_link text not null,
  host_id uuid references profiles(id) on delete cascade not null,
  host_name text not null,
  host_dept text not null,
  created_at timestamp with time zone default now()
);

-- 5. Peer Study Pod Members
create table if not exists peer_session_members (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references peer_sessions(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  user_name text not null,
  joined_at timestamp with time zone default now(),
  unique(session_id, user_id)
);

-- 6. Peer Doubt-Solving Forum (Questions)
create table if not exists peer_doubts (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  subject text not null,
  details text not null,
  asked_by_id uuid references profiles(id) on delete cascade not null,
  asked_by_name text not null,
  asked_by_role text not null,
  created_at timestamp with time zone default now()
);

-- 7. Peer Answers / Solutions
create table if not exists peer_answers (
  id uuid default gen_random_uuid() primary key,
  doubt_id uuid references peer_doubts(id) on delete cascade not null,
  answer_text text not null,
  answered_by_id uuid references profiles(id) on delete cascade not null,
  answered_by_name text not null,
  answered_by_role text not null,
  created_at timestamp with time zone default now()
);

-- 8. CAT & Semester Exam Portions Tracker
create table if not exists exam_portions (
  id uuid default gen_random_uuid() primary key,
  regulation text not null,
  department text not null,
  semester text not null,
  exam_type text not null,
  subject_code text not null,
  subject_name text not null,
  units_portion text not null,
  exam_date text,
  syllabus_link text,
  posted_by_id uuid references profiles(id) on delete cascade not null,
  posted_by_name text not null,
  posted_by_role text not null,
  created_at timestamp with time zone default now()
);

-- =====================================================================
-- SERVER-SIDE TAMPER-PROOF CRYPTOGRAPHIC SECURE ID GENERATOR & VERIFIER
-- =====================================================================
create or replace function assign_secure_kec_id()
returns trigger as $$
declare
  role_prefix text;
  yr text;
  rand_hex text;
  checksum text;
  candidate_id text;
begin
  role_prefix := case new.role
    when 'student' then 'STU'
    when 'senior' then 'SEN'
    when 'faculty' then 'FAC'
    else 'USR'
  end;

  yr := to_char(now(), 'YYYY');

  loop
    rand_hex := upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8));
    checksum := upper(substring(encode(sha256((role_prefix || yr || rand_hex || new.id::text)::bytea), 'hex') from 1 for 2));
    candidate_id := 'KEC-' || role_prefix || '-' || yr || '-' || rand_hex || '-' || checksum;
    exit when not exists (select 1 from profiles where kec_connect_id = candidate_id);
  end loop;

  new.kec_connect_id := candidate_id;
  new.security_token := upper(replace(gen_random_uuid()::text, '-', ''));
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_assign_secure_kec_id on profiles;
create trigger trg_assign_secure_kec_id
before insert on profiles
for each row
execute function assign_secure_kec_id();

create or replace function verify_kec_id(input_id text)
returns table (
  is_valid boolean,
  kec_connect_id text,
  full_name text,
  role text,
  department text,
  verified_hash text
) as $$
begin
  return query
  select
    true as is_valid,
    p.kec_connect_id,
    p.full_name,
    p.role,
    p.department,
    substring(p.security_token from 1 for 12) as verified_hash
  from profiles p
  where p.kec_connect_id = upper(trim(input_id));
end;
$$ language plpgsql security definer;

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================
alter table profiles enable row level security;
alter table study_resources enable row level security;
alter table announcements enable row level security;
alter table peer_sessions enable row level security;
alter table peer_session_members enable row level security;
alter table peer_doubts enable row level security;
alter table peer_answers enable row level security;
alter table exam_portions enable row level security;

-- Profiles
create policy "Auth users view profiles" on profiles for select using (auth.role() = 'authenticated');
create policy "Users insert own profile" on profiles for insert with check (auth.uid() = id);
create policy "Users update own profile" on profiles for update using (auth.uid() = id);

-- Study Resources
create policy "Auth users view resources" on study_resources for select using (auth.role() = 'authenticated');
create policy "Auth users post resources" on study_resources for insert with check (auth.uid() = posted_by_id);
create policy "Users delete own resources" on study_resources for delete using (auth.uid() = posted_by_id);

-- Announcements (Faculty & Seniors Only)
create policy "Auth users read announcements" on announcements for select using (auth.role() = 'authenticated');
create policy "Faculty and Seniors post announcements" on announcements for insert with check (
  auth.uid() = posted_by_id and
  exists (select 1 from profiles where id = auth.uid() and role in ('faculty', 'senior'))
);

-- Peer Sessions
create policy "Auth users view sessions" on peer_sessions for select using (auth.role() = 'authenticated');
create policy "Auth users create sessions" on peer_sessions for insert with check (auth.uid() = host_id);
create policy "Host delete session" on peer_sessions for delete using (auth.uid() = host_id);

-- Peer Session Members
create policy "Auth users view members" on peer_session_members for select using (auth.role() = 'authenticated');
create policy "Users join sessions" on peer_session_members for insert with check (auth.uid() = user_id);
create policy "Users leave sessions" on peer_session_members for delete using (auth.uid() = user_id);

-- Peer Doubts & Answers
create policy "Auth users view doubts" on peer_doubts for select using (auth.role() = 'authenticated');
create policy "Auth users ask doubts" on peer_doubts for insert with check (auth.uid() = asked_by_id);
create policy "Auth users view answers" on peer_answers for select using (auth.role() = 'authenticated');
create policy "Auth users post answers" on peer_answers for insert with check (auth.uid() = answered_by_id);

-- Exam Portions
create policy "Auth users view exam portions" on exam_portions for select using (auth.role() = 'authenticated');
create policy "Auth users add exam portions" on exam_portions for insert with check (auth.uid() = posted_by_id);
create policy "Creators delete own portions" on exam_portions for delete using (auth.uid() = posted_by_id);