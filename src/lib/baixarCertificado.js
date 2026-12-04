import { certificados } from '../services/certificados.js'
import { enderecoValidacao } from './certificado.js'
import { svgDoQr } from './qr.js'

/** Busca o certificado assinado e monta o QR de validação; devolve o que o `CertificadoImpressao` precisa. */
export async function prepararCertificado(codigo) {
  const dados = await certificados.obter(codigo)
  const endereco = enderecoValidacao(location.origin + import.meta.env.BASE_URL, dados.validacao)
  return { dados, endereco, qr: await svgDoQr(endereco) }
}
