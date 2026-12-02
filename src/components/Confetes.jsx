import { useEffect, useRef } from 'react'

const DURACAO = 4500
const QUANTOS = 140

/** Cores da Konvex lidas dos tokens do tema em uso (claro ou escuro). */
function coresDoTema() {
  const estilo = getComputedStyle(document.documentElement)
  const ler = nome => estilo.getPropertyValue(nome).trim()
  return [ler('--ac'), ler('--t'), ler('--kc-azul'), ler('--wa'), ler('--ok')].filter(Boolean)
}

/**
 * Confetes da tela de parabéns (34a): papel picado caindo por alguns segundos, desenhado num canvas próprio
 * (sem biblioteca). Só enfeite: fica atrás do cartão, não recebe clique e não aparece para quem pede menos
 * movimento no sistema.
 */
export default function Confetes() {
  const tela = useRef(null)

  useEffect(() => {
    const canvas = tela.current
    if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const escala = Math.min(window.devicePixelRatio || 1, 2)
    let largura = 0
    let altura = 0
    const medir = () => {
      largura = canvas.clientWidth
      altura = canvas.clientHeight
      canvas.width = largura * escala
      canvas.height = altura * escala
      ctx.setTransform(escala, 0, 0, escala, 0, 0)
    }
    medir()
    window.addEventListener('resize', medir)

    const cores = coresDoTema()
    const sorte = (min, max) => min + Math.random() * (max - min)
    const pecas = Array.from({ length: QUANTOS }, () => ({
      x: sorte(0, largura),
      y: sorte(-altura, 0),
      l: sorte(6, 11),
      a: sorte(8, 16),
      vy: sorte(110, 260),
      vx: sorte(-40, 40),
      giro: sorte(0, Math.PI * 2),
      vg: sorte(-5, 5),
      balanco: sorte(0, Math.PI * 2),
      cor: cores[Math.floor(Math.random() * cores.length)] || '#ff6a33',
    }))

    let quadro = 0
    let inicio = 0
    let anterior = 0
    const desenhar = agora => {
      if (!inicio) {
        inicio = agora
        anterior = agora
      }
      const dt = Math.min((agora - anterior) / 1000, 0.05)
      anterior = agora
      const passado = agora - inicio
      ctx.clearRect(0, 0, largura, altura)
      // Some aos poucos no último segundo, em vez de cortar de repente.
      ctx.globalAlpha = Math.max(0, Math.min(1, (DURACAO - passado) / 1000))
      for (const p of pecas) {
        p.balanco += dt * 2
        p.x += (p.vx + Math.sin(p.balanco) * 30) * dt
        p.y += p.vy * dt
        p.giro += p.vg * dt
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.giro)
        ctx.fillStyle = p.cor
        // A largura varia com o giro: dá a impressão de papel virando no ar.
        ctx.fillRect((-p.l / 2) * Math.cos(p.giro * 1.3), -p.a / 2, p.l * Math.cos(p.giro * 1.3), p.a)
        ctx.restore()
      }
      if (passado < DURACAO) quadro = requestAnimationFrame(desenhar)
      else ctx.clearRect(0, 0, largura, altura)
    }
    quadro = requestAnimationFrame(desenhar)

    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', medir)
    }
  }, [])

  return <canvas ref={tela} className="parabens-confetes" aria-hidden="true" />
}
