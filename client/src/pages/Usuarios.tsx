import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Pencil,
  Plus,
  ShieldCheck,
  UserRound,
  Users as UsersIcon,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError } from '../lib/api'
import type { Perfil, Usuario } from '../lib/types'
import { formatarData, iniciais } from '../lib/utils'
import { EmptyState, PageHeader, StatCard } from '../components/common'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Skeleton } from '../components/ui/skeleton'
import { Switch } from '../components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { useToast } from '../components/ui/toast'

interface FormUsuario {
  nome: string
  email: string
  senha: string
  perfil: Perfil
}

const formVazio: FormUsuario = {
  nome: '',
  email: '',
  senha: '',
  perfil: 'vendedor',
}

export function Usuarios() {
  const { usuario } = useAuth()
  const { notificar } = useToast()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogo, setDialogo] = useState(false)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [form, setForm] = useState<FormUsuario>(formVazio)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [alternando, setAlternando] = useState<string | null>(null)

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCarregando(true)
      try {
        const dados = await api.get<{ usuarios: Usuario[] }>('/usuarios')
        setUsuarios(dados.usuarios)
      } catch (e) {
        notificar({
          titulo: 'Não foi possível carregar a equipe',
          descricao: e instanceof ApiError ? e.message : undefined,
          variante: 'error',
        })
      } finally {
        if (!silencioso) setCarregando(false)
      }
    },
    [notificar],
  )

  useEffect(() => {
    carregar()
  }, [carregar])

  const resumo = useMemo(() => {
    const ativos = usuarios.filter((u) => u.ativo)
    return {
      ativos: ativos.length,
      vendedores: ativos.filter((u) => u.perfil === 'vendedor').length,
      gerentes: ativos.filter((u) => u.perfil === 'gerente').length,
    }
  }, [usuarios])

  const abrirCriacao = () => {
    setEditando(null)
    setForm(formVazio)
    setErro('')
    setDialogo(true)
  }

  const abrirEdicao = (alvo: Usuario) => {
    setEditando(alvo)
    setForm({
      nome: alvo.nome,
      email: alvo.email,
      senha: '',
      perfil: alvo.perfil,
    })
    setErro('')
    setDialogo(true)
  }

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErro('')

    if (form.nome.trim().length < 2) {
      setErro('Informe o nome completo.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErro('Informe um e-mail válido.')
      return
    }
    if (!editando && form.senha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.')
      return
    }
    if (form.senha && form.senha.length < 6) {
      setErro('A nova senha deve ter pelo menos 6 caracteres.')
      return
    }

    setSalvando(true)
    try {
      const corpo = {
        nome: form.nome.trim(),
        email: form.email.trim().toLowerCase(),
        perfil: form.perfil,
        ...(form.senha ? { senha: form.senha } : {}),
      }
      const resposta = editando
        ? await api.put<{ usuario: Usuario; mensagem: string }>(
            `/usuarios/${editando.id}`,
            corpo,
          )
        : await api.post<{ usuario: Usuario; mensagem: string }>(
            '/usuarios',
            corpo,
          )
      notificar({ titulo: resposta.mensagem })
      setDialogo(false)
      await carregar(true)
    } catch (e) {
      setErro(
        e instanceof ApiError ? e.message : 'Não foi possível salvar o usuário.',
      )
    } finally {
      setSalvando(false)
    }
  }

  const alternarAtivo = async (alvo: Usuario) => {
    setAlternando(alvo.id)
    try {
      const resposta = await api.put<{ mensagem: string }>(
        `/usuarios/${alvo.id}`,
        { ativo: !alvo.ativo },
      )
      notificar({
        titulo: alvo.ativo ? 'Usuário desativado.' : 'Usuário ativado.',
        descricao: resposta.mensagem,
      })
      await carregar(true)
    } catch (e) {
      notificar({
        titulo: 'Não foi possível alterar o status',
        descricao: e instanceof ApiError ? e.message : undefined,
        variante: 'error',
      })
    } finally {
      setAlternando(null)
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo="Equipe"
        descricao="Gerencie vendedores e gerentes, redefina senhas e controle o acesso ao sistema."
        icone={UsersIcon}
        acoes={
          <Button onClick={abrirCriacao}>
            <Plus className="h-4 w-4" /> Novo usuário
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard
          rotulo="Equipe ativa"
          valor={String(resumo.ativos)}
          detalhe={`${usuarios.length} cadastrado(s)`}
          icone={UsersIcon}
          carregando={carregando}
        />
        <StatCard
          rotulo="Vendedores"
          valor={String(resumo.vendedores)}
          detalhe="Acesso às próprias vendas"
          icone={UserRound}
          tom="purple"
          carregando={carregando}
        />
        <StatCard
          rotulo="Gerentes"
          valor={String(resumo.gerentes)}
          detalhe="Acesso total ao sistema"
          icone={ShieldCheck}
          tom="green"
          carregando={carregando}
        />
      </div>

      <Card className="overflow-hidden">
        {carregando ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : usuarios.length === 0 ? (
          <EmptyState
            titulo="Nenhum usuário cadastrado"
            descricao="Cadastre o primeiro membro da equipe."
            icone={UsersIcon}
            acao={
              <Button size="sm" onClick={abrirCriacao}>
                <Plus className="h-4 w-4" /> Novo usuário
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Desde</TableHead>
                    <TableHead>Ativo</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usuarios.map((membro) => {
                    const souEu = membro.id === usuario?.id
                    return (
                      <TableRow
                        key={membro.id}
                        className={!membro.ativo ? 'opacity-55' : undefined}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary/10 font-display text-xs font-semibold text-primary">
                              {iniciais(membro.nome)}
                            </div>
                            <div>
                              <p className="font-medium">
                                {membro.nome}
                                {souEu && (
                                  <span className="ml-2 text-[10px] font-normal text-muted-foreground">
                                    (você)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {membro.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              membro.perfil === 'gerente' ? 'default' : 'info'
                            }
                          >
                            {membro.perfil === 'gerente' ? 'Gerente' : 'Vendedor'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {membro.criadoEm
                            ? formatarData(membro.criadoEm)
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={membro.ativo}
                              onCheckedChange={() => alternarAtivo(membro)}
                              disabled={souEu || alternando === membro.id}
                              label={`Ativar/desativar ${membro.nome}`}
                            />
                            <span className="text-[11px] text-muted-foreground">
                              {membro.ativo ? 'Ativo' : 'Inativo'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => abrirEdicao(membro)}
                              title="Editar usuário"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-border/60 md:hidden">
              {usuarios.map((membro) => {
                const souEu = membro.id === usuario?.id
                return (
                  <div
                    key={membro.id}
                    className={
                      !membro.ativo ? 'p-4 opacity-55' : 'p-4'
                    }
                  >
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary/10 font-display text-sm font-semibold text-primary">
                        {iniciais(membro.nome)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{membro.nome}</p>
                          {souEu && (
                            <span className="text-[10px] text-muted-foreground">
                              (você)
                            </span>
                          )}
                          <Badge
                            variant={
                              membro.perfil === 'gerente' ? 'default' : 'info'
                            }
                          >
                            {membro.perfil === 'gerente'
                              ? 'Gerente'
                              : 'Vendedor'}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {membro.email}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <Switch
                            checked={membro.ativo}
                            onCheckedChange={() => alternarAtivo(membro)}
                            disabled={souEu || alternando === membro.id}
                            label={`Ativar/desativar ${membro.nome}`}
                          />
                          <span className="text-[11px] text-muted-foreground">
                            {membro.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0"
                        onClick={() => abrirEdicao(membro)}
                        aria-label={`Editar ${membro.nome}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </Card>

      <Dialog open={dialogo} onOpenChange={setDialogo}>
        <DialogContent tamanho="sm">
          <DialogHeader>
            <DialogTitle>
              {editando ? 'Editar usuário' : 'Novo usuário'}
            </DialogTitle>
            <DialogDescription>
              {editando
                ? 'Altere os dados ou defina uma nova senha para o membro da equipe.'
                : 'Crie um acesso de vendedor ou gerente.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-4">
            {erro && <Alert variante="destructive">{erro}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="usuario-nome">Nome completo</Label>
              <Input
                id="usuario-nome"
                value={form.nome}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nome: e.target.value }))
                }
                placeholder="Ex.: Carla Mendes"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="usuario-email">E-mail</Label>
              <Input
                id="usuario-email"
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                placeholder="voce@perfumaria.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="usuario-senha">
                {editando ? 'Nova senha (opcional)' : 'Senha'}
              </Label>
              <Input
                id="usuario-senha"
                type="password"
                value={form.senha}
                onChange={(e) =>
                  setForm((f) => ({ ...f, senha: e.target.value }))
                }
                placeholder={
                  editando ? 'Deixe em branco para manter' : 'Mínimo 6 caracteres'
                }
                required={!editando}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="usuario-perfil">Perfil de acesso</Label>
              <Select
                id="usuario-perfil"
                value={form.perfil}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    perfil: e.target.value as Perfil,
                  }))
                }
                disabled={editando?.id === usuario?.id}
              >
                <option value="vendedor">
                  Vendedor — vê apenas as próprias vendas
                </option>
                <option value="gerente">
                  Gerente — acesso total ao sistema
                </option>
              </Select>
              {editando?.id === usuario?.id && (
                <p className="text-[10px] text-muted-foreground">
                  Você não pode alterar o seu próprio perfil.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDialogo(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvando}>
                {salvando ? 'Salvando...' : editando ? 'Salvar' : 'Criar usuário'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
