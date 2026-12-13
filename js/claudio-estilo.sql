-- ============================================================
-- Claudio aprende el estilo de TODOS los empleados:
--   ia_estilo_reglas    reglas de estilo/comportamiento (valen para todos)
--   ia_resena_sesiones  primera versión → cambios pedidos → versión final de cada reseña creada con Claudio
-- Ejecutar una vez en Supabase > SQL Editor.
-- La función «claude» escribe con la service role (se salta RLS); el navegador solo puede LEER lo indicado aquí.
-- ============================================================

create or replace function public.es_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'Administrador' and active)
$$;

-- 1) Reglas de estilo compartidas
create table if not exists public.ia_estilo_reglas (
  id         uuid primary key default gen_random_uuid(),
  texto      text not null check (char_length(texto) between 8 and 300),
  ambito     text not null default 'resenas' check (ambito in ('resenas','general')),
  estado     text not null default 'activa'  check (estado in ('activa','pendiente','desactivada')),
  veces      int  not null default 1,                       -- cuántas veces se ha vuelto a pedir
  origen     text not null default 'peticion' check (origen in ('peticion','comparacion')),
  user_id    uuid references public.profiles(id) on delete set null,      -- quién la originó
  reemplaza  uuid references public.ia_estilo_reglas(id) on delete set null, -- regla a la que sustituye al aprobarse
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ia_estilo_reglas_estado on public.ia_estilo_reglas (estado, ambito);
alter table public.ia_estilo_reglas enable row level security;
drop policy if exists ia_estilo_reglas_ver   on public.ia_estilo_reglas;
drop policy if exists ia_estilo_reglas_admin on public.ia_estilo_reglas;
create policy ia_estilo_reglas_ver   on public.ia_estilo_reglas for select to authenticated using (estado = 'activa' or public.es_admin());
create policy ia_estilo_reglas_admin on public.ia_estilo_reglas for all    to authenticated using (public.es_admin()) with check (public.es_admin());

-- 2) Sesiones de reseña: lo que Claudio escribió la primera vez, lo que le pidieron cambiar y cómo quedó
create table if not exists public.ia_resena_sesiones (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid,                                      -- informativo (sin FK: borrar un chat no borra lo aprendido)
  user_id         uuid references public.profiles(id) on delete set null,
  juego           text not null,
  encargo         text,                                      -- lo que se le pidió al crearla
  inicial         text not null,                             -- PRIMERA VERSIÓN escrita por Claudio
  peticiones      jsonb not null default '[]'::jsonb,        -- CAMBIOS pedidos: [{t, texto}]
  final           text,                                      -- VERSIÓN FINAL (la publicada; antes, la última vista en pantalla)
  estado          text not null default 'abierta' check (estado in ('abierta','cerrada','analizada','descartada')),
  review_id       text,                                      -- reseña publicada con la que se comparó
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  cerrada_en      timestamptz
);
create index if not exists ia_resena_sesiones_abiertas on public.ia_resena_sesiones (estado, created_at);
create index if not exists ia_resena_sesiones_user on public.ia_resena_sesiones (user_id, estado);
alter table public.ia_resena_sesiones enable row level security;
drop policy if exists ia_resena_sesiones_admin on public.ia_resena_sesiones;
create policy ia_resena_sesiones_admin on public.ia_resena_sesiones for select to authenticated using (public.es_admin());
