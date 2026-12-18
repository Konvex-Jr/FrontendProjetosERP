import { useId, useRef, useState } from 'react'
import alerts from '../lib/alerts'
import useJanela from './useJanela'
import { rotuloDoCampo } from '../lib/janela'
import Multi from './Multi'
import ZonaEnvio from './ZonaEnvio'
import { valoresIniciais } from '../lib/formulario'
import CampoData, { CampoHora } from './CampoData'

/**
 * Campos: k (chave), l (rótulo), t (tipo do input ou 'textarea'), o (opções de select),
 * c (opções de múltipla escolha; pode ser função dos valores), s (mostrar se), opt (opcional), h (dica abaixo do campo),
 * rows (linhas do textarea), maxLength, min, max e step (limites de data ou número). `largo`: modal mais largo para textos longos (ex.: Base de Inteligência).
 * `save` pode ser assíncrono; se devolver false (ou falhar), o modal continua aberto.
 *
 * Detalhes: `o` é uma lista de pares [valor, rótulo]; `c` é uma lista de { id, nome, perfil? } (componente Multi);
 * `t` aceita qualquer tipo de input HTML (number, url...); `date` e `time` usam CampoData e CampoHora (dd/mm/aaaa e HH:MM); `s(valores)` e `c(valores)` recebem o que já foi
 * preenchido, para um campo depender de outro; `disabled` trava um select. Campo sem `opt` é obrigatório; o opcional
 * ganha " (opcional)" no rótulo (só ele é marcado, sem asterisco). `{ grupo: 'Prazo' }` abre um grupo com título.
 * `t: 'file'` usa a zona de envio (seletor ou arrastar e soltar) e guarda a lista escolhida (File[]); `multiple` e `accept` vão para a zona.
 * Campo de arquivo sem `opt` também é obrigatório: um input escondido leva o aviso do navegador e barra o envio.
 * `campo(valores, set)`: desenha um campo próprio (ex.: CampoNovaSenha, com medidor) que lê e grava nos valores do formulário.
 * Select visível sem valor é enviado com a 1ª opção, a que a tela mostra (lib/formulario.js).
 * Normalmente não se usa direto: as telas chamam `form(titulo, campos, inicial, salvar)` do contexto.
 */
