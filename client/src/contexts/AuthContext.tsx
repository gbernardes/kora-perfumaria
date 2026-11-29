import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, setToken } from '../lib/api'
import type { Usuario } from '../lib/types'

interface AuthContexto {
  usuario: Usuario | null
  carregando: boolean
  entrar: (email: string, senha: string) => Promise<Usuario>
  sair: () => void
  atualizarUsuario: (usuario: Usuario) => void
}

const AuthContext = createContext<AuthContexto | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)

  const sair = useCallback(() => {
    setToken(null)
    setUsuario(null)
  }, [])

  // Restaura a sessão a partir do token salvo.
  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      const token = localStorage.getItem('kora.token')
      if (!token) {
        setCarregando(false)
        return
      }
      try {
        const dados = await api.get<{ usuario: Usuario }>('/auth/me')
        if (ativo) setUsuario(dados.usuario)
      } catch {
        setToken(null)
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    carregar()
    return () => {
      ativo = false
    }
  }, [])

  // Sessão expirada em qualquer chamada da API.
  useEffect(() => {
    const aoExpirar = () => sair()
    window.addEventListener('kora:unauthorized', aoExpirar)
    return () => window.removeEventListener('kora:unauthorized', aoExpirar)
  }, [sair])

  const entrar = useCallback(async (email: string, senha: string) => {
    const dados = await api.post<{ token: string; usuario: Usuario }>(
      '/auth/login',
      { email, senha },
    )
    setToken(dados.token)
    setUsuario(dados.usuario)
    return dados.usuario
  }, [])

  const valor = useMemo(
    () => ({
      usuario,
      carregando,
      entrar,
      sair,
      atualizarUsuario: setUsuario,
    }),
    [usuario, carregando, entrar, sair],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContexto {
  const contexto = useContext(AuthContext)
  if (!contexto) {
    throw new Error('useAuth precisa estar dentro de AuthProvider.')
  }
  return contexto
}
