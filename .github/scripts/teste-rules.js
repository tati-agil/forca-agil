/* ══════════════════════════════════════════════════════════════════
   Testes das Firebase Security Rules — nó `apostas` (FECHADO) e lista
   de Gerentes (fa-gerentes)

   Roda contra o EMULADOR real do Realtime Database (via
   `firebase emulators:exec`, workflow .github/workflows/teste-rules.yml),
   usando @firebase/rules-unit-testing — nunca contra o Firebase de
   produção, nunca contra uma reimplementação em JS das rules.

   A Construção da Aposta saiu do site em 19/12/2026 (vive agora fora
   do repositório, como HTML independente). O nó `apostas` ficou
   FECHADO nas regras: ninguém lê nem grava pelo site — nem admin, nem
   facilitadora da turma, nem participante confirmada. A limpeza dos
   dados de teste que existiam lá é feita pela conta de serviço
   (.github/workflows/apagar-apostas-teste.yml), que não passa pelas
   regras. Este arquivo prova o fechamento; a bateria antiga das regras
   da Aposta (isolamento por turma/grupo, ciclos, execuções) saiu junto
   com a funcionalidade. ══════════════════════════════════════════════ */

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

const ADMIN_EMAIL = 'admin@previ.com.br';
const FAC_A_EMAIL = 'facilitadora.a@previ.com.br';      /* global + vínculo em turmaA */
const PART_A_EMAIL = 'participante.a@previ.com.br';      /* confirmada em turmaA */
const FORA_EMAIL = 'de.fora@previ.com.br';               /* @previ.com.br, sem nenhum vínculo */

const TURMA_A = 'turmaA';
const EXEC_A = 'execA';
const GRUPO_A1 = 'grupoA1';

