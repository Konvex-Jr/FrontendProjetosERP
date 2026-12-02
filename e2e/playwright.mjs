/**
 * Playwright dos e2e. Ele não é dependência do projeto: fica numa pasta à parte, achada por `NODE_PATH`
 * (`NODE_PATH=<pasta>/node_modules node e2e/<script>.mjs`) ou na instalação global do npm.
 * O `import 'playwright'` direto não serve: módulos ES ignoram o `NODE_PATH`; o `require` respeita.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'

function carregarPlaywright() {
  const require = createRequire(import.meta.url)
  try {
    return require('playwright')
  } catch {
    const global = execSync('npm root -g').toString().trim()
    return require(`${global}/playwright`)
  }
}

export const { chromium } = carregarPlaywright()
