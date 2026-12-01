/** Dias úteis (sessão 33a). Datas AAAA-MM-DD tratadas em UTC; texto com horário vale pelo dia (primeiros 10 caracteres). */

const DIA = 86_400_000
const dia = s => String(s).slice(0, 10)
const tempo = s => Date.parse(`${dia(s)}T00:00:00Z`)
const paraIso = t => new Date(t).toISOString().slice(0, 10)

/** Segunda a sexta fora de qualquer pausa ou feriado `{ inicio, fim }` (inclusivos). */
export function ehDiaUtil(data, pausas = []) {
  const d = dia(data)
  const sem = new Date(tempo(d)).getUTCDay()
  if (sem === 0 || sem === 6) return false
  return !pausas.some(p => dia(p.inicio) <= d && d <= dia(p.fim))
}

/** Dias úteis entre `inicio` e `fim`, inclusive; `fim` antes de `inicio` dá 0. */
export function diasUteis(inicio, fim, pausas = []) {
  let n = 0
  for (let t = tempo(inicio); t <= tempo(fim); t += DIA) if (ehDiaUtil(paraIso(t), pausas)) n++
  return n
}

/** Dias úteis em (conclusao, prazo]; se a conclusão passa do prazo, o negativo de (prazo, conclusao]. */
export function folgaEmDiasUteis(conclusao, prazo, pausas = []) {
  const c = tempo(conclusao)
  const p = tempo(prazo)
  const contar = (de, ate) => diasUteis(paraIso(de + DIA), paraIso(ate), pausas)
  return c <= p ? contar(c, p) : -contar(p, c)
}
