import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'
import { produtoPublico } from '../lib/serializers'
import { obterEstoqueMinimoPadrao } from '../services/fiado'

const router = Router()
router.use(autenticar)

const produtoSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome do perfume.').max(120),
  marca: z.string().trim().min(1, 'Informe a marca.').max(80),
  volumeMl: z.coerce
    .number()
    .int('O volume deve ser um número inteiro.')
    .min(1, 'O volume deve ser maior que zero.')
    .max(5000),
  genero: z.enum(['masculino', 'feminino', 'unissex'], {
    errorMap: () => ({ message: 'Gênero inválido.' }),
  }),
  tipo: z.enum(['perfume', 'remedio']).default('perfume'),
  precoCusto: z.coerce.number().min(0, 'O custo não pode ser negativo.'),
  precoVenda: z.coerce.number().min(0, 'O preço de venda não pode ser negativo.'),
  estoque: z.coerce.number().int().min(0, 'O estoque não pode ser negativo.'),
  estoqueMinimo: z.coerce
    .number()
    .int()
    .min(0, 'O estoque mínimo não pode ser negativo.'),
})

const criarSchema = produtoSchema.extend({
  // Se não informado, usa o estoque mínimo padrão das configurações.
  estoqueMinimo: z.coerce.number().int().min(0).optional(),
  tipo: z.enum(['perfume', 'remedio']).optional(),
})

const atualizarSchema = produtoSchema.partial()

const estoqueSchema = z
  .object({
    quantidade: z.coerce
      .number()
      .int()
      .min(0, 'A quantidade não pode ser negativa.'),
    operacao: z.enum(['repor', 'ajustar']),
  })
  .refine((d) => d.operacao !== 'repor' || d.quantidade > 0, {
    message: 'Informe uma quantidade maior que zero para repor.',
    path: ['quantidade'],
  })

/**
 * GET /api/produtos
 * Vendedor: somente ativos e sem preço de custo.
 * Gerente: pode incluir inativos e vê custo/margem.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const perfil = req.usuario!.perfil
    const busca = String(req.query.busca ?? '').trim()
    const tipo = String(req.query.tipo ?? 'perfume')
    if (perfil !== 'gerente' && tipo === 'remedio') {
      throw new HttpError(403, 'Você não tem acesso aos remédios.')
    }
    const incluirInativos =
      perfil === 'gerente' && String(req.query.incluirInativos ?? '') === '1'
    const apenasBaixo = String(req.query.estoqueBaixo ?? '') === '1'

    const produtos = await prisma.produto.findMany({
      where: {
        ativo: incluirInativos ? undefined : true,
        tipo,
        ...(busca
          ? {
              OR: [
                { nome: { contains: busca } },
                { marca: { contains: busca } },
              ],
            }
          : {}),
      },
      orderBy: [{ nome: 'asc' }, { marca: 'asc' }],
    })

    const filtrados = apenasBaixo
      ? produtos.filter((p) => p.estoque <= p.estoqueMinimo)
      : produtos

    res.json({
      produtos: filtrados.map((p) => produtoPublico(p, perfil)),
      total: filtrados.length,
    })
  }),
)

/** POST /api/produtos — cadastro (somente gerente). */
router.post(
  '/',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const dados = validar(criarSchema, req.body)
    const produto = await prisma.produto.create({
      data: {
        ...dados,
        tipo: dados.tipo ?? 'perfume',
        estoqueMinimo:
          dados.estoqueMinimo ?? (await obterEstoqueMinimoPadrao()),
      },
    })
    res.status(201).json({
      produto: produtoPublico(produto, 'gerente'),
      mensagem: 'Produto cadastrado com sucesso.',
    })
  }),
)

/** PUT /api/produtos/:id — edição (somente gerente). */
router.put(
  '/:id',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const dados = validar(atualizarSchema, req.body)
    if (!Object.keys(dados).length) {
      throw new HttpError(400, 'Nenhum campo para atualizar.')
    }
    const existe = await prisma.produto.findUnique({
      where: { id: req.params.id },
    })
    if (!existe) throw new HttpError(404, 'Produto não encontrado.')

    const produto = await prisma.produto.update({
      where: { id: req.params.id },
      data: dados,
    })
    res.json({
      produto: produtoPublico(produto, 'gerente'),
      mensagem: 'Produto atualizado.',
    })
  }),
)

/**
 * DELETE /api/produtos/:id
 * Se o produto já tem vendas, é apenas desativado para preservar o histórico.
 */
router.delete(
  '/:id',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const produto = await prisma.produto.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { vendas: true } } },
    })
    if (!produto) throw new HttpError(404, 'Produto não encontrado.')

    if (produto._count.vendas > 0) {
      await prisma.produto.update({
        where: { id: produto.id },
        data: { ativo: false },
      })
      res.json({
        mensagem:
          'Produto desativado. O histórico de vendas foi preservado e ele não aparece mais para os vendedores.',
        desativado: true,
      })
      return
    }

    await prisma.produto.delete({ where: { id: produto.id } })
    res.json({ mensagem: 'Produto excluído.', desativado: false })
  }),
)

/** PATCH /api/produtos/:id/reativar — volta o produto ao catálogo. */
router.patch(
  '/:id/reativar',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const produto = await prisma.produto.findUnique({
      where: { id: req.params.id },
    })
    if (!produto) throw new HttpError(404, 'Produto não encontrado.')
    const atualizado = await prisma.produto.update({
      where: { id: produto.id },
      data: { ativo: true },
    })
    res.json({
      produto: produtoPublico(atualizado, 'gerente'),
      mensagem: 'Produto reativado.',
    })
  }),
)

/**
 * PATCH /api/produtos/:id/estoque
 * operacao "repor": soma ao estoque atual.
 * operacao "ajustar": define o estoque para o valor informado.
 */
router.patch(
  '/:id/estoque',
  exigirGerente,
  asyncHandler(async (req, res) => {
    const { quantidade, operacao } = validar(estoqueSchema, req.body)
    const produto = await prisma.produto.findUnique({
      where: { id: req.params.id },
    })
    if (!produto) throw new HttpError(404, 'Produto não encontrado.')

    const novoEstoque =
      operacao === 'repor' ? produto.estoque + quantidade : quantidade
    if (novoEstoque < 0) {
      throw new HttpError(400, 'O estoque não pode ficar negativo.')
    }

    const atualizado = await prisma.produto.update({
      where: { id: produto.id },
      data: { estoque: novoEstoque },
    })

    res.json({
      produto: produtoPublico(atualizado, 'gerente'),
      mensagem:
        operacao === 'repor'
          ? `Estoque reposto. Agora são ${atualizado.estoque} unidade(s).`
          : `Estoque ajustado para ${atualizado.estoque} unidade(s).`,
    })
  }),
)

export default router
