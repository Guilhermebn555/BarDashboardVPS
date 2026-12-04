import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAuth } from '@/lib/auth-helper'
import { PAYMENT_METHODS } from '@/lib/constants'
import { formatCurrency } from '@/lib/formatters'
import { calcularPagamentoItens, itensPagaveis, totalDaMesa, valorEmCentavos } from '@/lib/mesa-itens'
import { getServerSupabase } from '@/lib/supabase'
import { uuidSchema } from '@/lib/validation'

const pagamentoSchema = z.object({
  id: uuidSchema,
  forma: z.enum([PAYMENT_METHODS.CASH, PAYMENT_METHODS.PIX, PAYMENT_METHODS.CARD]),
  pagador: z.string().trim().max(80),
  observacao: z.string().trim().max(240),
  centavos: z.number().int().positive().safe(),
  selecao: z.array(z.object({
    item_id: z.string().min(1).max(100),
    quantidade: z.number().int().positive()
  })).min(1)
})

export async function POST(request, { params }) {
  try {
    const auth = await verifyAuth(request)
    if (!auth.authorized) return auth.response

    const id = uuidSchema.safeParse(params.id)
    const payload = pagamentoSchema.safeParse(await request.json().catch(() => null))
    if (!id.success || !payload.success) {
      return NextResponse.json({ error: 'Confira os itens e os dados do pagamento.' }, { status: 400 })
    }

    const supabase = getServerSupabase()
    const { data: mesa, error } = await supabase.from('mesas').select('*').eq('id', id.data).maybeSingle()
    if (error) throw error
    if (!mesa) return NextResponse.json({ error: 'Mesa não encontrada.' }, { status: 404 })

    const { id: pagamentoId, forma, pagador, observacao, selecao } = payload.data
    const registrado = mesa.itens.find(item => item.id === pagamentoId)
    if (registrado) {
      if (registrado.forma_pagamento !== forma || registrado.pagador !== pagador ||
          registrado.observacao !== observacao || valorEmCentavos(-registrado.preco) !== payload.data.centavos ||
          registrado.itens_pagos?.length !== selecao.length ||
          !selecao.every(({ item_id, quantidade }) =>
            registrado.itens_pagos.some(item => item.item_id === item_id && item.quantidade === quantidade))) {
        return NextResponse.json({ error: 'O pagamento anterior já foi registrado. Confira a mesa antes de lançar outro.' }, { status: 409 })
      }
      return NextResponse.json({ mesa, ja_registrado: true })
    }

    const pagamento = calcularPagamentoItens(itensPagaveis(mesa.itens), selecao)
    if (!pagamento) {
      return NextResponse.json({ error: 'Confira quantas unidades ainda estão a pagar.' }, { status: 409 })
    }
    if (pagamento.centavos !== payload.data.centavos) {
      return NextResponse.json({ error: 'O valor dos itens mudou. Confira o novo valor antes de pagar.' }, { status: 409 })
    }
    if (!(pagamento.centavos <= valorEmCentavos(totalDaMesa(mesa.itens)))) {
      return NextResponse.json({ error: 'O valor dos itens é maior que o saldo restante da mesa.' }, { status: 409 })
    }

    const valor = pagamento.centavos / 100
    const detalhes = { pagador, observacao, itens_pagos: pagamento.itensPagos }
    const abatimento = {
      id: pagamentoId,
      nome: `Abatimento (${forma})`,
      preco: -valor,
      quantidade: 1,
      ehAbatimento: true,
      forma_pagamento: forma,
      ...detalhes
    }
    const log = {
      data: new Date().toISOString(),
      mensagem: `Recebeu ${formatCurrency(valor)} (${forma})`,
      tipo: 'money',
      ...detalhes
    }

    const { data: atualizada, error: erroAoSalvar } = await supabase
      .from('mesas')
      .update({ itens: [...mesa.itens, abatimento], logs: [...(mesa.logs || []), log] })
      .eq('id', id.data)
      .eq('itens', JSON.stringify(mesa.itens))
      .select()
      .maybeSingle()

    if (erroAoSalvar) throw erroAoSalvar
    if (!atualizada) {
      return NextResponse.json({ error: 'A mesa mudou. Confira os itens atualizados antes de confirmar.' }, { status: 409 })
    }

    return NextResponse.json({ mesa: atualizada })
  } catch (error) {
    console.error('Erro ao registrar pagamento dos itens:', error)
    return NextResponse.json({ error: 'Não foi possível registrar o pagamento dos itens.' }, { status: 500 })
  }
}
