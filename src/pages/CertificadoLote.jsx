import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Esqueleto from '../components/Esqueleto'
import Ic from '../components/Icon'
import Table from '../components/Table'
import { PageBar } from '../components/Ui'
import CertificadoImpressao from '../components/CertificadoImpressao'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import { longa } from '../lib/cronogramaImpressao'
import { rotuloSituacao, textoAssinatura, textoHoras, textoQuantos, textoSemHoras } from '../lib/certificado'
import { prepararCertificado } from '../lib/baixarCertificado'
import { chip } from '../lib/utils'
import { certificados } from '../services/certificados'

const diaSP = em => new Date(em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

const TOM = { aguardando_presidente: 'wa', aguardando_orientador: 'wa', assinado: 'ok', cancelado: 'er' }

/**
 * Lote de certificados de um projeto concluído (sessão 36), só para o presidente: confere a lista, assina todos
 * com a senha, reenvia o link ao professor, descarta o lote e baixa o PDF de cada um (inclusive de quem já saiu).
 */
export default function CertificadoLote() {
  const { lote: codigo } = useParams()
  const navigate = useNavigate()
  const { me, form } = useApp()
  const { dados, carregando, recarregar } = useCarregar(() => certificados.lote(codigo), [codigo, me], {
    chave: `certificados:lote:${me}:${codigo}`,
  })
  const [ocupado, setOcupado] = useState(false)
  const [pdf, setPdf] = useState(null)
  const pessoa = useRef(me)
  useEffect(() => {
    pessoa.current = me
  }, [me])

  const voltar = (
    <button className="btn btn-g" onClick={() => navigate('/perfil')}>
      <Ic k="back" />
      Voltar
    </button>
  )
  if (!dados)
    return (
      <>
        <PageBar title="Certificados" sub={carregando ? '' : 'Lote não encontrado ou só o presidente abre esta tela.'}>
          {voltar}
        </PageBar>
        {carregando && <Esqueleto />}
      </>
    )

  const agir = async (acao, sucesso) => {
    const quem = me
    setOcupado(true)
    try {
      await acao()
      if (pessoa.current !== quem) return
      alerts.toastSuccess(sucesso)
      await recarregar()
    } catch (error) {
      if (pessoa.current === quem) alerts.error('Não deu certo', error.message)
      throw error
    } finally {
      if (pessoa.current === quem) setOcupado(false)
    }
  }

  const assinar = () =>
    form(
      'Assinar os certificados',
      [
        {
          k: 'senha',
          l: 'Sua senha',
          t: 'password',
          h: `Você assina eletronicamente ${textoQuantos(dados.itens.length)}. Depois, o professor recebe o link por e-mail.`,
        },
      ],
      { senha: '' },
      v => agir(() => certificados.assinar(codigo, v.senha), 'Certificados assinados'),
    )

  const reenviar = async () => {
    const ok = await alerts.confirm({
      title: 'Reenviar ao professor?',
      text: 'Um link novo vai para o professor configurado em Configurações, aba Certificado. O link anterior deixa de valer.',
      confirmText: 'Reenviar',
    })
    if (ok) agir(() => certificados.reenviar(codigo), 'Link reenviado').catch(() => {})
  }

  const descartar = async () => {
    const ok = await alerts.confirm({
      title: 'Descartar estes certificados?',
      text: 'Ninguém da equipe recebe certificado deste projeto. Para gerar de novo, reabra e conclua o projeto.',
      confirmText: 'Descartar',
      danger: true,
    })
    if (ok) agir(() => certificados.cancelar(codigo), 'Lote descartado').catch(() => {})
  }

  const baixar = async c => {
    const quem = me
    setOcupado(true)
    try {
      const pronto = await prepararCertificado(c)
      if (pessoa.current === quem) setPdf({ ...pronto, me: quem })
    } catch (error) {
      if (pessoa.current === quem) alerts.error('Não foi possível gerar o certificado', error.message)
    } finally {
      if (pessoa.current === quem) setOcupado(false)
    }
  }

  const { situacao, assinaturas, orientador } = dados
  const cols = [
    { k: 'pessoa', l: 'Pessoa' },
    { k: 'inicio', l: 'Período', render: i => `${longa(i.inicio)} a ${longa(i.fim)}` },
    {
      k: 'horas',
      l: 'Horas',
      render: i => (
        <>
          {textoHoras(i.horas)}
          {i.tarefasSemHoras > 0 && <small className="certificado-aviso">{textoSemHoras(i.tarefasSemHoras)}</small>}
        </>
      ),
    },
    { k: 'tarefasConcluidas', l: 'Tarefas concluídas' },
    ...(situacao === 'assinado'
      ? [
          {
            l: 'Ações',
            render: i => (
              <button
                className="btn btn-g btn-sm"
                disabled={ocupado}
                onClick={() => baixar(i.codigoCertificado)}
                aria-label={`Baixar o certificado de ${i.pessoa} em PDF`}
              >
                <Ic k="download" />
                PDF
              </button>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="cab d-flex align-items-center gap-2">
          {voltar}
          <h1>{dados.projeto}</h1>
          <span className={chip(TOM[situacao])}>{situacao === 'cancelado' ? 'Descartado' : rotuloSituacao(situacao)}</span>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {situacao === 'aguardando_presidente' && (
            <>
              <button className="btn btn-g" disabled={ocupado} onClick={descartar}>
                Descartar
              </button>
              <button className="btn btn-primary" disabled={ocupado || !orientador || !dados.itens.length} onClick={assinar}>
                <Ic k="check" />
                Assinar todos
              </button>
            </>
          )}
          {situacao === 'aguardando_orientador' && (
            <button className="btn btn-g" disabled={ocupado} onClick={reenviar}>
              Reenviar ao professor
            </button>
          )}
        </div>
      </div>

      <div className="card card-body mb-3 lote-cert">
        {situacao === 'aguardando_presidente' &&
          (orientador ? (
            <p className="mb-0">
              Confira os períodos e as horas: depois da sua assinatura o certificado fica fixo. Em seguida, o professor{' '}
              <b>{orientador.nome}</b> ({orientador.email}) recebe o link para assinar.
            </p>
          ) : (
            <p className="mb-0 certificado-aviso">
              Falta o professor orientador. Preencha o nome e o e-mail em Configurações, aba Certificado, antes de assinar.
            </p>
          ))}
        {assinaturas.presidente && <p className="mb-1">{textoAssinatura(assinaturas.presidente)}</p>}
        {situacao === 'aguardando_orientador' && (
          <p className="mb-0">
            Aguardando o professor <b>{orientador?.nome}</b> ({orientador?.email}). O link vale até {diaSP(dados.linkVenceEm)}.
          </p>
        )}
        {assinaturas.orientador && <p className="mb-0">{textoAssinatura(assinaturas.orientador)}</p>}
      </div>

      <Table
        cols={cols}
        rows={dados.itens.map(i => ({ ...i, id: i.codigoUsuario || i.codigoCertificado || i.pessoa }))}
        busca={dados.itens.length > 8}
        itens={['certificado', 'certificados']}
        vazio="Ninguém da equipe tem certificado neste projeto."
      />
      {pdf && pdf.me === me && createPortal(<CertificadoImpressao {...pdf} aoFechar={() => setPdf(null)} />, document.body)}
    </>
  )
}
