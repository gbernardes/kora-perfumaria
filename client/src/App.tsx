import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { useAuth } from './contexts/AuthContext'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Vendas } from './pages/Vendas'
import { NovaVenda } from './pages/NovaVenda'
import { Fiados } from './pages/Fiados'
import { Produtos } from './pages/Produtos'
import { Relatorios } from './pages/Relatorios'
import { Financeiro } from './pages/Financeiro'
import { Configuracoes } from './pages/Configuracoes'
import { Usuarios } from './pages/Usuarios'

function Inicio() {
  const { usuario } = useAuth()
  return (
    <Navigate
      to={usuario?.perfil === 'gerente' ? '/dashboard' : '/vendas'}
      replace
    />
  )
}

function NaoEncontrada() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="font-display text-7xl font-semibold text-primary/30">404</p>
        <h1 className="mt-2 font-display text-3xl tracking-wide">
          Página não encontrada
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O endereço acessado não existe neste sistema.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="/vendas" element={<Vendas />} />
        <Route path="/vendas/nova" element={<NovaVenda />} />
        <Route path="/fiados" element={<Fiados />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute perfil="gerente">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/produtos"
          element={
            <ProtectedRoute perfil="gerente">
              <Produtos />
            </ProtectedRoute>
          }
        />
        <Route
          path="/relatorios"
          element={
            <ProtectedRoute perfil="gerente">
              <Relatorios />
            </ProtectedRoute>
          }
        />
        <Route
          path="/financeiro"
          element={
            <ProtectedRoute perfil="gerente">
              <Financeiro />
            </ProtectedRoute>
          }
        />
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute perfil="gerente">
              <Usuarios />
            </ProtectedRoute>
          }
        />
        <Route
          path="/configuracoes"
          element={
            <ProtectedRoute perfil="gerente">
              <Configuracoes />
            </ProtectedRoute>
          }
        />

        {/* Módulo exclusivo do gerente: remédios (estoque próprio) */}
        <Route
          path="/remedios"
          element={
            <ProtectedRoute perfil="gerente">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remedios/estoque"
          element={
            <ProtectedRoute perfil="gerente">
              <Produtos />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remedios/vendas"
          element={
            <ProtectedRoute perfil="gerente">
              <Vendas />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remedios/vendas/nova"
          element={
            <ProtectedRoute perfil="gerente">
              <NovaVenda />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remedios/fiados"
          element={
            <ProtectedRoute perfil="gerente">
              <Fiados />
            </ProtectedRoute>
          }
        />
        <Route
          path="/remedios/relatorios"
          element={
            <ProtectedRoute perfil="gerente">
              <Relatorios />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  )
}
