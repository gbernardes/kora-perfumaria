import { useEffect, useState, type FormEvent } from 'react'
import {
  Calculator,
  Info,
  Package,
  Percent,
  Plus,
  Save,
  Settings,
  Trash2,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { Configuracoes as Config, FaixaJuros } from '../lib/types'
import { formatBRL, formatarPercentual } from '../lib/utils'
import { PageHeader } from '../components/common'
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
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Skeleton } from '../components/ui/skeleton'
import { useToast } from '../components/ui/toast'

interface Tier {
  /** Maior número de parcelas da faixa. 0 = faixa final sem limite. */
  ate: number
  taxa: number
}

function tiersParaFaixas(tiers: Tier[]): FaixaJuros[] {
  return tiers.map((tier, indice) => ({
    min: indice === 0 ? 1 : tiers[indice - 1].ate + 1,
    max: indice === tiers.length - 1 ? 999 : tier.ate,
    taxa: tier.taxa,
  }))
}

export function Configuracoes() {
  const { notificar } = useToast()
  const [tiers, setTiers] = useState<Tier[]>([])
  const [estoqueMinimo, setEstoqueMinimo] = useState('3')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    api
      .get<Config>('/configuracoes')
      .then((dados) => {
        if (!ativo) return
        setTiers(
          dados.taxasJuros.map((faixa, indice) => ({
            ate:
              indice === dados.taxasJuros.length - 1 ? 0 : faixa.max,
            taxa: faixa.taxa,
          })),
        )
        setEstoqueMinimo(String(dados.estoqueMinimoPadrao))
      })
      .catch((e) => {
        if (ativo) {
          setErro(
            e instanceof ApiError
              ? e.message
              : 'Não foi possível carregar as configurações.',
          )
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [])

  const inicioFaixa = (indice: number) =>
    indice === 0 ? 1 : tiers[indice - 1].ate + 1

  const adicionarFaixa = () => {
    const copia = [...tiers]
    if (copia.length === 0) {
      copia.push({ ate: 0, taxa: 10 })
    } else {
      const ultima = copia[copia.length - 1]
      if (ultima.ate === 0) {
        const anterior = copia[copia.length - 2]?.ate ?? 0
        ultima.ate = Math.max(anterior + 2, 2)
      }
      copia.push({ ate: 0, taxa: ultima.taxa })
    }
    setTiers(copia)
    setErro('')
  }

  const removerFaixa = (indice: number) => {
    if (tiers.length <= 1) return
    const copia = tiers.filter((_, i) => i !== indice)
    // A última faixa é sempre aberta ("X ou mais").
    copia[copia.length - 1] = { ...copia[copia.length - 1], ate: 0 }
    setTiers(copia)
    setErro('')
  }

  const atualizarFaixa = (
    indice: number,
    campo: 'ate' | 'taxa',
    valor: string,
  ) => {
    const numero = campo === 'taxa' ? Number(valor.replace(',', '.')) : Number(valor)
    setTiers((anteriores) =>
      anteriores.map((tier, i) =>
        i === indice
          ? { ...tier, [campo]: Number.isFinite(numero) ? numero : 0 }
          : tier,
      ),
    )
  }

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErro('')

    if (!tiers.length) {
      setErro('Cadastre pelo menos uma faixa de juros.')
      return
    }

    for (let i = 0; i < tiers.length; i++) {
      const inicio = inicioFaixa(i)
      const ultimo = i === tiers.length - 1
      if (tiers[i].taxa < 0 || tiers[i].taxa > 100) {
        setErro('As taxas devem estar entre 0% e 100%.')
        return
      }
      if (!ultimo) {
        if (!Number.isInteger(tiers[i].ate) || tiers[i].ate < inicio) {
          setErro(
            `A faixa que começa em ${inicio} precisa terminar em um número maior ou igual a ${inicio}.`,
          )
          return
        }
        if (i < tiers.length - 2 && tiers[i].ate >= tiers[i + 1].ate) {
          setErro('As faixas devem estar em ordem crescente e sem sobreposição.')
          return
        }
      }
    }

    const minimo = Math.floor(Number(estoqueMinimo))
    if (!Number.isInteger(minimo) || minimo < 0) {
      setErro('Informe um estoque mínimo padrão válido.')
      return
    }

    setSalvando(true)
    try {
      const resposta = await api.put<Config>('/configuracoes', {
        taxasJuros: tiersParaFaixas(tiers),
        estoqueMinimoPadrao: minimo,
      })
      setTiers(
        resposta.taxasJuros.map((faixa, indice) => ({
          ate:
            indice === resposta.taxasJuros.length - 1 ? 0 : faixa.max,
          taxa: faixa.taxa,
        })),
      )
      setEstoqueMinimo(String(resposta.estoqueMinimoPadrao))
      notificar({
        titulo: 'Configurações salvas.',
        descricao: 'As novas taxas valem para fiados registrados a partir de agora.',
      })
    } catch (e) {
      setErro(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível salvar as configurações.',
      )
    } finally {
      setSalvando(false)
    }
  }

  const faixas = tiersParaFaixas(tiers)
  const exemploBase = 500
  const faixaExemplo = faixas.find((f) => 3 >= f.min && 3 <= f.max)
  const exemploTotal = faixaExemplo
    ? exemploBase * (1 + faixaExemplo.taxa / 100)
    : exemploBase

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo="Configurações"
        descricao="Defina as taxas de juros do fiado por faixa de parcelas e o estoque mínimo padrão."
        icone={Settings}
      />

      {carregando ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 w-full lg:col-span-2" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : (
        <form onSubmit={salvar} className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4 text-primary" />
                  <CardTitle>Juros do fiado por faixa de parcelas</CardTitle>
                </div>
                <CardDescription>
                  A taxa é aplicada sobre o valor total da venda no momento em
                  que o fiado é registrado. Fiados antigos não são alterados.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {erro && <Alert variante="destructive">{erro}</Alert>}

                <div className="hidden grid-cols-[1fr_1fr_1fr_40px] gap-2 px-1 text-[10px] uppercase tracking-wider text-muted-foreground sm:grid">
                  <span>Parcelas de</span>
                  <span>Parcelas até</span>
                  <span>Taxa (%)</span>
                  <span />
                </div>

                {tiers.map((tier, indice) => {
                  const ultimo = indice === tiers.length - 1
                  return (
                    <div
                      key={indice}
                      className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-xl border border-border/60 bg-secondary/20 p-3 sm:grid-cols-[1fr_1fr_1fr_40px] sm:items-center sm:border-0 sm:bg-transparent sm:p-0"
                    >
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground sm:hidden">
                          De
                        </span>
                        <div className="flex h-10 items-center rounded-lg border border-input bg-background/50 px-3 text-sm text-muted-foreground">
                          {inicioFaixa(indice)}x
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground sm:hidden">
                          Até
                        </span>
                        {ultimo ? (
                          <div className="flex h-10 items-center rounded-lg border border-dashed border-border px-3 text-sm text-muted-foreground">
                            em diante
                          </div>
                        ) : (
                          <Input
                            type="number"
                            min={inicioFaixa(indice)}
                            max={998}
                            value={tier.ate}
                            onChange={(e) =>
                              atualizarFaixa(indice, 'ate', e.target.value)
                            }
                            className="h-10"
                            aria-label={`Parcelas até da faixa ${indice + 1}`}
                          />
                        )}
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground sm:hidden">
                          Taxa
                        </span>
                        <div className="relative">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={tier.taxa}
                            onChange={(e) =>
                              atualizarFaixa(indice, 'taxa', e.target.value)
                            }
                            className="h-10 pr-8"
                            aria-label={`Taxa da faixa ${indice + 1}`}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                            %
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 hover:text-red-300"
                          onClick={() => removerFaixa(indice)}
                          disabled={tiers.length <= 1}
                          title="Remover faixa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )
                })}

                {tiers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {faixas.map((faixa, indice) => (
                      <Badge key={indice} variant="outline">
                        {faixa.max >= 999
                          ? `${faixa.min}x ou mais`
                          : faixa.min === faixa.max
                            ? `${faixa.min}x`
                            : `${faixa.min} a ${faixa.max}x`}{' '}
                        · {formatarPercentual(faixa.taxa)}
                      </Badge>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={adicionarFaixa}
                >
                  <Plus className="h-3.5 w-3.5" /> Adicionar faixa
                </Button>

                <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-secondary/20 p-3 text-[11px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  As faixas precisam ser contínuas (sem buracos nem
                  sobreposição). A última faixa é sempre aberta, cobrindo todas
                  as parcelas acima do limite anterior.
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  <CardTitle>Estoque mínimo padrão</CardTitle>
                </div>
                <CardDescription>
                  Usado ao cadastrar um novo produto quando o mínimo não for
                  informado.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-w-xs space-y-1.5">
                  <Label htmlFor="estoque-minimo">Unidades mínimas</Label>
                  <Input
                    id="estoque-minimo"
                    type="number"
                    min={0}
                    max={10000}
                    value={estoqueMinimo}
                    onChange={(e) => setEstoqueMinimo(e.target.value)}
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Produtos no ou abaixo deste valor aparecem no alerta de
                    estoque baixo.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-primary" />
                  <CardTitle>Como fica na prática</CardTitle>
                </div>
                <CardDescription>
                  Exemplo sobre uma venda de {formatBRL(exemploBase)} em 3x.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-xl border border-primary/20 bg-primary/[0.06] p-4 text-center">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Total com juros
                  </p>
                  <p className="mt-1 font-display text-3xl font-semibold text-primary">
                    {formatBRL(exemploTotal)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    3x de {formatBRL(exemploTotal / 3)}
                  </p>
                </div>

                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Valor da venda</span>
                    <span className="text-foreground">
                      {formatBRL(exemploBase)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Taxa para 3 parcelas</span>
                    <span className="text-foreground">
                      {formatarPercentual(faixaExemplo?.taxa ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Juros</span>
                    <span className="text-foreground">
                      {formatBRL(exemploTotal - exemploBase)}
                    </span>
                  </div>
                </div>

                <div className="hairline" />

                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Os valores das parcelas são calculados automaticamente com
                  ajuste de centavos na última parcela. O cliente e o telefone
                  são obrigatórios para todo fiado.
                </p>

                <Button type="submit" className="w-full" disabled={salvando}>
                  <Save className="h-4 w-4" />
                  {salvando ? 'Salvando...' : 'Salvar configurações'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </form>
      )}

      <div className="mt-4 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50">
        Alterações de juros não afetam fiados já registrados
      </div>
    </div>
  )
}
