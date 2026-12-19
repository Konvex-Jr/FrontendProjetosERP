import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  corpoCompletarPerfil,
  corpoEdicaoPerfil,
  corpoNovaPessoa,
  erroApagarObrigatorio,
  erroCompletarPerfil,
  opcoesMudarStatus,
  podeRedefinirSenha,
} from '../src/lib/cadastroPessoa.js'

test('mudar status não oferece trainee, salvo para quem já é trainee', () => {
  assert.deepEqual(
    opcoesMudarStatus('ativo').map(([k]) => k),
    ['ativo', 'inativo'],
  )
  assert.deepEqual(
    opcoesMudarStatus('inativo').map(([k]) => k),
    ['ativo', 'inativo'],
  )
  assert.deepEqual(
    opcoesMudarStatus('trainee').map(([k]) => k),
    ['ativo', 'trainee', 'inativo'],
  )
})

test('a gestão manda link de senha a ativo e a trainee', () => {
  assert.equal(podeRedefinirSenha('ativo'), true)
  assert.equal(podeRedefinirSenha('trainee'), true)
  assert.equal(podeRedefinirSenha('inativo'), false)
})

test('nova pessoa: sem perfil (31a: vem do cargo) e ninguém leva senha (a pessoa cria pelo convite)', () => {
  assert.deepEqual(corpoNovaPessoa({ nome: 'Tê', status: 'trainee', perfil: 'gerente', senha: 'segredo123', dataEntrada: '' }), {
    nome: 'Tê',
    status: 'trainee',
  })
  assert.deepEqual(corpoNovaPessoa({ nome: 'Ana', status: 'ativo', senha: 'x', dataEntrada: '2026-11-01' }), {
    nome: 'Ana',
    status: 'ativo',
    dataEntrada: '2026-11-01',
  })
})

test('opcoesCurso: criação, sem curso, curso antigo e curso válido', async () => {
  const { opcoesCurso } = await import('../src/lib/cadastroPessoa.js')
  assert.equal(opcoesCurso(null)[0][0], '')
  assert.equal(opcoesCurso(null).length, 5)
  assert.equal(opcoesCurso({ curso: null })[0][1], 'Curso não informado')
  assert.equal(opcoesCurso({ curso: 'Direito' })[0][0], 'Direito')
  assert.equal(opcoesCurso({ curso: 'Direito' }).length, 5)
  assert.equal(opcoesCurso({ curso: 'Engenharia Mecânica' }).length, 4)
})

test('erroCadastro: curso obrigatório na criação; telefone só quando muda', async () => {
  const { erroCadastro } = await import('../src/lib/cadastroPessoa.js')
  assert.equal(erroCadastro({ curso: '', telefone: '' }, null).titulo, 'Curso obrigatório')
  assert.equal(erroCadastro({ curso: 'Engenharia Mecânica', telefone: '123' }, null).titulo, 'Telefone inválido')
  assert.equal(erroCadastro({ curso: 'Engenharia Mecânica', telefone: '(11) 98765-4321' }, null), null)
  // pessoa antiga com telefone fora da máscara, sem mexer nele
  assert.equal(erroCadastro({ curso: '', telefone: 'ramal 12' }, { curso: null, telefone: 'ramal 12' }), null)
  assert.equal(erroCadastro({ curso: '', telefone: 'ramal 1' }, { curso: null, telefone: 'ramal 12' }).titulo, 'Telefone inválido')
})

test('corpoEdicaoPessoa só manda o que mudou', async () => {
  const { corpoEdicaoPessoa } = await import('../src/lib/cadastroPessoa.js')
  const p = { curso: 'Direito', telefone: 'ramal 12', emailPessoal: null, fimTrainee: '2026-03-01T00:00:00.000Z' }
  const base = { nome: 'A', email: 'a@x', perfil: 'membro', codigoSenioridade: 1, dataEntrada: '' }
  assert.deepEqual(
    corpoEdicaoPessoa({ ...base, status: 'ativo', curso: 'Direito', telefone: 'ramal 12', emailPessoal: '', fimTrainee: '2026-03-01' }, p),
    {
      nome: 'A',
      email: 'a@x',
      codigoSenioridade: 1,
    },
  )
  assert.deepEqual(
    corpoEdicaoPessoa(
      {
        nome: 'A',
        email: 'a@x',
        perfil: 'membro',
        codigoSenioridade: 1,
        curso: 'Engenharia Elétrica',
        telefone: '(11) 3456-7890',
        emailPessoal: 'p@x.com',
        fimTrainee: '2026-04-01',
      },
      p,
    ),
    {
      nome: 'A',
      email: 'a@x',
      codigoSenioridade: 1,
      curso: 'Engenharia Elétrica',
      telefone: '(11) 3456-7890',
      emailPessoal: 'p@x.com',
      fimTrainee: '2026-04-01',
    },
  )
})

