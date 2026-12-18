import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { PASSEIOS, TUTORIAIS } from '../../ajuda/conteudo'
import { NOME_DA_TELA, lideraAlgum, proximaAjuda, rotaAoComecar, rotaSemDados, telaDaRota, tutoriaisDaPessoa } from '../../lib/ajuda'
import { EVENTO_AJUDA_LIMPA, projetoDaAjuda } from '../../lib/ajudaContexto'
import { ajuda } from '../../services/ajuda'
import '../../styles/ajuda.css'

const BoasVindas = lazy(() => import('./BoasVindas'))
const Passeio = lazy(() => import('./Passeio'))
const Tutoriais = lazy(() => import('./Tutorial').then(m => ({ default: m.Tutorial })))
const TodosTutoriais = lazy(() => import('./Tutorial').then(m => ({ default: m.TodosTutoriais })))
const FormSugestao = lazy(() => import('./FormSugestao'))

const rosto = import.meta.env.BASE_URL + 'assets/dash/dash-rosto.webp'

/**
 * Ajuda do Dash (sessão 29b): botão no rodapé do menu (no celular, último item da barra), boas-vindas na primeira entrada, passeio na primeira visita a cada
 * tela, painel com os tutoriais da tela e a caixa de sugestões. Montada com `key={me}` no Layout: trocar de conta
 * na mesma aba começa do zero. O que já foi visto vem do servidor (vale em qualquer aparelho); a gravação não
 * espera resposta: se falhar, a chave fica só nesta aba e a ajuda volta no próximo login.
 */
