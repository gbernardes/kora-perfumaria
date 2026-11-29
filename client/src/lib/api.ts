/**
 * Cliente HTTP da API.
 * O token fica no localStorage para manter a sessão entre recarregamentos.
 * Em caso de 401, dispara um evento global para o AuthContext encerrar a sessão.
 */

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const TOKEN_KEY = 'kora.token'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

function headers(comJson = true): HeadersInit {
  const h: Record<string, string> = {}
  if (comJson) h['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function request<T>(
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  caminho: string,
  corpo?: unknown,
): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(`${BASE_URL}${caminho}`, {
      method: metodo,
      headers: headers(corpo !== undefined),
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique se a API está rodando.',
      0,
    )
  }

  const tipo = resposta.headers.get('content-type') ?? ''
  const dados = tipo.includes('application/json')
    ? await resposta.json().catch(() => null)
    : null

  if (!resposta.ok) {
    if (resposta.status === 401 && !caminho.startsWith('/auth/login')) {
      window.dispatchEvent(new Event('kora:unauthorized'))
    }
    throw new ApiError(
      (dados as { erro?: string } | null)?.erro ??
        `Erro ${resposta.status} ao acessar o servidor.`,
      resposta.status,
    )
  }

  return dados as T
}

export const api = {
  get: <T>(caminho: string) => request<T>('GET', caminho),
  post: <T>(caminho: string, corpo?: unknown) =>
    request<T>('POST', caminho, corpo ?? {}),
  put: <T>(caminho: string, corpo: unknown) =>
    request<T>('PUT', caminho, corpo),
  patch: <T>(caminho: string, corpo?: unknown) =>
    request<T>('PATCH', caminho, corpo ?? {}),
  delete: <T>(caminho: string) => request<T>('DELETE', caminho),
}

/** Baixa um CSV autenticado e dispara o download no navegador. */
export async function baixarArquivo(caminho: string): Promise<void> {
  const resposta = await fetch(`${BASE_URL}${caminho}`, {
    headers: headers(false),
  })
  if (!resposta.ok) {
    let mensagem = 'Não foi possível gerar o relatório.'
    try {
      const dados = await resposta.json()
      mensagem = dados?.erro ?? mensagem
    } catch {
      /* resposta não-JSON */
    }
    throw new ApiError(mensagem, resposta.status)
  }

  const blob = await resposta.blob()
  const disposicao = resposta.headers.get('content-disposition') ?? ''
  const nome =
    /filename="?([^";]+)"?/i.exec(disposicao)?.[1] ??
    caminho.split('/').pop()?.split('?')[0] ??
    'relatorio.csv'

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
