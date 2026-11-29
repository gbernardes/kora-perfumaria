import { Router } from 'express'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { arredondar, asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar } from '../middleware/auth'
import { dataISOValida } from '../lib/datas'
import { fiadoPublico } from '../lib/serializers'
import { calcularParcelas } from '../services/fiado'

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

const simularSchema = z.object({
  valorFinal: z.coerce
    .number()
    .positive('O valor do fiado deve ser maior que zero.'),
  numParcelas: z.coerce
    .number()
    .int()
    .min(1, 'Mínimo de 1 parcela.')
    .max(24, 'O limite é de 24 parcelas.'),
  primeiraParcela: z
    .string()
    .refine(dataISOValida, 'Informe uma data válida para a primeira parcela.'),
})

/**
 * POST /api/fiados/simular
 * Prévia usada na tela de venda: divide o valor combinado em parcelas iguais
 * e mostra os vencimentos antes de confirmar. Sem juros.
 */
router.post(
  '/simular',
  asyncHandler(async (req, res) => {
    const dados = validar(simularSchema, req.body)
    res.json(
      calcularParcelas(
        arredondar(dados.valorFinal),
        dados.numParcelas,
        dados.primeiraParcela,
      ),
    )
  }),
)

/**
 * GET /api/fiados
 * Vendedor: somente fiados das próprias vendas.
 * Gerente: todos, podendo filtrar por vendedor, cliente e status calculado.
 */
router.get(
  '/',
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
    } else {
      const vendedorId = String(req.query.vendedorId ?? '')
      if (vendedorId) {
        where.venda = { is: { vendedorId, produto: { is: { tipo } } } }
      }
    }

    const busca = String(req.query.busca ?? '').trim()
    if (busca) {
      where.OR = [{ clienteNome: { contains: busca } }]
    }

    const statusFiltro = String(req.query.status ?? 'todos')
    const vencidos = String(req.query.vencidos ?? '') === '1'

    const fiados = await prisma.fiado.findMany({
      where,
      include: includeFiado,
      orderBy: { criadoEm: 'desc' },
      take: 1000,
    })

    const todos = fiados.map((f) => fiadoPublico(f, perfil))

    // "Em atraso" = somente as parcelas vencidas e ainda não pagas.
    // O saldo de parcelas futuras de um fiado atrasado continua em aberto.
    const totalAtrasado = arredondar(
      todos.reduce(
        (soma, f) =>
          soma +
          f.parcelas
            .filter((p) => p.atrasada && !p.pago)
            .reduce((s, p) => s + p.valor, 0),
        0,
      ),
    )

    const resumo = {
      totalAberto: arredondar(
        todos
          .filter((f) => f.status !== 'pago')
          .reduce((s, f) => s + f.saldo, 0),
      ),
      totalAtrasado,
      totalRecebido: arredondar(
        todos.reduce((s, f) => s + f.totalPago, 0),
      ),
      abertos: todos.filter((f) => f.status !== 'pago').length,
      atrasados: todos.filter((f) => f.status === 'atrasado').length,
      pagos: todos.filter((f) => f.status === 'pago').length,
    }

    let filtrados = todos
    if (['pendente', 'atrasado', 'pago'].includes(statusFiltro)) {
      filtrados = filtrados.filter((f) => f.status === statusFiltro)
    }
    if (vencidos) {
      filtrados = filtrados.filter((f) => f.status === 'atrasado')
    }

    res.json({ fiados: filtrados, total: filtrados.length, resumo })
  }),
)

/** GET /api/fiados/:id — detalhe (com controle de acesso). */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const fiado = await prisma.fiado.findUnique({
      where: { id: req.params.id },
      include: includeFiado,
    })
    if (!fiado) throw new HttpError(404, 'Fiado não encontrado.')
    if (
      req.usuario!.perfil === 'vendedor' &&
      fiado.venda.vendedorId !== req.usuario!.id
    ) {
      throw new HttpError(403, 'Você só pode ver os seus próprios fiados.')
    }
    res.json({ fiado: fiadoPublico(fiado, req.usuario!.perfil) })
  }),
)

const baixaSchema = z.object({
  pago: z.boolean().optional().default(true),
})

/**
 * PATCH /api/fiados/parcelas/:id/pagar
 * Dá baixa (ou desfaz, para gerente) em uma parcela. O status do fiado é
 * recalculado a partir de todas as parcelas — não existe campo "status" fixo.
 */
router.patch(
  '/parcelas/:id/pagar',
  asyncHandler(async (req, res) => {
    const { pago } = validar(baixaSchema, req.body ?? {})
    const parcela = await prisma.parcelaFiado.findUnique({
      where: { id: req.params.id },
      include: {
        fiado: {
          include: {
            venda: { select: { vendedorId: true } },
          },
        },
      },
    })
    if (!parcela) throw new HttpError(404, 'Parcela não encontrada.')

    if (
      req.usuario!.perfil === 'vendedor' &&
      parcela.fiado.venda.vendedorId !== req.usuario!.id
    ) {
      throw new HttpError(
        403,
        'Você só pode dar baixa em parcelas das suas vendas.',
      )
    }
    if (!pago && req.usuario!.perfil !== 'gerente') {
      throw new HttpError(
        403,
        'Somente o gerente pode desfazer uma baixa de parcela.',
      )
    }
    if (parcela.pago === pago) {
      throw new HttpError(
        400,
        pago ? 'Esta parcela já está paga.' : 'Esta parcela já está em aberto.',
      )
    }

    await prisma.parcelaFiado.update({
      where: { id: parcela.id },
      data: {
        pago,
        dataPagamento: pago ? new Date() : null,
      },
    })

    const atualizado = await prisma.fiado.findUnique({
      where: { id: parcela.fiadoId },
      include: includeFiado,
    })

    res.json({
      fiado: fiadoPublico(atualizado!, req.usuario!.perfil),
      mensagem: pago ? 'Parcela marcada como paga.' : 'Baixa desfeita.',
    })
  }),
)

export default router
