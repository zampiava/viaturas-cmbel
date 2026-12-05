// Versão de DEMONSTRAÇÃO (GitHub Pages): imita o servidor dentro do navegador.
// ponytail: dados e senha só neste aparelho (localStorage); para uso real, rode o server.js na intranet.
(() => {
  const H = 36e5, K = 'viaturas-demo-v4';
  let db; try { db = JSON.parse(localStorage.getItem(K)); } catch {}
  if (!db?.saidas) {
    const agora = new Date(); agora.setMinutes(0, 0, 0); const t = +agora;
    const dia = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return +x; };
    db = {
      seq: 5, useq: 4, senha: '', token: '', config: {},
      viaturas: [['onibus', 'Ônibus', 'onibus', 1, 'onibus onibus-frente'], ['ambulancia', 'Ambulância nova', 'ambulancia', 1, 'ambulancia ambulancia-frente'],
        ['ambulancia2', 'Ambulância antiga', 'ambulancia', 1, 'ambulancia-antiga ambulancia-antiga-frente'], ['doblo', 'Fiat Doblò', 'doblo', 1, 'doblo'],
        ['5ton', 'Caminhão 5 Ton', 'caminhao', 1, '5ton'], ['spin', 'Chevrolet Spin', 'van', 1, 'spin spin-frente'], ['versa', 'Nissan Versa', 'sedan', 0, '']]
        .map(([id, nome, tipo, disponivel, f]) => ({ id, nome, tipo, placa: '', disponivel, motivo: disponivel ? null : 'Em manutenção (exemplo)',
          fotos: f.split(' ').filter(Boolean).map((n) => `img/${n}.jpg?v=1796470611`) })),
      usuarios: [{ id: 1, nome: 'Cb EXEMPLO', idt: '0000000000', secao: 'Garagem', motorista: 1 }, { id: 2, nome: '3º Sgt EXEMPLO', idt: '0000000001', secao: 'Garagem', motorista: 1 },
        { id: 3, nome: '2º Ten EXEMPLO', idt: '', secao: 'Aprovisionamento', motorista: 0 }],
      saidas: [
        { id: 1, viatura: '5ton', solicitante: '2º Ten EXEMPLO', secao: 'Aprovisionamento', motorista: 'Cb EXEMPLO', motorista_idt: '0000000000', apresentacao: 'Porta lateral do rancho',
          saida: dia(-3, 6), previsao: dia(-3, 12), destino: '2º BIS', missao: 'Transporte de material do rancho (exemplo)', obs: '', km_saida: '10200', retorno: dia(-3, 11), km_retorno: '10236', obs_retorno: 'Sem alterações', criado: dia(-4, 9) },
        { id: 2, viatura: 'onibus', solicitante: 'Cap EXEMPLO', secao: 'Corpo de Alunos', motorista: '3º Sgt EXEMPLO', motorista_idt: '0000000001', apresentacao: 'Portão principal',
          saida: dia(-1, 8), previsao: dia(-1, 12), destino: 'Base Naval de Val-de-Cães', missao: 'Visita com alunos (exemplo)', obs: '40 alunos e 2 monitores', km_saida: '58400', retorno: dia(-1, 12) + H / 2, km_retorno: '58431', obs_retorno: '', criado: dia(-3, 10) },
        { id: 3, viatura: 'ambulancia', solicitante: 'Maj EXEMPLO', secao: 'Seção de Saúde', motorista: 'Cb EXEMPLO', motorista_idt: '0000000000', apresentacao: 'Seção de Saúde',
          saida: t - H, previsao: t + 2 * H, destino: 'Hospital Geral de Belém', missao: 'Apoio de saúde (exemplo)', obs: '', km_saida: '31020', retorno: null, km_retorno: '', obs_retorno: '', criado: t - 2 * H },
        { id: 4, viatura: 'doblo', solicitante: 'ST EXEMPLO', secao: 'Div Adm', motorista: 'Sd EXEMPLO', motorista_idt: '0000000003', apresentacao: 'Garagem',
          saida: dia(1, 8), previsao: dia(1, 11), destino: 'Depósito da 8ª RM', missao: 'Buscar material de expediente (exemplo)', obs: '', km_saida: '', retorno: null, km_retorno: '', obs_retorno: '', criado: t },
      ],
    };
  }
  const salvar = () => { try { localStorage.setItem(K, JSON.stringify(db)); return true; } catch { return false; } };
  const txt = (v) => String(v ?? '').trim();
  const ADMIN = ['/api/viatura', '/api/viatura-excluir', '/api/usuario', '/api/usuario-excluir', '/api/config', '/api/senha', '/api/saida-excluir'];

  function rota(r, b, adm) {
    const agora = Date.now();
    if (ADMIN.includes(r.split(' ')[1]) && !adm) return [401, { erro: 'Entre no modo administrador para fazer isso.' }];
    if (r === 'GET /api/dados') return [200, { viaturas: db.viaturas, saidas: [...db.saidas].sort((a, c) => c.saida - a.saida),
      usuarios: [...db.usuarios].sort((a, c) => a.nome.localeCompare(c.nome)), config: db.config, temSenha: !!db.senha, admin: adm, agora }];
    if (r === 'POST /api/admin-entrar') {
      if (!db.senha) { if (txt(b.senha).length < 4) return [400, { erro: 'A senha precisa ter pelo menos 4 caracteres.' }]; db.senha = b.senha; }
      else if (b.senha !== db.senha) return [403, { erro: 'Senha incorreta.' }];
      db.token = Math.random().toString(36).slice(2); return [200, { token: db.token }];
    }
    if (r === 'POST /api/senha') { if (txt(b.senha).length < 4) return [400, { erro: 'A senha precisa ter pelo menos 4 caracteres.' }]; db.senha = b.senha; return [200, {}]; }
    if (r === 'POST /api/config') { db.config = Object.fromEntries(['cab', 'titulo', 'assin', 'rodape'].map((k) => [k, txt(b[k])])); return [200, {}]; }
    if (r === 'POST /api/saida') {
      const s = { ...montarSaida(b), id: b.id ? +b.id : null }, v = db.viaturas.find((x) => x.id === s.viatura && !x.excluida);
      const erro = validarSaida(s, db.saidas, adm && s.id && v ? { ...v, disponivel: 1 } : v, agora);
      if (erro) return [409, { erro }];
      const velha = db.saidas.find((x) => x.id === s.id);
      if (velha) {
        if (velha.cancelado || (velha.retorno && !adm)) return [409, { erro: 'Só dá para editar uma saída que ainda não voltou.' }];
        if (adm) { const ret = b.retorno ? +b.retorno : null; if (ret && ret < s.saida) return [409, { erro: 'O retorno precisa ser depois da saída.' }];
          Object.assign(s, { retorno: ret, km_retorno: txt(b.km_retorno), obs_retorno: txt(b.obs_retorno) }); }
        Object.assign(velha, s);
      } else db.saidas.push({ ...s, id: db.seq++, retorno: null, km_retorno: '', obs_retorno: '', criado: agora });
      return [200, { id: velha ? velha.id : db.seq - 1 }];
    }
    if (r === 'POST /api/retorno') {
      const s = db.saidas.find((x) => x.id === +b.id), ret = { retorno: +b.retorno, km_retorno: txt(b.km_retorno), obs_retorno: txt(b.obs_retorno) };
      const erro = validarRetorno(s, ret); if (erro) return [409, { erro }];
      Object.assign(s, ret); return [200, {}];
    }
    if (r === 'POST /api/cancelar') {
      const s = db.saidas.find((x) => x.id === +b.id);
      if (!s || s.retorno) return [409, { erro: 'Só dá para cancelar uma saída que ainda não voltou.' }];
      s.cancelado = agora; return [200, {}];
    }
    if (r === 'POST /api/saida-excluir') { db.saidas = db.saidas.filter((s) => s.id !== +b.id); return [200, {}]; }
    if (r === 'POST /api/viatura') {
      const nome = txt(b.nome), disp = b.disponivel ? 1 : 0, motivo = txt(b.motivo);
      if (!nome) return [400, { erro: 'Informe o nome da viatura.' }];
      if (!disp && !motivo) return [400, { erro: 'Informe o motivo da indisponibilidade.' }];
      const v = { id: b.id || `vt${Date.now().toString(36)}`, nome, tipo: b.tipo, placa: txt(b.placa), disponivel: disp, motivo: disp ? null : motivo, fotos: (b.fotos || []).slice(0, 12) };
      const i = db.viaturas.findIndex((x) => x.id === v.id); i >= 0 ? (db.viaturas[i] = v) : db.viaturas.push(v);
      return [200, {}];
    }
    if (r === 'POST /api/viatura-excluir') {
      if (db.saidas.some((s) => s.viatura === b.id && !s.retorno && !s.cancelado)) return [409, { erro: 'Esta viatura tem saída em aberto. Registre o retorno ou cancele a saída antes de excluir.' }];
      db.viaturas.find((v) => v.id === b.id).excluida = 1; return [200, {}];
    }
    if (r === 'POST /api/usuario') {
      const u = { nome: txt(b.nome), idt: txt(b.idt), secao: txt(b.secao), motorista: b.motorista ? 1 : 0 };
      if (!u.nome) return [400, { erro: 'Informe o posto e o nome.' }];
      const velho = db.usuarios.find((x) => x.id === +b.id);
      velho ? Object.assign(velho, u) : db.usuarios.push({ ...u, id: db.useq++ }); return [200, {}];
    }
    if (r === 'POST /api/usuario-excluir') { db.usuarios = db.usuarios.filter((u) => u.id !== +b.id); return [200, {}]; }
    return [404, { erro: 'Rota inexistente.' }];
  }

  window.fetch = async (url, opt = {}) => {
    const antes = JSON.stringify(db);
    let [status, corpo] = rota(`${opt.method || 'GET'} ${url}`, opt.body ? JSON.parse(opt.body) : {}, !!db.token && opt.headers?.['X-Admin'] === db.token);
    if (!salvar()) { db = JSON.parse(antes); [status, corpo] = [507, { erro: 'Sem espaço neste aparelho. Use fotos menores ou remova algumas.' }]; }
    return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
  };
})();
