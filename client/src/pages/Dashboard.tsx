import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  HandCoins,
  Package,
  Percent,
  Receipt,
  RefreshCw,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, ApiError } from '../lib/api'
import type { DashboardData, FormaPagamento } from '../lib/types'
import {
  formatBRL,
  formatarData,
  formatarDataHora,
  formatarPercentual,
  hojeISO,
  primeiroDiaMesISO,
  rotuloForma,
} from '../lib/utils'
import { EmptyState, PageHeader, PeriodoFiltro, StatCard } from '../components/common'
import { TipoToggle, useTipo } from '../components/TipoToggle'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { Progress } from '../components/ui/progress'
import { Skeleton } from '../components/ui/skeleton'

const estiloTooltip = {
  backgroundColor: 'hsl(258 22% 8%)',
  border: '1px solid hsl(43 12% 16%)',
  borderRadius: 12,
  fontSize: 12,
  color: '#f5efe3',
  boxShadow: '0 18px 40px -20px rgba(0,0,0,0.9)',
}

const coresPagamento: Record<FormaPagamento, string> = {
  dinheiro: '#34d399',
  pix: '#38bdf8',
  cartao: '#a78bfa',
  fiado: '#fbbf24',
}

const corEixo = 'hsl(40 9% 58%)'

function compacto(valor: number): string {
  if (valor >= 1000000) return `R$ ${(valor / 1000000).toFixed(1).replace('.', ',')} mi`
  if (valor >= 1000) return `R$ ${(valor / 1000).toFixed(1).replace('.', ',')} mil`
  return `R$ ${valor.toFixed(0)}`
}

