// Rotas da API do app de viaturas. O mesmo código roda no servidor (server.js) e na demonstração (demo-api.js).
// db é um objeto simples: o servidor guarda num arquivo JSON, a demonstração no navegador.
// Precisa de regras.js carregado antes (montarSaida, validarSaida, validarRetorno).
{ // bloco: nada daqui vaza para os outros scripts da página
const HORA = 36e5, DIA = 24 * HORA;
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);

// Banco novo: a frota do CMBEL. foto(n) diz onde fica o arquivo n (com extensão).
globalThis.bancoNovo = (foto) => ({
  seq: 1, useq: 1, senhaAdm: '', admZerada: 1, sessoes: {}, config: { codigo: '123', ficha: {} }, usuarios: [], saidas: [],
  viaturas: [['onibus', 'Ônibus', 'onibus', 'onibus.jpg onibus-frente.jpg'], ['ambulancia', 'Ambulância nova', 'ambulancia', 'ambulancia-capa.png ambulancia.jpg ambulancia-frente.jpg'],
    ['ambulancia2', 'Ambulância antiga', 'ambulancia', 'ambulancia-antiga-capa.png ambulancia-antiga.jpg ambulancia-antiga-frente.jpg'], ['doblo', 'Fiat Doblò', 'doblo', 'doblo-capa.png doblo.jpg'],
    ['5ton', 'Caminhão 5 Ton', 'caminhao', '5ton-capa.png 5ton.jpg'], ['spin', 'Chevrolet Spin', 'van', 'spin-capa.png spin.jpg spin-frente.jpg'], ['versa', 'Nissan Versa', 'sedan', '']]
    .map(([id, nome, tipo, f]) => ({ id, nome, tipo, placa: '', disponivel: 1, motivo: null, fotos: f.split(' ').filter(Boolean).map(foto), itens: ITENS_TIPICOS[id] || {} })),
});
// Características típicas desses modelos (a Fiscalização confere e corrige em Editar viatura).
const carro = (pessoas) => ({ ar: 1, abs: 1, airbag: 1, portas: 4, pessoas });
globalThis.ITENS_TIPICOS = { versa: carro(5), spin: carro(7), doblo: carro(5), ambulancia: { ar: 1, abs: 1, airbag: 1 }, ambulancia2: { abs: 1, airbag: 1 } };

const TIPOS = ['onibus', 'ambulancia', 'doblo', 'caminhao', 'van', 'sedan'];
const LIVRES = ['/api/cadastro', '/api/entrar', '/api/admin-entrar', '/api/sair'];
const ADMIN = ['/api/viatura', '/api/viatura-excluir', '/api/usuario', '/api/usuario-excluir', '/api/config', '/api/senha',
  '/api/saida-excluir', '/api/aprovar', '/api/recusar'];
const PERFIL = ['posto', 'guerra', 'nome_completo', 'idt', 'divisao', 'secao'];

