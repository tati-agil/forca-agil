/* ══════════════════════════════════════════════════════════════════
   Regras do banco dos PERFIS FUNCIONAIS (fa-avaliacao-autorizados, a auditoria dele e fa-avaliacao-acessos).
   A FLORESTA saiu do site em 09/12/2026; estes nós ficaram porque auth.js os lê.

   Roda contra o EMULADOR real do Realtime Database (firebase
   emulators:exec), nunca contra uma reimplementação das regras —
   database.rules.json é o mesmo arquivo que vai para produção. A
   autorização de verdade mora AQUI (não nos botões escondidos da tela):
   quem chama o banco direto, sem passar pela interface, cai nestas regras.

   Modelo (fa-avaliacao-autorizados/<emailKey>.tipo), independente de
   qualquer outro acesso do site:
     avaliacao             — usa a aba AVALIAÇÃO; NÃO entra em ADMIN > AVALIAÇÃO E MAPA
     avaliacao-arquitetura — aba AVALIAÇÃO + SOMENTE ADMIN > AVALIAÇÃO E MAPA
     (fora da lista)       — nenhum acesso novo
   Admin geral continua com acesso total por ser admin. O perfil antigo
   (fa-avaliacao-acessos: consulta/avaliador/gestor) não concede NADA daqui
   e fica congelado (ninguém grava), com os dados preservados.
   ══════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');

let total = 0, falhas = 0;
function anota(linha, ok, detalhe) {
  total++;
  if (ok) { console.log('  ok    ' + linha); return; }
  falhas++;
  console.error('  FALHA ' + linha + (detalhe ? ' → ' + detalhe : ''));
}
function emailKey(email) {
  return String(email || '').toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
}

const SUPER = 'tatianefdirene@previ.com.br';
const ADMIN = 'admin.geral@previ.com.br';              /* fa-admins */
const AVAL = 'avaliacao@previ.com.br';                  /* tipo 'avaliacao' */
const ARQ = 'arquitetura@previ.com.br';                 /* tipo 'avaliacao-arquitetura' */
const GESTOR_ANTIGO = 'gestor.antigo@previ.com.br';     /* perfil antigo 'gestor', fora da lista nova */
const AVALIADOR_ANTIGO = 'avaliador.antigo@previ.com.br';
const CONSULTA_ANTIGO = 'consulta.antigo@previ.com.br';
const SEM_ACESSO = 'sem.acesso@previ.com.br';
const OUTRO = 'outro@previ.com.br';

