import { useCallback } from 'react'
import useImprimirAoMontar from './imprimir'
import { textoAssinatura, textoAtividades, textoCertificado } from '../lib/certificado'

/**
 * PDF do certificado assinado (sessão 36) pela impressão do navegador, A4 paisagem: logo, texto, atividades, as
 * duas assinaturas eletrônicas (presidente e professor orientador) e o rodapé de validação com QR, endereço,
 * código e hash. `qr` é o SVG pronto (gerado por `svgDoQr` antes de montar, para a impressão já sair com ele).
 */
export default function CertificadoImpressao({ dados, qr, endereco, aoFechar }) {
  const fechar = useCallback(() => aoFechar?.(), [aoFechar])
  const raiz = useImprimirAoMontar(fechar)
  const atividades = textoAtividades(dados)
  const { presidente, orientador } = dados.assinaturas
  return (
    <div className="impressao-raiz imp-cert" aria-hidden="true" ref={raiz}>
      {/* Página sem nome enquanto o certificado existe: o Safari antes do 18.2 ignora o `page: certificado` do CSS. */}
      <style>{'@page { size: A4 landscape; margin: 14mm 18mm }'}</style>
      <header className="imp-topo">
        <img src={import.meta.env.BASE_URL + 'assets/logo-cor.webp'} width={150} height={30} alt="Konvex Jr" />
        <span className="imp-selo">{dados.classe ? `Projeto ${dados.classe}` : 'Projeto'}</span>
      </header>
      <main className="cert-corpo">
        <h1>Certificado</h1>
        <p className="cert-texto">{textoCertificado(dados)}</p>
        {atividades && <p className="cert-atividades">{atividades}</p>}
      </main>
      <div className="cert-assinaturas">
        <div>
          <span className="cert-linha" />
          <b>{presidente.nome}</b>
          <small>Presidente</small>
          <small className="cert-eletronica">{textoAssinatura(presidente)}</small>
        </div>
        <div>
          <span className="cert-linha" />
          <b>{orientador.nome}</b>
          <small>Professor orientador</small>
          <small className="cert-eletronica">{textoAssinatura(orientador)}</small>
        </div>
      </div>
      <footer className="cert-validacao">
        {/* SVG gerado pelo qrcode-generator a partir do nosso endereço: nada vindo de fora. */}
        <span className="cert-qr" dangerouslySetInnerHTML={{ __html: qr }} />
        <span>
          Confira este certificado em <b>{endereco}</b> (código <b>{dados.validacao}</b>).
          <br />
          Assinaturas eletrônicas registradas no sistema interno da Konvex Jr.
          <br />
          <span className="cert-hash">SHA-256 {dados.hash}</span>
        </span>
      </footer>
    </div>
  )
}
