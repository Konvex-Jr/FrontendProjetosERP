import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brParaIso, diasDoCalendario, horaValida, isoParaBr, mascararData, mascararHora, MESES } from '../src/lib/dataBr.js'

test('isoParaBr: AAAA-MM-DD vira dd/mm/aaaa; vazio ou inválido vira texto vazio', () => {
  assert.equal(isoParaBr('2026-02-28'), '28/02/2026')
  assert.equal(isoParaBr('2028-02-29'), '29/02/2028')
  assert.equal(isoParaBr(''), '')
  assert.equal(isoParaBr(null), '')
  assert.equal(isoParaBr(undefined), '')
  assert.equal(isoParaBr('2026-02-31'), '')
  assert.equal(isoParaBr('28/02/2026'), '')
  assert.equal(isoParaBr('2026-2-8'), '')
})

test('brParaIso: dd/mm/aaaa vira AAAA-MM-DD; incompleta ou inválida = null', () => {
  assert.equal(brParaIso('28/02/2026'), '2026-02-28')
  assert.equal(brParaIso('01/12/2026'), '2026-12-01')
  assert.equal(brParaIso('29/02/2028'), '2028-02-29')
  assert.equal(brParaIso('29/02/2027'), null)
  assert.equal(brParaIso('31/02/2026'), null)
  assert.equal(brParaIso('31/04/2026'), null)
  assert.equal(brParaIso('00/01/2026'), null)
  assert.equal(brParaIso('10/13/2026'), null)
  assert.equal(brParaIso('10/00/2026'), null)
  assert.equal(brParaIso('28/02/202'), null)
  assert.equal(brParaIso('28/02'), null)
  assert.equal(brParaIso(''), null)
  assert.equal(brParaIso(null), null)
  assert.equal(brParaIso('28-02-2026'), null)
  assert.equal(brParaIso('28/02/0000'), null)
})

test('mascararData: só dígitos, barras no lugar, até 10 caracteres', () => {
  assert.equal(mascararData(''), '')
  assert.equal(mascararData('2'), '2')
  assert.equal(mascararData('28'), '28')
  assert.equal(mascararData('280'), '28/0')
  assert.equal(mascararData('2802'), '28/02')
  assert.equal(mascararData('28022'), '28/02/2')
  assert.equal(mascararData('28022026'), '28/02/2026')
  assert.equal(mascararData('2802202699'), '28/02/2026')
  assert.equal(mascararData('28/02/2026'), '28/02/2026')
  assert.equal(mascararData('28a/0b2-2026'), '28/02/2026')
  assert.equal(mascararData('28/'), '28')
  assert.equal(mascararData(null), '')
})

test('mascararHora: só dígitos, dois-pontos no lugar, até 5 caracteres', () => {
  assert.equal(mascararHora(''), '')
  assert.equal(mascararHora('1'), '1')
  assert.equal(mascararHora('14'), '14')
  assert.equal(mascararHora('143'), '14:3')
  assert.equal(mascararHora('1430'), '14:30')
  assert.equal(mascararHora('143099'), '14:30')
  assert.equal(mascararHora('14h30'), '14:30')
  assert.equal(mascararHora(undefined), '')
})

test('horaValida: HH:MM de 00:00 a 23:59', () => {
  assert.equal(horaValida('00:00'), true)
  assert.equal(horaValida('09:05'), true)
  assert.equal(horaValida('23:59'), true)
  assert.equal(horaValida('24:00'), false)
  assert.equal(horaValida('12:60'), false)
  assert.equal(horaValida('9:05'), false)
  assert.equal(horaValida('14:3'), false)
  assert.equal(horaValida(''), false)
  assert.equal(horaValida(null), false)
})

test('MESES em português, de janeiro a dezembro', () => {
  assert.equal(MESES.length, 12)
  assert.equal(MESES[0], 'Janeiro')
  assert.equal(MESES[2], 'Março')
  assert.equal(MESES[11], 'Dezembro')
})

test('diasDoCalendario: semanas começando no domingo, com dias vizinhos marcados', () => {
  // Dezembro de 2026 começa numa terça.
  const dias = diasDoCalendario(2026, 11)
  assert.equal(dias.length % 7, 0)
  assert.deepEqual(
    dias.slice(0, 3).map(x => [x.iso, x.doMes]),
    [
      ['2026-11-29', false],
      ['2026-11-30', false],
      ['2026-12-01', true],
    ],
  )
  assert.equal(dias.filter(x => x.doMes).length, 31)
  assert.deepEqual(dias.at(-1), { iso: '2027-01-02', dia: 2, doMes: false })
  // Fevereiro de 2026 começa num domingo e cabe em 4 semanas.
  const fev = diasDoCalendario(2026, 1)
  assert.equal(fev.length, 28)
  assert.equal(fev[0].iso, '2026-02-01')
})
