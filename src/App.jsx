import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import TelaAviso from './components/TelaAviso'
import Layout from './components/Layout'
import Login from './pages/Login'
import {
  AssinarCertificados,
  Biblioteca,
  CertificadoLote,
  Capacitacoes,
  CompletarPerfil,
  Configuracoes,
  CriarSenha,
  Dashboard,
  EsqueciSenha,
  Estrategia,
  Perfil,
  Pessoas,
  Precificacao,
  Projeto,
  Projetos,
  Tarefas,
  ValidarCertificado,
} from './paginas'

// As páginas (arquivos separados, baixados sob demanda) estão em src/paginas.js. O Login fica no pacote de entrada.

/**
 * Rotas do app (HashRouter: os endereços ficam como /#/tarefas). O Login fica fora do Layout;
 * o Layout exige login e só abre telas que vieram no menu da pessoa.
 * Rotas com :id usam a mesma página, que mostra a lista ou a ficha conforme o parâmetro.
 * Tela nova: página em src/paginas.js (e no PAGINAS, se estiver no menu) + rota aqui + item no registro de módulos do backend + ícone em components/Icon.jsx.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/senha/:token"
        element={
          <Suspense fallback={null}>
            <CriarSenha />
          </Suspense>
        }
      />
      {/* Certificado (sessão 36): o professor orientador assina e qualquer pessoa valida, sem login. */}
      <Route
        path="/assinar/:token"
        element={
          <Suspense fallback={null}>
            <AssinarCertificados />
          </Suspense>
        }
      />
      {['/validar', '/validar/:codigo'].map(caminho => (
        <Route
          key={caminho}
          path={caminho}
          element={
            <Suspense fallback={null}>
              <ValidarCertificado />
            </Suspense>
          }
        />
      ))}
      <Route
        path="/esqueci-senha"
        element={
          <Suspense fallback={null}>
            <EsqueciSenha />
          </Suspense>
        }
      />
      {/* Telas que viraram a Biblioteca (sessão 17), para não quebrar favoritos. Ficam fora do Layout:
          ele mostraria "sem acesso" a qualquer seção fora do menu antes de a rota filha abrir. */}
      {['gestao', 'conhecimento', 'iniciativas'].map(antiga => (
        <Route key={antiga} path={`/${antiga}/*`} element={<Navigate to="/biblioteca" replace />} />
      ))}
      <Route
        path="/completar-perfil"
        element={
          <Suspense fallback={null}>
            <CompletarPerfil />
          </Suspense>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="tarefas" element={<Tarefas />} />
        <Route path="projetos" element={<Projetos />} />
        <Route path="projetos/:id" element={<Projeto />} />
        {/* A Agenda está dentro do Dashboard desde 25/11; o endereço antigo leva para lá. */}
        <Route path="agenda" element={<Navigate to="/" replace />} />
        <Route path="capacitacoes" element={<Capacitacoes />} />
        <Route path="capacitacoes/:id" element={<Capacitacoes />} />
        <Route path="biblioteca" element={<Biblioteca />} />
        <Route path="biblioteca/:id" element={<Biblioteca />} />
        <Route path="estrategia" element={<Estrategia />} />
        <Route path="precificacao" element={<Precificacao />} />
        <Route path="usuarios" element={<Pessoas />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="perfil/:codigo" element={<Perfil />} />
        <Route path="configuracoes" element={<Configuracoes />} />
        <Route path="certificados/:lote" element={<CertificadoLote />} />
        {/* Endereço desconhecido (logado): tela "página não existe"; sem login, o Layout manda ao /login. */}
        <Route path="*" element={<TelaAviso tipo="inexistente" />} />
      </Route>
    </Routes>
  )
}
