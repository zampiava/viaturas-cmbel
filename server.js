// Viaturas do CMBEL — servidor sem dependências (Node 22.5+, SQLite embutido).
// Por enquanto sem senha: qualquer um na rede abre direto. A senha entra depois.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import './web/regras.js'; // validarSaida, validarRetorno, montarSaida (mesmas regras da demonstração)

const DIR = path.dirname(new URL(import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8081);

fs.mkdirSync(path.join(DIR, 'data'), { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || path.join(DIR, 'data/viaturas.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS viaturas (id TEXT PRIMARY KEY, nome TEXT, tipo TEXT, placa TEXT);
CREATE TABLE IF NOT EXISTS saidas (id INTEGER PRIMARY KEY AUTOINCREMENT, viatura TEXT, solicitante TEXT, secao TEXT,
  motorista TEXT, motorista_idt TEXT, apresentacao TEXT, saida INTEGER, previsao INTEGER, destino TEXT, missao TEXT, obs TEXT,
  km_saida TEXT, retorno INTEGER, km_retorno TEXT, obs_retorno TEXT, cancelado INTEGER, criado INTEGER);
`);
for (const col of ['disponivel INTEGER DEFAULT 1', 'motivo TEXT', 'foto TEXT']) try { db.exec(`ALTER TABLE viaturas ADD COLUMN ${col}`); } catch {}
// Frota inicial (ajustável pela tela de cada viatura).
for (const [id, nome, tipo, foto = null] of [['onibus', 'Ônibus', 'onibus'], ['ambulancia', 'Ambulância nova', 'ambulancia'], ['ambulancia2', 'Ambulância antiga', 'ambulancia', '/img/ambulancia-antiga.jpg'], ['doblo', 'Fiat Doblò', 'doblo'],
  ['5ton', 'Caminhão 5 Ton', 'caminhao'], ['spin', 'Chevrolet Spin', 'van'], ['versa', 'Nissan Versa', 'sedan']])
  db.prepare('INSERT OR IGNORE INTO viaturas (id, nome, tipo, placa, disponivel, foto) VALUES (?,?,?,?,1,?)').run(id, nome, tipo, '', foto);
const TIPOS = ['onibus', 'ambulancia', 'doblo', 'caminhao', 'van', 'sedan'];
const todas = () => db.prepare('SELECT * FROM saidas ORDER BY saida DESC').all();
const viatura = (id) => db.prepare('SELECT * FROM viaturas WHERE id=?').get(id);

async function api(req, res, rota) {
  const body = req.method === 'POST' ? JSON.parse((await new Promise((r) => {
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 15e5) { r('{}'); req.destroy(); } }); req.on('end', () => r(d)); // limite de 1,5 MB
  })) || '{}') : {};
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const agora = Date.now();

  if (rota === 'GET /api/dados') return json(200, { viaturas: db.prepare('SELECT * FROM viaturas').all(), saidas: todas(), agora });

  if (rota === 'POST /api/saida') {
    const s = { ...montarSaida(body), id: body.id ? Number(body.id) : null };
    const erro = validarSaida(s, todas(), viatura(s.viatura), agora);
    if (erro) return json(409, { erro });
    const campos = ['viatura', 'solicitante', 'secao', 'motorista', 'motorista_idt', 'apresentacao', 'saida', 'previsao', 'destino', 'missao', 'obs', 'km_saida'];
    if (s.id) {
      const r = db.prepare(`UPDATE saidas SET ${campos.map((c) => `${c}=?`).join(',')} WHERE id=? AND retorno IS NULL AND cancelado IS NULL`).run(...campos.map((c) => s[c]), s.id);
      return r.changes ? json(200, { id: s.id }) : json(409, { erro: 'Só dá para editar uma saída que ainda não voltou.' });
    }
    const r = db.prepare(`INSERT INTO saidas (${campos},criado) VALUES (${campos.map(() => '?')},?)`).run(...campos.map((c) => s[c]), agora);
    return json(200, { id: Number(r.lastInsertRowid) });
  }
  if (rota === 'POST /api/retorno') {
    const s = db.prepare('SELECT * FROM saidas WHERE id=?').get(Number(body.id));
    const ret = { retorno: Number(body.retorno), km_retorno: String(body.km_retorno || '').trim().slice(0, 20), obs_retorno: String(body.obs_retorno || '').trim().slice(0, 500) };
    const erro = validarRetorno(s, ret);
    if (erro) return json(409, { erro });
    db.prepare('UPDATE saidas SET retorno=?, km_retorno=?, obs_retorno=? WHERE id=?').run(ret.retorno, ret.km_retorno, ret.obs_retorno, s.id);
    return json(200, {});
  }
  if (rota === 'POST /api/cancelar') { // não apaga: fica no histórico como cancelada
    const r = db.prepare('UPDATE saidas SET cancelado=? WHERE id=? AND retorno IS NULL AND cancelado IS NULL').run(agora, Number(body.id));
    return r.changes ? json(200, {}) : json(409, { erro: 'Só dá para cancelar uma saída que ainda não voltou.' });
  }
  if (rota === 'POST /api/viatura') {
    const nome = String(body.nome || '').trim().slice(0, 60), tipo = String(body.tipo), disp = body.disponivel ? 1 : 0, motivo = String(body.motivo || '').trim().slice(0, 200);
    if (!nome || !TIPOS.includes(tipo)) return json(400, { erro: 'Informe o nome da viatura.' });
    if (!disp && !motivo) return json(400, { erro: 'Informe o motivo da indisponibilidade.' });
    const foto = typeof body.foto === 'string' && body.foto.length < 1e6 && /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|\/img\/[\w-]+\.jpg)$/.test(body.foto) ? body.foto : null;
    db.prepare(`INSERT INTO viaturas (id, nome, tipo, placa, disponivel, motivo, foto) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET nome=excluded.nome, tipo=excluded.tipo, placa=excluded.placa, disponivel=excluded.disponivel, motivo=excluded.motivo, foto=excluded.foto`)
      .run(body.id || `vt${agora.toString(36)}`, nome, tipo, String(body.placa || '').trim().slice(0, 12), disp, disp ? null : motivo, foto);
    return json(200, {});
  }
  if (rota === 'POST /api/viatura-excluir') {
    if (db.prepare('SELECT 1 FROM saidas WHERE viatura=?').get(String(body.id))) return json(409, { erro: 'Esta viatura tem histórico de saídas. Marque como indisponível em vez de excluir.' });
    db.prepare('DELETE FROM viaturas WHERE id=?').run(String(body.id));
    return json(200, {});
  }
  json(404, { erro: 'Rota inexistente.' });
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    try {
      if (url.startsWith('/api/')) return await api(req, res, `${req.method} ${url}`);
      const img = /^\/img\/([\w-]+\.(jpg|png))$/.exec(url);
      if (img) { res.writeHead(200, { 'Content-Type': `image/${img[2] === 'jpg' ? 'jpeg' : 'png'}`, 'Cache-Control': 'max-age=86400' });
        return res.end(fs.readFileSync(path.join(DIR, 'web/img', img[1]))); }
      if (url === '/regras.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }); return res.end(fs.readFileSync(path.join(DIR, 'web/regras.js'))); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(path.join(DIR, 'web/index.html')));
    } catch (e) { console.error(e); res.writeHead(500); res.end('{"erro":"Erro no servidor."}'); }
  }).listen(PORT, () => console.log(`Viaturas CMBEL em http://localhost:${PORT}`));
}
