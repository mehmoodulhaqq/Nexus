
-- =====================================================
-- NEXUS — INITIAL DATABASE SCHEMA
-- 13 core tables + private file storage
-- =====================================================

-- -----------------------------------------------------
-- 1. Updated-at trigger function
-- -----------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------
-- 2. Profiles
-- -----------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------
-- 3. Business settings
-- -----------------------------------------------------

create table public.business_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null default '',
  email text,
  phone text,
  website text,
  address text,
  city text,
  country text,
  tax_number text,
  default_currency varchar(3) not null default 'USD',
  invoice_prefix text not null default 'INV',
  proposal_prefix text not null default 'PROP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint business_currency_format
    check (default_currency ~ '^[A-Z]{3}$')
);

-- -----------------------------------------------------
-- 4. Clients
-- -----------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  address text,
  website text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint clients_id_user_unique unique (id, user_id)
);

-- -----------------------------------------------------
-- 5. Projects
-- -----------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid,
  title text not null,
  description text,
  category text,
  status text not null default 'active'
    check (status in ('active', 'completed', 'on_hold', 'cancelled')),
  progress integer not null default 0
    check (progress between 0 and 100),
  budget numeric(12, 2) not null default 0
    check (budget >= 0),
  currency varchar(3) not null default 'USD'
    check (currency ~ '^[A-Z]{3}$'),
  start_date date,
  deadline date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint projects_id_user_unique unique (id, user_id),

  constraint projects_client_owner_fk
    foreign key (client_id, user_id)
    references public.clients(id, user_id)
    on delete set null (client_id)
);

-- -----------------------------------------------------
-- 6. Project tasks
-- -----------------------------------------------------

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null,
  title text not null,
  description text,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed')),
  position integer not null default 0,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint project_tasks_project_owner_fk
    foreign key (project_id, user_id)
    references public.projects(id, user_id)
    on delete cascade
);

-- -----------------------------------------------------
-- 7. Project attachments
-- -----------------------------------------------------

create table public.project_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null,
  file_name text not null,
  file_path text not null,
  file_type text,
  file_size bigint check (file_size is null or file_size >= 0),
  created_at timestamptz not null default now(),

  constraint project_attachments_project_owner_fk
    foreign key (project_id, user_id)
    references public.projects(id, user_id)
    on delete cascade
);

-- -----------------------------------------------------
-- 8. Invoices
-- -----------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  invoice_number text not null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'paid', 'partially_paid')),
  issue_date date not null default current_date,
  due_date date not null,
  currency varchar(3) not null default 'USD'
    check (currency ~ '^[A-Z]{3}$'),

  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount_type text check (discount_type in ('fixed', 'percent')),
  discount_value numeric(12, 2) not null default 0 check (discount_value >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  tax_rate numeric(7, 4) not null default 0 check (tax_rate >= 0),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),

  notes text,
  payment_terms text,

  business_snapshot jsonb not null default '{}'::jsonb,
  client_snapshot jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint invoices_id_user_unique unique (id, user_id),
  constraint invoices_number_user_unique unique (user_id, invoice_number),
  constraint invoices_dates_valid check (due_date >= issue_date),
  constraint invoices_paid_not_over_total check (amount_paid <= total),

  constraint invoices_client_owner_fk
    foreign key (client_id, user_id)
    references public.clients(id, user_id),

  constraint invoices_project_owner_fk
    foreign key (project_id, user_id)
    references public.projects(id, user_id)
    on delete set null (project_id)
);

-- -----------------------------------------------------
-- 9. Invoice items
-- -----------------------------------------------------

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null,
  description text not null,
  quantity numeric(12, 2) not null default 1 check (quantity > 0),
  rate numeric(12, 2) not null default 0 check (rate >= 0),
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),

  constraint invoice_items_invoice_owner_fk
    foreign key (invoice_id, user_id)
    references public.invoices(id, user_id)
    on delete cascade
);

-- -----------------------------------------------------
-- 10. Payments
-- -----------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  payment_date date not null default current_date,
  method text not null default 'other'
    check (method in ('bank_transfer', 'cash', 'paypal', 'other')),
  reference text,
  note text,
  created_at timestamptz not null default now(),

  constraint payments_invoice_owner_fk
    foreign key (invoice_id, user_id)
    references public.invoices(id, user_id)
    on delete cascade
);

-- -----------------------------------------------------
-- 11. Proposals
-- -----------------------------------------------------

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  proposal_number text not null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'declined')),
  title text not null,
  overview text not null default '',
  requirements text,
  scope text not null default '',
  deliverables jsonb not null default '[]'::jsonb,
  timeline text,
  pricing numeric(12, 2) check (pricing is null or pricing >= 0),
  currency varchar(3) not null default 'USD'
    check (currency ~ '^[A-Z]{3}$'),
  valid_until date,
  terms text,
  notes text,

  business_snapshot jsonb not null default '{}'::jsonb,
  client_snapshot jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint proposals_id_user_unique unique (id, user_id),
  constraint proposals_number_user_unique unique (user_id, proposal_number),

  constraint proposals_client_owner_fk
    foreign key (client_id, user_id)
    references public.clients(id, user_id),

  constraint proposals_project_owner_fk
    foreign key (project_id, user_id)
    references public.projects(id, user_id)
    on delete set null (project_id)
);

