// Aplica o tema guardado (ou o do sistema) antes da primeira pintura, para a tela não piscar.
// Fica em arquivo próprio, carregado sem `defer`: a política de conteúdo do site não aceita script em linha.
try {
  var t = localStorage.getItem('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  document.documentElement.dataset.theme = t
  document.documentElement.dataset.bsTheme = t
} catch (e) {
  /* sem localStorage: fica o tema claro */
}
