// Regras das saídas de viatura. Usado pelo servidor (server.js) e pela demonstração (demo-api.js).
const CAMPOS_SAIDA = [['solicitante', 'Solicitante'], ['motorista', 'Motorista'], ['apresentacao', 'Local de apresentação'],
  ['destino', 'Destino'], ['missao', 'Missão']];

const TEXTO_SAIDA = ['solicitante', 'secao', 'motorista', 'motorista_idt', 'apresentacao', 'destino', 'missao', 'obs', 'km_saida'];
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

globalThis.validarRetorno = (s, r) => {
  if (!s || s.cancelado) return 'Saída não encontrada.';
  if (s.retorno) return 'O retorno desta saída já foi registrado.';
  if (!(r.retorno >= s.saida)) return 'O retorno precisa ser depois da saída.';
  if (r.km_retorno && s.km_saida && +r.km_retorno < +s.km_saida) return 'O km do retorno é menor que o km da saída.';
  return null;
};
