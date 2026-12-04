export function AbatimentoDetalhes({ registro }) {
  const pagador = typeof registro.pagador === 'string' ? registro.pagador : ''
  const observacao = typeof registro.observacao === 'string' ? registro.observacao : ''
  const itensPagos = Array.isArray(registro.itens_pagos) ? registro.itens_pagos : []

  if (!pagador && !observacao && !itensPagos.length) return null

  return (
    <div className="mt-1 space-y-0.5 text-xs leading-snug text-muted-foreground [overflow-wrap:anywhere]">
      {pagador && <p>Pago por <span className="font-semibold text-foreground">{pagador}</span></p>}
      {itensPagos.length > 0 && <p>{itensPagos.map(item => `${item.quantidade} × ${item.nome}`).join(' · ')}</p>}
      {observacao && <p className="whitespace-pre-wrap text-sm italic text-blue-600 dark:text-blue-400">Obs: {observacao}</p>}
    </div>
  )
}
