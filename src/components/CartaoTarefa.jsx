import { useState } from 'react'
import { fm } from '../lib/utils'
import { atrasada, permitido } from '../lib/quadro'
import { origemTarefa } from '../services/tarefas'
import Clipe from './Clipe'
import SeloEtapa from './SeloEtapa'
import Ic from './Icon'
import ActionMenu from './ActionMenu'
import alerts from '../lib/alerts'
import { Av } from './Ui'

/**
 * Cartão de tarefa dos quadros (por semana e por etapa).
 * `papel` diz o que a pessoa pode nesta tarefa (usa o `pode` da API); `acoes` vem de `acoesTarefa`.
 * `origem`: mostra o projeto. `etapa`: mostra o selo da etapa (só tarefa de projeto). `colunas`: liga o item "Mover para…"
 * (quadro por etapa); `aoMover(t, colunaId)` troca a chamada direta pelo movimento do quadro (otimista).
 * `arrastar` (do `Arrastar.jsx`): ref, estilo, atributos e ouvintes do dnd-kit; sem ele o cartão é estático
 * (ex.: o que segue o ponteiro no DragOverlay, com `fantasma`).
 */
export default function CartaoTarefa({
  D,
  t,
  papel,
  acoes,
  abrir,
  origem = false,
  etapa = false,
  colunas,
  aoMover,
  arrastar,
  fantasma = false,
}) {
  const [movendo, setMovendo] = useState(false)
  const dn = t.status == 'concluida',
    analise = t.status == 'analise',
    lt = atrasada(t, D.c.hoje)
  const destinos = (colunas || []).filter(c => c.id !== t.coluna?.id && permitido(t, t.coluna, c))
  const mover = aoMover || acoes.mover
  const aprova = papel.podeAprovar?.(t)
  const situacao = dn
    ? aprova
      ? [['undo', 'Reabrir', () => acoes.tog(t)]]
      : []
    : analise
      ? aprova
        ? [
            ['check', 'Aprovar', () => acoes.aprovar(t)],
            ['undo', 'Devolver', () => acoes.devolver(t)],
          ]
        : []
      : papel.podeStatus(t)
        ? [['check', 'Concluir', () => acoes.tog(t)]]
        : []
  const itens = [
    ...situacao,
    ...(destinos.length ? [['move', 'Mover para…', () => setMovendo(true)]] : []),
    // Sessão 32b: concluída não vai para a lixeira.
    ...(papel.podeEditar(t) && t.status != 'concluida'
      ? [
          [
            'trash',
            'Excluir',
            async () => {
              if (
                await alerts.confirm({
                  title: 'Excluir tarefa?',
                  text: `${t.titulo}. Fica 7 dias na lixeira do projeto.`,
                  confirmText: 'Excluir tarefa',
                  danger: true,
                })
              )
                acoes.del(t.id)
            },
            1,
          ],
        ]
      : []),
  ]
  const { ref, alca, style, attributes, listeners, arrastando } = arrastar || {}
  // O teclado do dnd-kit fica no título (o botão do cartão); ponteiro e toque seguem no cartão inteiro.
  const { onKeyDown: teclaArrasto, ...ponteiro } = listeners || {}
  return (
    <div
      ref={ref}
      style={style}
      {...ponteiro}
      className={'tk' + (arrastando ? ' tk-arrastando' : '') + (fantasma ? ' tk-fantasma' : '') + (arrastar?.desligado ? ' tk-parado' : '')}
      onClick={() => abrir(t.id)}
    >
      {/* Título primeiro, como botão (A4): Tab chega nele, Enter abre a ficha (o clique sobe ao cartão) e Espaço começa
          o arrasto. O ⋯ e o "Mover para…" ficam ao lado, não dentro dele. */}
      {fantasma ? (
        <b>{t.titulo}</b>
      ) : (
        <button type="button" ref={alca} className="abre" {...attributes} onKeyDown={teclaArrasto}>
          <b>{t.titulo}</b>
        </button>
      )}
      {origem && (
        <small className="tk-proj" title={'Projeto: ' + origemTarefa(t)}>
          {origemTarefa(t)}
        </small>
      )}
      {(lt || etapa) && (
        <span className="tk-selos">
          {lt && (
            <span className="selo-atraso" title={'Prazo: ' + fm(t.fim)}>
              Venceu em {fm(t.fim)}
            </span>
          )}
          {etapa && <SeloEtapa coluna={t.coluna} />}
        </span>
      )}
      <div className="tkf">
        <span className="bds">
          <span className={'bd ' + (dn ? 'ok' : '')} title={dn ? 'Concluída' : 'Prazo'}>
            <Ic k="clock" />
            {fm(dn && t.conclusao ? t.conclusao : t.fim)}
          </span>
          {(t.checklist || []).length > 0 && (
            <span className={'bd ' + (t.checklist.every(x => x.feito) ? 'ok' : '')}>
              <Ic k="check" />
              {t.checklist.filter(x => x.feito).length}/{t.checklist.length}
            </span>
          )}
          {(t.dependeDe || []).length > 0 && (
            <span
              className="bd"
              title={t.dependeDe.length > 1 ? 'Depende de ' + t.dependeDe.length + ' tarefas' : 'Depende de outra tarefa'}
            >
              <Ic k="link" />
            </span>
          )}
          <Clipe n={t.quantidadeAnexos} />
          {t.descricao && (
            <span className="bd" title="Tem descrição">
              <Ic k="list" />
            </span>
          )}
        </span>
        <Av D={D} ids={t.responsaveis} />
      </div>
      {!fantasma && itens.length > 0 && (
        <span className="cm t">
          <ActionMenu items={itens} />
        </span>
      )}
      {movendo && (
        <div
          className="mv"
          role="menu"
          aria-label="Mover para"
          onClick={e => e.stopPropagation()}
          onKeyDown={e => {
            e.stopPropagation()
            if (e.key == 'Escape') setMovendo(false)
          }}
        >
          <div className="mv-t">
            Mover para
            <button className="dots" aria-label="Fechar" onClick={() => setMovendo(false)}>
              <Ic k="x" />
            </button>
          </div>
          {destinos.map(c => (
            <button
              key={c.id}
              role="menuitem"
              className={'mv-i kc-' + c.cor}
              autoFocus={c === destinos[0]}
              onClick={() => {
                setMovendo(false)
                mover(t, c.id)
              }}
            >
              <i className="kc-ponto" aria-hidden="true" />
              {c.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
