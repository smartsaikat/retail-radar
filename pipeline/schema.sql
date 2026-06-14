-- articles
create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null unique,
  source text,
  published_at timestamptz,
  summary text,
  sentiment float check (sentiment >= -1.0 and sentiment <= 1.0),
  signal_category text,
  created_at timestamptz default now()
);

-- entities
create table if not exists entities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  type text check (type in ('company','brand','person','retailer','category')),
  description text,
  founded_year int,
  hq_country text
);

-- article_entities (junction)
create table if not exists article_entities (
  article_id uuid references articles(id) on delete cascade,
  entity_id uuid references entities(id) on delete cascade,
  role text check (role in ('subject','mentioned','acquirer','target')),
  primary key (article_id, entity_id, role)
);

-- market_maps
create table if not exists market_maps (
  id uuid primary key default gen_random_uuid(),
  category text not null unique,
  generated_at timestamptz default now(),
  competitive_snapshot jsonb,
  trend_timeline jsonb default '[]'::jsonb
);

-- company_profiles
create table if not exists company_profiles (
  entity_id uuid primary key references entities(id) on delete cascade,
  market_position text,
  key_products jsonb,
  recent_moves jsonb,
  last_updated timestamptz default now()
);

-- indexes
create index if not exists idx_articles_signal_category on articles(signal_category);
create index if not exists idx_articles_created_at on articles(created_at desc);
create index if not exists idx_articles_published_at on articles(published_at desc);
create index if not exists idx_article_entities_entity_id on article_entities(entity_id);
create index if not exists idx_article_entities_article_id on article_entities(article_id);
create index if not exists idx_articles_category_published on articles(signal_category, published_at desc);
create index if not exists idx_entities_name on entities(name);
create index if not exists idx_market_maps_generated_at on market_maps(generated_at desc);
create index if not exists idx_company_profiles_last_updated on company_profiles(last_updated);
