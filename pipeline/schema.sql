-- articles
create table articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null unique,
  source text,
  published_at timestamptz,
  summary text,
  sentiment float,
  signal_category text,
  created_at timestamptz default now()
);

-- entities
create table entities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  type text check (type in ('company','brand','person','retailer','category')),
  description text,
  founded_year int,
  hq_country text
);

-- article_entities (junction)
create table article_entities (
  article_id uuid references articles(id) on delete cascade,
  entity_id uuid references entities(id) on delete cascade,
  role text check (role in ('subject','mentioned','acquirer','target')),
  primary key (article_id, entity_id)
);

-- market_maps
create table market_maps (
  id uuid primary key default gen_random_uuid(),
  category text not null unique,
  generated_at timestamptz default now(),
  competitive_snapshot jsonb,
  trend_timeline jsonb default '[]'::jsonb
);

-- company_profiles
create table company_profiles (
  entity_id uuid primary key references entities(id) on delete cascade,
  market_position text,
  key_products jsonb,
  recent_moves jsonb,
  last_updated timestamptz default now()
);

-- indexes
create index on articles(signal_category);
create index on articles(created_at desc);
create index on articles(published_at desc);
create index on article_entities(entity_id);
create index on article_entities(article_id);
