import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar, exigirGerente } from '../middleware/auth'

const router = Router()
router.use(autenticar, exigirGerente)

const criarSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome completo.').max(120),
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido.'),
  senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.').max(100),
  perfil: z.enum(['gerente', 'vendedor'], {
    errorMap: () => ({ message: 'Perfil inválido.' }),
  }),
})

const atualizarSchema = z.object({
  nome: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.').max(100).optional(),
  perfil: z.enum(['gerente', 'vendedor']).optional(),
  ativo: z.boolean().optional(),
})

const publico = {
  id: true,
  nome: true,
  email: true,
  perfil: true,
  ativo: true,
  criadoEm: true,
} as const

/** GET /api/usuarios — lista a equipe (somente gerente). */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const usuarios = await prisma.usuario.findMany({
      select: publico,
      orderBy: [{ ativo: 'desc' }, { nome: 'asc' }],
    })
    res.json({ usuarios })
  }),
)

/** POST /api/usuarios — cria vendedor ou gerente. */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const dados = validar(criarSchema, req.body)
    const existe = await prisma.usuario.findUnique({
      where: { email: dados.email },
    })
    if (existe) throw new HttpError(409, 'Já existe um usuário com este e-mail.')

    const usuario = await prisma.usuario.create({
      data: {
        nome: dados.nome,
        email: dados.email,
        senhaHash: await bcrypt.hash(dados.senha, 10),
        perfil: dados.perfil,
        ativo: true,
      },
      select: publico,
    })
    res.status(201).json({ usuario, mensagem: 'Usuário criado com sucesso.' })
  }),
)

/**
 * PUT /api/usuarios/:id — edita dados, redefine senha, ativa/desativa.
 * Proteções para não trancar o sistema:
 * - gerente não pode desativar a si mesmo;
 * - gerente não pode rebaixar a si mesmo;
 * - não é possível deixar o sistema sem nenhum gerente ativo.
 */
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const dados = validar(atualizarSchema, req.body)
    const alvo = await prisma.usuario.findUnique({
      where: { id: req.params.id },
    })
    if (!alvo) throw new HttpError(404, 'Usuário não encontrado.')

    const souEu = alvo.id === req.usuario!.id
    if (souEu && dados.ativo === false) {
      throw new HttpError(400, 'Você não pode desativar a sua própria conta.')
    }
    if (souEu && dados.perfil && dados.perfil !== 'gerente') {
      throw new HttpError(
        400,
        'Você não pode remover o seu próprio acesso de gerente.',
      )
    }

    const deixaraDeSerGerenteAtivo =
      alvo.perfil === 'gerente' &&
      alvo.ativo &&
      (dados.ativo === false || dados.perfil === 'vendedor')

    if (deixaraDeSerGerenteAtivo) {
      const gerentesAtivos = await prisma.usuario.count({
        where: { perfil: 'gerente', ativo: true },
      })
      if (gerentesAtivos <= 1) {
        throw new HttpError(
          400,
          'O sistema precisa de pelo menos um gerente ativo.',
        )
      }
    }

    if (dados.email && dados.email !== alvo.email) {
      const emailEmUso = await prisma.usuario.findUnique({
        where: { email: dados.email },
      })
      if (emailEmUso) {
        throw new HttpError(409, 'Já existe um usuário com este e-mail.')
      }
    }

    const usuario = await prisma.usuario.update({
      where: { id: alvo.id },
      data: {
        ...(dados.nome !== undefined ? { nome: dados.nome } : {}),
        ...(dados.email !== undefined ? { email: dados.email } : {}),
        ...(dados.perfil !== undefined ? { perfil: dados.perfil } : {}),
        ...(dados.ativo !== undefined ? { ativo: dados.ativo } : {}),
        ...(dados.senha
          ? { senhaHash: await bcrypt.hash(dados.senha, 10) }
          : {}),
      },
      select: publico,
    })

    res.json({ usuario, mensagem: 'Usuário atualizado.' })
  }),
)

export default router
