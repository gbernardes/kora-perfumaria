import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { Perfil } from '../lib/types'

export function ProtectedRoute({
  children,
  perfil,
}: {
  children: ReactNode
  perfil?: Perfil
}) {
  const { usuario, carregando } = useAuth()

  if (carregando) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <div className="grid h-12 w-12 animate-pulse place-items-center rounded-full border border-primary/30 bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
            Carregando
          </p>
        </div>
      </div>
    )
  }

  if (!usuario) return <Navigate to="/login" replace />

  if (perfil && usuario.perfil !== perfil) {
    return (
      <Navigate
        to={usuario.perfil === 'gerente' ? '/dashboard' : '/vendas'}
        replace
      />
    )
  }

  return <>{children}</>
}
