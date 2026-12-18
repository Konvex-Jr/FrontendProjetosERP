import {
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import CartaoTarefa from './CartaoTarefa'

/**
 * Base do arrastar dos dois quadros (sessão 32a, `@dnd-kit`): sensores, colisão, coluna que recebe e cartões.
 * Coluna = id `col:<id>`; cartão = id da tarefa.
 */

// Botões, campos e menus dentro do cartão não começam arrasto (o ⋯ e o "Mover para…" seguem clicáveis).
// O título (`button.abre`) é o próprio cartão: dele o arrasto começa.
const interativo = alvo => Boolean(alvo?.closest?.('button:not(.abre), a, input, select, textarea, [role=menu]'))

// Mouse e caneta: o PointerSensor. O toque fica só com o TouchSensor (toque longo), senão o arrasto brigaria com a rolagem.
class PonteiroSemToque extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown',
      handler: (evento, opcoes) =>
        evento.nativeEvent.pointerType !== 'touch' && !interativo(evento.target) && PointerSensor.activators[0].handler(evento, opcoes),
    },
  ]
}

class ToqueLongo extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart',
      handler: (evento, opcoes) => !interativo(evento.target) && TouchSensor.activators[0].handler(evento, opcoes),
    },
  ]
}

// Teclado: só com o foco no título do cartão (o botão que recebe os ouvintes de tecla); Espaço pega e solta, Enter solta, Esc cancela (Enter sem arrasto abre a ficha).
class TecladoNoCartao extends KeyboardSensor {
  static activators = [
    {
      eventName: 'onKeyDown',
      handler: (evento, opcoes, contexto) =>
        evento.target === evento.currentTarget && KeyboardSensor.activators[0].handler(evento, opcoes, contexto),
    },
  ]
}

const TECLAS = { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] }

/** Sensores: ponteiro a partir de 5 px, toque longo de 250 ms (tolerância de 5 px) e teclado. */
export function useSensoresQuadro() {
  return useSensors(
    useSensor(PonteiroSemToque, { activationConstraint: { distance: 5 } }),
    useSensor(ToqueLongo, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(TecladoNoCartao, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: TECLAS }),
  )
}

export const idColuna = id => 'col:' + id
export const ehColuna = id => String(id).startsWith('col:')
export const daColuna = id => String(id).slice(4)

/** Debaixo do ponteiro, o cartão vence a coluna; sem ponteiro (teclado) ou fora de tudo, o canto mais perto. */
export function colisaoQuadro(args) {
  const sob = pointerWithin(args)
  const cartoes = sob.filter(c => !ehColuna(c.id))
  if (cartoes.length) return cartoes
  if (sob.length) return sob
  return closestCorners(args)
}

/** Coluna que recebe cartões; `destacada` (o quadro sabe pelo `over` do arrasto) liga a classe `over`. */
export function ColunaSoltavel({ id, className, destacada, children }) {
  const { setNodeRef } = useDroppable({ id: idColuna(id) })
  return (
    <div ref={setNodeRef} className={className + (destacada ? ' over' : '')}>
      {children}
    </div>
  )
}

/** Cartão ordenável (quadro do projeto). `desligado`: movimento pendente na API, não arrasta de novo. */
export function CartaoOrdenavel({ desligado, ...props }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: props.t.id,
    disabled: desligado,
  })
  return (
    <CartaoTarefa
      {...props}
      arrastar={{
        ref: setNodeRef,
        alca: setActivatorNodeRef,
        style: { transform: CSS.Translate.toString(transform), transition },
        attributes,
        listeners,
        arrastando: isDragging,
        desligado,
      }}
    />
  )
}

/** Cartão só arrastável, sem ordem (quadro da tela Tarefas). */
export function CartaoArrastavel({ desligado, ...props }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({ id: props.t.id, disabled: desligado })
  return (
    <CartaoTarefa
      {...props}
      arrastar={{ ref: setNodeRef, alca: setActivatorNodeRef, attributes, listeners, arrastando: isDragging, desligado }}
    />
  )
}

/** Textos do leitor de tela durante o arrasto (o padrão do dnd-kit é em inglês). `nome(id)` devolve o título ou a coluna. */
export const acessibilidade = nome => ({
  screenReaderInstructions: {
    draggable: 'Para mover a tarefa, aperte Espaço. Use as setas para escolher o lugar e Espaço para soltar; Esc cancela.',
  },
  announcements: {
    onDragStart: ({ active }) => `Movendo ${nome(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${nome(active.id)} sobre ${nome(over.id)}.` : `${nome(active.id)} fora do quadro.`),
    onDragEnd: ({ active, over }) => (over ? `${nome(active.id)} solta em ${nome(over.id)}.` : `${nome(active.id)} voltou ao lugar.`),
    onDragCancel: ({ active }) => `Movimento cancelado: ${nome(active.id)} voltou ao lugar.`,
  },
})
