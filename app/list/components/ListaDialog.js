'use client'

import { useId, useRef, useState } from 'react'
import { Plus, ShoppingCart, StickyNote, X } from 'lucide-react'
import { v4 as uuid } from 'uuid'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const itemVazio = { text: '', quantidade: '' }

function novoItem(rascunho) {
  return { id: uuid(), text: rascunho.text.trim(), quantidade: rascunho.quantidade.trim(), checked: false }
}

function FormItem({ rascunho, onChange, onAdd }) {
  const campoItem = useRef(null)

  const adicionar = (event) => {
    event.preventDefault()
    if (rascunho.text.trim() && onAdd(novoItem(rascunho))) {
      onChange(itemVazio)
      campoItem.current?.focus()
    }
  }

  return (
    <form className="flex items-end gap-2" onSubmit={adicionar}>
      <Input ref={campoItem} aria-label="Novo item" placeholder="Novo item" className="min-w-0" value={rascunho.text} onChange={event => onChange({ ...rascunho, text: event.target.value })} />
      <Input aria-label="Quantidade do novo item" placeholder="Qtd." className="w-20 shrink-0 sm:w-28" value={rascunho.quantidade} onChange={event => onChange({ ...rascunho, quantidade: event.target.value })} />
      <Button type="submit" size="icon" className="shrink-0" aria-label="Adicionar item" disabled={!rascunho.text.trim()}>
        <Plus className="h-4 w-4" />
      </Button>
    </form>
  )
}

export function ListaCompraDialog({ lista, erro, onClose, onEdit, onAdd, onCheck }) {
  const id = useId()
  const [rascunho, setRascunho] = useState(itemVazio)
  const itens = lista.conteudo
  const pendentes = itens.filter(item => !item.checked)
  const comprados = itens.filter(item => item.checked)

  return (
    <Dialog open onOpenChange={valor => { if (!valor) onClose() }}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-2rem)] flex-col overflow-hidden rounded-lg">
        <DialogHeader className="pr-4">
          <DialogTitle className="break-words">{lista.titulo}</DialogTitle>
          <DialogDescription>{comprados.length} de {itens.length} comprados</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto">
          {itens.length === 0 ? (
            <p className="py-5 text-center text-sm text-muted-foreground">Sua lista está vazia.</p>
          ) : (
            <ul className="divide-y">
              {[...pendentes, ...comprados].map(item => (
                <li key={item.id} className="flex min-h-11 items-center gap-3 px-1">
                  <Checkbox
                    id={`${id}-${item.id}`}
                    checked={Boolean(item.checked)}
                    onCheckedChange={checked => onCheck(item.id, checked === true)}
                  />
                  <Label htmlFor={`${id}-${item.id}`} className={`flex min-w-0 flex-1 cursor-pointer items-start justify-between gap-3 py-3 leading-snug ${item.checked ? 'text-muted-foreground line-through' : ''}`}>
                    <span className="min-w-0 break-words">{item.text}</span>
                    {item.quantidade && <span className="max-w-[45%] break-words text-right text-muted-foreground">{item.quantidade}</span>}
                  </Label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <FormItem rascunho={rascunho} onChange={setRascunho} onAdd={onAdd} />
        {erro && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button variant="outline" onClick={onEdit}>Editar lista</Button>
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ListaEditorDialog({ lista, erro, onSave, onClose }) {
  const id = useId()
  const [titulo, setTitulo] = useState(lista.titulo ?? '')
  const [tipo, setTipo] = useState(lista.tipo ?? 'checklist')
  const [texto, setTexto] = useState(lista.tipo === 'texto' ? lista.conteudo : '')
  const [itens, setItens] = useState(lista.tipo === 'checklist' ? lista.conteudo : [])
  const [rascunho, setRascunho] = useState(itemVazio)

  const alterarItem = (id, campo, valor) => {
    setItens(atuais => atuais.map(item => item.id === id ? { ...item, [campo]: valor } : item))
  }

  const salvar = () => {
    if (!titulo.trim()) return
    const itensEditados = itens
      .filter(item => item.text.trim())
      .map(item => ({ ...item, text: item.text.trim(), quantidade: String(item.quantidade ?? '').trim() }))
    if (tipo === 'checklist' && rascunho.text.trim()) itensEditados.push(novoItem(rascunho))
    const conteudo = tipo === 'texto' ? texto : itensEditados
    onSave({ titulo: titulo.trim(), tipo, conteudo })
  }

  return (
    <Dialog open onOpenChange={valor => { if (!valor) onClose() }}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-2rem)] flex-col overflow-hidden rounded-lg">
        <DialogHeader>
          <DialogTitle>{lista.id ? 'Editar lista' : 'Nova lista'}</DialogTitle>
          <DialogDescription className="sr-only">Título e conteúdo da lista</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 space-y-4 overflow-y-auto p-1 -m-1">
          <div className="space-y-2">
            <Label htmlFor={`${id}-titulo`}>Título</Label>
            <Input id={`${id}-titulo`} value={titulo} onChange={event => setTitulo(event.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={tipo === 'checklist' ? 'default' : 'outline'} aria-pressed={tipo === 'checklist'} onClick={() => setTipo('checklist')}>
              <ShoppingCart className="h-4 w-4" /> Compras
            </Button>
            <Button type="button" size="sm" variant={tipo === 'texto' ? 'default' : 'outline'} aria-pressed={tipo === 'texto'} onClick={() => setTipo('texto')}>
              <StickyNote className="h-4 w-4" /> Anotação
            </Button>
          </div>

          {tipo === 'texto' ? (
            <Textarea aria-label="Anotação" placeholder="Escreva sua anotação..." rows={6} value={texto} onChange={event => setTexto(event.target.value)} />
          ) : (
            <div className="space-y-2">
              <FormItem rascunho={rascunho} onChange={setRascunho} onAdd={item => { setItens(atuais => [...atuais, item]); return true }} />
              {itens.map((item, indice) => (
                <div key={item.id} className="flex items-center gap-2">
                  <Input aria-label={`Nome do item ${indice + 1}`} className="min-w-0" value={item.text} onChange={event => alterarItem(item.id, 'text', event.target.value)} />
                  <Input aria-label={`Quantidade do item ${indice + 1}`} placeholder="Qtd." className="w-20 shrink-0 sm:w-28" value={item.quantidade ?? ''} onChange={event => alterarItem(item.id, 'quantidade', event.target.value)} />
                  <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={`Remover ${item.text || 'item'}`} onClick={() => setItens(atuais => atuais.filter(atual => atual.id !== item.id))}>
                    <X className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {erro && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={!titulo.trim()}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
