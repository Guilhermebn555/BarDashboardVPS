import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/supabase'
import { mesaSchema, uuidSchema } from '@/lib/validation'
import { sanitizeError } from '@/lib/api-utils'
import { quantidadesPagas } from '@/lib/mesa-itens'
import { z } from 'zod'

const supabase = getServerSupabase()
const atualizarMesaSchema = mesaSchema.extend({ itens_esperados: z.array(z.unknown()).optional() })

export async function PUT(request, { params }) {
  const { id } = params

  const idValidation = uuidSchema.safeParse(id)
  if (!idValidation.success) {
    return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  }

  try {
    const body = await request.json()
    const validationResult = atualizarMesaSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const validData = validationResult.data
    if (validData.itens_esperados && validData.itens) {
      const itensPorId = new Map(validData.itens.filter(Boolean).map(item => [item.id, item]))
      for (const [itemId, pagas] of quantidadesPagas(validData.itens)) {
        const item = itensPorId.get(itemId)
        if (!item || !(item.quantidade >= pagas)) {
          return NextResponse.json({ error: 'A quantidade do item não pode ficar abaixo da quantidade paga.' }, { status: 409 })
        }
      }
    }

    let query = supabase
      .from('mesas')
      .update(validData.itens_esperados
        ? { itens: validData.itens, logs: validData.logs }
        : { nome: validData.nome, itens: validData.itens, observacoes: validData.observacoes, logs: validData.logs })
      .eq('id', id)

    if (validData.itens_esperados) {
      query = query.eq('itens', JSON.stringify(validData.itens_esperados))
    }

    const { data, error } = await query.select().maybeSingle()

    if (error) {
      throw error
    }
    if (!data) {
      return validData.itens_esperados
        ? NextResponse.json({ error: 'A mesa mudou. Confira a lista antes de repetir a operação.' }, { status: 409 })
        : NextResponse.json({ error: 'Mesa não encontrada' }, { status: 404 })
    }

    return NextResponse.json({ mesa: data })
  } catch (error) {
    return NextResponse.json({ error: sanitizeError(error) }, { status: 500 })
  }
}

export async function PATCH(request, { params }) {
  const { id } = params

  const idValidation = uuidSchema.safeParse(id)
  if (!idValidation.success) {
    return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  }

  try {
    const body = await request.json()

    const validationResult = mesaSchema.partial().safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const validData = validationResult.data

    if (Object.keys(validData).length === 0) {
      return NextResponse.json({ message: 'Nenhum dado para atualizar' }, { status: 400 })
    }
    const { data, error } = await supabase
      .from('mesas')
      .update(validData) 
      .eq('id', id)
      .select()
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Mesa não encontrada' }, { status: 404 })
      }
      throw error
    }

    return NextResponse.json({ mesa: data })
  } catch (error) {
    return NextResponse.json({ error: sanitizeError(error) }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  const { id } = params

  const idValidation = uuidSchema.safeParse(id)
  if (!idValidation.success) {
    return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  }

  try {
    const { error } = await supabase
      .from('mesas')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: sanitizeError(error) }, { status: 500 })
  }
}
