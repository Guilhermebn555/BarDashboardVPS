begin;

alter table public.mesas_historico
  add column if not exists mesa_origem_id uuid;

create unique index if not exists mesas_historico_mesa_origem_id_uidx
  on public.mesas_historico (mesa_origem_id);

create or replace function public.finalizar_mesa(
  p_mesa_id uuid,
  p_forma_pagamento text,
  p_itens_esperados jsonb,
  p_cliente_id uuid,
  p_observacoes text
) returns text
language plpgsql
security invoker
set search_path = ''
as $finalizar$
declare
  v_mesa public.mesas%rowtype;
  v_itens jsonb;
  v_total numeric;
  v_fiado boolean := p_forma_pagamento = 'fiado';
  v_cliente_nome public.clientes.nome%type;
  v_historico public.mesas_historico%rowtype;
  v_transacao public.transacoes%rowtype;
begin
  if p_mesa_id is null
    or p_forma_pagamento is null
    or p_forma_pagamento not in ('dinheiro', 'pix', 'cartao', 'fiado')
    or v_fiado <> (p_cliente_id is not null)
    or jsonb_typeof(p_itens_esperados) is distinct from 'array'
  then
    raise exception 'Dados de fechamento inválidos.' using errcode = '22023';
  end if;

  select * into v_mesa
  from public.mesas
  where id = p_mesa_id
  for update;

  if not found then
    if exists (
      select 1 from public.mesas_historico where mesa_origem_id = p_mesa_id
    ) then
      return 'ja_finalizada';
    end if;
    return 'mesa_indisponivel';
  end if;

  v_itens := coalesce(v_mesa.itens::jsonb, '[]'::jsonb);
  if v_itens is distinct from p_itens_esperados or v_itens = '[]'::jsonb then
    return 'mesa_alterada';
  end if;

  select round(sum(
    case
      when eh_abatimento then preco
      when v_fiado and por_quilo then preco + taxa * qtd_fiado
      when v_fiado then (preco + taxa) * qtd_fiado
      when por_quilo then preco
      else preco * qtd_vista
    end
  ), 2)
  into v_total
  from (
    select
      coalesce((item->>'preco')::numeric, 0) as preco,
      coalesce((item->>'valor_taxa')::numeric, 0) as taxa,
      coalesce((item->>'quantidade')::numeric, 0) as qtd_vista,
      coalesce(nullif((item->>'quantidade')::numeric, 0), 1) as qtd_fiado,
      item->>'isKg' = 'true' as por_quilo,
      item->>'ehAbatimento' = 'true' as eh_abatimento
    from jsonb_array_elements(v_itens) as itens(item)
  ) as valores;

  if v_fiado then
    select nome into v_cliente_nome
    from public.clientes
    where id = p_cliente_id
    for key share;

    if not found then
      return 'cliente_indisponivel';
    end if;

    v_transacao := jsonb_populate_record(
      null::public.transacoes,
      jsonb_build_object(
        'valor', v_total,
        'dados', jsonb_build_object(
          'mesa', v_mesa.nome,
          'itens', v_itens,
          'logs', v_mesa.logs
        ),
        'observacoes', p_observacoes
      )
    );

    insert into public.transacoes (cliente_id, tipo, valor, dados, observacoes)
    values (p_cliente_id, 'compra', v_transacao.valor, v_transacao.dados, v_transacao.observacoes);
  end if;

  v_historico := jsonb_populate_record(
    null::public.mesas_historico,
    jsonb_build_object(
      'itens', v_itens,
      'total', v_total,
      'forma_pagamento', case when v_fiado then 'Fiado / Caderneta' else p_forma_pagamento end,
      'logs', v_mesa.logs
    )
  );

  insert into public.mesas_historico (
    mesa_origem_id, nome_mesa, data_abertura, itens, total,
    forma_pagamento, foi_fiado, cliente_nome, logs
  ) values (
    p_mesa_id, v_mesa.nome, v_mesa.created_at, v_historico.itens, v_historico.total,
    v_historico.forma_pagamento, v_fiado, v_cliente_nome, v_historico.logs
  );

  delete from public.mesas where id = p_mesa_id;

  return 'finalizada';
end;
$finalizar$;

revoke execute on function public.finalizar_mesa(uuid, text, jsonb, uuid, text)
  from public, anon, authenticated;
grant execute on function public.finalizar_mesa(uuid, text, jsonb, uuid, text)
  to service_role;

notify pgrst, 'reload schema';

commit;
