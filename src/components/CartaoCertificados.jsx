import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import alerts from '../lib/alerts'
import { chip } from '../lib/utils'
import useCarregar from '../lib/useCarregar'
import { longa } from '../lib/cronogramaImpressao'
import { avisoDoCertificado, rotuloSituacao, textoHoras } from '../lib/certificado'
import { prepararCertificado } from '../lib/baixarCertificado'
import { certificados } from '../services/certificados'
import Esqueleto from './Esqueleto'
import Ic from './Icon'
import CertificadoImpressao from './CertificadoImpressao'

/**
 * Cartão "Certificados" do Meu perfil (sessão 36): os certificados da pessoa com a situação (aguardando o
 * presidente, o professor ou disponível, com PDF). Para o presidente, também os lotes (aguardando e assinados). A lista e o PDF são
 * sempre da pessoa conectada (chave e resposta guardadas com `me`); o Perfil monta o cartão com `key={me}`.
 */
export default function CartaoCertificados() {
  const { me, cargo } = useApp()
  const presidente = cargo?.posicao === 1
  const { dados, carregando } = useCarregar(
    async () => ({
      meus: await certificados.listar(),
      // Quem deixou de ser presidente recebe 403 aqui: os próprios certificados continuam aparecendo.
      lotes: presidente ? await certificados.lotes().catch(() => []) : [],
    }),
    [me, presidente],
    { chave: `certificados:${me}:${presidente}` },
  )
  const [gerando, setGerando] = useState(null)
  const [pdf, setPdf] = useState(null)
  const pessoa = useRef(me)
  useEffect(() => {
    pessoa.current = me
  }, [me])

  const baixar = async codigo => {
    const quem = me
    setGerando(codigo)
    try {
      const pronto = await prepararCertificado(codigo)
      if (pessoa.current === quem) setPdf({ ...pronto, me: quem })
    } catch (error) {
      if (pessoa.current === quem) alerts.error('Não foi possível gerar o certificado', error.message)
    } finally {
      if (pessoa.current === quem) setGerando(null)
    }
  }

  const meus = dados?.meus || []
  const lotes = dados?.lotes || []
  return (
    <div className="card card-body h-100">
      <h2>Certificados</h2>
      {!dados ? (
        carregando ? (
          <Esqueleto />
        ) : (
          <small>Não foi possível carregar os certificados.</small>
        )
      ) : (
        <>
          {presidente && lotes.length > 0 && (
            <>
              <h3 className="h6 mt-1">Lotes de certificados</h3>
              {lotes.map(l => (
                <div className="ag" key={l.codigo}>
                  <div>
                    <b>{l.projeto}</b>
                    <small>{rotuloSituacao(l.situacao)}</small>
                  </div>
                  <Link
                    className="btn btn-g btn-sm"
                    to={`/certificados/${l.codigo}`}
                    aria-label={`Abrir os certificados do projeto ${l.projeto}`}
                  >
                    Abrir
                  </Link>
                </div>
              ))}
              <h3 className="h6 mt-3">Meus certificados</h3>
            </>
          )}
          {meus.length === 0 ? (
            <small>Os certificados aparecem aqui quando um projeto de que você participou é concluído.</small>
          ) : (
            meus.map(c => (
              <div className="ag" key={c.codigoProjeto}>
                <div>
                  <b>{c.projeto}</b>
                  <small>
                    {longa(c.inicio)} a {longa(c.fim)}, {textoHoras(c.horas)}
                  </small>
                  {c.situacao === 'aguardando_presidente' && avisoDoCertificado(c) && (
                    <small className="certificado-aviso">{avisoDoCertificado(c)}</small>
                  )}
                </div>
                {c.situacao === 'disponivel' ? (
                  <button
                    className="btn btn-g btn-sm"
                    onClick={() => baixar(c.codigoCertificado)}
                    disabled={gerando !== null}
                    aria-label={`Baixar o certificado do projeto ${c.projeto} em PDF`}
                  >
                    <Ic k="download" />
                    {gerando === c.codigoCertificado ? 'Gerando...' : 'PDF'}
                  </button>
                ) : (
                  <span className={chip()}>{rotuloSituacao(c.situacao)}</span>
                )}
              </div>
            ))
          )}
        </>
      )}
      {pdf && pdf.me === me && createPortal(<CertificadoImpressao {...pdf} aoFechar={() => setPdf(null)} />, document.body)}
    </div>
  )
}
