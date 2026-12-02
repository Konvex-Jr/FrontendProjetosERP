import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import { estadoDoCartao, textoDoRetorno } from '../lib/google'
import { google } from '../services/google'
import LogoMarca from './LogosMarcas'

/**
 * Cartão "Google Agenda" do Meu perfil (34b). Só aparece se o servidor tem o recurso ligado.
 * Volta do Google: `#/perfil?google=<motivo>` vira um aviso e a URL é limpa.
 */
export default function CartaoGoogle() {
  const { me } = useApp()
  const { search } = useLocation()
  const navigate = useNavigate()
  const { dados, recarregar } = useCarregar(() => google.situacao(), [me], { chave: `google:situacao:${me}` })
  const [ocupado, setOcupado] = useState(false)
  // Troca de conta com chamada em voo: a resposta da pessoa anterior não vale para a nova.
  const pessoa = useRef(me)
  useEffect(() => {
    pessoa.current = me
  }, [me])

  useEffect(() => {
    const motivo = new URLSearchParams(search).get('google')
    if (motivo === null) return
    const r = textoDoRetorno(motivo)
    if (r?.tipo === 'sucesso') alerts.toastSuccess(r.texto)
    else if (r?.tipo === 'aviso') alerts.toastWarning(r.texto)
    else if (r) alerts.error('Google Agenda', r.texto)
    if (r) recarregar().catch(() => {})
    navigate('/perfil', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const estado = estadoDoCartao(dados)
  if (estado === 'oculto') return null

  const conectar = async () => {
    const quem = me
    setOcupado(true)
    try {
      const { url } = await google.conectar()
      if (pessoa.current !== quem) return
      window.location.assign(url)
    } catch (error) {
      if (pessoa.current !== quem) return
      setOcupado(false)
      alerts.error('Não foi possível conectar', error.message)
    }
  }

  const desconectar = async () => {
    const quem = me
    if (
      !(await alerts.confirm({
        title: 'Desconectar o Google Agenda?',
        text: 'Os eventos já criados continuam no Google Agenda.',
        confirmText: 'Desconectar',
        danger: true,
      }))
    )
      return
    setOcupado(true)
    try {
      await google.desconectar()
      if (pessoa.current !== quem) return
      alerts.toastSuccess('Google Agenda desconectado')
      await recarregar()
    } catch (error) {
      if (pessoa.current === quem) alerts.error('Não foi possível desconectar', error.message)
    } finally {
      if (pessoa.current === quem) setOcupado(false)
    }
  }

  return (
    <div className="cartao-google mt-3">
      <LogoMarca tipo="google-agenda" />
      <div className="cartao-google-txt">
        <b>Google Agenda</b>
        {estado === 'conectado' && <small>{dados.email}</small>}
        {estado === 'desconectado' && <small>Veja seus compromissos do Google na Agenda do sistema.</small>}
        {estado === 'reconectar' && <small>A conexão expirou. Conecte de novo para continuar.</small>}
      </div>
      {estado === 'conectado' ? (
        <button className="btn btn-g btn-sm" onClick={desconectar} disabled={ocupado}>
          Desconectar
        </button>
      ) : (
        <button className="btn btn-primary btn-sm" onClick={conectar} disabled={ocupado}>
          {estado === 'reconectar' ? 'Conectar de novo' : 'Conectar'}
        </button>
      )}
    </div>
  )
}
