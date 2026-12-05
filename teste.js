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
assert.match(validarRetorno({ ...fora, km_saida: '100' }, { retorno: agora, km_retorno: '90' }), /km/);
assert.equal(validarRetorno(fora, { retorno: agora }), null);
console.log('ok');