// r: "POST /api/x"; b: corpo; h: { token, admin } dos cabeçalhos;
// x: { agora, hash(senha), confere(senha, hash), novoToken(), fotos(lista) } — o servidor e a demonstração passam os seus.
globalThis.rotaApi = (db, r, b, h, x) => {
  const agora = x.agora, rota = r.split(' ')[1];
  for (const [t, s] of Object.entries(db.sessoes)) if (agora - s.em > (s.adm ? 12 * HORA : 30 * DIA)) delete db.sessoes[t]; // sessões vencem
  if (!db.admZerada) { // uma vez só: apaga a senha de administrador antiga para criar outra no próximo acesso
    db.senhaAdm = ''; db.admZerada = 1; for (const [t, s] of Object.entries(db.sessoes)) if (s.adm) delete db.sessoes[t]; }
  const adm = !!db.sessoes[h.admin]?.adm, sUser = db.sessoes[h.token];
  const eu = sUser && !sUser.adm ? db.usuarios.find((u) => u.id === sUser.uid) : null;
  const ok = (o = {}) => [200, o], erro = (c, m) => [c, { erro: m }];
  const sessao = (s) => { const t = x.novoToken(); db.sessoes[t] = { ...s, em: agora }; return t; };
  const codigo = () => db.config.codigo || '123';

  if (!LIVRES.includes(rota) && !eu && !adm) return [401, { erro: 'Entre com sua conta.', login: true, temSenhaAdm: !!db.senhaAdm }];
  if (ADMIN.includes(rota) && !adm) return erro(401, 'Entre como administrador (engrenagem no canto de cima) para fazer isso.');

  const pub = (u, tudo) => ({ id: u.id, posto: u.posto, guerra: u.guerra, nome: `${u.posto} ${u.guerra}`.trim(), secao: u.secao, divisao: u.divisao,
    motorista: u.motorista, idt: u.idt, ...(tudo ? { nome_completo: u.nome_completo, criado: u.criado, semSenha: !u.senha } : {}) });
  const perfil = (b) => ({ ...Object.fromEntries(PERFIL.map((k) => [k, k === 'posto' ? txt(b[k], 80) : txt(b[k], 80).toUpperCase()])), idt: txt(b.idt, 20).replace(/\D/g, ''), motorista: b.motorista ? 1 : 0 }); // nomes em caixa alta (posto fica como na lista)
  const checar = (u, id) => !u.posto || !u.guerra ? 'Preencha o posto ou graduação e o nome de guerra.'
    : !u.nome_completo ? 'Preencha o nome completo.' : !u.idt ? 'Preencha a identidade (só os números).'
    : db.usuarios.some((o) => o.idt === u.idt && o.id !== id) ? 'Já existe uma conta com essa identidade. Use "Entrar".' : null;
  const senhaBoa = (s) => senhaFraca(s) || (String(s) === codigo() ? 'Escolha uma senha diferente da senha de primeiro acesso.' : null);
  const checklist = () => db.config.checklist ?? CHECKLIST_PADRAO;

  if (r === 'GET /api/dados') return ok({
    viaturas: db.viaturas, saidas: [...db.saidas].sort((a, c) => c.saida - a.saida),
    usuarios: db.usuarios.map((u) => pub(u, adm)).sort((a, c) => a.guerra.localeCompare(c.guerra)),
    ficha: db.config.ficha || {}, checklist: checklist(), codigo: adm ? codigo() : undefined, temSenhaAdm: !!db.senhaAdm, eu: eu ? pub(eu, true) : null, admin: adm, agora });

  // Contas
  if (r === 'POST /api/cadastro') {
    const u = perfil(b), e = checar(u);
    if (e) return erro(400, e);
    if (String(b.codigo ?? '').trim() !== codigo()) return erro(403, 'A senha de primeiro acesso não confere. Peça à Fiscalização Administrativa.');
    const e2 = senhaBoa(b.senha); if (e2) return erro(400, e2);
    const novo = { ...u, id: db.useq++, senha: x.hash(b.senha), criado: agora };
    db.usuarios.push(novo); return ok({ token: sessao({ uid: novo.id }) });
  }
  if (r === 'POST /api/entrar') {
    const u = db.usuarios.find((o) => o.idt === txt(b.idt, 20).replace(/\D/g, ''));
    if (u && !u.senha && String(b.senha ?? '').trim() === codigo()) return ok({ token: sessao({ uid: u.id }), trocar: true }); // senha zerada pelo administrador
    if (!u?.senha || !x.confere(b.senha, u.senha)) return erro(403, 'Identidade ou senha incorretas.');
    return ok({ token: sessao({ uid: u.id }) });
  }
  if (r === 'POST /api/sair') { delete db.sessoes[b.adm ? h.admin : h.token]; return ok(); }
  if (r === 'POST /api/perfil') {
    if (!eu) return erro(401, 'Entre com sua conta.');
    const u = perfil(b), e = checar(u, eu.id); if (e) return erro(400, e);
    Object.assign(eu, u); return ok();
  }
  if (r === 'POST /api/minha-senha') {
    if (!eu) return erro(401, 'Entre com sua conta.');
    if (eu.senha && !x.confere(b.atual, eu.senha)) return erro(403, 'A senha atual não confere.');
    const e = senhaBoa(b.nova); if (e) return erro(400, e);
    eu.senha = x.hash(b.nova); return ok();
  }

  // Administrador
  if (r === 'POST /api/admin-entrar') {
    if (!db.senhaAdm) { const e = senhaAdmFraca(b.senha); if (e) return erro(400, e); db.senhaAdm = x.hash(b.senha); }
    else if (!x.confere(b.senha, db.senhaAdm)) return erro(403, 'Senha incorreta.');
    return ok({ token: sessao({ adm: 1 }) });
  }
  if (r === 'POST /api/senha') {
    const e = senhaAdmFraca(b.senha); if (e) return erro(400, e);
    db.senhaAdm = x.hash(b.senha); return ok();
  }
  if (r === 'POST /api/config') {
    if (b.codigo !== undefined) { const c = txt(b.codigo, 30); if (c.length < 3) return erro(400, 'A senha de primeiro acesso precisa ter pelo menos 3 caracteres.'); db.config.codigo = c; }
    if (b.checklist !== undefined) db.config.checklist = String(b.checklist).split('\n').map((t) => t.trim().slice(0, 80)).filter(Boolean).slice(0, 20);
    if (b.ficha) db.config.ficha = Object.fromEntries(['cab', 'titulo', 'assin', 'rodape'].map((k) => [k, txt(b.ficha[k], 500)]));
    return ok();
  }

  // Pedidos e saídas. Usuário pede (com 24 h de antecedência) e a Fiscalização aprova; o administrador registra direto.
  const saida = db.saidas.find((o) => o.id === Number(b.id)), dono = saida && eu && saida.usuario === eu.id;
  if (r === 'POST /api/saida') {
    const s = { ...montarSaida(b), id: b.id ? Number(b.id) : null }, v = db.viaturas.find((o) => o.id === s.viatura && !o.excluida);
    if (s.id && !saida) return erro(404, 'Pedido não encontrado.');
    if (!adm) {
      if (saida && (!dono || saida.status !== 'pendente' || saida.cancelado)) return erro(409, 'Só dá para mudar um pedido seu que ainda está em aprovação.');
      if (s.saida < agora + DIA) return erro(409, 'O pedido precisa de pelo menos 24 horas de antecedência. Para sair antes disso, fale direto com a Fiscalização Administrativa.');
      s.solicitante ||= `${eu.posto} ${eu.guerra}`; s.secao ||= eu.secao || '';
    }
    const e = validarSaida(s, db.saidas, adm && saida && v ? { ...v, disponivel: 1 } : v, agora);
    if (e) return erro(409, e);
    if (saida) {
      if (saida.cancelado || (saida.retorno && !adm)) return erro(409, 'Só dá para editar uma saída que ainda não voltou.');
      if (adm) { // o administrador também corrige saídas que já voltaram
        const ret = b.retorno ? Number(b.retorno) : null;
        if (ret && ret < s.saida) return erro(409, 'O retorno precisa ser depois da saída.');
        Object.assign(s, montarPartida(b), montarRetorno(b));
      }
      Object.assign(saida, s); return ok({ id: saida.id, status: saida.status });
    }
    if (adm) Object.assign(s, montarPartida(b)); // o administrador já anota km, tanque e checklist se quiser
    const nova = { ...s, id: db.seq++, status: adm ? 'aprovada' : 'pendente', usuario: eu?.id ?? null, retorno: null, km_retorno: '', obs_retorno: '',
      criado: agora, decidido: adm ? agora : null };
    db.saidas.push(nova); return ok({ id: nova.id, status: nova.status });
  }
  if (r === 'POST /api/aprovar' || r === 'POST /api/recusar') {
    if (!saida || saida.status !== 'pendente' || saida.cancelado) return erro(409, 'Este pedido já foi respondido.');
    Object.assign(saida, { decidido: agora }, r.endsWith('aprovar') ? { status: 'aprovada' } : { status: 'recusada', cancelado: agora, motivo_recusa: txt(b.motivo, 300) });
    return ok();
  }
  if (r === 'POST /api/partida') { // conferência na hora de sair: km, tanque e checklist
    if (!adm && !dono) return erro(403, 'Só quem pediu ou a Fiscalização confere a saída.');
    if (!saida || saida.status !== 'aprovada' || saida.cancelado || saida.retorno) return erro(409, 'Só dá para conferir uma saída aprovada que ainda não voltou.');
    const p = montarPartida(b), e = validarPartida(p, checklist()); if (e) return erro(409, e);
    Object.assign(saida, p, { partida: agora }); return ok();
  }
  if (r === 'POST /api/retorno') {
    if (!adm && !dono) return erro(403, 'Só quem pediu ou a Fiscalização registra o retorno.');
    if (saida?.status === 'pendente') return erro(409, 'Este pedido ainda não foi aprovado.');
    const ret = montarRetorno(b);
    const e = validarRetorno(saida, ret); if (e) return erro(409, e);
    Object.assign(saida, ret); return ok();
  }
  if (r === 'POST /api/cancelar') { // não apaga: fica no histórico como cancelada
    if (!adm && !dono) return erro(403, 'Só quem pediu ou a Fiscalização cancela.');
    if (!saida || saida.retorno || saida.cancelado) return erro(409, 'Só dá para cancelar uma saída que ainda não voltou.');
    saida.cancelado = agora; return ok();
  }
  if (r === 'POST /api/saida-excluir') { db.saidas = db.saidas.filter((o) => o.id !== Number(b.id)); return ok(); }

  // Viaturas
  const itens = (o = {}) => { const n = (k) => Math.min(99, Math.max(0, parseInt(o[k], 10) || 0));
    return { ar: o.ar ? 1 : 0, abs: o.abs ? 1 : 0, airbag: o.airbag ? 1 : 0, cambio: ['Manual', 'Automático'].includes(o.cambio) ? o.cambio : '', malas: n('malas'), portas: n('portas'), pessoas: n('pessoas') }; };
  if (r === 'POST /api/viatura') {
    const nome = txt(b.nome, 60), disp = b.disponivel ? 1 : 0, motivo = txt(b.motivo);
    if (!nome || !TIPOS.includes(b.tipo)) return erro(400, 'Informe o nome da viatura.');
    if (!disp && !motivo) return erro(400, 'Informe o motivo da indisponibilidade.');
    const v = { id: b.id || `vt${agora.toString(36)}`, nome, tipo: b.tipo, placa: txt(b.placa, 12), disponivel: disp, motivo: disp ? null : motivo, fotos: x.fotos(b.fotos), itens: itens(b.itens),
      rev_cada: parseInt(b.rev_cada, 10) || 0, rev_km: parseInt(b.rev_km, 10) || 0, lic_venc: /^\d{4}-\d\d-\d\d$/.test(b.lic_venc || '') ? b.lic_venc : '' };
    const i = db.viaturas.findIndex((o) => o.id === v.id); i >= 0 ? (db.viaturas[i] = v) : db.viaturas.push(v);
    return ok();
  }
  if (r === 'POST /api/viatura-excluir') { // some da garagem; o histórico continua com o nome dela
    if (db.saidas.some((o) => o.viatura === b.id && !o.retorno && !o.cancelado)) return erro(409, 'Esta viatura tem pedido ou saída em aberto. Registre o retorno ou cancele antes de excluir.');
    const v = db.viaturas.find((o) => o.id === b.id); if (v) v.excluida = 1; return ok();
  }

  // Pessoas (o administrador cadastra, corrige, zera a senha ou exclui)
  if (r === 'POST /api/usuario') {
    const u = perfil(b), id = b.id ? Number(b.id) : null, e = checar(u, id); if (e) return erro(400, e);
    const velho = db.usuarios.find((o) => o.id === id);
    if (velho) { Object.assign(velho, u); if (b.zerarSenha) velho.senha = ''; }
    else db.usuarios.push({ ...u, id: db.useq++, senha: '', criado: agora });
    return ok();
  }
  if (r === 'POST /api/usuario-excluir') {
    db.usuarios = db.usuarios.filter((o) => o.id !== Number(b.id));
    for (const [t, s] of Object.entries(db.sessoes)) if (s.uid === Number(b.id)) delete db.sessoes[t];
    return ok();
  }
  return erro(404, 'Rota inexistente.');
};
}
