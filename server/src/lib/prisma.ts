import { PrismaClient } from '@prisma/client'

/**
 * Instância única do Prisma Client.
 * Em desenvolvimento o `tsx watch` recarrega o processo, mas o Prisma gerencia
 * o pool de conexões do SQLite automaticamente.
 */
export const prisma = new PrismaClient()
