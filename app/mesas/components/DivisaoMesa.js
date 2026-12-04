import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatCurrency } from '@/lib/formatters'

const divisores = [1, 2, 3, 4, 5]
const formatarCentavos = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumFractionDigits: 2
})

export function DivisaoMesa({ total }) {
  const [divisorAberto, setDivisorAberto] = useState(null)
  const centavos = Number.isFinite(total)
    ? Math.round(Number(formatarCentavos.format(total)) * 100)
    : 0

  return (
    <div role="group" aria-label="Dividir o total da mesa" className="mt-2 flex flex-wrap gap-1">
      {divisores.map(pessoas => {
        const parcela = Math.floor(centavos / pessoas)
        const pessoasComCentavoExtra = centavos - parcela * pessoas

        return (
          <Popover
            key={pessoas}
            open={divisorAberto === pessoas}
            onOpenChange={open => setDivisorAberto(atual => open ? pessoas : atual === pessoas ? null : atual)}
          >
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Dividir por ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`}
                className="h-7 min-w-8 px-2 text-xs text-muted-foreground"
              >
                /{pessoas}
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" sideOffset={6} className="w-auto min-w-32 px-3 py-2 text-sm">
              {pessoasComCentavoExtra ? (
                <div className="space-y-1 tabular-nums">
                  <p>{pessoas - pessoasComCentavoExtra} × <strong>{formatCurrency(parcela / 100)}</strong></p>
                  <p>{pessoasComCentavoExtra} × <strong>{formatCurrency((parcela + 1) / 100)}</strong></p>
                </div>
              ) : (
                <p className="tabular-nums">
                  <strong>{formatCurrency(parcela / 100)}</strong>
                  <span className="ml-1 text-xs text-muted-foreground">por pessoa</span>
                </p>
              )}
            </PopoverContent>
          </Popover>
        )
      })}
    </div>
  )
}
