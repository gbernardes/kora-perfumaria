import { useState, type FormEvent } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3,
  HandCoins,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  Settings,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError } from '../lib/api'
import { cn, iniciais } from '../lib/utils'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Alert } from './ui/alert'
import { useToast } from './ui/toast'

const operacao = [
  { para: '/vendas', rotulo: 'Vendas', icone: ShoppingBag, gerente: false },
  { para: '/vendas/nova', rotulo: 'Nova venda', icone: PlusCircle, gerente: false },
  { para: '/fiados', rotulo: 'Fiados', icone: HandCoins, gerente: false },
]

// Itens de gestão: somente o gerente vê este bloco (dashboard inclusive).
const gestao = [
  { para: '/dashboard', rotulo: 'Dashboard', icone: LayoutDashboard },
  { para: '/financeiro', rotulo: 'Relatório financeiro', icone: Landmark },
  { para: '/produtos', rotulo: 'Produtos', icone: Package },
  { para: '/relatorios', rotulo: 'Relatórios', icone: BarChart3 },
  { para: '/usuarios', rotulo: 'Equipe', icone: Users },
  { para: '/configuracoes', rotulo: 'Configurações', icone: Settings },
]

// Área exclusiva do gerente. O estoque de remédios é totalmente separado do
// estoque de perfumes (mesma tela, porém presa ao tipo "remedio").
const exclusivo = [
  {
    para: '/remedios',
    rotulo: 'Dashboard de remédios',
    icone: LayoutDashboard,
    fim: true,
  },
  { para: '/remedios/estoque', rotulo: 'Estoque de remédios', icone: Package },
  {
    para: '/remedios/vendas',
    rotulo: 'Vendas de remédios',
    icone: ShoppingBag,
    fim: true,
  },
  {
    para: '/remedios/vendas/nova',
    rotulo: 'Nova venda de remédio',
    icone: PlusCircle,
  },
  { para: '/remedios/fiados', rotulo: 'Fiados de remédios', icone: HandCoins },
  {
    para: '/remedios/relatorios',
    rotulo: 'Relatórios de remédios',
    icone: BarChart3,
  },
]

function Logo({ compacto }: { compacto?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-gradient-to-br from-primary/20 to-transparent">
        <Sparkles className="h-[18px] w-[18px] text-primary" />
      </div>
      {!compacto && (
        <div className="leading-none">
          <p className="gold-text font-display text-[22px] font-semibold tracking-[0.2em]">
            KORA
          </p>
          <p className="mt-1 text-[8px] uppercase tracking-[0.42em] text-muted-foreground">
            Perfumaria
          </p>
        </div>
      )}
    </div>
  )
}

function ItemNav({
  para,
  rotulo,
  icone: Icone,
  aoNavegar,
  fim,
}: {
  para: string
  rotulo: string
  icone: typeof LayoutDashboard
  aoNavegar?: () => void
  fim?: boolean
}) {
  return (
    <NavLink
      to={para}
      end={fim}
      onClick={aoNavegar}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-all',
          isActive
            ? 'border-primary/25 bg-primary/10 font-medium text-primary'
            : 'border-transparent text-muted-foreground hover:bg-secondary/50 hover:text-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icone
            className={cn(
              'h-[18px] w-[18px] transition-colors',
              isActive
                ? 'text-primary'
                : 'text-muted-foreground/70 group-hover:text-foreground',
            )}
          />
          <span>{rotulo}</span>
          {isActive && (
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
          )}
        </>
      )}
    </NavLink>
  )
}

