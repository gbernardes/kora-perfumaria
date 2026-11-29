import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  HandCoins,
  Phone,
  PlusCircle,
  RotateCcw,
  Search,
  User2,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError, baixarArquivo } from '../lib/api'
import type { Fiado, ResumoFiados, StatusFiado } from '../lib/types'
import {
  cn,
  formatBRL,
  formatarData,
  formatarDataHora,
  formatarPercentual,
  rotuloStatus,
} from '../lib/utils'
import { EmptyState, PageHeader, StatCard, StatusFiadoBadge } from '../components/common'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Progress } from '../components/ui/progress'
import { Skeleton } from '../components/ui/skeleton'
import { useToast } from '../components/ui/toast'

const filtros: Array<{ valor: string; rotulo: string }> = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'pendente', rotulo: 'Pendentes' },
  { valor: 'atrasado', rotulo: 'Atrasados' },
  { valor: 'pago', rotulo: 'Pagos' },
]

export function Fiados() {
  const { usuario } = useAuth()
  const { notificar } = useToast()
  const gerente = usuario?.perfil === 'gerente'

  const [fiados, setFiados] = useState<Fiado[]>([])
  const [resumo, setResumo] = useState<ResumoFiados | null>(null)
  const [status, setStatus] = useState('todos')
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [processando, setProcessando] = useState<string | null>(null)
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set())
  const [baixando, setBaixando] = useState(false)

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCarregando(true)
      try {
        const params = new URLSearchParams()
        if (status !== 'todos') params.set('status', status)
        if (buscaAplicada) params.set('busca', buscaAplicada)
        const dados = await api.get<{
          fiados: Fiado[]
          total: number
          resumo: ResumoFiados
        }>(`/fiados?${params}`)
        setFiados(dados.fiados)
        setResumo(dados.resumo)
      } catch (erro) {
        notificar({
          titulo: 'Não foi possível carregar os fiados',
          descricao: erro instanceof ApiError ? erro.message : undefined,
          variante: 'error',
        })
      } finally {
        if (!silencioso) setCarregando(false)
      }
    },
    [status, buscaAplicada, notificar],
  )

  useEffect(() => {
    carregar()
  }, [carregar])

  const alternarExpansao = (id: string) => {
    setExpandidos((anteriores) => {
      const novo = new Set(anteriores)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const darBaixa = async (parcelaId: string, pago: boolean) => {
    setProcessando(parcelaId)
    try {
      const resposta = await api.patch<{ fiado: Fiado; mensagem: string }>(
        `/fiados/parcelas/${parcelaId}/pagar`,
        { pago },
      )
      notificar({
        titulo: resposta.mensagem,
        descricao: `${resposta.fiado.clienteNome} · saldo ${formatBRL(resposta.fiado.saldo)}`,
      })
      await carregar(true)
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível atualizar a parcela',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
    } finally {
      setProcessando(null)
    }
  }

  const exportar = async () => {
    setBaixando(true)
    try {
      const params = new URLSearchParams()
      if (status !== 'todos') params.set('status', status)
      if (buscaAplicada) params.set('busca', buscaAplicada)
      await baixarArquivo(`/relatorios/fiados.csv?${params}`)
      notificar({ titulo: 'Relatório de fiados exportado.' })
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

  const contadores = {
    todos: (resumo?.abertos ?? 0) + (resumo?.pagos ?? 0),
    pendente: Math.max(0, (resumo?.abertos ?? 0) - (resumo?.atrasados ?? 0)),
    atrasado: resumo?.atrasados ?? 0,
    pago: resumo?.pagos ?? 0,
  } as Record<string, number>

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo="Fiados"
        descricao={
          gerente
            ? 'Todos os fiados da loja: acompanhe vencimentos, receba parcelas e cobre atrasos.'
            : 'Seus fiados, parcelas a receber e clientes em atraso.'
        }
        icone={HandCoins}
        acoes={
          <>
            <Button variant="outline" onClick={exportar} disabled={baixando}>
              <Download className="h-4 w-4" />
              {baixando ? 'Exportando...' : 'Exportar CSV'}
            </Button>
            <Link
              to="/vendas/nova"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-glow hover:bg-primary/90"
            >
              <PlusCircle className="h-4 w-4" /> Venda fiada
            </Link>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          rotulo="Total em aberto"
          valor={formatBRL(resumo?.totalAberto ?? 0)}
          detalhe={`${resumo?.abertos ?? 0} fiado(s) ativo(s)`}
          icone={Wallet}
          carregando={carregando}
        />
        <StatCard
          rotulo="Em atraso"
          valor={formatBRL(resumo?.totalAtrasado ?? 0)}
          detalhe={`${resumo?.atrasados ?? 0} cliente(s) para cobrar`}
          icone={AlertTriangle}
          tom={resumo?.totalAtrasado ? 'red' : 'green'}
          carregando={carregando}
        />
        <StatCard
          rotulo="Já recebido"
          valor={formatBRL(resumo?.totalRecebido ?? 0)}
          detalhe="Parcelas baixadas"
          icone={Check}
          tom="green"
          carregando={carregando}
        />
        <StatCard
          rotulo="Fiados pagos"
          valor={String(resumo?.pagos ?? 0)}
          detalhe="Quitados integralmente"
          icone={HandCoins}
          tom="purple"
          carregando={carregando}
        />
      </div>

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {filtros.map((filtro) => (
              <button
                key={filtro.valor}
                type="button"
                onClick={() => setStatus(filtro.valor)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors',
                  status === filtro.valor
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-secondary/20 text-muted-foreground hover:text-foreground',
                )}
              >
                {filtro.rotulo}
                <span className="rounded-full bg-background/50 px-1.5 text-[10px]">
                  {contadores[filtro.valor] ?? 0}
                </span>
              </button>
            ))}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setBuscaAplicada(busca.trim())
            }}
          >
            <div className="relative flex-1 lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar cliente ou telefone..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9">
              Buscar
            </Button>
          </form>
        </div>
      </Card>

      {carregando ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : fiados.length === 0 ? (
        <Card>
          <EmptyState
            titulo={
              status === 'todos' && !buscaAplicada
                ? 'Nenhum fiado registrado'
                : 'Nenhum fiado encontrado'
            }
            descricao={
              status === 'todos' && !buscaAplicada
                ? 'Vendas na forma fiado aparecem aqui com as parcelas e vencimentos.'
                : 'Tente outro status ou limpe a busca.'
            }
            icone={HandCoins}
            acao={
              status !== 'todos' || buscaAplicada ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatus('todos')
                    setBusca('')
                    setBuscaAplicada('')
                  }}
                >
                  Limpar filtros
                </Button>
              ) : (
                <Link
                  to="/vendas/nova"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  <PlusCircle className="h-4 w-4" /> Registrar venda fiada
                </Link>
              )
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {fiados.map((fiado) => {
            const expandido = expandidos.has(fiado.id)
            const progresso = (fiado.parcelasPagas / fiado.numParcelas) * 100
            return (
              <div
                key={fiado.id}
                className={cn(
                  'border-b border-border/60 p-4 last:border-0 sm:p-5',
                  fiado.status === 'atrasado' && 'bg-red-500/[0.035]',
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-xl tracking-wide">
                        {fiado.clienteNome}
                      </p>
                      <StatusFiadoBadge status={fiado.status} />
                      {fiado.taxaJuros > 0 && (
                        <Badge variant="outline">
                          juros {formatarPercentual(fiado.taxaJuros)}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <a
                        href={`tel:${fiado.clienteTelefone.replace(/\D/g, '')}`}
                        className="inline-flex items-center gap-1 text-primary/90 hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {fiado.clienteTelefone}
                      </a>
                      <span>
                        {fiado.produtoNome} · {fiado.quantidade}x
                      </span>
                      {gerente && (
                        <span className="inline-flex items-center gap-1">
                          <User2 className="h-3 w-3" />
                          {fiado.vendedorNome}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" />
                        {formatarData(fiado.dataVenda)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-start gap-5 text-right">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Total com juros
                      </p>
                      <p className="font-display text-xl font-semibold">
                        {formatBRL(fiado.valorComJuros)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Saldo
                      </p>
                      <p
                        className={cn(
                          'font-display text-xl font-semibold',
                          fiado.saldo > 0
                            ? fiado.status === 'atrasado'
                              ? 'text-red-300'
                              : 'text-amber-200'
                            : 'text-emerald-300',
                        )}
                      >
                        {formatBRL(fiado.saldo)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                      <span>
                        {fiado.parcelasPagas} de {fiado.numParcelas} parcela(s)
                        paga(s)
                      </span>
                      <span>
                        {fiado.saldo > 0 && fiado.proximoVencimento
                          ? `Próximo venc.: ${formatarData(fiado.proximoVencimento)}`
                          : 'Quitado'}
                      </span>
                    </div>
                    <Progress
                      value={progresso}
                      indicatorClassName={cn(
                        progresso === 100 &&
                          'from-emerald-500 to-emerald-300',
                      )}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => alternarExpansao(fiado.id)}
                    className="shrink-0"
                  >
                    {expandido ? 'Ocultar parcelas' : 'Ver parcelas'}
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform',
                        expandido && 'rotate-180',
                      )}
                    />
                  </Button>
                </div>

                {expandido && (
                  <div className="mt-4 animate-fade-in space-y-2 rounded-xl border border-border/60 bg-background/30 p-3">
                    <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
                      <span>
                        Valor original: {formatBRL(fiado.valorOriginal)}
                      </span>
                      <span>
                        Juros:{' '}
                        {formatBRL(fiado.valorComJuros - fiado.valorOriginal)}
                      </span>
                      <span>Pago: {formatBRL(fiado.totalPago)}</span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {fiado.parcelas.map((parcela) => (
                        <div
                          key={parcela.id}
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-lg border p-3',
                            parcela.pago
                              ? 'border-emerald-500/20 bg-emerald-500/[0.05]'
                              : parcela.atrasada
                                ? 'border-red-500/30 bg-red-500/[0.05]'
                                : 'border-border bg-card/50',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium">
                              {parcela.numero}ª parcela
                              {parcela.pago && (
                                <span className="ml-1.5 text-[10px] font-normal text-emerald-300">
                                  paga
                                </span>
                              )}
                              {!parcela.pago && parcela.atrasada && (
                                <span className="ml-1.5 text-[10px] font-normal text-red-300">
                                  vencida
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Vence {formatarData(parcela.dataVencimento)}
                              {parcela.dataPagamento &&
                                ` · paga ${formatarDataHora(parcela.dataPagamento)}`}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <p className="text-sm font-medium">
                              {formatBRL(parcela.valor)}
                            </p>
                            {!parcela.pago ? (
                              <Button
                                size="sm"
                                variant={
                                  parcela.atrasada ? 'destructive' : 'default'
                                }
                                onClick={() => darBaixa(parcela.id, true)}
                                disabled={processando === parcela.id}
                                className="h-8 px-2.5 text-[11px]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {processando === parcela.id
                                  ? '...'
                                  : 'Receber'}
                              </Button>
                            ) : (
                              gerente && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => darBaixa(parcela.id, false)}
                                  disabled={processando === parcela.id}
                                  className="h-8 px-2 text-[10px]"
                                  title="Desfazer baixa"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                </Button>
                              )
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {fiado.status === 'atrasado' && (
                      <p className="flex items-center gap-1.5 pt-1 text-[11px] text-red-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Este fiado possui parcelas vencidas. Entre em contato
                        com o cliente.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </Card>
      )}

      <p className="mt-4 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50">
        Status possíveis: {Object.values(rotuloStatus).join(' · ')}
      </p>
    </div>
  )
}
