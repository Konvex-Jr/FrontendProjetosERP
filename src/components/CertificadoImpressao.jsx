import { useCallback } from 'react'
import useImprimirAoMontar from './imprimir'
import { dataPorExtenso, textoAtividades, textoCertificado } from '../lib/certificado'

/**
 * PDF do certificado por projeto (sessão 36) pela impressão do navegador, A4 paisagem: logo, título, texto
 * corrido, atividades e as duas linhas de assinatura (presidente e professor orientador). A assinatura é feita
 * fora do sistema. `hoje` em AAAA-MM-DD.
 */
export default function CertificadoImpressao({ dados, hoje, aoFechar }) {
  const fechar = useCallback(() => aoFechar?.(), [aoFechar])
  const raiz = useImprimirAoMontar(fechar)
  const atividades = textoAtividades(dados)
  return (
    <div className="impressao-raiz imp-cert" aria-hidden="true" ref={raiz}>
      <header className="imp-topo">
        <img src={import.meta.env.BASE_URL + 'assets/logo-cor.webp'} width={150} height={30} alt="Konvex Jr" />
        <span className="imp-selo">{dados.classe ? `Projeto ${dados.classe}` : 'Projeto'}</span>
      </header>
      <main className="cert-corpo">
        <h1>Certificado</h1>
        <p className="cert-texto">{textoCertificado(dados)}</p>
        {atividades && <p className="cert-atividades">{atividades}</p>}
        <p className="cert-data">Gerado em {dataPorExtenso(hoje)}.</p>
      </main>
      <div className="cert-assinaturas">
        <div>
          <span className="cert-linha" />
          <b>{dados.presidenteNome}</b>
          <small>Presidente</small>
        </div>
        <div>
          <span className="cert-linha" />
          <b>{dados.orientadorNome}</b>
          <small>Professor orientador</small>
        </div>
      </div>
      <footer className="imp-rodape">Documento gerado no sistema interno da Konvex Jr.</footer>
    </div>
  )
}
