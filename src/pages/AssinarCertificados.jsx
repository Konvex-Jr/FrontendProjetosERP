import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import CascaConta from '../components/CascaConta'
import alerts from '../lib/alerts'
import { codigoAindaVale, codigoDigitado, textoAssinatura, textoHoras, textoQuantos } from '../lib/certificado'
import { longa } from '../lib/cronogramaImpressao'
import { certificados } from '../services/certificados'

const TITULO = 'Certificados da Konvex Jr'
const TEXTO = 'Assinatura eletrônica do professor orientador.'

/**
 * Página pública do professor orientador (/assinar/:token, sem login, sessão 36): confere os certificados que o
 * presidente já assinou, pede o código de 6 dígitos no e-mail e assina o lote todo.
 */
export default function AssinarCertificados() {
  const { token } = useParams()
  const [lote, setLote] = useState(null)
  const [erro, setErro] = useState('')
  const [enviadoPara, setEnviadoPara] = useState('')
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [assinado, setAssinado] = useState(null)

  useEffect(() => {
    let ativo = true
    certificados
      .verLink(token)
      .then(d => {
        if (!ativo) return
        setLote(d)
        // Recarregou com um código ainda valendo: volta direto ao campo do código.
        if (codigoAindaVale(d.codigoEnviadoEm)) setEnviadoPara(d.emailMascarado)
      })
      .catch(error => ativo && setErro(error.message))
    return () => {
      ativo = false
    }
  }, [token])

  const pedir = async () => {
    setOcupado(true)
    try {
      const r = await certificados.pedirCodigo(token)
      setEnviadoPara(r.enviadoPara)
      setCodigo('')
    } catch (error) {
      alerts.error('Não foi possível enviar o código', error.message)
    } finally {
      setOcupado(false)
    }
  }

  const assinar = async event => {
    event.preventDefault()
    if (codigo.length !== 6) return
    setOcupado(true)
    try {
      setAssinado(await certificados.assinarComoProfessor(token, codigo))
    } catch (error) {
      alerts.error('Não foi possível assinar', error.message)
    } finally {
      setOcupado(false)
    }
  }

  const casca = conteudo => (
    <CascaConta titulo={TITULO} texto={TEXTO}>
      <div className="lgv-form">{conteudo}</div>
    </CascaConta>
  )

  if (assinado)
    return casca(
      <div>
        <h2>Pronto, obrigado!</h2>
        <small role="status">
          {assinado.quantidade === 1 ? 'O certificado' : `Os ${assinado.quantidade} certificados`} do projeto {assinado.projeto}{' '}
          {assinado.quantidade === 1 ? 'foi assinado' : 'foram assinados'}. Cada pessoa recebe um aviso para baixar o seu. Pode fechar esta
          página.
        </small>
      </div>,
    )
  if (erro)
    return casca(
      <div>
        <h2>Link indisponível</h2>
        <small role="alert">{erro} Se precisar, peça um link novo à presidência da Konvex Jr.</small>
      </div>,
    )
  if (!lote) return casca(<small>Carregando…</small>)

  return casca(
    <>
      <div>
        <h2>Assinar certificados</h2>
        <small>
          Olá, {lote.orientador}. Estes são os certificados do projeto <b>{lote.projeto}</b>, já assinados pelo presidente.
        </small>
      </div>
      <small>{textoAssinatura(lote.presidente)}</small>
      <ul className="lista-cert">
        {lote.certificados.map(c => (
          <li key={`${c.pessoa}-${c.inicio}`}>
            <b>{c.pessoa}</b>
            <small>
              {longa(c.inicio)} a {longa(c.fim)}, {textoHoras(c.horas)}
            </small>
          </li>
        ))}
      </ul>
      {!enviadoPara ? (
        <>
          <small>Para assinar, enviamos um código de 6 dígitos para o seu e-mail.</small>
          <button type="button" className="btn btn-dk w-100" disabled={ocupado} onClick={pedir}>
            {ocupado ? 'Enviando…' : 'Receber código por e-mail'}
          </button>
        </>
      ) : (
        <form className="p-0 border-0 shadow-none bg-transparent" onSubmit={assinar}>
          <small role="status">Enviamos o código para {enviadoPara}. Ele vale por 10 minutos.</small>
          <label>
            Código
            <input
              className="form-control codigo-cert"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codigo}
              onChange={e => setCodigo(codigoDigitado(e.target.value))}
              placeholder="000000"
              required
            />
          </label>
          <button type="submit" className="btn btn-dk w-100" disabled={ocupado || codigo.length !== 6}>
            {ocupado ? 'Assinando…' : `Assinar ${textoQuantos(lote.certificados.length)}`}
          </button>
          <button type="button" className="btn btn-g w-100" disabled={ocupado} onClick={pedir}>
            Enviar outro código
          </button>
        </form>
      )}
      <small className="lgv-foot">
        Ao assinar, ficam registrados o seu nome, o e-mail, a data e o endereço de rede, como assinatura eletrônica.
      </small>
    </>,
  )
}
