// Viaturas do CMBEL — servidor para a intranet, sem dependências (Node 22 ou mais novo).
// Todos os notebooks abrem http://<este computador>:8081 e veem os mesmos dados.
// Dados em data/viaturas.json (copie esse arquivo para guardar uma cópia de segurança). Fotos novas em data/fotos.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import './web/regras.js';
import './rotas.js'; // rotaApi e bancoNovo: as mesmas rotas da demonstração

const DIR = path.dirname(new URL(import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8081);
const ARQ = process.env.DB_PATH || path.join(DIR, 'data/viaturas.json');
const FOTOS = path.join(DIR, 'data/fotos');
fs.mkdirSync(FOTOS, { recursive: true });

let db = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : bancoNovo((n) => `/img/${n}.jpg`);
// ponytail: um arquivo JSON basta para a frota de um quartel; grava inteiro a cada mudança (troque por banco de dados se passar de milhares de saídas por mês)
const gravar = () => { fs.writeFileSync(`${ARQ}.tmp`, JSON.stringify(db)); fs.renameSync(`${ARQ}.tmp`, ARQ); };
gravar();

// Senhas guardadas só como hash (scrypt).
const hash = (s, sal = crypto.randomBytes(16).toString('hex')) => `${sal}:${crypto.scryptSync(String(s ?? ''), sal, 32).toString('hex')}`;
const confere = (s, h) => !!h && crypto.timingSafeEqual(Buffer.from(hash(s, h.split(':')[0])), Buffer.from(h));
// Fotos novas chegam como JPEG ou PNG em base64 e viram arquivos em data/fotos; as que já existem ficam como estão.
const fotos = (lista) => (Array.isArray(lista) ? lista : []).slice(0, 12).map((f) => {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(f)); // PNG: foto recortada, sem fundo
  if (!m) return /^\/(img|fotos)\/[\w-]+\.(jpg|png)$/.test(f) ? f : null;
  const nome = `${crypto.randomUUID()}.${m[1] === 'png' ? 'png' : 'jpg'}`;
  fs.writeFileSync(path.join(FOTOS, nome), Buffer.from(m[2], 'base64'));
  return `/fotos/${nome}`;
}).filter(Boolean);

async function api(req, res, rota) {
  const corpo = req.method === 'POST' ? await new Promise((ok) => {
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 2e7) { ok(''); req.destroy(); } }); req.on('end', () => ok(d)); // até 20 MB (fotos)
  }) : '';
  const antes = JSON.stringify(db);
  let [status, resp] = [400, { erro: 'Pedido inválido.' }];
  try {
    [status, resp] = rotaApi(db, rota, corpo ? JSON.parse(corpo) : {}, { token: req.headers['x-token'], admin: req.headers['x-admin'] },
      { agora: Date.now(), hash, confere, fotos, novoToken: () => crypto.randomUUID() });
  } catch (e) { console.error(e); db = JSON.parse(antes); }
  if (status === 403) await new Promise((r) => setTimeout(r, 1000)); // senha errada: atrasa quem tenta adivinhar
  if (JSON.stringify(db) !== antes) gravar();
  res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(resp));
}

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
  } catch (e) { console.error(e); res.writeHead(404); res.end('{"erro":"Não encontrado."}'); }
}).listen(PORT, () => console.log(`Viaturas CMBEL em http://localhost:${PORT}`));
