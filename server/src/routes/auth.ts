import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, validar } from '../lib/http'
import { autenticar, gerarToken } from '../middleware/auth'

const router = Router()

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Informe o e-mail.' })
    .trim()
    .toLowerCase()
    .email('Informe um e-mail válido.'),
  senha: z
    .string({ required_error: 'Informe a senha.' })
    .min(1, 'Informe a senha.'),
})

/** POST /api/auth/login — retorna token JWT (7 dias) + dados do usuário. */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, senha } = validar(loginSchema, req.body)

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    // Mensagem genérica para não revelar se o e-mail existe.
    if (!usuario || !(await bcrypt.compare(senha, usuario.senhaHash))) {
      throw new HttpError(401, 'E-mail ou senha inválidos.')
    }
    if (!usuario.ativo) {
      throw new HttpError(403, 'Usuário desativado. Procure o gerente.')
    }

    res.json({
      token: gerarToken(usuario.id),
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
        ativo: usuario.ativo,
      },
    })
  }),
)

/** GET /api/auth/me — valida a sessão persistida no navegador. */
router.get(
  '/me',
  autenticar,
  asyncHandler(async (req, res) => {
    res.json({ usuario: req.usuario })
  }),
)

const senhaSchema = z.object({
  senhaAtual: z.string().min(1, 'Informe a senha atual.'),
  novaSenha: z
    .string()
    .min(6, 'A nova senha deve ter pelo menos 6 caracteres.')
    .max(100),
})

/** POST /api/auth/alterar-senha — troca a própria senha. */
router.post(
  '/alterar-senha',
  autenticar,
  asyncHandler(async (req, res) => {
    const { senhaAtual, novaSenha } = validar(senhaSchema, req.body)
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario!.id },
    })
    if (!usuario) throw new HttpError(404, 'Usuário não encontrado.')

    const confere = await bcrypt.compare(senhaAtual, usuario.senhaHash)
    if (!confere) throw new HttpError(400, 'Senha atual incorreta.')

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: { senhaHash: await bcrypt.hash(novaSenha, 10) },
    })
    res.json({ mensagem: 'Senha alterada com sucesso.' })
  }),
)

export default router