export default function Ajuda({ me, parabensOcupado }) {
  const { D, pode } = useApp()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const tela = telaDaRota(pathname)
  // Chegou por link de fora (`?tarefa=`): nada abre sozinho nesta rota, nem depois que a tela limpa o parâmetro
  // e abre a ficha. Ao trocar de rota, volta ao normal. (Ajuste do estado durante o render, sem efeito.)
  const [adiadaEm, setAdiadaEm] = useState(null)
  if (/[?&]tarefa=/.test(search) && adiadaEm !== pathname) setAdiadaEm(pathname)
  else if (adiadaEm && adiadaEm !== pathname && !/[?&]tarefa=/.test(search)) setAdiadaEm(null)
  const [vistas, setVistas] = useState(null)
  // Aberto pela pessoa (painel, tutorial, lista, sugestão, refazer o passeio); vale só na rota em que abriu.
  const [modo, setModo] = useState(null)
  const painel = useRef(null)
  const botao = useRef(null)
  // Declarado antes dos outros efeitos: na desmontagem, a limpeza dele roda primeiro.
  const desmontando = useRef(false)
  const desistiu = useRef(false)
  // Tela em que o passeio desistiu (só o passo do Dash apareceu): não reabre sozinho até sair dela.
  const [semPasseioEm, setSemPasseioEm] = useState(null)
  if (semPasseioEm && semPasseioEm !== pathname) setSemPasseioEm(null)
  useEffect(
    () => () => {
      desmontando.current = true
    },
    [],
  )

  useEffect(() => {
    let ativo = true
    ajuda
      .vistas()
      .then(r => ativo && setVistas(new Set(r?.vistas || [])))
      // Sem resposta, nada aparece sozinho (o botão segue funcionando).
      .catch(() => ativo && setVistas(new Set(['boas-vindas', 'passeios:desligados'])))
    const limpa = () => ativo && setVistas(new Set())
    window.addEventListener(EVENTO_AJUDA_LIMPA, limpa)
    return () => {
      ativo = false
      window.removeEventListener(EVENTO_AJUDA_LIMPA, limpa)
    }
  }, [])

  const marcar = useCallback((...chaves) => {
    setVistas(v => new Set([...(v || []), ...chaves]))
    for (const c of chaves) ajuda.marcar(c).catch(() => {})
  }, [])

  // Trocar de tela fecha o que a pessoa abriu; o que aparece sozinho é calculado a cada render (sem estado).
  const aberto = modo && modo.rota === pathname ? modo.tipo : null
  const automatico = aberto
    ? null
    : proximaAjuda({
        vistas,
        parabensAberto: parabensOcupado,
        tela,
        temPasseio: !!PASSEIOS[tela],
        adiada: adiadaEm === pathname || semPasseioEm === pathname,
      })
  const comPasseio = aberto === 'passeio' || automatico === 'passeio'
  const abrir = (tipo, extra = {}) => setModo({ tipo, rota: pathname, ...extra })
  const fechar = () => setModo(null)

  // Trocar de tela com o passeio aberto conta como visto (a limpeza roda quando a tela ou o passeio muda).
  // Ao desmontar (Sair, troca de conta) não grava: o token já pode ser da outra pessoa.
  useEffect(() => {
    if (!comPasseio || !tela) return undefined
    return () => {
      if (!desmontando.current && !desistiu.current) marcar(`passeio:${tela}`)
      desistiu.current = false
    }
  }, [comPasseio, tela, marcar])

  const fecharPasseio = () => {
    if (tela) marcar(`passeio:${tela}`)
    setModo(null)
  }
  // Só o passo do Dash apareceu (tela lenta, projeto sem acesso): fecha sem gravar; tenta de novo na próxima visita.
  const desistirDoPasseio = () => {
    desistiu.current = true
    setSemPasseioEm(pathname)
    setModo(null)
  }

  const aoEscolherBoasVindas = escolha => {
    // "Começar o passeio" só grava as boas-vindas: o passeio da tela aparece em seguida, sozinho.
    if (escolha === 'agora-nao') marcar('boas-vindas', 'passeios:desligados')
    else marcar('boas-vindas')
    // Tela sem passeio: o botão leva ao Dashboard, onde o passeio começa.
    const destino = escolha === 'passeio' && rotaAoComecar(tela, PASSEIOS)
    if (destino) navigate(destino)
  }

  // Calculado a cada render (poucos itens): na página do projeto, vale o papel no projeto aberto.
  const contexto = { pode, lideraAlgum: lideraAlgum(D?.p, me), projeto: tela === 'projeto' ? projetoDaAjuda() : null }
  const daPessoa = tutoriaisDaPessoa(TUTORIAIS, contexto)
  const daTela = daPessoa.filter(t => t.tela === tela)

  // Painel: fecha com Esc e clique fora.
  useEffect(() => {
    if (aberto !== 'painel') return undefined
    const fora = e => !painel.current?.contains(e.target) && !botao.current?.contains(e.target) && setModo(null)
    const esc = e => {
      if (e.key !== 'Escape') return
      setModo(null)
      botao.current?.focus()
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    painel.current?.querySelector('button')?.focus()
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])

  const nome = (D?.u?.find(u => u.id == me)?.nome || '').split(' ')[0]

  // O botão mora na vaga do menu (Layout). Procurada depois do commit: no login, menu e ajuda montam juntos.
  const [vaga, setVaga] = useState(null)
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setVaga(document.querySelector('#menu .dj-vaga')))
    return () => cancelAnimationFrame(quadro)
  }, [])
  const botaoDoDash = (
    <button
      ref={botao}
      type="button"
      className="dj-botao"
      data-ajuda="dash"
      aria-label="Ajuda do Dash"
      aria-expanded={aberto === 'painel'}
      onClick={() => (aberto === 'painel' ? fechar() : abrir('painel'))}
    >
      <img src={rosto} alt="" width={32} height={32} />
      <span>Ajuda do Dash</span>
    </button>
  )

  return (
    <>
      {vaga && createPortal(botaoDoDash, vaga)}
      {aberto === 'painel' && (
        <div ref={painel} className="dj-painel" role="dialog" aria-label="Ajuda do Dash">
          <header>
            <img className="dj-rosto" src={rosto} alt="" width={44} height={44} />
            <div>
              <strong>{tela ? `O Dash te ajuda em ${NOME_DA_TELA[tela]}` : 'O Dash te ajuda'}</strong>
              <span>{daTela.length ? 'Escolha o que quer aprender' : 'Fale comigo quando precisar'}</span>
            </div>
          </header>
          {daTela.length > 0 && (
            <ul className="dj-lista">
              {daTela.map(t => (
                <li key={t.id}>
                  <button type="button" className="dj-item" onClick={() => abrir('tutorial', { tutorial: t })}>
                    <span>{t.titulo}</span>
                    <em>{t.duracao}</em>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <footer>
            {PASSEIOS[tela] && (
              <button type="button" className="btn btn-g btn-sm" onClick={() => abrir('passeio')}>
                Refazer o passeio desta tela
              </button>
            )}
            {daPessoa.length > 0 && (
              <button type="button" className="btn btn-g btn-sm" onClick={() => abrir('todos')}>
                Ver todos os tutoriais
              </button>
            )}
            <button type="button" className="btn btn-g btn-sm" onClick={() => abrir('sugestao')}>
              Enviar sugestão ou problema
            </button>
          </footer>
        </div>
      )}
      <Suspense fallback={null}>
        {automatico === 'boas-vindas' && <BoasVindas nome={nome} aoEscolher={aoEscolherBoasVindas} />}
        {comPasseio && (
          <Passeio key={pathname} passos={PASSEIOS[tela]} pode={pode} aoFechar={fecharPasseio} aoDesistir={desistirDoPasseio} />
        )}
        {aberto === 'tutorial' && <Tutoriais tutorial={modo.tutorial} aoFechar={fechar} />}
        {aberto === 'todos' && <TodosTutoriais tutoriais={daPessoa} aoAbrir={t => abrir('tutorial', { tutorial: t })} aoFechar={fechar} />}
        {aberto === 'sugestao' && <FormSugestao tela={rotaSemDados(pathname)} aoFechar={fechar} />}
      </Suspense>
    </>
  )
}
