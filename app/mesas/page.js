'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Calendar, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { acrescentarItemMesa, quantidadesPagas } from '@/lib/mesa-itens'
import { useConfirmExit } from '@/hooks/useConfirmExit'
import { NewMesaDialog } from './components/NewMesaDialog'
import { MesaList } from './components/MesaList'
import { MesaWorkspace } from './components/MesaWorkspace'

export default function MesasPage() {
  const router = useRouter()
  const [mesas, setMesas] = useState([])
  const [produtos, setProdutos] = useState([])
  const [clientes, setClientes] = useState([])
  const [mesaFocadaId, setMesaFocadaId] = useState(null)
  const [quantidadesPendentes, setQuantidadesPendentes] = useState(new Map())
  const filasQuantidade = useRef(new Map())

  const mesaFocada = mesas.find(m => m.id === mesaFocadaId)
  useConfirmExit(quantidadesPendentes.size > 0)

  useEffect(() => {
    loadProdutos()
    loadClientes()
    loadMesas()
  }, [])

  const loadMesas = async () => {
    try {
      const res = await fetch('/api/mesas')
      if (!res.ok) throw new Error('Falha ao carregar mesas')
      const data = await res.json()
      setMesas(data.mesas || [])
    } catch (error) {
      console.error('Error loading mesas:', error)
    }
  }

  const loadProdutos = async () => {
    try {
      const res = await fetch('/api/produtos')
      const data = await res.json()
      await setProdutos(data.produtos?.filter(p => p.ativo) || [])
    } catch (error) {
      console.error('Error loading products:', error)
    }
  }

  const loadClientes = async () => {
    try {
      const res = await fetch('/api/clientes')
      const data = await res.json()
      setClientes(data.clientes || [])
    } catch (error) {
      console.error('Error loading clients:', error)
    }
  }

  const gerarLog = (mensagem, tipo = 'info') => {
    return {
      data: new Date().toISOString(),
      mensagem,
      tipo
    }
  }

  const gravarConsumo = (mesa, itens, logs) => {
    return salvarNaMesa(mesa, `/api/mesas/${mesa.id}`, 'PUT', {
      nome: mesa.nome,
      itens,
      logs,
      itens_esperados: mesa.itens
    })
  }

  const salvarNaMesa = async (mesa, url, method, dados) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    })
    const resultado = await res.json().catch(() => null)
    if (!res.ok) {
      if (res.status === 409 || res.status === 404) await loadMesas()
      throw new Error(resultado?.error || 'Não foi possível atualizar a mesa.')
    }
    if (resultado?.mesa?.id !== mesa.id) throw new Error('Não foi possível confirmar a atualização da mesa.')
    setMesas(atuais => atuais.map(m => m.id === mesa.id ? resultado.mesa : m))
    return resultado.mesa
  }

  const handleCreateMesa = async (nome, observacoes) => {
    try {
      const res = await fetch('/api/mesas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome,
          itens: [],
          observacoes: observacoes || null,
          logs: [gerarLog(`Mesa ${nome} aberta.`)]
        })
      })

      if (res.ok) {
        await loadMesas()
      }
    } catch (error) {
      console.error('Error creating mesa:', error)
    }
  }

  const handleAdicionarItem = async (mesa, dados) => {
  const { 
    modo, 
    produtoSelecionado, 
    quantidade, 
    produtoPersonalizado, 
    precoTotal
  } = dados;

  let novoItem
  let logMsg

  if (modo === 'personalizado') {
    novoItem = {
      id: Date.now().toString(),
      nome: produtoPersonalizado.nome,
      preco: parseFloat(produtoPersonalizado.preco),
      quantidade: parseInt(quantidade),
      ehAbatimento: false,
      valor_taxa: 0,
    }
    logMsg = `Adicionou ${quantidade}x ${produtoPersonalizado.nome} (Manual)`
  } 
  else if (modo === 'quilo') {
    novoItem = {
      id: Date.now().toString(),
      produto_id: produtoSelecionado?.id,
      nome: produtoSelecionado?.nome,
      preco: parseFloat(precoTotal), 
      quantidade: parseFloat(quantidade),
      ehAbatimento: false,
      isKg: true,
      valor_taxa: 0,
    }
    logMsg = `Adicionou ${quantidade}kg de ${produtoSelecionado?.nome}`
  } 
  else {
    novoItem = {
      id: Date.now().toString(),
      produto_id: produtoSelecionado?.id,
      nome: produtoSelecionado?.nome,
      preco: parseFloat(produtoSelecionado?.preco),
      quantidade: parseInt(quantidade),
      ehAbatimento: false,
      valor_taxa: produtoSelecionado.valor_taxa,
    }
    logMsg = `Adicionou ${quantidade}x ${produtoSelecionado?.nome}`
  }

  const { itens, idAcrescentado } = acrescentarItemMesa(mesa.itens || [], novoItem)
  const logsAtualizados = [...(mesa.logs || []), gerarLog(logMsg, 'add')]

  await gravarConsumo(mesa, itens, logsAtualizados)
  return idAcrescentado
}

  const salvarQuantidades = async (mesa, fila) => {
    let confirmada = mesa
    try {
      let quantidades
      do {
        quantidades = fila.quantidades
        const logs = []
        const itens = confirmada.itens.map(item => {
          const quantidade = quantidades.get(item.id)
          if (quantidade == null || quantidade === Number(item.quantidade)) return item
          logs.push(gerarLog(`Alterou ${item.nome} para ${quantidade}x`, 'update'))
          return { ...item, quantidade }
        })

        if (logs.length) {
          confirmada = await gravarConsumo(confirmada, itens, [...(confirmada.logs || []), ...logs])
        }
      } while (quantidades !== fila.quantidades)
    } catch (error) {
      await loadMesas()
      alert(`Não foi possível confirmar todas as alterações de quantidade. ${error.message}`)
    } finally {
      filasQuantidade.current.delete(mesa.id)
      setQuantidadesPendentes(atuais => {
        const restantes = new Map(atuais)
        restantes.delete(mesa.id)
        return restantes
      })
    }
  }

  const handleUpdateQuantidade = (mesa, itemId, variacao) => {
    const item = mesa.itens.find(item => item.id === itemId)
    if (!item || item.isKg || item.ehAbatimento) return

    const filaExistente = filasQuantidade.current.get(mesa.id)
    const quantidadeAtual = filaExistente?.quantidades.get(itemId) ?? Number(item.quantidade)
    const quantidade = quantidadeAtual + variacao
    const minimo = Math.max(1, quantidadesPagas(mesa.itens).get(itemId) || 0)
    if (!Number.isSafeInteger(quantidade) || quantidade < minimo) return

    const quantidades = new Map(filaExistente?.quantidades)
    quantidades.set(itemId, quantidade)
    setQuantidadesPendentes(atuais => new Map(atuais).set(mesa.id, quantidades))

    if (filaExistente) {
      filaExistente.quantidades = quantidades
    } else {
      const fila = { quantidades }
      filasQuantidade.current.set(mesa.id, fila)
      void salvarQuantidades(mesa, fila)
    }
  }

  const handleRemoverItem = async (mesa, itemId) => {
    try {
      const itemRemovido = mesa.itens.find(i => i.id === itemId)
      if (itemRemovido?.itens_pagos?.length &&
          !confirm('Remover este abatimento? As unidades voltarão a ficar a pagar.')) return
      const itensAtualizados = mesa.itens.filter(item => item.id !== itemId)
      
      const logsAtualizados = [...(mesa.logs || []), gerarLog(`Removeu ${itemRemovido?.nome}`, 'remove')]

      await gravarConsumo(mesa, itensAtualizados, logsAtualizados)
    } catch (error) {
      alert(error.message)
    }
  }

  const handleUpdateMesa = async (mesaId, dados) => {
    
    const response = await fetch(`/api/mesas/${mesaId}`, {
        method: 'PATCH',
        body: JSON.stringify(dados),
        headers: { 'Content-Type': 'application/json' }
    });

    if (response.ok) {
      loadMesas();
    }
}

  const handleAbater = async (mesa, { valorAbater, metodoPagamentoAbater, pagador, observacao, pagamentoItens }) => {
    if (pagamentoItens) {
      await salvarNaMesa(mesa, `/api/mesas/${mesa.id}/pagamentos`, 'POST', {
        ...pagamentoItens,
        forma: metodoPagamentoAbater,
        pagador,
        observacao
      })
      return
    }

    const detalhes = {
      ...(pagador && { pagador }),
      ...(observacao && { observacao })
    }

    const itemAbatimento = {
      id: Date.now().toString(),
      nome: `Abatimento (${metodoPagamentoAbater})`,
      preco: -valorAbater,
      quantidade: 1,
      ehAbatimento: true,
      ...detalhes
    }

    const logAbatimento = {
      ...gerarLog(`Abateu R$ ${valorAbater.toFixed(2)} (${metodoPagamentoAbater})`, 'money'),
      ...detalhes
    }
    await gravarConsumo(mesa, [...mesa.itens, itemAbatimento], [...(mesa.logs || []), logAbatimento])
  }

  const onMesaClick = (mesa) => {
    setMesaFocadaId(mesa.id)
    
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onVoltar = () => {
    setMesaFocadaId(null)
  }

  if (mesaFocada) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
        <MesaWorkspace 
          mesa={mesaFocada} 
          onBack={onVoltar}
          produtos={produtos}
          onAbate={handleAbater}
          onAddItem={handleAdicionarItem}
          onRemoveItem={handleRemoverItem}
          clientes={clientes}
          onUpdateQuantidade={handleUpdateQuantidade}
          quantidadesPendentes={quantidadesPendentes.get(mesaFocada.id)}
          onUpdateMesa={handleUpdateMesa}
          loadMesas={loadMesas}
          setMesaFocadaId={setMesaFocadaId}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <DashboardHeader 
        title="Mesas / Consumo Diário"
        logout={false}
        arrow={true}
      />

      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h2 className="text-lg sm:text-xl font-semibold">Mesas Abertas ({mesas.length})</h2>
          <div className="flex gap-4">
            <Button size="sm" className="w-full sm:w-auto" onClick={() => router.push('/mesas-anteriores')}>
              <Calendar className="w-4 h-4 mr-2" />
              Histórico de Mesas
            </Button>
            <NewMesaDialog onCreate={handleCreateMesa} />
          </div>
        </div>

        <MesaList 
          mesas={mesas} 
          onMesaClick={onMesaClick}
        />
      </main>
    </div>
  )
}
