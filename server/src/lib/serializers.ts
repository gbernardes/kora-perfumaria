import type { Fiado, ParcelaFiado, Produto, Venda } from '@prisma/client'
import type { Perfil } from '../middleware/auth'
import { hojeISO } from './datas'
import { resumoFiado } from '../services/fiado'
import { arredondar } from './http'

/**
 * Serializers centralizam o que cada perfil pode ver.
 * REGRA CRÍTICA: o vendedor NUNCA recebe precoCusto, custoUnitario ou lucro.
 * A filtragem é feita no servidor (não apenas escondida no CSS).
 */

export function produtoPublico(produto: Produto, perfil: Perfil) {
  const base = {
    id: produto.id,
    nome: produto.nome,
    marca: produto.marca,
    volumeMl: produto.volumeMl,
    genero: produto.genero,
    tipo: produto.tipo,
    precoVenda: produto.precoVenda,
    estoque: produto.estoque,
    estoqueMinimo: produto.estoqueMinimo,
    ativo: produto.ativo,
    criadoEm: produto.criadoEm,
    atualizadoEm: produto.atualizadoEm,
  }

  if (perfil === 'gerente') {
    return {
      ...base,
      precoCusto: produto.precoCusto,
      margemPercentual:
        produto.precoVenda > 0
          ? arredondar(
              ((produto.precoVenda - produto.precoCusto) / produto.precoVenda) *
                100,
            )
          : 0,
      lucroUnitario: arredondar(produto.precoVenda - produto.precoCusto),
    }
  }

  return base
}

export type VendaComRelacoes = Venda & {
  vendedor: { id: string; nome: string }
  produto: { id: string; nome: string; marca: string; volumeMl: number; tipo: string }
  fiado: (Fiado & { parcelas: ParcelaFiado[] }) | null
}

export function vendaPublica(venda: VendaComRelacoes, perfil: Perfil) {
  const resumo = venda.fiado
    ? resumoFiado(venda.fiado.parcelas)
    : null

  const base = {
    id: venda.id,
    dataVenda: venda.dataVenda,
    quantidade: venda.quantidade,
    formaPagamento: venda.formaPagamento,
    valorUnitario: venda.valorUnitario,
    valorTotal: venda.valorTotal,
    ehFiado: venda.ehFiado,
    vendedorId: venda.vendedorId,
    vendedorNome: venda.vendedor.nome,
    produtoId: venda.produtoId,
    produtoNome: venda.produto.nome,
    produtoMarca: venda.produto.marca,
    produtoVolumeMl: venda.produto.volumeMl,
    produtoTipo: venda.produto.tipo,
    fiado: venda.fiado
      ? {
          id: venda.fiado.id,
          clienteNome: venda.fiado.clienteNome,
          clienteTelefone: venda.fiado.clienteTelefone,
          numParcelas: venda.fiado.numParcelas,
          taxaJuros: venda.fiado.taxaJuros,
          valorOriginal: venda.fiado.valorOriginal,
          valorComJuros: venda.fiado.valorComJuros,
          status: resumo?.status ?? 'pendente',
          saldo: resumo?.saldo ?? 0,
          totalPago: resumo?.totalPago ?? 0,
          proximoVencimento: resumo?.proximoVencimento ?? null,
        }
      : null,
  }

  if (perfil === 'gerente') {
    return {
      ...base,
      custoUnitario: venda.custoUnitario,
      lucro: arredondar(
        (venda.valorUnitario - venda.custoUnitario) * venda.quantidade,
      ),
    }
  }

  return base
}

export type FiadoComRelacoes = Fiado & {
  parcelas: ParcelaFiado[]
  venda: Venda & {
    vendedor: { id: string; nome: string }
    produto: { id: string; nome: string; marca: string; volumeMl: number; tipo: string }
  }
}

export function fiadoPublico(fiado: FiadoComRelacoes, perfil: Perfil) {
  const hoje = hojeISO()
  const resumo = resumoFiado(fiado.parcelas, hoje)

  const parcelas = [...fiado.parcelas]
    .sort((a, b) => a.numero - b.numero)
    .map((p) => ({
      id: p.id,
      numero: p.numero,
      valor: p.valor,
      dataVencimento: p.dataVencimento,
      pago: p.pago,
      dataPagamento: p.dataPagamento,
      atrasada: !p.pago && p.dataVencimento < new Date(`${hoje}T00:00:00-03:00`),
    }))

  const base = {
    id: fiado.id,
    vendaId: fiado.vendaId,
    clienteNome: fiado.clienteNome,
    clienteTelefone: fiado.clienteTelefone,
    numParcelas: fiado.numParcelas,
    taxaJuros: fiado.taxaJuros,
    valorOriginal: fiado.valorOriginal,
    valorComJuros: fiado.valorComJuros,
    status: resumo.status,
    totalPago: resumo.totalPago,
    saldo: resumo.saldo,
    parcelasPagas: resumo.parcelasPagas,
    parcelasVencidas: resumo.parcelasVencidas,
    proximoVencimento: resumo.proximoVencimento,
    criadoEm: fiado.criadoEm,
    vendedorId: fiado.venda.vendedorId,
    vendedorNome: fiado.venda.vendedor.nome,
    dataVenda: fiado.venda.dataVenda,
    produtoNome: fiado.venda.produto.nome,
    produtoMarca: fiado.venda.produto.marca,
    produtoTipo: fiado.venda.produto.tipo,
    quantidade: fiado.venda.quantidade,
    parcelas,
  }

  if (perfil === 'gerente') {
    return { ...base, valorCustoVenda: fiado.venda.custoUnitario }
  }

  return base
}