async function main() {
  const rules = fs.readFileSync(path.join(__dirname, '..', '..', 'database.rules.json'), 'utf8');
  const testEnv = await initializeTestEnvironment({ projectId: 'demo-kyber-agil-rules-avaliacoes', database: { rules } });
  const ctx = (email) => (email ? testEnv.authenticatedContext(emailKey(email), { email }) : testEnv.unauthenticatedContext());
  const db = (email) => ctx(email).database();
  const semear = (fn) => testEnv.withSecurityRulesDisabled((c) => fn(c.database()));

  const registro = (email, tipo) => ({ email, nome: email, tipo, concedidoPor: SUPER, concedidoEm: '2026-10-01T10:00:00.000Z' });
  async function semearBase() {
    await testEnv.clearDatabase();
    await semear(async (a) => {
      await a.ref('fa-admins/' + emailKey(ADMIN)).set({ email: ADMIN, name: ADMIN });
      await a.ref('fa-avaliacao-autorizados/' + emailKey(AVAL)).set(registro(AVAL, 'avaliacao'));
      await a.ref('fa-avaliacao-autorizados/' + emailKey(ARQ)).set(registro(ARQ, 'avaliacao-arquitetura'));
      /* perfis ANTIGOS: preservados, mas não concedem nada do modelo novo */
      const antigo = (email, perfil) => a.ref('fa-avaliacao-acessos/' + emailKey(email)).set({ email, nome: email, perfil, atribuidoEm: '2026-09-30T10:00:00.000Z' });
      await antigo(GESTOR_ANTIGO, 'gestor');
      await antigo(AVALIADOR_ANTIGO, 'avaliador');
      await antigo(CONSULTA_ANTIGO, 'consulta');
      await a.ref('fa-users/' + emailKey(OUTRO)).set({ email: OUTRO, name: 'Outro' });
    });
  }

  try {
    console.log('\n== "Avaliação + Configuração" NÃO é admin geral: nada do resto do ADMIN ==');
    await semearBase();
    await semear(async (a) => {
      await a.ref('fa-admins/' + emailKey(OUTRO)).remove();
      await a.ref('fa-diretores/x').set({ email: 'x@previ.com.br' });
    });
    const OUTROS_NOS_ADMIN = ['fa-admins', 'fa-facilitadores', 'fa-diretores'];
    for (const no of OUTROS_NOS_ADMIN) {
      await assertFails(db(ARQ).ref(no + '/__teste').set({ email: 'x@previ.com.br', name: 'X' }));
    }
    anota('não grava os nós restritos do ADMIN (administradores, facilitadores, diretores)', true);
    await assertFails(db(ARQ).ref('fa-admins/' + emailKey(ARQ)).set({ email: ARQ, name: ARQ }));
    anota('não consegue se tornar admin geral', true);
    await assertFails(db(ARQ).ref('fa-avaliacao-autorizados').once('value'));
    await assertFails(db(ARQ).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO)).set(registro(SEM_ACESSO, 'avaliacao')));
    await assertFails(db(ARQ).ref('fa-avaliacao-autorizados/' + emailKey(ARQ) + '/tipo').set('avaliacao'));
    anota('não lê a lista de autorizados nem concede/rebaixa acesso (nem o próprio)', true);

    console.log('\n== Lista de autorizados (fa-avaliacao-autorizados) ==');
    await semearBase();
    for (const email of [AVAL, ARQ, GESTOR_ANTIGO, SEM_ACESSO]) {
      await assertFails(db(email).ref('fa-avaliacao-autorizados').once('value'));
    }
    anota('só admin geral lê a lista inteira', true);
    const sLista = await assertSucceeds(db(ADMIN).ref('fa-avaliacao-autorizados').once('value'));
    anota('admin geral lê a lista', Object.keys(sLista.val() || {}).length === 2);
    await assertSucceeds(db(AVAL).ref('fa-avaliacao-autorizados/' + emailKey(AVAL)).once('value'));
    await assertSucceeds(db(SEM_ACESSO).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO)).once('value'));
    await assertFails(db(AVAL).ref('fa-avaliacao-autorizados/' + emailKey(ARQ)).once('value'));
    anota('cada pessoa lê o PRÓPRIO registro (a tela precisa), e só o próprio', true);
    await assertFails(db(AVAL).ref('fa-avaliacao-autorizados/' + emailKey(AVAL) + '/tipo').set('avaliacao-arquitetura'));
    await assertFails(db(SEM_ACESSO).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO)).set(registro(SEM_ACESSO, 'avaliacao')));
    anota('ninguém se promove nem se concede acesso sem ser admin geral', true);
    await assertSucceeds(db(ADMIN).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO)).set(registro(SEM_ACESSO, 'avaliacao')));
    await assertSucceeds(db(SUPER).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO) + '/tipo').set('avaliacao-arquitetura'));
    anota('admin geral concede e altera o tipo (quem abre a tela consegue gravar)', true);
    await assertFails(db(ADMIN).ref('fa-avaliacao-autorizados/' + emailKey(OUTRO)).set(registro(OUTRO, 'gestor')));
    await assertFails(db(ADMIN).ref('fa-avaliacao-autorizados/' + emailKey(OUTRO)).set(registro(OUTRO, 'consulta')));
    anota('tipo fora dos dois é recusado (os perfis antigos não existem no modelo novo)', true);
    await assertSucceeds(db(ADMIN).ref('fa-avaliacao-autorizados/' + emailKey(SEM_ACESSO)).set(null));
    anota('admin geral remove a autorização', true);

    console.log('\n== Histórico (fa-avaliacao-autorizados-auditoria) ==');
    const aud = { acao: 'concedido', email: SEM_ACESSO, nome: 'Fulana', tipoNovo: 'avaliacao', por: SUPER, em: '2026-10-01T10:00:00.000Z' };
    await assertSucceeds(db(ADMIN).ref('fa-avaliacao-autorizados-auditoria/h1').set(aud));
    await assertFails(db(ADMIN).ref('fa-avaliacao-autorizados-auditoria/h1').set(Object.assign({}, aud, { acao: 'removido' })));
    await assertFails(db(ADMIN).ref('fa-avaliacao-autorizados-auditoria/h1').remove());
    anota('admin geral só ACRESCENTA linhas ao histórico (não reescreve nem apaga)', true);
    await assertFails(db(ADMIN).ref('fa-avaliacao-autorizados-auditoria/h2').set(Object.assign({}, aud, { acao: 'inventado' })));
    anota('ação fora de concedido/alterado/removido é recusada', true);
    for (const email of [AVAL, ARQ, SEM_ACESSO]) {
      await assertFails(db(email).ref('fa-avaliacao-autorizados-auditoria').once('value'));
      await assertFails(db(email).ref('fa-avaliacao-autorizados-auditoria/h3').set(aud));
    }
    anota('autorizados e usuários comuns não leem nem escrevem o histórico', true);
    /* gravação conjunta (como a tela faz): registro + histórico no mesmo update */
    const up = {};
    up['fa-avaliacao-autorizados/' + emailKey(OUTRO)] = registro(OUTRO, 'avaliacao');
    up['fa-avaliacao-autorizados-auditoria/h4'] = Object.assign({}, aud, { email: OUTRO });
    await assertSucceeds(db(ADMIN).ref().update(up));
    anota('registro + histórico gravam juntos num único update (atômico)', true);

    console.log('\n== Perfil ANTIGO (fa-avaliacao-acessos): preservado, congelado, sem efeito ==');
    await semearBase();
    await assertFails(db(ADMIN).ref('fa-avaliacao-acessos/' + emailKey(OUTRO)).set({ email: OUTRO, perfil: 'gestor' }));
    await assertFails(db(ADMIN).ref('fa-avaliacao-acessos/' + emailKey(GESTOR_ANTIGO)).remove());
    anota('ninguém grava nem apaga o perfil antigo (os registros ficam intactos)', true);
    const sAntigo = await assertSucceeds(db(ADMIN).ref('fa-avaliacao-acessos').once('value'));
    anota('admin ainda consegue ler os registros antigos', Object.keys(sAntigo.val() || {}).length === 3);
    console.log('\n' + total + ' verificações, ' + falhas + ' falha(s).');
  } finally {
    await testEnv.cleanup();
  }
  if (falhas) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
