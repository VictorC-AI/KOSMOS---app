-- =====================================================================
-- Nome para a saudação ("Bom dia, Victor").
-- Vem do cadastro (metadados "name") e pode ser alterado pelo usuário.
-- =====================================================================

alter table public.profiles
  add column display_name text
    check (display_name is null or length(trim(display_name)) between 1 and 60);

grant update (display_name) on public.profiles to authenticated;

-- Mesmo gatilho de antes (perfis.sql), agora guardando também o nome.
-- Nome vazio ou longo demais não impede o cadastro: fica sem nome.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fuso text := nullif(new.raw_user_meta_data ->> 'timezone', '');
  nome text := nullif(trim(new.raw_user_meta_data ->> 'name'), '');
begin
  if fuso is not null then
    begin
      perform now() at time zone fuso;
    exception
      when invalid_parameter_value then
        fuso := null;
    end;
  end if;
  if length(nome) > 60 then
    nome := null;
  end if;

  insert into public.profiles (id, timezone, display_name)
  values (new.id, coalesce(fuso, 'America/Sao_Paulo'), nome);

  return new;
end;
$$;
