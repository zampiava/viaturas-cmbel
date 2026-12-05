// node teste.js — confere as regras de saída e retorno.
import assert from 'node:assert';
import './web/regras.js';
const H = 36e5, agora = 100 * H, v = { id: 'a', disponivel: 1 };
const base = { viatura: 'a', solicitante: 'Ten X', motorista: 'Cb Y', apresentacao: 'Garagem', destino: 'Base', missao: 'Apoio' };
const fora = { ...base, id: 1, saida: agora - H, previsao: agora + H, retorno: null };
const agendada = { ...base, id: 2, saida: agora + 10 * H, previsao: agora + 12 * H, retorno: null };
assert.match(validarSaida({ ...base, saida: agora, previsao: agora + H }, [], { disponivel: 0, motivo: 'pneu' }, agora), /pneu/);
assert.match(validarSaida({ ...base, motorista: '', saida: agora, previsao: agora + H }, [], v, agora), /Motorista/);
assert.match(validarSaida({ ...base, saida: agora, previsao: agora }, [], v, agora), /previsão/);
assert.match(validarSaida({ ...base, saida: agora + 20 * H, previsao: agora + 21 * H }, [fora], v, agora), /não voltou/); // ainda fora
assert.equal(validarSaida({ ...base, saida: agora + 20 * H, previsao: agora + 21 * H }, [{ ...fora, retorno: agora }], v, agora), null); // já voltou
assert.match(validarSaida({ ...base, saida: agora + 11 * H, previsao: agora + 13 * H }, [agendada], v, agora), /agendada/);
assert.equal(validarSaida({ ...base, saida: agora + 12 * H, previsao: agora + 13 * H }, [agendada], v, agora), null); // logo depois
assert.equal(validarSaida({ ...agendada, saida: agora + 9 * H }, [agendada], v, agora), null); // editar a própria
assert.match(validarRetorno(fora, { retorno: agora - 2 * H }), /depois da saída/);
assert.match(validarRetorno({ ...fora, km_saida: '100' }, { retorno: agora, km_retorno: '90', comb_retorno: '1/2' }), /menor/);
assert.match(validarRetorno(fora, { retorno: agora, km_retorno: '120' }), /combustível/);
assert.match(validarRetorno(fora, { retorno: agora, comb_retorno: '1/2' }), /km/);
assert.equal(validarRetorno({ ...fora, km_saida: '100' }, montarRetorno({ retorno: agora, km_retorno: '1.120', comb_retorno: '1/2' })), null);
// Checklist de saída
const itens = ['Pneus', 'Luzes'], p = (o) => montarPartida({ km_saida: '100', comb_saida: 'Cheio', check: { Pneus: 1, Luzes: 1 }, ...o });
assert.equal(validarPartida(p(), itens), null);
assert.match(validarPartida(p({ comb_saida: 'muito' }), itens), /combustível/);
assert.match(validarPartida(p({ check: { Pneus: 1 } }), itens), /Observações/);
assert.equal(validarPartida(p({ check: { Pneus: 1 }, obs_saida: 'farol queimado' }), itens), null);
// Senha forte
assert.ok(senhaFraca('1234')); assert.ok(senhaFraca('abcdefgh')); assert.ok(senhaFraca('12345678')); assert.equal(senhaFraca('viatura2026'), null);
// Avisos de manutenção
const D = 864e5, hoje = new Date('2026-12-05T12:00:00').getTime(), sd = [{ viatura: 'a', km_saida: '9800', km_retorno: '10100' }];
assert.deepEqual(avisosViatura({ id: 'a' }, sd, hoje), []);
assert.match(avisosViatura({ id: 'a', rev_cada: 10000, rev_km: 0 }, sd, hoje)[0].txt, /vencida: passou 100 km/);
assert.match(avisosViatura({ id: 'a', rev_cada: 10000, rev_km: 500 }, sd, hoje)[0].txt, /Revisão em 400 km/);
assert.deepEqual(avisosViatura({ id: 'a', rev_cada: 10000, rev_km: 5000 }, sd, hoje), []);
assert.match(avisosViatura({ id: 'a', lic_venc: '2026-12-20' }, [], hoje)[0].txt, /vence em 16 dia/);
assert.equal(avisosViatura({ id: 'a', lic_venc: '2026-12-01' }, [], hoje)[0].grave, 1);
assert.deepEqual(avisosViatura({ id: 'a', lic_venc: '2027-06-01' }, [], hoje), []);
console.log('ok');
