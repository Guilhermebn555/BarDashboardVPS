'use client'

import { useEffect, useState } from 'react'
import { Copy, Edit2, MoreVertical, Plus, Search, ShoppingCart, StickyNote, Trash2 } from 'lucide-react'
import { v4 as uuid } from 'uuid'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { normalizeText } from '@/lib/formatters'
import { ListaCompraDialog, ListaEditorDialog } from './components/ListaDialog'

const chaveListas = 'minhas-listas'
const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

function lerListas() {
  const salvo = window.localStorage.getItem(chaveListas)
  const listas = salvo === null ? [] : JSON.parse(salvo)
  if (!Array.isArray(listas) || listas.some(lista => (
    !lista || typeof lista.id !== 'string' || typeof lista.titulo !== 'string' ||
    !['checklist', 'texto'].includes(lista.tipo) ||
    (lista.tipo === 'texto' ? typeof lista.conteudo !== 'string' :
      !Array.isArray(lista.conteudo) || lista.conteudo.some(item => !item || typeof item.id !== 'string' || typeof item.text !== 'string'))
  ))) {
    throw new Error('Formato de lista inválido')
  }
  return listas
}

export default function ListaPage() {
  const [listas, setListas] = useState(null)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')
  const [editor, setEditor] = useState(null)
  const [listaAbertaId, setListaAbertaId] = useState(null)

  useEffect(() => {
    const carregarListas = () => {
      try {
        setListas(lerListas())
        setErro('')
      } catch {
        setErro('Não foi possível abrir as listas salvas neste navegador.')
      }
    }
    const sincronizar = event => {
      if (event.key === chaveListas || event.key === null) carregarListas()
    }

    carregarListas()
    window.addEventListener('storage', sincronizar)
    return () => window.removeEventListener('storage', sincronizar)
  }, [])

  const gravarListas = (alterar) => {
    try {
      const atualizadas = alterar(lerListas())
      if (!atualizadas) {
        setErro('A lista mudou. Feche e abra novamente para continuar.')
        return false
      }
      window.localStorage.setItem(chaveListas, JSON.stringify(atualizadas))
      setListas(atualizadas)
      setErro('')
      return true
    } catch {
      setErro('Não foi possível salvar a alteração neste navegador.')
      return false
    }
  }

  const abrirEditor = (lista = {}) => {
    setErro('')
    setListaAbertaId(null)
    setEditor(lista)
  }

  const salvarLista = (dados) => {
    const agora = new Date().toISOString()
    const lista = { ...editor, ...dados, id: editor.id ?? uuid(), created_at: editor.created_at ?? agora, updated_at: agora }

    const salvou = gravarListas(atuais => {
      if (!editor.id) return [lista, ...atuais]
      const atual = atuais.find(item => item.id === editor.id)
      if (!atual || atual.updated_at !== editor.updated_at) return null
      return atuais.map(item => item.id === lista.id ? lista : item)
    })
    if (salvou) {
      setEditor(null)
      if (!editor.id) setBusca('')
      if (lista.tipo === 'checklist') setListaAbertaId(lista.id)
    }
  }

  const alterarItens = (id, alterar) => gravarListas(atuais => {
    const atual = atuais.find(lista => lista.id === id && lista.tipo === 'checklist')
    if (!atual) return null
    return atuais.map(lista => lista === atual
      ? { ...lista, conteudo: alterar(lista.conteudo), updated_at: new Date().toISOString() }
      : lista)
  })

  const duplicar = (id) => {
    gravarListas(atuais => {
      const original = atuais.find(lista => lista.id === id)
      if (!original) return atuais
      const agora = new Date().toISOString()
      const copia = {
        ...original,
        id: uuid(),
        titulo: `${original.titulo} (cópia)`,
        conteudo: original.tipo === 'checklist'
          ? original.conteudo.map(item => ({ ...item, id: uuid(), checked: false }))
          : original.conteudo,
        created_at: agora,
        updated_at: agora
      }
      return [copia, ...atuais]
    })
  }

  const excluir = (id) => {
    if (window.confirm('Excluir esta lista?')) gravarListas(atuais => atuais.filter(lista => lista.id !== id))
  }

  const termo = normalizeText(busca.trim())
  const listaAberta = listas?.find(lista => lista.id === listaAbertaId && lista.tipo === 'checklist')
  const filtradas = listas?.filter(lista => (
    normalizeText(lista.titulo).includes(termo) ||
    (lista.tipo === 'texto'
      ? normalizeText(lista.conteudo).includes(termo)
      : lista.conteudo.some(item => normalizeText(item.text).includes(termo)))
  ))

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <DashboardHeader title="Listas de Compras" logout={false} arrow />

      <main className="container mx-auto px-4 py-6 sm:py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar listas ou itens"
              placeholder="Buscar listas ou itens..."
              value={busca}
              onChange={event => setBusca(event.target.value)}
              className="h-10 pl-10"
            />
          </div>
          <Button className="shrink-0" onClick={() => abrirEditor()} disabled={listas === null}>
            <Plus className="h-4 w-4" /> Nova lista
          </Button>
        </div>

        {erro && !editor && !listaAberta && <p role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">{erro}</p>}

        {filtradas === undefined ? (
          !erro && <p className="py-10 text-center text-sm text-muted-foreground">Carregando listas...</p>
        ) : filtradas.length === 0 ? (
          <Card>
            <CardContent className="pt-6 pb-8 text-center text-sm text-muted-foreground">
              <ShoppingCart className="mx-auto mb-3 h-7 w-7" />
              {termo ? 'Nenhuma lista corresponde à busca.' : 'Nenhuma lista cadastrada.'}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtradas.map(lista => (
              <ListaCard
                key={lista.id}
                lista={lista}
                onOpen={() => {
                  setErro('')
                  setListaAbertaId(lista.id)
                }}
                onEdit={() => abrirEditor(lista)}
                onCopy={() => duplicar(lista.id)}
                onDelete={() => excluir(lista.id)}
              />
            ))}
          </div>
        )}
      </main>

      {editor && (
        <ListaEditorDialog lista={editor} erro={erro} onSave={salvarLista} onClose={() => setEditor(null)} />
      )}

      {listaAberta && (
        <ListaCompraDialog
          lista={listaAberta}
          erro={erro}
          onClose={() => setListaAbertaId(null)}
          onEdit={() => abrirEditor(listaAberta)}
          onAdd={item => alterarItens(listaAberta.id, itens => [...itens, item])}
          onCheck={(id, checked) => alterarItens(listaAberta.id, itens => itens.map(item => (
            item.id === id ? { ...item, checked } : item
          )))}
        />
      )}
    </div>
  )
}

