const arredondarMoeda = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumFractionDigits: 2
})

export function valorEmCentavos(valor) {
  return Math.round(Number(arredondarMoeda.format(valor)) * 100)
}

export function subtotalDoItem(item) {
  return item.isKg ? parseFloat(item.preco) : item.preco * item.quantidade
}

export function totalDaMesa(itens) {
  return itens.reduce((total, item) => total + subtotalDoItem(item), 0)
}

export function acrescentarItemMesa(itens, novoItem) {
  const produtoId = novoItem.produto_id ?? null
  const nomeManual = novoItem.nome?.trim().toLowerCase()
  const existente = itens.find(item => {
    if (item.ehAbatimento || Boolean(item.isKg) !== Boolean(novoItem.isKg)) return false
    if ((item.produto_id ?? null) !== produtoId) return false
    if (!produtoId && (!nomeManual || item.nome?.trim().toLowerCase() !== nomeManual)) return false
    if (Number(item.valor_taxa || 0) !== Number(novoItem.valor_taxa || 0)) return false

    const preco = Number(item.preco)
    const quantidade = Number(item.quantidade)
    if (!Number.isFinite(quantidade) || quantidade <= 0) return false
    if (!item.isKg) return preco === novoItem.preco

    const precoPorQuilo = preco / quantidade
    return Math.abs(precoPorQuilo - novoItem.preco / novoItem.quantidade) < 1e-8
  })

  if (!existente) return { itens: [...itens, novoItem], idAcrescentado: null }

  const quantidade = Number(existente.quantidade) + novoItem.quantidade
  const atualizado = { ...existente, quantidade }
  if (existente.isKg) {
    atualizado.quantidade = Number(quantidade.toPrecision(15))
    atualizado.preco = Number((Number(existente.preco) + novoItem.preco).toPrecision(15))
  }

  return {
    itens: itens.map(item => item === existente ? atualizado : item),
    idAcrescentado: existente.id
  }
}

export function quantidadesPagas(itens) {
  const pagas = new Map()
  for (const item of itens) {
    if (!item?.ehAbatimento || !Array.isArray(item.itens_pagos)) continue

    for (const vinculo of item.itens_pagos) {
      if (typeof vinculo?.item_id === 'string' && Number.isSafeInteger(vinculo.quantidade) && vinculo.quantidade > 0) {
        pagas.set(vinculo.item_id, (pagas.get(vinculo.item_id) || 0) + vinculo.quantidade)
      }
    }
  }
  return pagas
}

export function itensPagaveis(itens) {
  const pagas = quantidadesPagas(itens)
  return itens
    .filter(item => typeof item?.id === 'string' && !item.ehAbatimento && !item.isKg &&
      Number.isInteger(Number(item.quantidade)) && Number(item.quantidade) > 0 &&
      Number.isFinite(Number(item.preco)) && Number(item.preco) > 0)
    .map(item => {
      const pagasDoItem = pagas.get(item.id) || 0
      return { item, pagas: pagasDoItem, pendentes: Math.max(0, item.quantidade - pagasDoItem) }
    })
}

export function calcularPagamentoItens(disponiveis, selecao) {
  const porId = new Map(disponiveis.map(dados => [dados.item.id, dados]))
  const itensPagos = []
  let centavos = 0

  for (const { item_id, quantidade } of selecao) {
    const dados = porId.get(item_id)
    if (!dados || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > dados.pendentes) {
      return null
    }
    porId.delete(item_id)

    const valor = valorEmCentavos(dados.item.preco * quantidade)
    if (!Number.isSafeInteger(valor) || valor < 1) return null

    itensPagos.push({ item_id, quantidade, nome: dados.item.nome, valor: valor / 100 })
    centavos += valor
  }

  return itensPagos.length > 0 && Number.isSafeInteger(centavos) ? { itensPagos, centavos } : null
}
