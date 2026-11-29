import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

/** Remove acentos, caixa e espaços para comparar cabeçalhos. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

// Aceita vários nomes de coluna para a mesma informação.
const aliases: Record<string, string> = {
  nome: 'nome',
  perfume: 'nome',
  produto: 'nome',
  marca: 'marca',
  fabricante: 'marca',
  volume: 'volumeMl',
  'volume ml': 'volumeMl',
  volumeml: 'volumeMl',
  ml: 'volumeMl',
  genero: 'genero',
  gênero: 'genero',
  sexo: 'genero',
  custo: 'precoCusto',
  'preco custo': 'precoCusto',
  'preço custo': 'precoCusto',
  precocusto: 'precoCusto',
  'valor pago': 'precoCusto',
  venda: 'precoVenda',
  'preco venda': 'precoVenda',
  'preço venda': 'precoVenda',
  precovenda: 'precoVenda',
  'valor venda': 'precoVenda',
  estoque: 'estoque',
  qtd: 'estoque',
  quantidade: 'estoque',
  minimo: 'estoqueMinimo',
  'estoque minimo': 'estoqueMinimo',
  'estoque mínimo': 'estoqueMinimo',
  estoqueminimo: 'estoqueMinimo',
}

function numero(valor: string, linha: number, campo: string): number {
  const n = Number(valor.replace(',', '.'))
  if (!Number.isFinite(n)) throw new Error(`linha ${linha}: ${campo} inválido ("${valor}")`)
  return n
}

type ProdutoLinha = {
  nome: string
  marca: string
  volumeMl: number
  genero: string
  precoCusto: number
  precoVenda: number
  estoque: number
  estoqueMinimo: number
  linha: number
}

function lerCsv(caminho: string): ProdutoLinha[] {
  const texto = fs.readFileSync(caminho, 'utf8').replace(/^\uFEFF/, '')
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (linhas.length < 2) throw new Error('O arquivo está vazio ou só tem o cabeçalho.')

  const separador = linhas[0].includes(';') ? ';' : ','
  const cabecalho = linhas[0].split(separador).map(normalizar)
  const indice: Record<string, number> = {}
  for (const [alias, campo] of Object.entries(aliases)) {
    const pos = cabecalho.indexOf(alias)
    if (pos >= 0 && indice[campo] === undefined) indice[campo] = pos
  }

  const obrigatorios = ['nome', 'marca', 'volumeMl', 'precoCusto', 'precoVenda', 'estoque']
  const faltando = obrigatorios.filter((c) => indice[c] === undefined)
  if (faltando.length > 0) {
    throw new Error(
      `Colunas obrigatórias não encontradas: ${faltando.join(', ')}. ` +
        `Cabeçalho lido: ${cabecalho.join(' | ')}`,
    )
  }

  return linhas.slice(1).map((linhaTexto, i) => {
    const colunas = linhaTexto.split(separador).map((c) => c.trim().replace(/^"|"$/g, ''))
    const linha = i + 2
    const campo = (nome: string) => (indice[nome] === undefined ? '' : colunas[indice[nome]] ?? '')

    const generoRaw = normalizar(campo('genero'))
    const genero = generoRaw.startsWith('f') ? 'feminino' : generoRaw.startsWith('m') ? 'masculino' : 'unissex'

    return {
      nome: campo('nome'),
      marca: campo('marca'),
      volumeMl: numero(campo('volumeMl'), linha, 'volumeMl'),
      genero,
      precoCusto: numero(campo('precoCusto'), linha, 'precoCusto'),
      precoVenda: numero(campo('precoVenda'), linha, 'precoVenda'),
      estoque: numero(campo('estoque'), linha, 'estoque'),
      estoqueMinimo: indice['estoqueMinimo'] === undefined ? 3 : numero(campo('estoqueMinimo'), linha, 'estoqueMinimo'),
      linha,
    }
  })
}

async function main() {
  const argumentos = process.argv.slice(2)
  const dryRun = argumentos.includes('--simular') || argumentos.includes('-s')
  const arquivo = argumentos.find((a) => !a.startsWith('--'))

  if (!arquivo) {
    console.error('Uso: npm run importar:estoque -- "caminho/do/estoque.csv" [--simular]')
    process.exit(1)
  }

  let caminho = path.resolve(arquivo)
  if (!fs.existsSync(caminho)) {
    const naRaiz = path.resolve(__dirname, '..', '..', arquivo)
    if (fs.existsSync(naRaiz)) caminho = naRaiz
  }
  const produtos = lerCsv(caminho)
  console.log(`Lidos ${produtos.length} produtos de ${path.basename(caminho)}${dryRun ? ' (simulação)' : ''}.`)

  let criados = 0
  let atualizados = 0
  let erros = 0

  for (const p of produtos) {
    if (!p.nome || !p.marca) {
      console.error(`  linha ${p.linha}: nome ou marca vazio — ignorada.`)
      erros++
      continue
    }
    if (dryRun) {
      console.log(`  [simulação] ${p.nome} | ${p.marca} | ${p.volumeMl}ml | custo ${p.precoCusto} | venda ${p.precoVenda} | estoque ${p.estoque}`)
      continue
    }
    try {
      const existente = await prisma.produto.findFirst({
        where: { nome: p.nome, marca: p.marca, volumeMl: p.volumeMl },
      })
      const dados = {
        nome: p.nome,
        marca: p.marca,
        volumeMl: p.volumeMl,
        genero: p.genero,
        precoCusto: p.precoCusto,
        precoVenda: p.precoVenda,
        estoque: p.estoque,
        estoqueMinimo: p.estoqueMinimo,
        ativo: true,
      }
      if (existente) {
        await prisma.produto.update({ where: { id: existente.id }, data: dados })
        atualizados++
      } else {
        await prisma.produto.create({ data: dados })
        criados++
      }
    } catch (erro) {
      console.error(`  linha ${p.linha}: falha ao salvar —`, erro instanceof Error ? erro.message : erro)
      erros++
    }
  }

  console.log(`\nResultado: ${criados} criados, ${atualizados} atualizados, ${erros} erros.`)
}

main()
  .catch((erro) => {
    console.error('Erro ao importar:', erro instanceof Error ? erro.message : erro)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
