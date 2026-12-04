import { useEffect } from 'react'
import useCarregar from '../../lib/useCarregar'
import { configuracoes } from '../../services/pessoas'

/** Filtro "Classe" dos relatórios (sessão 35b). Valor = código da classe; vazio = todas. */
export default function FiltroClasse({ valor, onChange, id }) {
  const { dados } = useCarregar(() => configuracoes.classes(), [], { chave: 'classes-projeto' })
  const classes = dados || []
  // Classe que sumiu da lista volta a "todas" (como a área em Projetos, 33d).
  const sumiu = !!valor && !!dados && !classes.some(c => c.codigo === valor)
  useEffect(() => {
    if (sumiu) onChange('')
  }, [sumiu, onChange])
  return (
    <>
      <label className="visually-hidden" htmlFor={id}>
        Classe de projeto
      </label>
      <select id={id} className="form-select form-select-sm w-auto" value={valor} onChange={e => onChange(e.target.value)}>
        <option value="">Classe: todas</option>
        {classes.map(c => (
          <option key={c.codigo} value={c.codigo}>
            {c.nome}
          </option>
        ))}
      </select>
    </>
  )
}
