import { FormEvent, useEffect, useState } from 'react';
import { api, STATUS_LABEL, StatusVeiculo, Veiculo } from '../api/api';

const STATUS_OPCOES: (StatusVeiculo | '')[] = ['', 'DISPONIVEL', 'EM_USO', 'MANUTENCAO', 'INATIVO'];

interface FormState {
  placa: string;
  marca: string;
  modelo: string;
  ano: string;
  cor: string;
  kmAtual: string;
  status: StatusVeiculo;
}

const FORM_VAZIO: FormState = {
  placa: '',
  marca: '',
  modelo: '',
  ano: '',
  cor: '',
  kmAtual: '0',
  status: 'DISPONIVEL',
};

export function Veiculos() {
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [filtro, setFiltro] = useState('');
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  const carregar = () => {
    api
      .listarVeiculos(filtro || undefined)
      .then(setVeiculos)
      .catch((err: unknown) => setErro(err instanceof Error ? err.message : 'Falha ao carregar.'));
  };

  useEffect(carregar, [filtro]);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    setOk('');
    try {
      const dados = {
        placa: form.placa,
        marca: form.marca,
        modelo: form.modelo,
        ano: Number(form.ano),
        cor: form.cor,
        kmAtual: Number(form.kmAtual),
        status: form.status,
      };
      if (editandoId) {
        await api.atualizarVeiculo(editandoId, dados);
        setOk('Veículo atualizado.');
      } else {
        await api.criarVeiculo(dados);
        setOk('Veículo cadastrado.');
      }
      setForm(FORM_VAZIO);
      setEditandoId(null);
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao salvar.');
    }
  };

  const editar = (v: Veiculo) => {
    setEditandoId(v.id);
    setForm({
      placa: v.placa,
      marca: v.marca,
      modelo: v.modelo,
      ano: String(v.ano),
      cor: v.cor,
      kmAtual: String(v.kmAtual),
      status: v.status,
    });
  };

  const excluir = async (v: Veiculo) => {
    if (!window.confirm(`Excluir o veículo ${v.placa} (${v.modelo})?`)) return;
    try {
      await api.excluirVeiculo(v.id);
      setOk('Veículo excluído.');
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao excluir.');
    }
  };

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Veículos</h1>
      {erro && <p className="mb-4 rounded bg-red-100 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {ok && <p className="mb-4 rounded bg-green-100 px-3 py-2 text-sm text-green-800">{ok}</p>}

      <form onSubmit={salvar} className="mb-6 rounded-lg bg-white p-4 shadow">
        <h2 className="mb-3 font-semibold">{editandoId ? 'Editar veículo' : 'Cadastrar veículo'}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="text-sm">
            Placa
            <input value={form.placa} onChange={(e) => setForm({ ...form, placa: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Marca
            <input value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Modelo
            <input value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Ano
            <input type="number" value={form.ano} onChange={(e) => setForm({ ...form, ano: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Cor
            <input value={form.cor} onChange={(e) => setForm({ ...form, cor: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            KM atual
            <input type="number" min="0" value={form.kmAtual} onChange={(e) => setForm({ ...form, kmAtual: e.target.value })} required className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="text-sm">
            Status
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StatusVeiculo })} className="mt-1 w-full rounded border px-2 py-1">
              {(Object.keys(STATUS_LABEL) as StatusVeiculo[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          <button type="submit" className="rounded bg-green-900 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
            {editandoId ? 'Salvar alterações' : 'Cadastrar'}
          </button>
          {editandoId && (
            <button type="button" onClick={() => { setEditandoId(null); setForm(FORM_VAZIO); }} className="rounded bg-gray-200 px-4 py-2 text-sm">
              Cancelar
            </button>
          )}
        </div>
      </form>

      <label className="mb-3 block text-sm">
        Filtrar por status
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} className="ml-2 rounded border px-2 py-1">
          {STATUS_OPCOES.map((s) => (
            <option key={s} value={s}>
              {s === '' ? 'Todos' : STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {veiculos.map((v) => (
          <div key={v.id} className="rounded-lg bg-white p-4 shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-lg font-bold">{v.placa}</p>
                <p className="text-sm text-gray-600">
                  {v.marca} {v.modelo} · {v.ano} · {v.cor}
                </p>
                <p className="text-sm text-gray-600">{v.kmAtual.toLocaleString('pt-BR')} km</p>
              </div>
              <span className="rounded bg-green-100 px-2 py-1 text-xs font-semibold text-green-900">
                {STATUS_LABEL[v.status]}
              </span>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => editar(v)} className="rounded bg-gray-200 px-3 py-1 text-sm">
                Editar
              </button>
              <button onClick={() => excluir(v)} className="rounded bg-red-100 px-3 py-1 text-sm text-red-700">
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>
      {veiculos.length === 0 && <p className="text-sm text-gray-500">Nenhum veículo encontrado.</p>}
    </div>
  );
}
