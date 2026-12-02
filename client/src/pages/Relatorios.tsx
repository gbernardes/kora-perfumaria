import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Download,
  FileSpreadsheet,
  HandCoins,
  Package,
  Printer,
  Receipt,
  Search,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { api, ApiError, baixarArquivo } from '../lib/api'
import type { Fiado, Produto } from '../lib/types'
import {
  formatBRL,
  formatarData,
  hojeISO,
  primeiroDiaMesISO,
} from '../lib/utils'
import { EmptyState, PageHeader, PeriodoFiltro } from '../components/common'
import { TipoToggle, useTipo } from '../components/TipoToggle'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { Input } from '../components/ui/input'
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

interface ClienteFiado {
  chave: string
  nome: string
  quantidade: number
  valorOriginal: number
  valorTotal: number
  pago: number
  saldo: number
  atrasados: number
}

export function Relatorios() {
  const tipo = useTipo()
  const { notificar } = useToast()
  const [de, setDe] = useState(primeiroDiaMesISO)
  const [ate, setAte] = useState(hojeISO)
  const [fiados, setFiados] = useState<Fiado[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [baixando, setBaixando] = useState<string | null>(null)
  const [buscaCliente, setBuscaCliente] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const [resFiados, resProdutos] = await Promise.all([
        api.get<{ fiados: Fiado[] }>(`/fiados?tipo=${tipo}`),
        api.get<{ produtos: Produto[] }>(
          `/produtos?incluirInativos=1&tipo=${tipo}`,
        ),
      ])
      setFiados(resFiados.fiados)
      setProdutos(resProdutos.produtos)
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível carregar os relatórios',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setCarregando(false)
    }
  }, [notificar, tipo])

  useEffect(() => {
    carregar()
  }, [carregar])

  const exportar = async (chave: string, caminho: string) => {
    setBaixando(chave)
    try {
      await baixarArquivo(caminho)
      notificar({ titulo: 'Relatório exportado com sucesso.' })
    } catch (erro) {
      notificar({
        titulo: 'Falha ao exportar',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setBaixando(null)
    }
  }

  const clientes = useMemo<ClienteFiado[]>(() => {
    const mapa = new Map<string, ClienteFiado>()
    for (const fiado of fiados) {
      const chave = fiado.clienteNome.toLowerCase().trim()
      const atual = mapa.get(chave) ?? {
        chave,
        nome: fiado.clienteNome,
        quantidade: 0,
        valorOriginal: 0,
        valorTotal: 0,
        pago: 0,
        saldo: 0,
        atrasados: 0,
      }
      atual.quantidade++
      atual.valorOriginal += fiado.valorOriginal
      atual.valorTotal += fiado.valorComJuros
      atual.pago += fiado.totalPago
      atual.saldo += fiado.saldo
      if (fiado.status === 'atrasado') atual.atrasados++
      mapa.set(chave, atual)
    }
    return [...mapa.values()].sort((a, b) => b.saldo - a.saldo)
  }, [fiados])

  const clientesFiltrados = useMemo(() => {
    const termo = buscaCliente.trim().toLowerCase()
    if (!termo) return clientes
    return clientes.filter((c) => c.nome.toLowerCase().includes(termo))
  }, [clientes, buscaCliente])

  const totalSaldo = clientes.reduce((soma, c) => soma + c.saldo, 0)
  const produtosBaixos = produtos.filter(
    (p) => p.ativo && p.estoque <= p.estoqueMinimo,
  ).length

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo={tipo === 'remedio' ? 'Relatórios de remédios' : 'Relatórios'}
        descricao={
          tipo === 'remedio'
            ? 'Exporte os dados do estoque, vendas e fiados de remédios.'
            : 'Exporte dados em CSV e consulte os relatórios de fiados e estoque.'
        }
        icone={FileSpreadsheet}
        acoes={
          <div className="flex items-center gap-2">
            <TipoToggle />
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Imprimir
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <Card className="print-card">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Receipt className="h-5 w-5" />
              </span>
              <Badge variant="outline">CSV</Badge>
            </div>
            <CardTitle className="pt-2">Relatório de vendas</CardTitle>
            <CardDescription>
              Todas as vendas do período, com vendedor, pagamento, custo e lucro.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <PeriodoFiltro
              de={de}
              ate={ate}
              onChange={(novoDe, novoAte) => {
                setDe(novoDe)
                setAte(novoAte)
              }}
              compacto
            />
            <Button
              className="w-full"
              onClick={() =>
                exportar(
                  'vendas',
                  `/relatorios/vendas.csv?de=${de}&ate=${ate}&tipo=${tipo}`,
                )
              }
              disabled={baixando === 'vendas'}
            >
              <Download className="h-4 w-4" />
              {baixando === 'vendas' ? 'Gerando...' : 'Baixar vendas'}
            </Button>
          </CardContent>
        </Card>

        <Card className="print-card">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-300">
                <HandCoins className="h-5 w-5" />
              </span>
              <Badge variant="outline">CSV</Badge>
            </div>
            <CardTitle className="pt-2">Relatório de fiados</CardTitle>
            <CardDescription>
              Fiados por cliente, com valor combinado, parcelas, pagos e saldo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border/60 bg-secondary/25 px-3 py-2 text-[11px] text-muted-foreground">
              {clientes.length} cliente(s) · saldo total {formatBRL(totalSaldo)}
            </div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() =>
                exportar(
                  'fiados',
                  `/relatorios/fiados.csv?status=todos&tipo=${tipo}`,
                )
              }
              disabled={baixando === 'fiados'}
            >
              <Download className="h-4 w-4" />
              {baixando === 'fiados' ? 'Gerando...' : 'Baixar fiados'}
            </Button>
          </CardContent>
        </Card>

        <Card className="print-card">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-300">
                <Package className="h-5 w-5" />
              </span>
              <Badge variant="outline">CSV</Badge>
            </div>
            <CardTitle className="pt-2">Relatório de estoque</CardTitle>
            <CardDescription>
              Catálogo completo com custo, venda, quantidade e situação.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-border/60 bg-secondary/25 px-3 py-2 text-[11px] text-muted-foreground">
              <span>{produtos.length} produto(s)</span>
              {produtosBaixos > 0 && (
                <span className="flex items-center gap-1 text-amber-300">
                  <TriangleAlert className="h-3 w-3" />
                  {produtosBaixos} baixo(s)
                </span>
              )}
            </div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() =>
                exportar('estoque', `/relatorios/estoque.csv?tipo=${tipo}`)
              }
              disabled={baixando === 'estoque'}
            >
              <Download className="h-4 w-4" />
              {baixando === 'estoque' ? 'Gerando...' : 'Baixar estoque'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {carregando ? (
        <div className="space-y-3">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="print-card">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <CardTitle>Fiados por cliente</CardTitle>
                  </div>
                  <CardDescription>
                    Agrupado por nome do cliente. Ordenado pelo maior saldo.
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={buscaCliente}
                    onChange={(e) => setBuscaCliente(e.target.value)}
                    placeholder="Buscar cliente..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {clientesFiltrados.length === 0 ? (
                <EmptyState
                  titulo="Nenhum cliente encontrado"
                  descricao="Não há fiados para os filtros atuais."
                  icone={HandCoins}
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="text-center">Fiados</TableHead>
                      <TableHead className="text-right">Valor original</TableHead>
                      <TableHead className="text-right">Combinado</TableHead>
                      <TableHead className="text-right">Pago</TableHead>
                      <TableHead className="text-right">Saldo</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientesFiltrados.map((cliente) => (
                      <TableRow key={cliente.chave}>
                        <TableCell>
                          <p className="font-medium">{cliente.nome}</p>
                        </TableCell>
                        <TableCell className="text-center">
                          {cliente.quantidade}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatBRL(cliente.valorOriginal)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(cliente.valorTotal)}
                        </TableCell>
                        <TableCell className="text-right text-emerald-300/90">
                          {formatBRL(cliente.pago)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatBRL(cliente.saldo)}
                        </TableCell>
                        <TableCell>
                          {cliente.saldo === 0 ? (
                            <Badge variant="success">Quitado</Badge>
                          ) : cliente.atrasados > 0 ? (
                            <Badge variant="destructive">
                              {cliente.atrasados} atrasado(s)
                            </Badge>
                          ) : (
                            <Badge variant="warning">Em dia</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card className="print-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" />
                    <CardTitle>Posição de estoque</CardTitle>
                  </div>
                  <CardDescription>
                    {produtosBaixos > 0
                      ? `${produtosBaixos} produto(s) precisam de reposição.`
                      : 'Todos os produtos estão acima do estoque mínimo.'}
                  </CardDescription>
                </div>
                {produtosBaixos > 0 && (
                  <Badge variant="warning" className="hidden sm:inline-flex">
                    <TriangleAlert className="h-3 w-3" />
                    {produtosBaixos} para repor
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {produtos.length === 0 ? (
                <EmptyState
                  titulo="Nenhum produto cadastrado"
                  descricao="Cadastre produtos para visualizar o estoque."
                  icone={Package}
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Produto</TableHead>
                      <TableHead className="text-right">Custo</TableHead>
                      <TableHead className="text-right">Venda</TableHead>
                      <TableHead className="text-center">Estoque</TableHead>
                      <TableHead className="text-center">Mínimo</TableHead>
                      <TableHead className="text-right">Valor em estoque</TableHead>
                      <TableHead>Situação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {produtos.map((produto) => {
                      const baixo = produto.estoque <= produto.estoqueMinimo
                      return (
                        <TableRow
                          key={produto.id}
                          className={!produto.ativo ? 'opacity-50' : undefined}
                        >
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium">{produto.nome}</p>
                              {!produto.ativo && (
                                <Badge variant="outline">Inativo</Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {produto.marca} · {produto.volumeMl} ml
                            </p>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatBRL(produto.precoCusto ?? 0)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(produto.precoVenda)}
                          </TableCell>
                          <TableCell className="text-center">
                            {produto.estoque}
                          </TableCell>
                          <TableCell className="text-center text-muted-foreground">
                            {produto.estoqueMinimo}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(
                              (produto.precoCusto ?? 0) * produto.estoque,
                            )}
                          </TableCell>
                          <TableCell>
                            {baixo ? (
                              <Badge variant="warning">Repor</Badge>
                            ) : (
                              <Badge variant="success">OK</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50">
        Relatórios gerados em {formatarData(hojeISO())} · CSV compatível com Excel
      </p>
    </div>
  )
}
