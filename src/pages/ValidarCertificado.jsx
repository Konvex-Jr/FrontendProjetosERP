import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import CascaConta from '../components/CascaConta'
import { textoAssinatura, textoCertificado } from '../lib/certificado'
import { certificados } from '../services/certificados'

/**
 * Validação pública de um certificado (/validar/:codigo ou /validar, sem login, sessão 36): mostra os dados
 * guardados no sistema, as duas assinaturas eletrônicas e o hash. Sem código, pede o código.
 */
export default function ValidarCertificado() {
  const { codigo } = useParams()
  const navigate = useNavigate()
  const [resultado, setResultado] = useState(null)
  const [digitado, setDigitado] = useState('')

  useEffect(() => {
    if (!codigo) return undefined
    let ativo = true
    certificados
      .validar(codigo)
      .then(d => ativo && setResultado({ codigo, dados: d }))
      .catch(error => ativo && setResultado({ codigo, erro: error.status === 404 ? 'Certificado não encontrado.' : error.message }))
    return () => {
      ativo = false
    }
  }, [codigo])

  const conferir = event => {
    event.preventDefault()
    const texto = digitado.trim().toUpperCase()
    if (texto) navigate(`/validar/${encodeURIComponent(texto)}`)
  }

  // Resposta guardada com o código: ao trocar de código, a anterior não aparece no lugar da nova.
  const atual = resultado?.codigo === codigo ? resultado : null
  const d = atual?.dados

  return (
    <CascaConta titulo="Certificados da Konvex Jr" texto="Confira se um certificado foi emitido e assinado pela Konvex Jr.">
      {!codigo || atual?.erro ? (
        <form onSubmit={conferir}>
          <div>
            <h2>Validar certificado</h2>
            {atual?.erro ? (
              <small role="alert">
                {atual.erro} Confira o código {codigo} impresso no rodapé do certificado.
              </small>
            ) : (
              <small>Digite o código impresso no rodapé do certificado.</small>
            )}
          </div>
          <label>
            Código
            <input
              className="form-control"
              value={digitado}
              onChange={e => setDigitado(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              maxLength={20}
              autoCapitalize="characters"
              required
            />
          </label>
          <button type="submit" className="btn btn-dk w-100">
            Conferir
          </button>
        </form>
      ) : !d ? (
        <div className="lgv-form">
          <small>Conferindo…</small>
        </div>
      ) : (
        <div className="lgv-form">
          <div>
            <span className="badge rounded-pill ok">Certificado válido</span>
            <h2 className="mt-2">{d.pessoa}</h2>
            <small>Código {d.validacao}</small>
          </div>
          <p className="mb-0">{textoCertificado(d)}</p>
          <small>
            <b className="d-block">Presidente</b>
            {textoAssinatura(d.assinaturas.presidente)}
          </small>
          <small>
            <b className="d-block">Professor orientador</b>
            {textoAssinatura(d.assinaturas.orientador)}
          </small>
          <small className="cert-hash-tela">SHA-256 {d.hash}</small>
        </div>
      )}
    </CascaConta>
  )
}
