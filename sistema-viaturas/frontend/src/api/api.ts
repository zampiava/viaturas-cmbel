// Cliente HTTP da API do backend. O token JWT fica em localStorage.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export type StatusVeiculo = 'DISPONIVEL' | 'EM_USO' | 'MANUTENCAO' | 'INATIVO';
export type TipoMovimentacao = 'SAIDA' | 'ENTRADA';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: 'ADMIN' | 'OPERADOR';
}

export interface Veiculo {
  id: string;
  placa: string;
  marca: string;
  modelo: string;
  ano: number;
  cor: string;
  kmAtual: number;
  status: StatusVeiculo;
}

export interface Movimentacao {
  id: string;
  veiculoId: string;
  veiculo: Veiculo;
  tipo: TipoMovimentacao;
  motorista: string;
  destino: string;
  kmInicial: number;
  kmFinal: number | null;
  observacoes: string | null;
  dataSaida: string;
  dataEntrada: string | null;
}

export const STATUS_LABEL: Record<StatusVeiculo, string> = {
  DISPONIVEL: 'Disponível',
  EM_USO: 'Em Uso',
  MANUTENCAO: 'Manutenção',
  INATIVO: 'Inativo',
};

export function getToken(): string | null {
  return localStorage.getItem('cmbel_token');
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem('cmbel_token', token);
  else localStorage.removeItem('cmbel_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (import.meta.env.VITE_DEMO) return (await import('./demo')).requestDemo<T>(path, options);
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { erro?: string }).erro ?? `Erro ${res.status}`);
  }
  return data as T;
}

export const api = {
  login: (email: string, senha: string) =>
    request<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    }),
  profile: () => request<Usuario>('/auth/profile'),
  listarVeiculos: (status?: string) =>
    request<Veiculo[]>(`/veiculos${status ? `?status=${status}` : ''}`),
  criarVeiculo: (v: Omit<Veiculo, 'id'>) =>
    request<Veiculo>('/veiculos', { method: 'POST', body: JSON.stringify(v) }),
  atualizarVeiculo: (id: string, v: Partial<Omit<Veiculo, 'id'>>) =>
    request<Veiculo>(`/veiculos/${id}`, { method: 'PUT', body: JSON.stringify(v) }),
  excluirVeiculo: (id: string) => request<void>(`/veiculos/${id}`, { method: 'DELETE' }),
  listarMovimentacoes: (params?: { veiculoId?: string; tipo?: string }) => {
    const q = new URLSearchParams();
    if (params?.veiculoId) q.set('veiculoId', params.veiculoId);
    if (params?.tipo) q.set('tipo', params.tipo);
    const qs = q.toString();
    return request<Movimentacao[]>(`/movimentacoes${qs ? `?${qs}` : ''}`);
  },
  registrarMovimentacao: (m: {
    veiculoId: string;
    tipo: TipoMovimentacao;
    motorista: string;
    destino: string;
    kmInicial: number;
    kmFinal?: number;
    observacoes?: string;
  }) => request<Movimentacao>('/movimentacoes', { method: 'POST', body: JSON.stringify(m) }),
  finalizarMovimentacao: (id: string, kmFinal: number, observacoes?: string) =>
    request<Movimentacao>(`/movimentacoes/${id}/finalizar`, {
      method: 'PUT',
      body: JSON.stringify({ kmFinal, observacoes }),
    }),
};
