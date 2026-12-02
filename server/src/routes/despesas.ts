import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { arredondar, asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'
import {
  dataISOValida,
  hojeISO,
  inicioDoDia,
  resolverPeriodo,
} from '../lib/datas'

const router = Router()
// Despesas são informações financeiras: somente o gerente acessa.
router.use(autenticar, exigirGerente)

export const categoriasDespesa = [
  'aluguel',
  'energia',
  'agua',
  'internet',
  'salario',
  'compra',
  'marketing',
  'imposto',
  'outros',
] as const

const despesaSchema = z.object({
  descricao: z
    .string()
    .trim()
    .min(2, 'Informe a descrição da despesa.')
    .max(160, 'A descrição deve ter no máximo 160 caracteres.'),
  categoria: z.enum(categoriasDespesa).default('outros'),
  tipo: z.enum(['perfume', 'remedio', 'geral']).default('geral'),
  valor: z.coerce
    .number()
    .positive('O valor da despesa deve ser maior que zero.'),
  data: z.string().optional(),
})

function serializar(despesa: {
  id: string
  descricao: string
  categoria: string
  tipo: string
  valor: number
  data: Date
}) {
  return {
    id: despesa.id,
    descricao: despesa.descricao,
    categoria: despesa.categoria,
    tipo:
      despesa.tipo === 'perfume' || despesa.tipo === 'remedio'
        ? despesa.tipo
        : 'geral',
    valor: arredondar(despesa.valor),
    data: despesa.data.toISOString(),
  }
}

/** GET /api/despesas?de=aaaa-mm-dd&ate=aaaa-mm-dd&tipo=perfume|remedio|geral */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const periodo = resolverPeriodo(
      req.query.de ? String(req.query.de) : undefined,
      req.query.ate ? String(req.query.ate) : undefined,
    )
    const tipo = String(req.query.tipo ?? '')

    const where: Prisma.DespesaWhereInput = {
      data: { gte: periodo.inicio, lt: periodo.fim },
    }
    if (tipo === 'perfume' || tipo === 'remedio' || tipo === 'geral') {
      where.tipo = tipo
    }

    const despesas = await prisma.despesa.findMany({
      where,
      orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }],
    })

    res.json({
      despesas: despesas.map(serializar),
      total: arredondar(despesas.reduce((soma, d) => soma + d.valor, 0)),
      periodo: { de: periodo.de, ate: periodo.ate },
    })
  }),
)

/** POST /api/despesas — lança um gasto (somente gerente). */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const dados = validar(despesaSchema, req.body)
    const dataISO = dados.data || hojeISO()
    if (!dataISOValida(dataISO)) {
      throw new HttpError(400, 'Data inválida. Use o formato aaaa-mm-dd.')
    }

    const despesa = await prisma.despesa.create({
      data: {
        descricao: dados.descricao,
        categoria: dados.categoria,
        tipo: dados.tipo,
        valor: arredondar(dados.valor),
        data: inicioDoDia(dataISO),
      },
    })

    res.status(201).json({
      despesa: serializar(despesa),
      mensagem: 'Despesa lançada com sucesso.',
    })
  }),
)

/** DELETE /api/despesas/:id */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const despesa = await prisma.despesa.findUnique({
      where: { id: req.params.id },
    })
    if (!despesa) throw new HttpError(404, 'Despesa não encontrada.')

    await prisma.despesa.delete({ where: { id: despesa.id } })
    res.json({ mensagem: 'Despesa removida.' })
  }),
)

export default router
