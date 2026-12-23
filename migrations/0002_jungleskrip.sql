create table if not exists js_profile (
  user_id text primary key,
  language text not null default 'en',
  theme text not null default 'army',
  walkthrough_done boolean not null default false,
  update_checks boolean not null default false,
  bug_share boolean not null default false,
  agreements_ok boolean not null default false,
  seeded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists js_account (
  id text primary key,
  user_id text not null,
  name text not null,
  kind text not null,
  institution text not null default '',
  last4 text not null default '',
  currency text not null default 'USD',
  balance_cents integer not null default 0,
  read_ok boolean not null default false,
  edit_ok boolean not null default false,
  control_ok boolean not null default false,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_account_user_idx on js_account (user_id);

create table if not exists js_connector (
  id text primary key,
  user_id text not null,
  platform text not null,
  category text not null,
  note text not null default '',
  read_ok boolean not null default false,
  edit_ok boolean not null default false,
  control_ok boolean not null default false,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_connector_user_idx on js_connector (user_id);

create table if not exists js_mail (
  id text primary key,
  user_id text not null,
  connector_id text not null,
  sender text not null,
  subject text not null,
  body text not null,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_mail_user_idx on js_mail (user_id);

create table if not exists js_thread (
  id text primary key,
  user_id text not null,
  connector_id text not null,
  channel text not null,
  peer text not null,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_thread_user_idx on js_thread (user_id);

create table if not exists js_message (
  id text primary key,
  user_id text not null,
  thread_id text not null,
  body text not null,
  mine boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_message_thread_idx on js_message (thread_id);

create table if not exists js_sub (
  id text primary key,
  user_id text not null,
  connector_id text not null,
  name text not null,
  amount_cents integer not null default 0,
  currency text not null default 'USD',
  cadence text not null default 'monthly',
  next_on text not null default '',
  sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_sub_user_idx on js_sub (user_id);

create table if not exists js_txn (
  id text primary key,
  user_id text not null,
  from_id text not null,
  to_id text not null,
  from_name text not null default '',
  to_name text not null default '',
  amount_cents integer not null,
  currency text not null,
  memo text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists js_txn_user_idx on js_txn (user_id);

create table if not exists js_agent (
  id text primary key,
  user_id text not null,
  name text not null,
  instructions text not null,
  builtin boolean not null default false,
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_agent_user_idx on js_agent (user_id);

create table if not exists js_error (
  id text primary key,
  user_id text not null,
  message text not null,
  context text not null default '',
  diagnosis text not null default '',
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists js_error_user_idx on js_error (user_id);
