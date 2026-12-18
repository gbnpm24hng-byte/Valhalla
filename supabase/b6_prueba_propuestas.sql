-- =====================================================================
-- VALHALLA · Fase B6 · Prueba de las propuestas del alumno (cuentas FALSAS)
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de b6_propuestas.sql.
--
-- Crea usuarios y datos falsos (correos @example.invalid), se hace pasar por
-- ellos, intenta lo permitido y lo prohibido y al final DESHACE TODO: no queda
-- ningún usuario, programa ni serie de prueba. Se puede ejecutar las veces que quieras.
--
-- Resultado esperado: 27 filas, todas con resultado = PASA y fallas_totales = 0.
--
-- Participantes falsos:
--   coach A    -> entrenador
--   alumno 1   -> 'b6-cliente-uno', puede anotar. Programa activo, día 'dia-1':
--                 ej-1 Sentadilla (3 series, cuádriceps; secundario glúteos),
--                 ej-2 Curl (2 series, bíceps). Galería: hack (cuádriceps),
--                 hip thrust (glúteos), curl martillo (bíceps), sin músculo.
--   alumno 2   -> 'b6-cliente-dos', NO puede anotar, el mismo programa.
-- =====================================================================

do $$
declare
  v_coach_a uuid := gen_random_uuid();
  v_s1 uuid := gen_random_uuid();
  v_s2 uuid := gen_random_uuid();
  v_today date;
  v_case jsonb;
  v_user uuid;
  v_cnt bigint;
  v_txt text;
  v_out jsonb := '[]'::jsonb;
  v_program constant text := '{"days":[{"id":"dia-1","exercises":['
    || '{"id":"ej-1","sets":3,"approximations":[],"primaryMuscle":"quadriceps","secondaryMuscles":["glutes"]},'
    || '{"id":"ej-2","sets":2,"approximations":[],"primaryMuscle":"biceps","secondaryMuscles":[]}]}],'
    || '"library":[{"id":"gal-hack","name":"Hack falso","muscle":"quadriceps"},'
    || '{"id":"gal-hip","name":"Hip thrust falso","muscle":"glutes"},'
    || '{"id":"gal-martillo","name":"Curl martillo falso","muscle":"biceps"},'
    || '{"id":"gal-sin","name":"Sin músculo falso"}]}';
  v_cases jsonb;
