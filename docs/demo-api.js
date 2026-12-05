// Versão de DEMONSTRAÇÃO (GitHub Pages): roda as mesmas rotas do servidor (rotas.js) dentro do navegador.
// ponytail: dados e senhas só neste aparelho (localStorage, senhas sem hash); para uso real, rode o server.js na intranet.
(() => {
  const K = 'viaturas-demo-v5';
  let db; try { db = JSON.parse(localStorage.getItem(K)); } catch {}
  if (!db?.saidas) {
    db = bancoNovo((n) => `img/${n}.jpg?v=1796476288`);
    const dia = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return +x; };
    const agora = new Date(); agora.setMinutes(0, 0, 0); const t = +agora, H = 36e5;
    Object.assign(db.viaturas.find((v) => v.id === 'versa'), { disponivel: 0, motivo: 'Em manutenção (exemplo)' });
    db.usuarios = [['Cb', 'EXEMPLO', '0000000000', 'Garagem', 1], ['3º Sgt', 'EXEMPLO', '0000000001', 'Garagem', 1], ['Cap', 'EXEMPLO', '0000000002', 'Corpo de Alunos', 0]]
      .map(([posto, guerra, idt, secao, motorista], i) => ({ id: i + 1, posto, guerra, nome_completo: `${guerra} (exemplo)`, idt, divisao: 'Div Adm', secao, motorista, senha: '', criado: t }));
    const ex = (o) => ({ secao: '', motorista_idt: '', obs: '', km_saida: '', retorno: null, km_retorno: '', obs_retorno: '', criado: t, decidido: t, status: 'aprovada', usuario: null, ...o });
    db.saidas = [
      ex({ id: 1, viatura: '5ton', solicitante: 'Cap EXEMPLO', motorista: 'Cb EXEMPLO', apresentacao: 'Porta lateral do rancho', saida: dia(-3, 6), previsao: dia(-3, 12),
        destino: '2º BIS', missao: 'Transporte de material do rancho (exemplo)', retorno: dia(-3, 11), km_saida: '10200', km_retorno: '10236' }),
      ex({ id: 2, viatura: 'ambulancia', solicitante: 'Cap EXEMPLO', motorista: 'Cb EXEMPLO', apresentacao: 'Seção de Saúde', saida: t - H, previsao: t + 2 * H,
        destino: 'Hospital Geral de Belém', missao: 'Apoio de saúde (exemplo)' }),
      ex({ id: 3, viatura: 'onibus', solicitante: 'Cap EXEMPLO', secao: 'Corpo de Alunos', motorista: '3º Sgt EXEMPLO', apresentacao: 'Portão principal', saida: dia(2, 8), previsao: dia(2, 12),
        destino: 'Base Naval de Val-de-Cães', missao: 'Visita com alunos (exemplo)', status: 'pendente', decidido: null, usuario: 3 }),
    ];
    db.seq = 4; db.useq = 4;
  }
  db.viaturas.forEach((v) => { v.itens ??= ITENS_TIPICOS[v.id] || {}; }); // quem já usava a demonstração ganha as características
  const ctx = () => ({ agora: Date.now(), hash: (s) => String(s ?? ''), confere: (s, h) => String(s ?? '') === h,
    novoToken: () => Math.random().toString(36).slice(2) + Date.now().toString(36), fotos: (l) => (Array.isArray(l) ? l : []).slice(0, 12) });

  window.fetch = async (url, opt = {}) => {
    const antes = JSON.stringify(db), hd = opt.headers || {};
    let [status, corpo] = rotaApi(db, `${opt.method || 'GET'} ${url}`, opt.body ? JSON.parse(opt.body) : {}, { token: hd['X-Token'], admin: hd['X-Admin'] }, ctx());
    try { localStorage.setItem(K, JSON.stringify(db)); }
    catch { db = JSON.parse(antes); [status, corpo] = [507, { erro: 'Sem espaço neste aparelho. Use fotos menores ou remova algumas.' }]; }
    return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
  };
})();
