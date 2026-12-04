import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import { longa } from '../lib/cronogramaImpressao'
import { hojeEmSaoPaulo } from '../lib/cronograma'
import { textoHoras, textoSemHoras } from '../lib/certificado'
import { certificados } from '../services/certificados'
import Esqueleto from './Esqueleto'
import Ic from './Icon'
import CertificadoImpressao from './CertificadoImpressao'

/**
 * Cartão "Certificados" do Meu perfil (sessão 36): projetos concluídos de que a pessoa participou, cada um com o
 * botão PDF. A lista e o PDF são sempre da pessoa conectada (chave e resposta guardadas com `me`); o Perfil
 * monta o cartão com `key={me}`, então a troca de conta recomeça o estado.
 */
export default function CartaoCertificados() {
  const { me } = useApp()
  const { dados, carregando } = useCarregar(() => certificados.listar(), [me], { chave: `certificados:${me}` })
  const [gerando, setGerando] = useState(null)
  const [pdf, setPdf] = useState(null)
  const pessoa = useRef(me)
  useEffect(() => {
    pessoa.current = me
  }, [me])

  const gerar = async codigo => {
    const quem = me
    setGerando(codigo)
    try {
      const d = await certificados.obter(codigo)
      if (pessoa.current === quem) setPdf({ ...d, me: quem })
    } catch (error) {
      if (pessoa.current === quem) alerts.error('Não foi possível gerar o certificado', error.message)
    } finally {
      if (pessoa.current === quem) setGerando(null)
    }
  }

  return (
    <div className="card card-body h-100">
      <h2>Certificados</h2>
      {!dados ? (
        carregando ? (
          <Esqueleto />
        ) : (
          <small>Não foi possível carregar os certificados.</small>
        )
      ) : dados.length === 0 ? (
        <small>Os certificados aparecem aqui quando um projeto de que você participou é concluído.</small>
      ) : (
        dados.map(c => (
          <div className="ag" key={c.codigoProjeto}>
            <div>
              <b>{c.projeto}</b>
              <small>
                {longa(c.inicio)} a {longa(c.fim)}, {textoHoras(c.horas)}
              </small>
              {c.tarefasSemHoras > 0 && <small className="certificado-aviso">{textoSemHoras(c.tarefasSemHoras)}</small>}
            </div>
            <button
              className="btn btn-g btn-sm"
              onClick={() => gerar(c.codigoProjeto)}
              disabled={gerando !== null}
              aria-label={`Gerar o certificado do projeto ${c.projeto} em PDF`}
            >
              <Ic k="download" />
              {gerando === c.codigoProjeto ? 'Gerando...' : 'PDF'}
            </button>
          </div>
        ))
      )}
      {pdf &&
        pdf.me === me &&
        createPortal(<CertificadoImpressao dados={pdf} hoje={hojeEmSaoPaulo()} aoFechar={() => setPdf(null)} />, document.body)}
    </div>
  )
}
