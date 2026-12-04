import { FormEvent, useEffect, useState } from 'react';
import { api, Movimentacao, TipoMovimentacao, Veiculo } from '../api/api';

export function Movimentacoes() {
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [filtroVeiculo, setFiltroVeiculo] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  const [veiculoId, setVeiculoId] = useState('');
  const [tipo, setTipo] = useState<TipoMovimentacao>('SAIDA');
  const [motorista, setMotorista] = useState('');
  const [destino, setDestino] = useState('');
  const [kmInicial, setKmInicial] = useState('');
  const [kmFinal, setKmFinal] = useState('');
  const [observacoes, setObservacoes] = useState('');

  const carregarMovs = () => {
    api
      .listarMovimentacoes({
        veiculoId: filtroVeiculo || undefined,
        tipo: filtroTipo || undefined,
      })
      .then(setMovimentacoes)
      .catch((err: unknown) => setErro(err instanceof Error ? err.message : 'Falha ao carregar.'));
  };

  useEffect(() => {
    api.listarVeiculos().then(setVeiculos).catch(() => undefined);
  }, []);

  useEffect(carregarMovs, [filtroVeiculo, filtroTipo]);

  const registrar = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    setOk('');
    try {
      await api.registrarMovimentacao({
        veiculoId,
        tipo,
        motorista,
        destino,
        kmInicial: Number(kmInicial),
        kmFinal: kmFinal ? Number(kmFinal) : undefined,
        observacoes: observacoes || undefined,
      });
      setOk(tipo === 'SAIDA' ? 'Saída registrada. Veículo em uso.' : 'Entrada registrada. Veículo disponível.');
      setMotorista('');
      setDestino('');
      setKmInicial('');
      setKmFinal('');
      setObservacoes('');
      carregarMovs();
      api.listarVeiculos().then(setVeiculos).catch(() => undefined);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao registrar.');
    }
  };

  const finalizar = async (m: Movimentacao) => {
    const km = window.prompt(`KM final do veículo ${m.veiculo.placa} (km inicial: ${m.kmInicial})?`);
    if (km === null || km === '') return;
    try {
      await api.finalizarMovimentacao(m.id, Number(km));
      setOk('Movimentação finalizada. Veículo disponível.');
      carregarMovs();
      api.listarVeiculos().then(setVeiculos).catch(() => undefined);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao finalizar.');
    }
  };

  const disponiveis = veiculos.filter((v) => v.status === 'DISPONIVEL');
  const emUso = veiculos.filter((v) => v.status === 'EM_USO');

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Movimentações</h1>
      {erro && <p className="mb-4 rounded bg-red-100 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {ok && <p className="mb-4 rounded bg-green-100 px-3 py-2 text-sm text-green-800">{ok}</p>}

      <form onSubmit={registrar} className="mb-6 rounded-lg bg-white p-4 shadow">
        <h2 className="mb-3 font-semibold">Registrar saída / entrada</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <label className="text-sm">
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoMovimentacao)} className="mt-1 w-full rounded border px-2 py-1">
              <option value="SAIDA">Saída</option>
              <option value="ENTRADA">Entrada</option>
            </select>
          </label>
          <label className="text-sm">
            Veículo
            <select value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)} required className="mt-1 w-full rounded border px-2 py-1">
              <option value="">Selecione…</option>
              {(tipo === 'SAIDA' ? disponiveis : emUso).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa} — {v.modelo} ({v.kmAtual.toLocaleString('pt-BR')} km)
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Motorista
            <input value={motorista} onChange={(e) => setMotorista(e.target.value)} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Destino
            <input value={destino} onChange={(e) => setDestino(e.target.value)} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            KM inicial
            <input type="number" min="0" value={kmInicial} onChange={(e) => setKmInicial(e.target.value)} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            KM final (entrada)
            <input type="number" min="0" value={kmFinal} onChange={(e) => setKmFinal(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="col-span-2 text-sm md:col-span-3">
            Observações
            <input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
        </div>
        <button type="submit" className="mt-3 rounded bg-green-900 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
          Registrar
        </button>
        <p className="mt-2 text-xs text-gray-500">
          Saída: só veículos disponíveis; o veículo passa para “Em Uso”. Entrada: só veículos em
          uso; o veículo volta para “Disponível” com o km final.
        </p>
      </form>

      <div className="mb-3 flex flex-wrap gap-3 text-sm">
        <label>
          Veículo
          <select value={filtroVeiculo} onChange={(e) => setFiltroVeiculo(e.target.value)} className="ml-2 rounded border px-2 py-1">
            <option value="">Todos</option>
            {veiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo
          <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className="ml-2 rounded border px-2 py-1">
            <option value="">Todos</option>
            <option value="SAIDA">Saída</option>
            <option value="ENTRADA">Entrada</option>
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="px-3 py-2">Data saída</th>
              <th>Veículo</th>
              <th>Tipo</th>
              <th>Motorista</th>
              <th>Destino</th>
              <th>KM</th>
              <th>Entrada</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {movimentacoes.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="px-3 py-2">{new Date(m.dataSaida).toLocaleString('pt-BR')}</td>
                <td>
                  {m.veiculo.placa} — {m.veiculo.modelo}
                </td>
                <td>{m.tipo === 'SAIDA' ? 'Saída' : 'Entrada'}</td>
                <td>{m.motorista}</td>
                <td>{m.destino}</td>
                <td>
                  {m.kmInicial.toLocaleString('pt-BR')}
                  {m.kmFinal !== null ? ` → ${m.kmFinal.toLocaleString('pt-BR')}` : ''}
                </td>
                <td>{m.dataEntrada ? new Date(m.dataEntrada).toLocaleString('pt-BR') : '—'}</td>
                <td>
                  {m.tipo === 'SAIDA' && !m.dataEntrada && (
                    <button onClick={() => finalizar(m)} className="rounded bg-green-100 px-2 py-1 text-xs font-semibold text-green-900">
                      Finalizar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {movimentacoes.length === 0 && <p className="p-4 text-sm text-gray-500">Nenhuma movimentação encontrada.</p>}
      </div>
    </div>
  );
}
