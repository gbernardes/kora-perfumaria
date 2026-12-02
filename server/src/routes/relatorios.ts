import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'
import { resolverPeriodo, hojeISO, formatarDataHoraBR } from '../lib/datas'
import { dataCsv, enviarCsv, moedaCsv } from '../lib/csv'
import { fiadoPublico } from '../lib/serializers'
import { gerarFinanceiro } from '../services/financeiro'

const router = Router()
router.use(autenticar)

const includeFiado = {
  parcelas: { orderBy: { numero: 'asc' as const } },
  venda: {
    include: {
      vendedor: { select: { id: true, nome: true } },
      produto: { select: { id: true, nome: true, marca: true, volumeMl: true, tipo: true } },
    },
  },
} satisfies Prisma.FiadoInclude

const rotuloForma: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  cartao: 'Cartão',
  fiado: 'Fiado',
}

/**
 * GET /api/relatorios/vendas.csv
 * Gerente exporta todas as vendas; vendedor exporta apenas as próprias e
 * sem colunas de custo/lucro (mesma regra de segurança da API).
 */
router.get(
  '/vendas.csv',
  asyncHandler(async (req, res) => {
    const perfil = req.usuario!.perfil
    const tipo = String(req.query.tipo ?? 'perfume')
    if (perfil !== 'gerente' && tipo === 'remedio') {
      throw new HttpError(403, 'Você não tem acesso aos remédios.')
    }
    const periodo = resolverPeriodo(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )

    const where: Prisma.VendaWhereInput = {
      dataVenda: { gte: periodo.inicio, lt: periodo.fim },
      produto: { is: { tipo } },
    }
    if (perfil === 'vendedor') where.vendedorId = req.usuario!.id

    const vendas = await prisma.venda.findMany({
      where,
      include: {
        vendedor: { select: { nome: true } },
        produto: { select: { nome: true, marca: true, volumeMl: true } },
        fiado: { select: { clienteNome: true } },
      },
      orderBy: { dataVenda: 'asc' },
    })

    const gerente = perfil === 'gerente'
    const cabecalho = [
      'Data/hora',
      'Vendedor',
      'Produto',
      'Marca',
      'Volume (ml)',
      'Quantidade',
      'Forma de pagamento',
      'Valor unitário',
      'Valor total',
      ...(gerente ? ['Custo unitário', 'Lucro'] : []),
      'Fiado',
      'Cliente do fiado',
    ]

    const linhas = vendas.map((v) => [
      formatarDataHoraBR(v.dataVenda),
      v.vendedor.nome,
      v.produto.nome,
      v.produto.marca,
      v.produto.volumeMl,
      v.quantidade,
      rotuloForma[v.formaPagamento] ?? v.formaPagamento,
      moedaCsv(v.valorUnitario),
      moedaCsv(v.valorTotal),
      ...(gerente
        ? [
            moedaCsv(v.custoUnitario),
            moedaCsv(
              (v.valorUnitario - v.custoUnitario) * v.quantidade,
            ),
          ]
        : []),
      v.ehFiado ? 'Sim' : 'Não',
      v.fiado?.clienteNome ?? '',
    ])

    enviarCsv(
      res,
      `vendas-${periodo.de}-a-${periodo.ate}.csv`,
      cabecalho,
      linhas,
    )
  }),
)

/**
 * GET /api/relatorios/fiados.csv?status=todos|pendente|atrasado|pago
 * Relatório de fiados por cliente, com totais pagos e saldo devedor.
 */
router.get(
  '/fiados.csv',
  asyncHandler(async (req, res) => {
    const perfil = req.usuario!.perfil
    const tipo = String(req.query.tipo ?? 'perfume')
    if (perfil !== 'gerente' && tipo === 'remedio') {
      throw new HttpError(403, 'Você não tem acesso aos remédios.')
    }
    const where: Prisma.FiadoWhereInput = {
      venda: { is: { produto: { is: { tipo } } } },
    }
    if (perfil === 'vendedor') {
      where.venda = {
        is: { vendedorId: req.usuario!.id, produto: { is: { tipo } } },
      }
    }

    const statusFiltro = String(req.query.status ?? 'todos')
    const busca = String(req.query.busca ?? '').trim()
    if (busca) {
      where.OR = [{ clienteNome: { contains: busca } }]
    }

    const fiados = await prisma.fiado.findMany({
      where,
      include: includeFiado,
      orderBy: { clienteNome: 'asc' },
    })

    let lista = fiados.map((f) => fiadoPublico(f, perfil))
    if (['pendente', 'atrasado', 'pago'].includes(statusFiltro)) {
      lista = lista.filter((f) => f.status === statusFiltro)
    }

    const rotuloStatus: Record<string, string> = {
      pendente: 'Pendente',
      atrasado: 'Atrasado',
      pago: 'Pago',
    }

    enviarCsv(
      res,
      `fiados-${hojeISO()}.csv`,
      [
        'Cliente',
        'Vendedor',
        'Produto',
        'Data da venda',
        'Parcelas',
        'Valor original',
        'Valor combinado',
        'Total pago',
        'Saldo devedor',
        'Status',
        'Parcelas vencidas',
        'Próximo vencimento',
      ],
      lista.map((f) => [
        f.clienteNome,
        f.vendedorNome,
        f.produtoNome,
        dataCsv(f.dataVenda),
        f.numParcelas,
        moedaCsv(f.valorOriginal),
        moedaCsv(f.valorComJuros),
        moedaCsv(f.totalPago),
        moedaCsv(f.saldo),
        rotuloStatus[f.status] ?? f.status,
        f.parcelasVencidas,
        dataCsv(f.proximoVencimento),
      ]),
    )
  }),
)

