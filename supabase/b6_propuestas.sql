-- =====================================================================
-- VALHALLA · Fase B6 · Propuestas del alumno (serie extra y cambio de ejercicio)
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de b3_1_registro_alumno.sql y
-- b5_entrenamiento_libre.sql. Se puede ejecutar varias veces.
-- Para volver atrás: b6_propuestas_deshacer.sql.
-- Prueba (datos falsos, todo se deshace): b6_prueba_propuestas.sql.
-- Requiere la app del entrenador v0.9.69 o más nueva (lee swap_for; las anteriores no
-- saben que una serie es propuesta). Ejecutar ANTES de la app del alumno que propone.
--
-- Qué hace:
--   * Agrega la columna student_sets.swap_for (texto, opcional, hasta 120): id del
--     ejercicio del programa que el alumno reemplazó. Vacía = serie como siempre.
--   * b6_extra_set_ok: serie extra = S de un ejercicio del día publicado, número
--     sets+1 o sets+2 (hasta 2 series más que las del programa).
--   * b6_swap_set_ok: cambio = S de un ejercicio de data.library (la galería publicada)
--     en un día del programa, en vez de swap_for (un ejercicio de ese día), de la MISMA
--     ZONA: el músculo principal del nuevo cae en la zona del principal o de un secundario
--     del reemplazado (pecho = una zona). Número 1 a sets+2 del reemplazado (máximo 10).
--   * Las políticas del alumno en student_sets aceptan además esas series:
--       sin swap_for: b3_set_fits_program (igual que antes) o b6_extra_set_ok;
--       con swap_for: b6_swap_set_ok.
--   * El candado trg_student_sets_lock_keys también impide cambiar swap_for.
--
-- Qué NO cambia:
--   * b3_set_fits_program ni b5_free_set_ok (no se tocan).
--   * can_self_log, la regla de fecha (hoy y hasta 3 días atrás), notes vacío,
--     coach_validated = false, ni que el alumno nunca borra.
--   * No crea ni borra tablas ni filas. No toca coach_state ni student_programs.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Columna nueva (solo agrega)
-- ---------------------------------------------------------------------
alter table public.student_sets add column if not exists swap_for text;
alter table public.student_sets drop constraint if exists student_sets_swap_for_len;
alter table public.student_sets
  add constraint student_sets_swap_for_len check (swap_for is null or char_length(swap_for) between 1 and 120);

-- ---------------------------------------------------------------------
-- 2. Funciones
-- ---------------------------------------------------------------------

