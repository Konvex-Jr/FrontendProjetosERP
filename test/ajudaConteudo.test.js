import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PASSEIOS, TUTORIAIS } from '../src/ajuda/conteudo.js'
import { telaDaRota, tutoriaisDaPessoa } from '../src/lib/ajuda.js'

const TELAS = ['dashboard', 'tarefas', 'projetos', 'projeto', 'capacitacoes', 'biblioteca', 'perfil']
const ROTAS = {
  dashboard: '/',
  tarefas: '/tarefas',
  projetos: '/projetos',
  projeto: '/projetos/x',
  capacitacoes: '/capacitacoes',
  biblioteca: '/biblioteca',
  perfil: '/perfil',
}

/** Todos os `data-ajuda="..."` escritos nas telas. */
function alvosNoCodigo() {
  const achados = new Set()
  const varrer = pasta => {
    for (const e of readdirSync(pasta, { withFileTypes: true })) {
      const caminho = join(pasta, e.name)
      if (e.isDirectory()) varrer(caminho)
      else if (e.name.endsWith('.jsx'))
        for (const m of readFileSync(caminho, 'utf8').matchAll(/data-ajuda="([a-z0-9-]+)"/g)) achados.add(m[1])
    }
  }
  varrer('src')
  return achados
}

const textos = () => [
  ...Object.values(PASSEIOS).flatMap(ps => ps.flatMap(p => [p.titulo, p.texto])),
  ...TUTORIAIS.flatMap(t => [t.titulo, ...t.passos.map(p => p.texto)]),
]

test('cada tela de quem chega tem um passeio de 3 a 5 passos', () => {
  assert.deepEqual(Object.keys(PASSEIOS).sort(), [...TELAS].sort())
  for (const [tela, passos] of Object.entries(PASSEIOS)) {
    assert.ok(passos.length >= 3 && passos.length <= 5, `${tela}: ${passos.length} passos`)
    assert.equal(telaDaRota(ROTAS[tela]), tela)
  }
})

test('todo alvo do passeio existe como data-ajuda numa tela (menos o botão do Dash, da F3)', () => {
  const noCodigo = alvosNoCodigo()
  noCodigo.add('dash')
  for (const passos of Object.values(PASSEIOS)) for (const p of passos) assert.ok(noCodigo.has(p.alvo), `alvo sem data-ajuda: ${p.alvo}`)
})

test('textos sem ponto médio e sem emoji', () => {
  for (const t of textos()) {
    assert.ok(!t.includes('·'), t)
    assert.ok(!/\p{Extended_Pictographic}/u.test(t), t)
    assert.ok(t.trim().length > 0)
  }
})

test('tutoriais: ids únicos, tela conhecida, duração e imagem em WebP', () => {
  const ids = TUTORIAIS.map(t => t.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const t of TUTORIAIS) {
    assert.ok(TELAS.includes(t.tela), t.id)
    assert.match(t.duracao, /^(30 s|1 min|2 min)$/)
    for (const p of t.passos) if (p.imagem) assert.match(p.imagem, /^[a-z0-9-]+\.webp$/)
  }
})

test('membro comum não vê aprovar nem colunas; líder vê', () => {
  const pode = () => false
  const membro = tutoriaisDaPessoa(TUTORIAIS, { pode, lideraAlgum: false, projeto: null }).map(t => t.id)
  assert.ok(!membro.includes('aprovar'))
  assert.ok(!membro.includes('colunas'))
  assert.ok(membro.includes('pedir-aprovacao'))
  const lider = tutoriaisDaPessoa(TUTORIAIS, { pode, lideraAlgum: true, projeto: null }).map(t => t.id)
  assert.ok(lider.includes('aprovar') && lider.includes('colunas'))
  // Na página de um projeto que a pessoa não organiza, vale o projeto, não a liderança em outro.
  const noProjeto = tutoriaisDaPessoa(TUTORIAIS, { pode, lideraAlgum: true, projeto: { organiza: false } }).map(t => t.id)
  assert.ok(!noProjeto.includes('colunas'))
})
