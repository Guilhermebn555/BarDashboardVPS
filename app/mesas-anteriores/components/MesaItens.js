"use client";

import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AbatimentoDetalhes } from "@/app/mesas/components/AbatimentoDetalhes";
import { formatCurrency } from "@/lib/formatters";
import { subtotalDoItem } from "@/lib/mesa-itens";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function MesaItens({ mesa }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full h-8 text-xs">
          <ShoppingCart className="w-3 h-3 mr-2" />
          Ver Produtos da Mesa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Produtos - {mesa.nome_mesa}</DialogTitle>
        </DialogHeader>
        {mesa.itens.map((item) => (
          <div
            key={item.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded gap-2 sm:gap-0"
          >
            <div className="flex-1">
              <p
                className={`font-medium ${item.ehAbatimento ? "text-red-500 dark:text-red-400" : ""}`}
              >
                {item.nome}
              </p>
              {item.ehAbatimento && <AbatimentoDetalhes registro={item} />}
              {!item.ehAbatimento && (!item.isKg || item.quantidade > 0) && (
                <p className="text-sm text-muted-foreground">
                  {item.isKg
                    ? `${formatCurrency(item.preco / item.quantidade)} /kg`
                    : `${formatCurrency(Number(item.preco))} cada`}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              {!item.ehAbatimento && (
                <div className="flex items-center border rounded-md bg-white dark:bg-gray-900">
                  <span className="min-w-9 whitespace-nowrap p-2 text-center text-sm font-medium">
                    {item.isKg ? `${String(item.quantidade).replace('.', ',')} kg` : item.quantidade}
                  </span>
                </div>
              )}

              <span
                className={`font-bold min-w-[4rem] text-right ${item.ehAbatimento ? "text-red-500 dark:text-red-400" : ""}`}
              >
                {formatCurrency(subtotalDoItem(item))}
              </span>
            </div>
          </div>
        ))}
      </DialogContent>
    </Dialog>
  );
}