async function main() {
  const rules = fs.readFileSync(path.join(__dirname, '..', '..', 'database.rules.json'), 'utf8');
  const testEnv = await initializeTestEnvironment({
    projectId: 'demo-kyber-agil-rules-test',
    database: { rules }
  });

  function ctx(email) { return email ? testEnv.authenticatedContext(emailKey(email), { email }) : testEnv.unauthenticatedContext(); }
  function db(email) { return ctx(email).database(); }

  async function semear(fn) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await fn(context.database());
    });
  }

  async function semearBase() {
    await semear(async (adminDb) => {
      await adminDb.ref('fa-admins/' + emailKey(ADMIN_EMAIL)).set({ email: ADMIN_EMAIL, name: 'ADMIN' });
      await adminDb.ref('fa-facilitadores/' + emailKey(FAC_A_EMAIL)).set({ email: FAC_A_EMAIL, name: 'FACILITADORA A' });
      await adminDb.ref('turmas-equipe/' + TURMA_A + '/' + emailKey(FAC_A_EMAIL)).set({ email: FAC_A_EMAIL, name: 'FACILITADORA A', papel: 'responsavel' });
      await adminDb.ref('turmas-interesse/' + TURMA_A + '/' + emailKey(PART_A_EMAIL)).set({
        name: PART_A_EMAIL, email: PART_A_EMAIL, status: 'inscrito', confirmedByAdmin: ADMIN_EMAIL, date: '2026-09-01T10:00:00.000Z'
      });
      /* Um resto de Aposta no banco, como os dados de teste que existiam antes da limpeza. */
      await adminDb.ref('apostas/' + TURMA_A).set({
        atual: EXEC_A,
        execucoes: { [EXEC_A]: {
          status: 'ativa', numero: 1, missao: '', revelado: false,
          'grupos-resumo': { [GRUPO_A1]: { nome: 'Grupo A1', qtdMembros: 1 } },
          grupos: { [GRUPO_A1]: {
            nome: 'Grupo A1', etapa: 'missao',
            membros: { [emailKey(PART_A_EMAIL)]: { name: PART_A_EMAIL, email: PART_A_EMAIL, entrouEm: '2026-09-01T10:00:00.000Z' } }
          } }
        } }
      });
    });
  }

  try {
    /* ── apostas: fechado para todo mundo, em qualquer profundidade ── */
    {
      console.log('\n== apostas (fechado) ==');
      await testEnv.clearDatabase();
      await semearBase();
      const E = 'apostas/' + TURMA_A + '/execucoes/' + EXEC_A;
      const leituras = ['apostas', 'apostas/' + TURMA_A, 'apostas/' + TURMA_A + '/atual', E, E + '/missao', E + '/grupos-resumo',
        E + '/grupos/' + GRUPO_A1, E + '/grupos/' + GRUPO_A1 + '/membros/' + emailKey(PART_A_EMAIL)];
      const pessoas = [['admin', ADMIN_EMAIL], ['facilitadora da turma', FAC_A_EMAIL],
        ['participante confirmada e membro do grupo', PART_A_EMAIL], ['@previ sem vínculo', FORA_EMAIL], ['sem login', null]];
      for (const [quem, email] of pessoas) {
        let recusadas = 0;
        for (const c of leituras) { try { await assertFails(db(email).ref(c).once('value')); recusadas++; } catch (e) { /* conta abaixo */ } }
        anota(quem + ' não lê nada de apostas (' + leituras.length + ' caminhos)', recusadas === leituras.length, recusadas + '/' + leituras.length);
      }
      for (const [quem, email] of pessoas) {
        const tentativas = [
          () => db(email).ref('apostas/' + TURMA_A + '/atual').set('outra'),
          () => db(email).ref(E + '/status').set('encerrada'),
          () => db(email).ref(E + '/grupos/' + GRUPO_A1 + '/etapa').set('problema'),
          () => db(email).ref(E + '/grupos/' + GRUPO_A1 + '/membros/' + emailKey(email || 'x@previ.com.br')).set({ email: email || '' }),
          () => db(email).ref('apostas/turmaNova/atual').set('e1'),
          () => db(email).ref('apostas/' + TURMA_A).remove(),
          () => db(email).ref().update({ ['apostas/' + TURMA_A + '/atual']: null })
        ];
        let recusadas = 0;
        for (const t of tentativas) { try { await assertFails(t()); recusadas++; } catch (e) { /* conta abaixo */ } }
        anota(quem + ' não grava, não cria e não apaga nada em apostas (' + tentativas.length + ' tentativas)', recusadas === tentativas.length, recusadas + '/' + tentativas.length);
      }
      let intacto = null;
      await testEnv.withSecurityRulesDisabled(async (c) => { intacto = (await c.database().ref('apostas/' + TURMA_A + '/atual').once('value')).val(); });
      anota('o que estava em apostas continua lá (só a conta de serviço limpa)', intacto === EXEC_A, String(intacto));
    }

    /* ── Lista de Gerentes (fa-gerentes): público das turmas "Só gerentes" / "Só técnicos" ── */
    {
      console.log('\n== fa-gerentes ==');
      await semearBase();
      const SEM_CADASTRO = 'gerente.sem.cadastro@previ.com.br';
      const reg = { email: SEM_CADASTRO, name: '', addedAt: '2026-10-23T10:00:00.000Z', addedBy: ADMIN_EMAIL };
      await assertSucceeds(db(ADMIN_EMAIL).ref('fa-gerentes/' + emailKey(SEM_CADASTRO)).set(reg));
      anota('admin inclui um e-mail na lista de Gerentes (mesmo de quem ainda não tem cadastro)', true);
      await assertSucceeds(db(PART_A_EMAIL).ref('fa-gerentes/' + emailKey(SEM_CADASTRO)).once('value'));
      await assertSucceeds(db(PART_A_EMAIL).ref('fa-gerentes/' + emailKey(PART_A_EMAIL)).once('value'));
      anota('qualquer pessoa logada @previ lê a lista (o card confere o próprio e-mail)', true);
      await assertFails(db(PART_A_EMAIL).ref('fa-gerentes/' + emailKey(PART_A_EMAIL)).set({ email: PART_A_EMAIL }));
      await assertFails(db(FAC_A_EMAIL).ref('fa-gerentes/' + emailKey(FORA_EMAIL)).set({ email: FORA_EMAIL }));
      await assertFails(db(PART_A_EMAIL).ref('fa-gerentes/' + emailKey(SEM_CADASTRO)).remove());
      anota('quem não é admin não se inclui, não inclui outra pessoa e não remove ninguém', true);
      await assertFails(db(ADMIN_EMAIL).ref('fa-gerentes/x_gmail_com').set({ email: 'x@gmail.com' }));
      await assertFails(db(ADMIN_EMAIL).ref('fa-gerentes/sem_email').set({ name: 'SEM EMAIL' }));
      anota('só e-mail @previ.com.br entra na lista', true);
      await assertSucceeds(db(ADMIN_EMAIL).ref('fa-gerentes/' + emailKey(SEM_CADASTRO)).remove());
      anota('admin remove da lista', true);
      await assertFails(ctx(null).database().ref('fa-gerentes').once('value'));
      anota('sem login não lê a lista', true);
    }


    console.log('\n' + total + ' verificações, ' + falhas + ' falha(s).');
  } finally {
    await testEnv.cleanup();
  }

  if (falhas) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
