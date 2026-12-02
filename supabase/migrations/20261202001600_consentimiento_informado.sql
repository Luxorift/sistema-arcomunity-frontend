-- El historial anterior conserva su significado. Esta migración no asigna aceptaciones.
create function public.version_aviso_datos() returns text
language sql immutable set search_path = '' as $$ select '2026-12-02'::text $$;

create table public.consentimientos_datos (
  id bigint generated always as identity primary key,
  perfil_id uuid not null references public.perfiles(id) on delete cascade,
  version text not null,
  ambito text not null,
  origen text not null check (origen in ('registro', 'acceso')),
  aceptado_en timestamptz not null default now(),
  retirado_en timestamptz check (retirado_en >= aceptado_en)
);
create unique index consentimientos_vigentes on public.consentimientos_datos(perfil_id, version, ambito)
  where retirado_en is null;
alter table public.consentimientos_datos enable row level security;
revoke all on public.consentimientos_datos from public, anon, authenticated;
revoke all on sequence public.consentimientos_datos_id_seq from public, anon, authenticated;

-- Una cuenta compartida no permite atribuir el consentimiento de un visitante al siguiente.
create function public.ambito_consentimiento() returns text language plpgsql stable
security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión.'; end if;
  if public.es_cuenta_demo(auth.uid()) then
    if nullif(auth.jwt()->>'session_id', '') is null then raise exception 'Inicia una nueva sesión de demostración.'; end if;
    return auth.jwt()->>'session_id';
  end if;
  return 'cuenta';
end $$;

create function public.mi_consentimiento() returns jsonb language sql stable
security definer set search_path = '' as $$
  select jsonb_build_object('version', public.version_aviso_datos(), 'aceptado_en', (
    select aceptado_en from public.consentimientos_datos
    where perfil_id = auth.uid() and version = public.version_aviso_datos()
      and ambito = public.ambito_consentimiento() and retirado_en is null
  ))
$$;

create function public.decidir_consentimiento(p_version text, p_aceptar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ambito text := public.ambito_consentimiento();
begin
  if p_version is distinct from public.version_aviso_datos() or p_aceptar is null then
    raise exception 'Actualiza la página y revisa el aviso vigente.';
  end if;
  perform 1 from public.perfiles where id = auth.uid() for update;
  if not found then raise exception 'Perfil no disponible.'; end if;
  if p_aceptar then
    insert into public.consentimientos_datos(perfil_id, version, ambito, origen)
      values (auth.uid(), p_version, v_ambito, 'acceso') on conflict do nothing;
  else
    update public.consentimientos_datos set retirado_en = clock_timestamp()
      where perfil_id = auth.uid() and version = p_version and ambito = v_ambito and retirado_en is null;
  end if;
end $$;

-- Solo el alta inicial con la versión mostrada y la casilla marcada genera esta constancia.
create function public.consentimiento_al_registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.acepto_datos and exists (
    select 1 from auth.users u where u.id = new.id
      and u.raw_user_meta_data->>'consentimiento_version' = public.version_aviso_datos()
      and u.raw_user_meta_data->>'acepto_datos' = 'true'
      and nullif(u.raw_user_meta_data->>'codigo_invitacion','') is not null
      and not public.es_cuenta_demo(new.id)
  ) then
    insert into public.consentimientos_datos(perfil_id, version, ambito, origen)
      values(new.id, public.version_aviso_datos(), 'cuenta', 'registro');
  end if;
  return new;
end $$;
create trigger consentimiento_al_registrar after insert on public.perfiles
  for each row execute function public.consentimiento_al_registrar();

revoke all on function public.version_aviso_datos(), public.ambito_consentimiento(), public.mi_consentimiento(),
  public.decidir_consentimiento(text, boolean), public.consentimiento_al_registrar() from public, anon, authenticated;
grant execute on function public.mi_consentimiento(), public.decidir_consentimiento(text, boolean) to authenticated;
