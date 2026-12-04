'use client'

import { useState, useEffect, useRef } from 'react'
import { VideokeHeader } from './components/VideokeHeader'
import { FilaList } from './components/FilaList'
import { tocarPlin, registrarDesbloqueioAudio } from '@/lib/videoke-sound'
import { supabaseVideoke } from '@/lib/videoke-supabase'
import { useTituloFila } from './useTituloFila'

const porCriacao = (a, b) => new Date(a.created_at) - new Date(b.created_at)

export default function DashboardDJ() {
  const [fila, setFila] = useState([])
  const [loading, setLoading] = useState(true)
  const [codigoNoite, setCodigoNoite] = useState(null)
  const [somAtivo, setSomAtivo] = useState(true)

  const idsConhecidosRef = useRef(new Set())
  const somAtivoRef = useRef(true)
  const alteracoesDuranteCargaRef = useRef(null)

  useTituloFila(fila, loading)

  useEffect(() => { somAtivoRef.current = somAtivo }, [somAtivo])

  const buscarConfiguracao = async () => {
    try {
      const res = await fetch('/api/configuracoes', { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setCodigoNoite(data?.configuracao?.pin_atual ?? '')
      } else {
        setCodigoNoite('')
      }
    } catch (error) {
      console.error('Erro ao buscar configuração:', error)
      setCodigoNoite('')
    }
  }

  const removerPedidoDaFila = (id) => {
    alteracoesDuranteCargaRef.current?.set(id, null)
    idsConhecidosRef.current.delete(id)
    setFila(atual => atual.filter(pedido => pedido.id !== id))
  }

  useEffect(() => {
    let ativo = true

    const buscarFila = async () => {
      const alteracoes = new Map(alteracoesDuranteCargaRef.current)
      alteracoesDuranteCargaRef.current = alteracoes

      try {
        const res = await fetch('/api/fila', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (!ativo || alteracoesDuranteCargaRef.current !== alteracoes) return

        const pedidosPorId = new Map((data.fila || []).map(pedido => [pedido.id, pedido]))
        for (const [id, pedido] of alteracoes) {
          if (pedido) pedidosPorId.set(id, pedido)
          else pedidosPorId.delete(id)
        }

        idsConhecidosRef.current = new Set(pedidosPorId.keys())
        setFila([...pedidosPorId.values()].sort(porCriacao))
      } catch (error) {
        if (ativo) console.error('Erro ao buscar fila:', error)
      } finally {
        if (ativo && alteracoesDuranteCargaRef.current === alteracoes) {
          alteracoesDuranteCargaRef.current = null
          setLoading(false)
        }
      }
    }

    registrarDesbloqueioAudio()
    buscarConfiguracao()
    buscarFila()

    const canal = supabaseVideoke
      .channel('fila_pedidos_dj')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'fila_pedidos' },
        (payload) => {
          const novo = payload.new
          if (!ativo || !novo || idsConhecidosRef.current.has(novo.id)) return
          idsConhecidosRef.current.add(novo.id)
          alteracoesDuranteCargaRef.current?.set(novo.id, novo)
          if (somAtivoRef.current) tocarPlin()
          setFila((atual) => {
            if (atual.some(p => p.id === novo.id)) return atual
            return [...atual, novo].sort(porCriacao)
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'fila_pedidos' },
        (payload) => {
          const idRemovido = payload.old?.id
          if (ativo && idRemovido) removerPedidoDaFila(idRemovido)
        }
      )
      .subscribe((status) => {
        if (ativo && status === 'SUBSCRIBED') buscarFila()
      })

    return () => {
      ativo = false
      alteracoesDuranteCargaRef.current = null
      supabaseVideoke.removeChannel(canal)
    }
  }, [])

  const handleTocar = async (pedido) => {
    removerPedidoDaFila(pedido.id)

    try {
      fetch('/api/tocar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: pedido.codigo, acao: 'tocar_direto' })
      })

      await fetch('/api/fila', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pedido.id })
      })
    } catch (error) {
      console.error('Erro ao tocar:', error)
    }
  }

  const handleExcluir = async (id) => {
    removerPedidoDaFila(id)

    try {
      await fetch('/api/fila', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      })
    } catch (error) {
      console.error('Erro ao excluir:', error)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      <VideokeHeader
        totalPedidos={fila.length}
        codigoNoite={codigoNoite}
        onUpdateCodigo={setCodigoNoite}
        somAtivo={somAtivo}
        onToggleSom={() => setSomAtivo(s => !s)}
      />

      <main className="mx-auto max-w-3xl p-6">
        <FilaList
          fila={fila}
          loading={loading}
          onTocar={handleTocar}
          onExcluir={handleExcluir}
        />
      </main>
    </div>
  )
}
