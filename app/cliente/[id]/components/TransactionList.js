'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollText } from 'lucide-react'
import { LogsDialog } from '@/app/mesas/components/LogsDialog'
import { PAYMENT_LABELS } from '@/lib/constants'
import { formatCurrency, formatQuantidadeItem, formatTime } from '@/lib/formatters'
import { PaymentDialog } from './PaymentDialog'

export function TransactionList({ transacoes, saldosCompras, clienteId, onUpdate }) {
  if (transacoes.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-gray-500">
          Nenhuma transação registrada
        </CardContent>
      </Card>
    )
  }

  const saldos = new Map(saldosCompras?.map(compra => [compra.compra_id, Number(compra.centavos_pendentes)]))
  const compras = new Set(transacoes.filter(transacao => transacao.tipo === 'compra').map(compra => String(compra.id)))
  const pagamentosPorCompra = new Map()
  const lancamentos = []

  for (const transacao of transacoes) {
    const compraId = String(transacao.dados?.compra_id ?? '')
    if (transacao.tipo === 'abate' && compras.has(compraId)) {
      const pagamentos = pagamentosPorCompra.get(compraId) ?? []
      pagamentos.push(transacao)
      pagamentosPorCompra.set(compraId, pagamentos)
    } else {
      lancamentos.push(transacao)
    }
  }

  return (
    <div className="space-y-3">
      {lancamentos.map((transacao) => (
        <Card key={transacao.id}>
          <CardContent className="py-3 sm:py-4">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                  <Badge variant={transacao.tipo === 'compra' ? 'destructive' : 'default'} className={transacao.tipo !== 'compra' ? 'bg-green-600' : ''}>
                    {transacao.tipo === 'compra' ? 'Compra' : 'Pagamento'}
                  </Badge>
                  <span className="text-xs sm:text-sm text-gray-500">{formatTime(transacao.created_at)}</span>
                </div>

                {transacao.dados?.itens && transacao.dados.itens.length > 0 && (
                  <div className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                    {transacao.dados.itens.map((item, idx) => (
                      <div key={idx}>
                        <span className="text-blue-600 font-bold">{formatQuantidadeItem(item)} </span>
                        {item.nome}
                      </div>
                    ))}
                  </div>
                )}

                {transacao.dados?.desconto_aplicado > 0 && (
                  <div className="text-xs text-red-500 mt-1 font-semibold">
                    Desconto: -{formatCurrency(transacao.dados.desconto_aplicado)}
                  </div>
                )}

                {transacao.observacoes && <p className="text-sm text-blue-600 mt-2 italic">Obs: {transacao.observacoes}</p>}
                {transacao.dados?.forma_pagamento && <p className="text-xs text-muted-foreground mt-1">Forma: {transacao.dados.forma_pagamento}</p>}
                {transacao.tipo === 'abate' && transacao.dados?.compra_id && (
                  <p className="mt-1 text-xs text-muted-foreground">{transacao.dados.descricao}</p>
                )}
                
                {transacao.dados?.logs && transacao.dados.logs.length > 0 && (
                  <div className="mt-3">
                    <LogsDialog mesa={{ nome: transacao.dados.mesa || 'Transação', logs: transacao.dados.logs }}>
                      <Button variant="outline" size="sm" className="h-8 text-xs">
                        <ScrollText className="w-3 h-3 mr-2" />
                        Ver Logs
                      </Button>
                    </LogsDialog>
                  </div>
                )}
              </div>

              <div className="w-full sm:w-auto sm:text-right">
                <p className={`text-lg sm:text-xl font-bold ${transacao.tipo === 'compra' && transacao.valor > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {transacao.valor > 0 ? transacao.tipo === 'compra' ? '-' : '+' : ''} {formatCurrency(transacao.valor)}
                </p>
                {transacao.tipo === 'compra' && saldos.has(String(transacao.id)) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {saldos.get(String(transacao.id)) > 0 ? (
                      <>
                        <p className="whitespace-nowrap text-xs text-muted-foreground">
                          Falta {formatCurrency(saldos.get(String(transacao.id)) / 100)}
                        </p>
                        <PaymentDialog
                          clienteId={clienteId}
                          compra={transacao}
                          saldoCompra={saldos.get(String(transacao.id))}
                          onSuccess={onUpdate}
                        />
                      </>
                    ) : <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400">Quitada</Badge>}
                  </div>
                )}
              </div>
            </div>
            {pagamentosPorCompra.has(String(transacao.id)) && (
              <div className="mt-3 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">Pagamentos</p>
                <ul className="mt-2 space-y-2">
                  {pagamentosPorCompra.get(String(transacao.id)).map(pagamento => (
                    <li key={pagamento.id} className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatCurrency(Number(pagamento.valor))}</span>
                          <span className="text-xs text-muted-foreground">{PAYMENT_LABELS[pagamento.dados.forma_pagamento] ?? pagamento.dados.forma_pagamento}</span>
                        </div>
                        <time dateTime={pagamento.created_at} className="text-xs text-muted-foreground">{formatTime(pagamento.created_at)}</time>
                      </div>
                      {pagamento.observacoes && <p className="mt-1 break-words text-xs italic text-blue-600 dark:text-blue-400">Obs: {pagamento.observacoes}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
