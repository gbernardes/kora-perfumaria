import { Router } from 'express'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import {
  arredondar,
  asyncHandler,
  HttpError,
  validar,
} from '../lib/http'
import { autenticar } from '../middleware/auth'
import { dataISOValida, fimDoDia, hojeISO, inicioDoDia, resolverPeriodo } from '../lib/datas'
import { vendaPublica } from '../lib/serializers'
import { calcularParcelas, resumoFiado } from '../services/fiado'

const router = Router()
router.use(autenticar)

export const includeVenda = {
  vendedor: { select: { id: true, nome: true } },
  produto: { select: { id: true, nome: true, marca: true, volumeMl: true, tipo: true } },
  fiado: { include: { parcelas: { orderBy: { numero: 'asc' as const } } } },
}

const dadosFiadoSchema = z.object({
  clienteNome: z
    .string()
    .trim()
    .min(2, 'Informe o nome do cliente.')
    .max(120),
  // Telefone não é mais obrigatório: o campo foi removido do formulário.
  valorFiado: z.coerce
    .number()
    .positive('Informe um valor maior que zero.')
    .optional(),
  numParcelas: z.coerce
    .number()
    .int()
    .min(1, 'O fiado deve ter pelo menos 1 parcela.')
    .max(24, 'O limite é de 24 parcelas.'),
  primeiraParcela: z
    .string()
    .refine(dataISOValida, 'Informe uma data válida para a primeira parcela.'),
})

const vendaSchema = z
  .object({
    produtoId: z.string().min(1, 'Selecione um produto.'),
    quantidade: z.coerce
      .number()
      .int()
      .min(1, 'A quantidade deve ser pelo menos 1.')
      .max(1000),
    formaPagamento: z.enum(['dinheiro', 'pix', 'cartao', 'fiado'], {
      errorMap: () => ({ message: 'Forma de pagamento inválida.' }),
    }),
    fiado: dadosFiadoSchema.optional(),
  })
  .refine((d) => d.formaPagamento !== 'fiado' || !!d.fiado, {
    message: 'Preencha os dados do cliente para vendas fiado.',
    path: ['fiado'],
  })

/**
 * POST /api/vendas
 * ------------------------------------------------------------
 * - Sempre usa o vendedor logado (o body não pode escolher outro vendedor).
 * - Preço e custo são "congelados" na venda (snapshot) para preservar o
 *   histórico e o cálculo de lucro mesmo se o produto mudar depois.
 * - Estoque é validado e decrementado DENTRO de uma transação: duas vendas
 *   simultâneas não conseguem vender a mesma última unidade.
 * - Venda fiado: usa o valor combinado enviado pelo usuário (sem juros) e cria
 *   as parcelas com vencimentos mensais. O valorTotal da venda é esse valor.
 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const dados = validar(vendaSchema, req.body)
    const vendedorId = req.usuario!.id
    const ehFiado = dados.formaPagamento === 'fiado'

    const venda = await prisma.$transaction(async (tx) => {
      const produto = await tx.produto.findUnique({
        where: { id: dados.produtoId },
      })
      if (!produto || !produto.ativo) {
        throw new HttpError(404, 'Produto não encontrado ou inativo.')
      }
      if (produto.tipo === 'remedio' && req.usuario!.perfil !== 'gerente') {
        throw new HttpError(403, 'Somente o gerente pode vender remédios.')
      }
      if (produto.estoque < dados.quantidade) {
        throw new HttpError(
          400,
          `Estoque insuficiente. Disponível: ${produto.estoque} unidade(s).`,
        )
      }

      const valorOriginal = arredondar(produto.precoVenda * dados.quantidade)

      // Valor combinado no fiado: o usuário pode aumentar o preço.
      const valorFinal =
        ehFiado && dados.fiado?.valorFiado !== undefined
          ? arredondar(dados.fiado.valorFiado)
          : valorOriginal
      const simulacao =
        ehFiado && dados.fiado
          ? calcularParcelas(
              valorFinal,
              dados.fiado.numParcelas,
              dados.fiado.primeiraParcela,
            )
          : null

      // Baixa de estoque
      await tx.produto.update({
        where: { id: produto.id },
        data: { estoque: { decrement: dados.quantidade } },
      })

      return tx.venda.create({
        data: {
          vendedorId,
          produtoId: produto.id,
          quantidade: dados.quantidade,
          formaPagamento: dados.formaPagamento,
          valorUnitario: produto.precoVenda,
          custoUnitario: produto.precoCusto,
          valorTotal: simulacao?.valorTotal ?? valorOriginal,
          ehFiado,
          ...(simulacao && dados.fiado
            ? {
                fiado: {
                  create: {
                    clienteNome: dados.fiado.clienteNome,
                    clienteTelefone: '',
                    numParcelas: dados.fiado.numParcelas,
                    taxaJuros: 0,
                    valorOriginal,
                    valorComJuros: valorFinal,
                    parcelas: {
                      create: simulacao.parcelas.map((parcela) => ({
                        numero: parcela.numero,
                        valor: parcela.valor,
                        dataVencimento: inicioDoDia(parcela.dataVencimento),
                      })),
                    },
                  },
                },
              }
            : {}),
        },
        include: includeVenda,
      })
    })

    res.status(201).json({
      venda: vendaPublica(venda, req.usuario!.perfil),
      mensagem: ehFiado
        ? 'Venda fiado registrada com sucesso.'
        : 'Venda registrada com sucesso.',
    })
  }),
)

/** GET /api/vendas — vendedor vê só as próprias; gerente vê todas. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const perfil = req.usuario!.perfil
    const periodo = resolverPeriodo(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )
    const forma = String(req.query.formaPagamento ?? '')
    const busca = String(req.query.busca ?? '').trim()
    const tipo = String(req.query.tipo ?? 'perfume')
    if (perfil !== 'gerente' && tipo === 'remedio') {
      throw new HttpError(403, 'Você não tem acesso aos remédios.')
    }

    const where: Prisma.VendaWhereInput = {
      dataVenda: { gte: periodo.inicio, lt: periodo.fim },
      produto: { is: { tipo } },
    }

    if (perfil === 'vendedor') {
      where.vendedorId = req.usuario!.id
    } else {
      const vendedorId = String(req.query.vendedorId ?? '')
      if (vendedorId) where.vendedorId = vendedorId
    }

    if (['dinheiro', 'pix', 'cartao', 'fiado'].includes(forma)) {
      where.formaPagamento = forma
    }

    if (busca) {
      where.OR = [
        { produto: { is: { nome: { contains: busca } } } },
        { produto: { is: { marca: { contains: busca } } } },
        { fiado: { is: { clienteNome: { contains: busca } } } },
        { vendedor: { is: { nome: { contains: busca } } } },
      ]
    }

    const [vendas, total] = await Promise.all([
      prisma.venda.findMany({
        where,
        include: includeVenda,
        orderBy: { dataVenda: 'desc' },
        take: 1000,
      }),
      prisma.venda.count({ where }),
    ])

    res.json({
      vendas: vendas.map((v) => vendaPublica(v, perfil)),
      total,
      periodo: { de: periodo.de, ate: periodo.ate },
    })
  }),
)

/**
 * GET /api/vendas/resumo
 * Cards da área do vendedor (e também usados pelo gerente, se filtrar).
 * Totais de hoje e do mês corrente + valores a receber de fiados.
 */
