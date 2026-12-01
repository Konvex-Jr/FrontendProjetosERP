import { useEffect, useRef } from 'react'

/**
 * Documento de impressão (cronograma 33a, requisitos 33c): enquanto o componente existe, o body leva
 * `com-doc-impressao` (o CSS de impressão esconde o resto). Chama `window.print()` uma vez, depois de o logo
 * carregar (ou falhar), e `aoFechar` no `afterprint`. Devolve a ref da raiz do documento.
 */
export default function useImprimirAoMontar(aoFechar) {
  const impresso = useRef(false)
  const raiz = useRef(null)
  useEffect(() => {
    document.body.classList.add('com-doc-impressao')
    const fechar = () => aoFechar?.()
    addEventListener('afterprint', fechar)
    const imprimir = () => {
      if (impresso.current) return
      impresso.current = true
      window.print()
    }
    const img = raiz.current?.querySelector('img')
    if (!img || img.complete) requestAnimationFrame(imprimir)
    else {
      img.addEventListener('load', imprimir, { once: true })
      img.addEventListener('error', imprimir, { once: true })
    }
    return () => {
      document.body.classList.remove('com-doc-impressao')
      removeEventListener('afterprint', fechar)
    }
  }, [aoFechar])
  return raiz
}
