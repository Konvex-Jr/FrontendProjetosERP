import { useEffect, useRef } from 'react'
import { alvoDoTab } from '../lib/janela'

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]'
const CAMPOS = 'input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])'

const visivel = el => el.tabIndex >= 0 && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
const focaveis = raiz => [...raiz.querySelectorAll(FOCAVEIS)].filter(visivel)
// Confirmação do SweetAlert por cima: o teclado é dela (ela prende o foco e trata o Esc). Aviso no canto não conta.
const alertaAberto = () => Boolean(document.querySelector('.swal2-container .swal2-popup:not(.swal2-toast)'))

// Janelas abertas, da mais antiga à de cima: só a de cima responde ao teclado.
const pilha = []

/**
 * Comportamento comum das janelas (pacote 3 da revisão visual): foco entra ao abrir, Tab fica preso dentro,
 * Esc chama `aoFechar` (que decide se pergunta "Descartar alterações?") e, ao fechar, o foco volta ao botão de origem.
 * Devolve a ref do elemento com `role="dialog"`; ele precisa de `tabIndex={-1}` para receber o foco quando `foco` é
 * 'janela' (ficha de tarefa já criada: abrir não deve cair num campo e mudar algo sem querer).
 * Não usa o `<dialog>` do navegador: ele ficaria acima de tudo e esconderia as confirmações do SweetAlert.
 * Componente de dentro que usa o Esc para si (lista aberta, calendário) chama `preventDefault` ou para o evento.
 */
export default function useJanela(aoFechar, { foco = 'campo' } = {}) {
  const ref = useRef(null)
  const fechar = useRef(aoFechar),
    focoAoAbrir = useRef(foco)
  useEffect(() => {
    fechar.current = aoFechar
  })
  useEffect(() => {
    const janela = ref.current
    if (!janela) return
    const origem = document.activeElement
    pilha.push(janela)
    if (!janela.contains(document.activeElement)) {
      const campo = focoAoAbrir.current === 'campo' && [...janela.querySelectorAll(CAMPOS)].find(visivel)
      ;(campo || janela).focus({ preventScroll: true })
    }
    const tecla = e => {
      if (pilha[pilha.length - 1] !== janela || alertaAberto()) return
      if (e.key === 'Escape') {
        if (e.defaultPrevented) return
        e.preventDefault()
        fechar.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const ativo = document.activeElement
      // Foco num pedaço que abre fora da janela (calendário do CampoData, menu): ele cuida do próprio Tab.
      const dentro = janela.contains(ativo)
      if (!dentro && ativo && ativo !== document.body && !ativo.contains(janela)) return
      const lista = focaveis(janela)
      const i = alvoDoTab(dentro ? lista.indexOf(ativo) : -1, lista.length, e.shiftKey)
      if (!lista.length) {
        e.preventDefault()
        janela.focus()
      } else if (i !== null) {
        e.preventDefault()
        lista[i].focus()
      }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('keydown', tecla)
      const k = pilha.indexOf(janela)
      if (k >= 0) pilha.splice(k, 1)
      // Volta ao botão de origem só se o foco ficou sem dono (a janela saiu da página); se a pessoa já foi a outro lugar, fica.
      const agora = document.activeElement
      if (origem?.isConnected && origem.focus && (!agora || agora === document.body || janela.contains(agora)))
        origem.focus({ preventScroll: true })
    }
  }, [])
  return ref
}
