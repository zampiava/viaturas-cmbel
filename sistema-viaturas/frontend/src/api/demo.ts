// Versão de DEMONSTRAÇÃO (GitHub Pages): imita a API dentro do navegador; dados só neste aparelho.
// ponytail: sem senha criptografada nem servidor; serve para apresentar, não para uso real.
type Reg = Record<string, unknown> & { id: string };
const K = 'cmbel-sistema-demo';
const db: { veiculos: Reg[]; movs: Reg[] } = JSON.parse(localStorage.getItem(K) ?? 'null') ?? { veiculos: [], movs: [] };
const salvar = () => localStorage.setItem(K, JSON.stringify(db));
const agora = () => new Date().toISOString();
const ADMIN = { id: 'admin', nome: 'Administrador', email: 'admin@cmbel.eb.mil.br', perfil: 'ADMIN' };
class Erro extends Error {}
const falha = (msg: string): never => { throw new Erro(msg); };
const veiculo = (id: string) => db.veiculos.find((v) => v.id === id) ?? falha('Veículo não encontrado.');
const comVeiculo = (m: Reg) => ({ ...m, veiculo: veiculo(m.veiculoId as string), usuario: { id: ADMIN.id, nome: ADMIN.nome } });

function rota(metodo: string, url: URL, b: Record<string, any>): unknown {
  const [, , recurso, id, acao] = url.pathname.split('/');
  const q = url.searchParams;
  if (recurso === 'auth') {
    if (id === 'login') {
      if (b.email !== ADMIN.email || b.senha !== 'admin123') falha('E-mail ou senha inválidos.');
      return { token: 'demo', usuario: ADMIN };
    }
    return ADMIN;
  }
  if (recurso === 'veiculos') {
    if (metodo === 'GET' && !id) return db.veiculos.filter((v) => !q.get('status') || v.status === q.get('status')).sort((a, c) => String(a.placa).localeCompare(String(c.placa)));
    if (metodo === 'GET') return veiculo(id);
    if (b.placa) {
      b.placa = String(b.placa).trim().toUpperCase();
      if (db.veiculos.some((v) => v.placa === b.placa && v.id !== id)) falha('Já existe um veículo com essa placa.');
    }
    if (metodo === 'POST') {
      const v = { kmAtual: 0, status: 'DISPONIVEL', ...b, id: crypto.randomUUID(), criadoEm: agora(), atualizadoEm: agora() };
      db.veiculos.push(v);
      return v;
    }
    const v = veiculo(id);
    if (metodo === 'PUT') return Object.assign(v, b, { atualizadoEm: agora() });
    if (v.status === 'EM_USO') falha('Não é possível excluir um veículo em uso.');
    if (db.movs.some((m) => m.veiculoId === id)) falha('Este veículo tem movimentações registradas; marque-o como Inativo.');
    db.veiculos = db.veiculos.filter((x) => x.id !== id);
    return undefined;
  }
  // movimentacoes
  if (metodo === 'GET' && !id) {
    return db.movs
      .filter((m) => (!q.get('veiculoId') || m.veiculoId === q.get('veiculoId')) && (!q.get('tipo') || m.tipo === q.get('tipo')))
      .sort((a, c) => String(c.dataSaida).localeCompare(String(a.dataSaida)))
      .map(comVeiculo);
  }
  const t = agora();
  if (metodo === 'POST') {
    const v = veiculo(b.veiculoId);
    if (b.tipo === 'SAIDA') {
      if (v.status !== 'DISPONIVEL') falha('Veículo não está disponível para saída.');
      const m = { id: crypto.randomUUID(), veiculoId: v.id, usuarioId: ADMIN.id, tipo: 'SAIDA', motorista: b.motorista, destino: b.destino,
        kmInicial: b.kmInicial, kmFinal: null, observacoes: b.observacoes ?? null, dataSaida: t, dataEntrada: null, criadoEm: t, atualizadoEm: t };
      db.movs.push(m);
      Object.assign(v, { status: 'EM_USO', kmAtual: b.kmInicial, atualizadoEm: t });
      return m;
    }
    if (v.status !== 'EM_USO') falha('Veículo não está em uso; não há saída aberta para registrar entrada.');
    const aberta = db.movs.filter((m) => m.veiculoId === v.id && m.tipo === 'SAIDA' && !m.dataEntrada)
      .sort((a, c) => String(c.dataSaida).localeCompare(String(a.dataSaida)))[0] ?? falha('Não há saída aberta para este veículo.');
    const km = b.kmFinal ?? b.kmInicial;
    Object.assign(aberta, { kmFinal: km, dataEntrada: t, observacoes: b.observacoes ?? null, atualizadoEm: t });
    Object.assign(v, { status: 'DISPONIVEL', kmAtual: km, atualizadoEm: t });
    return aberta;
  }
  const m = db.movs.find((x) => x.id === id) ?? falha('Movimentação não encontrada.');
  if (metodo === 'GET') return comVeiculo(m);
  if (acao === 'finalizar') {
    if (m.tipo !== 'SAIDA' || m.dataEntrada) falha('Esta movimentação já foi finalizada.');
    if (b.kmFinal < (m.kmInicial as number)) falha('O km final não pode ser menor que o km inicial.');
    Object.assign(m, { kmFinal: b.kmFinal, dataEntrada: t, observacoes: b.observacoes ?? m.observacoes, atualizadoEm: t });
    Object.assign(veiculo(m.veiculoId as string), { status: 'DISPONIVEL', kmAtual: b.kmFinal, atualizadoEm: t });
    return m;
  }
  return falha('Rota não encontrada.');
}

export function requestDemo<T>(path: string, options: RequestInit): T {
  const r = rota(options.method ?? 'GET', new URL('/api' + path, location.origin), options.body ? JSON.parse(String(options.body)) : {});
  salvar();
  return JSON.parse(JSON.stringify(r ?? null)) as T;
}