/** GET /api/relatorios/estoque.csv — relatório completo de estoque (gerente). */
router.get(
  '/estoque.csv',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const tipo = String(req.query.tipo ?? 'perfume')
    const produtos = await prisma.produto.findMany({
      where: { tipo },
      orderBy: [{ nome: 'asc' }, { marca: 'asc' }],
    })

    enviarCsv(
      res,
      `estoque-${hojeISO()}.csv`,
      [
        'Produto',
        'Marca',
        'Tipo',
        'Volume (ml)',
        'Gênero',
        'Preço de custo',
        'Preço de venda',
        'Estoque',
        'Estoque mínimo',
        'Situação',
        'Ativo',
        'Valor em estoque (custo)',
      ],
      produtos.map((p) => [
        p.nome,
        p.marca,
        p.tipo === 'remedio' ? 'Remédio' : 'Perfume',
        p.volumeMl,
        p.genero,
        moedaCsv(p.precoCusto),
        moedaCsv(p.precoVenda),
        p.estoque,
        p.estoqueMinimo,
        p.estoque <= p.estoqueMinimo ? 'ESTOQUE BAIXO' : 'OK',
        p.ativo ? 'Sim' : 'Não',
        moedaCsv(p.estoque * p.precoCusto),
      ]),
    )
  }),
)

/**
 * GET /api/relatorios/financeiro
 * Relatório consolidado de perfumes e remédios: faturamento, custo vendido,
 * despesas, lucro bruto/líquido, capital em estoque e fiados a receber.
 * Exclusivo do gerente.
 */
router.get(
  '/financeiro',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const dados = await gerarFinanceiro(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )
    res.json(dados)
  }),
)

/** GET /api/relatorios/financeiro.csv — mesma visão em CSV (gerente). */
router.get(
  '/financeiro.csv',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const dados = await gerarFinanceiro(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )

    const rotuloModulo = (tipo: string) =>
      tipo === 'remedio' ? 'Remédios' : 'Perfumes'

    const linhas: Array<Array<string | number | null | undefined>> = [
      ['RESUMO POR MÓDULO'],
      [
        'Módulo',
        'Vendas',
        'Unidades vendidas',
        'Faturamento',
        'Custo vendido (CMV)',
        'Lucro bruto',
        'Despesas',
        'Lucro líquido',
        'Margem bruta (%)',
        'Margem líquida (%)',
        'Capital em estoque',
        'Fiados a receber',
      ],
    ]

    for (const chave of ['perfume', 'remedio'] as const) {
      const r = dados.modulos[chave]
      linhas.push([
        rotuloModulo(chave),
        r.vendas,
        r.unidades,
        moedaCsv(r.faturamento),
        moedaCsv(r.custoVendido),
        moedaCsv(r.lucroBruto),
        moedaCsv(r.despesas),
        moedaCsv(r.lucroLiquido),
        moedaCsv(r.margemBruta),
        moedaCsv(r.margemLiquida),
        moedaCsv(r.estoqueCusto),
        moedaCsv(r.fiadosAReceber),
      ])
    }

    const t = dados.total
    linhas.push([
      'TOTAL (inclui despesas gerais)',
      t.vendas,
      t.unidades,
      moedaCsv(t.faturamento),
      moedaCsv(t.custoVendido),
      moedaCsv(t.lucroBruto),
      moedaCsv(t.despesas),
      moedaCsv(t.lucroLiquido),
      moedaCsv(t.margemBruta),
      moedaCsv(t.margemLiquida),
      moedaCsv(t.estoqueCusto),
      moedaCsv(t.fiadosAReceber),
    ])
    linhas.push([
      'Despesas gerais (não atribuídas)',
      '',
      '',
      '',
      '',
      '',
      moedaCsv(dados.despesasGerais),
      '',
      '',
      '',
      '',
      '',
    ])

    linhas.push([])
    linhas.push(['DETALHAMENTO POR PRODUTO'])
    linhas.push([
      'Tipo',
      'Produto',
      'Marca',
      'Unidades vendidas',
      'Faturamento',
      'Custo vendido',
      'Lucro',
      'Margem (%)',
      'Estoque atual',
      'Custo em estoque',
      'Venda potencial do estoque',
    ])
    for (const p of dados.produtos) {
      linhas.push([
        rotuloModulo(p.tipo),
        p.nome,
        p.marca,
        p.quantidade,
        moedaCsv(p.faturamento),
        moedaCsv(p.custo),
        moedaCsv(p.lucro),
        moedaCsv(p.margem),
        p.estoque,
        moedaCsv(p.estoqueCusto),
        moedaCsv(p.estoqueVenda),
      ])
    }

    linhas.push([])
    linhas.push(['DESPESAS LANÇADAS NO PERÍODO'])
    linhas.push(['Data', 'Descrição', 'Categoria', 'Módulo', 'Valor'])
    for (const d of dados.despesas) {
      linhas.push([
        dataCsv(d.data),
        d.descricao,
        d.categoria,
        d.tipo === 'geral' ? 'Geral' : rotuloModulo(d.tipo),
        moedaCsv(d.valor),
      ])
    }

    enviarCsv(
      res,
      `financeiro-${dados.periodo.de}-a-${dados.periodo.ate}.csv`,
      ['Relatório financeiro Kora'],
      linhas,
    )
  }),
)

export default router
