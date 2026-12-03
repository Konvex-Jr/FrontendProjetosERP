/** Links do perfil (LinkedIn, GitHub) como cartões com logo, sem tocar em tela. */

const MAX_TEXTO = 40
/** Link sem `https://`, sem `www.` e sem barra final, cortado em 40 caracteres com "…". */
const encurtar = url => {
  const texto = url
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
  return texto.length > MAX_TEXTO ? texto.slice(0, MAX_TEXTO - 1) + '…' : texto
}

const ROTULOS = { linkedin: 'LinkedIn', github: 'GitHub' }

/**
 * Cartões dos links preenchidos da pessoa `u`, na ordem LinkedIn, GitHub:
 * `{ tipo, rotulo, url, texto }`. `tipo` escolhe o logo (LogosMarcas.jsx).
 */
export function cartoesDeLinks(u) {
  const links = [
    ['linkedin', u?.linkedinUrl],
    ['github', u?.githubUrl],
  ]
  return (
    links
      // Só http(s): `javascript:` e afins nunca chegam ao href, mesmo se o backend deixar passar.
      .filter(([, url]) => typeof url === 'string' && /^https?:\/\/\S/i.test(url.trim()))
      .map(([tipo, url]) => {
        const limpo = url.trim()
        return { tipo, rotulo: ROTULOS[tipo], url: limpo, texto: encurtar(limpo) }
      })
  )
}
