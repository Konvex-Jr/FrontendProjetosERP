import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diasUteis, ehDiaUtil, folgaEmDiasUteis } from '../src/lib/diasUteis.js'

const feriado = { tipo: 'feriado', inicio: '2026-11-02', fim: '2026-11-02' }

test('diasUteis: exemplo da planilha', () => {
  assert.equal(diasUteis('2026-10-15', '2026-11-05', []), 16)
  assert.equal(diasUteis('2026-10-15', '2026-11-05', [feriado]), 15)
})

test('diasUteis: fim antes do início = 0; mesmo dia útil = 1', () => {
  assert.equal(diasUteis('2026-11-05', '2026-11-01', []), 0)
  assert.equal(diasUteis('2026-11-05', '2026-11-05', []), 1)
})

test('ehDiaUtil: fim de semana, pausa e dia com horário', () => {
  assert.equal(ehDiaUtil('2026-11-28'), false)
  assert.equal(ehDiaUtil('2026-11-30T15:00:00Z'), true)
  assert.equal(ehDiaUtil('2026-11-25', [{ inicio: '2026-11-23', fim: '2026-11-27' }]), false)
})

test('folgaEmDiasUteis: positiva e invertida', () => {
  assert.equal(folgaEmDiasUteis('2027-04-13', '2027-04-15'), 2)
  assert.equal(folgaEmDiasUteis('2027-04-15', '2027-04-13'), -2)
  assert.equal(folgaEmDiasUteis('2027-04-13', '2027-04-13'), 0)
})