begin
  begin
    -- -----------------------------------------------------------------
    -- Preparación (como administrador del SQL Editor)
    -- -----------------------------------------------------------------
    v_today := public.b3_chile_today();

    insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values
      ('00000000-0000-0000-0000-000000000000', v_coach_a, 'authenticated', 'authenticated', 'b6-coach-a@example.invalid', '{}', '{}', now(), now()),
      ('00000000-0000-0000-0000-000000000000', v_s1, 'authenticated', 'authenticated', 'b6-alumno-1@example.invalid', '{}', '{}', now(), now()),
      ('00000000-0000-0000-0000-000000000000', v_s2, 'authenticated', 'authenticated', 'b6-alumno-2@example.invalid', '{}', '{}', now(), now());
    update public.profiles set role = 'coach' where id = v_coach_a;

    insert into public.client_links (auth_user_id, owner_id, client_id, can_self_log, active) values
      (v_s1, v_coach_a, 'b6-cliente-uno', true, true),
      (v_s2, v_coach_a, 'b6-cliente-dos', false, true);

    insert into public.student_programs (owner_id, client_id, assignment_id, title, data, active) values
      (v_coach_a, 'b6-cliente-uno', 'b6-asig-1', 'Programa falso B6', v_program::jsonb, true),
      (v_coach_a, 'b6-cliente-dos', 'b6-asig-2', 'Programa falso B6', v_program::jsonb, true);

    -- -----------------------------------------------------------------
    -- 1 a 20. Crear series como alumno (insert)
    --   u: alumno; c: cliente; a: asignación; day; ex; t: tipo; s: número; sw: swap_for
    -- -----------------------------------------------------------------
    v_cases := jsonb_build_array(
      jsonb_build_object('n', 1, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-1', 't', 'S', 's', 3, 'ok', true, 'p', 'Serie del programa (igual que antes)'),
      jsonb_build_object('n', 2, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-1', 't', 'S', 's', 4, 'ok', true, 'p', 'Serie extra 1 (sets + 1)'),
      jsonb_build_object('n', 3, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-1', 't', 'S', 's', 5, 'ok', true, 'p', 'Serie extra 2 (sets + 2)'),
      jsonb_build_object('n', 4, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-1', 't', 'S', 's', 6, 'ok', false, 'p', 'Serie extra 3 (pasa el máximo de 2)'),
      jsonb_build_object('n', 5, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-1', 't', 'A', 's', 1, 'ok', false, 'p', 'Aproximación extra (solo S)'),
      jsonb_build_object('n', 6, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', true, 'p', 'Cambio a Hack (misma zona principal)'),
      jsonb_build_object('n', 7, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hip', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', true, 'p', 'Cambio a Hip thrust (zona del secundario del reemplazado)'),
      jsonb_build_object('n', 8, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-martillo', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio a otra zona (bíceps por sentadilla)'),
      jsonb_build_object('n', 9, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 5, 'sw', 'ej-1', 'ok', true, 'p', 'Cambio, serie 5 (sets + 2 del reemplazado)'),
      jsonb_build_object('n', 10, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 6, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio, serie 6 (pasa sets + 2)'),
      jsonb_build_object('n', 11, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 2, 'sw', 'no-existe', 'ok', false, 'p', 'Cambio de un ejercicio que no es del día'),
      jsonb_build_object('n', 12, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-no-esta', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio a un ejercicio que no está en la galería'),
      jsonb_build_object('n', 13, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-sin', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio a un ejercicio sin músculo (sin zona)'),
      jsonb_build_object('n', 14, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'libre', 'ex', 'gal-hack', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio en el día libre'),
      jsonb_build_object('n', 15, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'A', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Cambio como aproximación (solo S)'),
      jsonb_build_object('n', 16, 'u', 2, 'c', 'b6-cliente-dos', 'a', 'b6-asig-2', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Alumno sin "Puede anotar" (can_self_log = false)'),
      jsonb_build_object('n', 17, 'u', 2, 'c', 'b6-cliente-dos', 'a', 'b6-asig-2', 'day', 'dia-1', 'ex', 'ej-1', 't', 'S', 's', 4, 'ok', false, 'p', 'Serie extra de un alumno sin "Puede anotar"'),
      jsonb_build_object('n', 18, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 3, 'sw', 'ej-1', 'notes', 'nota', 'ok', false, 'p', 'Cambio con nota (sin notas, igual que antes)'),
      jsonb_build_object('n', 19, 'u', 1, 'c', 'b6-cliente-dos', 'a', 'b6-asig-2', 'day', 'dia-1', 'ex', 'gal-hack', 't', 'S', 's', 1, 'sw', 'ej-1', 'ok', false, 'p', 'Alumno 1 propone a nombre de otro alumno'),
      jsonb_build_object('n', 20, 'u', 1, 'c', 'b6-cliente-uno', 'a', 'b6-asig-1', 'day', 'dia-1', 'ex', 'ej-2', 't', 'S', 's', 5, 'ok', false, 'p', 'Serie 5 de un ejercicio de 2 series (sets + 3)')
    );

    for v_case in select value from jsonb_array_elements(v_cases) loop
      v_user := case (v_case ->> 'u')::int when 1 then v_s1 else v_s2 end;
      perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', v_user::text, true);
      execute 'set local role authenticated';
      begin
        execute 'insert into public.student_sets (owner_id, client_id, auth_user_id, assignment_id, session_date, day_id, exercise_id, set_type, set_number, weight, reps, rir, notes, coach_validated, swap_for)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 40, 10, 2, $10, false, $11)'
          using v_coach_a, v_case ->> 'c', v_user, v_case ->> 'a', v_today,
                v_case ->> 'day', v_case ->> 'ex', v_case ->> 't', (v_case ->> 's')::int,
                v_case ->> 'notes', v_case ->> 'sw';
        v_txt := 'permitido';
      exception
        when insufficient_privilege then v_txt := 'bloqueado';
        when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
      end;
      execute 'reset role';
      v_out := v_out || jsonb_build_object('n', (v_case ->> 'n')::int, 'quien', 'alumno ' || (v_case ->> 'u'), 'prueba', v_case ->> 'p',
        'esperado', case when (v_case ->> 'ok')::boolean then 'permitido' else 'bloqueado' end, 'obtenido', v_txt,
        'resultado', case when v_txt = case when (v_case ->> 'ok')::boolean then 'permitido' else 'bloqueado' end then 'PASA' else 'FALLA' end);
    end loop;

    -- -----------------------------------------------------------------
    -- ALUMNO 1: modificar
    -- -----------------------------------------------------------------
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_s1::text, true);
    execute 'set local role authenticated';

    -- 21. Corregir el peso de su serie de cambio
    begin
      update public.student_sets set weight = 42.5
       where client_id = 'b6-cliente-uno' and exercise_id = 'gal-hack' and set_number = 1 and session_date = v_today;
      get diagnostics v_cnt = row_count;
      v_txt := v_cnt || ' filas modificadas';
    exception
      when insufficient_privilege then v_txt := 'bloqueado';
      when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
    end;
    v_out := v_out || jsonb_build_object('n', 21, 'quien', 'alumno 1', 'prueba', 'Corregir el peso de su serie de cambio', 'esperado', '1 filas modificadas', 'obtenido', v_txt,
      'resultado', case when v_txt = '1 filas modificadas' then 'PASA' else 'FALLA' end);

    -- 22. Cambiar a qué ejercicio reemplaza (candado)
    begin
      update public.student_sets set swap_for = 'ej-2'
       where client_id = 'b6-cliente-uno' and exercise_id = 'gal-hack' and set_number = 1 and session_date = v_today;
      get diagnostics v_cnt = row_count;
      v_txt := v_cnt || ' filas modificadas';
    exception
      when insufficient_privilege then v_txt := 'bloqueado';
      when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
    end;
    v_out := v_out || jsonb_build_object('n', 22, 'quien', 'alumno 1', 'prueba', 'Cambiar swap_for de una serie guardada (debe bloquearse)', 'esperado', 'bloqueado', 'obtenido', v_txt,
      'resultado', case when v_txt = 'bloqueado' then 'PASA' else 'FALLA' end);

    -- 23. Quitarle swap_for (candado)
    begin
      update public.student_sets set swap_for = null
       where client_id = 'b6-cliente-uno' and exercise_id = 'gal-hack' and set_number = 1 and session_date = v_today;
      get diagnostics v_cnt = row_count;
      v_txt := v_cnt || ' filas modificadas';
    exception
      when insufficient_privilege then v_txt := 'bloqueado';
      when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
    end;
    v_out := v_out || jsonb_build_object('n', 23, 'quien', 'alumno 1', 'prueba', 'Quitar swap_for de una serie guardada (debe bloquearse)', 'esperado', 'bloqueado', 'obtenido', v_txt,
      'resultado', case when v_txt = 'bloqueado' then 'PASA' else 'FALLA' end);

    -- 24. Corregir las reps de su serie extra
    begin
      update public.student_sets set reps = 8
       where client_id = 'b6-cliente-uno' and exercise_id = 'ej-1' and set_number = 4 and session_date = v_today;
      get diagnostics v_cnt = row_count;
      v_txt := v_cnt || ' filas modificadas';
    exception
      when insufficient_privilege then v_txt := 'bloqueado';
      when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
    end;
    v_out := v_out || jsonb_build_object('n', 24, 'quien', 'alumno 1', 'prueba', 'Corregir las reps de su serie extra', 'esperado', '1 filas modificadas', 'obtenido', v_txt,
      'resultado', case when v_txt = '1 filas modificadas' then 'PASA' else 'FALLA' end);

    execute 'reset role';

    -- -----------------------------------------------------------------
    -- COACH A: ve las propuestas
    -- -----------------------------------------------------------------
    perform set_config('request.jwt.claims', json_build_object('sub', v_coach_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_coach_a::text, true);
    execute 'set local role authenticated';

    -- 25. El coach lee las series de cambio (Hack 1 y 5, Hip thrust 1)
    select count(*) into v_cnt from public.student_sets where client_id = 'b6-cliente-uno' and swap_for = 'ej-1';
    v_out := v_out || jsonb_build_object('n', 25, 'quien', 'coach A', 'prueba', 'Lee las series de cambio del alumno 1', 'esperado', '3', 'obtenido', v_cnt::text,
      'resultado', case when v_cnt = 3 then 'PASA' else 'FALLA' end);

    execute 'reset role';

    -- -----------------------------------------------------------------
    -- Funciones: anon no puede usarlas; la de B3 sigue respondiendo igual
    -- -----------------------------------------------------------------
    perform set_config('request.jwt.claims', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    execute 'set local role anon';
    begin
      v_txt := public.b6_swap_set_ok(v_coach_a, 'b6-cliente-uno', 'b6-asig-1', 'dia-1', 'gal-hack', 'S', 1, 'ej-1')::text;
      v_txt := 'permitido';
    exception
      when insufficient_privilege then v_txt := 'bloqueado';
      when others then v_txt := 'error inesperado ' || sqlstate || ': ' || sqlerrm;
    end;
    execute 'reset role';
    v_out := v_out || jsonb_build_object('n', 26, 'quien', 'anon', 'prueba', 'Usar b6_swap_set_ok sin sesión (debe bloquearse)', 'esperado', 'bloqueado', 'obtenido', v_txt,
      'resultado', case when v_txt = 'bloqueado' then 'PASA' else 'FALLA' end);

    -- 27. Como administrador: b3_set_fits_program no cambió (serie 3 sí, serie 4 no)
    v_txt := public.b3_set_fits_program(v_coach_a, 'b6-cliente-uno', 'b6-asig-1', 'dia-1', 'ej-1', 'S', 3)::text
      || ',' || public.b3_set_fits_program(v_coach_a, 'b6-cliente-uno', 'b6-asig-1', 'dia-1', 'ej-1', 'S', 4)::text;
    v_out := v_out || jsonb_build_object('n', 27, 'quien', 'administrador', 'prueba', 'b3_set_fits_program igual que antes: serie 3 sí, serie 4 no', 'esperado', 'true,false', 'obtenido', v_txt,
      'resultado', case when v_txt = 'true,false' then 'PASA' else 'FALLA' end);

    -- Deshacer todo lo anterior (usuarios falsos, vínculos, programas, series).
    raise exception using errcode = 'B6RBK', message = 'b6_deshacer';
  exception
    when sqlstate 'B6RBK' then
      null;
    when others then
      v_out := v_out || jsonb_build_object('n', 0, 'quien', 'sistema', 'prueba', 'ERROR durante la prueba (todo se deshizo)', 'esperado', 'sin errores', 'obtenido', sqlstate || ': ' || sqlerrm, 'resultado', 'FALLA');
  end;

  perform set_config('valhalla.b6_resultados', v_out::text, false);
end;
$$;

select
  r.n,
  r.quien,
  r.prueba,
  r.esperado,
  r.obtenido,
  r.resultado,
  count(*) filter (where r.resultado = 'FALLA') over () as fallas_totales
from jsonb_to_recordset(current_setting('valhalla.b6_resultados')::jsonb)
  as r(n int, quien text, prueba text, esperado text, obtenido text, resultado text)
order by r.n;
