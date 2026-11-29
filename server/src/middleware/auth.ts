import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma'
import { HttpError } from '../lib/http'

export type Perfil = 'gerente' | 'vendedor'

export interface UsuarioAutenticado {
  id: string
  nome: string
  email: string
  perfil: Perfil
  ativo: boolean
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado
    }
  }
}

export const JWT_SECRET =
  process.env.JWT_SECRET || 'kora-dev-secret-nao-use-em-producao'
export const JWT_EXPIRACAO = '7d'

export function gerarToken(usuarioId: string): string {
  return jwt.sign({ sub: usuarioId }, JWT_SECRET, {
    expiresIn: JWT_EXPIRACAO,
  })
}

/**
 * Middleware de autenticação: exige "Authorization: Bearer <token>".
 * O usuário é recarregado do banco a cada requisição para que desativações e
 * mudanças de perfil tenham efeito imediato (sem esperar o token expirar).
 */
export async function autenticar(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new HttpError(401, 'Sessão expirada. Faça login novamente.')
    }

    const token = header.slice(7).trim()
    let payload: jwt.JwtPayload
    try {
      payload = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload
    } catch {
      throw new HttpError(401, 'Sessão inválida ou expirada. Faça login novamente.')
    }

    const id = typeof payload.sub === 'string' ? payload.sub : ''
    if (!id) throw new HttpError(401, 'Token inválido.')

    const usuario = await prisma.usuario.findUnique({ where: { id } })
    if (!usuario || !usuario.ativo) {
      throw new HttpError(401, 'Usuário inativo ou inexistente.')
    }

    req.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil === 'gerente' ? 'gerente' : 'vendedor',
      ativo: usuario.ativo,
    }
    next()
  } catch (erro) {
    next(erro)
  }
}

/** Middleware de autorização: apenas gerentes. */
export function exigirGerente(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.usuario?.perfil !== 'gerente') {
    next(new HttpError(403, 'Acesso restrito ao gerente.'))
    return
  }
  next()
}