test('pedeMotivoSaida só ao mudar para inativo', async () => {
  const { pedeMotivoSaida } = await import('../src/lib/cadastroPessoa.js')
  assert.equal(pedeMotivoSaida('ativo', 'inativo'), true)
  assert.equal(pedeMotivoSaida('trainee', 'inativo'), true)
  assert.equal(pedeMotivoSaida('inativo', 'inativo'), false)
  assert.equal(pedeMotivoSaida('ativo', 'ativo'), false)
})

test('corpoEdicaoPerfil: curso, telefone e e-mail pessoal só vão se mudaram', () => {
  const u = { curso: 'Curso Antigo', telefone: '1199', emailPessoal: null }
  const v = { bio: 'oi', curso: 'Curso Antigo', telefone: '1199', emailPessoal: '' }
  assert.deepEqual(corpoEdicaoPerfil(v, u), { bio: 'oi' })
  assert.deepEqual(corpoEdicaoPerfil({ ...v, curso: 'Engenharia Elétrica', emailPessoal: 'a@b.co' }, u), {
    bio: 'oi',
    curso: 'Engenharia Elétrica',
    emailPessoal: 'a@b.co',
  })
})

test('corpoCompletarPerfil manda só o que mudou e erroCompletarPerfil cobra os obrigatórios', () => {
  const u = {
    curso: 'Engenharia Elétrica',
    telefone: '',
    emailPessoal: '',
    ingresso: null,
    linkedinUrl: 'https://l.com/a',
    githubUrl: '',
  }
  const v = {
    curso: 'Engenharia Elétrica',
    telefone: '(11) 98765-4321',
    emailPessoal: 'a@b.com',
    ingresso: '2025/1',
    linkedinUrl: 'https://l.com/a',
    githubUrl: '',
    nascimento: '2001-03-15',
  }
  assert.deepEqual(corpoCompletarPerfil(v, u), {
    telefone: '(11) 98765-4321',
    emailPessoal: 'a@b.com',
    ingresso: '2025/1',
    nascimento: '2001-03-15',
  })
  // Nascimento (34a): não vai de novo quando é o mesmo dia já gravado (a API devolve a data com ou sem horário).
  assert.equal('nascimento' in corpoCompletarPerfil(v, { ...u, nascimento: '2001-03-15T00:00:00.000Z' }), false)
  assert.equal(erroCompletarPerfil({ ...v, nascimento: '' }, new Date(2026, 10, 1)).titulo, 'Data de nascimento')
  assert.equal(erroCompletarPerfil({ ...v, nascimento: '2020-01-01' }, new Date(2026, 10, 1)).titulo, 'Data de nascimento')
  assert.equal(erroCompletarPerfil(v, new Date(2026, 10, 1)), null)
  assert.equal(erroCompletarPerfil({ ...v, curso: 'Eng. de Software' }, new Date(2026, 10, 1)).titulo, 'Curso obrigatório')
  assert.equal(erroCompletarPerfil({ ...v, curso: '' }, new Date(2026, 10, 1)).titulo, 'Curso obrigatório')
  assert.equal(erroCompletarPerfil({ ...v, telefone: '(11) 9' }, new Date(2026, 10, 1)).titulo, 'Telefone inválido')
  assert.equal(erroCompletarPerfil({ ...v, emailPessoal: '' }, new Date(2026, 10, 1)).titulo, 'E-mail pessoal obrigatório')
  assert.equal(erroCompletarPerfil({ ...v, ingresso: '2030/1' }, new Date(2026, 10, 1)).titulo, 'Ingresso inválido')
  assert.equal(erroCompletarPerfil({ ...v, calendarioUrl: '' }, new Date(2026, 10, 1)), null)
})

test('erroApagarObrigatorio barra apagar campo que a pessoa já tem', () => {
  const u = {
    curso: 'Engenharia Elétrica',
    telefone: '(11) 98765-4321',
    emailPessoal: 'a@b.com',
    ingresso: '2025/1',
  }
  assert.equal(erroApagarObrigatorio({ ...u }, u), null)
  assert.equal(erroApagarObrigatorio({ ...u, emailPessoal: '' }, u).titulo, 'E-mail pessoal obrigatório')
  assert.equal(erroApagarObrigatorio({ ...u, ingresso: ' ' }, u).titulo, 'Ingresso na faculdade obrigatório')
  assert.equal(erroApagarObrigatorio({ ...u, curso: '' }, { ...u, curso: null }), null)
})

test('corpoEdicaoPerfil: entrada na EJ só vai se mudou e não está vazia (25/11)', () => {
  const u = { dataEntrada: '2025-03-10T00:00:00.000Z' }
  assert.deepEqual(corpoEdicaoPerfil({ dataEntrada: '2025-03-10' }, u), {})
  assert.deepEqual(corpoEdicaoPerfil({ dataEntrada: '' }, u), {})
  assert.deepEqual(corpoEdicaoPerfil({ dataEntrada: '2024-08-01' }, u), { dataEntrada: '2024-08-01' })
  assert.deepEqual(corpoEdicaoPerfil({ dataEntrada: '2024-08-01' }, {}), { dataEntrada: '2024-08-01' })
})

