-- Administración > Liga de Clubes: documentación de la liga (archivos, enlaces,
-- notas y tareas). Solo el director.
--
-- Pegar entero en Supabase > SQL Editor > Run. Se puede repetir sin problema.

create table if not exists liga_clubes_items (
  id             bigint generated always as identity primary key,
  categoria      text not null,
  titulo         text not null,
  nota           text,
  enlace         text,
  archivo_ruta   text,   -- ruta dentro del almacén privado "liga-clubes"
  archivo_nombre text,
  es_tarea       boolean not null default false,
  hecho          boolean not null default false,
  creado_por     uuid references perfiles (id),
  creado_en      timestamptz not null default now()
);

alter table liga_clubes_items enable row level security;
drop policy if exists p_liga_clubes_items on liga_clubes_items;
create policy p_liga_clubes_items on liga_clubes_items
  for all using (es_director()) with check (es_director());

insert into storage.buckets (id, name, public)
values ('liga-clubes', 'liga-clubes', false)
on conflict (id) do nothing;

drop policy if exists p_liga_clubes_archivos on storage.objects;
create policy p_liga_clubes_archivos on storage.objects
  for all to authenticated
  using (bucket_id = 'liga-clubes' and es_director())
  with check (bucket_id = 'liga-clubes' and es_director());
