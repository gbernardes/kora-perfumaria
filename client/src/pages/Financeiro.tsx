import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Download,
  Landmark,
  Package,
  Percent,
  PiggyBank,
  Pill,
  Plus,
  Printer,
  Receipt,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { api, ApiError, baixarArquivo } from '../lib/api'
import type {
  Despesa,
  FinanceiroData,
  ResumoFinanceiro,
  TipoDespesa,
  TipoModulo,
} from '../lib/types'
import {
  formatBRL,
  formatarData,
  formatarPercentual,
  hojeISO,
  primeiroDiaMesISO,
} from '../lib/utils'
import {
  EmptyState,
  PageHeader,
  PeriodoFiltro,
  StatCard,
} from '../components/common'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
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

const categorias = [
  { valor: 'aluguel', rotulo: 'Aluguel' },
  { valor: 'energia', rotulo: 'Energia' },
  { valor: 'agua', rotulo: 'Água' },
  { valor: 'internet', rotulo: 'Internet' },
  { valor: 'salario', rotulo: 'Salário' },
  { valor: 'compra', rotulo: 'Compra de mercadoria' },
  { valor: 'marketing', rotulo: 'Marketing' },
  { valor: 'imposto', rotulo: 'Imposto' },
  { valor: 'outros', rotulo: 'Outros' },
]

const rotuloCategoria = (valor: string) =>
  categorias.find((c) => c.valor === valor)?.rotulo ?? valor

const rotuloTipo = (tipo: TipoDespesa) =>
  tipo === 'perfume' ? 'Perfumes' : tipo === 'remedio' ? 'Remédios' : 'Geral'

interface FormDespesa {
  descricao: string
  categoria: string
  tipo: TipoDespesa
  valor: string
  data: string
}

const formVazio: FormDespesa = {
  descricao: '',
  categoria: 'outros',
  tipo: 'geral',
  valor: '',
  data: hojeISO(),
}

