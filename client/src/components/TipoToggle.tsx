import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Pill, Sparkles } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { cn } from '../lib/utils'

export type TipoProduto = 'perfume' | 'remedio'

/** Rotas equivalentes entre os dois módulos. */
const paraRemedio: Array<[string, string]> = [
  ['/vendas/nova', '/remedios/vendas/nova'],
  ['/produtos', '/remedios/estoque'],
  ['/relatorios', '/remedios/relatorios'],
  ['/fiados', '/remedios/fiados'],
  ['/vendas', '/remedios/vendas'],
  ['/dashboard', '/remedios'],
]

const paraPerfume: Array<[string, string]> = [
  ['/remedios/vendas/nova', '/vendas/nova'],
  ['/remedios/estoque', '/produtos'],
  ['/remedios/relatorios', '/relatorios'],
  ['/remedios/fiados', '/fiados'],
  ['/remedios/vendas', '/vendas'],
  ['/remedios', '/dashboard'],
]

function combina(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`)
}

/**
 * Módulo ativo. A rota /remedios/* sempre é remédio; nas demais telas vale
 * o parâmetro ?tipo=remedio. Vendedores nunca enxergam remédios.
 */
export function useTipo(): TipoProduto {
  const { usuario } = useAuth()
  const [params] = useSearchParams()
  const { pathname } = useLocation()

  if (usuario?.perfil !== 'gerente') return 'perfume'
  if (combina(pathname, '/remedios')) return 'remedio'
  return params.get('tipo') === 'remedio' ? 'remedio' : 'perfume'
}

/** Alternador visível somente para o gerente. */
export function TipoToggle() {
  const { usuario } = useAuth()
  const [params, setParams] = useSearchParams()
  const { pathname } = useLocation()
  const navegar = useNavigate()
  const tipo = useTipo()

  if (usuario?.perfil !== 'gerente') return null

  const trocar = (novo: TipoProduto) => {
    if (novo === tipo) return

    const mapa = novo === 'remedio' ? paraRemedio : paraPerfume
    const destino = mapa.find(([base]) => combina(pathname, base))?.[1]

    if (destino) {
      navegar(destino)
      return
    }

    const proximos = new URLSearchParams(params)
    if (novo === 'perfume') proximos.delete('tipo')
    else proximos.set('tipo', 'remedio')
    setParams(proximos)
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border/70 bg-secondary/30 p-1">
      <button
        type="button"
        onClick={() => trocar('perfume')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors',
          tipo === 'perfume'
            ? 'bg-primary/15 text-primary'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <Sparkles className="h-3.5 w-3.5" />
        Perfumes
      </button>
      <button
        type="button"
        onClick={() => trocar('remedio')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors',
          tipo === 'remedio'
            ? 'bg-primary/15 text-primary'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <Pill className="h-3.5 w-3.5" />
        Remédios
      </button>
    </div>
  )
}
