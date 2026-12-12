'use client'

import { useId, useRef, useState } from 'react'
import { DollarSign, Loader2 } from 'lucide-react'
import { v4 as uuid } from 'uuid'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrency, formatTime } from '@/lib/formatters'

export function PaymentDialog({ clienteId, onSuccess, compra, saldoCompra }) {
  const id = useId()
  const porCompra = Boolean(compra)
  const [open, setOpen] = useState(false)
  const [valorAbate, setValorAbate] = useState('')
  const [formaPagamento, setFormaPagamento] = useState('dinheiro')
  const [observacoes, setObservacoes] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const salvando = useRef(false)
  const pagamentoId = useRef(null)
  const valor = Number(valorAbate)
  const centavos = Math.round(valor * 100)
  const valorValido = Number.isSafeInteger(centavos) && centavos > 0 && centavos <= 99999900 &&
    (!porCompra || centavos <= saldoCompra)

  const handleOpen = (value) => {
    if (salvando.current) return
    if (value && porCompra && !pagamentoId.current) setValorAbate((saldoCompra / 100).toFixed(2))
    setErro('')
    setOpen(value)
  }

  const handleAbater = async () => {
    if (!valorValido || salvando.current) return

    salvando.current = true
    setLoading(true)
    setErro('')
    try {
      if (porCompra && !pagamentoId.current) pagamentoId.current = uuid()

      const dados = porCompra ? {
        compra_id: String(compra.id),
        pagamento_id: pagamentoId.current,
        centavos,
        saldo_esperado: saldoCompra,
        forma_pagamento: formaPagamento,
        observacoes: observacoes.trim()
      } : {
        cliente_id: clienteId,
        tipo: 'abate',
        valor: centavos / 100,
        dados: { forma_pagamento: formaPagamento },
        observacoes: observacoes || null
      }

      const res = await fetch(porCompra ? `/api/clientes/${clienteId}/pagamentos` : '/api/transacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
      })

      if (!res.ok) {
        const resultado = await res.json().catch(() => null)
        setErro(resultado?.error || 'Não foi possível confirmar o pagamento.')
        if (porCompra && (res.status === 409 || res.status === 404)) {
          pagamentoId.current = null
          await onSuccess()
        }
        return
      }

      pagamentoId.current = null
      setOpen(false)
      setValorAbate('')
      setFormaPagamento('dinheiro')
      setObservacoes('')
      onSuccess()
    } catch {
      setErro('Não foi possível confirmar o pagamento.')
    } finally {
      salvando.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        {porCompra ? (
          <Button size="sm" variant="outline">Pagar compra</Button>
        ) : (
          <Button size="sm" variant="outline" className="flex-1 sm:h-11">
            <DollarSign className="w-4 h-4 mr-2" /> Abater Dinheiro
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{porCompra ? 'Pagar compra' : 'Registrar Pagamento'}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {porCompra && (
            <div className="rounded-lg border p-3 text-sm">
              <p className="text-muted-foreground">{formatTime(compra.created_at)}{compra.dados?.mesa ? ` · ${compra.dados.mesa}` : ''}</p>
              <p className="mt-1 font-semibold">Em aberto {formatCurrency(saldoCompra / 100)}</p>
            </div>
          )}
          <div>
            <Label htmlFor={`${id}-valor`}>Valor Pago *</Label>
            <Input id={`${id}-valor`} type="number" step="0.01" min="0.01" max={porCompra ? saldoCompra / 100 : undefined} value={valorAbate} onChange={(e) => setValorAbate(e.target.value)} placeholder="0.00" disabled={loading} />
            {porCompra && centavos > saldoCompra && <p className="mt-1 text-xs text-red-600 dark:text-red-400">O valor é maior que o saldo da compra.</p>}
          </div>
          <div>
            <Label htmlFor={`${id}-forma`}>Forma de Pagamento</Label>
            <Select value={formaPagamento} onValueChange={setFormaPagamento} disabled={loading}>
              <SelectTrigger id={`${id}-forma`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
                <SelectItem value="pix">PIX</SelectItem>
                <SelectItem value="cartao">Cartão</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor={`${id}-obs`}>Observações (Opcional)</Label>
            <Textarea id={`${id}-obs`} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} maxLength={500} disabled={loading} />
          </div>
          {erro && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
          <Button onClick={handleAbater} className="w-full" disabled={!valorValido || loading} aria-busy={loading}>
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Processando...</> : 'Registrar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
