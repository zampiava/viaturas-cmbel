// Viaturas do CMBEL — servidor sem dependências (Node 22.5+, SQLite embutido).
// Uso normal sem senha. Editar viaturas, usuários, saídas fechadas e a folha de impressão pede a senha do administrador.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import './web/regras.js'; // validarSaida, validarRetorno, montarSaida (mesmas regras da demonstração)

const DIR = path.dirname(new URL(import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8081);
const FOTOS = path.join(DIR, 'data/fotos');

fs.mkdirSync(FOTOS, { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || path.join(DIR, 'data/viaturas.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS viaturas (id TEXT PRIMARY KEY, nome TEXT, tipo TEXT, placa TEXT);
CREATE TABLE IF NOT EXISTS saidas (id INTEGER PRIMARY KEY AUTOINCREMENT, viatura TEXT, solicitante TEXT, secao TEXT,
  motorista TEXT, motorista_idt TEXT, apresentacao TEXT, saida INTEGER, previsao INTEGER, destino TEXT, missao TEXT, obs TEXT,
  km_saida TEXT, retorno INTEGER, km_retorno TEXT, obs_retorno TEXT, cancelado INTEGER, criado INTEGER);
CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, idt TEXT, secao TEXT, motorista INTEGER);
CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT);
`);
for (const col of ['disponivel INTEGER DEFAULT 1', 'motivo TEXT', 'foto TEXT', 'fotos TEXT', 'excluida INTEGER']) try { db.exec(`ALTER TABLE viaturas ADD COLUMN ${col}`); } catch {}
// Frota inicial (o administrador muda tudo pela tela).
for (const [id, nome, tipo, fotos] of [['onibus', 'Ônibus', 'onibus', 'onibus onibus-frente'], ['ambulancia', 'Ambulância nova', 'ambulancia', 'ambulancia ambulancia-frente'],
  ['ambulancia2', 'Ambulância antiga', 'ambulancia', 'ambulancia-antiga ambulancia-antiga-frente'], ['doblo', 'Fiat Doblò', 'doblo', 'doblo'],
  ['5ton', 'Caminhão 5 Ton', 'caminhao', '5ton'], ['spin', 'Chevrolet Spin', 'van', 'spin spin-frente'], ['versa', 'Nissan Versa', 'sedan', '']])
  db.prepare("INSERT OR IGNORE INTO viaturas (id, nome, tipo, placa, disponivel, fotos) VALUES (?,?,?,'',1,?)")
    .run(id, nome, tipo, JSON.stringify(fotos.split(' ').filter(Boolean).map((n) => `/img/${n}.jpg`)));
db.exec("UPDATE viaturas SET fotos = CASE WHEN foto IS NULL THEN '[]' ELSE json_array(foto) END WHERE fotos IS NULL"); // bancos antigos: 1 foto

const TIPOS = ['onibus', 'ambulancia', 'doblo', 'caminhao', 'van', 'sedan'];
const ADMIN = ['/api/viatura', '/api/viatura-excluir', '/api/usuario', '/api/usuario-excluir', '/api/config', '/api/senha', '/api/saida-excluir'];
const todas = () => db.prepare('SELECT * FROM saidas ORDER BY saida DESC').all();
const viatura = (id) => db.prepare('SELECT * FROM viaturas WHERE id=? AND excluida IS NULL').get(id);
const cfg = (k) => db.prepare('SELECT v FROM config WHERE k=?').get(k)?.v;
const setCfg = (k, v) => db.prepare('INSERT INTO config (k, v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, v);
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);

// Senha do administrador: guardada só como hash (scrypt). ponytail: sessões só na memória, somem quando o servidor reinicia.
const sessoes = new Set();
const hash = (s, sal = crypto.randomBytes(16).toString('hex')) => `${sal}:${crypto.scryptSync(String(s), sal, 32).toString('hex')}`;
const confere = (s) => { const h = cfg('senha'); return !!h && crypto.timingSafeEqual(Buffer.from(hash(s, h.split(':')[0])), Buffer.from(h)); };

// Fotos novas chegam como JPEG em base64 e viram arquivos em data/fotos; as que já existem ficam como estão.
const salvarFotos = (lista) => (Array.isArray(lista) ? lista : []).slice(0, 12).map((f) => {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(f));
  if (!m) return /^\/(img|fotos)\/[\w-]+\.jpg$/.test(f) ? f : null;
  const nome = `${crypto.randomUUID()}.jpg`;
  fs.writeFileSync(path.join(FOTOS, nome), Buffer.from(m[1], 'base64'));
  return `/fotos/${nome}`;
}).filter(Boolean);

async function api(req, res, rota) {
  const body = req.method === 'POST' ? JSON.parse((await new Promise((r) => {
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 2e7) { r('{}'); req.destroy(); } }); req.on('end', () => r(d)); // limite de 20 MB (fotos)
  })) || '{}') : {};
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const agora = Date.now(), adm = sessoes.has(req.headers['x-admin']);
  if (ADMIN.includes(rota.split(' ')[1]) && !adm) return json(401, { erro: 'Entre no modo administrador para fazer isso.' });

  if (rota === 'GET /api/dados') return json(200, {
    viaturas: db.prepare('SELECT id, nome, tipo, placa, disponivel, motivo, fotos, excluida FROM viaturas').all().map((v) => ({ ...v, fotos: JSON.parse(v.fotos || '[]') })),
    saidas: todas(), usuarios: db.prepare('SELECT * FROM usuarios ORDER BY nome').all(),
    config: JSON.parse(cfg('ficha') || '{}'), temSenha: !!cfg('senha'), admin: adm, agora });

  if (rota === 'POST /api/admin-entrar') {
    const senha = String(body.senha || '');
    if (!cfg('senha')) { if (senha.length < 4) return json(400, { erro: 'A senha precisa ter pelo menos 4 caracteres.' }); setCfg('senha', hash(senha)); }
    else if (!confere(senha)) { await new Promise((r) => setTimeout(r, 1000)); return json(403, { erro: 'Senha incorreta.' }); }
    const t = crypto.randomUUID(); sessoes.add(t); return json(200, { token: t });
  }
  if (rota === 'POST /api/senha') {
    if (String(body.senha || '').length < 4) return json(400, { erro: 'A senha precisa ter pelo menos 4 caracteres.' });
    setCfg('senha', hash(body.senha)); return json(200, {});
  }
  if (rota === 'POST /api/config') {
    setCfg('ficha', JSON.stringify(Object.fromEntries(['cab', 'titulo', 'assin', 'rodape'].map((k) => [k, txt(body[k], 500)])))); return json(200, {});
  }

  if (rota === 'POST /api/saida') {
    const s = { ...montarSaida(body), id: body.id ? Number(body.id) : null }, v = viatura(s.viatura);
    const erro = validarSaida(s, todas(), adm && s.id && v ? { ...v, disponivel: 1 } : v, agora);
    if (erro) return json(409, { erro });
    const campos = ['viatura', 'solicitante', 'secao', 'motorista', 'motorista_idt', 'apresentacao', 'saida', 'previsao', 'destino', 'missao', 'obs', 'km_saida'];
    if (s.id) {
      const vals = campos.map((c) => s[c]);
      let extra = '', cond = ' AND retorno IS NULL';
      if (adm) { // o administrador também corrige saídas que já voltaram
        const ret = body.retorno ? Number(body.retorno) : null;
        if (ret && ret < s.saida) return json(409, { erro: 'O retorno precisa ser depois da saída.' });
        extra = ', retorno=?, km_retorno=?, obs_retorno=?'; cond = ''; vals.push(ret, txt(body.km_retorno, 20), txt(body.obs_retorno, 500));
      }
      const r = db.prepare(`UPDATE saidas SET ${campos.map((c) => `${c}=?`).join(',')}${extra} WHERE id=? AND cancelado IS NULL${cond}`).run(...vals, s.id);
      return r.changes ? json(200, { id: s.id }) : json(409, { erro: 'Só dá para editar uma saída que ainda não voltou.' });
    }
    const r = db.prepare(`INSERT INTO saidas (${campos},criado) VALUES (${campos.map(() => '?')},?)`).run(...campos.map((c) => s[c]), agora);
    return json(200, { id: Number(r.lastInsertRowid) });
  }
  if (rota === 'POST /api/retorno') {
    const s = db.prepare('SELECT * FROM saidas WHERE id=?').get(Number(body.id));
    const ret = { retorno: Number(body.retorno), km_retorno: txt(body.km_retorno, 20), obs_retorno: txt(body.obs_retorno, 500) };
    const erro = validarRetorno(s, ret);
    if (erro) return json(409, { erro });
    db.prepare('UPDATE saidas SET retorno=?, km_retorno=?, obs_retorno=? WHERE id=?').run(ret.retorno, ret.km_retorno, ret.obs_retorno, s.id);
    return json(200, {});
  }
  if (rota === 'POST /api/cancelar') { // não apaga: fica no histórico como cancelada
    const r = db.prepare('UPDATE saidas SET cancelado=? WHERE id=? AND retorno IS NULL AND cancelado IS NULL').run(agora, Number(body.id));
    return r.changes ? json(200, {}) : json(409, { erro: 'Só dá para cancelar uma saída que ainda não voltou.' });
  }
  if (rota === 'POST /api/saida-excluir') { db.prepare('DELETE FROM saidas WHERE id=?').run(Number(body.id)); return json(200, {}); }

  if (rota === 'POST /api/viatura') {
    const nome = txt(body.nome, 60), tipo = String(body.tipo), disp = body.disponivel ? 1 : 0, motivo = txt(body.motivo);
    if (!nome || !TIPOS.includes(tipo)) return json(400, { erro: 'Informe o nome da viatura.' });
    if (!disp && !motivo) return json(400, { erro: 'Informe o motivo da indisponibilidade.' });
    db.prepare(`INSERT INTO viaturas (id, nome, tipo, placa, disponivel, motivo, fotos) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET nome=excluded.nome, tipo=excluded.tipo, placa=excluded.placa, disponivel=excluded.disponivel, motivo=excluded.motivo, fotos=excluded.fotos`)
      .run(body.id || `vt${agora.toString(36)}`, nome, tipo, txt(body.placa, 12), disp, disp ? null : motivo, JSON.stringify(salvarFotos(body.fotos)));
    return json(200, {});
  }
  if (rota === 'POST /api/viatura-excluir') { // some da garagem; o histórico continua com o nome dela
    if (db.prepare('SELECT 1 FROM saidas WHERE viatura=? AND retorno IS NULL AND cancelado IS NULL').get(String(body.id)))
      return json(409, { erro: 'Esta viatura tem saída em aberto. Registre o retorno ou cancele a saída antes de excluir.' });
    db.prepare('UPDATE viaturas SET excluida=1 WHERE id=?').run(String(body.id));
    return json(200, {});
  }

  if (rota === 'POST /api/usuario') {
    const u = [txt(body.nome, 80), txt(body.idt, 20), txt(body.secao, 80), body.motorista ? 1 : 0];
    if (!u[0]) return json(400, { erro: 'Informe o posto e o nome.' });
    if (body.id) db.prepare('UPDATE usuarios SET nome=?, idt=?, secao=?, motorista=? WHERE id=?').run(...u, Number(body.id));
    else db.prepare('INSERT INTO usuarios (nome, idt, secao, motorista) VALUES (?,?,?,?)').run(...u);
    return json(200, {});
  }
  if (rota === 'POST /api/usuario-excluir') { db.prepare('DELETE FROM usuarios WHERE id=?').run(Number(body.id)); return json(200, {}); }
  json(404, { erro: 'Rota inexistente.' });
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    try {
      if (url.startsWith('/api/')) return await api(req, res, `${req.method} ${url}`);
      const img = /^\/(img|fotos)\/([\w-]+\.(jpg|png))$/.exec(url);
      if (img) { res.writeHead(200, { 'Content-Type': `image/${img[3] === 'jpg' ? 'jpeg' : 'png'}`, 'Cache-Control': 'max-age=86400' });
        return res.end(fs.readFileSync(img[1] === 'img' ? path.join(DIR, 'web/img', img[2]) : path.join(FOTOS, img[2]))); }
      if (url === '/regras.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(fs.readFileSync(path.join(DIR, 'web/regras.js'))); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(fs.readFileSync(path.join(DIR, 'web/index.html')));
    } catch (e) { console.error(e); res.writeHead(500); res.end('{"erro":"Erro no servidor."}'); }
  }).listen(PORT, () => console.log(`Viaturas CMBEL em http://localhost:${PORT}`));
}
