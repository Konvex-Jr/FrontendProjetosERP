import Situacao from './Situacao'
import { rotuloStatusProjeto } from '../services/projetos'
import { rotuloTipo } from '../lib/projetosInternos'

/** Status do projeto: ponto com a cor da situação e o nome. */
export const StatusProjeto = ({ s }) => <Situacao s={s}>{rotuloStatusProjeto(s)}</Situacao>

/** Tipo do projeto em texto discreto, sem ponto: Cliente, Interno ou Geral da área (`p` com `tipo` e `geralDaArea`). */
export const SeloTipo = ({ p }) => <span className="tipo-p">{rotuloTipo(p)}</span>
