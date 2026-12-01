import { CORES } from '../lib/colunas'

const rotuloCor = cor => cor.charAt(0).toUpperCase() + cor.slice(1)

/** Paleta das colunas do quadro, também usada pelas fases do cronograma (33a). */
function CoresFase({ valor, mudar }) {
  return (
    <div>
      <div className="form-label">Cor</div>
      <div className="cl-cores" role="group" aria-label="Cor da fase">
        {CORES.map(cor => (
          <button
            type="button"
            key={cor}
            className={'cl-cor kc-' + cor}
            title={rotuloCor(cor)}
            aria-label={`${rotuloCor(cor)}, cor da fase`}
            aria-pressed={valor === cor}
            onClick={() => mudar(cor)}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Janela de uma fase do cronograma (nova ou editada) pelo `form` do contexto: nome, o que fica pronto e cor.
 * `salvar({ codigo?, nome, entrega, cor })` grava a lista inteira; devolver false mantém a janela aberta.
 */
export default function abrirFase({ form, fase, quantas, salvar }) {
  return form(
    fase ? 'Editar fase' : 'Nova fase',
    [
      { k: 'nome', l: 'Nome', maxLength: 80, h: 'Ex.: Fundação, Agenda, Qualidade e entrega.' },
      { k: 'entrega', l: 'O que fica pronto no fim da fase', t: 'textarea', rows: 2, maxLength: 300, opt: 1 },
      { k: 'cor', campo: (v, set) => <CoresFase valor={v.cor} mudar={cor => set('cor', cor)} /> },
    ],
    { nome: fase?.nome || '', entrega: fase?.entrega || '', cor: fase?.cor || CORES[(quantas || 0) % CORES.length] },
    v => salvar({ ...(fase ? { codigo: fase.codigo } : {}), nome: v.nome, entrega: v.entrega, cor: v.cor }),
  )
}
