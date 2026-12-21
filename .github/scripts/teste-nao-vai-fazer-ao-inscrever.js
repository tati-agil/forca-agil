/* "Não vai fazer" ao inscrever (decisão da dona, 02/12/2026): quem está indicado no Painel do Programa como "não vai fazer"
 * (programa-nao-participa + programa-nao-participa-detalhe) e é inscrito numa turma tem a indicação RETIRADA na mesma
 * gravação, com registro na auditoria do Painel — e a caixa avisa antes. Firebase falso, desktop e 375 px.
 *
 * POR QUE ESTE TESTE EXISTE
 * Em 02/12/2026 uma pessoa estava indicada como "não vai fazer" (licença) e, ao mesmo tempo, inscrita numa turma — e
 * outra, indicada, já tinha feito a turma. As duas informações se contradiziam e ninguém via. Agora inscrever é a prova
 * de que a pessoa vai fazer: a indicação sai junto, e quem já estava nas duas situações aparece com alerta na lista.
 *
 * O QUE ELE EXIGE:
 *   1. Confirmar quem está indicado: a caixa avisa ("não vai fazer", motivo, quem indicou) e a gravação inscreve E retira
 *      a indicação (marca e detalhe), com um registro na auditoria (campo nao-vai-fazer, "Retirada automática");
 *   2. ＋ Participante como Inscrita de quem está indicado: o mesmo (aviso + retirada);
 *   3. ＋ Participante como Interessada de quem está indicado: interesse NÃO retira a indicação (nem avisa);
 *   4. Confirmar quem não está indicado: nenhuma escrita em programa-nao-participa nem na auditoria;
 *   5. leitura da indicação que falha: a caixa diz que não deu para verificar, a inscrição grava e a indicação não é tocada;
 *   6. ADMIN › Programas › programa principal › Não vão fazer: quem está indicado e já tem inscrição confirmada aparece com o alerta
 *      ("inscrita em …");
 *   7. 375 px: a caixa com o aviso cabe na tela; nenhum erro de JavaScript;
 *   8. ADMIN › Eventos: a linha da pessoa indicada na turma tem a etiqueta "não vai fazer" (quem não está indicado, não);
 *   9. página Turmas: quem está indicado clica em "Tenho interesse" e vê "fale com a GETHO" — nada é gravado; quem não está
 *      indicado registra o interesse normalmente; o mesmo a 375 px;
 *  10. Retirar pede o motivo da saída (sem motivo, não grava); com motivo, retira e grava na auditoria; "Saíram da lista"
 *      mostra as saídas — a automática ("Inscrita em … (retirada automática)") e a manual (com o motivo escolhido). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { esperarSessaoAssentada, esperarCondicao } = require('./esperas');

const BASE  = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);

const ADM = 'adm@previ.com.br';
const P = { conf: 'conf.nv@previ.com.br', add: 'add.nv@previ.com.br', int: 'int.nv@previ.com.br', livre: 'livre@previ.com.br', ja: 'ja.inscrita@previ.com.br', part: 'part.nv@previ.com.br', novo: 'novo.livre@previ.com.br' };
const NOMES = { conf: 'CONF NAOVAI', add: 'ADD NAOVAI', int: 'INT NAOVAI', livre: 'LIVRE SEMINDICACAO', ja: 'JA INSCRITA', part: 'PART NAOVAI', novo: 'NOVO LIVRE' };
const interessada = (k) => ({ name: NOMES[k], email: P[k], area: 'GECAT', status: 'interessado', date: '2026-09-01T10:00:00.000Z', removed: false });
const indicada = (motivo) => ({ motivo, em: 1764000000000, por: 'admin.exemplo@previ.com.br' });

function banco() {
  const users = { [chave(ADM)]: { name: 'ADMIN', email: ADM, area: 'INFOR' } };
  Object.keys(P).forEach((k) => { users[chave(P[k])] = { name: NOMES[k], email: P[k], area: 'GECAT' }; });
  return {
    'fa-users': users, 'fa-admins': { [chave(ADM)]: { email: ADM, name: 'ADMIN' } }, 'fa-diretores': {}, 'fa-facilitadores': {}, 'fa-gerentes': {},
    'fa-users-log': {}, 'fa-progress': {}, 'fa-reset-signal': {}, 'fa-espera': {}, 'fa-painel-convidados': {},
    eventos: { evA: { nome: 'EPISÓDIO A', order: 1, publicado: true, cargaHoraria: '4' } },
    turmas: {
      tA1: { label: 'Turma 1', eventoKey: 'evA', order: 1, dias: ['2027-11-10'] },
      tA2: { label: 'Turma 2', eventoKey: 'evA', order: 2, dias: ['2027-11-24'] }
    },
    'turmas-interesse': {
      tA1: { [chave(P.conf)]: interessada('conf'), [chave(P.livre)]: interessada('livre') },
      tA2: { [chave(P.ja)]: Object.assign(interessada('ja'), { status: 'inscrito', confirmedByAdmin: ADM, confirmedByAdminName: 'ADMIN', confirmedDate: '2026-09-02T10:00:00.000Z' }) }
    },
    'programa-nao-participa': { [chave(P.conf)]: true, [chave(P.add)]: true, [chave(P.int)]: true, [chave(P.ja)]: true, [chave(P.part)]: true },
    'programa-nao-participa-detalhe': { [chave(P.conf)]: indicada('licenca'), [chave(P.add)]: indicada('ferias'), [chave(P.int)]: indicada('outro'), [chave(P.ja)]: indicada('licenca'), [chave(P.part)]: indicada('licenca') },
    'programa-config': { eventos: { evA: true } }, 'programa-config-auditoria': {}, 'programa-calendario': {},
    /* a base oficial (só se indica quem está nela): os nomes da lista e de "Saíram da lista" vêm daqui */
    'programa-publico-alvo': { vigente: 1, versoes: { 1: { pessoas: Object.fromEntries(Object.keys(P).map((k) => [chave(P[k]), { email: P[k], nome: NOMES[k], diretoria: 'DIRX', gerencia: 'GERX' }])) } } },
    'turmas-interesse-log': {}, 'turmas-config': {}, 'turmas-checkin': {}, 'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {},
    avaliacoes: {}, pedidos: {}, holocron: {}
  };
}

