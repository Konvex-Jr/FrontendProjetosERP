/** QR em SVG (sessão 36). O gerador só é baixado quando alguém imprime um certificado. */
export async function svgDoQr(texto) {
  const { default: qrcode } = await import('qrcode-generator')
  const q = qrcode(0, 'M')
  q.addData(texto)
  q.make()
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
}
