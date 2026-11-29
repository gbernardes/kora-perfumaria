import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { ZodError, type ZodSchema } from 'zod'

/** Erro de negócio com status HTTP explícito. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

/**
 * Envolve handlers assíncronos para que rejeições cheguem ao middleware de erro.
 * Sem isso, o Express 4 não captura `throw` dentro de funções async.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

/**
 * Valida o corpo/query com Zod e devolve os dados tipados.
 * A primeira mensagem de erro é usada como mensagem amigável para o frontend.
 */
export function validar<T>(schema: ZodSchema<T>, dados: unknown): T {
  const resultado = schema.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    throw new HttpError(400, primeiro?.message ?? 'Dados inválidos.')
  }
  return resultado.data
}

/** Arredonda valores monetários para 2 casas, evitando erros de ponto flutuante. */
export function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100
}

/** Handler final de erros da API. */
export function tratarErros(
  erro: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (erro instanceof HttpError) {
    res.status(erro.status).json({ erro: erro.message })
    return
  }

  if (erro instanceof ZodError) {
    res.status(400).json({
      erro: erro.issues[0]?.message ?? 'Dados inválidos.',
      detalhes: erro.issues,
    })
    return
  }

  // Erros conhecidos do Prisma
  const prismaErro = erro as { code?: string; meta?: { target?: string[] } }
  if (prismaErro?.code === 'P2002') {
    const campo = prismaErro.meta?.target?.join(', ') ?? 'campo único'
    res.status(409).json({ erro: `Já existe um registro com este ${campo}.` })
    return
  }
  if (prismaErro?.code === 'P2025') {
    res.status(404).json({ erro: 'Registro não encontrado.' })
    return
  }

  console.error('[API] Erro inesperado:', erro)
  res.status(500).json({ erro: 'Erro interno do servidor.' })
}
