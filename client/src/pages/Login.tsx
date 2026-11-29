import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Eye,
  EyeOff,
  HandCoins,
  Lock,
  Mail,
  Package,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { ApiError } from '../lib/api'
import { Alert } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'

export function Login() {
  const { usuario, entrar, carregando } = useAuth()
  const navegar = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (carregando) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Sparkles className="h-6 w-6 animate-pulse text-primary" />
      </div>
    )
  }

  if (usuario) {
    return (
      <Navigate
        to={usuario.perfil === 'gerente' ? '/dashboard' : '/vendas'}
        replace
      />
    )
  }

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const autenticado = await entrar(email, senha)
      navegar(
        autenticado.perfil === 'gerente' ? '/dashboard' : '/vendas',
        { replace: true },
      )
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível entrar. Tente novamente.',
      )
    } finally {
      setEnviando(false)
    }
  }

  const preencherDemo = (tipo: 'gerente' | 'vendedor') => {
    setEmail(
      tipo === 'gerente' ? 'admin@perfumaria.com' : 'vendedor@perfumaria.com',
    )
    setSenha(tipo === 'gerente' ? '200211' : 'vendedor123')
    setErro('')
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-violet-700/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 top-1/3 h-[28rem] w-[28rem] rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[1.05fr_1fr]">
        {/* Painel de marca */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-border/50 p-12 lg:flex">
          <div className="absolute inset-0 bg-gradient-to-br from-[#0d0a14] via-[#0b0910] to-[#120d18]" />
          <div className="absolute left-1/2 top-1/2 h-[24rem] w-[24rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/10" />
          <div className="absolute left-1/2 top-1/2 h-[17rem] w-[17rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/15" />
          <div className="absolute left-1/2 top-1/2 h-[10rem] w-[10rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/20" />

          <div className="relative flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full border border-primary/30 bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="gold-text font-display text-2xl font-semibold tracking-[0.22em]">
                KORA
              </p>
              <p className="mt-0.5 text-[8px] uppercase tracking-[0.45em] text-muted-foreground">
                Perfumaria
              </p>
            </div>
          </div>

          <div className="relative max-w-md animate-fade-in">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-primary">
              <span className="h-1 w-1 rounded-full bg-primary" />
              Gestão de perfumaria
            </p>
            <h1 className="font-display text-5xl font-medium leading-[1.08] tracking-wide">
              A arte de vender
              <br />
              <span className="gold-text italic">fragrâncias</span> raras.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              Vendas, estoque e fiados em um só lugar. Uma experiência feita
              para a sua perfumaria vender mais e cobrar melhor.
            </p>

            <div className="mt-9 grid gap-3 sm:grid-cols-2">
              {[
                { icone: Package, texto: 'Estoque sob controle' },
                { icone: HandCoins, texto: 'Fiados sem juros' },
                { icone: TrendingUp, texto: 'Dashboard gerencial' },
                { icone: ShieldCheck, texto: 'Acesso por perfil' },
              ].map((item) => (
                <div
                  key={item.texto}
                  className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-card/40 px-3 py-2.5 text-xs text-foreground/80"
                >
                  <item.icone className="h-4 w-4 text-primary" />
                  {item.texto}
                </div>
              ))}
            </div>
          </div>

          <p className="relative text-[10px] uppercase tracking-[0.25em] text-muted-foreground/50">
            Elegância em cada detalhe · {new Date().getFullYear()}
          </p>
        </section>

        {/* Formulário */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-md animate-fade-in">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="grid h-10 w-10 place-items-center rounded-full border border-primary/30 bg-primary/10">
                <Sparkles className="h-[18px] w-[18px] text-primary" />
              </div>
              <div>
                <p className="gold-text font-display text-xl font-semibold tracking-[0.2em]">
                  KORA
                </p>
                <p className="text-[8px] uppercase tracking-[0.4em] text-muted-foreground">
                  Perfumaria
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/70 p-6 shadow-card backdrop-blur-md sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.22em] text-primary">
                Acesso ao sistema
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-wide">
                Bem-vindo de volta
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Entre com seu e-mail e senha para continuar.
              </p>

              <form onSubmit={enviar} className="mt-6 space-y-4">
                {erro && <Alert variante="destructive">{erro}</Alert>}

                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                      autoComplete="email"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="senha">Senha</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="senha"
                      type={mostrarSenha ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      className="px-10"
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                      aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {mostrarSenha ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={enviando}>
                  {enviando ? 'Entrando...' : 'Entrar'}
                  {!enviando && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>

              <div className="mt-6 border-t border-border/60 pt-5">
                <p className="mb-2 text-center text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Acesso de demonstração
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => preencherDemo('gerente')}
                  >
                    Gerente
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => preencherDemo('vendedor')}
                  >
                    Vendedor
                  </Button>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-[11px] text-muted-foreground/60">
              Sessão segura · seus dados ficam neste dispositivo
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
