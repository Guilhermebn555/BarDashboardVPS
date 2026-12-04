import { useEffect, useRef, useState } from 'react'

const TITULO = 'Videoke'

export function useTituloFila(fila, carregando) {
  const [idsVistos, setIdsVistos] = useState(() => new Set())
  const filaInicialCarregada = useRef(false)

  useEffect(() => {
    const marcarComoVista = () => {
      if (!document.hidden) {
        setIdsVistos(new Set(fila.map(pedido => pedido.id)))
      }
    }

    if (!carregando && !filaInicialCarregada.current) {
      filaInicialCarregada.current = true
      if (document.hasFocus()) marcarComoVista()
    }

    document.addEventListener('visibilitychange', marcarComoVista)
    window.addEventListener('focus', marcarComoVista)
    document.addEventListener('pointerdown', marcarComoVista, true)
    document.addEventListener('keydown', marcarComoVista, true)

    return () => {
      document.removeEventListener('visibilitychange', marcarComoVista)
      window.removeEventListener('focus', marcarComoVista)
      document.removeEventListener('pointerdown', marcarComoVista, true)
      document.removeEventListener('keydown', marcarComoVista, true)
    }
  }, [fila, carregando])

  const total = fila.length
  const temPedidoNaoVisto = fila.some(pedido => !idsVistos.has(pedido.id))

  useEffect(() => {
    const tituloAnterior = document.title
    const tituloNormal = total > 0 ? `(${total}) | ${TITULO}` : TITULO
    const tituloVerde = `🟢 ${tituloNormal}`
    let tituloAtual = temPedidoNaoVisto ? tituloVerde : tituloNormal
    document.title = tituloAtual

    const intervalo = temPedidoNaoVisto ? window.setInterval(() => {
      tituloAtual = tituloAtual === tituloVerde ? tituloNormal : tituloVerde
      document.title = tituloAtual
    }, 900) : null

    return () => {
      if (intervalo !== null) window.clearInterval(intervalo)
      if (document.title === tituloAtual) document.title = tituloAnterior
    }
  }, [total, temPedidoNaoVisto])
}
