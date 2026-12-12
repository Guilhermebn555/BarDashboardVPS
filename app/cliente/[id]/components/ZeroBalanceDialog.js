'use client'

import { useRef, useState } from 'react'
import { Zap, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'

export function ZeroBalanceDialog({ cliente, onSuccess }) {
  const [open, setOpen] = useState(false)
  const [formaPagamento, setFormaPagamento] = useState('dinheiro')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const salvando = useRef(false)
  const centavos = Math.round(-cliente.saldo * 100)
  const valorValido = Number.isSafeInteger(centavos) && centavos > 0 && centavos <= 99999900

  const handleZerar = async () => {
    if (!valorValido || salvando.current) return

    salvando.current = true
    setLoading(true)
    setErro('')
    try {
      const res = await fetch('/api/transacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cliente_id: cliente.id,
          tipo: 'abate',
          valor: centavos / 100,
          dados: { forma_pagamento: formaPagamento }
        })
      })

      if (!res.ok) {
        const resultado = await res.json().catch(() => null)
        setErro(resultado?.error || 'Não foi possível confirmar o pagamento.')
        return
      }

      setOpen(false)
      onSuccess()
    } catch {
      setErro('Não foi possível confirmar o pagamento.')
    } finally {
      salvando.current = false
      setLoading(false)
    }
  }

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val)

  return (
    <Dialog open={open} onOpenChange={value => {
      if (!salvando.current) {
        setErro('')
        setOpen(value)
      }
    }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary" className="flex-1 sm:flex-none sm:h-11">
          <Zap className="w-4 h-4 mr-2" /> Zerar Conta
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Zerar Conta</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded">
            <p className="text-sm text-muted-foreground mb-1">Valor para zerar:</p>
            <p className="text-3xl font-bold text-green-600">{formatCurrency(Math.abs(cliente.saldo))}</p>
          </div>
          <div>
            <Label>Forma de Pagamento</Label>
            <Select value={formaPagamento} onValueChange={setFormaPagamento} disabled={loading}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
                <SelectItem value="pix">PIX</SelectItem>
                <SelectItem value="cartao">Cartão</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {erro && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
          <Button onClick={handleZerar} className="w-full" disabled={!valorValido || loading} aria-busy={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processando...
              </>
            ) : (
              'Confirmar Quitação'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
