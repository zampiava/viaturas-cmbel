import { Router } from 'express';
import { z } from 'zod';
import { agora, db, novoId } from '../lib/db';
import { autenticar } from '../middleware/auth';

export const veiculosRouter = Router();

veiculosRouter.use(autenticar);

const statusSchema = z.enum(['DISPONIVEL', 'EM_USO', 'MANUTENCAO', 'INATIVO']);

const veiculoSchema = z.object({
  placa: z
    .string()
    .min(7, 'Informe a placa.')
    .max(8)
    .transform((p) => p.trim().toUpperCase()),
  marca: z.string().min(1, 'Informe a marca.'),
  modelo: z.string().min(1, 'Informe o modelo.'),
  ano: z.number().int().min(1900).max(2100),
  cor: z.string().min(1, 'Informe a cor.'),
  kmAtual: z.number().int().min(0).optional().default(0),
  status: statusSchema.optional().default('DISPONIVEL'),
});

// Sem os defaults no update, para não sobrescrever km/status não enviados.
const veiculoUpdateSchema = veiculoSchema.extend({
  kmAtual: z.number().int().min(0),
  status: statusSchema,
}).partial();

type Veiculo = { id: string; status: string };
export const buscarVeiculo = (id: string) =>
  db.query<Veiculo, [string]>('SELECT * FROM Veiculo WHERE id = ?').get(id);

veiculosRouter.get('/', (req, res) => {
  const { status } = req.query;
  const veiculos = status
    ? db.query('SELECT * FROM Veiculo WHERE status = ? ORDER BY placa').all(String(status))
    : db.query('SELECT * FROM Veiculo ORDER BY placa').all();
  res.json(veiculos);
});

veiculosRouter.get('/:id', (req, res) => {
  const veiculo = buscarVeiculo(req.params.id);
  if (!veiculo) {
    res.status(404).json({ erro: 'Veículo não encontrado.' });
    return;
  }
  res.json(veiculo);
});

veiculosRouter.post('/', (req, res) => {
  const parsed = veiculoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ erro: 'Dados inválidos.', detalhes: parsed.error.flatten() });
    return;
  }
  const v = parsed.data;
  const id = novoId();
  const t = agora();
  try {
    db.query(
      'INSERT INTO Veiculo (id,placa,marca,modelo,ano,cor,kmAtual,status,criadoEm,atualizadoEm) VALUES (?,?,?,?,?,?,?,?,?,?)',
    ).run(id, v.placa, v.marca, v.modelo, v.ano, v.cor, v.kmAtual, v.status, t, t);
  } catch {
    res.status(409).json({ erro: 'Já existe um veículo com essa placa.' });
    return;
  }
  res.status(201).json(buscarVeiculo(id));
});

veiculosRouter.put('/:id', (req, res) => {
  const parsed = veiculoUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ erro: 'Dados inválidos.', detalhes: parsed.error.flatten() });
    return;
  }
  if (!buscarVeiculo(req.params.id)) {
    res.status(404).json({ erro: 'Veículo não encontrado.' });
    return;
  }
  const campos = Object.entries(parsed.data).filter(([, valor]) => valor !== undefined);
  try {
    db.query(
      `UPDATE Veiculo SET ${[...campos.map(([k]) => `${k} = ?`), 'atualizadoEm = ?'].join(', ')} WHERE id = ?`,
    ).run(...campos.map(([, valor]) => valor as string | number), agora(), req.params.id);
  } catch {
    res.status(409).json({ erro: 'Já existe um veículo com essa placa.' });
    return;
  }
  res.json(buscarVeiculo(req.params.id));
});

veiculosRouter.delete('/:id', (req, res) => {
  const veiculo = buscarVeiculo(req.params.id);
  if (!veiculo) {
    res.status(404).json({ erro: 'Veículo não encontrado.' });
    return;
  }
  if (veiculo.status === 'EM_USO') {
    res.status(400).json({ erro: 'Não é possível excluir um veículo em uso.' });
    return;
  }
  try {
    db.query('DELETE FROM Veiculo WHERE id = ?').run(req.params.id);
  } catch {
    res.status(400).json({ erro: 'Este veículo tem movimentações registradas; marque-o como Inativo.' });
    return;
  }
  res.status(204).send();
});
