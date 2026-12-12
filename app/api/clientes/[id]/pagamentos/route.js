import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAuth } from '@/lib/auth-helper'
import { PAYMENT_METHODS } from '@/lib/constants'
import { getServerSupabase } from '@/lib/supabase'
import { uuidSchema } from '@/lib/validation'

const pagamentoSchema = z.object({
  compra_id: z.string().trim().min(1).max(100),
  pagamento_id: uuidSchema,
  centavos: z.number().int().positive().max(99999900),
  saldo_esperado: z.number().int().positive().safe(),
  forma_pagamento: z.enum([PAYMENT_METHODS.CASH, PAYMENT_METHODS.PIX, PAYMENT_METHODS.CARD]),
  observacoes: z.string().trim().max(500)
}).refine(({ centavos, saldo_esperado }) => centavos <= saldo_esperado)

export async function POST(request, { params }) {
  try {
    const auth = await verifyAuth(request)
    if (!auth.authorized) return auth.response

    const id = uuidSchema.safeParse(params.id)
    const payload = pagamentoSchema.safeParse(await request.json().catch(() => null))
    if (!id.success || !payload.success) {
      return NextResponse.json({ error: 'Confira os dados do pagamento.' }, { status: 400 })
    }

    const pagamento = payload.data
    const { data, error } = await getServerSupabase().rpc('pagar_compra_fiado', {
      p_cliente_id: id.data,
      p_compra_id: pagamento.compra_id,
      p_pagamento_id: pagamento.pagamento_id,
      p_centavos: pagamento.centavos,
      p_saldo_esperado: pagamento.saldo_esperado,
      p_forma_pagamento: pagamento.forma_pagamento,
      p_observacoes: pagamento.observacoes
    })
    if (error) throw error

    if (data === 'compra_indisponivel') {
      return NextResponse.json({ error: 'Compra não encontrada.' }, { status: 404 })
    }
    if (data === 'saldo_alterado') {
      return NextResponse.json({ error: 'O saldo da compra mudou. Confira o valor restante.' }, { status: 409 })
    }
    if (data === 'pagamento_alterado') {
      return NextResponse.json({ error: 'O pagamento anterior já foi registrado. Confira o histórico.' }, { status: 409 })
    }
    if (data === 'dados_invalidos') {
      return NextResponse.json({ error: 'Confira os dados do pagamento.' }, { status: 400 })
    }
    if (data !== 'registrado' && data !== 'ja_registrado') throw new Error('Pagamento não confirmado')

    return NextResponse.json({ ja_registrado: data === 'ja_registrado' })
  } catch (error) {
    console.error('Erro ao registrar pagamento da compra:', error)
    return NextResponse.json({ error: 'Não foi possível confirmar o pagamento.' }, { status: 500 })
  }
}
