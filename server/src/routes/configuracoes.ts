import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'
import {
  CHAVE_ESTOQUE_MINIMO,
  CHAVE_TAXAS,
  obterEstoqueMinimoPadrao,
  obterFaixasJuros,
  validarFaixas,
} from '../services/fiado'

const router = Router()
router.use(autenticar, exigirGerente)

const configSchema = z.object({
  taxasJuros: z
    .array(
      z.object({
        min: z.coerce.number().int(),
        max: z.coerce.number().int(),
        taxa: z.coerce.number(),
      }),
    )
    .min(1, 'Cadastre pelo menos uma faixa de juros.'),
  estoqueMinimoPadrao: z.coerce
    .number()
    .int()
    .min(0, 'O estoque mínimo não pode ser negativo.')
    .max(10000),
})

/** GET /api/configuracoes — taxas de juros e estoque mínimo padrão. */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [taxasJuros, estoqueMinimoPadrao] = await Promise.all([
      obterFaixasJuros(),
      obterEstoqueMinimoPadrao(),
    ])
    res.json({ taxasJuros, estoqueMinimoPadrao })
  }),
)

/**
 * PUT /api/configuracoes
 * As faixas devem ser contínuas (1-2, 3-4, 5-999...) para que qualquer número
 * de parcelas tenha uma taxa definida. Alterações valem para NOVOS fiados;
 * fiados antigos mantêm a taxa congelada no momento da venda.
 */
router.put(
  '/',
  asyncHandler(async (req, res) => {
    const dados = validar(configSchema, req.body)
    const faixas = [...dados.taxasJuros].sort((a, b) => a.min - b.min)
    const erro = validarFaixas(faixas)
    if (erro) throw new HttpError(400, erro)

    await prisma.$transaction([
      prisma.configuracao.upsert({
        where: { chave: CHAVE_TAXAS },
        create: { chave: CHAVE_TAXAS, valor: JSON.stringify(faixas) },
        update: { valor: JSON.stringify(faixas) },
      }),
      prisma.configuracao.upsert({
        where: { chave: CHAVE_ESTOQUE_MINIMO },
        create: {
          chave: CHAVE_ESTOQUE_MINIMO,
          valor: String(dados.estoqueMinimoPadrao),
        },
        update: { valor: String(dados.estoqueMinimoPadrao) },
      }),
    ])

    res.json({
      taxasJuros: faixas,
      estoqueMinimoPadrao: dados.estoqueMinimoPadrao,
      mensagem: 'Configurações salvas.',
    })
  }),
)

export default router