export function Dashboard() {
  const tipo = useTipo()
  const [de, setDe] = useState(primeiroDiaMesISO)
  const [ate, setAte] = useState(hojeISO)
  const [dados, setDados] = useState<DashboardData | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!de || !ate || de > ate) return
    setCarregando(true)
    setErro('')
    try {
      const resposta = await api.get<DashboardData>(
        `/dashboard?de=${de}&ate=${ate}&tipo=${tipo}`,
      )
      setDados(resposta)
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível carregar o dashboard.',
      )
    } finally {
      setCarregando(false)
    }
  }, [de, ate, tipo])

  useEffect(() => {
    carregar()
  }, [carregar])

  const totais = dados?.totais
  const margem =
    totais && totais.faturamento > 0
      ? (totais.lucro / totais.faturamento) * 100
      : 0

  const pagamentos =
    dados?.porPagamento.map((p) => ({
      ...p,
      rotulo: rotuloForma[p.forma],
      cor: coresPagamento[p.forma],
    })) ?? []

  const maxProduto = Math.max(
    1,
    ...(dados?.maisVendidos.map((p) => p.quantidade) ?? [1]),
  )

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo={tipo === 'remedio' ? 'Dashboard de remédios' : 'Dashboard'}
        descricao="A saúde do seu negócio em números: vendas, lucro, fiados e estoque."
        icone={BarChart3}
        acoes={
          <div className="flex items-center gap-2">
            <TipoToggle />
            <Button variant="outline" onClick={carregar} disabled={carregando}>
              <RefreshCw
                className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </Button>
          </div>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <PeriodoFiltro de={de} ate={ate} onChange={(novoDe, novoAte) => { setDe(novoDe); setAte(novoAte) }} />
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" />
            Comparando {formatarData(de)} a {formatarData(ate)}
          </p>
        </div>
      </Card>

      {erro && (
        <Alert variante="destructive" titulo={erro} className="mb-5">
          <Button
            variant="ghost"
            size="sm"
            onClick={carregar}
            className="mt-1 h-7 px-2 text-xs"
          >
            Tentar novamente
          </Button>
        </Alert>
      )}

      {!dados && carregando ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : dados ? (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              rotulo="Faturamento no período"
              valor={formatBRL(totais?.faturamento ?? 0)}
              detalhe={`${totais?.vendas ?? 0} venda(s) · ticket ${formatBRL(totais?.ticketMedio ?? 0)}`}
              icone={TrendingUp}
            />
            <StatCard
              rotulo="Lucro bruto"
              valor={formatBRL(totais?.lucro ?? 0)}
              detalhe={`Margem de ${formatarPercentual(margem)} (produtos)`}
              icone={Wallet}
              tom="green"
            />
            <StatCard
              rotulo="A receber de fiados"
              valor={formatBRL(totais?.aReceber.total ?? 0)}
              detalhe={
                totais?.aReceber.atrasado
                  ? `${formatBRL(totais.aReceber.atrasado)} vencido · ${totais.aReceber.parcelasVencidas} parcela(s)`
                  : 'Nenhuma parcela vencida'
              }
              icone={HandCoins}
              tom={totais?.aReceber.atrasado ? 'red' : 'gold'}
            />
            <StatCard
              rotulo="Fiados recebidos"
              valor={formatBRL(totais?.recebidoNoPeriodo ?? 0)}
              detalhe="Parcelas baixadas no período"
              icone={Receipt}
              tom="blue"
            />
            <StatCard
              rotulo="Fiados atrasados"
              valor={String(totais?.aReceber.fiadosAtrasados ?? 0)}
              detalhe={`${formatBRL(totais?.aReceber.atrasado ?? 0)} em atraso`}
              icone={AlertTriangle}
              tom={totais?.aReceber.fiadosAtrasados ? 'red' : 'green'}
            />
          </div>

          <div className="mb-5 grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Evolução do faturamento</CardTitle>
                    <CardDescription>
                      Faturamento e lucro bruto por dia
                    </CardDescription>
                  </div>
                  <Badge variant="outline">{dados.serie.length} dia(s)</Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={dados.serie}
                      margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(43 12% 16% / 0.7)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: corEixo, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tickFormatter={(valor) => compacto(Number(valor))}
                        tick={{ fill: corEixo, fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={74}
                      />
                      <Tooltip
                        contentStyle={estiloTooltip}
                        formatter={(valor) => formatBRL(Number(valor))}
                        labelFormatter={(label) => `Dia ${label}`}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                        iconType="circle"
                      />
                      <Line
                        type="monotone"
                        dataKey="total"
                        name="Faturamento"
                        stroke="#e8c766"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 4, fill: '#e8c766' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="lucro"
                        name="Lucro bruto"
                        stroke="#a78bfa"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, fill: '#a78bfa' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Formas de pagamento</CardTitle>
                <CardDescription>Faturamento por forma</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={pagamentos}
                      margin={{ top: 10, right: 4, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(43 12% 16% / 0.7)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="rotulo"
                        tick={{ fill: corEixo, fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(valor) => compacto(Number(valor))}
                        tick={{ fill: corEixo, fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                        width={60}
                      />
                      <Tooltip
                        contentStyle={estiloTooltip}
                        formatter={(valor) => formatBRL(Number(valor))}
                        cursor={{ fill: 'hsl(43 12% 16% / 0.25)' }}
                      />
                      <Bar dataKey="total" name="Total" radius={[6, 6, 0, 0]}>
                        {pagamentos.map((p) => (
                          <Cell key={p.forma} fill={p.cor} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-5 grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <CardTitle>Faturamento por vendedor</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                {dados.porVendedor.length === 0 ? (
                  <EmptyState
                    titulo="Sem vendedores"
                    descricao="Cadastre a equipe para acompanhar o desempenho."
                    icone={Users}
                  />
                ) : (
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={dados.porVendedor}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 0, bottom: 0 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis
                          type="category"
                          dataKey="nome"
                          width={110}
                          tick={{ fill: corEixo, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={estiloTooltip}
                          formatter={(valor) => formatBRL(Number(valor))}
                          cursor={{ fill: 'hsl(43 12% 16% / 0.25)' }}
                        />
                        <Bar
                          dataKey="total"
                          name="Faturamento"
                          radius={[0, 6, 6, 0]}
                          barSize={18}
                        >
                          {dados.porVendedor.map((v, i) => (
                            <Cell
                              key={v.id}
                              fill={i === 0 ? '#e8c766' : '#8a7136'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-primary" />
                    <CardTitle>Produtos mais vendidos</CardTitle>
                  </div>
                  <Badge variant="outline">por quantidade</Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                {dados.maisVendidos.length === 0 ? (
                  <EmptyState
                    titulo="Nenhuma venda no período"
                    descricao="Os produtos mais vendidos aparecem aqui."
                    icone={Package}
                  />
                ) : (
                  <div className="space-y-3.5">
                    {dados.maisVendidos.map((produto, indice) => (
                      <div key={produto.id}>
                        <div className="mb-1 flex items-end justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="w-4 text-[10px] text-muted-foreground">
                              {indice + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm">{produto.nome}</p>
                              <p className="text-[10px] text-muted-foreground">
                                {produto.marca}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-medium">
                              {produto.quantidade} un.
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatBRL(produto.total)}
                            </p>
                          </div>
                        </div>
                        <Progress
                          value={(produto.quantidade / maxProduto) * 100}
                          indicatorClassName={
                            indice === 0
                              ? 'from-amber-400 to-yellow-200'
                              : undefined
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-amber-300" />
                    <CardTitle>Estoque baixo</CardTitle>
                  </div>
                  <Link
                    to="/produtos"
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    Gerenciar <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {dados.estoqueBaixo.length === 0 ? (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4 text-sm text-emerald-200">
                    Estoque saudável — nenhum produto no mínimo.
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {dados.estoqueBaixo.slice(0, 6).map((produto) => (
                      <div
                        key={produto.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm">{produto.nome}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {produto.marca} · {produto.volumeMl} ml
                          </p>
                        </div>
                        <Badge
                          variant={
                            produto.estoque === 0 ? 'destructive' : 'warning'
                          }
                        >
                          {produto.estoque} em estoque
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-300" />
                    <CardTitle>Fiados em atraso</CardTitle>
                  </div>
                  <Link
                    to="/fiados"
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    Ver todos <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {dados.atrasados.length === 0 ? (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4 text-sm text-emerald-200">
                    Nenhum fiado atrasado. Excelente!
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {dados.atrasados.slice(0, 6).map((fiado) => (
                      <div
                        key={fiado.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm">{fiado.clienteNome}</p>
                          <p className="truncate text-[10px] text-muted-foreground">
                            {fiado.produtoNome} · {fiado.vendedorNome}
                            {fiado.proximoVencimento
                              ? ` · venceu ${formatarData(fiado.proximoVencimento)}`
                              : ''}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-medium text-red-300">
                            {formatBRL(fiado.valorVencido)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            saldo {formatBRL(fiado.saldo)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-primary" />
                  <CardTitle>Últimas vendas</CardTitle>
                </div>
                <Link
                  to="/vendas"
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  Histórico <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {dados.ultimasVendas.length === 0 ? (
                <EmptyState
                  titulo="Nenhuma venda no período"
                  descricao="Quando houver vendas, elas aparecem aqui."
                  icone={Receipt}
                />
              ) : (
                <div className="divide-y divide-border/50">
                  {dados.ultimasVendas.map((venda) => (
                    <div
                      key={venda.id}
                      className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm">
                          {venda.produtoNome}{' '}
                          <span className="text-muted-foreground">
                            · {venda.quantidade}x
                          </span>
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {venda.vendedorNome} ·{' '}
                          {formatarDataHora(venda.dataVenda)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge
                          variant="outline"
                          className="text-[10px]"
                        >
                          {rotuloForma[venda.formaPagamento]}
                        </Badge>
                        <p className="font-display text-lg font-semibold">
                          {formatBRL(venda.valorTotal)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