const lerNo = (page, no) => page.evaluate((n) => firebase.database().ref(n).once('value').then((s) => s.val()), no);
const escritas = (page, prefixo) => page.evaluate((p) => (window.__ESCRITAS || []).filter((e) => e.path.indexOf(p) === 0).map((e) => ({ path: e.path, valor: e.valor })), prefixo);

async function prepararPagina(ctx, extra) {
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify(Object.assign({ db: banco(), user: { email: ADM, emailVerified: true, uid: 'u-adm' }, delayDefault: 15 }, extra || {})) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#admin', { waitUntil: 'domcontentloaded' });
  await esperarSessaoAssentada(page);
  await esperarCondicao(page, () => Array.from(document.querySelectorAll('.admin-tab-btn')).some((x) => /Eventos/i.test(x.textContent)), null, { limite: 15000, descricao: 'aba Eventos' });
  await page.evaluate(() => Array.from(document.querySelectorAll('.admin-tab-btn')).find((x) => /Eventos/i.test(x.textContent)).click());
  await esperarCondicao(page, () => !!document.querySelector('#turma-card-tA1'), null, { limite: 15000, descricao: 'os cards' });
  return { page, erros };
}
/* a página Turmas aberta por uma participante (não admin) */
async function abrirTurmas(browser, email, viewport) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify({ db: banco(), user: { email, emailVerified: true, uid: 'u-' + chave(email) }, delayDefault: 15 }) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html#turmas', { waitUntil: 'domcontentloaded' });
  await esperarSessaoAssentada(page);
  await esperarCondicao(page, () => { const b = document.querySelector('.btn--interest[data-turma="tA1"]'); return !!b && b.offsetParent !== null && !b.disabled; }, null, { limite: 15000, descricao: 'o Tenho interesse da Turma 1' });
  return { ctx, page, erros };
}
async function participante(page, tk, busca, status) {
  await page.evaluate((k) => { const c = document.getElementById('turma-card-' + k); const ev = c.closest('[data-ev-key]'); const ic = ev && ev.querySelector('.ev-toggle-icon');
    if (c.offsetParent === null && ic) ic.click(); }, tk);
  await page.waitForSelector('#turma-card-' + tk + ' .taa-more-btn', { timeout: 10000 });
  await page.click('#turma-card-' + tk + ' .taa-more-btn');
  await page.evaluate((k) => { Array.from(document.querySelectorAll('#turma-card-' + k + ' .taa-dropdown button')).find((b) => /Participante/.test(b.textContent)).click(); }, tk);
  await page.waitForSelector('#addPartSearch', { timeout: 10000 });
  await page.fill('#addPartSearch', busca);
  await page.waitForSelector('#addPartResults li', { timeout: 10000 });
  await page.click('#addPartResults li');
  await page.selectOption('#addPartStatus', status);
  await page.click('.modal-box .admin-modal-add-btn');
}
async function confirmar(page, tk, email) {
  await esperarCondicao(page, (a) => !!document.querySelector('#turma-card-' + a.t + ' .cf-confirm-btn[data-ekey="' + a.k + '"]'), { t: tk, k: chave(email) }, { limite: 15000, descricao: 'o Confirmar de ' + email });
  await page.evaluate((a) => document.querySelector('#turma-card-' + a.t + ' .cf-confirm-btn[data-ekey="' + a.k + '"]').click(), { t: tk, k: chave(email) });
}
/* a caixa de confirmação aberta (a última): o texto e o botão de confirmar */
async function caixa(page, re) {
  await esperarCondicao(page, (src) => Array.from(document.querySelectorAll('.modal-box')).some((b) => new RegExp(src).test(b.textContent) && b.querySelector('.admin-modal-confirm-btn')), re.source, { limite: 12000, descricao: 'a caixa ' + re });
  return page.evaluate((src) => Array.from(document.querySelectorAll('.modal-box')).filter((b) => new RegExp(src).test(b.textContent) && b.querySelector('.admin-modal-confirm-btn')).pop().textContent, re.source);
}
const confirmarCaixa = (page, re) => page.evaluate((src) => Array.from(document.querySelectorAll('.modal-box')).filter((b) => new RegExp(src).test(b.textContent) && b.querySelector('.admin-modal-confirm-btn')).pop().querySelector('.admin-modal-confirm-btn').click(), re.source);
const esperarEscrita = (page, p, desc) => esperarCondicao(page, (x) => (window.__ESCRITAS || []).some((e) => e.path === x), p, { limite: 10000, descricao: desc });

