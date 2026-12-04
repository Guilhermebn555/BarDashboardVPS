import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyAuth } from '@/lib/auth-helper'
import { PAYMENT_METHODS } from '@/lib/constants'
import { getServerSupabase } from '@/lib/supabase'
import { uuidSchema } from '@/lib/validation'

const fechamentoSchema = z.object({
  forma_pagamento: z.enum([
    PAYMENT_METHODS.CASH,
    PAYMENT_METHODS.PIX,
    PAYMENT_METHODS.CARD,
    PAYMENT_METHODS.FIADO
  ]),
  itens: z.array(z.record(z.unknown())).min(1),
  cliente_id: uuidSchema.nullable(),
  observacoes: z.string().max(500).nullable()
}).refine(
  ({ forma_pagamento, cliente_id }) =>
    (forma_pagamento === PAYMENT_METHODS.FIADO) === Boolean(cliente_id),
  { message: 'Selecione um cliente para fechar a mesa a fiado.' }
)

export async function POST(request, { params }) {
  try {
    const auth = await verifyAuth(request)
    if (!auth.authorized) return auth.response

    const id = uuidSchema.safeParse(params.id)
    const body = fechamentoSchema.safeParse(await request.json().catch(() => null))
    if (!id.success || !body.success) {
      return NextResponse.json({ error: 'Confira os dados do fechamento.' }, { status: 400 })
    }

    const { forma_pagamento, itens, cliente_id, observacoes } = body.data
    const { data, error } = await getServerSupabase().rpc('finalizar_mesa', {
      p_mesa_id: id.data,
      p_forma_pagamento: forma_pagamento,
      p_itens_esperados: itens,
      p_cliente_id: cliente_id,
      p_observacoes: observacoes
    })

    if (error) throw error

    if (data === 'mesa_alterada') {
      return NextResponse.json({ error: 'A mesa foi alterada. Confira os itens atualizados antes de confirmar.' }, { status: 409 })
    }
    if (data === 'mesa_indisponivel') {
      return NextResponse.json({ error: 'Essa mesa não está mais aberta.' }, { status: 404 })
    }
    if (data === 'cliente_indisponivel') {
      return NextResponse.json({ error: 'Cliente não encontrado. Selecione outro cliente.' }, { status: 409 })
    }
    if (data !== 'finalizada' && data !== 'ja_finalizada') {
      throw new Error('Resultado inesperado do fechamento')
    }

    return NextResponse.json({ ja_finalizada: data === 'ja_finalizada' })
  } catch (error) {
    console.error('Erro ao finalizar mesa:', error)
    const status = error?.code === 'PGRST202' ? 503 : 500
    return NextResponse.json({ error: 'Não foi possível confirmar o fechamento. Tente novamente.' }, { status })
  }
}
