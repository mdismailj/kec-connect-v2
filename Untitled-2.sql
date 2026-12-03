
create table students (
  id uuid references auth.users primary key,
  rollno text not null,
  name text not null,
  department text not null,
  email text not null,
  gender text,
  dob date,
  address text,
  country text,
  created_at timestamp with time zone default now()
);

-- 2. Security Enable பண்ணுதல்
alter table students enable row level security;

-- 3. Security Policies (Login பண்ணவங்க மட்டும் data பார்க்கவும், register பண்ணவும் முடியும்)
create policy "Authenticated users can view students"
on students for select using (auth.role() = 'authenticated');

create policy "Users can insert their own profile"
on students for insert with check (auth.uid() = id);