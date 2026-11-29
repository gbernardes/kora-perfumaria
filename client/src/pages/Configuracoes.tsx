import { useEffect, useState, type FormEvent } from 'react'
import { HandCoins, Info, Package, Save, Settings } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { Configuracoes as Config, FaixaJuros } from '../lib/types'
import { PageHeader } from '../components/common'
import { Alert } from '../components/ui/alert'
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

export function Configuracoes() {
  const { notificar } = useToast()
  const [taxasJuros, setTaxasJuros] = useState<FaixaJuros[]>([])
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
        setTaxasJuros(dados.taxasJuros ?? [])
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

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    setErro('')

    const minimo = Math.floor(Number(estoqueMinimo))
    if (!Number.isInteger(minimo) || minimo < 0) {
      setErro('Informe um estoque mínimo padrão válido.')
      return
    }

    setSalvando(true)
    try {
      const resposta = await api.put<Config>('/configuracoes', {
        // Mantido apenas por compatibilidade com a API; o fiado não usa juros.
        taxasJuros: taxasJuros.length ? taxasJuros : [{ min: 1, max: 999, taxa: 0 }],
        estoqueMinimoPadrao: minimo,
      })
      setEstoqueMinimo(String(resposta.estoqueMinimoPadrao))
      notificar({
        titulo: 'Configurações salvas.',
        descricao: 'O estoque mínimo padrão foi atualizado.',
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

  return (
    <div className="animate-fade-in">
      <PageHeader
        titulo="Configurações"
        descricao="Defina o estoque mínimo padrão. Fiados não têm juros: o valor é combinado na hora da venda."
        icone={Settings}
      />

      {carregando ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <form onSubmit={salvar} className="grid gap-4 lg:grid-cols-2">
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
            <CardContent className="space-y-4">
              {erro && <Alert variante="destructive">{erro}</Alert>}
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
              <Button type="submit" disabled={salvando}>
                <Save className="h-4 w-4" />
                {salvando ? 'Salvando...' : 'Salvar configurações'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <HandCoins className="h-4 w-4 text-primary" />
                <CardTitle>Como funcionam os fiados</CardTitle>
              </div>
              <CardDescription>
                Simples, sem juros automáticos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/[0.06] p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-xs leading-relaxed">
                  Ao registrar uma venda fiada, você informa o valor combinado
                  com o cliente — pode ser maior que o preço de tabela. Esse
                  valor é dividido nas parcelas escolhidas, sem acréscimo de
                  juros.
                </p>
              </div>
              <p className="text-[11px]">
                O nome do cliente é obrigatório. O telefone não é necessário.
              </p>
            </CardContent>
          </Card>
        </form>
      )}
    </div>
  )
}