function numero(valor: string): number {
  const n = Number(valor.replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

function BlocoModulo({
  titulo,
  tipo,
  resumo,
}: {
  titulo: string
  tipo: TipoModulo
  resumo: ResumoFinanceiro
}) {
  const Icone = tipo === 'remedio' ? Pill : Sparkles
  const gastos = resumo.custoVendido + resumo.despesas

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <Icone className="h-[18px] w-[18px]" />
            </span>
            <CardTitle>{titulo}</CardTitle>
          </div>
          <Badge variant="outline">{resumo.vendas} venda(s)</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-secondary/25 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Faturamento
            </p>
            <p className="mt-1 font-display text-xl font-semibold">
              {formatBRL(resumo.faturamento)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-secondary/25 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Gastos (custo + despesas)
            </p>
            <p className="mt-1 font-display text-xl font-semibold text-red-300">
              {formatBRL(gastos)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Lucro líquido
            </p>
            <p className="mt-1 font-display text-xl font-semibold text-emerald-300">
              {formatBRL(resumo.lucroLiquido)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-secondary/25 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Margem líquida
            </p>
            <p className="mt-1 font-display text-xl font-semibold">
              {formatarPercentual(resumo.margemLiquida)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground sm:grid-cols-3">
          <span>
            Custo vendido: <strong className="text-foreground">{formatBRL(resumo.custoVendido)}</strong>
          </span>
          <span>
            Despesas: <strong className="text-foreground">{formatBRL(resumo.despesas)}</strong>
          </span>
          <span>
            Lucro bruto: <strong className="text-foreground">{formatBRL(resumo.lucroBruto)}</strong>
          </span>
          <span>
            Capital em estoque:{' '}
            <strong className="text-foreground">{formatBRL(resumo.estoqueCusto)}</strong>
          </span>
          <span>
            Fiados a receber:{' '}
            <strong className="text-foreground">{formatBRL(resumo.fiadosAReceber)}</strong>
          </span>
          <span>
            Ticket médio:{' '}
            <strong className="text-foreground">{formatBRL(resumo.ticketMedio)}</strong>
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

export function Financeiro() {
  const { notificar } = useToast()
  const [de, setDe] = useState(primeiroDiaMesISO)
  const [ate, setAte] = useState(hojeISO)
  const [dados, setDados] = useState<FinanceiroData | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [baixando, setBaixando] = useState(false)

  const [dialogo, setDialogo] = useState(false)
  const [form, setForm] = useState<FormDespesa>(formVazio)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [excluindo, setExcluindo] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    if (!de || !ate || de > ate) return
    setCarregando(true)
    setErro('')
    try {
      const resposta = await api.get<FinanceiroData>(
        `/relatorios/financeiro?de=${de}&ate=${ate}`,
      )
      setDados(resposta)
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível carregar o relatório financeiro.',
      )
    } finally {
      setCarregando(false)
    }
  }, [de, ate])

  useEffect(() => {
    carregar()
  }, [carregar])

  const abrirDespesa = () => {
    setForm({ ...formVazio, data: hojeISO() })
    setErroForm('')
    setDialogo(true)
  }

  const salvarDespesa = async (evento: FormEvent) => {
    evento.preventDefault()
    setErroForm('')
    if (form.descricao.trim().length < 2) {
      setErroForm('Informe a descrição da despesa.')
      return
    }
    if (numero(form.valor) <= 0) {
      setErroForm('Informe um valor maior que zero.')
      return
    }

    setSalvando(true)
    try {
      await api.post('/despesas', {
        descricao: form.descricao.trim(),
        categoria: form.categoria,
        tipo: form.tipo,
        valor: numero(form.valor),
        data: form.data,
      })
      notificar({ titulo: 'Despesa lançada com sucesso.' })
      setDialogo(false)
      await carregar()
    } catch (e) {
      setErroForm(
        e instanceof ApiError ? e.message : 'Não foi possível lançar a despesa.',
      )
    } finally {
      setSalvando(false)
    }
  }

  const removerDespesa = async (despesa: Despesa) => {
    setExcluindo(despesa.id)
    try {
      await api.delete(`/despesas/${despesa.id}`)
      notificar({ titulo: 'Despesa removida.' })
      await carregar()
    } catch (e) {
      notificar({
        titulo: 'Não foi possível remover',
        descricao: e instanceof ApiError ? e.message : undefined,
        variante: 'error',
      })
    } finally {
      setExcluindo(null)
    }
  }

  const exportar = async () => {
    setBaixando(true)
    try {
      await baixarArquivo(
        `/relatorios/financeiro.csv?de=${de}&ate=${ate}`,
      )
      notificar({ titulo: 'Relatório financeiro exportado.' })
    } catch (e) {
      notificar({
        titulo: 'Falha ao exportar',
        descricao: e instanceof ApiError ? e.message : undefined,
        variante: 'error',
      })
    } finally {
      setBaixando(false)
    }
  }

  const total = dados?.total
  const gastosTotais = total ? total.custoVendido + total.despesas : 0

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo="Relatório financeiro"
        descricao="Lucro, gastos e resultado de perfumes e remédios. Visão exclusiva do gerente."
        icone={Landmark}
        acoes={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Imprimir
            </Button>
            <Button variant="outline" onClick={exportar} disabled={baixando}>
              <Download className="h-4 w-4" />
              {baixando ? 'Exportando...' : 'Exportar CSV'}
            </Button>
            <Button onClick={abrirDespesa}>
              <Plus className="h-4 w-4" /> Nova despesa
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <PeriodoFiltro
          de={de}
          ate={ate}
          onChange={(novoDe, novoAte) => {
            setDe(novoDe)
            setAte(novoAte)
          }}
        />
      </Card>

      {erro && (
        <Alert variante="destructive" className="mb-5">
          {erro}
        </Alert>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          rotulo="Faturamento total"
          valor={formatBRL(total?.faturamento ?? 0)}
          detalhe={`${total?.vendas ?? 0} venda(s) · ${total?.unidades ?? 0} un.`}
          icone={Receipt}
          carregando={carregando}
        />
        <StatCard
          rotulo="Gastos totais"
          valor={formatBRL(gastosTotais)}
          detalhe="Custo vendido + despesas"
          icone={TrendingDown}
          tom="red"
          carregando={carregando}
        />
        <StatCard
          rotulo="Lucro líquido"
          valor={formatBRL(total?.lucroLiquido ?? 0)}
          detalhe={`Bruto ${formatBRL(total?.lucroBruto ?? 0)}`}
          icone={TrendingUp}
          tom="green"
          carregando={carregando}
        />
        <StatCard
          rotulo="Margem líquida"
          valor={formatarPercentual(total?.margemLiquida ?? 0)}
          detalhe={`Capital em estoque ${formatBRL(total?.estoqueCusto ?? 0)}`}
          icone={Percent}
          tom="purple"
          carregando={carregando}
        />
      </div>

      {carregando || !dados ? (
        <div className="mb-5 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <BlocoModulo
              titulo="Perfumes"
              tipo="perfume"
              resumo={dados.modulos.perfume}
            />
            <BlocoModulo
              titulo="Remédios"
              tipo="remedio"
              resumo={dados.modulos.remedio}
            />
          </div>

          <Card className="mb-5 overflow-hidden">
            <CardHeader>
              <CardTitle>Comparativo por módulo</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Módulo</TableHead>
                    <TableHead className="text-right">Faturamento</TableHead>
                    <TableHead className="text-right">Custo vendido</TableHead>
                    <TableHead className="text-right">Despesas</TableHead>
                    <TableHead className="text-right">Lucro bruto</TableHead>
                    <TableHead className="text-right">Lucro líquido</TableHead>
                    <TableHead className="text-right">Margem</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(['perfume', 'remedio'] as const).map((chave) => {
                    const r = dados.modulos[chave]
                    return (
                      <TableRow key={chave}>
                        <TableCell className="font-medium">
                          {chave === 'perfume' ? 'Perfumes' : 'Remédios'}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(r.faturamento)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatBRL(r.custoVendido)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatBRL(r.despesas)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(r.lucroBruto)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-emerald-300">
                          {formatBRL(r.lucroLiquido)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatarPercentual(r.margemLiquida)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  <TableRow>
                    <TableCell className="font-medium">
                      Despesas gerais
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      —
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      —
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatBRL(dados.despesasGerais)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      —
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      —
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      —
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-secondary/20">
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatBRL(dados.total.faturamento)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatBRL(dados.total.custoVendido)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatBRL(dados.total.despesas)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatBRL(dados.total.lucroBruto)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-300">
                      {formatBRL(dados.total.lucroLiquido)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatarPercentual(dados.total.margemLiquida)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Gastos lançados</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Despesas do período · {formatBRL(dados.total.despesas)}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={abrirDespesa}>
                    <Plus className="h-3.5 w-3.5" /> Lançar
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {dados.despesas.length === 0 ? (
                  <EmptyState
                    titulo="Nenhuma despesa lançada"
                    descricao="Lance aluguel, energia, compras e outros gastos para calcular o lucro líquido."
                    icone={Wallet}
                    acao={
                      <Button size="sm" onClick={abrirDespesa}>
                        <Plus className="h-4 w-4" /> Nova despesa
                      </Button>
                    }
                  />
                ) : (
                  <div className="max-h-80 divide-y divide-border/60 overflow-y-auto">
                    {dados.despesas.map((despesa) => (
                      <div
                        key={despesa.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {despesa.descricao}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatarData(despesa.data)} ·{' '}
                            {rotuloCategoria(despesa.categoria)} ·{' '}
                            {rotuloTipo(despesa.tipo)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-medium text-red-300">
                            {formatBRL(despesa.valor)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-red-300"
                            disabled={excluindo === despesa.id}
                            onClick={() => removerDespesa(despesa)}
                            title="Remover despesa"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estoque e a receber</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Capital parado e fiados em aberto por módulo.
                </p>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Módulo</TableHead>
                      <TableHead className="text-center">Unidades</TableHead>
                      <TableHead className="text-right">Custo</TableHead>
                      <TableHead className="text-right">Venda potencial</TableHead>
                      <TableHead className="text-right">Fiados</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(['perfume', 'remedio'] as const).map((chave) => {
                      const r = dados.modulos[chave]
                      return (
                        <TableRow key={chave}>
                          <TableCell className="font-medium">
                            {chave === 'perfume' ? 'Perfumes' : 'Remédios'}
                          </TableCell>
                          <TableCell className="text-center">
                            {r.estoqueUnidades}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(r.estoqueCusto)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(r.estoqueVenda)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(r.fiadosAReceber)}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          <Card className="print-card">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-primary" />
                <CardTitle>Detalhamento por produto</CardTitle>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Vendas do período e posição atual de estoque.
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              {dados.produtos.length === 0 ? (
                <EmptyState
                  titulo="Nenhum produto encontrado"
                  descricao="Cadastre produtos ou ajuste o período."
                  icone={Package}
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Produto</TableHead>
                      <TableHead className="text-center">Unid.</TableHead>
                      <TableHead className="text-right">Faturamento</TableHead>
                      <TableHead className="text-right">Custo</TableHead>
                      <TableHead className="text-right">Lucro</TableHead>
                      <TableHead className="text-right">Margem</TableHead>
                      <TableHead className="text-center">Estoque</TableHead>
                      <TableHead className="text-right">Custo estoque</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dados.produtos.map((produto) => (
                      <TableRow
                        key={produto.id}
                        className={!produto.ativo ? 'opacity-55' : undefined}
                      >
                        <TableCell>
                          <Badge
                            variant={
                              produto.tipo === 'remedio'
                                ? 'purple'
                                : 'outline'
                            }
                          >
                            {produto.tipo === 'remedio' ? (
                              <>
                                <Pill className="h-3 w-3" /> Remédio
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3 w-3" /> Perfume
                              </>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{produto.nome}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {produto.marca}
                            {!produto.ativo ? ' · inativo' : ''}
                          </p>
                        </TableCell>
                        <TableCell className="text-center">
                          {produto.quantidade}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(produto.faturamento)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatBRL(produto.custo)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-emerald-300">
                          {formatBRL(produto.lucro)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatarPercentual(produto.margem)}
                        </TableCell>
                        <TableCell className="text-center">
                          {produto.estoque}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(produto.estoqueCusto)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50">
        <span className="flex items-center gap-1">
          <PiggyBank className="h-3 w-3" /> Lucro = faturamento − custo − despesas
        </span>
        <span>·</span>
        <span>Período {de} a {ate}</span>
      </div>

      <Dialog open={dialogo} onOpenChange={setDialogo}>
        <DialogContent tamanho="md">
          <DialogHeader>
            <DialogTitle>Nova despesa</DialogTitle>
            <DialogDescription>
              Registre um gasto para calcular o lucro líquido de perfumes e
              remédios.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvarDespesa} className="space-y-4">
            {erroForm && <Alert variante="destructive">{erroForm}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="despesa-descricao">Descrição</Label>
              <Input
                id="despesa-descricao"
                value={form.descricao}
                onChange={(e) =>
                  setForm((f) => ({ ...f, descricao: e.target.value }))
                }
                placeholder="Ex.: Aluguel da loja"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="despesa-valor">Valor (R$)</Label>
                <Input
                  id="despesa-valor"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.valor}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, valor: e.target.value }))
                  }
                  placeholder="0,00"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="despesa-data">Data</Label>
                <Input
                  id="despesa-data"
                  type="date"
                  value={form.data}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, data: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="despesa-categoria">Categoria</Label>
                <Select
                  id="despesa-categoria"
                  value={form.categoria}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, categoria: e.target.value }))
                  }
                >
                  {categorias.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="despesa-tipo">Módulo</Label>
                <Select
                  id="despesa-tipo"
                  value={form.tipo}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      tipo: e.target.value as TipoDespesa,
                    }))
                  }
                >
                  <option value="geral">Geral (ambos)</option>
                  <option value="perfume">Perfumes</option>
                  <option value="remedio">Remédios</option>
                </Select>
              </div>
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
                {salvando ? 'Lançando...' : 'Lançar despesa'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
