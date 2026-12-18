import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import autoprefixer from 'autoprefixer'

// Mesmos navegadores do build oficial do Bootstrap 5.3 (.browserslistrc do repositório dele), para o CSS compilado
// aqui sair com os mesmos prefixos (-webkit-user-select, -webkit-appearance...) do bootstrap.min.css que usávamos.
const prefixosDoBootstrap = autoprefixer({
  overrideBrowserslist: [
    '>= 0.5%',
    'last 2 major versions',
    'not dead',
    'Chrome >= 60',
    'Firefox >= 60',
    'Firefox ESR',
    'iOS >= 12',
    'Safari >= 12',
    'not Explorer <= 11',
    'not kaios <= 2.5',
  ],
})

// Só o src/styles/bootstrap.scss passa pelo autoprefixer; o nosso CSS fica como está escrito.
const soNoBootstrap = {
  postcssPlugin: 'prefixos-so-no-bootstrap',
  prepare(result) {
    const arquivo = result.root.source?.input.file || ''
    return arquivo.includes('styles/bootstrap.scss') ? prefixosDoBootstrap.prepare(result) : {}
  },
}

export default defineConfig({
  plugins: [react()],
  base: './',
  css: {
    postcss: { plugins: [soNoBootstrap] },
    // O Bootstrap 5.3 ainda usa @import e funções globais do Sass; os avisos são dele, não nossos.
    preprocessorOptions: {
      scss: {
        quietDeps: true,
        silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
      },
    },
  },
})
