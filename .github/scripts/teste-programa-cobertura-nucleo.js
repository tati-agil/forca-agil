/* Painel do Programa — núcleo puro (forca-agil/programa-cobertura-nucleo.js).
 *
 * POR QUE ESTE TESTE EXISTE
 * O painel executivo responde "quanto realizamos, chegaremos a 100% até o prazo, o que impede e o que decidir". Um número
 * errado ali vira decisão errada. Este teste prova as regras aprovadas pela dona, com as funções REAIS de quem pode entrar
 * numa turma (turmas-util.js foraDoPublicoAtual e conflitosDeParticipacao, publicos-nucleo.js), sem navegador e sem rede.
 *   A. público e classificação única (base vigente, facilitadores fora, soma = público, técnicos/gestores por fa-gerentes);
 *   B. ausência pertence à turma, pendência à pessoa (falta → realiza depois; falta → nova inscrição; duas faltas);
 *   C. histórico: inscrição removida depois / antes do primeiro encontro / sem data;
 *   D. check-in por pessoa: turma sem registro, dia sem registro, frequência mínima do evento;
 *   E. ocupação operacional × pessoas únicas (inscrição dupla, interessados e registros de fora da base ocupam vaga);
 *   F. elegibilidade real (cargo, lista da turma e do evento, só diretores, participação anterior, público em conflito);
 *   G. turmas: cancelada, encerrada, passada sem encerrar, depois do prazo, em andamento, nova, vagas alteradas, data movida;
 *   H. calendário: dias úteis, feriado/dia sem expediente, antecedência, limite de simultâneas por horário, turma sem horário,
 *      programação dinâmica = força bruta em calendários sorteados (exato) e nunca abaixo do guloso;
 *   I. diagnóstico, cenário de expansão, conferências e decisões com os mesmos números das tabelas;
 *   J. prévia da importação da base (e-mail repetido, fora do domínio, nome repetido, outros públicos, facilitadores, diferença).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..', '..', 'forca-agil');
const ctx = { window: {}, console, firebase: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'publicos-nucleo.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'turmas-util.js'), 'utf8'), ctx);
const U = ctx.window.faTurmasUtil, P = ctx.window.faPublicosNucleo;
const N = require(path.join(RAIZ, 'programa-cobertura-nucleo.js'));

let oks = 0, falhas = 0;
const ok = (nome, cond, det) => { if (cond) { oks++; console.log('  ok    ' + nome); } else { falhas++; console.error('  FALHA ' + nome + (det !== undefined ? ' — ' + (typeof det === 'string' ? det : JSON.stringify(det)) : '')); } };
const k = N.emailKey;
const INS = { status: 'inscrito', confirmedByAdmin: 'adm@previ.com.br' }, INT = { status: 'interessado' };

/* Um cenário mínimo: hoje 09/11/2026 (segunda), prazo 11/12/2026, evento de técnicos e de gestores, base de 4 pessoas. */
function cenario(m) {
  const E = {
    hoje: '2026-11-09',
    eventos: { evT: { nome: 'Técnicos', publicoDesc: 'Técnicos', vagasPorTurma: 10, percentualMinimo: 75 }, evG: { nome: 'Gestores', publicoDesc: 'Gerentes', vagasPorTurma: 5 }, evX: { nome: 'Fora', vagasPorTurma: 30 } },
    turmas: {
      a: { label: 'A', eventoKey: 'evT', dias: ['2026-09-01', '2026-09-02'], horarioInicio: '09:00', horarioFim: '13:00' },
      b: { label: 'B', eventoKey: 'evT', dias: ['2026-10-06', '2026-10-07'], horarioInicio: '09:00', horarioFim: '13:00' },
      c: { label: 'C', eventoKey: 'evT', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' },
      d: { label: 'D', eventoKey: 'evT', dias: ['2026-12-01', '2026-12-02'], horarioInicio: '09:00', horarioFim: '13:00' }
    },
    config: { a: { encerrada: true, dataConclusao: '2026-09-02' }, b: { encerrada: true, dataConclusao: '2026-10-07' } },
    interesse: {}, checkin: {}, users: {}, gerentes: {}, diretores: {}, publicosAtivo: true, eventosPublico: {}, turmasPublico: {},
    programa: { prazo: '2026-12-11', eventos: { evT: true, evG: true }, limiteParalelo: { tecnicos: 2, gestores: 1 }, antecedenciaDiasUteis: 0 },
    calendario: {},
    base: { pessoas: {} }
  };
  ['p', 'q', 'r', 's'].forEach((n, i) => { const e = n + '@previ.com.br'; E.base.pessoas[k(e)] = { email: e, nome: n.toUpperCase(), gerencia: 'G' + (i % 2), diretoria: i < 2 ? 'D1' : 'D2' }; E.users[k(e)] = { email: e }; });
  if (m) m(E);
  return E;
}
const calc = (E) => N.calcular(E, U, P);
const r0aus = (r) => r.turmas.filter((t) => t.encerrada).reduce((s, t) => s + t.faltaram + t.faltaramSairam, 0);
const reg = (E, t, email, r) => { (E.interesse[t] = E.interesse[t] || {})[k(email)] = Object.assign({}, r); };
const pres = (E, t, dias, email) => dias.forEach((d) => { ((E.checkin[t] = E.checkin[t] || {})[d] = E.checkin[t][d] || {})[k(email)] = true; });
const outro = (E, t, dias) => dias.forEach((d) => { ((E.checkin[t] = E.checkin[t] || {})[d] = E.checkin[t][d] || {})['alguem_previ_com_br'] = true; });
const P1 = 'p@previ.com.br', Q = 'q@previ.com.br', R2 = 'r@previ.com.br', S = 's@previ.com.br';

console.log('\n== A. público e classificação ==');
{
  let r = calc(cenario());
  ok('A1 público = base vigente', r.N === 4);
  ok('A2 soma das 5 situações = público', Object.values(r.porSit).reduce((a, b) => a + b, 0) === r.N && !r.inconsistencias.length, r.inconsistencias);
  r = calc(cenario((E) => { E.programa.facilitadores = { [k(S)]: S }; }));
  ok('A3 facilitador configurado sai do público, da cobertura e das pendências', r.N === 3 && r.excluidosFacilitadores === 1);
  {
    const sem = calc(cenario());
    r = calc(cenario((E) => { E.programa.facilitadores = { [k(S)]: S, [k('fora@previ.com.br')]: 'fora@previ.com.br' }; }));
    /* decisão da dona (02/12/2026): facilitadores separados e somados no total de treinados; estar na lista basta; cobertura só dos alunos */
    ok('A3b pessoas treinadas = alunos que realizaram + facilitadores da lista (dentro ou fora da base)',
      r.treinados.alunos === r.realizou && r.treinados.facilitadores === 2 && r.treinados.total === r.realizou + 2, r.treinados);
    ok('A3c lista de facilitadores diz quem está na base oficial', r.facilitadoresLista.length === 2 && r.facilitadoresLista.find((f) => f.email === S).naBase === true && r.facilitadoresLista.find((f) => f.email === 'fora@previ.com.br').naBase === false, r.facilitadoresLista);
    ok('A3d sem facilitadores: total treinado = realizados', sem.treinados.facilitadores === 0 && sem.treinados.total === sem.realizou);
  }
  r = calc(cenario((E) => { E.gerentes[k(Q)] = { email: Q }; }));
  ok('A4 gestor = está em fa-gerentes; técnicos + gestores = público', r.porGrupo.gestores.total === 1 && r.porGrupo.tecnicos.total === 3);
  r = calc(cenario((E) => { delete E.users[k(S)]; }));
  ok('A5 sem cadastro continua no público', r.porSit['sem-cadastro'] === 1 && r.N === 4);
  r = calc(cenario((E) => { reg(E, 'c', 'fora@previ.com.br', INS); }));
  ok('A6 pessoa fora da base não entra no cálculo de pessoas', r.N === 4 && r.porSit.inscrita === 0);
  r = calc(cenario((E) => { reg(E, 'c', P1, INT); reg(E, 'd', Q, INS); }));
  ok('A7 interessada ≠ inscrita; inscrição ≠ realização', r.porSit.interessada === 1 && r.porSit.inscrita === 1 && r.realizou === 0);
  r = calc(cenario((E) => { E.interesse.c = {}; }));
  ok('A8 lista de espera não existe para o painel (só turmas-interesse conta)', r.porSit.inscrita === 0);
}

console.log('\n== B. ausência é da turma; pendência é da pessoa ==');
{
  let r = calc(cenario((E) => { reg(E, 'a', P1, INS); outro(E, 'a', ['2026-09-01', '2026-09-02']); reg(E, 'b', P1, INS); pres(E, 'b', ['2026-10-06', '2026-10-07'], P1); }));
  ok('B1 faltou na A e realizou na B: realizou, conta 1 vez', r.realizou === 1 && r.porSit.realizou === 1);
  ok('B2 a ausência da A continua registrada e conta como recuperada', r.ausencias.ocorrencias === 1 && r.ausencias.recuperadas === 1 && r.ausencias.pendentes === 0);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); outro(E, 'a', ['2026-09-01', '2026-09-02']); reg(E, 'c', P1, INS); }));
  ok('B3 faltou e se reinscreveu: pendente como inscrita; a falta não soma às pendências', r.porSit.inscrita === 1 && r.pendentes === 4 && r.ausencias.pendentesComNovaInscricao === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); reg(E, 'b', P1, INS); outro(E, 'a', ['2026-09-01', '2026-09-02']); outro(E, 'b', ['2026-10-06', '2026-10-07']); }));
  ok('B4 duas ausências: 2 ocorrências, 1 pessoa', r.ausencias.ocorrencias === 2 && r.ausencias.pessoas === 1);
  ok('B5 ausência por turma listada', r.ausenciasPorTurma.length === 2);
  /* 02/12/2026: Turmas do programa ganha Faltaram (as mesmas ausências, por turma) e Fora do público */
  ok('B5c Turmas do programa: Faltaram por turma = ausências por turma; a soma = ocorrências', r.turmas.filter((t) => t.encerrada).reduce((s, t) => s + t.faltaram + t.faltaramSairam, 0) === r.ausencias.ocorrencias &&
    r.ausenciasPorTurma.every((x) => { const t = r.turmas.find((u) => u.label === x.turma) || {}; return t.faltaram + t.faltaramSairam === x.ausencias; }) && r.turmas.filter((t) => !t.encerrada).every((t) => t.faltaram === null), r.turmas.map((t) => [t.label, t.faltaram]));
  { const rf = calc(cenario((E) => { E.programa.facilitadores = { [k(S)]: S }; reg(E, 'a', S, INS); reg(E, 'a', 'fora.da.base@previ.com.br', INS); }));
    const ta = rf.turmas.find((t) => t.key === 'a');
    ok('B5d Fora do público: facilitador e pessoa fora da base inscritos contam aqui, não em Realizaram nem em Faltaram', ta.foraDoPublico === 2 && rf.ausencias.ocorrencias === r0aus(rf), { fora: ta.foraDoPublico, faltaram: ta.faltaram }); }
  { /* faltou na A e saiu dela DEPOIS do encontro (foi para outra turma): conta em Faltaram e saíram, não em Faltaram nem na Ocupação */
    const rs = calc(cenario((E) => { reg(E, 'a', P1, Object.assign({}, INS, { removed: true, removedDate: '2026-09-05T10:00:00.000Z' })); outro(E, 'a', ['2026-09-01', '2026-09-02']); }));
    const ta = rs.turmas.find((t) => t.key === 'a');
    ok('B5e faltou e saiu depois do encontro: Faltaram e saíram = 1, Faltaram = 0, fora da Ocupação; continua uma ausência', ta.faltaramSairam === 1 && ta.faltaram === 0 && ta.ocupacao === 0 && rs.ausencias.ocorrencias === 1, { faltaram: ta.faltaram, sairam: ta.faltaramSairam, ocup: ta.ocupacao, oc: rs.ausencias.ocorrencias }); }
  ok('B5b ausência por turma traz a data de realização e vem em ordem de data', r.ausenciasPorTurma.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.data)) && r.ausenciasPorTurma.every((x, i, l) => !i || l[i - 1].data <= x.data), r.ausenciasPorTurma);
}