test('nascimento só vai na edição quando mudou, e não pode ser apagado pela própria pessoa', async () => {
  const { corpoEdicaoPessoa } = await import('../src/lib/cadastroPessoa.js')
  const u = { nascimento: '2001-03-15' }
  assert.deepEqual(corpoEdicaoPerfil({ bio: 'oi', nascimento: '2001-03-15' }, u), { bio: 'oi' })
  assert.deepEqual(corpoEdicaoPerfil({ bio: 'oi', nascimento: '2001-03-16' }, u), { bio: 'oi', nascimento: '2001-03-16' })
  assert.deepEqual(corpoEdicaoPerfil({ bio: 'oi', nascimento: '' }, u), { bio: 'oi' })
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', nascimento: '2001-03-15' }, { nascimento: '2001-03-15T00:00:00.000Z' }), { nome: 'A' })
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', nascimento: '2001-04-01' }, { nascimento: null }), {
    nome: 'A',
    nascimento: '2001-04-01',
  })
  assert.equal(erroApagarObrigatorio({ nascimento: '' }, u).titulo, 'Data de nascimento obrigatório')
  assert.equal(erroApagarObrigatorio({ nascimento: '2001-03-15' }, u), null)
})

test('sessão 37: área e cargo só vão na edição quando mudaram', async () => {
  const { corpoEdicaoPessoa } = await import('../src/lib/cadastroPessoa.js')
  const p = { areaAtual: { codigo: 'a1', nome: 'Projetos' }, cargoAtual: { codigo: 'c4', nome: 'Assessor', posicao: 4 } }
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', codigoArea: 'a1', codigoCargo: 'c4' }, p), { nome: 'A' })
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', codigoArea: 'a2', codigoCargo: 'c4' }, p), { nome: 'A', codigoArea: 'a2' })
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', codigoArea: 'a1', codigoCargo: 'c3' }, p), { nome: 'A', codigoCargo: 'c3' })
  // Quem está sem área (fora da EJ) e o campo vazio: nada vai.
  assert.deepEqual(corpoEdicaoPessoa({ nome: 'A', codigoArea: '', codigoCargo: '' }, {}), { nome: 'A' })
})

test('sessão 37: padraoAreaECargo começa na área obrigatória e no Assessor', async () => {
  const { padraoAreaECargo } = await import('../src/lib/cadastroPessoa.js')
  const areas = [
    { codigo: 'a2', nome: 'Inovação', ativa: true },
    { codigo: 'a1', nome: 'Projetos', ativa: true, obrigatoria: true },
  ]
  const cargos = [
    { codigo: 'c3', nome: 'Gerente', posicao: 3, ativo: true },
    { codigo: 'c4', nome: 'Assessor', posicao: 4, ativo: true },
  ]
  assert.deepEqual(padraoAreaECargo(areas, cargos), { codigoArea: 'a1', codigoCargo: 'c4' })
  assert.deepEqual(padraoAreaECargo([{ codigo: 'a2', ativa: true }], []), { codigoArea: '', codigoCargo: '' })
  // Assessor inativo não serve.
  assert.deepEqual(padraoAreaECargo(areas, [{ codigo: 'c4', nome: 'Assessor', posicao: 4, ativo: false }]), {
    codigoArea: 'a1',
    codigoCargo: '',
  })
})

test('sessão 37: opcoesArea e opcoesCargo mostram ativas e mantêm a atual', async () => {
  const { opcoesArea, opcoesCargo } = await import('../src/lib/cadastroPessoa.js')
  const areas = [
    { codigo: 'a1', nome: 'Projetos', ativa: true },
    { codigo: 'a9', nome: 'Antiga', ativa: false },
  ]
  assert.deepEqual(opcoesArea(areas, null), [
    ['', 'Selecione a área'],
    ['a1', 'Projetos'],
  ])
  assert.deepEqual(opcoesArea(areas, 'a9'), [
    ['a1', 'Projetos'],
    ['a9', 'Antiga'],
  ])
  const cargos = [
    { codigo: 'c1', nome: 'Presidente', posicao: 1, ativo: true },
    { codigo: 'c3', nome: 'Gerente', posicao: 3, ativo: true },
    { codigo: 'c4', nome: 'Assessor', posicao: 4, ativo: true },
    { codigo: 'c5', nome: 'Velho', posicao: 4, ativo: false },
  ]
  // Gerente dá só abaixo do seu; a atual fica.
  assert.deepEqual(opcoesCargo(cargos, { posicao: 3 }, null), [
    ['', 'Selecione o cargo'],
    ['c4', 'Assessor'],
  ])
  assert.deepEqual(opcoesCargo(cargos, { posicao: 3 }, 'c5'), [
    ['c4', 'Assessor'],
    ['c5', 'Velho'],
  ])
  assert.deepEqual(
    opcoesCargo(cargos, { posicao: 1 }, 'c3').map(([c]) => c),
    ['c1', 'c3', 'c4'],
  )
})
