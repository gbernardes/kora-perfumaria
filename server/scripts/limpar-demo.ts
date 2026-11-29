import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Mantém somente os perfumes cadastrados pelo cliente (comparação sem acentos/maiúsculas).
const nomesCliente = [
  'mahir legacy',
  'victoria',
  'vanilla p',
  'gris',
  'kobra',
  'vantage',
  'equinox',
  'delilah blanc',
  'yara tous',
  'angham',
]

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

async function main() {
  const produtos = await prisma.produto.findMany({
    include: { _count: { select: { vendas: true } } },
  })

  for (const produto of produtos) {
    // O usuário pediu explicitamente para NÃO mexer nos body splash.
    if (normalizar(produto.nome).startsWith('body splash')) {
      console.log(`Preservado: ${produto.nome} (${produto.marca})`)
      continue
    }
    // Duplicata antiga da Victoria (marca em minúsculas, preços diferentes).
    if (produto.nome === 'Victoria' && produto.marca === 'lattafa') {
      if (produto._count.vendas === 0) {
        await prisma.produto.delete({ where: { id: produto.id } })
        console.log('Removida duplicata: Victoria (lattafa)')
      }
      continue
    }
    if (nomesCliente.includes(normalizar(produto.nome))) continue
    if (produto._count.vendas > 0) {
      // Preserva o histórico financeiro: só esconde do catálogo.
      await prisma.produto.update({
        where: { id: produto.id },
        data: { ativo: false },
      })
      console.log(`Inativado (tem ${produto._count.vendas} venda(s)): ${produto.nome}`)
      continue
    }
    await prisma.produto.delete({ where: { id: produto.id } })
    console.log(`Removido: ${produto.nome} (${produto.marca})`)
  }

  console.log(`\nTotal no banco: ${await prisma.produto.count()} produtos.`)
  console.log(
    `Ativos no catálogo: ${await prisma.produto.count({ where: { ativo: true } })}.`,
  )
}

main()
  .catch((erro) => {
    console.error('Erro ao limpar:', erro instanceof Error ? erro.message : erro)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