(async () => {
  const browser = await chromium.launch();
  let falhas = 0, oks = 0;
  const anota = (r, ok, d) => { if (ok) { oks++; console.log('  ok    ' + r); } else { falhas++; console.error('  FALHA ' + r + (d ? ' — ' + d : '')); } };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const { page, erros } = await prepararPagina(ctx);

    /* 8. a etiqueta na linha da turma (chega depois da lista) */
    await esperarCondicao(page, (k) => { const td = document.querySelector('#turma-card-tA1 td[data-nv-ekey="' + k + '"]'); return !!(td && td.querySelector('[data-nv-badge]')); }, chave(P.conf), { limite: 10000, descricao: 'a etiqueta não vai fazer' }).catch(() => null);
    const et = await page.evaluate((a) => { const td = (k) => document.querySelector('#turma-card-tA1 td[data-nv-ekey="' + k + '"]');
      return { conf: !!(td(a.conf) && td(a.conf).querySelector('[data-nv-badge]')), livre: !!(td(a.livre) && !td(a.livre).querySelector('[data-nv-badge]')) }; }, { conf: chave(P.conf), livre: chave(P.livre) });
    anota('8. ADMIN › Eventos: etiqueta "não vai fazer" na linha de quem está indicado, e só nela', et.conf && et.livre, JSON.stringify(et));

    /* 1. Confirmar quem está indicado */
    await confirmar(page, 'tA1', P.conf);
    const t1 = await caixa(page, /não vai fazer/);
    anota('1. Confirmar: a caixa avisa a indicação, o motivo e quem indicou', /Licença/.test(t1) && /admin\.exemplo@previ\.com\.br/.test(t1) && /indicação é retirada/.test(t1), t1.slice(0, 300));
    await confirmarCaixa(page, /não vai fazer/);
    await esperarEscrita(page, 'programa-nao-participa/' + chave(P.conf), 'a retirada da indicação');
    const reg1 = await lerNo(page, 'turmas-interesse/tA1/' + chave(P.conf)), m1 = await lerNo(page, 'programa-nao-participa/' + chave(P.conf)), d1 = await lerNo(page, 'programa-nao-participa-detalhe/' + chave(P.conf));
    const aud1 = Object.values((await lerNo(page, 'programa-config-auditoria')) || {});
    anota('1. Confirmar: inscreve e retira a indicação (marca e detalhe) na mesma gravação', reg1.status === 'inscrito' && reg1.confirmedByAdmin === ADM && m1 === null && d1 === null, JSON.stringify([reg1.status, m1, d1]));
    anota('1. Confirmar: registro na auditoria do Painel (nao-vai-fazer, Retirada automática, quem fez)',
      aud1.some((a) => a.campo === 'nao-vai-fazer' && /CONF NAOVAI/.test(a.antes) && /inscrita em "Turma 1" \(retirada automática\)/i.test(a.motivo || '') && a.por === ADM), JSON.stringify(aud1));

    /* 2. ＋ Participante como Inscrita de quem está indicado */
    await participante(page, 'tA2', 'ADD NAO', 'inscrito');
    const t2 = await caixa(page, /não vai fazer/);
    anota('2. ＋ Participante como Inscrita: a caixa avisa (Férias)', /Férias/.test(t2), t2.slice(0, 200));
    await confirmarCaixa(page, /não vai fazer/);
    await esperarEscrita(page, 'programa-nao-participa/' + chave(P.add), 'a retirada da indicação (＋ Participante)');
    anota('2. ＋ Participante como Inscrita: inscreve e retira a indicação',
      (await lerNo(page, 'turmas-interesse/tA2/' + chave(P.add))).status === 'inscrito' && (await lerNo(page, 'programa-nao-participa/' + chave(P.add))) === null);

    /* 3. ＋ Participante como Interessada: não retira */
    await page.waitForTimeout(300);
    await participante(page, 'tA2', 'INT NAO', 'interessado');
    await esperarCondicao(page, (k) => (window.__ESCRITAS || []).some((e) => e.path === 'turmas-interesse/tA2/' + k), chave(P.int), { limite: 10000, descricao: 'a entrada como interessada' });
    anota('3. ＋ Participante como Interessada: interesse não retira a indicação', (await lerNo(page, 'programa-nao-participa/' + chave(P.int))) === true && !(await escritas(page, 'programa-nao-participa/' + chave(P.int))).length);

    /* 4. Confirmar quem não está indicado: nada no Painel */
    const audAntes = ((await escritas(page, 'programa-config-auditoria')) || []).length;
    await confirmar(page, 'tA1', P.livre);
    const t4 = await caixa(page, /LIVRE SEMINDICACAO/);
    anota('4. Confirmar sem indicação: a caixa não fala em "não vai fazer"', !/não vai fazer/.test(t4), t4.slice(0, 200));
    await confirmarCaixa(page, /LIVRE SEMINDICACAO/);
    await esperarCondicao(page, (k) => (window.__ESCRITAS || []).some((e) => e.path === 'turmas-interesse/tA1/' + k + '/status' || (e.path === '' && e.valor && e.valor['turmas-interesse/tA1/' + k + '/status'])), chave(P.livre), { limite: 10000, descricao: 'a confirmação sem indicação' }).catch(() => null);
    await page.waitForTimeout(400);
    anota('4. Confirmar sem indicação: inscreve sem escrever em programa-nao-participa nem na auditoria',
      (await lerNo(page, 'turmas-interesse/tA1/' + chave(P.livre))).status === 'inscrito' && !(await escritas(page, 'programa-nao-participa/' + chave(P.livre))).length && (await escritas(page, 'programa-config-auditoria')).length === audAntes);

    /* 6. Painel do Programa › Não vão fazer: o alerta de quem já está inscrita */
    /* 21/12/2026: a aba se chama Programas e abre na lista; o "não vão fazer" fica na página do programa */
    await page.evaluate(() => document.querySelector('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]').click());
    await esperarCondicao(page, () => !!document.querySelector('[data-abrir-programa="principal"]'), null, { limite: 15000, descricao: 'a lista de programas' });
    await page.evaluate(() => document.querySelector('[data-abrir-programa="principal"]').click());
    await esperarCondicao(page, (k) => !!document.querySelector('#pnlaNaoVao [data-nv="' + k + '"]'), chave(P.ja), { limite: 15000, descricao: 'a linha de quem já está inscrita' });
    const al = await page.evaluate((k) => { const tr = document.querySelector('#pnlaNaoVao [data-nv="' + k + '"]'); const a = tr && tr.querySelector('[data-nv-inscrita]'); return a ? a.textContent : ''; }, chave(P.ja));
    const semAl = await page.evaluate((k) => { const tr = document.querySelector('#pnlaNaoVao [data-nv="' + k + '"]'); return tr ? !tr.querySelector('[data-nv-inscrita]') : 'sem linha'; }, chave(P.int));
    anota('6. Não vão fazer: quem está indicado e já inscrito aparece com o alerta da turma; quem só tem interesse, não', /inscrita em Turma 2/.test(al) && /retire a indicação/.test(al) && semAl === true, JSON.stringify([al, semAl]));
    /* 10. Retirar com o motivo da saída e "Saíram da lista" */
    const kInt = chave(P.int);
    await page.evaluate((k) => document.querySelector('#pnlaNaoVao [data-nv-rem="' + k + '"]').click(), kInt);
    await esperarCondicao(page, (k) => !!document.querySelector('#pnlaNaoVao [data-nv="' + k + '"] [data-nv-saida-motivo]'), kInt, { limite: 5000, descricao: 'o seletor do motivo da saída' });
    const escAntes = (await escritas(page, 'programa-nao-participa')).length;
    await page.evaluate((k) => document.querySelector('#pnlaNaoVao [data-nv="' + k + '"] [data-sim]').click(), kInt);
    await page.waitForTimeout(300);
    const recusou = await page.evaluate((k) => (document.querySelector('#pnlaNaoVao [data-nv="' + k + '"] [data-nv-saida-msg]') || {}).textContent || '', kInt);
    anota('10. Retirar sem motivo: pede o motivo e não grava', /motivo/i.test(recusou) && (await escritas(page, 'programa-nao-participa')).length === escAntes, recusou);
    await page.selectOption('#pnlaNaoVao [data-nv="' + kInt + '"] [data-nv-saida-motivo]', 'Já fez');
    await page.evaluate((k) => document.querySelector('#pnlaNaoVao [data-nv="' + k + '"] [data-sim]').click(), kInt);
    await esperarEscrita(page, 'programa-nao-participa/' + kInt, 'a retirada manual');
    const audM = Object.values((await lerNo(page, 'programa-config-auditoria')) || {});
    anota('10. Retirar com motivo: retira e grava o motivo da saída na auditoria', (await lerNo(page, 'programa-nao-participa/' + kInt)) === null && audM.some((a) => a.campo === 'nao-vai-fazer' && /INT NAOVAI/.test(a.antes) && a.motivo === 'Já fez' && a.depois === ''), JSON.stringify(audM));
    await esperarCondicao(page, () => document.querySelectorAll('#pnlaNaoVao [data-nv-saida]').length >= 3, null, { limite: 8000, descricao: 'as saídas na lista' });
    const sai = await page.evaluate(() => Array.from(document.querySelectorAll('#pnlaNaoVao [data-nv-saida]')).map((tr) => Array.from(tr.cells).slice(0, 4).map((c) => c.textContent).join(' | ')));
    anota('10. "Saíram da lista": a saída automática e a manual, cada uma com o motivo', sai.some((x) => /CONF NAOVAI \| Licença \| Inscrita em "Turma 1" \(retirada automática\)/.test(x)) && sai.some((x) => /INT NAOVAI \| Outro motivo \| Já fez \| adm@previ\.com\.br/.test(x)), JSON.stringify(sai));
    anota('nenhum erro de JavaScript (desktop)', !erros.length, erros.join(' | '));
    await ctx.close();

    /* 5. leitura da indicação que falha */
    const ctxF = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const f = await prepararPagina(ctxF, { fail: ['programa-nao-participa-detalhe'] });
    await confirmar(f.page, 'tA1', P.conf);
    const t5 = await caixa(f.page, /Não consegui verificar/);
    anota('5. leitura que falha: a caixa diz que não deu para verificar', /Não consegui verificar/.test(t5));
    await confirmarCaixa(f.page, /Não consegui verificar/);
    await esperarCondicao(f.page, (k) => (window.__ESCRITAS || []).length > 0, chave(P.conf), { limite: 10000, descricao: 'a confirmação' });
    await f.page.waitForTimeout(400);
    anota('5. leitura que falha: a inscrição grava e a indicação não é tocada',
      (await lerNo(f.page, 'turmas-interesse/tA1/' + chave(P.conf))).status === 'inscrito' && !(await escritas(f.page, 'programa-nao-participa')).length);
    await ctxF.close();

    /* 9. página Turmas: quem está indicado não registra sozinho e é mandado à GETHO; quem não está, registra */
    for (const [rot, vp] of [['desktop', { width: 1366, height: 900 }], ['375 px', { width: 375, height: 812 }]]) {
      const pp = await abrirTurmas(browser, P.part, vp);
      await pp.page.click('.btn--interest[data-turma="tA1"]');
      await esperarCondicao(pp.page, () => /GETHO/.test((document.getElementById('intent-msg-tA1') || {}).textContent || ''), null, { limite: 12000, descricao: 'a mensagem da GETHO' });
      await pp.page.waitForTimeout(300);
      const msg = await pp.page.evaluate(() => document.getElementById('intent-msg-tA1').textContent);
      const gravou = await pp.page.evaluate((k) => (window.__ESCRITAS || []).some((e) => e.path.indexOf('turmas-interesse/tA1/' + k) === 0), chave(P.part));
      const lat = await pp.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      anota('9. Turmas (' + rot + '): quem está indicado vê "fale com a GETHO" e nada é gravado', /fale com a GETHO/.test(msg) && !gravou && !lat, JSON.stringify([msg, gravou, lat]));
      anota('9. Turmas (' + rot + '): a mensagem não mostra o motivo da indicação', !/Licença|licen[cç]a/i.test(msg), msg);
      anota('9. Turmas (' + rot + '): nenhum erro de JavaScript', !pp.erros.length, pp.erros.join(' | '));
      await pp.ctx.close();
    }
    {
      const pn = await abrirTurmas(browser, P.novo, { width: 1366, height: 900 });
      await pn.page.click('.btn--interest[data-turma="tA1"]');
      await esperarEscrita(pn.page, 'turmas-interesse/tA1/' + chave(P.novo), 'o interesse de quem não está indicado');
      anota('9. Turmas: quem não está indicado registra o interesse normalmente', (await lerNo(pn.page, 'turmas-interesse/tA1/' + chave(P.novo))).status === 'interessado');
      await pn.ctx.close();
    }

    /* 7. 375 px */
    const cel = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const m = await prepararPagina(cel);
    await confirmar(m.page, 'tA1', P.conf);
    await caixa(m.page, /não vai fazer/);
    const med = await m.page.evaluate(() => { const box = Array.from(document.querySelectorAll('.modal-box')).filter((b) => /não vai fazer/.test(b.textContent)).pop(); const r = box.getBoundingClientRect();
      return { esq: r.left, dir: r.right, larg: window.innerWidth, pagina: document.documentElement.scrollWidth <= window.innerWidth + 1 }; });
    anota('7. 375 px: a caixa com o aviso cabe na tela, sem rolagem lateral', med.esq >= 0 && med.dir <= med.larg && med.pagina, JSON.stringify(med));
    await confirmarCaixa(m.page, /não vai fazer/);
    await esperarEscrita(m.page, 'programa-nao-participa/' + chave(P.conf), 'a retirada no celular');
    anota('7. 375 px: grava igual (inscreve e retira)', (await lerNo(m.page, 'programa-nao-participa/' + chave(P.conf))) === null);
    anota('7. 375 px: nenhum erro de JavaScript', !m.erros.length, m.erros.join(' | '));
    await cel.close();
  } catch (e) {
    falhas++;
    console.error('  FALHA inesperada: ' + e.message);
  } finally {
    await browser.close();
  }
  console.log('\n' + oks + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})();
