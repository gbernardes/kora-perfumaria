import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CalendarClock,
  Download,
  HandCoins,
  PlusCircle,
  Receipt,
  Search,
  ShoppingBag,
  Ticket,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError, baixarArquivo } from '../lib/api'
import type {
  FormaPagamento,
  ResumoVendas,
  Usuario,
  Venda,
} from '../lib/types'
import {
  formatBRL,
  formatarDataHora,
  hojeISO,
  primeiroDiaMesISO,
  rotuloForma,
} from '../lib/utils'
import { PageHeader, PeriodoFiltro, StatCard, EmptyState } from '../components/common'
import { StatusFiadoBadge } from '../components/common'
import { TipoToggle, useTipo } from '../components/TipoToggle'
import { Badge, type BadgeProps } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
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

const corForma: Record<FormaPagamento, BadgeProps['variant']> = {
  dinheiro: 'success',
  pix: 'info',
  cartao: 'purple',
  fiado: 'warning',
}

export function Vendas() {
  const tipo = useTipo()
  const { usuario } = useAuth()
  const { notificar } = useToast()
  const gerente = usuario?.perfil === 'gerente'

  const [de, setDe] = useState(primeiroDiaMesISO)
  const [ate, setAte] = useState(hojeISO)
  const [forma, setForma] = useState('todas')
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [vendedorId, setVendedorId] = useState('')
  const [vendas, setVendas] = useState<Venda[]>([])
  const [resumo, setResumo] = useState<ResumoVendas | null>(null)
  const [vendedores, setVendedores] = useState<Usuario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [baixando, setBaixando] = useState(false)

  const carregar = useCallback(async () => {
    if (!de || !ate || de > ate) return
    setCarregando(true)
    try {
      const params = new URLSearchParams({ de, ate, tipo })
      if (forma !== 'todas') params.set('formaPagamento', forma)
      if (buscaAplicada) params.set('busca', buscaAplicada)
      if (gerente && vendedorId) params.set('vendedorId', vendedorId)

      const [lista, res] = await Promise.all([
        api.get<{ vendas: Venda[]; total: number }>(`/vendas?${params}`),
        api.get<ResumoVendas>(`/vendas/resumo?tipo=${tipo}`),
      ])
      setVendas(lista.vendas)
      setResumo(res)
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível carregar as vendas',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setCarregando(false)
    }
  }, [de, ate, forma, buscaAplicada, vendedorId, gerente, notificar, tipo])

  useEffect(() => {
    carregar()
  }, [carregar])

  useEffect(() => {
    if (!gerente) return
    api
      .get<{ usuarios: Usuario[] }>('/usuarios')
      .then((dados) =>
        setVendedores(
          dados.usuarios.filter((u) => u.perfil === 'vendedor' && u.ativo),
        ),
      )
      .catch(() => undefined)
  }, [gerente])

  const totais = useMemo(() => {
    const total = vendas.reduce((soma, v) => soma + v.valorTotal, 0)
    const lucro = vendas.reduce((soma, v) => soma + (v.lucro ?? 0), 0)
    return {
      total,
      lucro,
      ticket: vendas.length ? total / vendas.length : 0,
    }
  }, [vendas])

  const exportar = async () => {
    setBaixando(true)
    try {
      await baixarArquivo(`/relatorios/vendas.csv?de=${de}&ate=${ate}&tipo=${tipo}`)
      notificar({ titulo: 'Relatório de vendas exportado.' })
    } catch (erro) {
      notificar({
        titulo: 'Falha ao exportar',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setBaixando(false)
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo={
          tipo === 'remedio'
            ? 'Vendas de remédios'
            : gerente
              ? 'Vendas'
              : 'Minhas vendas'
        }
        descricao={
          tipo === 'remedio'
            ? 'Estoque separado de remédios: vendas, lucro, fiados e reposição.'
            : gerente
              ? 'Acompanhe todas as vendas da perfumaria, com lucro e status dos fiados.'
              : 'Seu histórico de vendas, totais do dia e valores a receber.'
        }
        icone={ShoppingBag}
        acoes={
          <>
            <TipoToggle />
            <Button variant="outline" onClick={exportar} disabled={baixando}>
              <Download className="h-4 w-4" />
              {baixando ? 'Exportando...' : 'Exportar CSV'}
            </Button>
            <Link
              to={tipo === 'remedio' ? '/remedios/vendas/nova' : '/vendas/nova'}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-glow transition-colors hover:bg-primary/90"
            >
              <PlusCircle className="h-4 w-4" />
              Nova venda
            </Link>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {gerente ? (
          <>
            <StatCard
              rotulo="Faturamento no período"
              valor={formatBRL(totais.total)}
              detalhe={`${vendas.length} venda(s) no filtro`}
              icone={TrendingUp}
              carregando={carregando}
            />
            <StatCard
              rotulo="Lucro bruto no período"
              valor={formatBRL(totais.lucro)}
              detalhe=" Lucro sobre os produtos vendidos"
              icone={Wallet}
              tom="green"
              carregando={carregando}
            />
            <StatCard
              rotulo="Ticket médio"
              valor={formatBRL(totais.ticket)}
              detalhe="Média por venda"
              icone={Ticket}
              tom="purple"
              carregando={carregando}
            />
            <StatCard
              rotulo="A receber (loja)"
              valor={formatBRL(resumo?.aReceber.total ?? 0)}
              detalhe={
                resumo?.aReceber.atrasado
                  ? `${formatBRL(resumo.aReceber.atrasado)} em atraso`
                  : 'Nenhum valor atrasado'
              }
              icone={HandCoins}
              tom={resumo?.aReceber.atrasado ? 'red' : 'gold'}
              carregando={carregando}
            />
          </>
        ) : (
          <>
            <StatCard
              rotulo="Vendido hoje"
              valor={formatBRL(resumo?.hoje.total ?? 0)}
              detalhe={`${resumo?.hoje.quantidade ?? 0} venda(s)`}
              icone={ShoppingBag}
              carregando={carregando}
            />
            <StatCard
              rotulo="Vendido no mês"
              valor={formatBRL(resumo?.mes.total ?? 0)}
              detalhe={`${resumo?.mes.quantidade ?? 0} venda(s)`}
              icone={TrendingUp}
              tom="green"
              carregando={carregando}
            />
            <StatCard
              rotulo="Ticket médio do mês"
              valor={formatBRL(resumo?.mes.ticketMedio ?? 0)}
              detalhe="Média por venda"
              icone={Ticket}
              tom="purple"
              carregando={carregando}
            />
            <StatCard
              rotulo="A receber de fiados"
              valor={formatBRL(resumo?.aReceber.total ?? 0)}
              detalhe={
                resumo?.aReceber.fiadosAtrasados
                  ? `${resumo.aReceber.fiadosAtrasados} fiado(s) atrasado(s)`
                  : 'Tudo em dia'
              }
              icone={HandCoins}
              tom={resumo?.aReceber.atrasado ? 'red' : 'gold'}
              carregando={carregando}
            />
          </>
        )}
      </div>

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <PeriodoFiltro de={de} ate={ate} onChange={(novoDe, novoAte) => { setDe(novoDe); setAte(novoAte) }} />
          <div className="grid gap-2 sm:grid-cols-2 xl:flex xl:items-center">
            {gerente && (
              <Select
                value={vendedorId}
                onChange={(e) => setVendedorId(e.target.value)}
                className="h-9 min-w-40 text-xs"
                aria-label="Filtrar por vendedor"
              >
                <option value="">Todos os vendedores</option>
                {vendedores.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome}
                  </option>
                ))}
              </Select>
            )}
            <Select
              value={forma}
              onChange={(e) => setForma(e.target.value)}
              className="h-9 min-w-36 text-xs"
              aria-label="Forma de pagamento"
            >
              <option value="todas">Todas as formas</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="pix">PIX</option>
              <option value="cartao">Cartão</option>
              <option value="fiado">Fiado</option>
            </Select>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                setBuscaAplicada(busca.trim())
              }}
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Produto, cliente..."
                  className="h-9 w-full pl-8 text-xs sm:w-52"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="h-9">
                Buscar
              </Button>
            </form>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {carregando ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : vendas.length === 0 ? (
          <EmptyState
            titulo="Nenhuma venda neste período"
            descricao="Ajuste o período ou registre uma nova venda para começar."
            icone={Receipt}
            acao={
              <Link
                to={tipo === 'remedio' ? '/remedios/vendas/nova' : '/vendas/nova'}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                <PlusCircle className="h-4 w-4" /> Registrar venda
              </Link>
            }
          />
        ) : (
          <>
            {/* Tabela desktop */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Produto</TableHead>
                    {gerente && <TableHead>Vendedor</TableHead>}
                    <TableHead className="text-center">Qtd</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    {gerente && <TableHead className="text-right">Lucro</TableHead>}
                    <TableHead>Fiado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendas.map((venda) => (
                    <TableRow key={venda.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatarDataHora(venda.dataVenda)}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{venda.produtoNome}</p>
                        <p className="text-xs text-muted-foreground">
                          {venda.produtoMarca} · {venda.produtoVolumeMl} ml
                        </p>
                      </TableCell>
                      {gerente && (
                        <TableCell className="text-sm">{venda.vendedorNome}</TableCell>
                      )}
                      <TableCell className="text-center">{venda.quantidade}</TableCell>
                      <TableCell>
                        <Badge variant={corForma[venda.formaPagamento]}>
                          {rotuloForma[venda.formaPagamento]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(venda.valorTotal)}
                      </TableCell>
                      {gerente && (
                        <TableCell className="text-right text-emerald-300/90">
                          {formatBRL(venda.lucro ?? 0)}
                        </TableCell>
                      )}
                      <TableCell>
                        {venda.fiado ? (
                          <div className="space-y-1">
                            <StatusFiadoBadge status={venda.fiado.status} />
                            <p className="max-w-32 truncate text-[11px] text-muted-foreground">
                              {venda.fiado.clienteNome}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Cards mobile */}
            <div className="divide-y divide-border/60 md:hidden">
              {vendas.map((venda) => (
                <div key={venda.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{venda.produtoNome}</p>
                      <p className="text-xs text-muted-foreground">
                        {venda.produtoMarca} · {venda.produtoVolumeMl} ml · {venda.quantidade}x
                      </p>
                    </div>
                    <p className="shrink-0 font-display text-xl font-semibold">
                      {formatBRL(venda.valorTotal)}
                    </p>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Badge variant={corForma[venda.formaPagamento]}>
                      {rotuloForma[venda.formaPagamento]}
                    </Badge>
                    {venda.fiado && <StatusFiadoBadge status={venda.fiado.status} />}
                    {gerente && (
                      <span className="text-[11px] text-muted-foreground">
                        {venda.vendedorNome}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <CalendarClock className="h-3 w-3" />
                    {formatarDataHora(venda.dataVenda)}
                  </p>
                  {venda.fiado && (
                    <Link
                      to="/fiados"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] text-primary"
                    >
                      Cliente: {venda.fiado.clienteNome}
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
