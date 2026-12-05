// Versão de DEMONSTRAÇÃO (GitHub Pages): imita o servidor dentro do navegador.
// ponytail: dados só neste aparelho (localStorage); para uso real, rode o server.js na intranet.
(() => {
  const H = 36e5, K = 'viaturas-demo-v3';
  let db; try { db = JSON.parse(localStorage.getItem(K)); } catch {}
  if (!db?.saidas) {
    const agora = new Date(); agora.setMinutes(0, 0, 0); const t = +agora;
    const dia = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return +x; };
    db = {
      seq: 5,
      viaturas: [['onibus', 'Ônibus', 'onibus', 1], ['ambulancia', 'Ambulância nova', 'ambulancia', 1], ['ambulancia2', 'Ambulância antiga', 'ambulancia', 1, 'img/ambulancia-antiga.jpg?v=2'], ['doblo', 'Fiat Doblò', 'doblo', 1],
        ['5ton', 'Caminhão 5 Ton', 'caminhao', 1], ['spin', 'Chevrolet Spin', 'van', 1], ['versa', 'Nissan Versa', 'sedan', 0]]
        .map(([id, nome, tipo, disponivel, foto = null]) => ({ id, nome, tipo, placa: '', disponivel, motivo: disponivel ? null : 'Em manutenção (exemplo)', foto })),
      saidas: [
        { id: 1, viatura: '5ton', solicitante: '2º Ten EXEMPLO', secao: 'Aprovisionamento', motorista: 'Cb EXEMPLO', motorista_idt: '0000000000', apresentacao: 'Porta lateral do rancho',
          saida: dia(-3, 6), previsao: dia(-3, 12), destino: '2º BIS', missao: 'Transporte de material do rancho (exemplo)', obs: '', km_saida: '10200', retorno: dia(-3, 11), km_retorno: '10236', obs_retorno: 'Sem alterações', criado: dia(-4, 9) },
        { id: 2, viatura: 'onibus', solicitante: 'Cap EXEMPLO', secao: 'Corpo de Alunos', motorista: '3º Sgt EXEMPLO', motorista_idt: '0000000001', apresentacao: 'Portão principal',
          saida: dia(-1, 8), previsao: dia(-1, 12), destino: 'Base Naval de Val-de-Cães', missao: 'Visita com alunos (exemplo)', obs: '40 alunos e 2 monitores', km_saida: '58400', retorno: dia(-1, 12) + H / 2, km_retorno: '58431', obs_retorno: '', criado: dia(-3, 10) },
        { id: 3, viatura: 'ambulancia', solicitante: 'Maj EXEMPLO', secao: 'Seção de Saúde', motorista: 'Cb EXEMPLO', motorista_idt: '0000000002', apresentacao: 'Seção de Saúde',
          saida: t - H, previsao: t + 2 * H, destino: 'Hospital Geral de Belém', missao: 'Apoio de saúde (exemplo)', obs: '', km_saida: '31020', retorno: null, km_retorno: '', obs_retorno: '', criado: t - 2 * H },
        { id: 4, viatura: 'doblo', solicitante: 'ST EXEMPLO', secao: 'Div Adm', motorista: 'Sd EXEMPLO', motorista_idt: '0000000003', apresentacao: 'Garagem',
          saida: dia(1, 8), previsao: dia(1, 11), destino: 'Depósito da 8ª RM', missao: 'Buscar material de expediente (exemplo)', obs: '', km_saida: '', retorno: null, km_retorno: '', obs_retorno: '', criado: t },
      ],
    };
  }
  const salvar = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch {} };

  function rota(r, b) {
    const agora = Date.now();
    if (r === 'GET /api/dados') return [200, { viaturas: db.viaturas, saidas: [...db.saidas].sort((a, c) => c.saida - a.saida), agora }];
    if (r === 'POST /api/saida') {
      const s = { ...montarSaida(b), id: b.id ? +b.id : null };
      const erro = validarSaida(s, db.saidas, db.viaturas.find((v) => v.id === s.viatura), agora);
      if (erro) return [409, { erro }];
      const velha = db.saidas.find((x) => x.id === s.id);
      if (velha) Object.assign(velha, s);
      else db.saidas.push({ ...s, id: db.seq++, retorno: null, km_retorno: '', obs_retorno: '', criado: agora });
      return [200, { id: velha ? velha.id : db.seq - 1 }];
    }
    if (r === 'POST /api/retorno') {
      const s = db.saidas.find((x) => x.id === +b.id), ret = { retorno: +b.retorno, km_retorno: String(b.km_retorno || '').trim(), obs_retorno: String(b.obs_retorno || '').trim() };
      const erro = validarRetorno(s, ret); if (erro) return [409, { erro }];
      Object.assign(s, ret); return [200, {}];
    }
    if (r === 'POST /api/cancelar') {
      const s = db.saidas.find((x) => x.id === +b.id);
      if (!s || s.retorno) return [409, { erro: 'Só dá para cancelar uma saída que ainda não voltou.' }];
      s.cancelado = agora; return [200, {}];
    }
    if (r === 'POST /api/viatura') {
      const nome = String(b.nome || '').trim(), disp = b.disponivel ? 1 : 0, motivo = String(b.motivo || '').trim();
      if (!nome) return [400, { erro: 'Informe o nome da viatura.' }];
      if (!disp && !motivo) return [400, { erro: 'Informe o motivo da indisponibilidade.' }];
      const v = { id: b.id || `vt${Date.now().toString(36)}`, nome, tipo: b.tipo, placa: String(b.placa || '').trim(), disponivel: disp, motivo: disp ? null : motivo, foto: b.foto || null };
      const i = db.viaturas.findIndex((x) => x.id === v.id); i >= 0 ? (db.viaturas[i] = v) : db.viaturas.push(v);
      return [200, {}];
    }
    if (r === 'POST /api/viatura-excluir') {
      if (db.saidas.some((s) => s.viatura === b.id)) return [409, { erro: 'Esta viatura tem histórico de saídas. Marque como indisponível em vez de excluir.' }];
      db.viaturas = db.viaturas.filter((v) => v.id !== b.id); return [200, {}];
    }
    return [404, { erro: 'Rota inexistente.' }];
  }

  window.fetch = async (url, opt = {}) => {
    const [status, corpo] = rota(`${opt.method || 'GET'} ${url}`, opt.body ? JSON.parse(opt.body) : {});
    salvar();
    return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
  };
})();
