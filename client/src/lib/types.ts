export type Perfil = 'gerente' | 'vendedor'
export type Genero = 'masculino' | 'feminino' | 'unissex'
export type FormaPagamento = 'dinheiro' | 'pix' | 'cartao' | 'fiado'
export type StatusFiado = 'pendente' | 'pago' | 'atrasado'

export interface Usuario {
  id: string
  nome: string
  email: string
  perfil: Perfil
  ativo: boolean
  criadoEm?: string
}

export interface Produto {
  id: string
  nome: string
  marca: string
  volumeMl: number
  genero: Genero
  tipo: 'perfume' | 'remedio'
  precoVenda: number
  estoque: number
  estoqueMinimo: number
  ativo: boolean
  criadoEm?: string
  atualizadoEm?: string
  // Somente gerente recebe estes campos
  precoCusto?: number
  margemPercentual?: number
  lucroUnitario?: number
}

export interface ResumoFiadoVenda {
  id: string
  clienteNome: string
  clienteTelefone: string
  numParcelas: number
  taxaJuros: number
  valorOriginal: number
  valorComJuros: number
  status: StatusFiado
  saldo: number
  totalPago: number
  proximoVencimento: string | null
}

export interface Venda {
  id: string
  dataVenda: string
  quantidade: number
  formaPagamento: FormaPagamento
  valorUnitario: number
  valorTotal: number
  ehFiado: boolean
  vendedorId: string
  vendedorNome: string
  produtoId: string
  produtoNome: string
  produtoMarca: string
  produtoVolumeMl: number
  produtoTipo?: 'perfume' | 'remedio'
  fiado: ResumoFiadoVenda | null
  // Somente gerente
  custoUnitario?: number
  lucro?: number
}

export interface ParcelaFiado {
  id: string
  numero: number
  valor: number
  dataVencimento: string
  pago: boolean
  dataPagamento: string | null
  atrasada: boolean
}

export interface Fiado {
  id: string
  vendaId: string
  clienteNome: string
  clienteTelefone: string
  numParcelas: number
  taxaJuros: number
  valorOriginal: number
  valorComJuros: number
  status: StatusFiado
  totalPago: number
  saldo: number
  parcelasPagas: number
  parcelasVencidas: number
  proximoVencimento: string | null
  criadoEm: string
  vendedorId: string
  vendedorNome: string
  dataVenda: string
  produtoNome: string
  produtoMarca: string
  produtoTipo?: 'perfume' | 'remedio'
  quantidade: number
  parcelas: ParcelaFiado[]
  valorCustoVenda?: number
}

export interface ResumoFiados {
  totalAberto: number
  totalAtrasado: number
  totalRecebido: number
  abertos: number
  atrasados: number
  pagos: number
}

export interface ResumoVendas {
  hoje: { total: number; quantidade: number }
  mes: {
    total: number
    quantidade: number
    ticketMedio: number
    lucro?: number
  }
  aReceber: {
    total: number
    atrasado: number
    fiadosAbertos: number
    fiadosAtrasados: number
  }
}

export interface ParcelaSimulada {
  numero: number
  valor: number
  dataVencimento: string
}

export interface SimulacaoFiado {
  valorTotal: number
  valorParcela: number
  parcelas: ParcelaSimulada[]
}

export interface FaixaJuros {
  min: number
  max: number
  taxa: number
}

export interface Configuracoes {
  taxasJuros: FaixaJuros[]
  estoqueMinimoPadrao: number
}

export interface DashboardData {
  periodo: { de: string; ate: string }
  hoje: string
  totais: {
    faturamento: number
    lucro: number
    vendas: number
    ticketMedio: number
    jurosFiados: number
    recebidoNoPeriodo: number
    aReceber: {
      total: number
      pendente: number
      atrasado: number
      parcelasVencidas: number
      fiadosAtrasados: number
    }
  }
  porVendedor: Array<{
    id: string
    nome: string
    total: number
    quantidade: number
  }>
  porPagamento: Array<{
    forma: FormaPagamento
    total: number
    quantidade: number
  }>
  serie: Array<{
    data: string
    label: string
    total: number
    lucro: number
    vendas: number
  }>
  maisVendidos: Array<{
    id: string
    nome: string
    marca: string
    quantidade: number
    total: number
  }>
  estoqueBaixo: Array<{
    id: string
    nome: string
    marca: string
    volumeMl: number
    estoque: number
    estoqueMinimo: number
  }>
  atrasados: Array<{
    id: string
    clienteNome: string
    clienteTelefone: string
    valorVencido: number
    saldo: number
    vendedorNome: string
    produtoNome: string
    proximoVencimento: string | null
  }>
  ultimasVendas: Array<{
    id: string
    dataVenda: string
    vendedorNome: string
    produtoNome: string
    produtoMarca: string
    quantidade: number
    valorTotal: number
    formaPagamento: FormaPagamento
  }>
}

/* --------------------------- Relatório financeiro -------------------------- */
export type TipoModulo = 'perfume' | 'remedio'
export type TipoDespesa = TipoModulo | 'geral'

export interface ResumoFinanceiro {
  vendas: number
  unidades: number
  faturamento: number
  custoVendido: number
  lucroBruto: number
  despesas: number
  lucroLiquido: number
  margemBruta: number
  margemLiquida: number
  ticketMedio: number
  estoqueUnidades: number
  estoqueCusto: number
  estoqueVenda: number
  lucroPotencialEstoque: number
  fiadosAReceber: number
  fiadosAbertos: number
}

export interface ProdutoFinanceiro {
  id: string
  nome: string
  marca: string
  tipo: TipoModulo
  ativo: boolean
  quantidade: number
  faturamento: number
  custo: number
  lucro: number
  margem: number
  estoque: number
  estoqueCusto: number
  estoqueVenda: number
}

export interface Despesa {
  id: string
  descricao: string
  categoria: string
  tipo: TipoDespesa
  valor: number
  data: string
}

export interface FinanceiroData {
  periodo: { de: string; ate: string }
  modulos: { perfume: ResumoFinanceiro; remedio: ResumoFinanceiro }
  total: ResumoFinanceiro
  despesasGerais: number
  despesas: Despesa[]
  produtos: ProdutoFinanceiro[]
}
