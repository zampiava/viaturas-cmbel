import { Router } from 'express';
import { z } from 'zod';
import { agora, db, novoId } from '../lib/db';
import { autenticar, AuthRequest } from '../middleware/auth';
import { buscarVeiculo } from './veiculos';

export const movimentacoesRouter = Router();

movimentacoesRouter.use(autenticar);

const tipoSchema = z.enum(['SAIDA', 'ENTRADA']);

const movimentacaoSchema = z.object({
  veiculoId: z.string().min(1, 'Informe o veículo.'),
  tipo: tipoSchema,
  motorista: z.string().min(1, 'Informe o motorista.'),
  destino: z.string().min(1, 'Informe o destino.'),
  kmInicial: z.number().int().min(0),
  kmFinal: z.number().int().min(0).optional(),
  observacoes: z.string().optional(),
});

type Mov = {
  id: string; veiculoId: string; usuarioId: string | null; tipo: string;
  kmInicial: number; observacoes: string | null; dataEntrada: string | null;
};

const buscarMov = (id: string) => db.query<Mov, [string]>('SELECT * FROM Movimentacao WHERE id = ?').get(id);
const comVeiculo = (m: Mov) => ({ ...m, veiculo: buscarVeiculo(m.veiculoId) });

movimentacoesRouter.get('/', (req, res) => {
  const { veiculoId, tipo } = req.query;
  const lista = db
    .query<Mov, [string | null, string | null]>(
      `SELECT * FROM Movimentacao WHERE (?1 IS NULL OR veiculoId = ?1) AND (?2 IS NULL OR tipo = ?2)
       ORDER BY dataSaida DESC`,
    )
    .all(veiculoId ? String(veiculoId) : null, tipo ? String(tipo) : null);
  const usuario = db.query('SELECT id, nome FROM Usuario WHERE id = ?');
  res.json(lista.map((m) => ({ ...comVeiculo(m), usuario: m.usuarioId ? usuario.get(m.usuarioId) : null })));
});

movimentacoesRouter.get('/:id', (req, res) => {
  const mov = buscarMov(req.params.id);
  if (!mov) {
    res.status(404).json({ erro: 'Movimentação não encontrada.' });
    return;
  }
  res.json(comVeiculo(mov));
});

const atualizarVeiculo = db.query('UPDATE Veiculo SET status = ?, kmAtual = ?, atualizadoEm = ? WHERE id = ?');

movimentacoesRouter.post('/', (req: AuthRequest, res) => {
  const parsed = movimentacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ erro: 'Dados inválidos.', detalhes: parsed.error.flatten() });
    return;
  }
  const { veiculoId, tipo, motorista, destino, kmInicial, kmFinal, observacoes } = parsed.data;

  const veiculo = buscarVeiculo(veiculoId);
  if (!veiculo) {
    res.status(404).json({ erro: 'Veículo não encontrado.' });
    return;
  }

  try {
    const id = db.transaction(() => {
      const t = agora();
      if (tipo === 'SAIDA') {
        if (veiculo.status !== 'DISPONIVEL') {
          throw new Error('Veículo não está disponível para saída.');
        }
        const id = novoId();
        db.query(
          `INSERT INTO Movimentacao (id,veiculoId,usuarioId,tipo,motorista,destino,kmInicial,observacoes,dataSaida,criadoEm,atualizadoEm)
           VALUES (?,?,?,'SAIDA',?,?,?,?,?,?,?)`,
        ).run(id, veiculoId, req.usuario?.id ?? null, motorista, destino, kmInicial, observacoes ?? null, t, t, t);
        atualizarVeiculo.run('EM_USO', kmInicial, t, veiculoId);
        return id;
      }

      // ENTRADA: registra o retorno de um veículo que está em uso.
      if (veiculo.status !== 'EM_USO') {
        throw new Error('Veículo não está em uso; não há saída aberta para registrar entrada.');
      }
      const saidaAberta = db
        .query<{ id: string }, [string]>(
          `SELECT id FROM Movimentacao WHERE veiculoId = ? AND tipo = 'SAIDA' AND dataEntrada IS NULL
           ORDER BY dataSaida DESC LIMIT 1`,
        )
        .get(veiculoId);
      if (!saidaAberta) {
        throw new Error('Não há saída aberta para este veículo.');
      }
      const kmRetorno = kmFinal ?? kmInicial;
      db.query('UPDATE Movimentacao SET kmFinal = ?, dataEntrada = ?, observacoes = ?, atualizadoEm = ? WHERE id = ?').run(
        kmRetorno, t, observacoes ?? null, t, saidaAberta.id,
      );
      atualizarVeiculo.run('DISPONIVEL', kmRetorno, t, veiculoId);
      return saidaAberta.id;
    })();
    res.status(201).json(buscarMov(id));
  } catch (err) {
    res.status(400).json({ erro: err instanceof Error ? err.message : 'Não foi possível registrar a movimentação.' });
  }
});

const finalizarSchema = z.object({
  kmFinal: z.number().int().min(0),
  observacoes: z.string().optional(),
});

movimentacoesRouter.put('/:id/finalizar', (req, res) => {
  const parsed = finalizarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ erro: 'Dados inválidos.', detalhes: parsed.error.flatten() });
    return;
  }
  const mov = buscarMov(req.params.id);
  if (!mov) {
    res.status(404).json({ erro: 'Movimentação não encontrada.' });
    return;
  }
  if (mov.tipo !== 'SAIDA' || mov.dataEntrada) {
    res.status(400).json({ erro: 'Esta movimentação já foi finalizada.' });
    return;
  }
  if (parsed.data.kmFinal < mov.kmInicial) {
    res.status(400).json({ erro: 'O km final não pode ser menor que o km inicial.' });
    return;
  }
  db.transaction(() => {
    const t = agora();
    db.query('UPDATE Movimentacao SET kmFinal = ?, dataEntrada = ?, observacoes = ?, atualizadoEm = ? WHERE id = ?').run(
      parsed.data.kmFinal, t, parsed.data.observacoes ?? mov.observacoes, t, mov.id,
    );
    atualizarVeiculo.run('DISPONIVEL', parsed.data.kmFinal, t, mov.veiculoId);
  })();
  res.json(buscarMov(mov.id));
});
