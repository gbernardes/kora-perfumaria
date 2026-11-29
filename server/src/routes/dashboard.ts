import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { arredondar, asyncHandler } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'
import {
  dataParaISO,
  formatarDataBR,
  hojeISO,
  listarDias,
  resolverPeriodo,
} from '../lib/datas'
import { resumoFiado } from '../services/fiado'

const router = Router()
router.use(autenticar, exigirGerente)

/**
 * GET /api/dashboard?de=aaaa-mm-dd&ate=aaaa-mm-dd
 * Um único payload alimenta todos os cards e gráficos do gerente.
 *
 * Convenções:
 * - Faturamento = soma de valorTotal no período (fiado já inclui juros).
 * - Lucro bruto = (preço de venda - custo) * quantidade. Juros NÃO entram no
 *   lucro bruto de produto; são exibidos separadamente como receita de juros.
 * - "A receber" considera TODOS os fiados em aberto (não só os do período),
 *   separando parcelas vencidas das ainda no prazo.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const periodo = resolverPeriodo(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )
    const hoje = hojeISO()
    const tipo = String(req.query.tipo ?? 'perfume')

    const [vendas, fiados, produtos, vendedores] = await Promise.all([
      prisma.venda.findMany({
        where: {
          dataVenda: { gte: periodo.inicio, lt: periodo.fim },
          produto: { is: { tipo } },
        },
        include: {
          vendedor: { select: { id: true, nome: true } },
          produto: { select: { id: true, nome: true, marca: true } },
        },
        orderBy: { dataVenda: 'desc' },
      }),
      prisma.fiado.findMany({
        where: { venda: { is: { produto: { is: { tipo } } } } },
        include: {
          parcelas: true,
          venda: {
            include: {
              vendedor: { select: { id: true, nome: true } },
              produto: { select: { nome: true, marca: true } },
            },
          },
        },
      }),
      prisma.produto.findMany({ where: { ativo: true, tipo } }),
      // Somente vendedores entram no ranking. Se um gerente também vender,
      // ele é adicionado depois, a partir das vendas do período.
      prisma.usuario.findMany({
        where: { ativo: true, perfil: 'vendedor' },
        select: { id: true, nome: true, perfil: true },
      }),
    ])

    const faturamento = arredondar(
      vendas.reduce((s, v) => s + v.valorTotal, 0),
    )
    const lucro = arredondar(
      vendas.reduce(
        (s, v) => s + (v.valorUnitario - v.custoUnitario) * v.quantidade,
        0,
      ),
    )
    const jurosFiados = arredondar(
      vendas
        .filter((v) => v.ehFiado)
        .reduce(
          (s, v) => s + (v.valorTotal - v.valorUnitario * v.quantidade),
          0,
        ),
    )

    // ---------- A receber de fiados ----------
    let pendente = 0
    let atrasado = 0
    let parcelasVencidas = 0
    let recebidoNoPeriodo = 0
    let fiadosAtrasados = 0
    const atrasados: Array<{
      id: string
      clienteNome: string
      clienteTelefone: string
      valorVencido: number
      saldo: number
      vendedorNome: string
      produtoNome: string
      proximoVencimento: Date | null
    }> = []

    for (const fiado of fiados) {
      const resumo = resumoFiado(fiado.parcelas, hoje)
      if (resumo.status === 'atrasado') fiadosAtrasados++

      let vencidoFiado = 0
      for (const parcela of fiado.parcelas) {
        if (parcela.pago) {
          if (
            parcela.dataPagamento &&
            parcela.dataPagamento >= periodo.inicio &&
            parcela.dataPagamento < periodo.fim
          ) {
            recebidoNoPeriodo = arredondar(
              recebidoNoPeriodo + parcela.valor,
            )
          }
          continue
        }
        const venceu = dataParaISO(parcela.dataVencimento) < hoje
        if (venceu) {
          atrasado = arredondar(atrasado + parcela.valor)
          vencidoFiado = arredondar(vencidoFiado + parcela.valor)
          parcelasVencidas++
        } else {
          pendente = arredondar(pendente + parcela.valor)
        }
      }

      if (resumo.status === 'atrasado') {
        atrasados.push({
          id: fiado.id,
          clienteNome: fiado.clienteNome,
          clienteTelefone: fiado.clienteTelefone,
          valorVencido: vencidoFiado,
          saldo: resumo.saldo,
          vendedorNome: fiado.venda.vendedor.nome,
          produtoNome: fiado.venda.produto.nome,
          proximoVencimento: resumo.proximoVencimento,
        })
      }
    }

    atrasados.sort((a, b) =>
      (a.proximoVencimento?.getTime() ?? 0) -
      (b.proximoVencimento?.getTime() ?? 0),
    )

    // ---------- Faturamento por vendedor ----------
    const mapaVendedores = new Map<
      string,
      { id: string; nome: string; total: number; quantidade: number }
    >()
    for (const vendedor of vendedores) {
      mapaVendedores.set(vendedor.id, {
        id: vendedor.id,
        nome: vendedor.nome,
        total: 0,
        quantidade: 0,
      })
    }
    for (const venda of vendas) {
      const item = mapaVendedores.get(venda.vendedorId) ?? {
        id: venda.vendedorId,
        nome: venda.vendedor.nome,
        total: 0,
        quantidade: 0,
      }
      item.total = arredondar(item.total + venda.valorTotal)
      item.quantidade++
      mapaVendedores.set(venda.vendedorId, item)
    }
    const porVendedor = [...mapaVendedores.values()].sort(
      (a, b) => b.total - a.total,
    )

    // ---------- Formas de pagamento (sempre as 4, inclusive zeradas) ----------
    const formas = ['dinheiro', 'pix', 'cartao', 'fiado']
    const porPagamento = formas.map((forma) => {
      const lista = vendas.filter((v) => v.formaPagamento === forma)
      return {
        forma,
        total: arredondar(lista.reduce((s, v) => s + v.valorTotal, 0)),
        quantidade: lista.length,
      }
    })

    // ---------- Série diária ----------
    const serie = listarDias(periodo.de, periodo.ate).map((data) => ({
      data,
      label: formatarDataBR(new Date(`${data}T12:00:00-03:00`)).slice(0, 5),
      total: 0,
      lucro: 0,
      vendas: 0,
    }))
    const mapaSerie = new Map(serie.map((s) => [s.data, s]))
    for (const venda of vendas) {
      const dia = mapaSerie.get(dataParaISO(venda.dataVenda))
      if (dia) {
        dia.total = arredondar(dia.total + venda.valorTotal)
        dia.lucro = arredondar(
          dia.lucro +
            (venda.valorUnitario - venda.custoUnitario) * venda.quantidade,
        )
        dia.vendas++
      }
    }

    // ---------- Produtos mais vendidos ----------
    const mapaProdutos = new Map<
      string,
      {
        id: string
        nome: string
        marca: string
        quantidade: number
        total: number
      }
    >()
    for (const venda of vendas) {
      const item = mapaProdutos.get(venda.produtoId) ?? {
        id: venda.produtoId,
        nome: venda.produto.nome,
        marca: venda.produto.marca,
        quantidade: 0,
        total: 0,
      }
      item.quantidade += venda.quantidade
      item.total = arredondar(item.total + venda.valorTotal)
      mapaProdutos.set(venda.produtoId, item)
    }
    const maisVendidos = [...mapaProdutos.values()]
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 8)

    // ---------- Estoque baixo ----------
    const estoqueBaixo = produtos
      .filter((p) => p.estoque <= p.estoqueMinimo)
      .sort((a, b) => a.estoque - b.estoque)
      .map((p) => ({
        id: p.id,
        nome: p.nome,
        marca: p.marca,
        volumeMl: p.volumeMl,
        estoque: p.estoque,
        estoqueMinimo: p.estoqueMinimo,
      }))

    res.json({
      periodo: { de: periodo.de, ate: periodo.ate },
      hoje,
      totais: {
        faturamento,
        lucro,
        vendas: vendas.length,
        ticketMedio: vendas.length
          ? arredondar(faturamento / vendas.length)
          : 0,
        jurosFiados,
        recebidoNoPeriodo,
        aReceber: {
          total: arredondar(pendente + atrasado),
          pendente,
          atrasado,
          parcelasVencidas,
          fiadosAtrasados,
        },
      },
      porVendedor,
      porPagamento,
      serie,
      maisVendidos,
      estoqueBaixo,
      atrasados: atrasados.slice(0, 10),
      ultimasVendas: vendas.slice(0, 5).map((v) => ({
        id: v.id,
        dataVenda: v.dataVenda,
        vendedorNome: v.vendedor.nome,
        produtoNome: v.produto.nome,
        produtoMarca: v.produto.marca,
        quantidade: v.quantidade,
        valorTotal: v.valorTotal,
        formaPagamento: v.formaPagamento,
      })),
    })
  }),
)

export default router
