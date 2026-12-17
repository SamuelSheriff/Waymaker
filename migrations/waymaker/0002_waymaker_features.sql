create table if not exists waymaker_wellness (
  id text primary key,
  user_id text not null,
  client_id text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists waymaker_wellness_user_id_idx on waymaker_wellness(user_id);

create table if not exists waymaker_finance (
  id text primary key,
  user_id text not null,
  client_id text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists waymaker_finance_user_id_idx on waymaker_finance(user_id);