console.log('\n== C. histórico de inscrições removidas ==');
{
  let r = calc(cenario((E) => { reg(E, 'a', P1, Object.assign({ removed: true, removedDate: '2026-09-10T12:00:00Z' }, INS)); outro(E, 'a', ['2026-09-01', '2026-09-02']); }));
  ok('C1 removida DEPOIS da turma: a ausência continua no histórico', r.ausencias.ocorrencias === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, Object.assign({ removed: true, removedDate: '2026-09-10T12:00:00Z' }, INS)); pres(E, 'a', ['2026-09-01', '2026-09-02'], P1); }));
  ok('C2 removida depois e com presença: a realização vale (e é sinalizada)', r.realizou === 1 && r.qualidade.realizacoesComInscricaoRemovida === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, Object.assign({ removed: true, removedDate: '2026-08-20T12:00:00Z' }, INS)); outro(E, 'a', ['2026-09-01', '2026-09-02']); }));
  ok('C3 removida ANTES do primeiro encontro: não é falta', r.ausencias.ocorrencias === 0);
  r = calc(cenario((E) => { reg(E, 'a', P1, Object.assign({ removed: true }, INS)); outro(E, 'a', ['2026-09-01', '2026-09-02']); }));
  ok('C4 removida sem data: histórico incerto, nem falta nem realização', r.ausencias.ocorrencias === 0 && r.realizou === 0 && r.qualidade.historicoIncerto === 1);
}

