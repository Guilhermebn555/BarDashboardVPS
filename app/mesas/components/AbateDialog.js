'use client'

import { useState, useEffect, useRef, useId } from 'react'
import { Ban, Banknote, CreditCard, QrCode, ArrowDown, Wallet, Loader2 } from 'lucide-react'
import { v4 as uuid } from 'uuid'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/formatters'
import { calcularPagamentoItens, valorEmCentavos } from '@/lib/mesa-itens'

const estiloRotulo = 'text-xs font-bold text-slate-500 uppercase'
const estiloCampo = 'rounded-xl border-2 border-slate-200 bg-white text-base font-medium transition-all focus-visible:border-orange-500 focus-visible:ring-0 dark:bg-slate-900'

export function AbateDialog({ mesa, total, onAbate, itemInicial, disponiveis }) {
  const formId = useId()
  const porItem = Boolean(itemInicial)
  const [open, setOpen] = useState(false)
  const [valorAbater, setValorAbater] = useState('')
  const [metodoPagamento, setMetodoPagamento] = useState('dinheiro')
  const [pagador, setPagador] = useState('')
  const [observacao, setObservacao] = useState('')
  const [quantidades, setQuantidades] = useState({})

  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const salvando = useRef(false)
  const pagamentoId = useRef(null)

  useEffect(() => {
    if (!open) {
      setValorAbater('')
      setMetodoPagamento('dinheiro')
      setPagador('')
      setObservacao('')
      setQuantidades({})
      setErro('')
      pagamentoId.current = null
    }
  }, [open])

  const selecao = Object.entries(quantidades)
    .filter(([, quantidade]) => quantidade !== '' && Number(quantidade) !== 0)
    .map(([item_id, quantidade]) => ({ item_id, quantidade: Number(quantidade) }))
  const pagamento = porItem && calcularPagamentoItens(disponiveis, selecao)
  const valorNum = porItem ? (pagamento?.centavos || 0) / 100 : Number(valorAbater)
  const novoSaldo = total - valorNum
  const isValorValido = Number.isFinite(valorNum) && valorNum > 0 &&
    (!porItem || pagamento.centavos <= valorEmCentavos(total))

  const mudarAbertura = (value) => {
    if (salvando.current) return
    if (value && porItem) setQuantidades({ [itemInicial.id]: '1' })
    setOpen(value)
  }

  const handleConfirm = async () => {
    if (!isValorValido || salvando.current) return

    salvando.current = true
    setLoading(true)
    setErro('')
    try {
      if (porItem && !pagamentoId.current) pagamentoId.current = uuid()
      await onAbate(mesa, {
        valorAbater: valorNum,
        metodoPagamentoAbater: metodoPagamento,
        pagador: pagador.trim(),
        observacao: observacao.trim(),
        ...(porItem && { pagamentoItens: { id: pagamentoId.current, selecao, centavos: pagamento.centavos } })
      })
      setOpen(false)
    } catch (error) {
      setErro(error.message || 'Não foi possível registrar o abatimento.')
    } finally {
      salvando.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={mudarAbertura}>
      <DialogTrigger asChild>
        {porItem ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`Pagar ${itemInicial.nome}`}
            className="h-8 gap-1.5 rounded-full border-orange-200 bg-orange-50 px-2.5 text-xs font-semibold text-orange-800 shadow-none hover:border-orange-300 hover:bg-orange-100 hover:text-orange-900 focus-visible:ring-orange-500 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-900/60 dark:hover:text-orange-200 [&_svg]:size-3.5"
          >
            <Wallet aria-hidden="true" />
            Pagar
          </Button>
        ) : (
          <Button variant="outline" className="h-12 border-dashed border-orange-300 hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/20 text-orange-600 dark:text-orange-400">
            <Ban className="mr-2 w-4 h-4" /> Abater
          </Button>
        )}
      </DialogTrigger>
      
      <DialogContent className="w-[95vw] sm:max-w-[500px] max-h-[90vh] overflow-y-auto p-0 bg-slate-50 dark:bg-slate-950 border-none shadow-2xl">
        
        <div className="bg-orange-500 text-white p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <div className="bg-white/20 p-2 rounded-lg">
                <Ban className="w-6 h-6 text-white" />
              </div>
              {porItem ? `Pagar itens de ${mesa.nome}` : `Abater da Conta de ${mesa.nome}`}
            </DialogTitle>
            <p className="text-orange-100 text-sm mt-1 opacity-90">
              {porItem ? 'Escolha quantas unidades serão pagas.' : 'Registre pagamentos parciais ou adiantamentos.'}
            </p>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6 p-4 sm:p-6">
          
          <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
             <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Saldo Devedor</p>
                <p className="text-2xl font-black text-slate-700 dark:text-slate-200">
                    {formatCurrency(total)}
                </p>
             </div>
             <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded-full">
                <Wallet className="w-6 h-6 text-slate-400" />
             </div>
          </div>

          {porItem ? (
            <fieldset className="space-y-2">
              <legend className={estiloRotulo}>Itens a pagar</legend>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {disponiveis.filter(({ item, pendentes }) => pendentes > 0 || quantidades[item.id]).map(({ item, pendentes }) => (
                  <div key={item.id} className="flex items-center gap-3 rounded-xl border bg-white p-3 dark:bg-slate-900">
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={`${formId}-${item.id}`} className="text-sm font-bold">{item.nome}</Label>
                      <p className="text-xs text-muted-foreground">{pendentes} a pagar · {formatCurrency(Number(item.preco))} un.</p>
                    </div>
                    <Input
                      id={`${formId}-${item.id}`}
                      type="number"
                      min="0"
                      max={pendentes}
                      step="1"
                      inputMode="numeric"
                      value={quantidades[item.id] ?? ''}
                      onChange={event => setQuantidades({ ...quantidades, [item.id]: event.target.value })}
                      placeholder="0"
                      disabled={loading}
                      className={`h-10 w-20 text-center tabular-nums ${estiloCampo}`}
                    />
                  </div>
                ))}
              </div>
              {selecao.length > 0 && !pagamento && <p className="text-xs text-red-600">Confira a quantidade disponível de cada item.</p>}
              <p className="flex items-center justify-between gap-3 text-sm" aria-live="polite">
                Valor a abater <strong className="text-lg tabular-nums">{formatCurrency(valorNum)}</strong>
              </p>
            </fieldset>
          ) : (
          <div className="space-y-3">
             <Label htmlFor={`${formId}-valor`} className={estiloRotulo}>Valor a Abater</Label>
             <div className="relative group">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-500 font-bold text-xl">R$</span>
                <Input
                    id={`${formId}-valor`}
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={valorAbater}
                    onChange={(e) => setValorAbater(e.target.value)}
                    disabled={loading}
                    className="h-14 sm:h-16 pl-10 sm:pl-12 text-2xl sm:text-3xl font-black bg-white dark:bg-slate-900 border-2 border-slate-200 focus-visible:border-orange-500 focus-visible:ring-0 transition-all rounded-xl"
                />
             </div>
          </div>
          )}

          <div className="space-y-3">
             <Label className="text-xs font-bold text-slate-500 uppercase">Forma de Pagamento</Label>
             <div className="grid grid-cols-3 gap-3">
                <MethodButton 
                    active={metodoPagamento === 'dinheiro'} 
                    onClick={() => setMetodoPagamento('dinheiro')}
                    icon={Banknote}
                    label="Dinheiro"
                    disabled={loading}
                />
                <MethodButton 
                    active={metodoPagamento === 'pix'} 
                    onClick={() => setMetodoPagamento('pix')}
                    icon={QrCode}
                    label="PIX"
                    disabled={loading}
                />
                <MethodButton 
                    active={metodoPagamento === 'cartao'} 
                    onClick={() => setMetodoPagamento('cartao')}
                    icon={CreditCard}
                    label="Cartão"
                    disabled={loading}
                />
             </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-pagador`} className={estiloRotulo}>Quem pagou <span className="font-normal">(opcional)</span></Label>
              <Input
                id={`${formId}-pagador`}
                value={pagador}
                onChange={event => setPagador(event.target.value)}
                placeholder="Nome da pessoa"
                maxLength={80}
                disabled={loading}
                className={`h-14 px-4 sm:h-16 ${estiloCampo}`}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-observacao`} className={estiloRotulo}>Observações <span className="font-normal">(opcional)</span></Label>
              <Textarea
                id={`${formId}-observacao`}
                value={observacao}
                onChange={event => setObservacao(event.target.value)}
                placeholder="Ex.: Pagou 2 Heineken"
                rows={2}
                maxLength={240}
                disabled={loading}
                className={`min-h-[72px] px-4 py-3 ${estiloCampo}`}
              />
            </div>
          </div>

          {Number.isFinite(valorNum) && valorNum > 0 && (
             <div className="bg-orange-50 dark:bg-orange-950/20 p-4 rounded-xl border border-orange-100 dark:border-orange-900/30 animate-in fade-in slide-in-from-top-2">
                <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">Saldo Restante:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(novoSaldo)}</span>
                </div>
                {novoSaldo < 0 && (
                    <p className="text-xs text-red-500 font-bold mt-1 text-right">Atenção: Valor excede a conta!</p>
                )}
             </div>
          )}

          <Separator />

          {erro && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
          <Button
            onClick={handleConfirm}
            className="w-full h-14 text-lg font-bold bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-900/20 active:scale-95 transition-all"
            disabled={!isValorValido || loading}
          >
            {loading ? (
              <Loader2 className="ml-2 w-5 h-5 animate-spin" />
            ) : (
              <ArrowDown className="ml-2 w-5 h-5" />
            )}
            {porItem ? 'Registrar pagamento' : 'Confirmar Abatimento'}
          </Button>

        </div>
      </DialogContent>
    </Dialog>
  )
}

function MethodButton({ active, onClick, icon: Icon, label, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center gap-2 p-2 sm:p-3 rounded-xl border-2 transition-all duration-200 ${
        active 
        ? 'bg-orange-50 border-orange-500 text-orange-700 dark:bg-orange-950/30 dark:text-orange-400' 
        : 'bg-white border-slate-100 text-slate-500 hover:border-orange-200 hover:bg-orange-50/50 dark:bg-slate-900 dark:border-slate-800'
      }`}
    >
      <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${active ? 'fill-current' : ''}`} />
      <span className="text-[10px] sm:text-xs font-bold text-center leading-tight">{label}</span>
    </button>
  )
}