router.get(
  '/resumo',
  asyncHandler(async (req, res) => {
    const perfil = req.usuario!.perfil
    const hoje = hojeISO()
    const inicioMes = `${hoje.slice(0, 8)}01`
    const tipo = String(req.query.tipo ?? 'perfume')
    if (perfil !== 'gerente' && tipo === 'remedio') {
      throw new HttpError(403, 'Você não tem acesso aos remédios.')
    }

    const escopo: Prisma.VendaWhereInput = { produto: { is: { tipo } } }
    const escopoFiado: Prisma.FiadoWhereInput = {
      venda: { is: { produto: { is: { tipo } } } },
    }

    if (perfil === 'vendedor') {
      escopo.vendedorId = req.usuario!.id
      escopoFiado.venda = {
        is: { vendedorId: req.usuario!.id, produto: { is: { tipo } } },
      }
    } else {
      const vendedorId = String(req.query.vendedorId ?? '')
      if (vendedorId) {
        escopo.vendedorId = vendedorId
        escopoFiado.venda = {
          is: { vendedorId, produto: { is: { tipo } } },
        }
      }
    }

    const [vendasHoje, vendasMes, fiados] = await Promise.all([
      prisma.venda.findMany({
        where: {
          ...escopo,
          dataVenda: { gte: inicioDoDia(hoje), lt: fimDoDia(hoje) },
        },
        select: {
          valorTotal: true,
          valorUnitario: true,
          custoUnitario: true,
          quantidade: true,
        },
      }),
      prisma.venda.findMany({
        where: {
          ...escopo,
          dataVenda: { gte: inicioDoDia(inicioMes), lt: fimDoDia(hoje) },
        },
        select: {
          valorTotal: true,
          valorUnitario: true,
          custoUnitario: true,
          quantidade: true,
        },
      }),
      prisma.fiado.findMany({
        where: escopoFiado,
        include: { parcelas: true },
      }),
    ])

    const somar = (vendas: typeof vendasHoje) =>
      arredondar(vendas.reduce((s, v) => s + v.valorTotal, 0))
    const lucroMes = arredondar(
      vendasMes.reduce(
        (s, v) => s + (v.valorUnitario - v.custoUnitario) * v.quantidade,
        0,
      ),
    )

    let aReceber = 0
    let aReceberAtrasado = 0
    let fiadosAbertos = 0
    let fiadosAtrasados = 0
    for (const fiado of fiados) {
      const resumo = resumoFiado(fiado.parcelas, hoje)
      if (resumo.status !== 'pago') {
        fiadosAbertos++
        aReceber = arredondar(aReceber + resumo.saldo)
      }
      if (resumo.status === 'atrasado') {
        fiadosAtrasados++
        aReceberAtrasado = arredondar(aReceberAtrasado + resumo.saldo)
      }
    }

    const mes = {
      total: somar(vendasMes),
      quantidade: vendasMes.length,
      ticketMedio: vendasMes.length
        ? arredondar(somar(vendasMes) / vendasMes.length)
        : 0,
      ...(perfil === 'gerente' ? { lucro: lucroMes } : {}),
    }

    res.json({
      hoje: { total: somar(vendasHoje), quantidade: vendasHoje.length },
      mes,
      aReceber: {
        total: aReceber,
        atrasado: aReceberAtrasado,
        fiadosAbertos,
        fiadosAtrasados,
      },
    })
  }),
)

/** GET /api/vendas/:id — detalhe com validação de acesso. */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const venda = await prisma.venda.findUnique({
      where: { id: req.params.id },
      include: includeVenda,
    })
    if (!venda) throw new HttpError(404, 'Venda não encontrada.')
    if (
      req.usuario!.perfil === 'vendedor' &&
      venda.vendedorId !== req.usuario!.id
    ) {
      throw new HttpError(403, 'Você só pode ver as suas próprias vendas.')
    }
    res.json({ venda: vendaPublica(venda, req.usuario!.perfil) })
  }),
)

export default router