-- -----------------------------------------------------
-- 12. AI conversations
-- -----------------------------------------------------

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  tool text not null default 'general_chat'
    check (tool in (
      'proposal_writer',
      'invoice_assistant',
      'email_writer',
      'project_assistant',
      'general_chat'
    )),
  context_type text
    check (context_type in ('client', 'project', 'invoice', 'proposal')),
  context_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint ai_context_pair_valid
    check (
      (context_type is null and context_id is null)
      or (context_type is not null and context_id is not null)
    ),

  -- Required by the composite foreign key in ai_messages.
  constraint ai_conversations_id_user_unique
    unique (id, user_id)
);

-- -----------------------------------------------------
-- 13. AI messages
-- -----------------------------------------------------

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint ai_messages_conversation_owner_fk
    foreign key (conversation_id, user_id)
    references public.ai_conversations(id, user_id)
    on delete cascade
);

-- -----------------------------------------------------
-- 14. Activity logs
-- -----------------------------------------------------

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null
    check (entity_type in ('client', 'project', 'invoice', 'proposal', 'payment')),
  entity_id uuid,
  action text not null,
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =====================================================
-- INDEXES
-- =====================================================

create index projects_user_status_idx
  on public.projects(user_id, status);

create index projects_client_idx
  on public.projects(client_id);

create index project_tasks_project_idx
  on public.project_tasks(project_id, position);

create index project_attachments_project_idx
  on public.project_attachments(project_id);

create index invoices_user_status_idx
  on public.invoices(user_id, status);

create index invoices_due_date_idx
  on public.invoices(user_id, due_date);

create index invoices_client_idx
  on public.invoices(client_id);

create index invoice_items_invoice_idx
  on public.invoice_items(invoice_id, position);

create index payments_invoice_idx
  on public.payments(invoice_id, payment_date);

create index proposals_user_status_idx
  on public.proposals(user_id, status);

create index proposals_client_idx
  on public.proposals(client_id);

create index ai_conversations_user_updated_idx
  on public.ai_conversations(user_id, updated_at desc);

create index ai_messages_conversation_idx
  on public.ai_messages(conversation_id, created_at);

create index activity_logs_user_created_idx
  on public.activity_logs(user_id, created_at desc);

-- =====================================================
-- UPDATED_AT TRIGGERS
-- =====================================================

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'business_settings',
    'clients',
    'projects',
    'project_tasks',
    'invoices',
    'proposals',
    'ai_conversations'
  ]
  loop
    execute format(
      'create trigger set_%I_updated_at
       before update on public.%I
       for each row execute function public.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================

alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_attachments enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.proposals enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.activity_logs enable row level security;

-- Profiles use id as the owner column.
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can delete their own profile"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- All other tables use user_id as the owner column.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'business_settings',
    'clients',
    'projects',
    'project_tasks',
    'project_attachments',
    'invoices',
    'invoice_items',
    'payments',
    'proposals',
    'ai_conversations',
    'ai_messages',
    'activity_logs'
  ]
  loop
    execute format(
      'create policy "Users can read their own %1$s"
       on public.%1$I for select to authenticated
       using ((select auth.uid()) = user_id)',
      table_name
    );

    execute format(
      'create policy "Users can insert their own %1$s"
       on public.%1$I for insert to authenticated
       with check ((select auth.uid()) = user_id)',
      table_name
    );

    execute format(
      'create policy "Users can update their own %1$s"
       on public.%1$I for update to authenticated
       using ((select auth.uid()) = user_id)
       with check ((select auth.uid()) = user_id)',
      table_name
    );

    execute format(
      'create policy "Users can delete their own %1$s"
       on public.%1$I for delete to authenticated
       using ((select auth.uid()) = user_id)',
      table_name
    );
  end loop;
end;
$$;

-- Explicit table grants: RLS still controls which rows are accessible.
revoke all on all tables in schema public from anon, authenticated;

grant select, insert, update, delete
  on all tables in schema public to authenticated;

-- =====================================================
-- PRIVATE FILE STORAGE
-- =====================================================

insert into storage.buckets (id, name, public)
values ('nexus-files', 'nexus-files', false)
on conflict (id) do nothing;

create policy "Users can read their own Nexus files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'nexus-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload their own Nexus files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nexus-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own Nexus files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'nexus-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'nexus-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own Nexus files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nexus-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
