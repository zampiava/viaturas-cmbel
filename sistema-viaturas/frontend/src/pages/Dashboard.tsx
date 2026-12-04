import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Movimentacao, STATUS_LABEL, Veiculo } from '../api/api';

function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function Dashboard() {
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [erro, setErro] = useState('');

  useEffect(() => {
    Promise.all([api.listarVeiculos(), api.listarMovimentacoes()])
      .then(([v, m]) => {
        setVeiculos(v);
        setMovimentacoes(m);
      })
      .catch((err: unknown) => setErro(err instanceof Error ? err.message : 'Falha ao carregar.'));
  }, []);

  const contar = (status: Veiculo['status']) => veiculos.filter((v) => v.status === status).length;
  const hoje = movimentacoes.filter((m) => m.dataSaida.slice(0, 10) === hojeISO());
  const recentes = movimentacoes.slice(0, 8);

  const cards = [
    { titulo: 'Total de veículos', valor: veiculos.length },
    { titulo: 'Disponíveis', valor: contar('DISPONIVEL') },
    { titulo: 'Em uso', valor: contar('EM_USO') },
    { titulo: 'Em manutenção', valor: contar('MANUTENCAO') },
    { titulo: 'Movimentações hoje', valor: hoje.length },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>
      {erro && <p className="mb-4 rounded bg-red-100 px-3 py-2 text-sm text-red-700">{erro}</p>}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-5">
        {cards.map((c) => (
          <div key={c.titulo} className="rounded-lg bg-white p-4 shadow">
            <p className="text-sm text-gray-500">{c.titulo}</p>
            <p className="text-3xl font-bold text-green-900">{c.valor}</p>
          </div>
        ))}
      </div>
      <div className="rounded-lg bg-white p-4 shadow">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Movimentações recentes</h2>
          <Link to="/movimentacoes" className="text-sm text-green-800 hover:underline">
            Ver todas
          </Link>
        </div>
        {recentes.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma movimentação registrada.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Veículo</th>
                <th>Tipo</th>
                <th>Motorista</th>
                <th>Destino</th>
              </tr>
            </thead>
            <tbody>
              {recentes.map((m) => (
                <tr key={m.id} className="border-t">
                  <td className="py-2">{new Date(m.dataSaida).toLocaleString('pt-BR')}</td>
                  <td>
                    {m.veiculo.placa} — {m.veiculo.modelo}
                  </td>
                  <td>{m.tipo === 'SAIDA' ? 'Saída' : 'Entrada'}</td>
                  <td>{m.motorista}</td>
                  <td>{m.destino}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-4 text-xs text-gray-500">
        Status dos veículos: {Object.values(STATUS_LABEL).join(' · ')}
      </p>
    </div>
  );
}