export default function FormModal({ t, fs, init, save, close, largo }) {
  const [v, setV] = useState(init),
    set = (k, x) => setV(o => ({ ...o, [k]: x }))
  const [salvando, setSalvando] = useState(false)
  // Clique fora ou "Cancelar" com algo digitado: pergunta antes de perder (mesma regra da ficha de tarefa).
  const fechando = useRef(false)
  const fecharComAviso = async () => {
    if (fechando.current) return
    if (JSON.stringify(v) === JSON.stringify(init)) return close()
    fechando.current = true
    try {
      if (await alerts.confirm({ title: 'Descartar alterações?', confirmText: 'Descartar', danger: true })) close()
    } finally {
      fechando.current = false
    }
  }
  const janela = useJanela(fecharComAviso),
    idTitulo = useId()
  const enviar = async e => {
    e.preventDefault()
    setSalvando(true)
    try {
      // Select visível que a pessoa não mexeu vai com a 1ª opção, a que a tela mostra.
      const visiveis = fs.filter(x => !x.s || x.s(v))
      if ((await save(valoresIniciais(visiveis, v))) !== false) close()
    } catch {
      // Quem chamou já mostrou o erro; o formulário fica aberto para corrigir.
    } finally {
      setSalvando(false)
    }
  }
  const campo = x => {
    const comum = {
      className: 'form-control mt-1',
      required: !x.opt,
      value: v[x.k] ?? '',
      onChange: e => set(x.k, e.target.value),
      ...(x.min != null && x.min !== '' ? { min: x.min } : {}),
      ...(x.max != null && x.max !== '' ? { max: x.max } : {}),
      ...(x.step ? { step: x.step } : {}),
      ...(x.maxLength ? { maxLength: x.maxLength } : {}),
    }
    if (x.grupos)
      return (
        <select className="form-select mt-1" value={v[x.k] ?? ''} onChange={e => set(x.k, e.target.value)}>
          {x.grupos.map(g => (
            <optgroup key={g.rotulo} label={g.rotulo}>
              {g.opcoes.map(o => (
                <option key={o[0]} value={o[0]}>
                  {o[1]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )
    if (x.o)
      return (
        <select className="form-select mt-1" disabled={Boolean(x.disabled)} value={v[x.k] ?? ''} onChange={e => set(x.k, e.target.value)}>
          {x.o.map(o => (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ))}
        </select>
      )
    if (x.t === 'textarea') return <textarea rows={x.rows || 3} {...comum} />
    // Data e hora próprias: o input nativo segue o idioma do navegador (mm/dd/aaaa em inglês).
    if (x.t === 'date') return <CampoData {...comum} aria-label={x.l} />
    if (x.t === 'time') return <CampoHora {...comum} aria-label={x.l} />
    return <input type={x.t || 'text'} {...comum} />
  }
  return (
    <>
      <div className="modal-backdrop show" />
      <div className="modal d-block" tabIndex="-1" onClick={fecharComAviso}>
        <div
          ref={janela}
          className="modal-dialog modal-dialog-centered modal-dialog-scrollable janela"
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          tabIndex={-1}
          style={{ maxWidth: largo ? 680 : 440 }}
          onClick={e => e.stopPropagation()}
        >
          {/* Cabeçalho e botões fixos; só o meio rola (M13). */}
          <form className="modal-content" onSubmit={enviar}>
            <div className="janela-topo">
              <h2 className="janela-titulo" id={idTitulo}>
                {t}
              </h2>
            </div>
            <div className="modal-body">
              {fs
                .filter(x => !x.s || x.s(v))
                .map(x =>
                  x.grupo ? (
                    <h3 className="janela-grupo" key={'grupo:' + x.grupo}>
                      {x.grupo}
                    </h3>
                  ) : x.campo ? (
                    <div className="mb-3 d-grid gap-2" key={x.k}>
                      {x.campo(v, set)}
                    </div>
                  ) : x.c ? (
                    <div className="mb-3" key={x.k}>
                      <div className="form-label" id={idTitulo + x.k}>
                        {rotuloDoCampo(x.l, x.opt)}
                      </div>
                      <Multi
                        rotuloId={idTitulo + x.k}
                        opts={typeof x.c === 'function' ? x.c(v) : x.c}
                        value={v[x.k] || []}
                        onChange={z => set(x.k, z)}
                      />
                      {x.h && <small className="d-block mt-1">{x.h}</small>}
                    </div>
                  ) : x.t === 'file' ? (
                    // Fora de <label>: a zona tem o próprio botão e a área de soltar. O formulário guarda os arquivos.
                    <div className="mb-3 position-relative" key={x.k}>
                      <div className="form-label">{rotuloDoCampo(x.l, x.opt)}</div>
                      {!x.opt && (
                        // A zona não tem input visível com `required`; este carrega a validação do navegador.
                        <input
                          className="visually-hidden"
                          tabIndex={-1}
                          aria-hidden="true"
                          value={v[x.k]?.length ? 'ok' : ''}
                          // Sem readOnly: campo só leitura fica fora da validação do navegador.
                          onChange={() => {}}
                          ref={el => el?.setCustomValidity(v[x.k]?.length ? '' : 'Escolha pelo menos um arquivo.')}
                        />
                      )}
                      <ZonaEnvio
                        aoEscolher={z => set(x.k, z)}
                        multiple={Boolean(x.multiple)}
                        accept={x.accept}
                        rotulo={x.multiple ? 'Escolher arquivos' : 'Escolher arquivo'}
                        dica={x.h}
                      />
                      {!!v[x.k]?.length && <small className="d-block mt-1">Escolhidos: {v[x.k].map(f => f.name).join(', ')}</small>}
                    </div>
                  ) : (
                    <label className="form-label w-100 mb-3" key={x.k}>
                      {rotuloDoCampo(x.l, x.opt)}
                      {campo(x)}
                      {x.h && <small className="d-block mt-1">{x.h}</small>}
                    </label>
                  ),
                )}
            </div>
            <div className="janela-rodape">
              <button type="button" className="btn btn-g" onClick={fecharComAviso}>
                Cancelar
              </button>
              <button className="btn btn-primary" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
