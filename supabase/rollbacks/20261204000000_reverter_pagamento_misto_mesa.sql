begin;

lock table public.mesas_historico in access exclusive mode;

do $$
begin
  if exists (
    select 1 from pg_attribute
    where attrelid = 'public.mesas_historico'::regclass
      and attname = 'pagamentos_fechamento'
      and not attisdropped
  ) then
    if exists (select 1 from public.mesas_historico where pagamentos_fechamento is not null) then
      raise exception 'Existem pagamentos mistos registrados. O detalhamento foi preservado e a reversão não foi aplicada.';
    end if;
  end if;
end;
$$;

drop function if exists public.finalizar_mesa_mista(uuid, jsonb, jsonb);
alter table public.mesas_historico drop column if exists pagamentos_fechamento;

notify pgrst, 'reload schema';

commit;
