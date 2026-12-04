// Banco SQLite embutido (bun:sqlite): arquivo viaturas.db ao lado do .exe.
// Substitui o Prisma/PostgreSQL para o sistema rodar sem instalar nada.
import { Database } from 'bun:sqlite';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';

const pasta = process.env.VIATURAS_DATA_DIR ?? dirname(process.execPath);
export const caminhoBanco = join(pasta, 'viaturas.db');
export const db = new Database(caminhoBanco, { create: true });

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS Usuario (
  id TEXT PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE, senhaHash TEXT NOT NULL,
  perfil TEXT NOT NULL DEFAULT 'OPERADOR' CHECK (perfil IN ('ADMIN','OPERADOR')),
  criadoEm TEXT NOT NULL, atualizadoEm TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS Veiculo (
  id TEXT PRIMARY KEY, placa TEXT NOT NULL UNIQUE, marca TEXT NOT NULL, modelo TEXT NOT NULL,
  ano INTEGER NOT NULL, cor TEXT NOT NULL, kmAtual INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'DISPONIVEL' CHECK (status IN ('DISPONIVEL','EM_USO','MANUTENCAO','INATIVO')),
  criadoEm TEXT NOT NULL, atualizadoEm TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS Movimentacao (
  id TEXT PRIMARY KEY, veiculoId TEXT NOT NULL REFERENCES Veiculo(id), usuarioId TEXT REFERENCES Usuario(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('SAIDA','ENTRADA')), motorista TEXT NOT NULL, destino TEXT NOT NULL,
  kmInicial INTEGER NOT NULL, kmFinal INTEGER, observacoes TEXT,
  dataSaida TEXT NOT NULL, dataEntrada TEXT, criadoEm TEXT NOT NULL, atualizadoEm TEXT NOT NULL);
`);

export const agora = () => new Date().toISOString();
export const novoId = () => crypto.randomUUID();

// Segredo do JWT gerado na primeira execução e guardado no banco.
let segredo = db.query<{ valor: string }, []>("SELECT valor FROM config WHERE chave = 'jwt'").get()?.valor;
if (!segredo) {
  segredo = randomBytes(48).toString('hex');
  db.query("INSERT INTO config (chave, valor) VALUES ('jwt', ?)").run(segredo);
}
export const JWT_SECRET = segredo;

// Primeira execução: cria o admin padrão.
if (!db.query('SELECT 1 FROM Usuario LIMIT 1').get()) {
  const t = agora();
  db.query('INSERT INTO Usuario (id,nome,email,senhaHash,perfil,criadoEm,atualizadoEm) VALUES (?,?,?,?,?,?,?)').run(
    novoId(), 'Administrador', 'admin@cmbel.eb.mil.br', bcrypt.hashSync('admin123', 10), 'ADMIN', t, t,
  );
}