-- Músculo de la galería -> zona (la misma tabla que assets/js/muscle-map-core.js; pecho = 'pecho').
create or replace function public.b6_muscle_zone(p_muscle text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case coalesce(p_muscle, '')
    when 'chest' then 'pecho'
    when 'quadriceps' then 'cuadriceps'
    when 'hamstrings' then 'isquios'
    when 'calves' then 'gemelos'
    when 'glutes' then 'gluteoMayor'
    when 'abductors' then 'gluteoMedio'
    when 'adductors' then 'aductores'
    when 'lats' then 'dorsales'
    when 'upper_back' then 'espaldaMedia'
    when 'mid_back' then 'espaldaMedia'
    when 'traps' then 'trapecio'
    when 'spinal_erectors' then 'lumbar'
    when 'front_delts' then 'hombros'
    when 'lateral_delts' then 'hombros'
    when 'rear_delts' then 'hombros'
    when 'biceps' then 'biceps'
    when 'triceps' then 'triceps'
    when 'abdominals' then 'core'
    when 'obliques' then 'core'
    when 'core' then 'core'
    else ''
  end;
$$;

-- Serie extra: S, ejercicio del día publicado y activo, número sets+1 o sets+2.
create or replace function public.b6_extra_set_ok(
  p_owner_id uuid,
  p_client_id text,
  p_assignment_id text,
  p_day_id text,
  p_exercise_id text,
  p_set_type text,
  p_set_number integer
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_set_type = 'S'
     and p_day_id <> 'libre'
     and exists (
       select 1
       from public.student_programs sp
       cross join lateral jsonb_array_elements(
         case when jsonb_typeof(sp.data -> 'days') = 'array' then sp.data -> 'days' else '[]'::jsonb end
       ) as d(day)
       cross join lateral jsonb_array_elements(
         case when jsonb_typeof(d.day -> 'exercises') = 'array' then d.day -> 'exercises' else '[]'::jsonb end
       ) as e(ex)
       where sp.owner_id = p_owner_id
         and sp.client_id = p_client_id
         and sp.assignment_id = p_assignment_id
         and sp.active
         and d.day ->> 'id' = p_day_id
         and e.ex ->> 'id' = p_exercise_id
         and jsonb_typeof(e.ex -> 'sets') = 'number'
         and floor((e.ex ->> 'sets')::numeric)::integer >= 1
         and p_set_number between floor((e.ex ->> 'sets')::numeric)::integer + 1
                              and floor((e.ex ->> 'sets')::numeric)::integer + 2
     );
$$;

-- Cambio de ejercicio: S, ejercicio de data.library en vez de p_swap_for (ejercicio del día),
-- misma zona (principal o secundario del reemplazado), número 1 a sets+2 (máximo 10).
create or replace function public.b6_swap_set_ok(
  p_owner_id uuid,
  p_client_id text,
  p_assignment_id text,
  p_day_id text,
  p_exercise_id text,
  p_set_type text,
  p_set_number integer,
  p_swap_for text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_set_type = 'S'
     and p_day_id <> 'libre'
     and coalesce(p_swap_for, '') <> ''
     and p_set_number >= 1
     and exists (
       select 1
       from public.student_programs sp
       cross join lateral jsonb_array_elements(
         case when jsonb_typeof(sp.data -> 'days') = 'array' then sp.data -> 'days' else '[]'::jsonb end
       ) as d(day)
       cross join lateral jsonb_array_elements(
         case when jsonb_typeof(d.day -> 'exercises') = 'array' then d.day -> 'exercises' else '[]'::jsonb end
       ) as e(ex)
       cross join lateral jsonb_array_elements(
         case when jsonb_typeof(sp.data -> 'library') = 'array' then sp.data -> 'library' else '[]'::jsonb end
       ) as l(item)
       where sp.owner_id = p_owner_id
         and sp.client_id = p_client_id
         and sp.assignment_id = p_assignment_id
         and sp.active
         and d.day ->> 'id' = p_day_id
         and e.ex ->> 'id' = p_swap_for
         and coalesce(l.item ->> 'id', '') <> ''
         and l.item ->> 'id' = p_exercise_id
         and p_set_number <= least(10,
               case when jsonb_typeof(e.ex -> 'sets') = 'number' then greatest(1, floor((e.ex ->> 'sets')::numeric)::integer) else 1 end + 2)
         and public.b6_muscle_zone(l.item ->> 'muscle') <> ''
         and public.b6_muscle_zone(l.item ->> 'muscle') in (
           select public.b6_muscle_zone(e.ex ->> 'primaryMuscle')
           union all
           select public.b6_muscle_zone(m.value)
           from jsonb_array_elements_text(
             case when jsonb_typeof(e.ex -> 'secondaryMuscles') = 'array' then e.ex -> 'secondaryMuscles' else '[]'::jsonb end
           ) as m(value)
         )
     );
$$;

revoke all on function public.b6_muscle_zone(text) from public, anon;
revoke all on function public.b6_extra_set_ok(uuid, text, text, text, text, text, integer) from public, anon;
revoke all on function public.b6_swap_set_ok(uuid, text, text, text, text, text, integer, text) from public, anon;
grant execute on function public.b6_muscle_zone(text) to authenticated;
grant execute on function public.b6_extra_set_ok(uuid, text, text, text, text, text, integer) to authenticated;
grant execute on function public.b6_swap_set_ok(uuid, text, text, text, text, text, integer, text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Políticas del alumno en student_sets (las del entrenador no cambian)
-- ---------------------------------------------------------------------
drop policy if exists student_sets_student_insert on public.student_sets;
create policy student_sets_student_insert on public.student_sets
for insert to authenticated
with check (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and notes is null
  and public.b3_student_date_ok(session_date)
  and (
    (swap_for is null and (
      public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
      or public.b6_extra_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)))
    or (swap_for is not null
      and public.b6_swap_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number, swap_for))
  )
);

drop policy if exists student_sets_student_update on public.student_sets;
create policy student_sets_student_update on public.student_sets
for update to authenticated
using (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and public.b3_student_date_ok(session_date)
  and (
    (swap_for is null and (
      public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
      or public.b6_extra_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)))
    or (swap_for is not null
      and public.b6_swap_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number, swap_for))
  )
)
with check (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and notes is null
  and public.b3_student_date_ok(session_date)
  and (
    (swap_for is null and (
      public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
      or public.b6_extra_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)))
    or (swap_for is not null
      and public.b6_swap_set_ok(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number, swap_for))
  )
);
-- Sigue sin política de DELETE para alumnos: solo el entrenador borra series.

-- ---------------------------------------------------------------------
-- 4. Candado: igual que en b3_1_registro_alumno.sql, más swap_for
-- ---------------------------------------------------------------------
create or replace function public.b3_student_sets_lock_keys()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not public.is_coach() then
    if new.owner_id is distinct from old.owner_id
      or new.client_id is distinct from old.client_id
      or new.auth_user_id is distinct from old.auth_user_id
      or new.assignment_id is distinct from old.assignment_id
      or new.session_date is distinct from old.session_date
      or new.day_id is distinct from old.day_id
      or new.exercise_id is distinct from old.exercise_id
      or new.set_type is distinct from old.set_type
      or new.set_number is distinct from old.set_number
      or new.swap_for is distinct from old.swap_for
      or new.created_at is distinct from old.created_at then
      raise exception using errcode = '42501', message = 'B3_SERIE_BLOQUEADA: el alumno no puede mover una serie';
    end if;
  end if;
  return new;
end;
$$;

commit;