function ListaCard({ lista, onOpen, onEdit, onCopy, onDelete }) {
  const checklist = lista.tipo === 'checklist'
  const Icone = checklist ? ShoppingCart : StickyNote
  const pendentes = checklist ? lista.conteudo.filter(item => !item.checked) : []
  const resumo = checklist ? (pendentes.length ? pendentes : lista.conteudo).slice(0, 3) : []
  const atualizadaEm = Date.parse(lista.updated_at)

  return (
    <Card className="flex min-w-0 flex-col bg-white dark:bg-gray-800">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-4 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icone className="h-4 w-4 shrink-0 text-muted-foreground" />
          <CardTitle className="break-words text-base leading-snug">{lista.titulo}</CardTitle>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Opções de ${lista.titulo}`}>
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}><Edit2 className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
            <DropdownMenuItem onSelect={onCopy}><Copy className="mr-2 h-4 w-4" /> Duplicar</DropdownMenuItem>
            <DropdownMenuItem onSelect={onDelete} className="text-red-600 focus:text-red-600">
              <Trash2 className="mr-2 h-4 w-4" /> Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 p-4 pt-0">
        {checklist ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {lista.conteudo.length > 0
                ? `${pendentes.length} de ${lista.conteudo.length} pendentes`
                : 'Sem itens'}
            </p>
            <ul className="space-y-1 text-sm">
              {resumo.map(item => (
                <li key={item.id} className={item.checked ? 'truncate text-muted-foreground line-through' : 'truncate'}>
                  {item.quantidade && <span className="mr-2 font-medium">{item.quantidade}</span>}
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
        ) : <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{lista.conteudo}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={checklist ? onOpen : onEdit}>
            {checklist ? 'Abrir lista' : 'Abrir anotação'}
          </Button>
          {Number.isFinite(atualizadaEm) && (
            <time dateTime={lista.updated_at} className="text-xs text-muted-foreground">
              {formatoData.format(atualizadaEm)}
            </time>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
