-- =====================================================================
-- VALHALLA · Deshacer la fase B6 (Propuestas del alumno)
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase solo si hay que volver atrás después de
-- b6_propuestas.sql. Se puede ejecutar varias veces.
--
-- Qué hace:
--   * Deja las políticas del alumno en student_sets y el candado
--     (b3_student_sets_lock_keys) exactamente como en b3_1_registro_alumno.sql.
--   * Quita las funciones b6_extra_set_ok, b6_swap_set_ok y b6_muscle_zone.
--   * Quita la columna swap_for SOLO si ninguna serie la usa. Si hay cambios de
--     ejercicio ya registrados, la columna se conserva (aviso en "Messages"): borrarla
--     haría que esas series se vean como un ejercicio desconocido en la app.
--
-- Qué NO hace:
--   * No borra filas: las series extra y los cambios ya registrados se conservan y el
--     entrenador los sigue viendo; el alumno ya no puede crear ni modificar series así.
--   * No toca b3_set_fits_program, b5_free_set_ok, la regla de fecha ni can_self_log.
-- =====================================================================

begin;

-- Copia de b3_1_registro_alumno.sql (sección 2). Va primero: las políticas usan las funciones B6.
drop policy if exists student_sets_student_insert on public.student_sets;
create policy student_sets_student_insert on public.student_sets
for insert to authenticated
with check (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and notes is null
  and public.b3_student_date_ok(session_date)
  and public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
);

drop policy if exists student_sets_student_update on public.student_sets;
create policy student_sets_student_update on public.student_sets
for update to authenticated
using (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and public.b3_student_date_ok(session_date)
  and public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
)
with check (
  public.my_can_self_log(owner_id, client_id)
  and auth_user_id = (select auth.uid())
  and coach_validated = false
  and notes is null
  and public.b3_student_date_ok(session_date)
  and public.b3_set_fits_program(owner_id, client_id, assignment_id, day_id, exercise_id, set_type, set_number)
);

-- Copia de b3_1_registro_alumno.sql (sección 3): el candado sin swap_for.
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
      or new.created_at is distinct from old.created_at then
      raise exception using errcode = '42501', message = 'B3_SERIE_BLOQUEADA: el alumno no puede mover una serie';
    end if;
  end if;
  return new;
end;
$$;

drop function if exists public.b6_swap_set_ok(uuid, text, text, text, text, text, integer, text);
drop function if exists public.b6_extra_set_ok(uuid, text, text, text, text, text, integer);
drop function if exists public.b6_muscle_zone(text);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'student_sets' and column_name = 'swap_for'
  ) then
    if exists (select 1 from public.student_sets where swap_for is not null) then
      raise notice 'B6: hay series con swap_for; la columna se conserva (la app la sigue leyendo).';
    else
      alter table public.student_sets drop constraint if exists student_sets_swap_for_len;
      alter table public.student_sets drop column if exists swap_for;
    end if;
  end if;
end;
$$;

commit;