console.log('\n== D. check-in por pessoa ==');
{
  let r = calc(cenario((E) => { reg(E, 'a', P1, INS); }));
  ok('D1 turma encerrada sem nenhum check-in: não verificável (nem realizou nem faltou)', r.realizou === 0 && r.ausencias.ocorrencias === 0 && r.qualidade.naoVerificaveisPendentes === 1 && r.qualidade.turmasSemRegistro.length === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01'], P1); }));
  ok('D2 2º dia sem NENHUM registro: não vira frequência insuficiente', r.ausencias.frequenciaInsuficiente === 0 && r.qualidade.naoVerificaveisPendentes === 1 && r.qualidade.turmasParciais.length === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01'], P1); outro(E, 'a', ['2026-09-02']); }));
  ok('D3 dia registrado sem ela: frequência insuficiente confirmada (50% < 75%)', r.ausencias.frequenciaInsuficiente === 1);
  r = calc(cenario((E) => { E.eventos.evT.percentualMinimo = 50; reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01'], P1); outro(E, 'a', ['2026-09-02']); }));
  ok('D4 usa a frequência mínima do EVENTO (50%: realizou)', r.realizou === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01', '2026-09-02'], P1); delete E.config.a; }));
  ok('D5 turma que já passou sem estar encerrada: não gera realização e pede encerramento', r.realizou === 0 && r.qualidade.turmasPassadasAbertas.length === 1);
  r = calc(cenario((E) => { reg(E, 'a', P1, INT); pres(E, 'a', ['2026-09-01', '2026-09-02'], P1); }));
  ok('D6 interesse sem confirmação não comprova participação, nem com presença', r.realizou === 0);
}

console.log('\n== E. ocupação operacional × pessoas únicas ==');
{
  let r = calc(cenario((E) => { reg(E, 'c', P1, INS); reg(E, 'd', P1, INS); }));
  const tc = r.turmas.find((t) => t.key === 'c'), td = r.turmas.find((t) => t.key === 'd');
  ok('E1 inscrita em duas turmas: as duas vagas ocupadas na operação', tc.ocupacao === 1 && td.ocupacao === 1 && r.vagasLivres === 18);
  ok('E2 e conta UMA pessoa no potencial', r.potencial === 1);
  ok('E3 a segunda vaga aparece como presa por duplicidade', r.vagasPresas === 1);
  r = calc(cenario((E) => { reg(E, 'c', 'fora@previ.com.br', INS); reg(E, 'c', Q, INT); }));
  ok('E4 inscrito de fora da base e interessado ocupam vaga (10 − 2 = 8 livres na C)', r.turmas.find((t) => t.key === 'c').livres === 8);
  r = calc(cenario((E) => { for (let i = 0; i < 12; i++) reg(E, 'c', 'x' + i + '@previ.com.br', INS); }));
  ok('E5 turma acima da lotação: alerta, nenhuma vaga livre', r.alertas.some((a) => a.tipo === 'turma-acima-da-lotacao') && r.turmas.find((t) => t.key === 'c').livres === 0);
  r = calc(cenario((E) => { E.turmas.c.vagas = 1; E.turmas.d.vagas = 1; }));
  ok('E6 máximo nas planejadas usa as vagas de verdade (2 vagas → 2 pessoas, 2 de déficit)', r.maxPlanejado === 2 && r.deficitVagas === 2);
}

console.log('\n== F. elegibilidade real ==');
{
  let r = calc(cenario((E) => { E.gerentes[k(P1)] = { email: P1 }; E.gerentes[k(Q)] = { email: Q }; }));
  ok('F1 gestores não cabem em turma de técnicos', r.cap.gestores.maximo === 0 && r.cap.tecnicos.maximo === 2);
  r = calc(cenario((E) => { E.turmas.c.publicoRestrito = true; E.turmas.d.publicoRestrito = true; E.turmasPublico.c = { [k(P1)]: true }; }));
  ok('F2 lista da turma: só quem está nela é alocado', r.maxPlanejado === 1);
  r = calc(cenario((E) => { E.eventos.evT.publicoRestrito = true; E.eventosPublico.evT = { [k(Q)]: true }; }));
  ok('F3 lista do evento', r.maxPlanejado === 1);
  r = calc(cenario((E) => { E.eventos.evT.publicoDesc = ''; E.eventos.evT.restritoADiretores = true; E.diretores[k(R2)] = { email: R2 }; }));
  ok('F4 só diretores (evento sem cargo)', r.maxPlanejado === 1);
  r = calc(cenario((E) => { E.eventos.evT.restritoADiretores = true; E.diretores[k(R2)] = { email: R2 }; }));
  ok('F4b "só técnicos" + "só diretores": ninguém entra (com os públicos ativados, diretor não é técnico — igual ao site)', r.maxPlanejado === 0);
  r = calc(cenario((E) => { E.eventos.evT.bloqueiaParticipantesDe = { evX: true }; E.turmas.x = { label: 'X', eventoKey: 'evX', dias: ['2026-10-20'] }; reg(E, 'x', P1, INT); }));
  ok('F5 participação anterior bloqueia a vaga', r.maxPlanejado === 3);
  r = calc(cenario((E) => { E.turmas.d.publicoCargo = 'gerentes'; }));
  ok('F6 público da turma contradiz o do evento: ninguém entra, alerta', r.turmas.find((t) => t.key === 'd').valida === false && r.alertas.some((a) => a.tipo === 'turma-publico-conflito'));
}

console.log('\n== G. turmas que mudam ==');
{
  let r0 = calc(cenario());
  let r = calc(cenario((E) => { E.config.c = { cancelamento: { motivo: 'outro', em: 'x' } }; }));
  ok('G1 turma cancelada sai da capacidade futura', r.turmas.find((t) => t.key === 'c').valida === false && r.vagasLivres === r0.vagasLivres - 10);
  r = calc(cenario((E) => { E.turmas.e = { label: 'E', eventoKey: 'evT', dias: ['2026-12-07', '2026-12-08'], horarioInicio: '14:00', horarioFim: '18:00' }; }));
  ok('G2 nova turma válida entra sozinha', r.vagasLivres === r0.vagasLivres + 10);
  r = calc(cenario((E) => { E.turmas.c.vagas = 3; }));
  ok('G3 vagas alteradas mudam os indicadores', r.vagasLivres === r0.vagasLivres - 7);
  r = calc(cenario((E) => { E.turmas.d.dias = ['2026-12-14', '2026-12-15']; }));
  ok('G4 turma movida para depois do prazo deixa de somar vagas, mas ocupa o calendário', r.turmas.find((t) => t.key === 'd').valida === false && r.vagasLivres === r0.vagasLivres - 10);
  r = calc(cenario((E) => { E.programa.prazo = '2026-11-30'; }));
  ok('G5 prazo mudou: turma que termina depois sai da conta', r.turmas.find((t) => t.key === 'd').valida === false);
  r = calc(cenario((E) => { E.hoje = '2026-11-25'; reg(E, 'c', P1, INS); outro(E, 'c', ['2026-11-24']); }));
  ok('G6 turma em andamento: não recebe ninguém novo; quem já faltou demais sai do potencial', r.turmas.find((t) => t.key === 'c').livres === 0 && r.potencial === 0);
  r = calc(cenario((E) => { E.programa.eventos = { evG: true }; }));
  ok('G7 evento fora do programa não entra', r.turmas.length === 0);
}

console.log('\n== H. calendário e simultaneidade ==');
{
  const ut = N.diasUteis('2026-11-16', '2026-11-27', { '2026-11-20': 'feriado' });
  ok('H1 dias úteis: sem sábado, domingo e dia indisponível', ut.length === 9 && ut.indexOf('2026-11-20') === -1 && ut.indexOf('2026-11-21') === -1);
  let r = calc(cenario((E) => { E.calendario = { '2026-11-20': { motivo: 'Consciência Negra' } }; }));
  ok('H2 nenhum encontro simulado em dia indisponível', !r.cap.tecnicos.turmasAbrir.some((t) => t.indexOf('2026-11-20') !== -1) && r.uteis.indexOf('2026-11-20') === -1);
  r = calc(cenario((E) => { E.programa.antecedenciaDiasUteis = 5; }));
  ok('H3 antecedência: nenhuma turma nova antes da primeira data possível', r.primeiraData === '2026-11-16' && r.uteis[0] === '2026-11-16');
  ok('H4 nenhuma turma simulada termina depois do prazo', r.cap.tecnicos.turmasAbrir.every((t) => t[t.length - 1] <= '2026-12-11'));
  /* simultaneidade: duas turmas de técnicos já às 9h em 24–25/11 → nenhuma terceira às 9h nesses dias */
  const janela = (E) => { E.hoje = '2026-11-23'; E.programa.prazo = '2026-11-25'; E.turmas.c2 = { label: 'C2', eventoKey: 'evT', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' }; for (let i = 0; i < 40; i++) E.base.pessoas['z' + i] = { email: 'z' + i + '@previ.com.br', diretoria: 'D3', gerencia: 'G9' }; };
  r = calc(cenario(janela));
  ok('H5 terceira turma de técnicos no mesmo horário é recusada', r.cap.tecnicos.cabem === 0, r.cap.tecnicos);
  r = calc(cenario((E) => { janela(E); E.programa.formatos = { tecnicos: { encontros: 2, horarioInicio: '13:00', horarioFim: '17:00', vagas: 10 } }; }));
  ok('H6 um período de oficina por dia: turma à tarde no mesmo dia de duas de manhã também é simultânea (nenhuma cabe)', r.cap.tecnicos.cabem === 0, r.cap.tecnicos);
  r = calc(cenario((E) => { E.turmas.g1 = { label: 'G1', eventoKey: 'evG', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' }; E.gerentes[k(P1)] = {}; E.gerentes[k(Q)] = {}; for (let i = 0; i < 12; i++) { E.base.pessoas['g' + i] = { email: 'g' + i + '@previ.com.br', diretoria: 'D3', gerencia: 'G9' }; E.gerentes['g' + i] = {}; } }));
  ok('H7 segunda turma de gestores sobreposta é recusada', !r.cap.gestores.turmasAbrir.some((t) => t.indexOf('2026-11-24') !== -1 || t.indexOf('2026-11-25') !== -1) && r.cap.gestores.abrir > 0);
  /* FACILITAÇÃO COMPARTILHADA: 2 facilitadores; técnicos usa 1, gestores 2, sem público de cargo 2 */
  const FAC = { disponiveis: 2, tecnicos: 1, gestores: 2, aberta: 2 };
  const FMT = { tecnicos: { encontros: 2, horarioInicio: '09:00', horarioFim: '12:00', vagas: 10 }, gestores: { encontros: 2, horarioInicio: '09:00', horarioFim: '12:00', vagas: 5 } };
  const jan2 = (E) => { E.hoje = '2026-11-23'; E.programa.prazo = '2026-11-25'; E.programa.formatos = FMT; E.gerentes[k(P1)] = {}; E.gerentes[k(Q)] = {}; };
  r = calc(cenario((E) => { jan2(E); }));
  ok('H13 sem facilitação = regra padrão: turma C de técnicos usa 1 das 2 vagas do dia → 1 de técnicos cabe; gestores (dia inteiro) não cabem', r.cap.tecnicos.cabem === 1 && r.cap.gestores.cabem === 0 && r.facilitacao.padrao === true && r.facilitacao.disponiveis === 2, [r.cap.tecnicos.cabem, r.cap.gestores.cabem, r.facilitacao]);
  r = calc(cenario((E) => { jan2(E); E.programa.facilitacao = FAC; }));
  ok('H14 com facilitação: turma C de técnicos usa 1 dos 2 → turma de gestores (2) não cabe; 1 de técnicos cabe', r.cap.gestores.cabem === 0 && r.cap.tecnicos.cabem === 1 && r.facilitacao.disponiveis === 2, [r.cap.tecnicos.cabem, r.cap.gestores.cabem]);
  r = calc(cenario((E) => { jan2(E); delete E.turmas.c; E.programa.facilitacao = FAC; }));
  ok('H15 a turma extra NECESSÁRIA de gestores é encaixada primeiro e ocupa os 2 facilitadores: não sobra lugar para técnicos', r.cap.gestores.abrir === 1 && r.cap.tecnicos.cabem === 0, [r.cap.gestores.abrir, r.cap.tecnicos.cabem]);
  r = calc(cenario((E) => { jan2(E); delete E.turmas.c; E.eventos.evE = { nome: 'Empregados', publicoDesc: 'Empregados', vagasPorTurma: 20 }; E.programa.eventos.evE = true; E.turmas.e1 = { label: 'E1', eventoKey: 'evE', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' }; E.programa.facilitacao = FAC; }));
  ok('H16 turma sem público de cargo (usa os 2) bloqueia os dias: nada de técnicos nem de gestores', r.cap.tecnicos.cabem === 0 && r.cap.gestores.cabem === 0, [r.cap.tecnicos.cabem, r.cap.gestores.cabem]);
  r = calc(cenario((E) => { jan2(E); E.turmas.g1 = { label: 'G1', eventoKey: 'evG', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' }; E.programa.facilitacao = FAC; }));
  ok('H17 já planejado acima dos facilitadores (C de técnicos + G1 de gestores = 3 de 2): alerta', r.alertas.some((a) => a.tipo === 'facilitacao-excedida' && a.dia === '2026-11-24' && a.usados === 3 && a.disponiveis === 2), r.alertas.filter((a) => /facilit|paralel/.test(a.tipo)));
r = calc(cenario((E) => { jan2(E); delete E.turmas.c; E.turmas.g1 = { label: 'G1', eventoKey: 'evG', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '12:00' }; E.programa.formatos = { tecnicos: { encontros: 1, horarioInicio: '14:00', horarioFim: '16:30', vagas: 10 }, gestores: FMT.gestores }; E.programa.facilitacao = FAC; }));  ok('H18 um período por dia: turma de gestores de manhã (2 facilitadores) bloqueia técnicos à tarde no mesmo dia', r.cap.tecnicos.cabem === 0 && !r.cap.tecnicos.turmasAbrir.length, r.cap.tecnicos);
  r = calc(cenario((E) => { delete E.turmas.c.horarioInicio; delete E.turmas.c.horarioFim; }));
  ok('H8 turma sem horário ocupa o dia todo e gera aviso', r.alertas.some((a) => a.tipo === 'turma-sem-horario'));
  r = calc(cenario((E) => { E.turmas.c3 = { label: 'C3', eventoKey: 'evT', dias: ['2026-11-24'], horarioInicio: '09:00', horarioFim: '13:00' }; E.turmas.c4 = { label: 'C4', eventoKey: 'evT', dias: ['2026-11-24'], horarioInicio: '10:00', horarioFim: '12:00' }; }));
  ok('H9 turmas já planejadas acima do limite: alerta, sem descartar', r.alertas.some((a) => a.tipo === 'facilitacao-excedida' && a.padrao && a.dia === '2026-11-24') && r.turmas.some((t) => t.key === 'c4' && t.valida));
r = calc(cenario((E) => { E.hoje = '2026-11-23'; E.programa.prazo = '2026-11-25'; E.programa.formatos = { tecnicos: { encontros: 1, horarioInicio: '14:00', horarioFim: '16:30', vagas: 10 } }; delete E.turmas.c; E.eventos.evD = { nome: 'Despertar', vagasPorTurma: 20 }; E.programa.eventos.evD = true; E.turmas.d1 = { label: 'D1', eventoKey: 'evD', dias: ['2026-11-24', '2026-11-25'], horarioInicio: '09:00', horarioFim: '13:00' }; }));  ok('H19 regra padrão: dia de turma sem público de cargo (Despertar) não recebe turma de técnicos, nem à tarde', r.uteis.length === 2 && r.cap.tecnicos.cabem === 0 && r.facilitacao.padrao, [r.cap.tecnicos, r.uteis]);
  r = calc(cenario((E) => { E.turmas = {}; E.config = {}; }));
  ok('H10 sem turma-modelo nem formato: turmas necessárias = indeterminado, não zero', r.cap.tecnicos.necessarias === null && r.indeterminado === true);
  /* programação dinâmica exata = força bruta, e nunca abaixo do guloso */
  const bruta = (cap, n, lim) => {
    const S = cap.length - n + 1; if (S < 1) return 0; let best = 0; const x = new Array(S).fill(0);
    (function rec(i) {
      if (i === S) { for (let d = 0; d < cap.length; d++) { let s = 0; for (let st = Math.max(0, d - n + 1); st <= Math.min(d, S - 1); st++) s += x[st]; if (s > cap[d]) return; } best = Math.max(best, x.reduce((a, b) => a + b, 0)); return; }
      for (let v = 0; v <= lim; v++) { x[i] = v; rec(i + 1); } x[i] = 0;
    })(0);
    return best;
  };
  let semente = 7, iguais = 0, total = 0, nuncaAbaixo = true;
  const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  for (let c = 0; c < 300; c++) {
    const L = 3 + Math.floor(rnd() * 7), n = 1 + Math.floor(rnd() * 3), lim = 1 + Math.floor(rnd() * 2);
    const cap = Array.from({ length: L }, () => Math.floor(rnd() * (lim + 1)));
    const dp = N.maximoDeJanelas(cap, n, lim), bf = bruta(cap, n, lim), gu = N.gulosoJanelas(cap, n, lim);
    total++; if (dp.total === bf) iguais++; if (dp.total < gu.total) nuncaAbaixo = false;
    /* o plano devolvido respeita a capacidade de cada dia */
    const uso = cap.map(() => 0); dp.inicios.forEach((s) => { for (let d = s; d < s + n; d++) uso[d]++; });
    if (uso.some((u, d) => u > cap[d]) || dp.inicios.length !== dp.total) { iguais = -9999; }
  }
  ok('H11 encaixe exato = força bruta em 300 calendários sorteados, com plano válido', iguais === total, iguais + '/' + total);
  ok('H12 encaixe exato nunca abaixo do guloso', nuncaAbaixo);
}

console.log('\n== I. diagnóstico, expansão, conferências e decisões ==');
{
  const grande = (E) => { for (let i = 0; i < 120; i++) E.base.pessoas['z' + i] = { email: 'z' + i + '@previ.com.br', diretoria: i < 60 ? 'D3' : 'D4', gerencia: 'G' + (i % 3) }; };
  let r = calc(cenario(grande));
  ok('I1 projeções em ordem e nunca acima do público', r.realizou + r.potencial <= r.realizou + r.maxPlanejado && r.maxPlanejado <= r.maxExpansao && r.realizou + r.maxExpansao <= r.N);
  ok('I2 capacidade insuficiente detectada', r.fatores.capacidade === true);
  ok('I3 déficit de calendário = necessárias − a abrir, nunca negativo', ['tecnicos', 'gestores'].every((g) => r.cap[g].deficitCalendario === null || (r.cap[g].deficitCalendario >= 0 && r.cap[g].deficitCalendario === r.cap[g].necessarias - r.cap[g].abrir)));
  r = calc(cenario((E) => { grande(E); E.programa.prazo = '2026-11-13'; }));
  ok('I4 prazo curto: calendário insuficiente vira o impedimento principal', r.fatores.calendario && r.principal === 'calendario' && r.combinado);
  const dm = r.decisoes.find((d) => d.tipo === 'prazo');
  ok('I5 o texto da decisão usa os mesmos números do resultado', dm && dm.texto.indexOf(String(r.N - r.realizou - r.maxExpansao)) !== -1);
  ok('I6 no máximo três decisões', r.decisoes.length <= 3);
  r = calc(cenario((E) => { Object.keys(E.base.pessoas).forEach((x) => { E.base.pessoas[x].diretoria = 'UNICA'; }); delete E.users[k(P1)]; }));
  ok('I7 uma diretoria só não quebra (decisão de mobilização)', r.decisoes.some((d) => d.tipo === 'mobilizar'));
  r = calc(cenario((E) => { delete E.users[k(P1)]; delete E.users[k(Q)]; }));
  const mob = r.decisoes.find((d) => d.tipo === 'mobilizar');
  const top2 = r.diretorias.slice().sort((a, b) => b.semMobilizacao - a.semMobilizacao).slice(0, 2), soma2 = top2[0].semMobilizacao + top2[1].semMobilizacao, total = r.porSit['sem-cadastro'] + r.porSit['sem-engajamento'];
  const esperado = soma2 + ' delas (' + (Math.round(soma2 / total * 1000) / 10).toFixed(1).replace('.', ',') + '%)';
  ok('I8 o número e o percentual de diretorias na decisão de mobilização saem da mesma tabela', mob && mob.texto.indexOf(esperado) !== -1, mob && mob.texto + ' × ' + esperado);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01', '2026-09-02'], P1); reg(E, 'c', Q, INS); reg(E, 'd', R2, INT); reg(E, 'c', S, INS); E.turmas.c.dias = ['2026-12-14', '2026-12-15']; }));
  const somaProj = r.diretorias.reduce((a, d) => a + d.projetados, 0), somaGap = r.diretorias.reduce((a, d) => a + d.gap, 0);
  ok('I13 projeção por diretoria: realizados + inscritos e interessados com vaga até o prazo; somas batem com o programa', somaProj === r.realizou + r.comVaga && somaGap === r.gapProjetado && r.gapProjetado === r.N - r.realizou - r.comVaga, { somaProj, somaGap, real: r.realizou, comVaga: r.comVaga });
  const somaD = (c) => r.diretorias.reduce((a, d) => a + d[c], 0);
  ok('I14 inscrição em turma depois do prazo não entra; interesse com vaga até o prazo entra (também precisa comparecer)', r.potencial === 0 && r.comVaga === 1 && somaD('inscritosValidos') === 0 && somaD('interessadosValidos') === 1, { pot: r.potencial, comVaga: r.comVaga });
  const cols = ['total', 'realizou', 'inscrita', 'interessada', 'sem-engajamento', 'sem-cadastro', 'projetados', 'gap'];
  ok('I15 gerências (inclusive a agrupada) somam a diretoria em todas as colunas', r.diretorias.every((d) => cols.every((c) => d.gerencias.reduce((a, g) => a + g[c], 0) === d[c])), r.diretorias.map((d) => [d.nome, d.gerencias.length]));
  const sits = ['realizou', 'inscrita', 'interessada', 'sem-engajamento', 'sem-cadastro'];
  ok('I16 lista por pessoa: uma linha por pessoa do público, com nome da base, e as situações batem com os números do painel', r.lista.length === r.N && sits.every((x) => r.lista.filter((p) => p.situacao === x).length === r.porSit[x]) && r.lista.every((p) => typeof p.nome === 'string' && p.nome && p.email && p.diretoria) && r.lista.filter((p) => p.faltouPendente).length === r.ausencias.pendentes, r.lista.map((p) => [p.nome, p.situacao]));
  ok('I17 lista em ordem de nome; vaga até o prazo diz se é inscrição ou interesse', r.lista.every((p, i, a) => !i || a[i - 1].nome.localeCompare(p.nome, 'pt-BR') <= 0) && r.lista.filter((p) => p.vagaAtePrazo).length === r.comVaga && r.lista.filter((p) => / \((inscrição|interesse)\)$/.test(p.vagaAtePrazo)).length === r.comVaga);
  ok('I9 gerência com menos de 5 pessoas fica agrupada', r.diretorias.every((d) => d.gerencias.every((g) => g.total >= 5 || g.agrupada)));
  {
    const PUB = ['tecnicos', 'gestores', 'diretores', 'assessores'], pp = r.porPublico, nomesD = r.diretorias.map((d) => d.nome).sort();
    ok('I18 recorte por público: "todos" é a mesma tabela do painel; cada público tem todas as diretorias; os públicos somam o programa em todas as colunas',
      pp.todos.diretorias === r.diretorias && pp.todos.total.gap === r.gapProjetado && pp.todos.total.realizou === r.realizou && pp.todos.total.total === r.N &&
      PUB.every((g) => JSON.stringify(pp[g].diretorias.map((d) => d.nome).sort()) === JSON.stringify(nomesD) && pp[g].total.total === r.porGrupo[g].total && pp[g].total.realizou === r.porGrupo[g].realizou) &&
      cols.every((c) => PUB.reduce((a, g) => a + pp[g].total[c], 0) === pp.todos.total[c]), PUB.map((g) => [g, pp[g].total.total, pp[g].total.gap]));
    ok('I19 gerenciasTodas: cada gerência sem agrupar, somando a diretoria em todas as colunas, em qualquer recorte; diretoria sem ninguém do recorte fica com 0 e por último',
      ['todos'].concat(PUB).every((g) => pp[g].diretorias.every((d, i, a) => !d.gerenciasTodas.some((x) => x.agrupada) && cols.every((c) => d.gerenciasTodas.reduce((s, x) => s + x[c], 0) === d[c]) && (d.total || a.slice(i).every((y) => !y.total)))));
  }
  r = calc(cenario((E) => { delete E.programa.prazo; }));
  ok('I10 sem prazo: pendência de configuração, sem número inventado', r.pendencias.indexOf('prazo') !== -1 && r.uteis.length === 0);
  r = calc(cenario((E) => { E.base.pessoas = {}; }));
  ok('I11 base vazia: pendência, não zero válido', r.pendencias.indexOf('base') !== -1 && r.N === 0);
  r = calc(cenario((E) => { reg(E, 'a', P1, INS); reg(E, 'a', Q, INS); reg(E, 'a', R2, INS); }));
  ok('I12 não verificáveis ≥ 1 p.p. disparam o alerta executivo', r.qualidade.alertaExecutivo === true);
}

console.log('\n== K. margem e composição do público ==');
{
  const grande = (E) => { for (let i = 0; i < 40; i++) E.base.pessoas['z' + i] = { email: 'z' + i + '@previ.com.br', diretoria: 'D3', gerencia: 'G1' }; };
  const r0 = calc(cenario(grande));
  let r = calc(cenario((E) => { grande(E); E.programa.margem = 6; }));
  ok('K1 meta = público − margem; faltam = meta − realizados', r.meta === r.N - 6 && r.margem === 6 && r.faltamParaMeta === r.meta - r.realizou);
  ok('K2 a margem reduz o déficit que as turmas extras cobrem', r.cap.tecnicos.deficitMeta === r0.cap.tecnicos.deficitVagas - 6 && r.cap.tecnicos.margemUsada === 6, [r.cap.tecnicos.deficitMeta, r0.cap.tecnicos.deficitVagas]);
  ok('K3 o déficit para 100% continua o mesmo (só a meta muda)', r.deficitVagas === r0.deficitVagas);
  r = calc(cenario((E) => { E.programa.margem = 999; }));
  ok('K4 margem maior que o público fica limitada ao público', r.margem === r.N && r.meta === 0);
  r = calc(cenario((E) => { E.turmas.c.vagas = 1; E.turmas.d.vagas = 1; E.programa.margem = 2; }));
  ok('K5 com a margem cobrindo o déficit, capacidade deixa de ser impedimento e nenhuma turma extra é pedida', r.deficitVagas === 2 && r.fatores.capacidade === false && r.cap.tecnicos.necessarias === 0);
  r = calc(cenario((E) => { E.programa.composicao = { total: 82, situacaoInativa: 6, cargoIncompativel: 72 }; }));
  ok('K6 composição que fecha (6 + 72 + 4 = 82)', r.composicao && r.composicao.fecha === true && !r.alertas.some((a) => a.tipo === 'composicao-nao-fecha'));
  r = calc(cenario((E) => { E.programa.composicao = { total: 81, situacaoInativa: 6, cargoIncompativel: 72 }; }));
  ok('K7 composição que não fecha: alerta com a diferença', r.composicao.fecha === false && r.composicao.diferenca === -1 && r.alertas.some((a) => a.tipo === 'composicao-nao-fecha'));
  r = calc(cenario((E) => { E.programa.facilitadores = { [k(S)]: S }; E.programa.composicao = { total: 82, situacaoInativa: 6, cargoIncompativel: 72 }; }));
  ok('K7b facilitador da base tirado do público continua na conta da composição (6 + 72 + 3 do público + 1 facilitador = 82)', r.N === 3 && r.composicao.fecha === true && r.composicao.facilitadores === 1 && r.composicao.base === 4 && !r.alertas.some((a) => a.tipo === 'composicao-nao-fecha'), r.composicao);
  r = calc(cenario());
  ok('K8 sem total configurado, nenhuma conferência; sem margem, meta = público', r.composicao === null && r.margem === 0 && r.meta === r.N);
  ok('K12 sem ocupação esperada configurada, nenhum cenário realista', r.realista === null);
  r = calc(cenario((E) => { E.programa.ocupacaoEsperada = 50; }));
  const rt = r.realista && r.realista.porGrupo.tecnicos, ct = r.cap.tecnicos;
  ok('K13 cenário realista (50%): realizam = metade de quem cabe; faltariam = pendentes − isso; turma extra rende metade das vagas do formato', !!rt && rt.esperado === Math.round(ct.maximo * 0.5) && rt.falta === Math.max(0, ct.pendentes - (ct.margemUsada || 0) - rt.esperado) && (rt.falta === 0 ? rt.turmasExtras === 0 : rt.turmasExtras === Math.ceil(rt.falta / rt.porTurmaNova)) && r.realista.pctEsperado === Math.round((r.realizou + r.realista.esperado) / r.N * 1000) / 10, { rt, max: ct.maximo, pend: ct.pendentes });
  ok('K14 o cenário realista não muda nenhum outro número (máximo, turmas extras, meta)', r.maxPlanejado === calc(cenario(() => {})).maxPlanejado && r.cap.tecnicos.necessarias === calc(cenario(() => {})).cap.tecnicos.necessarias);
  r = calc(cenario((E) => { E.base.pessoas[k(P1)].nivel = 'diretor'; E.base.pessoas[k(Q)].nivel = 'assessor'; E.base.pessoas[k(R2)].nivel = 'gestor'; }));
  ok('K9 o nível da base define o público (diretor, assessor, gestor), sem depender da lista de Gerentes', r.porGrupo.diretores.total === 1 && r.porGrupo.assessores.total === 1 && r.porGrupo.gestores.total === 1 && r.porGrupo.tecnicos.total === 1 && !r.inconsistencias.length, r.porGrupo);
  ok('K10 diretor e assessor sem turma aberta ao público deles: "sem turma prevista", não viram turma de técnicos', r.cap.diretores.semTurmaPrevista === 1 && r.cap.assessores.semTurmaPrevista === 1 && r.cap.tecnicos.necessarias === 0 && r.decisoes.some((d) => d.tipo === 'turma-outros-publicos'), r.cap.tecnicos);
  r = calc(cenario((E) => { E.base.pessoas[k(P1)].nivel = 'diretor'; E.turmas.td = { label: 'Diretores', eventoKey: 'evX', dias: ['2026-11-30'], horarioInicio: '14:00', horarioFim: '18:00', vagas: 10 }; E.programa.eventos.evX = true; }));
  ok('K11 diretor cabe em turma sem público de cargo', r.cap.diretores.maximo === 1 && !r.cap.diretores.semTurmaPrevista);

}

console.log('\n== J. prévia da importação da base ==');
{
  const linhas = [
    { nome: 'Ana', email: 'ana@previ.com.br', gerencia: 'gecon', diretoria: 'dirad' },
    { nome: 'Bia', email: 'BIA@previ.com.br', gerencia: 'GERAT', diretoria: 'DISEG' },
    { nome: 'Ana', email: 'ana2@previ.com.br', gerencia: 'GEPRO', diretoria: 'DIPLA' },
    { nome: 'Caio', email: 'ana@previ.com.br', gerencia: 'X', diretoria: 'Y' },
    { nome: 'Dani', email: 'dani@adcmflex.com.br', gerencia: 'INFOR', diretoria: 'DISEG' },
    { nome: 'Eva', email: 'sem-arroba', gerencia: 'X', diretoria: 'Y' },
    { nome: 'Fabi', email: '', gerencia: 'X', diretoria: 'Y' }
  ];
  const pr = N.previaBase(linhas, { users: { [k('ana@previ.com.br')]: {} }, gerentes: { [k('bia@previ.com.br')]: {} }, outrosPublicos: { [k('ana2@previ.com.br')]: {} }, facilitadores: { [k('dani@adcmflex.com.br')]: 'dani@adcmflex.com.br' }, vigente: { pessoas: { [k('ana@previ.com.br')]: { email: 'ana@previ.com.br', nome: 'Ana', gerencia: 'GECON', diretoria: 'DIRAD' }, [k('zz@previ.com.br')]: { email: 'zz@previ.com.br' } } } });
  ok('J1 e-mail repetido, inválido e vazio apontados, sem excluir os válidos', pr.validas === 4 && pr.problemas.emailRepetido.length === 1 && pr.problemas.emailInvalido.length === 1 && pr.problemas.semEmail.length === 1);
  ok('J2 e-mail fora de @previ sinalizado (não corrigido)', pr.problemas.foraDoDominio.length === 1 && pr.pessoas[k('dani@adcmflex.com.br')]);
  ok('J3 nome repetido com e-mails diferentes sinalizado', pr.problemas.nomeRepetido.length === 1);
  ok('J4 gestores pela lista de Gerentes; técnicos o resto', pr.gestores === 1 && pr.tecnicos === 3);
  ok('J5 quem está em Outros públicos aparece para conferência', pr.outrosPublicos.length === 1);
  ok('J6 facilitadores na base saem do público efetivo', pr.facilitadoresNaBase.length === 1 && pr.publicoEfetivo === 3);
  ok('J7 diferença para a versão vigente (entram, saem, mudam)', pr.diferenca.entram.length === 3 && pr.diferenca.saem.length === 1 && pr.diferenca.mudam.length === 0);
  const pn = N.previaBase([{ nome: 'A', email: 'a@previ.com.br', gerencia: 'G', diretoria: 'D', nivel: 'tecnico' }, { nome: 'B', email: 'b@previ.com.br', gerencia: 'G', diretoria: 'D', nivel: 'Gerente' }, { nome: 'C', email: 'c@previ.com.br', gerencia: 'G', diretoria: 'D', nivel: 'diretor' }, { nome: 'D', email: 'd@previ.com.br', gerencia: 'G', diretoria: 'D', nivel: 'assessor' }, { nome: 'E', email: 'e@previ.com.br', gerencia: 'G', diretoria: 'D', nivel: 'estagiario' }], { gerentes: { [k('c@previ.com.br')]: {} } });
  ok('J9 nível da planilha: conta os quatro públicos e guarda o nível', pn.porPublico.tecnicos === 2 && pn.porPublico.gestores === 1 && pn.porPublico.diretores === 1 && pn.porPublico.assessores === 1 && pn.pessoas[k('c@previ.com.br')].nivel === 'diretor', pn.porPublico);
  ok('J10 aponta gerente da planilha fora da lista do site, quem está na lista com outro nível e nível desconhecido', pn.gerenteForaDaLista.length === 1 && pn.naListaNaoGerente.length === 1 && (pn.problemas.nivelDesconhecido || []).length === 1);
  ok('J8 sigla em maiúsculas, e-mail em minúsculas', pr.pessoas[k('ana@previ.com.br')].diretoria === 'DIRAD' && pr.pessoas[k('bia@previ.com.br')].email === 'bia@previ.com.br');
}

console.log('\n== NV. não vão fazer ==');
{
  const faz = (E) => { reg(E, 'a', P1, INS); pres(E, 'a', ['2026-09-01', '2026-09-02'], P1); };
  const a = calc(cenario(faz)), b = calc(cenario((E) => { faz(E); E.naoParticipa = { [k(P1)]: true, [k(Q)]: true, [k('fora@previ.com.br')]: true }; }));
  const t = b.porPublico.todos.total, d1 = b.diretorias.find((d) => d.nome === 'D1');
  ok('NV1 quem não vai sai do denominador; quem já realizou e quem não está na base não descontam', t.total === 4 && t.naoVao === 1 && t.publicoPossivel === 3 && t.realizou === 1 && t.coberturaPossivel === 33.3 && t.faltaPossivel === 2, t);
  ok('NV2 por diretoria e gerência', d1.naoVao === 1 && d1.coberturaPossivel === 100 && d1.faltaPossivel === 0 && d1.gerenciasTodas.reduce((s, g) => s + g.naoVao, 0) === 1, d1);
  ok('NV3 público, meta, cobertura, gaps e capacidade não mudam', a.N === b.N && a.meta === b.meta && JSON.stringify(a.pct) === JSON.stringify(b.pct) && JSON.stringify(a.porSit) === JSON.stringify(b.porSit) && JSON.stringify(a.cap) === JSON.stringify(b.cap) && a.porPublico.todos.total.gap === t.gap && !b.inconsistencias.length);
  ok('NV6 gap possível desconta só quem está no gap, no total e na soma das diretorias', t.gapPossivel === t.gap - b.lista.filter((p) => p.naoVaiFazer && !p.vagaAtePrazo).length && b.diretorias.reduce((s, d) => s + d.gapPossivel, 0) === t.gapPossivel && t.gapPossivel <= t.faltaPossivel && a.porPublico.todos.total.gapPossivel === a.porPublico.todos.total.gap, t);
  ok('NV4 sem indicação, as duas contas são iguais', a.porPublico.todos.total.coberturaPossivel === a.porPublico.todos.total.cobertura && a.porPublico.todos.total.naoVao === 0);
  ok('NV5 a lista marca a pessoa', b.lista.filter((p) => p.naoVaiFazer).map((p) => p.email).join() === Q);
  /* divisão da base (decisão da dona, 02/12/2026): Facilitador > Fez (aprovado) > Não vai fazer > Não fez; soma = planilha.
     P1 fez e está na lista de "não vai" → Fez; Q só "não vai" → Não vai fazer; S facilitador e também na lista de "não vai" → Facilitador; R2 → Não fez */
  const c = calc(cenario((E) => { faz(E); E.naoParticipa = { [k(P1)]: true, [k(Q)]: true, [k(S)]: true }; E.programa.facilitadores = { [k(S)]: S }; reg(E, 'a', R2, INS); })), dv = c.divisaoBase;
  ok('NV7 cada pessoa da planilha em uma categoria só, e a soma = total da planilha', dv.total === 4 && dv.fez === 1 && dv.naoVai === 1 && dv.facilitadores === 1 && dv.naoFez === 1 && dv.fez + dv.naoFez + dv.naoVai + dv.facilitadores === dv.total, dv);
  ok('NV7b "ainda não fez" aberto por situação soma o próprio "ainda não fez"', Object.values(dv.naoFezPorSit).reduce((a, b) => a + b, 0) === dv.naoFez, dv.naoFezPorSit);
  ok('NV8 fez = aprovado: inscrito em turma encerrada sem a frequência mínima não conta como fez (vira ausência, fica em não fez)', c.lista.find((p) => p.email === R2).situacao !== 'realizou' && !!c.lista.find((p) => p.email === R2).ausencias && dv.fez === 1, c.lista.map((p) => p.email + ':' + p.situacao));
}

console.log('\n== CF. conflitos (decisão da dona, 02/12/2026) ==');
{
  const c = calc(cenario((E) => {
    E.programa.facilitadores = { [k(S)]: S };
    reg(E, 'c', S, INS);                                                        /* facilitador inscrito */
    reg(E, 'c', 'fora@previ.com.br', Object.assign({ name: 'FORA DA BASE', email: 'fora@previ.com.br' }, INT));   /* fora da base */
    reg(E, 'a', P1, Object.assign({}, INS, { removed: true, removedDate: '2026-09-05T10:00:00.000Z' })); outro(E, 'a', ['2026-09-01', '2026-09-02']); reg(E, 'c', P1, INS);   /* faltou e saiu, hoje inscrita na C */
    reg(E, 'b', Q, INS); pres(E, 'b', ['2026-10-06', '2026-10-07'], Q);         /* Q realizou … */
    reg(E, 'd', R2, INS);                                                       /* R2 inscrita na D … */
    E.naoParticipa = { [k(Q)]: true, [k(R2)]: true };                           /* … e as duas indicadas como "não vai fazer" */
  }));
  const por = (t) => c.conflitos.filter((x) => x.tipo === t);
  ok('CF1 inscrita fora da base: um conflito, com o nome do registro e a turma', por('fora-da-base').length === 1 && por('fora-da-base')[0].nome === 'FORA DA BASE' && por('fora-da-base')[0].turma === 'C', por('fora-da-base'));
  ok('CF2 facilitador inscrito: um conflito (e não aparece como fora da base)', por('facilitador-inscrito').length === 1 && por('facilitador-inscrito')[0].pessoa === k(S), por('facilitador-inscrito'));
  ok('CF3 faltou e saiu da turma depois: não é conflito (decisão da dona, 09/12/2026)', por('faltou-e-saiu').length === 0, por('faltou-e-saiu'));
  ok('CF4 "não vai fazer" e realizou / e inscrita: um de cada', por('nao-vai-fez').length === 1 && por('nao-vai-fez')[0].pessoa === k(Q) && por('nao-vai-inscrita').length === 1 && por('nao-vai-inscrita')[0].pessoa === k(R2), [por('nao-vai-fez'), por('nao-vai-inscrita')]);
  ok('CF5 ids fixos e únicos (a marcação continua valendo entre leituras)', new Set(c.conflitos.map((x) => x.id)).size === c.conflitos.length && JSON.stringify(calc(cenario()).conflitos) === '[]' && c.conflitos.every((x) => /^[a-z-]+[|]/.test(x.id)), c.conflitos.map((x) => x.id));
  /* CF7 (03/12): quem continua inscrita ou interessada numa turma cancelada vira conflito, dizendo onde está hoje */
  const cc = calc(cenario((E) => { E.config.d = { cancelamento: { motivo: 'outro', em: 'x' } }; reg(E, 'd', R2, INS); reg(E, 'c', R2, INS); reg(E, 'd', Q, INT); }));
  const tc = cc.conflitos.filter((x) => x.tipo === 'turma-cancelada');
  ok('CF7 turma cancelada com gente registrada: um conflito por pessoa, com a situação de hoje, e a inscrição não conta', tc.length === 2 && tc.every((x) => x.turma === 'D' && /turma cancelada/.test(x.detalhe)) && /inscrita na turma cancelada · hoje: inscrita em C$/.test(tc.find((x) => x.pessoa === k(R2)).detalhe) && /interessada na turma cancelada/.test(tc.find((x) => x.pessoa === k(Q)).detalhe), tc);
  ok('CF6 conflitos não mudam as contas (público, realizado)', c.N === 3 && c.realizou === 1, [c.N, c.realizou]);
  { /* QF (10/12/2026): quem ainda não fez, cada pessoa em uma categoria só */
    const base4 = calc(cenario()), soma = (f) => f.inscrita + f.interessada + f.faltou + f['sem-inscricao'] + f['sem-cadastro'] + f['nao-vai'];
    const q = calc(cenario((E) => {
      reg(E, 'a', P1, INS); outro(E, 'a', ['2026-09-01', '2026-09-02']); reg(E, 'c', P1, INS);   /* P faltou na A e se inscreveu de novo */
      reg(E, 'a', Q, INS);                                                                       /* Q faltou e não voltou */
      delete E.users[k(R2)];                                                                     /* R sem cadastro */
      reg(E, 'c', S, INS); E.naoParticipa = { [k(S)]: true };                                    /* S inscrita, mas indicada como não vai */
    }));
    const fal = {}; q.lista.forEach((p) => { fal[p.chave] = p.falta; });
    ok('QF1 quem falta: reinscrita conta só em inscrita (já faltou 1), faltou, sem cadastro e não vai fazer — uma categoria por pessoa', fal[k(P1)] === 'inscrita' && q.faltam.inscritaJaFaltou === 1 && fal[k(Q)] === 'faltou' && fal[k(R2)] === 'sem-cadastro' && fal[k(S)] === 'nao-vai', [fal, q.faltam]);
    ok('QF2 a conta fecha: soma das categorias = público − realizou; a chamar = sem inscritas e sem quem não vai', [q, base4].every((x) => x.faltam.total === x.N - x.realizou && soma(x.faltam) === x.faltam.total && x.faltam.inscrita + x.faltam.chamar + x.faltam['nao-vai'] === x.faltam.total), [q.faltam, base4.faltam]); }
  { /* AA (10/12/2026): público antes e agora */
    const x = N.comparaPublico({ a: { nome: 'ANA', nivel: 'tecnico' }, b_prov: { nome: 'BIA LIMA' }, c: { nome: 'CAIO' } }, { a: { nome: 'ANA MARIA', nivel: 'tecnico' }, b: { nome: 'Bia  Lima', nivel: 'gestor' }, d: { nome: 'DAN', nivel: 'assessor' } });
    ok('AA1 e-mail corrigido (mesmo nome) e nome corrigido (mesmo e-mail) não são entrada nem saída; nível antigo vem da base atual', x.antes === 3 && x.agora === 3 && x.entraram.join() === 'DAN' && x.sairam.join() === 'CAIO' && x.niveisAntes.tecnicos === 1 && x.niveisAntes.gestores === 1 && x.niveisAntes.semNivel === 1 && x.niveisAgora.assessores === 1, x);
    ok('AA2 nomes por nível: quem entrou e quem saiu', x.maisNivel.assessores.join() === 'DAN' && x.menosNivel.semNivel.join() === 'CAIO' && !x.maisNivel.gestores.length, [x.maisNivel, x.menosNivel]);
    const y = N.comparaPublico({ a: { nome: 'ANA', nivel: 'tecnico' } }, { a: { nome: 'ANA', nivel: 'gestor' } });
    ok('AA3 quem muda de nível aparece nos dois níveis e não entra nem sai da base', y.maisNivel.gestores.join() === 'ANA' && y.menosNivel.tecnicos.join() === 'ANA' && !y.entraram.length && !y.sairam.length, y); }
  /* cadastro × planilha (09/12/2026): nome, área e mesma pessoa com outro e-mail */
  const montar = (extra) => cenario((E) => {
    E.base.pessoas[k(P1)] = Object.assign({}, E.base.pessoas[k(P1)], { nome: 'MARIA JOSÉ  DA SILVA', email: P1, gerencia: 'GERX', diretoria: 'DIRX' });
    E.users[k(P1)] = { name: 'Maria Jose da Silva', email: P1, area: 'dirx' };
    if (extra) extra(E);
  });
  const tipos = (E, t) => calc(E).conflitos.filter((x) => x.tipo === t);
  ok('CF7 acento, maiúscula, espaço sobrando e área = diretoria não são conflito', calc(montar()).conflitos.length === 0, calc(montar()).conflitos);
  { const E = montar((E) => { E.users[k(P1)].name = 'MARIA JOZE DA SILVA'; E.users[k(P1)].area = 'OUTRA'; }), nd = tipos(E, 'nome-diferente'), ad = tipos(E, 'area-diferente');
    ok('CF8 nome diferente e área diferente: um de cada, com os dois valores e id fixo', nd.length === 1 && nd[0].id === 'nome-diferente|' + k(P1) && /MARIA JOZE/.test(nd[0].detalhe) && /MARIA JOSÉ/.test(nd[0].detalhe) && ad.length === 1 && ad[0].id === 'area-diferente|' + k(P1) && /OUTRA/.test(ad[0].detalhe) && /GERX/.test(ad[0].detalhe), [nd, ad]); }
  { const e2 = 'mariaj@previ.com.br', E = montar((E) => { E.users[k(e2)] = { name: 'MARIA JOSE DA SILVA', email: e2, area: 'GERX' }; reg(E, 'c', e2, Object.assign({ name: 'MARIA JOSE DA SILVA', email: e2 }, INS)); }), oe = tipos(E, 'outro-email');
    ok('CF9 mesmo nome com outro e-mail: um conflito com o e-mail da planilha, sem repetir em "fora da base"', oe.length === 1 && oe[0].pessoa === k(e2) && oe[0].detalhe.includes(P1) && tipos(E, 'fora-da-base').length === 0, calc(E).conflitos);
    E.users[k(e2)].blocked = true; ok('CF10 conta bloqueada não entra em "outro e-mail"', tipos(E, 'outro-email').length === 0); }
}

console.log('\n' + oks + ' ok, ' + falhas + ' falha(s)');
process.exit(falhas ? 1 : 0);
