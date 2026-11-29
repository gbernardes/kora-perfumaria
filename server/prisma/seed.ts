import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

/**
 * Seed inicial:
 * - Gerente padrão: admin@perfumaria.com / 200211
 * - Vendedor de demonstração: vendedor@perfumaria.com / vendedor123
 * - Configurações de juros do fiado e estoque mínimo
 * - Catálogo de exemplo (apenas se ainda não houver produtos)
 *
 * É idempotente: rodar novamente não duplica usuários/produtos.
 * Atenção: rodar o seed novamente RESETA as senhas dos usuários padrão.
 */
async function main() {
  const senhaGerente = await bcrypt.hash('200211', 10)
  const senhaVendedor = await bcrypt.hash('vendedor123', 10)

  const gerente = await prisma.usuario.upsert({
    where: { email: 'admin@perfumaria.com' },
    // Não sobrescreve a senha: em produção o gerente pode trocá-la e um
    // redeploy não deve devolver a senha padrão.
    update: {
      nome: 'Administrador',
      perfil: 'gerente',
      ativo: true,
    },
    create: {
      nome: 'Administrador',
      email: 'admin@perfumaria.com',
      senhaHash: senhaGerente,
      perfil: 'gerente',
      ativo: true,
    },
  })

  const vendedor = await prisma.usuario.upsert({
    where: { email: 'vendedor@perfumaria.com' },
    update: {
      nome: 'Carla Mendes',
      perfil: 'vendedor',
      ativo: true,
    },
    create: {
      nome: 'Carla Mendes',
      email: 'vendedor@perfumaria.com',
      senhaHash: senhaVendedor,
      perfil: 'vendedor',
      ativo: true,
    },
  })

  const configuracoes = [
    {
      chave: 'taxas_juros',
      valor: JSON.stringify([
        { min: 1, max: 2, taxa: 10 },
        { min: 3, max: 4, taxa: 15 },
        { min: 5, max: 999, taxa: 20 },
      ]),
    },
    { chave: 'estoque_minimo_padrao', valor: '3' },
  ]

  for (const config of configuracoes) {
    await prisma.configuracao.upsert({
      where: { chave: config.chave },
      update: {},
      create: config,
    })
  }

  const totalProdutos = await prisma.produto.count()
  if (totalProdutos === 0) {
    const produtos = [
      {
        nome: 'Noir Absolu',
        marca: 'Maison Élan',
        volumeMl: 100,
        genero: 'masculino',
        precoCusto: 145,
        precoVenda: 289.9,
        estoque: 12,
        estoqueMinimo: 3,
      },
      {
        nome: 'Rose Éternelle',
        marca: 'Maison Élan',
        volumeMl: 75,
        genero: 'feminino',
        precoCusto: 120,
        precoVenda: 249.9,
        estoque: 8,
        estoqueMinimo: 3,
      },
      {
        nome: 'Acqua Fresca',
        marca: 'Verano',
        volumeMl: 120,
        genero: 'unissex',
        precoCusto: 89,
        precoVenda: 179.9,
        estoque: 4,
        estoqueMinimo: 5,
      },
      {
        nome: 'Oud Royal',
        marca: 'Al Haram',
        volumeMl: 100,
        genero: 'unissex',
        precoCusto: 280,
        precoVenda: 549.9,
        estoque: 2,
        estoqueMinimo: 3,
      },
      {
        nome: 'Fleur de Nuit',
        marca: 'Belle Amé',
        volumeMl: 50,
        genero: 'feminino',
        precoCusto: 98,
        precoVenda: 199.9,
        estoque: 15,
        estoqueMinimo: 3,
      },
      {
        nome: 'Titan Sport',
        marca: 'Titan',
        volumeMl: 100,
        genero: 'masculino',
        precoCusto: 75,
        precoVenda: 159.9,
        estoque: 20,
        estoqueMinimo: 5,
      },
    ]
    await prisma.produto.createMany({ data: produtos })
    console.log(`✓ ${produtos.length} produtos de demonstração cadastrados.`)
  }

  console.log('\n✓ Seed concluído!')
  console.log('  Gerente : admin@perfumaria.com / 200211')
  console.log('  Vendedor: vendedor@perfumaria.com / vendedor123')
  console.log(`  IDs: gerente=${gerente.id} vendedor=${vendedor.id}\n`)
}

main()
  .catch((erro) => {
    console.error('Erro no seed:', erro)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
