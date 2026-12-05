// Regras das saídas de viatura. Usado pelo servidor (server.js) e pela demonstração (demo-api.js).
const CAMPOS_SAIDA = [['solicitante', 'Solicitante'], ['motorista', 'Motorista'], ['apresentacao', 'Local de apresentação'],
  ['destino', 'Destino'], ['missao', 'Missão']];

const TEXTO_SAIDA = ['solicitante', 'secao', 'motorista', 'motorista_idt', 'apresentacao', 'destino', 'missao', 'obs'];
globalThis.COMBUSTIVEL = ['Reserva', '1/4', '1/2', '3/4', 'Cheio'];
globalThis.CHECKLIST_PADRAO = ['Pneus calibrados e sem danos', 'Luzes, setas e freio funcionando', 'Documento da viatura a bordo', 'Sem avarias novas na lataria'];
const km = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 9);
const comb = (v) => (COMBUSTIVEL.includes(v) ? v : '');
// Conferência na saída: km, tanque, checklist (item -> 1 ok / 0 com problema) e observações.
globalThis.montarPartida = (b) => ({ km_saida: km(b.km_saida), comb_saida: comb(b.comb_saida), obs_saida: String(b.obs_saida ?? '').trim().slice(0, 500).toUpperCase(),
  check: Object.fromEntries(Object.entries(b.check && typeof b.check === 'object' ? b.check : {}).slice(0, 20).map(([k, v]) => [String(k).slice(0, 80), v ? 1 : 0])) });
globalThis.montarRetorno = (b) => ({ retorno: b.retorno ? Number(b.retorno) : null, km_retorno: km(b.km_retorno), comb_retorno: comb(b.comb_retorno), obs_retorno: String(b.obs_retorno ?? '').trim().slice(0, 500) });
// Monta a saída a partir do que veio do formulário (só campos conhecidos, texto limitado).
globalThis.montarSaida = (b) => ({ viatura: String(b.viatura || ''), saida: Number(b.saida), previsao: Number(b.previsao),
  ...Object.fromEntries(TEXTO_SAIDA.map((k) => [k, String(b[k] ?? '').trim().slice(0, 500).toUpperCase()])) });

// s: saída nova/editada; outras: todas as saídas; v: a viatura; agora: ms.
globalThis.validarSaida = (s, outras, v, agora) => {
  if (!v) return 'Escolha a viatura.';
  if (!v.disponivel) return `Viatura indisponível: ${v.motivo || 'sem motivo informado'}.`;
  const falta = CAMPOS_SAIDA.filter(([k]) => !String(s[k] ?? '').trim()).map(([, n]) => n);
  if (falta.length) return `Preencha: ${falta.join(', ')}.`;
  if (!(s.saida > 0)) return 'Informe a data e a hora da saída.';
  if (!(s.previsao > s.saida)) return 'A previsão de retorno precisa ser depois da saída.';
  for (const o of outras) {
    if (o.id === s.id || o.viatura !== s.viatura || o.cancelado || o.retorno) continue;
    if (o.saida <= agora && s.saida >= o.saida) return `A viatura ainda não voltou da missão com ${o.motorista}. Registre o retorno primeiro.`;
    if (s.saida < o.previsao && s.previsao > o.saida) return `Viatura já agendada nesse horário (${o.destino}, motorista ${o.motorista}).`;
  }
  return null;
};

// p: montarPartida; itens: o checklist em vigor.
globalThis.validarPartida = (p, itens) => {
  if (!p.km_saida) return 'Informe o km da viatura na saída.';
  if (!p.comb_saida) return 'Informe o nível de combustível na saída.';
  if (itens.some((i) => !p.check[i]) && !p.obs_saida) return 'Algum item do checklist não está ok. Descreva o problema em "Observações da saída".';
  return null;
};

globalThis.validarRetorno = (s, r) => {
  if (!s || s.cancelado) return 'Saída não encontrada.';
  if (s.retorno) return 'O retorno desta saída já foi registrado.';
  if (!(r.retorno >= s.saida)) return 'O retorno precisa ser depois da saída.';
  if (!r.km_retorno) return 'Informe o km da viatura no retorno.';
  if (!r.comb_retorno) return 'Informe o nível de combustível no retorno.';
  if (s.km_saida && +r.km_retorno < +s.km_saida) return 'O km do retorno é menor que o km da saída.';
  return null;
};

// Senha do administrador: só a Fiscalização usa, basta ter 4 caracteres ou mais.
globalThis.senhaAdmFraca = (s) => String(s ?? '').length < 4 ? 'A senha do administrador precisa ter pelo menos 4 caracteres.' : null;

globalThis.senhaFraca = (s) => { const t = String(s ?? '');
  return t.length < 8 || !/[a-zA-Z]/.test(t) || !/\d/.test(t) ? 'A senha precisa ter pelo menos 8 caracteres, com letras e números.' : null; };

// Km atual da viatura: o maior km já anotado (saídas, retornos ou última revisão).
globalThis.kmAtual = (v, saidas) => Math.max(+v.rev_km || 0, ...saidas.filter((s) => s.viatura === v.id && !s.cancelado).map((s) => Math.max(+s.km_saida || 0, +s.km_retorno || 0)));
// Avisos de manutenção para a Fiscalização: revisão por km e vencimento do licenciamento. grave = já venceu.
globalThis.avisosViatura = (v, saidas, agora) => {
  const l = [], cada = +v.rev_cada || 0;
  if (cada) {
    const prox = (+v.rev_km || 0) + cada, falta = prox - kmAtual(v, saidas);
    if (falta <= 0) l.push({ grave: 1, txt: `Revisão vencida: passou ${-falta} km (era aos ${prox} km)` });
    else if (falta <= Math.max(500, cada / 10)) l.push({ grave: 0, txt: `Revisão em ${falta} km (aos ${prox} km)` });
  }
  if (/^\d{4}-\d\d-\d\d$/.test(v.lic_venc || '')) {
    const dias = Math.ceil((new Date(`${v.lic_venc}T23:59:59`) - agora) / 864e5), dt = v.lic_venc.split('-').reverse().join('/');
    if (dias < 0) l.push({ grave: 1, txt: `Licenciamento vencido em ${dt}` });
    else if (dias <= 30) l.push({ grave: 0, txt: `Licenciamento vence em ${dias} dia(s) (${dt})` });
  }
  return l;
};
