/* ═════════════════════════════════════════════════════════════════
   Regras do banco — PAINEL DO PROGRAMA (fa-painel-convidados, programa-config, programa-config-auditoria,
   programa-calendario, programa-publico-alvo). Roda contra o EMULADOR real do Realtime Database (teste-rules.yml) com o
   database.rules.json do repositório (ou RULES_PATH). Dados 100% sintéticos. Prova, pelo BANCO — não pela tela:
   C. convidados: qualquer admin de verdade (fixos + fa-admins) inclui e remove; pessoa comum e o próprio convidado não;
      a lista inteira só admin lê; o convidado lê o PRÓPRIO registro (é assim que o site sabe que ele entra);
   L. leitura dos dados do painel (configuração, calendário, base oficial): admin e convidado sim; pessoa comum, perfil
      de Avaliação e sem login, não;
   E. edição = gravação: admin grava configuração, calendário e base; convidado e pessoa comum não gravam nada;
   V. validação: data, eventos que existem, limites, horários, campos inventados, autoria com o próprio e-mail;
   H. histórico: auditoria só de acréscimo (não muda nem apaga); versão da base imutável depois de gravada; "vigente" só
      aponta para versão que existe;
   P. preservação: gravar aqui não mexe em turmas, inscrições, presença nem cadastros.
   ═════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const RAIZ = path.join(__dirname, '..', '..');

let total = 0, falhas = 0;
function anota(rotulo, ok, det) { total++; if (ok) console.log('  ok    ' + rotulo); else { falhas++; console.error('  FALHA ' + rotulo + (det ? ' → ' + det : '')); } }
const emailKey = (e) => String(e).toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);

const SUPER = 'tatianefdirene@previ.com.br', ADMIN = 'admin.painel@previ.com.br', CONV = 'convidado@previ.com.br', COMUM = 'pessoa@previ.com.br', AVAL = 'avaliadora@previ.com.br';
const SERVER = { '.sv': 'timestamp' };
const conv = (e, por) => ({ email: e, name: 'CONVIDADO', addedAt: '2026-11-10T12:00:00.000Z', addedBy: por });

async function main() {
  const regras = fs.readFileSync(process.env.RULES_PATH || path.join(RAIZ, 'database.rules.json'), 'utf8');
  const env = await initializeTestEnvironment({ projectId: 'demo-kyber-agil-rules-painel', database: { rules: regras } });
  const db = (e) => (e ? env.authenticatedContext('u' + emailKey(e), { email: e, email_verified: true }) : env.unauthenticatedContext()).database();
  const semear = (fn) => env.withSecurityRulesDisabled((c) => fn(c.database()));
  const ler = async (p) => { let v; await semear(async (a) => { v = (await a.ref(p).once('value')).val(); }); return v; };
  async function pode(rotulo, prom) { try { await assertSucceeds(prom); anota(rotulo, true); } catch (x) { anota(rotulo, false, 'NEGADO: ' + String(x.message || x).slice(0, 160)); } }
  async function nega(rotulo, prom) { try { await assertFails(prom); anota(rotulo, true); } catch (x) { anota(rotulo, false, 'foi ACEITO'); } }

  await semear(async (a) => {
    await a.ref('fa-admins/' + emailKey(ADMIN)).set({ email: ADMIN, name: 'ADMIN' });
    await a.ref('fa-avaliacao-autorizados/' + emailKey(AVAL)).set({ email: AVAL, tipo: 'avaliacao' });
    await a.ref('eventos/evT').set({ nome: 'T' });
    await a.ref('turmas/t1').set({ label: 'T1', eventoKey: 'evT', dias: ['2026-12-01'] });
    await a.ref('turmas-interesse/t1/' + emailKey(COMUM)).set({ email: COMUM, status: 'interessado' });
    await a.ref('turmas-checkin/t1/2026-12-01/' + emailKey(COMUM)).set(true);
    await a.ref('fa-users/' + emailKey(COMUM)).set({ email: COMUM, name: 'P' });
  });
  const antes = {}; for (const n of ['turmas', 'turmas-interesse', 'turmas-checkin', 'fa-users', 'eventos']) antes[n] = JSON.stringify(await ler(n));

  console.log('\n== C. convidados ==');
  await pode('C1 super-admin inclui convidado', db(SUPER).ref('fa-painel-convidados/' + emailKey(CONV)).set(conv(CONV, SUPER)));
  await pode('C2 admin de fa-admins inclui convidado', db(ADMIN).ref('fa-painel-convidados/' + emailKey('outro@previ.com.br')).set(conv('outro@previ.com.br', ADMIN)));
  await nega('C3 pessoa comum não se inclui', db(COMUM).ref('fa-painel-convidados/' + emailKey(COMUM)).set(conv(COMUM, COMUM)));
  await nega('C4 convidado não inclui outra pessoa', db(CONV).ref('fa-painel-convidados/' + emailKey('x@previ.com.br')).set(conv('x@previ.com.br', CONV)));
  await pode('C5 registro movido pela correção de e-mail mantém quem incluiu (outro admin)', db(ADMIN).ref('fa-painel-convidados/' + emailKey('y@previ.com.br')).set(conv('y@previ.com.br', SUPER)));
  await nega('C5b quem incluiu precisa ser um e-mail @previ.com.br', db(ADMIN).ref('fa-painel-convidados/' + emailKey('y2@previ.com.br')).set(conv('y2@previ.com.br', 'x@gmail.com')));
  await nega('C6 e-mail fora de @previ.com.br recusado', db(ADMIN).ref('fa-painel-convidados/' + emailKey('z@gmail.com')).set(conv('z@gmail.com', ADMIN)));
  await nega('C7 campo inventado recusado', db(ADMIN).ref('fa-painel-convidados/' + emailKey('w@previ.com.br')).set(Object.assign(conv('w@previ.com.br', ADMIN), { admin: true })));
  await pode('C8 admin lê a lista inteira', db(ADMIN).ref('fa-painel-convidados').once('value'));
  await nega('C9 convidado não lê a lista inteira', db(CONV).ref('fa-painel-convidados').once('value'));
  await pode('C10 convidado lê o próprio registro', db(CONV).ref('fa-painel-convidados/' + emailKey(CONV)).once('value'));
  await nega('C11 pessoa comum não lê o registro de um convidado', db(COMUM).ref('fa-painel-convidados/' + emailKey(CONV)).once('value'));
  await pode('C12 pessoa comum lê o próprio (vazio): o site descobre que ela não é convidada', db(COMUM).ref('fa-painel-convidados/' + emailKey(COMUM)).once('value'));
  await nega('C13 convidado não se remove nem remove outros', db(CONV).ref('fa-painel-convidados/' + emailKey('outro@previ.com.br')).remove());
  await pode('C14 admin remove convidado', db(ADMIN).ref('fa-painel-convidados/' + emailKey('outro@previ.com.br')).remove());

  console.log('\n== E/V. configuração ==');
  const cfg = { prazo: '2026-12-11', eventos: { evT: true }, facilitadores: { [emailKey('f@previ.com.br')]: 'f@previ.com.br' }, antecedenciaDiasUteis: 5,
    limiteParalelo: { tecnicos: 2, gestores: 1 }, margem: 6, composicao: { total: 592, situacaoInativa: 6, cargoIncompativel: 72 }, formatos: { tecnicos: { encontros: 4, horarioInicio: '09:00', horarioFim: '13:00', vagas: 25 } }, atualizadoEm: SERVER, atualizadoPor: ADMIN };
  await pode('E1 admin grava a configuração', db(ADMIN).ref('programa-config').set(cfg));
  await nega('E2 convidado não grava a configuração', db(CONV).ref('programa-config/prazo').set('2027-01-01'));
  await nega('E3 pessoa comum não grava a configuração', db(COMUM).ref('programa-config/prazo').set('2027-01-01'));
  await nega('V1 prazo que não é data', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { prazo: '11/12/2026' })));
  await nega('V2 evento que não existe', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { eventos: { evNada: true } })));
  await nega('V3 limite zero', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { limiteParalelo: { tecnicos: 0, gestores: 1 } })));
  await nega('V4 antecedência negativa', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { antecedenciaDiasUteis: -1 })));
  await nega('V5 formato com término antes do início', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { formatos: { tecnicos: { encontros: 4, horarioInicio: '13:00', horarioFim: '09:00', vagas: 25 } } })));
  await nega('V6 formato de público inventado', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { formatos: { diretores: { encontros: 1, horarioInicio: '09:00', horarioFim: '10:00', vagas: 5 } } })));
  await nega('V7 campo inventado na configuração', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { publico: 430 })));
  await nega('V9 margem negativa', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { margem: -1 })));
  await nega('V10 composição sem o total', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { composicao: { situacaoInativa: 6 } })));
  await nega('V11 campo inventado na composição', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { composicao: { total: 10, outro: 1 } })));
  await nega('V12 ocupação esperada 0', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { ocupacaoEsperada: 0 })));
  await nega('V13 ocupação esperada acima de 100', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { ocupacaoEsperada: 101 })));
  await pode('E4 ocupação esperada 70 aceita', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { ocupacaoEsperada: 70 })));
  await pode('E5 facilitação compartilhada aceita', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { facilitacao: { disponiveis: 2, tecnicos: 1, gestores: 2, aberta: 2 } })));
  await nega('V14 facilitação sem um dos campos', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { facilitacao: { disponiveis: 2, tecnicos: 1, gestores: 2 } })));
  await nega('V15 facilitação com campo inventado', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { facilitacao: { disponiveis: 2, tecnicos: 1, gestores: 2, aberta: 2, outro: 1 } })));
  await nega('V8 autoria com outro e-mail', db(ADMIN).ref('programa-config').set(Object.assign({}, cfg, { atualizadoPor: SUPER })));

  console.log('\n== H. auditoria ==');
  const aud = { campo: 'prazo', antes: '', depois: '2026-12-11', em: SERVER, por: ADMIN };
  await pode('H1 admin acrescenta um registro de auditoria', db(ADMIN).ref('programa-config-auditoria/a1').set(aud));
  await nega('H2 auditoria não muda depois de gravada', db(ADMIN).ref('programa-config-auditoria/a1/depois').set('2027-01-01'));
  await nega('H3 auditoria não se apaga', db(ADMIN).ref('programa-config-auditoria/a1').remove());
  await nega('H4 convidado não lê a auditoria', db(CONV).ref('programa-config-auditoria').once('value'));

  console.log('\n== calendário ==');
  await pode('K1 admin cadastra dia indisponível', db(ADMIN).ref('programa-calendario/2026-11-20').set({ motivo: 'Consciência Negra', em: SERVER, por: ADMIN }));
  await nega('K2 chave que não é data', db(ADMIN).ref('programa-calendario/vinte').set({ motivo: 'x', em: SERVER, por: ADMIN }));
  await nega('K3 convidado não cadastra', db(CONV).ref('programa-calendario/2026-11-21').set({ motivo: 'x', em: SERVER, por: CONV }));
  await pode('K4 admin retira um dia', db(ADMIN).ref('programa-calendario/2026-11-20').remove());

  console.log('\n== não vão fazer ==');
  const nvK = emailKey('a@previ.com.br'), nv = (por, x) => ({ ['programa-nao-participa/' + nvK]: true, ['programa-nao-participa-detalhe/' + nvK]: Object.assign({ motivo: 'licenca', em: SERVER, por }, x) });
  await pode('N1 admin indica (marca e motivo juntos)', db(ADMIN).ref().update(nv(ADMIN, { volta: '2027-01-05' })));
  await nega('N2 convidado não indica', db(CONV).ref().update(nv(CONV)));
  await nega('N3 motivo inventado recusado', db(ADMIN).ref().update(nv(ADMIN, { motivo: 'doenca' })));
  await pode('N3b motivo "saiu" (Saiu da empresa) aceito', db(ADMIN).ref().update(nv(ADMIN, { motivo: 'saiu' })));
  await nega('N4 autoria de outra pessoa recusada', db(ADMIN).ref().update(nv(SUPER)));
  await nega('N5 marca sem motivo recusada', db(ADMIN).ref('programa-nao-participa/' + emailKey('b@previ.com.br')).set(true));
  await nega('N6 texto livre recusado', db(ADMIN).ref().update(nv(ADMIN, { obs: 'x' })));
  await pode('N7 admin lê o motivo', db(ADMIN).ref('programa-nao-participa-detalhe').once('value'));
  await nega('N8 convidado não lê o motivo', db(CONV).ref('programa-nao-participa-detalhe').once('value'));
  await nega('N9 pessoa comum não lê o motivo', db(COMUM).ref('programa-nao-participa-detalhe').once('value'));
  await nega('N10 convidado não retira', db(CONV).ref('programa-nao-participa/' + nvK).remove());
  await pode('N11 admin retira os dois juntos', db(ADMIN).ref().update({ ['programa-nao-participa/' + nvK]: null, ['programa-nao-participa-detalhe/' + nvK]: null }));

  console.log('\n== base oficial ==');
  const versao = { importadaEm: SERVER, importadaPor: ADMIN, total: 2, origem: 'TOTAL.xlsx', pessoas: { [emailKey('a@previ.com.br')]: { email: 'a@previ.com.br', nome: 'A', gerencia: 'GECON', diretoria: 'DIRAD' }, [emailKey('b@adcmflex.com.br')]: { email: 'b@adcmflex.com.br', nome: 'B', gerencia: 'INFOR', diretoria: 'DISEG' } } };
  await nega('B1 "vigente" não aponta para versão que não existe', db(ADMIN).ref('programa-publico-alvo/vigente').set(1));
  await pode('B2 admin grava a versão 1 e a torna vigente na mesma gravação', db(ADMIN).ref('programa-publico-alvo').update({ 'versoes/1': versao, vigente: 1 }));
  await nega('B3 versão gravada não muda', db(ADMIN).ref('programa-publico-alvo/versoes/1/total').set(3));
  await nega('B4 versão gravada não se apaga', db(ADMIN).ref('programa-publico-alvo/versoes/1').remove());
  await nega('B5 convidado não importa', db(CONV).ref('programa-publico-alvo/versoes/2').set(versao));
  await pode('B7 nível válido da pessoa aceito', db(ADMIN).ref('programa-publico-alvo/versoes/3').set(Object.assign({}, versao, { pessoas: { x: { email: 'x@previ.com.br', nivel: 'diretor' } } })));
  await nega('B8 nível inventado recusado', db(ADMIN).ref('programa-publico-alvo/versoes/4').set(Object.assign({}, versao, { pessoas: { x: { email: 'x@previ.com.br', nivel: 'presidente' } } })));
  await nega('B6 pessoa com campo inventado recusada', db(ADMIN).ref('programa-publico-alvo/versoes/2').set(Object.assign({}, versao, { pessoas: { x: { email: 'x@previ.com.br', cpf: '1' } } })));

  console.log('\n== L. leitura dos dados do painel ==');
  for (const no of ['programa-config', 'programa-calendario', 'programa-publico-alvo', 'programa-nao-participa']) {
    await pode('L ' + no + ': admin lê', db(ADMIN).ref(no).once('value'));
    await pode('L ' + no + ': convidado lê', db(CONV).ref(no).once('value'));
    /* 20/12/2026 (vários programas): o calendário (só datas e feriados, vale para todos os programas) é lido por qualquer
       conta @previ logada — o convidado de outro programa também precisa dele */
    if (no === 'programa-calendario') { await pode('L ' + no + ': pessoa comum lê (só datas)', db(COMUM).ref(no).once('value')); }
    else {
      await nega('L ' + no + ': pessoa comum não lê', db(COMUM).ref(no).once('value'));
      await nega('L ' + no + ': perfil de Avaliação não lê', db(AVAL).ref(no).once('value'));
    }
    await nega('L ' + no + ': sem login não lê', db(null).ref(no).once('value'));
  }
  /* os eventos de cada programa: a página Turmas precisa saber se a turma é de um programa (para "não vai fazer") */
  await pode('L programa-config/eventos: pessoa comum lê só os eventos', db(COMUM).ref('programa-config/eventos/evT').once('value'));
  await nega('L programa-config/eventos: sem login não lê', db(null).ref('programa-config/eventos').once('value'));
  await nega('L programa-config/prazo: pessoa comum continua sem ler o resto', db(COMUM).ref('programa-config/prazo').once('value'));

  console.log('\n== P. preservação ==');
  let iguais = true; for (const n of Object.keys(antes)) if (JSON.stringify(await ler(n)) !== antes[n]) iguais = false;
  anota('P1 turmas, inscrições, presença, cadastros e eventos intocados', iguais);

  /* 02/12/2026 (decisão da dona): inscrever quem está indicado como "não vai fazer" retira a indicação NA MESMA gravação,
     com auditoria — o update único que admin.js manda (retirarNaoVaiFazer) tem de passar inteiro pelas regras */
  console.log('\n== N. não vai fazer ao inscrever ==');
  const ik = emailKey(COMUM);
  await pode('N12 admin indica a pessoa', db(ADMIN).ref().update({ ['programa-nao-participa/' + ik]: true, ['programa-nao-participa-detalhe/' + ik]: { motivo: 'licenca', em: SERVER, por: ADMIN } }));
  await pode('N13 admin inscreve e retira a indicação num update só, com auditoria', db(ADMIN).ref().update({
    ['turmas-interesse/t1/' + ik + '/status']: 'inscrito', ['turmas-interesse/t1/' + ik + '/confirmedByAdmin']: ADMIN, ['turmas-interesse/t1/' + ik + '/confirmedByAdminName']: 'ADMIN',
    ['turmas-interesse/t1/' + ik + '/confirmedDate']: '2026-12-02T12:00:00.000Z',
    ['programa-nao-participa/' + ik]: null, ['programa-nao-participa-detalhe/' + ik]: null,
    ['programa-config-auditoria/aud-n13']: { campo: 'nao-vai-fazer', antes: 'P · Licença', depois: '', motivo: 'Retirada automática: inscrita em "T1"', em: SERVER, por: ADMIN } }));
  anota('N14 depois do update: inscrita, sem indicação, com o registro na auditoria', (await ler('turmas-interesse/t1/' + ik + '/status')) === 'inscrito' && (await ler('programa-nao-participa/' + ik)) === null && (await ler('programa-nao-participa-detalhe/' + ik)) === null && !!(await ler('programa-config-auditoria/aud-n13')));
  /* a própria pessoa lê SÓ a própria marca (a página Turmas bloqueia o interesse e pede para falar com a GETHO); o motivo, não */
  await pode('N15 admin indica de novo', db(ADMIN).ref().update({ ['programa-nao-participa/' + ik]: true, ['programa-nao-participa-detalhe/' + ik]: { motivo: 'ferias', em: SERVER, por: ADMIN } }));
  await pode('N16 a própria pessoa lê a própria marca', db(COMUM).ref('programa-nao-participa/' + ik).once('value'));
  await nega('N17 a pessoa não lê a marca de outra', db(COMUM).ref('programa-nao-participa/' + emailKey('a@previ.com.br')).once('value'));
  await nega('N18 a pessoa não lê o próprio motivo', db(COMUM).ref('programa-nao-participa-detalhe/' + ik).once('value'));
  await nega('N19 a pessoa não retira a própria marca', db(COMUM).ref('programa-nao-participa/' + ik).remove());

  /* conflitos (decisão da dona, 02/12/2026): só o admin geral lê e marca; "vai ficar assim" exige nota; reabrir apaga */
  const cf = 'fora-da-base|t1|x_previ_com_br';
  await pode('CF1 admin marca Tratado', db(ADMIN).ref('programa-conflitos/' + cf).set({ estado: 'tratado', em: SERVER, por: ADMIN, tipo: 'fora-da-base', resumo: 'X' }));
  await nega('CF2 "vai ficar assim" sem nota recusado', db(ADMIN).ref('programa-conflitos/' + cf).set({ estado: 'aceito', em: SERVER, por: ADMIN }));
  await pode('CF3 "vai ficar assim" com nota', db(ADMIN).ref('programa-conflitos/' + cf).set({ estado: 'aceito', nota: 'fica de fora', em: SERVER, por: ADMIN }));
  await nega('CF4 estado inventado recusado', db(ADMIN).ref('programa-conflitos/' + cf).set({ estado: 'ignorado', em: SERVER, por: ADMIN }));
  await nega('CF5 autoria de outra pessoa recusada', db(ADMIN).ref('programa-conflitos/' + cf).set({ estado: 'tratado', em: SERVER, por: SUPER }));
  await nega('CF6 convidado não lê', db(CONV).ref('programa-conflitos').once('value'));
  await nega('CF7 convidado não marca', db(CONV).ref('programa-conflitos/' + cf).set({ estado: 'tratado', em: SERVER, por: CONV }));
  await nega('CF8 pessoa comum não lê', db(COMUM).ref('programa-conflitos').once('value'));
  await pode('CF9 admin lê e reabre (apaga)', db(ADMIN).ref('programa-conflitos/' + cf).remove());

  /* fora do público (10/12/2026): nomes só para o admin geral; ninguém grava pelo site */
  await pode('FP1 admin lê quem está fora do público', db(ADMIN).ref('programa-fora-publico').once('value'));
  await nega('FP2 convidado não lê', db(CONV).ref('programa-fora-publico').once('value'));
  await nega('FP3 pessoa comum não lê', db(COMUM).ref('programa-fora-publico').once('value'));
  await nega('FP4 ninguém grava pelo site, nem o admin', db(ADMIN).ref('programa-fora-publico/x').set({ nome: 'X', cargo: 'Y', grupo: 'cargo' }));

  /* VÁRIOS PROGRAMAS (20/12/2026): cadastro em programas/<id>; dados de cada programa além do principal em
     programas-dados/<id>/<peça>, com as MESMAS regras dos nós do principal (montar-regras-programas.js) — mas o
     convidado é o do próprio programa, e só se grava em programa cadastrado que não seja o principal. */
  console.log('\n== M. vários programas ==');
  const CONV_B = 'conv.b@previ.com.br', kb = emailKey(CONV_B), prog = (nome, por) => ({ nome, ordem: 1, em: SERVER, por });
  await pode('M1 admin cadastra um programa', db(ADMIN).ref('programas/lideranca').set(prog('Liderança', ADMIN)));
  await nega('M2 pessoa comum não cadastra programa', db(COMUM).ref('programas/outro').set(prog('Outro', COMUM)));
  await nega('M3 convidado não cadastra programa', db(CONV).ref('programas/outro').set(prog('Outro', CONV)));
  await nega('M4 id fora do padrão recusado', db(ADMIN).ref('programas/Com Espaço').set(prog('X', ADMIN)));
  await nega('M5 autoria de outra pessoa recusada', db(ADMIN).ref('programas/outro').set(prog('Outro', SUPER)));
  await nega('M6 campo inventado recusado', db(ADMIN).ref('programas/outro').set(Object.assign(prog('Outro', ADMIN), { dono: 'x' })));
  await nega('M6b nome vazio ou longo demais recusado', db(ADMIN).ref('programas/outro').set(prog('x'.repeat(121), ADMIN)));
  await pode('M7 admin renomeia o principal (só o nome no cadastro)', db(ADMIN).ref('programas/principal').set(prog('Força Ágil', ADMIN)));
  await pode('M8 pessoa @previ logada lê a lista de programas', db(COMUM).ref('programas').once('value'));
  await nega('M9 sem login não lê a lista de programas', db(null).ref('programas').once('value'));
  await pode('M10 admin grava a configuração do programa', db(ADMIN).ref('programas-dados/lideranca/config').set(cfg));
  await nega('M11 a configuração do programa passa pela mesma validação (evento que não existe)', db(ADMIN).ref('programas-dados/lideranca/config').set(Object.assign({}, cfg, { eventos: { evNada: true } })));
  await nega('M12 nada se grava em programa não cadastrado', db(ADMIN).ref('programas-dados/fantasma/config').set(cfg));
  await nega('M13 o principal não ganha uma segunda cópia em programas-dados', db(ADMIN).ref('programas-dados/principal/config').set(cfg));
  await pode('M14 admin inclui convidado do programa', db(ADMIN).ref('programas-dados/lideranca/convidados/' + kb).set(conv(CONV_B, ADMIN)));
  await pode('M15 convidado do programa lê o próprio registro', db(CONV_B).ref('programas-dados/lideranca/convidados/' + kb).once('value'));
  await pode('M16 convidado do programa lê a configuração DELE', db(CONV_B).ref('programas-dados/lideranca/config').once('value'));
  await nega('M17 convidado do programa não lê a configuração do principal', db(CONV_B).ref('programa-config').once('value'));
  await nega('M18 convidado do principal não lê a configuração do outro programa', db(CONV).ref('programas-dados/lideranca/config').once('value'));
  await nega('M19 convidado do programa não grava nada nele', db(CONV_B).ref('programas-dados/lideranca/config/prazo').set('2027-01-01'));
  await nega('M20 pessoa comum não lê a configuração do programa (fora os eventos)', db(COMUM).ref('programas-dados/lideranca/config/prazo').once('value'));
  await pode('M21 pessoa comum lê os eventos do programa', db(COMUM).ref('programas-dados/lideranca/config/eventos').once('value'));
  await pode('M22 admin indica "não vai fazer" no programa, com auditoria dele', db(ADMIN).ref().update({ ['programas-dados/lideranca/nao-participa/' + ik]: true,
    ['programas-dados/lideranca/nao-participa-detalhe/' + ik]: { motivo: 'licenca', em: SERVER, por: ADMIN },
    ['programas-dados/lideranca/auditoria/aud-m22']: { campo: 'nao-vai-fazer', antes: '', depois: 'P · Licença', em: SERVER, por: ADMIN } }));
  await pode('M23 a pessoa lê a própria marca no programa', db(COMUM).ref('programas-dados/lideranca/nao-participa/' + ik).once('value'));
  await nega('M24 a pessoa não lê o próprio motivo no programa', db(COMUM).ref('programas-dados/lideranca/nao-participa-detalhe/' + ik).once('value'));
  await nega('M25 marca sem o detalhe recusada (as duas andam juntas)', db(ADMIN).ref('programas-dados/lideranca/nao-participa/' + emailKey('q@previ.com.br')).set(true));
  await pode('M26 inscrever retira a marca do programa num update só, com auditoria', db(ADMIN).ref().update({
    ['programas-dados/lideranca/nao-participa/' + ik]: null, ['programas-dados/lideranca/nao-participa-detalhe/' + ik]: null,
    ['programas-dados/lideranca/auditoria/aud-m26']: { campo: 'nao-vai-fazer', antes: 'P · Licença', depois: '', motivo: 'Inscrita em "T1" (retirada automática)', em: SERVER, por: ADMIN } }));
  await nega('M27 auditoria do programa só de acréscimo', db(ADMIN).ref('programas-dados/lideranca/auditoria/aud-m26').remove());
  /* quadro "Programas e eventos" (21/12/2026): grava SÓ <config>/eventos/<evento> + atualizadoEm/Por + auditoria */
  await pode('M29 admin liga um evento a um programa pelo quadro (só a chave do evento, com auditoria)', db(ADMIN).ref().update({
    ['programas-dados/lideranca/config/eventos/evT']: true, ['programas-dados/lideranca/config/atualizadoEm']: SERVER, ['programas-dados/lideranca/config/atualizadoPor']: ADMIN,
    ['programas-dados/lideranca/auditoria/aud-m29']: { campo: 'eventos', antes: '{}', depois: '{"evT":true}', motivo: 'Quadro "Programas e eventos"', em: SERVER, por: ADMIN } }));
  await pode('M30 admin desliga um evento do principal pelo quadro (apaga a chave)', db(ADMIN).ref().update({ ['programa-config/eventos/evT']: null, ['programa-config/atualizadoEm']: SERVER, ['programa-config/atualizadoPor']: ADMIN }));
  await nega('M31 ligar evento que não existe recusado', db(ADMIN).ref('programas-dados/lideranca/config/eventos/evNada').set(true));
  await nega('M32 convidado não liga evento', db(CONV_B).ref('programas-dados/lideranca/config/eventos/evT').set(true));
  await pode('M33 admin religa o evento no principal', db(ADMIN).ref('programa-config/eventos/evT').set(true));
  await pode('M34a admin cadastra um programa em construção', db(ADMIN).ref('programas/construcao').set(prog('Em construção', ADMIN)));
  await pode('M34 programa em construção: config só com margem e antecedência (sem prazo, eventos nem limites) é aceita', db(ADMIN).ref('programas-dados/construcao/config').set({ margem: 5, antecedenciaDiasUteis: 0, atualizadoEm: SERVER, atualizadoPor: ADMIN }));
  await pode('M35 limite de turmas só de técnicos (sem o de gestores) é aceito', db(ADMIN).ref('programas-dados/construcao/config/limiteParalelo').set({ tecnicos: 2 }));
  await nega('M28 convidado do programa não lê o motivo de ninguém', db(CONV_B).ref('programas-dados/lideranca/nao-participa-detalhe').once('value'));

  await env.cleanup();
  console.log('\n' + (total - falhas) + ' de ' + total + ' ok');
  process.exit(falhas ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
