import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Boxes,
  CircleDollarSign,
  Layers,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { Genero, Produto } from '../lib/types'
import { cn, formatBRL, formatarPercentual } from '../lib/utils'
import { EmptyState, PageHeader, StatCard } from '../components/common'
import { TipoToggle, useTipo } from '../components/TipoToggle'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { useToast } from '../components/ui/toast'

interface FormProduto {
  nome: string
  marca: string
  volumeMl: string
  genero: Genero
  precoCusto: string
  precoVenda: string
  estoque: string
  estoqueMinimo: string
}

const formVazio: FormProduto = {
  nome: '',
  marca: '',
  volumeMl: '100',
  genero: 'unissex',
  precoCusto: '',
  precoVenda: '',
  estoque: '0',
  estoqueMinimo: '3',
}

function numero(valor: string): number {
  const n = Number(valor.replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export function Produtos() {
  const tipo = useTipo()
  const remedio = tipo === 'remedio'
  const { notificar } = useToast()
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [mostrarInativos, setMostrarInativos] = useState(false)

  const [dialogo, setDialogo] = useState(false)
  const [editando, setEditando] = useState<Produto | null>(null)
  const [form, setForm] = useState<FormProduto>(formVazio)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [reporProduto, setReporProduto] = useState<Produto | null>(null)
  const [reporQtd, setReporQtd] = useState('1')
  const [reporOperacao, setReporOperacao] = useState<'repor' | 'ajustar'>('repor')
  const [erroRepor, setErroRepor] = useState('')
  const [salvandoEstoque, setSalvandoEstoque] = useState(false)

  const [excluirProduto, setExcluirProduto] = useState<Produto | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCarregando(true)
      try {
        const params = new URLSearchParams({ tipo })
        if (mostrarInativos) params.set('incluirInativos', '1')
        if (buscaAplicada) params.set('busca', buscaAplicada)
        const dados = await api.get<{ produtos: Produto[] }>(
          `/produtos?${params}`,
        )
        setProdutos(dados.produtos)
      } catch (erro) {
        notificar({
          titulo: 'Não foi possível carregar os produtos',
          descricao: erro instanceof ApiError ? erro.message : undefined,
          variante: 'error',
        })
      } finally {
        if (!silencioso) setCarregando(false)
      }
    },
    [mostrarInativos, buscaAplicada, notificar, tipo],
  )

  useEffect(() => {
    carregar()
  }, [carregar])

  const ativos = useMemo(() => produtos.filter((p) => p.ativo), [produtos])

  const totais = useMemo(() => {
    const unidades = ativos.reduce((soma, p) => soma + p.estoque, 0)
    const valorCusto = ativos.reduce(
      (soma, p) => soma + p.estoque * (p.precoCusto ?? 0),
      0,
    )
    const baixos = ativos.filter((p) => p.estoque <= p.estoqueMinimo)
    return { unidades, valorCusto, baixos }
  }, [ativos])

  const abrirCriacao = () => {
    setEditando(null)
    setForm(formVazio)
    setErroForm('')
    setDialogo(true)
  }

  const abrirEdicao = (produto: Produto) => {
    setEditando(produto)
    setForm({
      nome: produto.nome,
      marca: produto.marca,
      volumeMl: String(produto.volumeMl),
      genero: produto.genero,
      precoCusto: String(produto.precoCusto ?? ''),
      precoVenda: String(produto.precoVenda),
      estoque: String(produto.estoque),
      estoqueMinimo: String(produto.estoqueMinimo),
    })
    setErroForm('')
    setDialogo(true)
  }

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErroForm('')

    if (form.nome.trim().length < 2) {
      setErroForm(remedio ? 'Informe o nome do remédio.' : 'Informe o nome do perfume.')
      return
    }
    if (!form.marca.trim()) {
      setErroForm('Informe a marca.')
      return
    }
    if (numero(form.volumeMl) <= 0) {
      setErroForm('Informe o volume em ml.')
      return
    }
    if (numero(form.precoCusto) < 0 || numero(form.precoVenda) < 0) {
      setErroForm('Os preços não podem ser negativos.')
      return
    }
    if (numero(form.estoque) < 0 || numero(form.estoqueMinimo) < 0) {
      setErroForm('O estoque não pode ser negativo.')
      return
    }

    const corpo = {
      nome: form.nome.trim(),
      marca: form.marca.trim(),
      volumeMl: Math.floor(numero(form.volumeMl)),
      genero: form.genero,
      precoCusto: numero(form.precoCusto),
      precoVenda: numero(form.precoVenda),
      estoque: Math.floor(numero(form.estoque)),
      estoqueMinimo: Math.floor(numero(form.estoqueMinimo)),
      tipo,
    }

    setSalvando(true)
    try {
      const resposta = editando
        ? await api.put<{ produto: Produto; mensagem: string }>(
            `/produtos/${editando.id}`,
            corpo,
          )
        : await api.post<{ produto: Produto; mensagem: string }>(
            '/produtos',
            corpo,
          )
      notificar({ titulo: resposta.mensagem })
      setDialogo(false)
      await carregar(true)
    } catch (erro) {
      setErroForm(
        erro instanceof ApiError
          ? erro.message
          : `Não foi possível salvar o ${remedio ? 'remédio' : 'produto'}.`,
      )
    } finally {
      setSalvando(false)
    }
  }

  const abrirRepor = (produto: Produto) => {
    setReporProduto(produto)
    setReporQtd('1')
    setReporOperacao('repor')
    setErroRepor('')
  }

  const salvarEstoque = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!reporProduto) return
    const quantidade = Math.floor(numero(reporQtd))
    if (quantidade < 0 || (reporOperacao === 'repor' && quantidade === 0)) {
      setErroRepor('Informe uma quantidade válida.')
      return
    }
    setSalvandoEstoque(true)
    setErroRepor('')
    try {
      const resposta = await api.patch<{ produto: Produto; mensagem: string }>(
        `/produtos/${reporProduto.id}/estoque`,
        { quantidade, operacao: reporOperacao },
      )
      notificar({ titulo: resposta.mensagem })
      setReporProduto(null)
      await carregar(true)
    } catch (erro) {
      setErroRepor(
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível atualizar o estoque.',
      )
    } finally {
      setSalvandoEstoque(false)
    }
  }

  const excluir = async () => {
    if (!excluirProduto) return
    setExcluindo(true)
    try {
      const resposta = await api.delete<{ mensagem: string }>(
        `/produtos/${excluirProduto.id}`,
      )
      notificar({ titulo: resposta.mensagem })
      setExcluirProduto(null)
      await carregar(true)
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível excluir',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setExcluindo(false)
    }
  }

  const reativar = async (produto: Produto) => {
    try {
      const resposta = await api.patch<{ mensagem: string }>(
        `/produtos/${produto.id}/reativar`,
      )
      notificar({ titulo: resposta.mensagem })
      await carregar(true)
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível reativar',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    }
  }

  const margem = useMemo(() => {
    const custo = numero(form.precoCusto)
    const venda = numero(form.precoVenda)
    if (!venda) return 0
    return ((venda - custo) / venda) * 100
  }, [form.precoCusto, form.precoVenda])

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo={remedio ? 'Estoque de remédios' : 'Produtos'}
        descricao={
          remedio
            ? 'Estoque separado de remédios: cadastro, preços, mínimo e reposição.'
            : 'Cadastro, preços, estoque mínimo e reposição do catálogo.'
        }
        icone={Package}
        acoes={
          <div className="flex items-center gap-2">
            <TipoToggle />
            <Button onClick={abrirCriacao}>
              <Plus className="h-4 w-4" />{' '}
              {remedio ? 'Novo remédio' : 'Novo produto'}
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          rotulo={remedio ? 'Remédios ativos' : 'Produtos ativos'}
          valor={String(ativos.length)}
          detalhe={`${produtos.length} no total`}
          icone={Package}
          carregando={carregando}
        />
        <StatCard
          rotulo="Unidades em estoque"
          valor={String(totais.unidades)}
          detalhe="Soma dos ativos"
          icone={Boxes}
          tom="purple"
          carregando={carregando}
        />
        <StatCard
          rotulo="Valor do estoque (custo)"
          valor={formatBRL(totais.valorCusto)}
          detalhe="Capital investido"
          icone={Wallet}
          tom="green"
          carregando={carregando}
        />
        <StatCard
          rotulo="Estoque baixo"
          valor={String(totais.baixos.length)}
          detalhe="No ou abaixo do mínimo"
          icone={TriangleAlert}
          tom={totais.baixos.length ? 'red' : 'green'}
          carregando={carregando}
        />
      </div>

      {totais.baixos.length > 0 && (
        <Alert
          variante="warning"
          titulo={`${totais.baixos.length} ${
            remedio ? 'remédio(s)' : 'produto(s)'
          } com estoque baixo`}
          className="mb-5"
        >
          {totais.baixos
            .slice(0, 4)
            .map((p) => `${p.nome} (${p.estoque} un.)`)
            .join(' · ')}
          {totais.baixos.length > 4 ? ' · ...' : ''}
        </Alert>
      )}

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            className="flex flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setBuscaAplicada(busca.trim())
            }}
          >
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome ou marca..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9">
              Buscar
            </Button>
            {buscaAplicada && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={() => {
                  setBusca('')
                  setBuscaAplicada('')
                }}
              >
                Limpar
              </Button>
            )}
          </form>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => setMostrarInativos(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-amber-500"
            />
            Mostrar inativos
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {carregando ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : produtos.length === 0 ? (
          <EmptyState
            titulo={
              remedio ? 'Nenhum remédio cadastrado' : 'Nenhum produto encontrado'
            }
            descricao={
              remedio
                ? 'Cadastre o primeiro remédio neste estoque separado.'
                : 'Cadastre o primeiro perfume ou ajuste os filtros de busca.'
            }
            icone={Package}
            acao={
              <Button onClick={abrirCriacao} size="sm">
                <Plus className="h-4 w-4" />{' '}
                {remedio ? 'Cadastrar remédio' : 'Cadastrar produto'}
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{remedio ? 'Remédio' : 'Produto'}</TableHead>
                    <TableHead className="text-right">Custo</TableHead>
                    <TableHead className="text-right">Venda</TableHead>
                    <TableHead className="text-right">Margem</TableHead>
                    <TableHead className="text-center">Estoque</TableHead>
                    <TableHead className="text-center">Mínimo</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {produtos.map((produto) => {
                    const baixo = produto.estoque <= produto.estoqueMinimo
                    return (
                      <TableRow
                        key={produto.id}
                        className={cn(!produto.ativo && 'opacity-50')}
                      >
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">{produto.nome}</p>
                            {!produto.ativo && (
                              <Badge variant="outline">Inativo</Badge>
                            )}
                            {baixo && produto.ativo && (
                              <Badge variant="warning">Baixo</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {produto.marca} · {produto.volumeMl} ml ·{' '}
                            {produto.genero}
                          </p>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatBRL(produto.precoCusto ?? 0)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-primary">
                          {formatBRL(produto.precoVenda)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-emerald-300/90">
                          {formatarPercentual(produto.margemPercentual ?? 0)}
                        </TableCell>
                        <TableCell className="text-center">
                          <span
                            className={cn(
                              'inline-flex min-w-8 justify-center rounded-md px-2 py-0.5 text-xs font-medium',
                              baixo
                                ? 'bg-amber-500/10 text-amber-300'
                                : 'bg-secondary text-foreground',
                            )}
                          >
                            {produto.estoque}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-xs text-muted-foreground">
                          {produto.estoqueMinimo}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => abrirRepor(produto)}
                              title="Repor estoque"
                            >
                              <PackagePlus className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => abrirEdicao(produto)}
                              title="Editar produto"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {produto.ativo ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 hover:text-red-300"
                                onClick={() => setExcluirProduto(produto)}
                                title="Excluir/desativar"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => reativar(produto)}
                                title="Reativar produto"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-border/60 md:hidden">
              {produtos.map((produto) => {
                const baixo = produto.estoque <= produto.estoqueMinimo
                return (
                  <div
                    key={produto.id}
                    className={cn('p-4', !produto.ativo && 'opacity-55')}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-medium">{produto.nome}</p>
                          {!produto.ativo && (
                            <Badge variant="outline">Inativo</Badge>
                          )}
                          {baixo && produto.ativo && (
                            <Badge variant="warning">Baixo</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {produto.marca} · {produto.volumeMl} ml ·{' '}
                          {produto.genero}
                        </p>
                      </div>
                      <p className="shrink-0 font-display text-lg font-semibold text-primary">
                        {formatBRL(produto.precoVenda)}
                      </p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Custo: {formatBRL(produto.precoCusto ?? 0)}</span>
                      <span>
                        Margem: {formatarPercentual(produto.margemPercentual ?? 0)}
                      </span>
                      <span
                        className={cn(
                          baixo && 'font-medium text-amber-300',
                        )}
                      >
                        Estoque: {produto.estoque} (mín. {produto.estoqueMinimo})
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => abrirRepor(produto)}
                      >
                        <PackagePlus className="h-3.5 w-3.5" /> Repor
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => abrirEdicao(produto)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Editar
                      </Button>
                      {produto.ativo ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hover:text-red-300"
                          onClick={() => setExcluirProduto(produto)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => reativar(produto)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reativar
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </Card>

      {/* Dialog cadastro/edição */}
      <Dialog open={dialogo} onOpenChange={setDialogo}>
        <DialogContent tamanho="lg">
          <DialogHeader>
            <DialogTitle>
              {editando
                ? remedio
                  ? 'Editar remédio'
                  : 'Editar produto'
                : remedio
                  ? 'Novo remédio'
                  : 'Novo produto'}
            </DialogTitle>
            <DialogDescription>
              Preços de custo são visíveis apenas para o gerente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-4">
            {erroForm && <Alert variante="destructive">{erroForm}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="nome-produto">
                  {remedio ? 'Nome do remédio' : 'Nome do perfume'}
                </Label>
                <Input
                  id="nome-produto"
                  value={form.nome}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nome: e.target.value }))
                  }
                  placeholder={remedio ? 'Ex.: Dipirona 500mg' : 'Ex.: Noir Absolu'}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="marca-produto">
                  {remedio ? 'Laboratório / marca' : 'Marca'}
                </Label>
                <Input
                  id="marca-produto"
                  value={form.marca}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, marca: e.target.value }))
                  }
                  placeholder={remedio ? 'Ex.: Medley' : 'Ex.: Maison Élan'}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="volume-produto">Volume (ml)</Label>
                <Input
                  id="volume-produto"
                  type="number"
                  min={1}
                  value={form.volumeMl}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, volumeMl: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="genero-produto">Gênero</Label>
                <Select
                  id="genero-produto"
                  value={form.genero}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      genero: e.target.value as Genero,
                    }))
                  }
                >
                  <option value="masculino">Masculino</option>
                  <option value="feminino">Feminino</option>
                  <option value="unissex">Unissex</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="estoque-produto">Estoque atual</Label>
                <Input
                  id="estoque-produto"
                  type="number"
                  min={0}
                  value={form.estoque}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, estoque: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="custo-produto">Preço de custo (R$)</Label>
                <Input
                  id="custo-produto"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.precoCusto}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, precoCusto: e.target.value }))
                  }
                  placeholder="0,00"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="venda-produto">Preço de venda (R$)</Label>
                <Input
                  id="venda-produto"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.precoVenda}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, precoVenda: e.target.value }))
                  }
                  placeholder="0,00"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minimo-produto">Estoque mínimo</Label>
                <Input
                  id="minimo-produto"
                  type="number"
                  min={0}
                  value={form.estoqueMinimo}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, estoqueMinimo: e.target.value }))
                  }
                  required
                />
                <p className="text-[10px] text-muted-foreground">
                  Alerta quando o estoque chegar a este valor.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/25 px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CircleDollarSign className="h-4 w-4 text-primary" />
                Margem estimada
              </div>
              <p
                className={cn(
                  'font-display text-xl font-semibold',
                  margem >= 0 ? 'text-emerald-300' : 'text-red-300',
                )}
              >
                {formatarPercentual(margem)}
              </p>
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
                {salvando
                  ? 'Salvando...'
                  : editando
                    ? 'Salvar alterações'
                    : 'Cadastrar produto'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog reposição */}
      <Dialog
        open={!!reporProduto}
        onOpenChange={(aberto) => !aberto && setReporProduto(null)}
      >
        <DialogContent tamanho="sm">
          <DialogHeader>
            <DialogTitle>Movimentar estoque</DialogTitle>
            <DialogDescription>
              {reporProduto?.nome} · estoque atual {reporProduto?.estoque} un.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvarEstoque} className="space-y-4">
            {erroRepor && <Alert variante="destructive">{erroRepor}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="operacao-estoque">Operação</Label>
              <Select
                id="operacao-estoque"
                value={reporOperacao}
                onChange={(e) =>
                  setReporOperacao(e.target.value as 'repor' | 'ajustar')
                }
              >
                <option value="repor">Repor (somar ao estoque)</option>
                <option value="ajustar">Ajustar (definir valor exato)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qtd-estoque">
                {reporOperacao === 'repor' ? 'Quantidade a repor' : 'Novo estoque'}
              </Label>
              <Input
                id="qtd-estoque"
                type="number"
                min={reporOperacao === 'repor' ? 1 : 0}
                value={reporQtd}
                onChange={(e) => setReporQtd(e.target.value)}
                autoFocus
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReporProduto(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvandoEstoque}>
                {salvandoEstoque ? 'Salvando...' : 'Confirmar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog exclusão */}
      <Dialog
        open={!!excluirProduto}
        onOpenChange={(aberto) => !aberto && setExcluirProduto(null)}
      >
        <DialogContent tamanho="sm">
          <DialogHeader>
            <DialogTitle>Excluir produto?</DialogTitle>
            <DialogDescription>
              {excluirProduto?.nome}. Se o produto já tiver vendas, ele será
              desativado para preservar o histórico financeiro — nunca é apagado
              com vendas vinculadas.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-xs text-amber-100">
            <Layers className="h-4 w-4 shrink-0" />
            Produtos inativos não aparecem para os vendedores, mas continuam nos
            relatórios.
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setExcluirProduto(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={excluir}
              disabled={excluindo}
            >
              <Trash2 className="h-4 w-4" />
              {excluindo ? 'Excluindo...' : 'Confirmar exclusão'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
