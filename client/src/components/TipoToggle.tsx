import { useSearchParams } from 'react-router-dom'
import { Pill, Sparkles } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { cn } from '../lib/utils'

export type TipoProduto = 'perfume' | 'remedio'

/** Módulo ativo. Vendedores sempre enxergam somente perfumes. */
export function useTipo(): TipoProduto {
  const { usuario } = useAuth()
  const [params] = useSearchParams()
  return usuario?.perfil === 'gerente' && params.get('tipo') === 'remedio'
    ? 'remedio'
    : 'perfume'
}

/** Alternador visível somente para o gerente. */
export function TipoToggle() {
  const { usuario } = useAuth()
  const [params, setParams] = useSearchParams()
  const tipo = useTipo()
  if (usuario?.perfil !== 'gerente') return null

  const trocar = (novo: TipoProduto) => {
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
