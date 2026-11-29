import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  HandCoins,
  Minus,
  Package,
  Plus,
  PlusCircle,
  QrCode,
  ShoppingBag,
  User,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError } from '../lib/api'
import type {
  FormaPagamento,
  Produto,
  SimulacaoFiado,
  Venda,
} from '../lib/types'
import {
  cn,
  formatBRL,
  formatarData,
  formatarPercentual,
  hojeISO,
  rotuloForma,
} from '../lib/utils'
import { PageHeader } from '../components/common'
import { TipoToggle, useTipo } from '../components/TipoToggle'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Skeleton } from '../components/ui/skeleton'
import { useToast } from '../components/ui/toast'

const formas: Array<{
  valor: FormaPagamento
  rotulo: string
  icone: typeof Banknote
}> = [
  { valor: 'dinheiro', rotulo: 'Dinheiro', icone: Banknote },
  { valor: 'pix', rotulo: 'PIX', icone: QrCode },
  { valor: 'cartao', rotulo: 'Cartão', icone: CreditCard },
  { valor: 'fiado', rotulo: 'Fiado', icone: HandCoins },
]

const atalhosParcelas = [1, 2, 3, 4, 5, 6, 10]

export function NovaVenda() {
  const tipo = useTipo()
  const { usuario } = useAuth()
  const { notificar } = useToast()

  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregandoProdutos, setCarregandoProdutos] = useState(true)
  const [produtoId, setProdutoId] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [forma, setForma] = useState<FormaPagamento>('pix')

  const [clienteNome, setClienteNome] = useState('')
  const [valorFiado, setValorFiado] = useState('')
  const [numParcelas, setNumParcelas] = useState('3')
  const [primeiraParcela, setPrimeiraParcela] = useState(hojeISO())
  const [simulacao, setSimulacao] = useState<SimulacaoFiado | null>(null)
  const [simulando, setSimulando] = useState(false)

  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [ultimaVenda, setUltimaVenda] = useState<Venda | null>(null)

  const carregarProdutos = useCallback(async (): Promise<Produto[]> => {
    try {
      const dados = await api.get<{ produtos: Produto[] }>(
        `/produtos?tipo=${tipo}`,
      )
      const disponiveis = dados.produtos.filter(
        (p) => p.ativo && p.estoque > 0,
      )
      setProdutos(disponiveis)
      return disponiveis
    } catch (erro) {
      notificar({
        titulo: 'Não foi possível carregar os produtos',
        descricao: erro instanceof ApiError ? erro.message : undefined,
        variante: 'error',
      })
      return []
    } finally {
      setCarregandoProdutos(false)
    }
  }, [notificar, tipo])

  useEffect(() => {
    carregarProdutos()
  }, [carregarProdutos])

  const produto = useMemo(
    () => produtos.find((p) => p.id === produtoId) ?? null,
    [produtos, produtoId],
  )

  const qtd = Math.floor(Number(quantidade))
  const qtdValida = Number.isInteger(qtd) && qtd > 0
  const parcelas = Math.floor(Number(numParcelas))
  const subtotal = produto && qtdValida ? produto.precoVenda * qtd : 0
  const valorFiadoNumero = Number(valorFiado.replace(',', '.'))
  const valorFiadoValido = Number.isFinite(valorFiadoNumero) && valorFiadoNumero > 0

  // Ao escolher fiado (ou trocar produto/quantidade), sugere o valor da venda.
  useEffect(() => {
    if (forma === 'fiado' && subtotal > 0) setValorFiado(String(subtotal))
  }, [forma, produtoId, quantidade])

  // Prévia das parcelas sempre que os dados do fiado mudam (com debounce).
  useEffect(() => {
    if (
      forma !== 'fiado' ||
      !qtdValida ||
      !primeiraParcela ||
      parcelas < 1 ||
      !valorFiadoValido
    ) {
      setSimulacao(null)
      return
    }

    let cancelado = false
    const timer = window.setTimeout(async () => {
      setSimulando(true)
      try {
        const dados = await api.post<SimulacaoFiado>('/fiados/simular', {
          valorFinal: valorFiadoNumero,
          numParcelas: parcelas,
          primeiraParcela,
        })
        if (!cancelado) setSimulacao(dados)
      } catch {
        if (!cancelado) setSimulacao(null)
      } finally {
        if (!cancelado) setSimulando(false)
      }
    }, 300)

    return () => {
      cancelado = true
      window.clearTimeout(timer)
    }
  }, [forma, qtdValida, parcelas, primeiraParcela, valorFiado])

  const total =
    forma === 'fiado'
      ? simulacao?.valorTotal ?? (valorFiadoValido ? valorFiadoNumero : subtotal)
      : subtotal
  const estoqueRestante = produto && qtdValida ? produto.estoque - qtd : 0

  const limparFiado = () => {
    setClienteNome('')
    setValorFiado('')
    setNumParcelas('3')
    setPrimeiraParcela(hojeISO())
    setSimulacao(null)
  }

  const registrar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErro('')

    if (!produto) {
      setErro('Selecione um produto para registrar a venda.')
      return
    }
    if (!qtdValida) {
      setErro('Informe uma quantidade válida.')
      return
    }
    if (qtd > produto.estoque) {
      setErro(`Estoque insuficiente. Disponível: ${produto.estoque}.`)
      return
    }

    if (forma === 'fiado') {
      if (clienteNome.trim().length < 2) {
        setErro('Informe o nome do cliente do fiado.')
        return
      }
      if (!valorFiadoValido) {
        setErro('Informe o valor do fiado (maior que zero).')
        return
      }
      if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 24) {
        setErro('O número de parcelas deve estar entre 1 e 24.')
        return
      }
      if (!primeiraParcela) {
        setErro('Informe a data da primeira parcela.')
        return
      }
    }

    setSalvando(true)
    try {
      const resposta = await api.post<{
        venda: Venda
        mensagem: string
      }>('/vendas', {
        produtoId: produto.id,
        quantidade: qtd,
        formaPagamento: forma,
        ...(forma === 'fiado'
          ? {
              fiado: {
                clienteNome: clienteNome.trim(),
                valorFiado: valorFiadoNumero,
                numParcelas: parcelas,
                primeiraParcela,
              },
            }
          : {}),
      })

      setUltimaVenda(resposta.venda)
      notificar({
        titulo: resposta.mensagem,
        descricao: `${produto.nome} · ${formatBRL(resposta.venda.valorTotal)}`,
      })

      limparFiado()
      setQuantidade('1')
      const restantes = await carregarProdutos()
      if (!restantes.some((p) => p.id === produto.id && p.estoque > 0)) {
        setProdutoId('')
      }
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível registrar a venda.',
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo={tipo === 'remedio' ? 'Nova venda de remédio' : 'Nova venda'}
        descricao="Selecione o produto, a quantidade e a forma de pagamento. O estoque é atualizado automaticamente."
        icone={PlusCircle}
        acoes={
          <div className="flex items-center gap-2">
            <TipoToggle />
            <Link
              to={tipo === 'remedio' ? '/vendas?tipo=remedio' : '/vendas'}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              Ver histórico
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {ultimaVenda && (
        <Card className="mb-5 border-emerald-500/30 bg-emerald-500/[0.06] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              <div>
                <p className="font-medium text-emerald-100">
                  Venda registrada · {formatBRL(ultimaVenda.valorTotal)}
                </p>
                <p className="mt-0.5 text-xs text-emerald-100/70">
                  {ultimaVenda.produtoNome} · {ultimaVenda.quantidade}x ·{' '}
                  {rotuloForma[ultimaVenda.formaPagamento]}
                  {ultimaVenda.fiado
                    ? ` · ${ultimaVenda.fiado.clienteNome} em ${ultimaVenda.fiado.numParcelas}x`
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {ultimaVenda.fiado && (
                <Link
                  to="/fiados"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 px-3 text-xs text-emerald-200 hover:bg-emerald-500/10"
                >
                  Ver fiado <ArrowRight className="h-3 w-3" />
                </Link>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setUltimaVenda(null)}
              >
                Fechar
              </Button>
            </div>
          </div>
        </Card>
      )}

      {!carregandoProdutos && produtos.length === 0 ? (
        <Card className="p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <h2 className="mt-3 font-display text-2xl">Sem produtos disponíveis</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Não há produtos ativos com estoque. Peça ao gerente para repor o
            estoque antes de registrar vendas.
          </p>
        </Card>
      ) : (
        <form onSubmit={registrar} className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            {erro && <Alert variante="destructive">{erro}</Alert>}

            {/* Produto */}
            <Card className="p-5">
              <div className="mb-4 flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 font-display text-xs text-primary">
                  1
                </span>
                <h2 className="font-display text-xl tracking-wide">
                  Escolha o perfume
                </h2>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="produto">Produto</Label>
                {carregandoProdutos ? (
                  <Skeleton className="h-11 w-full" />
                ) : (
                  <Select
                    id="produto"
                    value={produtoId}
                    onChange={(e) => {
                      setProdutoId(e.target.value)
                      setQuantidade('1')
                      setErro('')
                    }}
                    required
                  >
                    <option value="">Selecione um perfume...</option>
                    {produtos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} — {p.marca} ({p.volumeMl} ml) ·{' '}
                        {formatBRL(p.precoVenda)} · {p.estoque} un.
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              {produto && (
                <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border/60 bg-secondary/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{produto.nome}</p>
                      <Badge variant="outline">{produto.genero}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {produto.marca} · {produto.volumeMl} ml
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-5 sm:justify-end">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Preço
                      </p>
                      <p className="font-display text-xl font-semibold text-primary">
                        {formatBRL(produto.precoVenda)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Estoque
                      </p>
                      <p
                        className={cn(
                          'text-sm font-medium',
                          produto.estoque <= produto.estoqueMinimo
                            ? 'text-amber-300'
                            : 'text-foreground',
                        )}
                      >
                        {produto.estoque} un.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 max-w-56 space-y-1.5">
                <Label htmlFor="quantidade">Quantidade</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    onClick={() =>
                      setQuantidade(String(Math.max(1, (qtd || 1) - 1)))
                    }
                    aria-label="Diminuir quantidade"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="quantidade"
                    type="number"
                    min={1}
                    max={produto?.estoque ?? 999}
                    step={1}
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    className="text-center"
                    inputMode="numeric"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    onClick={() =>
                      setQuantidade(
                        String(
                          Math.min(
                            produto?.estoque ?? 999,
                            Math.max(1, qtd || 0) + 1,
                          ),
                        ),
                      )
                    }
                    aria-label="Aumentar quantidade"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {produto && qtdValida && qtd > produto.estoque && (
                  <p className="text-xs text-red-300">
                    Estoque insuficiente (disponível: {produto.estoque}).
                  </p>
                )}
              </div>
            </Card>

            {/* Pagamento */}
            <Card className="p-5">
              <div className="mb-4 flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 font-display text-xs text-primary">
                  2
                </span>
                <h2 className="font-display text-xl tracking-wide">
                  Forma de pagamento
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {formas.map((item) => {
                  const ativo = forma === item.valor
                  return (
                    <button
                      key={item.valor}
                      type="button"
                      onClick={() => {
                        setForma(item.valor)
                        setErro('')
                      }}
                      className={cn(
                        'flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-xs transition-all',
                        ativo
                          ? 'border-primary/50 bg-primary/10 text-primary shadow-[0_0_24px_-12px_hsl(var(--primary))]'
                          : 'border-border bg-secondary/25 text-muted-foreground hover:border-primary/25 hover:text-foreground',
                      )}
                    >
                      <item.icone className="h-5 w-5" />
                      {item.rotulo}
                    </button>
                  )
                })}
              </div>

              {forma === 'fiado' && (
                <div className="mt-5 animate-fade-in rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4">
                  <div className="mb-3 flex items-center gap-2 text-amber-200">
                    <HandCoins className="h-4 w-4" />
                    <p className="text-sm font-medium">Dados do fiado</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="cliente-nome">Nome do cliente</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="cliente-nome"
                          value={clienteNome}
                          onChange={(e) => setClienteNome(e.target.value)}
                          placeholder="Ex.: Maria Souza"
                          className="pl-8"
                          autoComplete="name"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="valor-fiado">
                        Valor do fiado (preço combinado)
                      </Label>
                      <Input
                        id="valor-fiado"
                        type="number"
                        min="0"
                        step="0.01"
                        value={valorFiado}
                        onChange={(e) => setValorFiado(e.target.value)}
                        inputMode="decimal"
                      />
                      <p className="text-[10px] leading-relaxed text-muted-foreground">
                        Você pode aumentar o valor da venda. Não aplicamos juros
                        automaticamente — as parcelas dividem o valor informado.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="parcelas">Número de parcelas</Label>
                      <Input
                        id="parcelas"
                        type="number"
                        min={1}
                        max={24}
                        value={numParcelas}
                        onChange={(e) => setNumParcelas(e.target.value)}
                        inputMode="numeric"
                      />
                      <div className="flex flex-wrap gap-1">
                        {atalhosParcelas.map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setNumParcelas(String(n))}
                            className={cn(
                              'rounded-md border px-2 py-0.5 text-[10px]',
                              parcelas === n
                                ? 'border-primary/40 bg-primary/10 text-primary'
                                : 'border-border text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {n}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="primeira-parcela">
                        Data da primeira parcela
                      </Label>
                      <div className="relative">
                        <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="primeira-parcela"
                          type="date"
                          value={primeiraParcela}
                          onChange={(e) => setPrimeiraParcela(e.target.value)}
                          className="pl-8"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Prévia das parcelas */}
                  <div className="mt-4 rounded-lg border border-border/60 bg-background/40 p-3">
                    {simulando ? (
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-4 w-56" />
                      </div>
                    ) : simulacao ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-muted-foreground">
                            {parcelas}x de{' '}
                            <span className="font-medium text-foreground">
                              {formatBRL(simulacao.valorParcela)}
                            </span>
                          </p>
                          <span className="font-medium text-amber-200">
                            Total: {formatBRL(simulacao.valorTotal)}
                          </span>
                        </div>
                        <div className="max-h-32 space-y-1 overflow-y-auto border-t border-border/50 pt-2">
                          {simulacao.parcelas.map((p) => (
                            <div
                              key={p.numero}
                              className="flex justify-between text-[11px] text-muted-foreground"
                            >
                              <span>
                                {p.numero}ª · {formatarData(p.dataVencimento)}
                              </span>
                              <span>{formatBRL(p.valor)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Preencha o valor e as parcelas para ver o plano.
                      </p>
                    )}
                  </div>

                  <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                    O valor informado é dividido em parcelas iguais, com o
                    ajuste dos centavos na última. Fiados vencidos aparecem em
                    destaque na tela de Fiados.
                  </p>
                </div>
              )}
            </Card>
          </div>

          {/* Resumo */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <Card className="overflow-hidden">
              <div className="border-b border-border/60 bg-gradient-to-br from-primary/10 to-transparent p-5">
                <p className="text-[10px] uppercase tracking-[0.2em] text-primary">
                  Resumo da venda
                </p>
                <h2 className="mt-1 font-display text-2xl tracking-wide">
                  {produto ? produto.nome : 'Selecione um perfume'}
                </h2>
                {produto && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {produto.marca} · {produto.volumeMl} ml
                  </p>
                )}
              </div>

              <div className="space-y-3 p-5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Preço unitário</span>
                  <span>{produto ? formatBRL(produto.precoVenda) : '—'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Quantidade</span>
                  <span>{qtdValida ? `${qtd} un.` : '—'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatBRL(subtotal)}</span>
                </div>

                {forma === 'fiado' && (
                  <>
                    <div className="hairline" />
                    <div className="flex justify-between text-sm text-amber-200">
                      <span>Aumento no fiado</span>
                      <span>{formatBRL(Math.max(0, total - subtotal))}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Parcelas</span>
                      <span>
                        {parcelas > 0 ? `${parcelas}x` : '—'}
                        {simulacao
                          ? ` de ${formatBRL(simulacao.valorParcela)}`
                          : ''}
                      </span>
                    </div>
                  </>
                )}

                <div className="hairline" />

                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      {forma === 'fiado' ? 'Total a receber' : 'Total'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {rotuloForma[forma]}
                    </p>
                  </div>
                  <p className="font-display text-3xl font-semibold text-primary">
                    {formatBRL(total)}
                  </p>
                </div>

                {produto && qtdValida && estoqueRestante >= 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Estoque após a venda:{' '}
                    <span
                      className={cn(
                        'font-medium',
                        estoqueRestante === 0 && 'text-amber-300',
                      )}
                    >
                      {estoqueRestante} un.
                    </span>
                  </p>
                )}

                <Button
                  type="submit"
                  className="mt-2 w-full"
                  size="lg"
                  disabled={salvando || !produto || !qtdValida}
                >
                  {salvando ? 'Registrando...' : 'Finalizar venda'}
                  {!salvando && <CheckCircle2 className="h-4 w-4" />}
                </Button>

                <p className="text-center text-[10px] text-muted-foreground/70">
                  <ShoppingBag className="mr-1 inline h-3 w-3" />
                  O estoque será baixado automaticamente.
                </p>
              </div>
            </Card>
          </div>
        </form>
      )}
    </div>
  )
}