export function AppLayout() {
  const { usuario, sair } = useAuth()
  const { notificar } = useToast()
  const local = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const [senhaAberta, setSenhaAberta] = useState(false)
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [erroSenha, setErroSenha] = useState('')
  const [salvandoSenha, setSalvandoSenha] = useState(false)

  if (!usuario) return null

  const gerente = usuario.perfil === 'gerente'
  const itensVisiveis = operacao.filter((item) => !item.gerente || gerente)
  const tituloAtual =
    [...exclusivo, ...operacao, ...gestao]
      .sort((a, b) => b.para.length - a.para.length)
      .find((item) => local.pathname.startsWith(item.para))?.rotulo ?? 'Kora'

  const fecharMenu = () => setMenuAberto(false)

  const trocarSenha = async (evento: FormEvent) => {
    evento.preventDefault()
    setErroSenha('')
    if (novaSenha.length < 6) {
      setErroSenha('A nova senha deve ter pelo menos 6 caracteres.')
      return
    }
    if (novaSenha !== confirmarSenha) {
      setErroSenha('A confirmação não confere com a nova senha.')
      return
    }
    setSalvandoSenha(true)
    try {
      await api.post('/auth/alterar-senha', { senhaAtual, novaSenha })
      notificar({ titulo: 'Senha alterada com sucesso.' })
      setSenhaAberta(false)
      setSenhaAtual('')
      setNovaSenha('')
      setConfirmarSenha('')
    } catch (erro) {
      setErroSenha(
        erro instanceof ApiError ? erro.message : 'Não foi possível alterar a senha.',
      )
    } finally {
      setSalvandoSenha(false)
    }
  }

  const conteudoMenu = (aoNavegar?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="px-5 py-6">
        <Logo />
      </div>
      <div className="hairline mx-5" />

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div>
          <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground/60">
            Operação
          </p>
          <div className="space-y-1">
            {itensVisiveis.map((item) => (
              <ItemNav
                key={item.para}
                {...item}
                aoNavegar={aoNavegar}
                fim={item.para === '/vendas'}
              />
            ))}
          </div>
        </div>

        {gerente && (
          <div>
            <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground/60">
              Módulo exclusivo · Remédios
            </p>
            <div className="space-y-1">
              {exclusivo.map((item) => (
                <ItemNav key={item.para} {...item} aoNavegar={aoNavegar} />
              ))}
            </div>
          </div>
        )}

        {gerente && (
          <div>
            <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground/60">
              Gestão
            </p>
            <div className="space-y-1">
              {gestao.map((item) => (
                <ItemNav key={item.para} {...item} aoNavegar={aoNavegar} />
              ))}
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-border/60 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-secondary/40 p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 font-display text-sm font-semibold text-primary">
            {iniciais(usuario.nome)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{usuario.nome}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {usuario.perfil}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSenhaAberta(true)
              setMenuAberto(false)
            }}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            title="Alterar minha senha"
            aria-label="Alterar minha senha"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={sair}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-red-300"
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-center text-[9px] uppercase tracking-[0.22em] text-muted-foreground/40">
          Kora · Gestão de perfumaria
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border/60 bg-[#0b0910]/95 backdrop-blur-md lg:block">
        {conteudoMenu()}
      </aside>

      {/* Header mobile */}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMenuAberto(true)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-card text-foreground"
          aria-label="Abrir menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <Logo compacto />
        <span className="font-display text-lg tracking-wide">{tituloAtual}</span>
        <div className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-primary/25 bg-primary/10 font-display text-xs font-semibold text-primary">
          {iniciais(usuario.nome)}
        </div>
      </header>

      {/* Drawer mobile */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-black/75 backdrop-blur-sm"
            onClick={fecharMenu}
            aria-hidden
          />
          <div className="relative h-full w-[84%] max-w-xs animate-slide-in-left border-r border-border/70 bg-[#0b0910] shadow-2xl">
            <button
              type="button"
              onClick={fecharMenu}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-muted-foreground hover:bg-secondary"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
            {conteudoMenu(fecharMenu)}
          </div>
        </div>
      )}

      {/* Padding no wrapper (e não margem no main) para o conteúdo não
          ultrapassar a largura da tela ao lado da sidebar fixa. */}
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          <Outlet />
        </main>
      </div>

      <Dialog open={senhaAberta} onOpenChange={setSenhaAberta}>
        <DialogContent tamanho="sm">
          <DialogHeader>
            <DialogTitle>Alterar minha senha</DialogTitle>
            <DialogDescription>
              Use uma senha com pelo menos 6 caracteres.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={trocarSenha} className="space-y-4">
            {erroSenha && <Alert variante="destructive">{erroSenha}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="senha-atual">Senha atual</Label>
              <Input
                id="senha-atual"
                type="password"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nova-senha">Nova senha</Label>
              <Input
                id="nova-senha"
                type="password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmar-senha">Confirmar nova senha</Label>
              <Input
                id="confirmar-senha"
                type="password"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSenhaAberta(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvandoSenha}>
                {salvandoSenha ? 'Salvando...' : 'Alterar senha'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
