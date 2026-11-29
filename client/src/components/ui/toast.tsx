import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '../../lib/utils'

type Variante = 'success' | 'error' | 'info'

interface OpcoesToast {
  titulo: string
  descricao?: string
  variante?: Variante
}

interface ItemToast extends OpcoesToast {
  id: string
}

const ToastContext = createContext<{
  notificar: (opcoes: OpcoesToast) => void
} | null>(null)

const estilos: Record<Variante, string> = {
  success: 'border-emerald-500/30 bg-emerald-950/80 text-emerald-50',
  error: 'border-red-500/30 bg-red-950/80 text-red-50',
  info: 'border-sky-500/30 bg-sky-950/80 text-sky-50',
}

const Icones: Record<Variante, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemToast[]>([])

  const notificar = useCallback((opcoes: OpcoesToast) => {
    const id =
      globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
    setItens((anteriores) => [
      ...anteriores.slice(-3),
      { ...opcoes, id, variante: opcoes.variante ?? 'success' },
    ])
    window.setTimeout(() => {
      setItens((anteriores) => anteriores.filter((i) => i.id !== id))
    }, 4500)
  }, [])

  return (
    <ToastContext.Provider value={{ notificar }}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[200] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:top-5 sm:items-end">
          {itens.map((item) => {
            const variante = item.variante ?? 'success'
            const Icone = Icones[variante]
            return (
              <div
                key={item.id}
                className={cn(
                  'pointer-events-auto flex w-full max-w-sm animate-fade-in items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-md',
                  estilos[variante],
                )}
                role="status"
              >
                <Icone className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.titulo}</p>
                  {item.descricao && (
                    <p className="mt-0.5 text-xs opacity-85">{item.descricao}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de ToastProvider.')
  return ctx
}
