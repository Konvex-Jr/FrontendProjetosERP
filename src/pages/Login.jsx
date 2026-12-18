import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { destinoAposEntrar, pedidoAntesDoLogin } from '../lib/rotas'
import { useApp } from '../context/AppContext'
import CascaConta from '../components/CascaConta'

/**
 * Tela de login (fora do Layout). `entrar` do contexto chama a API, guarda a sessão e mostra o erro;
 * quem já está logado vai direto ao Dashboard.
 */
export default function Login() {
  const { me, entrar, loading, saiuDe } = useApp()
  const { state } = useLocation()
  // Endereço pedido antes do login (link do e-mail); a tela de onde se clicou em Sair não conta.
  const de = pedidoAntesDoLogin(state?.de, saiuDe)
  const [em, setEm] = useState(''),
    [sn, setSn] = useState(''),
    [manter, setManter] = useState(false),
    [verSenha, setVerSenha] = useState(false),
    [erro, setErro] = useState('')
  if (me) return <Navigate to={destinoAposEntrar(de)} replace />

  const send = async event => {
    event.preventDefault()
    setErro('')
    try {
      await entrar(em, sn, manter, de, { semAlerta: true })
    } catch (error) {
      // Erro junto do campo de senha, sem janela por cima (B2). Senha errada = 401; o resto diz o que houve.
      setErro(error?.status === 401 ? 'E-mail ou senha incorretos.' : error?.message || 'Não foi possível entrar.')
    }
  }

  return (
    <CascaConta>
      <form onSubmit={send}>
        <div>
          <h2>Entrar</h2>
        </div>
        <label>
          E-mail
          <input
            className="form-control"
            type="email"
            required
            autoComplete="username"
            value={em}
            aria-describedby={erro ? 'login-erro' : undefined}
            onChange={event => {
              setEm(event.target.value)
              setErro('')
            }}
            placeholder="nome@konvexjr.com.br"
          />
        </label>
        <label>
          Senha
          <span className="campo-senha">
            <input
              className="form-control"
              type={verSenha ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={sn}
              aria-invalid={erro ? true : undefined}
              aria-describedby={erro ? 'login-erro' : undefined}
              onChange={event => {
                setSn(event.target.value)
                setErro('')
              }}
            />
            <button
              type="button"
              className="campo-senha-ver"
              aria-label={verSenha ? 'Esconder a senha' : 'Mostrar a senha'}
              aria-pressed={verSenha}
              onClick={() => setVerSenha(v => !v)}
            >
              {verSenha ? 'Esconder' : 'Mostrar'}
            </button>
          </span>
        </label>
        {/* Fora do <label>: senão o erro entraria no nome do campo. */}
        {erro && (
          <span className="campo-erro" id="login-erro" role="alert">
            {erro}
          </span>
        )}
        <div className="lgv-opcoes">
          <label className="lgv-manter">
            <input type="checkbox" checked={manter} onChange={event => setManter(event.target.checked)} />
            Manter conectado
          </label>
          <Link className="link-texto" to="/esqueci-senha">
            Esqueci a senha
          </Link>
        </div>
        <button className="btn btn-dk w-100" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
        <span className="lgv-foot">Problemas para entrar? Fale com a Inovação.</span>
      </form>
    </CascaConta>
  )
}
