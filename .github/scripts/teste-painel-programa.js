/* Painel do Programa (#painel) e ADMIN › Painel do Programa — a tela de verdade, com o Firebase falso.
 *
 * POR QUE ESTE TESTE EXISTE
 * O painel é para decisão executiva: o número na tela tem de ser o do cálculo (programa-cobertura-nucleo.js), o acesso
 * tem de ser só do admin geral e dos convidados, e "ainda não sei" nunca pode virar "sem acesso" (os dois desastres da
 * oficina de 08–09/09 foram disso). Desktop e celular (375 px). Exige:
 *   A. acesso: admin e convidado veem o menu e a página; pessoa comum não vê o menu e é tirada de #painel; convidado não
 *      vê o ADMIN; leitura lenta do convidado não expulsa; leitura que falha mostra o aviso, sem expulsar;
 *   N. os números dos quatro blocos são os do núcleo calculado no Node com os mesmos dados;
 *   U. "Atualizar dados": mostra "Atualizando…", relê o banco (mudança aparece), atualiza o horário; leitura que falha
 *      mantém os números anteriores e mostra o erro;
 *   C. consultas em páginas próprias (diretorias, mobilização, ausências, capacidade, evolução), com "← Voltar ao painel";
 *   P. configuração incompleta: o painel diz o que falta, sem número inventado;
 *   D. ADMIN: incluir convidado grava o registro; configuração inválida não grava e diz por quê; válida grava e acrescenta
 *      a auditoria; planilha → prévia (com os pontos sinalizados) → só grava ao confirmar, como versão nova e vigente;
 *   L. nenhuma rolagem lateral nem erro de JavaScript.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { verificarTela } = require('./padrao-visual-verificacoes');
const { esperarCondicao } = require('./esperas');
const XLSX = require(path.join(__dirname, '..', '..', 'forca-agil', 'xlsx.mini.min.js'));

const BASE = process.env.FA_BASE_URL || 'http://127.0.0.1:8811';
const FALSO = fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
const RAIZ = path.join(__dirname, '..', '..', 'forca-agil');
const chave = (e) => e.toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
const ADM = 'adm@previ.com.br', CONV = 'convidado@previ.com.br', COMUM = 'comum@previ.com.br';

/* núcleo e funções de entrada reais, no Node, para o número esperado */
const ctxN = { window: {}, console }; vm.createContext(ctxN);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'publicos-nucleo.js'), 'utf8'), ctxN);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'turmas-util.js'), 'utf8'), ctxN);
const NUC = require(path.join(RAIZ, 'programa-cobertura-nucleo.js'));

function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function util(desloc) { const d = new Date(); d.setDate(d.getDate() + desloc); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return iso(d); }
const HOJE = iso(new Date());

function banco(opts) {
  opts = opts || {};
  const A1 = util(-60), A2 = util(-59), F1 = util(14), F2 = util(15);
  const pessoas = {}, users = {}, interesse = { ta: {}, tf: {} }, checkin = { ta: { [A1]: {}, [A2]: {} } };
  for (let i = 0; i < 24; i++) {
    const e = 'p' + i + '@previ.com.br', k = chave(e);
    pessoas[k] = { email: e, nome: 'P' + i, gerencia: 'G' + (i % 3), diretoria: i < 12 ? 'DIRA' : 'DIRB', ...(i % 6 === 5 ? { nivel: 'gestor' } : {}) };
    if (i < 20) users[k] = { email: e, name: 'P' + i };
    if (opts.grande && i === 0) for (let j = 0; j < 1400; j++) { const eg = 'g' + j + '@previ.com.br'; pessoas[chave(eg)] = { email: eg, nome: 'G' + j, gerencia: 'GX' + (j % 7), diretoria: j < 1100 ? 'DIRETORIA COM UM NOME MUITO LONGO PARA CONFERIR A QUEBRA' : 'DIRC' }; }
    if (i < 8) { interesse.ta[k] = { status: 'inscrito', confirmedByAdmin: ADM, email: e }; checkin.ta[A1][k] = true; checkin.ta[A2][k] = true; }
    else if (i < 10) { interesse.ta[k] = { status: 'inscrito', confirmedByAdmin: ADM, email: e }; checkin.ta[A1]['outro'] = true; }
    else if (i < 15) interesse.tf[k] = { status: 'inscrito', confirmedByAdmin: ADM, email: e };
    else if (i < 17) interesse.tf[k] = { status: 'interessado', email: e };
  }
  const admins = { [chave(ADM)]: { email: ADM, name: 'ADM' } };
  users[chave(ADM)] = { email: ADM, name: 'ADM' }; users[chave(CONV)] = { email: CONV, name: 'CONV' }; users[chave(COMUM)] = { email: COMUM, name: 'COMUM' };
  const db = {
    'fa-users': users, 'fa-admins': admins, 'fa-diretores': {}, 'fa-facilitadores': {}, 'fa-gerentes': {}, 'fa-espera': {}, 'fa-progress': {}, 'fa-progress-historico': {}, 'fa-reset-signal': {},
    'fa-painel-convidados': { [chave(CONV)]: { email: CONV, name: 'CONVIDADO', addedAt: '2026-11-01T00:00:00.000Z', addedBy: ADM } },
    'publicos-config': { ativo: true },
    eventos: { evT: { nome: 'Oficina Técnicos', publicoDesc: 'Técnicos', vagasPorTurma: 10, percentualMinimo: 75, order: 1 }, evX: { nome: 'Outro evento', order: 2 } },
    turmas: { ta: { label: 'Turma A', eventoKey: 'evT', dias: [A1, A2], horarioInicio: '09:00', horarioFim: '13:00' }, tf: { label: 'Turma F', eventoKey: 'evT', dias: [F1, F2], horarioInicio: '09:00', horarioFim: '13:00' }, tc: { label: 'Turma C', eventoKey: 'evT', dias: [F1], horarioInicio: '14:00', horarioFim: '17:00' } },
    'turmas-config': { ta: { encerrada: true, dataConclusao: A2 }, tc: { cancelamento: { motivo: 'outro', em: '2026-11-01T00:00:00.000Z', por: ADM } } }, 'turmas-interesse': interesse, 'turmas-interesse-log': {}, 'turmas-checkin': checkin,
    'turmas-publico': {}, 'eventos-publico': {}, 'turmas-equipe': {}, 'turmas-sorteio': {}, avaliacoes: {}, pedidos: {}, holocron: {},
    'programa-config': opts.semConfig ? null : { prazo: util(40), eventos: { evT: true }, antecedenciaDiasUteis: 3, limiteParalelo: { tecnicos: 2, gestores: 1 }, ocupacaoEsperada: 70 },
    'programa-calendario': {}, 'programa-config-auditoria': {},
    'programa-publico-alvo': opts.semBase ? null : { vigente: 1, versoes: { 1: { importadaEm: 1, importadaPor: ADM, total: 24, origem: 'teste', pessoas } } }
  };
  return db;
}
function esperado(db) {
  const v = db['programa-publico-alvo'], ver = v && v.versoes[v.vigente];
  return NUC.calcular({ hoje: HOJE, eventos: db.eventos, turmas: db.turmas, config: db['turmas-config'], interesse: db['turmas-interesse'], checkin: db['turmas-checkin'], users: db['fa-users'],
    gerentes: db['fa-gerentes'], diretores: db['fa-diretores'], eventosPublico: {}, turmasPublico: {}, publicosAtivo: true, programa: db['programa-config'] || {}, calendario: db['programa-calendario'] || {},
    base: ver ? { versao: 1, pessoas: ver.pessoas } : null }, ctxN.window.faTurmasUtil, ctxN.window.faPublicosNucleo);
}

let oks = 0, falhas = 0;
const ok = (n, c, d) => { if (c) { oks++; console.log('  ok    ' + n); } else { falhas++; console.error('  FALHA ' + n + (d !== undefined ? ' — ' + JSON.stringify(d) : '')); } };

async function abrir(browser, ctxOpts, cfg, hash) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(String(e).split('\n')[0]));
  await page.addInitScript('window.__CFG = ' + JSON.stringify(Object.assign({ delayDefault: 15 }, cfg)) + ';');
  await page.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FALSO }));
  await page.route('**fonts.googleapis.com**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('**fonts.gstatic.com**', (r) => r.abort());
  await page.goto(BASE + '/index.html' + hash, { waitUntil: 'domcontentloaded' });
  return { ctx, page, erros };
}
const user = (e) => ({ email: e, emailVerified: true, uid: 'u' + chave(e) });
const texto = (page, sel) => page.$eval(sel, (el) => el.textContent.trim()).catch(() => null);
async function esperarPainel(x) {
  try { await x.page.waitForSelector('[data-pnl="bloco-cobertura"]', { timeout: 15000 }); }
  catch (e) {
    console.error('  DIAGNÓSTICO url=' + x.page.url() + ' erros=' + JSON.stringify(x.erros));
    console.error('  DIAGNÓSTICO texto=' + JSON.stringify((await x.page.$eval('#painelConteudo', (el) => el.innerText).catch(() => '(sem #painelConteudo)')).slice(0, 400)));
    console.error('  DIAGNÓSTICO estado=' + await x.page.evaluate(() => JSON.stringify({ sessao: !!(window.faAuth && window.faAuth.getSession()), pronto: window.faAuth && window.faAuth.isPainelReady && window.faAuth.isPainelReady(), pode: window.faAuth && window.faAuth.podePainel && window.faAuth.podePainel(), visivel: !document.getElementById('page-painel').hidden, st: window.faPainelPrograma ? { c: window.faPainelPrograma._estado().carregando, e: window.faPainelPrograma._estado().erro, r: !!window.faPainelPrograma._estado().r } : 'sem modulo' })));
    throw e;
  }
}
/* FA_FOTOS=<pasta>: guarda capturas para conferência visual (não muda nenhuma verificação) */
const foto = async (page, nome) => { if (process.env.FA_FOTOS) await page.screenshot({ path: path.join(process.env.FA_FOTOS, nome + '.png'), fullPage: true }); };
const fotoBloco = async (page, nome) => { if (process.env.FA_FOTOS) { const el = await page.$('[data-pnl="bloco-gaps"]'); if (el) await el.screenshot({ path: path.join(process.env.FA_FOTOS, nome + '.png') }); } };
const semRolagem = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/* GP: bloco 3 · Gaps por diretoria (v3). Para cada público e cada modo, o que a tela mostra é conferido com o recorte do
   núcleo (porPublico[pub]): ordem, GAP, %, total, escala (limite redondo ≥ maior GAP), comprimento das barras, divisor da
   cobertura do recorte, links para as gerências e o caso sem ninguém no recorte. */
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
const escalaEsperada = (m) => { if (!(m > 0)) return 0; for (let p = 1; ; p *= 10) for (const c of (p > 1 ? [2, 4, 5, 6, 8, 10] : [2, 4, 6, 8, 10])) if (c * p >= m) return c * p; };
const lerGaps = (page) => page.evaluate(() => {
  const b = document.querySelector('[data-pnl="bloco-gaps"]'), lis = [...b.querySelectorAll('[data-pnl-dir]')], lista = b.querySelector('[data-pnl="gaps-linhas"]');
  const razao = (el, base) => (el && base ? el.getBoundingClientRect().width / base : null);
  return {
    modo: b.getAttribute('data-modo'), vazio: !!b.querySelector('[data-pnl="gaps-vazio"]'), total: ((b.querySelector('[data-pnl="gaps-total"]') || {}).textContent || '').trim(),
    escala: lista && lista.hasAttribute('data-escala') ? +lista.getAttribute('data-escala') : null, ref: (b.querySelector('[data-pnl="gaps-ref"]') || {}).textContent || null,
    cardOk: b.scrollWidth <= b.clientWidth + 1,
    linhas: lis.map((e) => {
      const g = e.querySelector('.pnl-gaps-gbar'), c = e.querySelector('.pnl-gaps-cbar'), a = e.querySelector('a.pnl-gp-link'), num = g && g.querySelector('b');
      const trilho = g ? parseFloat(getComputedStyle(g, '::before').width) : 0, cw = c ? c.getBoundingClientRect().width : 0;
      return { nome: e.getAttribute('data-pnl-dir'), gap: +e.getAttribute('data-gap'), vazia: e.classList.contains('pnl-gaps-lin--vazia'), href: a ? a.getAttribute('href') : null,
        rg: g ? razao(g.querySelector('i'), trilho) : null, numDentro: !num || num.getBoundingClientRect().right <= g.getBoundingClientRect().right + 1,
        rr: c ? razao(c.querySelector('.pnl-gaps-real'), cw) : null, rp: c ? (c.querySelector('.pnl-gaps-pot') ? razao(c.querySelector('.pnl-gaps-pot'), cw) : 0) : null,
        pct: ((e.querySelector('.pnl-gaps-pct') || {}).textContent || ''), proj: ((e.querySelector('.pnl-gaps-col-proj') || {}).textContent || ''),
        antesRef: !!(e.previousElementSibling && e.previousElementSibling.matches('[data-pnl="gaps-ref"]')) };
    })
  };
});
async function verificarGaps(x, rotulo) {
  const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r);
  const vals = [0, 1, 2, 3, 9, 12, 33, 47, 171, 999, 1001];
  const esc = await x.page.evaluate((v) => v.map((m) => window.faPainelPrograma._escalaGap(m)), vals);
  ok('GP0 escala de pessoas: limite redondo ≥ maior GAP, com metade inteira (0→0, 1→2, 47→50, 171→200, 1001→2000)', JSON.stringify(esc) === JSON.stringify([0, 2, 2, 4, 10, 20, 40, 50, 200, 1000, 2000]), esc);
  const perto = (a, b) => a !== null && Math.abs(a - b) <= 0.02;
  for (const pub of ['todos', 'tecnicos', 'gestores', 'diretores', 'assessores']) {
    await x.page.click('[data-pnl="bloco-gaps"] [data-pnl-pub="' + pub + '"]');
    await x.page.click('[data-pnl-modo="gap"]');
    const R = rp.porPublico[pub], T = R.total, g = await lerGaps(x.page);
    if (!T.total) {
      ok('GP1 ' + pub + ': ninguém no recorte → o bloco diz isso, sem barras nem números', g.vazio && !g.linhas.length && !g.total, g);
      await x.page.click('[data-pnl-modo="cob"]'); const c0 = await lerGaps(x.page);
      ok('GP2 ' + pub + ': ninguém no recorte, também no modo Cobertura', c0.vazio && !c0.linhas.length && c0.ref === null, c0);
      continue;
    }
    const ordG = R.diretorias.map((d, i) => ({ d, i })).sort((a, b) => (!a.d.total) - (!b.d.total) || b.d.gap - a.d.gap || a.i - b.i).map((o) => o.d);
    const max = escalaEsperada(Math.max(0, ...R.diretorias.map((d) => d.gap)));
    ok('GP1 ' + pub + ' · Pessoas a alcançar: maior GAP primeiro, todas as diretorias, GAP e total do recorte, escala ' + max + ', barras na escala, número na ponta sem vazar',
      g.modo === 'gap' && JSON.stringify(g.linhas.map((l) => [l.nome, l.gap])) === JSON.stringify(ordG.map((d) => [d.nome, d.gap])) &&
      g.total.startsWith(String(T.gap)) && g.total.includes('público ' + T.total + ' − realizado ' + T.realizou + ' − participação potencial ' + (T.projetados - T.realizou) + ' = falta ' + T.gap) && g.escala === max &&
      g.linhas.every((l, i) => l.vazia === !ordG[i].total && (l.vazia || (perto(l.rg, max ? ordG[i].gap / max : 0) && l.numDentro))) &&
      g.linhas.every((l, i) => l.href === '#painel?v=diretorias&d=' + encodeURIComponent(ordG[i].nome) + '&de=bloco-gaps') && g.cardOk, { g, max, T: { gap: T.gap, total: T.total } });
    await x.page.click('[data-pnl-modo="cob"]');
    const c = await lerGaps(x.page), ordC = R.diretorias;
    let pos = -1; ordC.forEach((d, i) => { if (pos < 0 && i > 0 && d.total && d.cobertura >= T.cobertura && ordC[i - 1].cobertura < T.cobertura) pos = i; });
    ok('GP2 ' + pub + ' · Cobertura (%): menor cobertura primeiro (a ordem do núcleo), realizado e projetada de cada diretoria, barras de 0 a 100%, total do recorte',
      c.modo === 'cob' && (await x.page.getAttribute('[data-pnl-modo="cob"]', 'aria-pressed')) === 'true' && JSON.stringify(c.linhas.map((l) => l.nome)) === JSON.stringify(ordC.map((d) => d.nome)) &&
      c.linhas.every((l, i) => { const d = ordC[i]; return !d.total ? l.vazia : l.pct.startsWith(f1(d.cobertura) + '%') && l.proj === f1(d.coberturaProjetada) + '%' && perto(l.rr, d.cobertura / 100) && perto(l.rp, (d.coberturaProjetada - d.cobertura) / 100); }) &&
      c.total.startsWith(f1(T.cobertura) + '%') && c.total.includes('projetada ' + f1(T.coberturaProjetada) + '%') && c.cardOk, { c, T: { cob: T.cobertura, proj: T.coberturaProjetada } });
    ok('GP3 ' + pub + ' · divisor na cobertura do recorte (' + f1(T.cobertura) + '%): entre quem está abaixo e quem está no nível ou acima',
      pos < 0 ? c.ref === null : (c.ref || '').includes(f1(T.cobertura) + '%') && c.linhas.findIndex((l) => l.antesRef) === pos, { pos, ref: c.ref });
  }
  await x.page.click('[data-pnl="bloco-gaps"] [data-pnl-pub="todos"]'); await x.page.click('[data-pnl-modo="gap"]');
  await x.page.click('[data-pnl-modo="cob"]'); await x.page.click('[data-pnl="atualizar"]'); await x.page.waitForTimeout(600);
  ok('GP4 o modo escolhido sobrevive a "Atualizar dados"', (await x.page.getAttribute('[data-pnl="bloco-gaps"]', 'data-modo')) === 'cob');
  await fotoBloco(x.page, rotulo.slice(0, 3) + '-gaps-cobertura');
  await x.page.click('[data-pnl-modo="gap"]');
  await fotoBloco(x.page, rotulo.slice(0, 3) + '-gaps-pessoas');
}
/* GP5: números grandes e nome longo de diretoria, no tamanho real (cartão da coluna no computador; tela de 375 px) */
async function gapsGrandes(browser, rotulo, ctxOpts) {
  const db = banco({ grande: true });
  const x = await abrir(browser, ctxOpts, { db, user: user(ADM) }, '#painel');
  await esperarPainel(x);
  for (const modo of ['gap', 'cob']) {
    await x.page.click('[data-pnl-modo="' + modo + '"]');
    const g = await lerGaps(x.page);
    ok('GP5 ' + rotulo + ' · ' + modo + ': com GAP de ' + Math.max(...g.linhas.map((l) => l.gap)) + ' e nome longo, nada vaza do cartão nem da página; escala ' + (g.escala === null ? '—' : g.escala),
      g.cardOk && await semRolagem(x.page) && g.linhas.every((l) => l.numDentro) && (modo === 'cob' || g.escala === escalaEsperada(Math.max(...g.linhas.map((l) => l.gap)))), g);
    await fotoBloco(x.page, rotulo.slice(0, 3) + '-gaps-grande-' + modo);
  }
  ok('GP6 ' + rotulo + ' · nenhum erro de JavaScript no cenário grande', !x.erros.length, x.erros);
  await x.ctx.close();
}

async function rodada(browser, rotulo, ctxOpts) {
  console.log('\n== ' + rotulo + ' ==');
  /* A + N: admin */
  let db = banco(), r = esperado(db);
  let x = await abrir(browser, ctxOpts, { db, user: user(ADM) }, '#painel');
  await esperarPainel(x);
  ok('A1 admin abre o painel', await x.page.isVisible('#page-painel'));
  ok('A2 menu Painel visível para admin', await x.page.evaluate(() => !document.querySelector('.nav-link-painel').hidden));
  ok('N1 realizados = núcleo', (await texto(x.page, '[data-pnl="realizou"]')) === String(r.realizou), [await texto(x.page, '[data-pnl="realizou"]'), r.realizou]);
  ok('N2 público = núcleo (base vigente)', (await texto(x.page, '[data-pnl="publico"]')) === String(r.N));
  ok('N3 pendentes = núcleo', (await texto(x.page, '[data-pnl="pendentes"]')) === String(r.pendentes));
  ok('N3f pessoas treinadas num quadro separado da cobertura', !(await x.page.$('.pnl-cob [data-pnl="treinados"]')) && /outra conta/.test(await texto(x.page, '[data-pnl="treinados"]')));
  ok('N3b pessoas treinadas (alunos + facilitadores) = núcleo', (await texto(x.page, '[data-pnl="treinados-total"]')) === String(r.treinados.total) && (await texto(x.page, '[data-pnl="treinados-facilitadores"]')) === String(r.treinados.facilitadores), [await texto(x.page, '[data-pnl="treinados"]'), r.treinados]);
  { const dv = r.divisaoBase, t = async (s) => texto(x.page, '[data-pnl="' + s + '"]');
    ok('N3c base oficial = fez + não fez + não vai fazer + facilitadores (núcleo)', (await t('base-total')) === String(dv.total) && (await t('base-fez')) === String(dv.fez) && (await t('base-nao-fez')) === String(dv.naoFez) && (await t('base-nao-vai')) === String(dv.naoVai) && (await t('base-facilitadores')) === String(dv.facilitadores) && dv.fez + dv.naoFez + dv.naoVai + dv.facilitadores === dv.total, [await t('divisao-base'), dv]); }
  { const dv = r.divisaoBase, nf = r.faltam, t = async (s) => Number(await texto(x.page, '[data-pnl="' + s + '"]'));
    ok('N3d "Quem está na planilha": ainda não fez aberto nas categorias da Mobilização (inscritas, interessadas, faltaram, sem inscrição, sem cadastro), somando', (await t('base-nf-inscrita')) === nf.inscrita && (await t('base-nf-interessada')) === nf.interessada && (await t('base-nf-faltou')) === nf.faltou && (await t('base-nf-sem-inscricao')) === nf['sem-inscricao'] && (await t('base-nf-sem-cadastro')) === nf['sem-cadastro'] && nf.inscrita + nf.chamar === dv.naoFez, nf);
    const aba = await x.page.evaluate(() => (window.faPainelPrograma._planilha('todos').find((a) => a.nome === 'Planilha por categoria') || { linhas: [] }).linhas.map((l) => l[4]));
    const conta = (c) => aba.filter((x) => x === c).length;
    ok('N3e Excel: aba "Planilha por categoria" com uma linha por pessoa da planilha e as mesmas contas', aba.length === dv.total && conta('Fez') === dv.fez && conta('Facilitador') === dv.facilitadores && conta('Não realizado (com justificativa)') === dv.naoVai && conta('Não realizado (sem justificativa)') === dv.naoFez, [aba.length, dv]); }
  if (process.env.FA_FOTOS) await x.page.locator('[data-pnl="bloco-cobertura"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'cobertura-' + ctxOpts.viewport.width + '.png') });
  ok('N4 os quatro blocos', (await x.page.$$('[data-pnl^="bloco-"]')).length === 4);
  ok('N5 decisões = as do núcleo (no máximo três, na mesma ordem)', JSON.stringify(await x.page.$$eval('[data-pnl-decisao]', (l) => l.map((e) => e.getAttribute('data-pnl-decisao')))) === JSON.stringify(r.decisoes.map((d) => d.tipo)));
  { const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); ok('N7 bloco 3 abre no modo Pessoas a alcançar; o total do resumo é o GAP do núcleo e os GAPs das diretorias somam ele', (await x.page.getAttribute('[data-pnl="bloco-gaps"]', 'data-modo')) === 'gap' && (await x.page.getAttribute('[data-pnl-modo="gap"]', 'aria-pressed')) === 'true' && (await texto(x.page, '[data-pnl="gaps-total"]')).startsWith(String(rp.gapProjetado)) && (await x.page.$$eval('[data-pnl="bloco-gaps"] [data-pnl-dir]', (l) => l.reduce((a, e) => a + +e.getAttribute('data-gap'), 0))) === rp.gapProjetado); }
  await verificarGaps(x, rotulo);
  { const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); const tom = rp.realizou + rp.maxPlanejado >= rp.meta ? 'ok' : rp.fatores.calendario ? 'decisao' : 'acao'; ok('N12 veredito da Viabilidade no tom do núcleo, sem "inviável"', (await x.page.getAttribute('[data-pnl="veredito"]', 'data-tom')) === tom && !/inviável/i.test(await texto(x.page, '[data-pnl="veredito"]')), [tom, await texto(x.page, '[data-pnl="veredito"]')]); }
  ok('N8 gaps por diretoria: todas as diretorias do núcleo aparecem, nenhuma suprimida', (await x.page.$$('[data-pnl="bloco-gaps"] [data-pnl-dir]')).length === r.diretorias.length && r.diretorias.length > 0, [(await x.page.$$('[data-pnl="bloco-gaps"] [data-pnl-dir]')).length, r.diretorias.length]);
  { const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); const tx = await texto(x.page, '[data-pnl="realista"]'); ok('N9 cenário realista na Viabilidade (ocupação 70%) com o % e o que faltaria do núcleo', !!rp.realista && tx.includes('ocupação esperada de 70%') && tx.includes(String(rp.realista.pctEsperado).replace('.', ',')) && tx.includes('faltariam ' + rp.realista.falta), tx); }
  ok('N10 Viabilidade diz a premissa do cenário máximo (todas as turmas planejadas lotam)', /todas as turmas planejadas lotam/.test(await texto(x.page, '[data-pnl="premissa-maximo"]')));
  ok('N6 horário da leitura exibido', /Dados lidos em \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/.test(await texto(x.page, '[data-pnl="lido"]')));
  ok('L1 sem rolagem lateral (visão executiva)', await semRolagem(x.page));
  await foto(x.page, rotulo.slice(0, 3) + '-executiva');
  let pv = await verificarTela(x.page, { escopo: '#page-painel', largura: ctxOpts.viewport.width });
  ok('V1 padrão visual (cor de link, contraste, voltar, um amarelo por cartão, foco, rolagem) na visão executiva', !pv.length, pv.slice(0, 3));
  /* U: atualizar com mudança no banco e leitura lenta */
  await x.page.evaluate((k) => { const c = window.__CFG; c.delays = { 'turmas-checkin': 700 }; const t = c.db['turmas-checkin']; Object.keys(t.ta).forEach((d) => { t.ta[d][k] = true; }); c.db['turmas-interesse'].ta[k] = { status: 'inscrito', confirmedByAdmin: 'adm@previ.com.br' }; }, chave('p20@previ.com.br'));
  await x.page.click('[data-pnl="atualizar"]');
  await x.page.waitForTimeout(150);
  ok('U1 "Atualizando…" durante a leitura, botão desabilitado', (await texto(x.page, '[data-pnl="atualizar"]')) === 'Atualizando…' && await x.page.$eval('[data-pnl="atualizar"]', (b) => b.disabled));
  await x.page.waitForFunction(() => { const b = document.querySelector('[data-pnl="atualizar"]'); return b && b.textContent.trim() === 'Atualizar dados'; }, null, { timeout: 8000 });
  ok('U2 a mudança no banco aparece depois de atualizar', (await texto(x.page, '[data-pnl="realizou"]')) === String(r.realizou + 1));
  await x.page.evaluate(() => { window.__CFG.fail = ['turmas-interesse']; window.__CFG.delays = {}; });
  await x.page.click('[data-pnl="atualizar"]');
  await x.page.waitForSelector('[data-pnl="erro"]', { timeout: 8000 });
  ok('U3 leitura que falha: erro visível, números anteriores mantidos com o horário deles', (await texto(x.page, '[data-pnl="realizou"]')) === String(r.realizou + 1) && /números exibidos são de/.test(await texto(x.page, '[data-pnl="erro"]')));
  await x.page.evaluate(() => { window.__CFG.fail = []; });
  /* C: consultas */
  for (const v of ['diretorias', 'mobilizacao', 'ausencias', 'capacidade', 'evolucao']) {
    await x.page.evaluate((v) => { location.hash = '#painel?v=' + v; }, v);
    await x.page.waitForTimeout(250);
    const h1 = await texto(x.page, '#painelConteudo h1');
    if (v === 'capacidade') { const vis = (sel) => x.page.$$eval(sel, (l) => l.filter((e) => e.getBoundingClientRect().height > 0).length); const com = await vis('.pnl-cal .pnl-t--nt, .pnl-cal .pnl-t--ng'); const reais = await vis('.pnl-cal .pnl-t--t, .pnl-cal .pnl-t--g'); await x.page.click('[data-pnl-sim="sem"]'); const sem = await vis('.pnl-cal .pnl-t--nt, .pnl-cal .pnl-t--ng'); const reais2 = await vis('.pnl-cal .pnl-t--t, .pnl-cal .pnl-t--g'); const legSem = await vis('.pnl-leg-sim'); const pres = await x.page.getAttribute('[data-pnl-sim="sem"]', 'aria-pressed'); await x.page.click('[data-pnl-sim="com"]'); const volta = await vis('.pnl-cal .pnl-t--nt, .pnl-cal .pnl-t--ng'); ok('C capacidade: calendário Com/Sem simulação — "Sem" esconde só as turmas simuladas (e a legenda delas); "Com" volta', com > 0 && sem === 0 && reais2 === reais && reais > 0 && legSem === 0 && pres === 'true' && volta === com, { com, sem, reais, reais2, legSem, pres, volta }); }
    if (v === 'capacidade') { const ev = await x.page.$$eval('#painelConteudo [data-pnl="turma-evento"]', (l) => l.map((e) => e.textContent)); const th = await x.page.$$eval('#painelConteudo .pnl-tabela', (t) => [...t[t.length - 1].querySelectorAll('thead th')].slice(0, 2).map((e) => e.textContent)); ok('C capacidade: Turmas do programa com Evento e Turma em colunas separadas', th[0] === 'Evento' && th[1] === 'Turma' && ev.length === r.turmas.length && ev.every((e) => e === 'Oficina Técnicos'), { th, ev }); }
    if (v === 'capacidade') { const pub = await x.page.$$eval('[data-pnl="turmas-programa"] tbody tr', (l) => l.map((e) => e.children[3].textContent)); ok('C capacidade: coluna Público mostra o parâmetro Público-alvo do evento (nada fixo)', pub.length === r.turmas.length && pub.every((p) => p === 'Técnicos'), pub); }
    if (v === 'capacidade') { await x.page.selectOption('#pnlFSit', 'cancelada'); const vis = await x.page.$$eval('[data-pnl="turmas-programa"] tbody tr', (l) => l.filter((e) => !e.hidden).map((e) => e.children[1].textContent)); const cont = await texto(x.page, '[data-pnl="turmas-contagem"]'); await x.page.selectOption('#pnlFSit', ''); const todas = await x.page.$$eval('[data-pnl="turmas-programa"] tbody tr', (l) => l.filter((e) => !e.hidden).length); const alt = await x.page.evaluate(() => { const w = document.querySelector('[data-pnl="turmas-programa"] .table-scroll-wrap'); return { max: parseFloat(getComputedStyle(w).maxHeight), vh: innerHeight }; }); ok('C capacidade: filtros de Turmas do programa (situação cancelada = só a Turma C, contagem; Todos volta tudo) e o quadro cabe abaixo do menu', vis.length === 1 && vis[0] === 'Turma C' && cont === '1 de ' + r.turmas.length + ' turmas' && todas === r.turmas.length && (ctxOpts.viewport.width >= 1180 ? alt.max === null || isNaN(alt.max) : alt.max <= Math.max(260, alt.vh - 220)), { vis, cont, todas, alt }); }
    if (v === 'mobilizacao') { const pl = await x.page.evaluate(() => window.faPainelPrograma._planilha()); const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); const n = (nome) => (pl.find((a) => a.nome === nome) || { linhas: [] }).linhas.length; ok('X1 admin vê "Exportar Excel com os nomes"; abas = números do painel (Todas, cada categoria de quem falta)', await x.page.isVisible('[data-pnl="exportar"]') && n('Todas') === rp.N && n('Sem cadastro') === rp.faltam['sem-cadastro'] && n('Com cadastro, sem inscrição') === rp.faltam['sem-inscricao'] && n('Interessadas sem inscrição') === rp.faltam.interessada && n('Já inscritas') === rp.faltam.inscrita && n('Realizaram') === rp.realizou && n('Faltaram, sem nova inscrição') === rp.faltam.faltou && n('Não vão fazer') === rp.faltam['nao-vai'] && pl.every((a) => a.cab[0] === 'Nome' && a.cab[1] === 'E-mail'), pl.map((a) => [a.nome, a.linhas.length])); const [dl] = await Promise.all([x.page.waitForEvent('download', { timeout: 15000 }), x.page.click('[data-pnl="exportar"]')]); ok('X2 o clique baixa o arquivo .xlsx e avisa com o horário dos dados', /^painel-programa-pessoas-\d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.suggestedFilename()) && /Arquivo gerado/.test(await texto(x.page, '[data-pnl="exportar-msg"]')), dl.suggestedFilename()); }
    if (v === 'mobilizacao') {
      /* M: cada número da Mobilização abre as pessoas dele (admin geral), uma situação por vez, sem sair da página */
      const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r);
      const F = rp.faltam, espera = { inscrita: F.inscrita, interessada: F.interessada, faltou: F.faltou, 'sem-inscricao': F['sem-inscricao'], 'sem-cadastro': F['sem-cadastro'], 'nao-vai': F['nao-vai'] };
      ok('MB0 a conta fecha: já inscritas + a chamar + não vão fazer = público − realizou, e as linhas somam o total da tela', F.total === rp.N - rp.realizou && F.inscrita + F.chamar + F['nao-vai'] === F.total && Object.values(espera).reduce((a, b) => a + b, 0) === F.total && (await texto(x.page, '[data-pnl="mob-total"]')) === String(F.total) && (await texto(x.page, '[data-pnl="mob-chamar"]')) === String(F.chamar), F);
      const botoes = await x.page.$$eval('[data-pnl-ver]', (l) => l.map((b) => [b.getAttribute('data-pnl-ver'), b.textContent]));
      ok('MB1 cada linha com número maior que zero tem "Ver as N pessoas" com o número da linha', botoes.length > 0 && botoes.length === Object.values(espera).filter(Boolean).length && botoes.every(([c, t]) => espera[c] && (espera[c] === 1 ? /^Ver a pessoa/.test(t) : t.startsWith('Ver as ' + espera[c] + ' pessoas'))), { botoes, espera });
      for (const [c] of botoes) {
        await x.page.click('[data-pnl-ver="' + c + '"]'); await x.page.waitForTimeout(150);
        const lis = await x.page.$$eval('[data-pnl="mob-lista"] li', (l) => l.length);
        const abertos = await x.page.$$eval('[data-pnl-ver][aria-expanded="true"]', (l) => l.map((b) => b.getAttribute('data-pnl-ver')));
        ok('MB2 "' + c + '" abre a lista com as ' + espera[c] + ' pessoas, só ele aberto', lis === espera[c] && abertos.length === 1 && abertos[0] === c && await x.page.isVisible('[data-pnl="mob-lista"]'), { lis, abertos });
        /* MB5: agrupada por diretoria (grupos em ordem), nomes em ordem alfabética dentro de cada uma; o filtro Diretoria
           mostra só o grupo escolhido, com a contagem da opção, e "Todas" volta tudo */
        const grupos = await x.page.$$eval('[data-pnl="mob-lista"] [data-pnl-mob-grupo]', (l) => l.map((g) => ({ d: g.getAttribute('data-pnl-mob-grupo'), nomes: [...g.querySelectorAll('li > span:first-child')].map((s) => s.textContent) })));
        const emOrdem = (a) => a.every((v, i) => !i || a[i - 1].localeCompare(v, 'pt-BR') <= 0);
        ok('MB5 "' + c + '": um grupo por diretoria, em ordem, e nomes em ordem alfabética em cada grupo', grupos.length > 0 && emOrdem(grupos.map((g) => g.d).filter((d) => d !== '-')) && grupos.every((g) => emOrdem(g.nomes)) && grupos.reduce((a, g) => a + g.nomes.length, 0) === espera[c], grupos);
        const opcoes = await x.page.$$eval('#pnlMobDir option', (l) => l.map((o) => [o.value, o.textContent]));
        if (grupos.length > 1) {
          let filtroOk = opcoes.length === grupos.length + 1 && opcoes[0][1] === 'Todas (' + espera[c] + ')';
          for (const [v, t] of opcoes.slice(1)) {
            await x.page.selectOption('#pnlMobDir', v);
            const vis = await x.page.$$eval('[data-pnl="mob-lista"] [data-pnl-mob-grupo]', (l) => l.filter((g) => !g.hidden).map((g) => [g.getAttribute('data-pnl-mob-grupo'), g.querySelectorAll('li').length]));
            filtroOk = filtroOk && vis.length === 1 && vis[0][0] === v && t.endsWith('(' + vis[0][1] + ')');
          }
          await x.page.selectOption('#pnlMobDir', '');
          filtroOk = filtroOk && (await x.page.$$eval('[data-pnl="mob-lista"] [data-pnl-mob-grupo]', (l) => l.every((g) => !g.hidden)));
          ok('MB6 "' + c + '": filtro Diretoria mostra só a escolhida, com a contagem da opção; "Todas" volta tudo', filtroOk, opcoes);
        } else ok('MB6 "' + c + '": uma diretoria só → sem filtro (nada a escolher)', !opcoes.length, opcoes);
        if (c === 'inscrita') await foto(x.page, rotulo.slice(0, 3) + '-mobilizacao-lista');
      }
      if (botoes.length) {
        const ultimo = botoes[botoes.length - 1][0];
        await x.page.click('[data-pnl-ver="' + ultimo + '"]'); await x.page.waitForTimeout(150);
        ok('MB3 tocar de novo no aberto fecha a lista', !(await x.page.isVisible('[data-pnl="mob-lista"]')) && (await x.page.$$('[data-pnl-ver][aria-expanded="true"]')).length === 0);
        const cor = await x.page.$eval('[data-pnl-ver]', (b) => getComputedStyle(b).color);
        ok('MB4 "Ver as pessoas" é link textual ciano claro (padrão visual), não a cor do navegador', cor === 'rgb(122, 240, 232)', cor);
      }
    }
    if (v === 'capacidade' && ctxOpts.viewport.width < 1180) { const fixo =await x.page.evaluate(() => { const w = [...document.querySelectorAll('#painelConteudo .table-scroll-wrap')].filter((e) => e.querySelector('.pnl-tabela tbody')).sort((p, q) => q.querySelectorAll('tbody tr').length - p.querySelectorAll('tbody tr').length)[0]; const th = w.querySelector('thead th'); const alt = w.style.maxHeight; w.style.maxHeight = '140px'; w.scrollTop = w.scrollHeight; const rolou = w.scrollTop > 0, d = Math.abs(th.getBoundingClientRect().top - w.getBoundingClientRect().top); w.scrollTop = 0; w.style.maxHeight = alt; return { rolou, d, fundo: getComputedStyle(th).backgroundColor }; }); ok('C capacidade: ao rolar a tabela de turmas, os títulos das colunas continuam à vista, com fundo opaco', fixo.rolou && fixo.d < 2 && !/rgba(.*, 0)|transparent/.test(fixo.fundo), fixo); }
    /* 09/12: rolando a PÁGINA, os títulos das colunas param logo abaixo do menu (o quadro com rolagem própria sumia, com os
       títulos, embaixo dele). No computador, toda tabela do painel; no celular, a de Ausências, que cabe na largura. */
    if (ctxOpts.viewport.width >= 1180 ? ['ausencias', 'capacidade'].includes(v) : v === 'ausencias') {
      const tabs = await x.page.evaluate(async () => {
        const out = [], el = document.scrollingElement;
        for (const t of document.querySelectorAll('#painelConteudo .pnl-tabela')) {
          if (!t.tBodies[0].rows.length) continue;
          const extras = []; while (t.getBoundingClientRect().height < innerHeight * 1.5) { const c = t.tBodies[0].rows[0].cloneNode(true); extras.push(c); t.tBodies[0].appendChild(c); }
          const r0 = t.getBoundingClientRect(); el.scrollTo({ top: el.scrollTop + r0.top + r0.height / 2 - 300, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 200));
          const th = t.querySelector('thead th'), b = th.getBoundingClientRect(), w = t.parentElement;
          out.push({ larg: Math.round(t.getBoundingClientRect().width) + ' em ' + w.clientWidth, dist: Math.round(b.top - document.querySelector('.nav').getBoundingClientRect().bottom), visivel: !!(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) || document.body).closest('thead'), fundo: getComputedStyle(th).backgroundColor, cabe: t.getBoundingClientRect().right <= w.getBoundingClientRect().right + 1 });
          extras.forEach((c) => c.remove());
        }
        el.scrollTo({ top: 0, behavior: 'instant' }); return out;
      });
      ok('C ' + v + ': rolando a página, os títulos das colunas ficam à vista logo abaixo do menu e a tabela cabe no cartão', tabs.length && tabs.every((t) => Math.abs(t.dist) <= 1 && t.visivel && t.cabe && !/rgba(.*, 0)|transparent/.test(t.fundo)), tabs);
    }
    await foto(x.page, rotulo.slice(0, 3) + '-' + v);
    if (v === 'ausencias' && r.ausenciasPorTurma.length) {   /* 02/12: data de realização da turma e ausências centralizadas */
      const t = await x.page.evaluate(() => { const tb = [...document.querySelectorAll('#painelConteudo .pnl-tabela')].find((e) => /Registro de presença/.test(e.textContent)); return tb && { cab: [...tb.querySelectorAll('thead th')].map((h) => h.textContent), datas: [...tb.querySelectorAll('[data-pnl-aus-data]')].map((c) => c.textContent), centro: [...tb.querySelectorAll('td.pnl-c, th.pnl-c')].every((c) => getComputedStyle(c).textAlign === 'center') }; });
      const br = (d) => d.split('-').reverse().join('/');
      ok('AU1 ausências por turma: coluna Data de realização (a da turma, em ordem) e Ausências centralizada', t && t.cab.join('|') === 'Turma|Data de realização|Ausências|Registro de presença' && JSON.stringify(t.datas) === JSON.stringify(r.ausenciasPorTurma.map((x) => br(x.data))) && t.centro, t);
      const tot = await x.page.$$eval('#painelConteudo [data-pnl="aus-total"] td', (l) => l.map((c) => c.textContent).join('|'));
      ok('AU2 linha Total: soma das ausências das turmas, igual às ocorrências', tot === 'Total||' + r.ausenciasPorTurma.reduce((s, x) => s + x.ausencias, 0) + '|' && r.ausenciasPorTurma.reduce((s, x) => s + x.ausencias, 0) === r.ausencias.ocorrencias, [tot, r.ausencias.ocorrencias]);
    }
    if (v === 'mobilizacao') {
      /* MB8: cada interessada sem inscrição tem um link de verdade para o lugar onde se confirma — a turma do interesse no
         ADMIN › Eventos (#admin?turma=…&p=…), que abre o evento e a turma e destaca a linha da pessoa, com o botão Confirmar */
      await x.page.click('[data-pnl-ver="interessada"]'); await x.page.waitForTimeout(150);
      if (process.env.FA_FOTOS) { const el = await x.page.$('[data-pnl="mob-lista"]'); if (el) await el.screenshot({ path: path.join(process.env.FA_FOTOS, rotulo.slice(0, 3) + '-mobilizacao-interessadas.png') }); }
      const links = await x.page.$$eval('[data-pnl="mob-lista"] li', (l) => l.map((li) => { const a = li.querySelector('a.pnl-mob-confirmar'); return a && { href: a.getAttribute('href'), cor: getComputedStyle(a).color }; }));
      const nInt = r.porSit.interessada, corNav = ['rgb(0, 0, 238)', 'rgb(85, 26, 139)'];
      ok('MB8 cada interessada tem "Confirmar na turma" (nunca na cor do navegador), apontando para a turma e a pessoa', nInt > 0 && links.length === nInt && links.every((a) => a && /^#admin\?turma=tf&p=[^&]+$/.test(a.href) && !corNav.includes(a.cor)), links);
      const alvo = links[0].href, pessoa = decodeURIComponent(alvo.split('&p=')[1]);
      await x.page.click('[data-pnl="mob-lista"] a.pnl-mob-confirmar');
      /* espera a linha destacada E à vista: a carga do ADMIN pode redesenhar a aba mais de uma vez (rede lenta, CI) */
      const linhaAVista = () => { const tr = document.querySelector('#turma-card-tf tr.turma-linha-destaque'), q = tr && tr.getBoundingClientRect(); return !!(q && q.height && q.top >= 0 && q.bottom <= innerHeight); };
      await esperarCondicao(x.page, linhaAVista, undefined, { limite: 10000, descricao: 'linha da interessada destacada e à vista na turma do ADMIN' });
      /* MB10: conteúdo que chega depois ACIMA da turma (lista de espera, avisos — o que acontecia no CI) não tira a linha da tela */
      await x.page.evaluate(() => { const d = document.createElement('div'); d.id = 'mb10Empurra'; d.style.height = '900px'; const c = document.getElementById('adminInterests'); c.insertBefore(d, c.firstChild); });
      let mb10 = true;
      try { await esperarCondicao(x.page, linhaAVista, undefined, { limite: 3000, descricao: 'linha de volta à vista depois de conteúdo novo acima' }); } catch (e) { mb10 = false; }
      ok('MB10 conteúdo que entra acima da turma logo depois da chegada não tira a linha da pessoa da tela', mb10);
      await x.page.evaluate(() => { const d = document.getElementById('mb10Empurra'); if (d) d.remove(); });
      await esperarCondicao(x.page, linhaAVista, undefined, { limite: 3000, descricao: 'linha à vista depois de retirar o conteúdo de teste' });
      const adm = await x.page.evaluate((pessoa) => {
        const card = document.getElementById('turma-card-tf'), tr = card && card.querySelector('tr.turma-linha-destaque');
        const q = tr && tr.getBoundingClientRect();
        return { hash: location.hash, aba: !!document.querySelector('#adminPanelInteresses.active'), corpo: card && getComputedStyle(card.querySelector('.turma-admin-body')).display,
          pessoa: !!(tr && tr.querySelector('[data-ekey="' + pessoa + '"]')), confirmar: !!(tr && tr.querySelector('.cf-confirm-btn')), naTela: !!(q && q.top >= 0 && q.bottom <= innerHeight) };
      }, pessoa);
      ok('MB9 o link abre ADMIN › Eventos na turma, aberta, com a linha da pessoa destacada e à vista, e o botão Confirmar nela', adm.hash === alvo && adm.aba && adm.corpo !== 'none' && adm.pessoa && adm.confirmar && adm.naTela, adm);
      await foto(x.page, rotulo.slice(0, 3) + '-mobilizacao-confirmar-admin');
    }
    if (v === 'capacidade') {   /* 02/12/2026: "Inscritas no encontro" escreve a conta (total = soma das partes, iguais ao núcleo) */
      const cel = await x.page.$$eval('#painelConteudo [data-pnl="turmas-programa"] tbody tr', (l) => l.map((tr) => [tr.children[1].textContent, tr.querySelector('[data-pnl="turma-conta"]').textContent.replace(/s+/g, ' ').trim()]));
      const esp = await x.page.evaluate(() => window.faPainelPrograma._estado().r.turmas.map((t) => {
        if (t.realizados == null) return [t.label, '—'];
        const n = (v, a, b) => (v === 1 ? a : b), p = [t.realizados + ' ' + n(t.realizados, 'realizou', 'realizaram')];
        if (t.faltaram) p.push(t.faltaram + ' ' + n(t.faltaram, 'faltou', 'faltaram'));
        if (t.faltaramSairam) p.push(t.faltaramSairam + ' ' + n(t.faltaramSairam, 'faltou e saiu', 'faltaram e saíram'));
        if (t.foraDoPublico) p.push(t.foraDoPublico + ' fora do público');
        if (t.naoVerificaveis) p.push(t.naoVerificaveis + ' sem presença conferida');
        return [t.label, (t.realizados + (t.faltaram || 0) + (t.faltaramSairam || 0) + (t.foraDoPublico || 0) + (t.naoVerificaveis || 0)) + ' = ' + p.join(' + ')]; }));
      const cab = await texto(x.page, '#painelConteudo [data-pnl="turmas-programa"] thead');
      ok('C capacidade: "Inscritas no encontro" escreve a conta de cada turma encerrada (= núcleo) e "Na turma hoje" no lugar de Ocupação', JSON.stringify(cel) === JSON.stringify(esp) && /Na turma hoje/.test(cab) && !/Ocupação/.test(cab) && /Inscritas no encontro/.test(await texto(x.page, '#painelConteudo [data-pnl="turmas-nota"]')), [cel.slice(0, 3), esp.slice(0, 3)]);
    }
    if (v === 'capacidade') { const ta = r.turmas.find((t) => t.key === 'ta'), tf = r.turmas.find((t) => t.key === 'tf'); const cel = await x.page.$$eval('#painelConteudo [data-pnl="turmas-programa"] tbody tr', (l) => l.map((tr) => [tr.children[1].textContent, tr.querySelector('[data-pnl="turma-realizados"]').textContent])); const de = (n) => (cel.find((c) => c[0] === n) || [])[1]; ok('C capacidade: coluna Realizaram — encerrada mostra quem realizou nela (núcleo = 8, os de presença nos 2 dias; a tela, 9, com a p20 marcada na etapa U); turma não encerrada mostra —', ta.realizados === 8 && tf.realizados === null && de('Turma A') === '9' && de('Turma F') === '—', { ta: ta.realizados, tf: tf.realizados, cel }); }
    if (v === 'capacidade') { const pd = await texto(x.page, '#painelConteudo [data-pnl="premissa-dia"]'); ok('C capacidade: sem facilitação configurada, a premissa diz a regra padrão (um período por dia; gestores e sem público de cargo sozinhas no dia)', /até 2 turmas de técnicos no mesmo dia/.test(pd) && /ocupa o dia inteiro/.test(pd) && !(await x.page.$('#painelConteudo [data-pnl="premissa-facilitacao"]')), pd); }
    if (v === 'capacidade') {
      const sel = '#painelConteudo [data-pnl-ajuda-de="deficitCalendario"]', btn = '#painelConteudo [data-pnl-ajuda="deficitCalendario"]', vis = () => x.page.$eval(sel, (e) => !e.hidden && e.offsetHeight > 0);
      const n = await x.page.$eval('#painelConteudo [data-pnl-ajuda]', (b) => b.closest('table').querySelectorAll('tbody tr:not(.pnl-ajuda-linha)').length), nb = await x.page.$$eval('#painelConteudo [data-pnl-ajuda]', (l) => l.length), antes = await vis();
      await x.page.click(btn); const aberta = await vis(), txt = await texto(x.page, sel), exp = await x.page.$eval(btn, (e) => e.getAttribute('aria-expanded'));
      await x.page.click('#painelConteudo [data-pnl-ajuda="margemUsada"]'); const troca = !(await vis()) && await x.page.$eval('#painelConteudo [data-pnl-ajuda-de="margemUsada"]', (e) => !e.hidden);
      await x.page.keyboard.press('Escape'); const esc = await x.page.$eval('#painelConteudo [data-pnl-ajuda-de="margemUsada"]', (e) => e.hidden);
      await x.page.click(btn); await x.page.click(sel + ' .ajuda-campo-fechar'); const fechou = !(await vis());
      ok('C capacidade: ⓘ em cada linha da tabela de capacidade — fechado de início; abre a explicação embaixo (déficit de calendário), uma por vez, fecha no Esc e no "Fechar explicação"', n === nb && nb >= 12 && !antes && aberta && exp === 'true' && /não cabem mais no calendário/.test(txt) && troca && esc && fechou, { n, nb, antes, aberta, exp, txt, troca, esc, fechou });
    }
    if (v === 'capacidade') { const tf = r.turmas.find((t) => t.key === 'tf'); const qts = await x.page.$$eval('#painelConteudo .pnl-cal .pnl-t--t', (l) => l.filter((e) => /Turma F/.test(e.textContent) && e.querySelector('[data-pnl="cal-ocupacao"]')).map((e) => e.querySelector('[data-pnl="cal-ocupacao"]').textContent)); const encs = await x.page.$$eval('#painelConteudo .pnl-cal .pnl-t--t', (l) => l.filter((e) => /Turma F/.test(e.textContent)).map((e) => e.textContent)); ok('C capacidade: turma de 2 encontros — número só no 1º (= núcleo), o 2º diz "2º de 2" sem número; nome inteiro, sem corte', qts.length === 1 && qts[0] === tf.ocupacao + '/' + tf.vagas && encs.length === 2 && /1º de 2/.test(encs[0]) && /2º de 2/.test(encs[1]) && !encs[1].includes(tf.ocupacao + '/'), [qts, encs]); }
    if (v === 'capacidade') { const cal = await x.page.$$eval('#painelConteudo .pnl-cal .pnl-dia', (l) => l.map((e) => ({ fora: e.classList.contains('pnl-dia--fora'), t: [...e.querySelectorAll('.pnl-t')].map((s) => s.textContent + ' | ' + s.title) }))); const semanas = []; for (let i = 0; i < cal.length; i += 5) semanas.push(cal.slice(i, i + 5)); const ta = cal.flatMap((d) => d.t).filter((s) => /Turma A/.test(s)); const vazia = semanas.filter((s) => s.every((d) => d.fora && !d.t.length)).length; ok('C capacidade: turmas já realizadas (encerradas) aparecem no calendário, com "encerrada" na dica; semana passada sem turma não aparece', ta.length === 2 && ta.every((s) => /encerrada/.test(s)) && cal[0].fora && vazia === 0 && cal.length % 5 === 0, { ta, vazia, n: cal.length }); }
    if (v === 'capacidade') { const canc =await x.page.$$eval('#painelConteudo .pnl-cal .pnl-t--cancel', (l) => l.map((e) => [e.textContent, getComputedStyle(e).textDecorationLine])); ok('C capacidade: turma cancelada aparece no calendário riscada e com legenda própria', canc.length === 1 && canc[0][0] === 'Cancelada · Turma C' && /line-through/.test(canc[0][1]) && !!(await x.page.$('[data-pnl="leg-cancelada"]')) && !(await x.page.$$eval('#painelConteudo .pnl-cal .pnl-t--t', (l) => l.some((e) => /Turma C/.test(e.textContent)))), canc); }
    if (v === 'diretorias') {
      const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r);
      const t = await x.page.evaluate(() => { const w = document.querySelector('[data-pnl="diretorias"] .table-scroll-wrap'), th = [...w.querySelectorAll('thead th')].map((e) => e.textContent), tot = [...w.querySelectorAll('tbody tr')].pop(); return { cabe: w.scrollWidth <= w.clientWidth + 1, th, ii: +tot.children[th.indexOf('Inscrita ou interessada')].textContent, preso: getComputedStyle(w.querySelector('tbody tr > td')).position }; });
      ok('C diretorias: inscrita e interessada numa coluna só (= soma do núcleo), "Cobertura (realizado)"; no computador a tabela cabe no cartão, no celular a coluna Diretoria fica presa ao rolar', t.th.length === 10 /* dois gaps (14/11) */ && t.th.includes('Cobertura (realizado)') && t.ii === rp.porSit.inscrita + rp.porSit.interessada && t.preso === 'sticky' && (ctxOpts.viewport.width < 1000 || t.cabe), t);
      if (ctxOpts.viewport.width >= 1180) {
        /* 15/11: no computador a tabela rolava por dentro do quadro; quando a rolagem passava para a página, o quadro inteiro
           (com os títulos) sumia embaixo do menu e as linhas ficavam sem cabeçalho. Agora rola com a página e os títulos param
           logo abaixo do menu. Abre tudo para a tabela ficar mais alta que a tela, rola a PÁGINA até o meio dela e mede. */
        await x.page.$$eval('[data-pnl-abrir]', (l) => l.forEach((b) => b.click()));
        await x.page.$$eval('.pnl-ger-abrir', (l) => l.forEach((b) => b.click()));
        const fx = await x.page.evaluate(() => new Promise((ok) => {
          const w = document.querySelector('[data-pnl="diretorias"] .table-scroll-wrap'), t = w.querySelector('table'), r0 = t.getBoundingClientRect();
          const el = document.scrollingElement; el.scrollTo({ top: el.scrollTop + r0.top + r0.height / 2 - 300, behavior: 'instant' });
          setTimeout(() => { const th = t.querySelector('thead th'), tb = t.getBoundingClientRect(); ok({ alta: r0.height > innerHeight, meio: tb.top < 0 && tb.bottom > innerHeight / 2, th: Math.round(th.getBoundingClientRect().top), nav: Math.round(document.querySelector('.nav').getBoundingClientRect().bottom), fundo: getComputedStyle(th).backgroundColor, cabe: w.scrollWidth <= w.clientWidth + 1 }); }, 300);
        }));
        ok('C diretorias (computador): rolando a página até o meio da tabela, os títulos ficam à vista logo abaixo do menu, com fundo opaco, e a tabela segue cabendo no cartão', fx.alta && fx.meio && Math.abs(fx.th - fx.nav) <= 1 && !/rgba(.*, 0)|transparent/.test(fx.fundo) && fx.cabe, fx);
        await x.page.$$eval('[data-pnl-abrir][aria-expanded="true"]', (l) => l.forEach((b) => b.click()));
        await x.page.evaluate(() => document.scrollingElement.scrollTo({ top: 0, behavior: 'instant' }));
      }
    }
    if (v === 'diretorias') { const pc = (v, n) => (Math.round(v / n * 1000) / 10).toFixed(1).replace('.', ',') + '%'; const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); ok('C diretorias: total projetado (inscritos e interessados) e gap = núcleo', (await texto(x.page, '[data-pnl="proj-total"]')) === pc(rp.realizou + rp.comVaga, rp.N) && (await texto(x.page, '[data-pnl="gap-total"]')) === String(rp.N - rp.realizou - rp.comVaga), [await texto(x.page, '[data-pnl="proj-total"]'), await texto(x.page, '[data-pnl="gap-total"]')]); { const cabs = await x.page.$$eval('#painelConteudo .pnl-tabela thead th', (l) => l.map((e) => e.textContent)); ok('C diretorias: dois gaps — Gap (realizado) = público − realizou e Gap (projetado) = público − projetados, lado a lado no fim', (await texto(x.page, '[data-pnl="gap-real-total"]')) === String(rp.N - rp.realizou) && cabs.slice(-2).join('|') === 'Gap (realizado)|Gap (projetado)' && rp.N - rp.realizou >= rp.N - rp.realizou - rp.comVaga, { real: await texto(x.page, '[data-pnl="gap-real-total"]'), cabs }); } const fechadas = await x.page.$$eval('tr.pnl-ger', (l) => l.every((e) => e.hidden)); await x.page.click('[data-pnl-abrir="0"]'); const ger = await x.page.$$eval('tr.pnl-ger[data-pnl-ger="0"]', (l) => l.map((e) => ({ vis: !e.hidden && e.getBoundingClientRect().height > 0, cols: e.children.length, total: +e.children[1].textContent }))); const cab = await x.page.$$eval('#painelConteudo .pnl-tabela thead th', (l) => l.length); ok('C diretorias: gerências começam fechadas; ao tocar na diretoria abrem como linhas com as mesmas colunas, somando o público dela', fechadas && ger.length === rp.diretorias[0].gerenciasTodas.length && ger.every((g) => g.vis && g.cols === cab) && ger.reduce((a, g) => a + g.total, 0) === rp.diretorias[0].total && (await x.page.getAttribute('[data-pnl-abrir="0"]', 'aria-expanded')) === 'true', { fechadas, ger, cab }); await x.page.click('[data-pnl-abrir="0"]'); ok('C diretorias: tocar de novo fecha', await x.page.$$eval('tr.pnl-ger[data-pnl-ger="0"]', (l) => l.every((e) => e.hidden)));
      /* nomes (admin geral): a gerência abre as pessoas dela; fechar a diretoria fecha os nomes */
      await x.page.click('[data-pnl-abrir="0"]'); await x.page.click('[data-pnl-nomes="0-0"]');
      const nomes = await x.page.$$eval('tr[data-pnl-nomes-de="0-0"]:not([hidden]) .pnl-nomes-lista li', (l) => l.map((e) => e.getAttribute('data-sit'))); await foto(x.page, rotulo.slice(0, 3) + '-diretorias-nomes');
      ok('L3 nomes abertos: sem rolagem lateral da página', await semRolagem(x.page));
      ok('C diretorias: admin toca na gerência e vê as pessoas dela (quantas = coluna Público, situações = núcleo)', nomes.length === rp.diretorias[0].gerenciasTodas[0].total && nomes.filter((x) => x === 'realizou').length === rp.diretorias[0].gerenciasTodas[0].realizou, { nomes, g: rp.diretorias[0].gerenciasTodas[0] });
      const grupos = await x.page.$$eval('tr[data-pnl-nomes-de="0-0"]:not([hidden]) .pnl-nomes-sitgrupo', (l) => l.map((g) => ({ sit: g.getAttribute('data-pnl-nomes-sit'), tit: g.querySelector('h4').textContent, sits: [...g.querySelectorAll('li')].map((e) => e.getAttribute('data-sit')), nomes: [...g.querySelectorAll('li > span:first-child')].map((e) => e.textContent) })));
      const ordemSit = ['realizou', 'inscrita', 'interessada', 'sem-engajamento', 'sem-cadastro'];
      ok('C diretorias: nomes agrupados por situação (na ordem das colunas, título com a quantidade) e em ordem alfabética dentro de cada grupo', grupos.length > 0 && grupos.every((g, k) => g.sits.every((s) => s === g.sit) && g.tit.endsWith(' · ' + g.sits.length) && (!k || ordemSit.indexOf(grupos[k - 1].sit) < ordemSit.indexOf(g.sit)) && g.nomes.every((n, j) => !j || g.nomes[j - 1].localeCompare(n, 'pt-BR') <= 0)) && grupos.reduce((a, g) => a + g.sits.length, 0) === nomes.length, grupos);
      await x.page.click('[data-pnl-abrir="0"]');
      ok('C diretorias: fechar a diretoria esconde também os nomes', await x.page.$$eval('tr[data-pnl-nomes-dir="0"]', (l) => l.every((e) => e.hidden)));
      /* filtro de público */
      await x.page.click('[data-pnl-pub="gestores"]');
      const gp = rp.porPublico.gestores, pl = await x.page.evaluate(() => window.faPainelPrograma._planilha('gestores'));
      ok('C diretorias: filtro Gestores — total, gap e linhas = recorte do núcleo, todas as diretorias; Excel só com gestores', gp.total.total === 4 && (await texto(x.page, '[data-pnl="gap-total"]')) === String(gp.total.gap) && (await x.page.$$('tr.pnl-dir')).length === rp.diretorias.length && (await x.page.getAttribute('[data-pnl-pub="gestores"]', 'aria-pressed')) === 'true' && (await x.page.getAttribute('[data-pnl="exportar"]', 'data-pub')) === 'gestores' && pl[0].linhas.length === 4 && pl[0].linhas.every((l) => l[4] === 'Gestor'), { gp: gp.total, pl: pl[0].linhas.length });
      await x.page.click('[data-pnl-pub="diretores"]');
      ok('C diretorias: público sem ninguém (diretores) mostra as diretorias com 0 e "—", sem quebrar', (await x.page.$$('tr.pnl-dir')).length === rp.diretorias.length && (await texto(x.page, '[data-pnl="proj-total"]')) === '—' && !(await x.page.$('[data-pnl-abrir]')));
      await x.page.click('[data-pnl-pub="todos"]'); }
    pv = await verificarTela(x.page, { escopo: '#page-painel', largura: ctxOpts.viewport.width, focos: 0 });
    ok('V ' + v + ': padrão visual', !pv.length, pv.slice(0, 3));
    ok('C ' + v + ': página própria com "← Voltar ao painel" e sem rolagem lateral', !!h1 && h1 !== 'Programa Força Ágil' && !!(await x.page.$('#painelConteudo a.avp-voltar-link[href="#painel"]')) && await semRolagem(x.page), h1);
    if (v === 'evolucao') { const pc = (v, n) => (Math.round(v / n * 1000) / 10).toFixed(1).replace('.', ',') + '%'; const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r); const leg = await x.page.$$eval('[data-pnl="evo-legenda"] [data-pnl="evo-leg"]', (l) => l.map((e) => e.textContent.trim())); ok('C evolução: nenhum rótulo dentro do gráfico; legenda abaixo com os cinco itens e os valores do núcleo', !(await x.page.$('.pnl-evo text')) || !(await x.page.$$eval('.pnl-evo text', (l) => l.some((e) => /Com |Planejadas/.test(e.textContent)))), leg) ; ok('C evolução: legenda = núcleo (projeção com inscritos e interessados)', leg.length === 5 && leg[0] === 'Realizado ' + pc(rp.realizou, rp.N) && leg[1] === 'Com inscritos e interessados ' + pc(rp.realizou + rp.comVaga, rp.N) && leg[2] === 'Planejadas ' + pc(rp.realizou + rp.maxPlanejado, rp.N) && leg[3] === 'Com as que cabem ' + pc(rp.realizou + rp.maxExpansao, rp.N) && /^100% do público/.test(leg[4]), leg); const caixas = await x.page.$$eval('[data-pnl="evo-leg"]', (els) => els.map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })); ok('C evolução: itens da legenda sem sobreposição', !caixas.some((p, i) => caixas.some((q, j) => j > i && p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3])), caixas); const eixo = await x.page.$$eval('.pnl-evo text', (l) => l.filter((e) => e.getAttribute('y') === '250').map((e) => { const b = e.getBBox(); return [b.x, b.x + b.width, e.textContent]; })); ok('C evolução: datas intermediárias no eixo (a cada 15 dias: dias 1º e 15), sem encostar umas nas outras', (await x.page.$$('[data-pnl="evo-marca"]')).length >= 2 && eixo.filter((e) => /^(01|15)\//.test(e[2])).length >= 2 && eixo.every((p, i) => eixo.every((q, j) => j <= i || p[1] + 8 <= q[0] || q[1] + 8 <= p[0])), eixo); }
  }
  await x.page.click('#painelConteudo a.avp-voltar-link[href="#painel"]'); await x.page.waitForTimeout(250);
  ok('C voltar leva à visão executiva', !!(await x.page.$('[data-pnl="bloco-cobertura"]')));
  /* G0 (pedido da dona, 02/12): nos Gaps, tocar num número da diretoria mostra quem são as pessoas — as mesmas que o número conta */
  {
    const res = await x.page.evaluate(() => { const out = []; document.querySelectorAll('[data-pnl="bloco-gaps"] [data-pnl-gap-ver]').forEach((b) => { b.click(); const cx = b.closest('.pnl-gaps-lin').querySelector('[data-pnl-gap-nomes-de]'); const o = { k: b.getAttribute('data-pnl-gap-ver'), n: Number(b.textContent), li: cx.hidden ? -1 : cx.querySelectorAll('li').length, exp: b.getAttribute('aria-expanded') }; b.click(); o.fechou = cx.hidden; out.push(o); }); return out; });
    ok('G0 nos Gaps, cada número da diretoria abre a lista com exatamente essas pessoas e fecha no segundo toque', res.length > 0 && res.every((o) => o.n === o.li && o.exp === 'true' && o.fechou), res.filter((o) => o.n !== o.li || !o.fechou || o.exp !== 'true').slice(0, 3));
    if (process.env.FA_FOTOS) { const b = (await x.page.$$('[data-pnl="bloco-gaps"] [data-pnl-gap-ver$="|publico"]'))[0]; if (b) { await b.click(); await x.page.locator('[data-pnl="bloco-gaps"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'gaps-nomes-' + ctxOpts.viewport.width + '.png') }); await b.click(); } }
  }
  /* G00 (02/12): cada diretoria escreve a conta — público − realizado − participação potencial = falta — e ela fecha */
  { const contas = await x.page.$$eval('[data-pnl="bloco-gaps"] [data-pnl-gap-conta]', (l) => l.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    const ok1 = contas.length > 0 && contas.every((c) => { const m = /^Público (\d+) − realizado (\d+) − participação potencial (\d+) = falta (\d+)$/.exec(c); return m && +m[1] - +m[2] - +m[3] === +m[4]; });
    ok('G00 nos Gaps, cada diretoria mostra a conta "público − realizado − participação potencial = falta", e ela fecha', ok1, contas.slice(0, 3)); }
  /* G: o que parece clicável leva a algum lugar — o nome da diretoria nos Gaps e os cartões de Decisões necessárias */
  {
    const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r);
    const naTela = (sel) => x.page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const b = e.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; }, sel);
    const links = await x.page.$$eval('[data-pnl="bloco-gaps"] [data-pnl-dir] a.pnl-gp-link', (l) => l.map((a) => a.getAttribute('href')));
    ok('G1 nos Gaps, o nome de cada diretoria é link para as gerências dela (o total não)', links.length === rp.diretorias.length && links.every((h) => /^#painel\?v=diretorias&d=[^&]+&de=bloco-gaps$/.test(h)) && !(await x.page.$('[data-pnl="gaps-total"] a')) && /Toque na sigla para ver as gerências/.test(await texto(x.page, '[data-pnl="gaps-exemplo"]')), links);
    const ultimo = await x.page.$$eval('[data-pnl="bloco-gaps"] [data-pnl-dir] a.pnl-gp-link', (l) => l[l.length - 1].textContent);
    const linksGap = await x.page.$$('[data-pnl="bloco-gaps"] [data-pnl-dir] a.pnl-gp-link');
    await linksGap[linksGap.length - 1].click();
    await x.page.waitForTimeout(400);
    const ab = await x.page.evaluate((n) => { const tr = [...document.querySelectorAll('tr[data-pnl-dir-nome]')].find((t) => t.getAttribute('data-pnl-dir-nome') === n); if (!tr) return { tr: false }; const b = tr.querySelector('[data-pnl-abrir]'), i = b && b.getAttribute('data-pnl-abrir'), r = tr.getBoundingClientRect(); return { exp: b && b.getAttribute('aria-expanded'), ger: [...document.querySelectorAll('tr.pnl-ger[data-pnl-ger="' + i + '"]')].length > 0 && [...document.querySelectorAll('tr.pnl-ger[data-pnl-ger="' + i + '"]')].every((g) => !g.hidden), visivel: r.top >= 0 && r.bottom <= innerHeight, h1: document.querySelector('#painelConteudo h1').textContent, outras: document.querySelectorAll('[data-pnl-abrir][aria-expanded="true"]').length }; }, ultimo);
    ok('G2 tocar na diretoria abre Diretorias e áreas com ela aberta (gerências à vista, só ela) e rola até ela', ab.h1 === 'Diretorias e áreas' && ab.exp === 'true' && ab.ger && ab.visivel && ab.outras === 1, Object.assign({ ultimo }, ab));
    await foto(x.page, rotulo.slice(0, 3) + '-gaps-diretoria-aberta');
    const volta = await x.page.getAttribute('#painelConteudo a.avp-voltar-link', 'href');
    await x.page.click('#painelConteudo a.avp-voltar-link'); await x.page.waitForTimeout(400);
    ok('G3 "← Voltar ao painel" devolve ao cartão de Gaps, não ao topo', volta === '#painel?foco=bloco-gaps' && await naTela('[data-pnl="bloco-gaps"]') && !!(await x.page.$('[data-pnl="bloco-cobertura"]')), volta);
    const dec = await x.page.$$eval('[data-pnl-decisao]', (l) => l.map((li) => { const a = li.querySelector('a.pnl-decisao-link'); return { t: li.getAttribute('data-pnl-decisao'), href: a ? a.getAttribute('href') : null, ir: (li.querySelector('.pnl-decisao-ir') || {}).textContent || '', tagCor: getComputedStyle(li.querySelector('.pnl-tag')).color }; }));
    ok('G4 cada decisão é um cartão-link para a consulta dela, com a etiqueta "Ver … →"; a categoria fica neutra (não ciano)', dec.length > 0 && dec.every((d) => d.href && /^#painel\?v=(capacidade|mobilizacao|ausencias)(&foco=[a-z-]+)?&de=bloco-decisoes$/.test(d.href) && /^Ver .+ →$/.test(d.ir) && d.tagCor !== 'rgb(122, 240, 232)'), dec);
    for (let i = 0; i < dec.length; i++) {
      const v = /v=([a-z]+)/.exec(dec[i].href)[1], foco = (/foco=([a-z-]+)/.exec(dec[i].href) || [])[1];
      await x.page.evaluate((i) => document.querySelectorAll('[data-pnl-decisao] a.pnl-decisao-link')[i].scrollIntoView({ block: 'center' }), i);
      await x.page.click('[data-pnl-decisao]:nth-child(' + (i + 1) + ') a.pnl-decisao-link'); await x.page.waitForTimeout(400);
      const h1 = await texto(x.page, '#painelConteudo h1');
      ok('G5 decisão "' + dec[i].t + '" leva a ' + v + (foco ? ' e mostra o bloco ' + foco : ''), h1 === ({ capacidade: 'Capacidade e calendário', mobilizacao: 'Mobilização', ausencias: 'Ausências e registros de presença' })[v] && (!foco || await naTela('[data-pnl="' + foco + '"]')), { h1, foco });
      await x.page.click('#painelConteudo a.avp-voltar-link'); await x.page.waitForTimeout(400);
      ok('G6 voltar da decisão "' + dec[i].t + '" devolve às Decisões', await naTela('[data-pnl="bloco-decisoes"]'));
    }
    const pvG = await verificarTela(x.page, { escopo: '#page-painel', largura: ctxOpts.viewport.width, focos: 0 });
    ok('G7 padrão visual da visão executiva com os links novos', !pvG.length, pvG.slice(0, 3));
  }
  ok('L2 nenhum erro de JavaScript (admin)', !x.erros.length, x.erros);
  await x.ctx.close();

  /* CF (decisão da dona, 02/12/2026): consulta Conflitos — lista, Tratado, Vai ficar assim (nota obrigatória), Reabrir */
  {
    const dbc = banco(), kf = 'fora_previ_com_br', idc = 'fora-da-base|tf|' + kf;
    dbc['turmas-interesse'].tf[kf] = { name: 'FORA DA BASE', email: 'fora@previ.com.br', area: 'X', status: 'interessado', removed: false, date: '2026-11-01T10:00:00.000Z' };
    { /* 09/12: cadastro × planilha — nome, área e a mesma pessoa com outro e-mail */
      const alvo = dbc['programa-publico-alvo'], ps = alvo.versoes[alvo.vigente].pessoas, [k1, k2] = Object.keys(ps), U = dbc['fa-users'];
      U[k1] = Object.assign({}, U[k1], { name: 'NOME ESCRITO ERRADO', email: ps[k1].email, area: 'OUTRA' });
      U.outro_mail_previ_com_br = { name: ps[k2].nome, email: 'outro_mail@previ.com.br', area: 'X' }; }
    const y = await abrir(browser, ctxOpts, { db: dbc, user: user(ADM) }, '#painel?v=conflitos');
    await y.page.waitForSelector('[data-pnl="conflitos"] [data-pnl-cf]', { timeout: 15000 });
    const sel = '[data-pnl-cf="' + idc + '"]';
    const item = await texto(y.page, sel);
    ok('CF1 Conflitos: quem ocupa a turma fora da base aparece no grupo certo, com o nome e a turma', !!item && /FORA DA BASE/.test(item) && /Turma F/.test(item) && !!(await y.page.$('[data-pnl-cf-tipo="fora-da-base"] ' + sel)), item);
    const novos = await y.page.$$eval('[data-pnl-cf-tipo]', (l) => l.map((e) => e.getAttribute('data-pnl-cf-tipo')));
    ok('CF8 Conflitos: grupos nome diferente, área diferente e mesma pessoa com outro e-mail', ['nome-diferente', 'area-diferente', 'outro-email'].every((t) => novos.includes(t)), novos);
    const abertos0 = await texto(y.page, '[data-pnl="conflitos-abertos"]');
    await y.page.click(sel + ' [data-pnl-cf-acao="aceito"]'); await y.page.click(sel + ' [data-pnl-cf-ok]');
    ok('CF2 "Vai ficar assim" sem nota: pede o porquê e não grava', /por que/i.test(await texto(y.page, sel + ' [data-pnl-cf-msg]')) && await y.page.evaluate(() => !(window.__CFG.db['programa-conflitos'] || {})['fora-da-base|tf|fora_previ_com_br']));
    await y.page.click(sel + ' [data-pnl-cf-cancelar]');
    await y.page.click(sel + ' [data-pnl-cf-acao="tratado"]'); await y.page.fill(sel + ' textarea', 'Pedi a inclusão na base'); await y.page.click(sel + ' [data-pnl-cf-ok]');
    await y.page.waitForFunction((k) => !!(window.__CFG.db['programa-conflitos'] || {})[k], idc, { timeout: 10000 });
    const g = await y.page.evaluate((k) => ({ m: window.__CFG.db['programa-conflitos'][k], aud: Object.values(window.__CFG.db['programa-config-auditoria'] || {}).filter((a) => a.campo === 'conflito') }), idc);
    ok('CF3 Tratado grava estado, nota, quem e tipo, e registra na auditoria', g.m.estado === 'tratado' && g.m.nota === 'Pedi a inclusão na base' && g.m.por === ADM && g.m.tipo === 'fora-da-base' && g.aud.some((a) => a.antes === 'em aberto' && /^Tratado/.test(a.depois)), g);
    await esperarCondicao(y.page, (x) => !document.querySelector(x), sel, { limite: 5000, descricao: 'o conflito marcado sair de Em aberto' });
    ok('CF4 marcado sai de "Em aberto" e o contador desce; em "Todos" aparece com a marcação', !(await y.page.$(sel)) && (await texto(y.page, '[data-pnl="conflitos-abertos"]')) !== abertos0, [abertos0, await texto(y.page, '[data-pnl="conflitos-abertos"]')]);
    await y.page.click('[data-pnl-cf-filtro="todos"]');
    const marcado = await texto(y.page, sel + ' [data-pnl-cf-estado]');
    await y.page.click(sel + ' [data-pnl-cf-acao="reabrir"]');
    await y.page.waitForFunction((k) => !(window.__CFG.db['programa-conflitos'] || {})[k], idc, { timeout: 10000 });
    ok('CF5 em "Todos": aparece Tratado; Reabrir apaga a marcação e volta para em aberto', marcado === 'Tratado' && !!(await y.page.$(sel + ' [data-pnl-cf-acao="tratado"]')));
    if (process.env.FA_FOTOS) await y.page.locator('[data-pnl="conflitos"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'conflitos-' + ctxOpts.viewport.width + '.png') });
    ok('CF6 sem rolagem lateral e sem erro de JavaScript', await semRolagem(y.page) && !y.erros.length, y.erros);
    await y.ctx.close();
    const z = await abrir(browser, ctxOpts, { db: banco(), user: user(CONV) }, '#painel?v=conflitos');
    await esperarCondicao(z.page, () => /administração geral/.test((document.getElementById('painelConteudo') || {}).textContent || ''), null, { limite: 15000, descricao: 'o aviso de que Conflitos é só da administração geral' });
    ok('CF7 convidado: a consulta Conflitos não mostra nada (só a administração geral)', /só da administração geral/.test(await texto(z.page, '#painelConteudo')) && !(await z.page.$('[data-pnl-cf]')));
    await z.ctx.close();
  }

  /* AA (10/12): Público: antes e agora (prestação de contas) + rótulos dos gráficos que não se sobrepõem */
  {
    const dba = banco(), pa = dba['programa-publico-alvo'], v1 = pa.versoes[1], ks = Object.keys(v1.pessoas), v2 = JSON.parse(JSON.stringify(v1));
    v2.pessoas.nova_previ_com_br = { nome: 'PESSOA NOVA', email: 'nova@previ.com.br', gerencia: 'G0', diretoria: 'DIRA', nivel: 'tecnico' }; delete v2.pessoas[ks[3]]; v2.importadaEm = 5000; pa.versoes[2] = v2; pa.vigente = 2;
    dba['programa-config'].composicao = { total: 30, situacaoInativa: 1, cargoIncompativel: 5 };
    dba['programa-config-auditoria'] = { x1: { campo: 'composicao', antes: '', depois: JSON.stringify({ total: 31, situacaoInativa: 2, cargoIncompativel: 5 }), em: 1000, por: ADM } };
    dba['programa-fora-publico'] = { a: { nome: 'CONS UM', cargo: 'Conselheiro', grupo: 'cargo' }, b: { nome: 'EST DOIS', cargo: 'Estagiário', grupo: 'cargo' }, c: { nome: 'AFAST TRES', cargo: 'Afastado', grupo: 'inativa' }, d: { nome: 'FOI QUATRO', cargo: 'Extraquadro', grupo: 'inativa', saiu: 'passou para a base' } };
    const fk = ks[12], fm = v1.pessoas[fk].email; dba['programa-config'].facilitadores = { [fk]: fm };
    const nvk = ks[10]; dba['programa-nao-participa'] = { [nvk]: true };
    const y = await abrir(browser, ctxOpts, { db: dba, user: user(ADM) }, '#painel?v=publico');
    await y.page.waitForSelector('[data-pnl-aa="total"]', { timeout: 15000 });
    const L = await y.page.$$eval('[data-pnl-aa]', (l) => Object.fromEntries(l.map((e) => [e.getAttribute('data-pnl-aa'), [...e.children].map((c) => c.textContent)])));
    ok('AA1 antes e agora: total somado, base com quem entrou e saiu, cargo, não ativas e não vão fazer', L.total.slice(1, 4).join('|') === '31|30|−1' && L.base.slice(1, 4).join('|') === '24|24|não mudou' && /Entraram: PESSOA NOVA/.test(L.base[4]) && L.base[4].includes('Saíram: ' + v1.pessoas[ks[3]].nome) && /Entraram: PESSOA NOVA/.test(L.tecnicos[4]) && /situação não ativa −1/.test(L.total[4]) && L.cargo.slice(1, 4).join('|') === '5|5|não mudou' && L.inativas.slice(1, 4).join('|') === '2|1|−1' && L.facilitadores.slice(1, 4).join('|') === '0|1|+1' && L.facilitadores[4].includes(v1.pessoas[fk].nome) && L.precisa.slice(1, 4).join('|') === '24|23|−1' && L['nao-vai'].slice(1, 4).join('|') === '0|1|+1', L);
    await y.page.$$eval('.pnl-aa-lista', (l) => l.forEach((e) => { e.open = true; }));
    const ab = await y.page.$$eval('[data-pnl-aa]', (l) => Object.fromEntries(l.map((e) => { const d = e.querySelector('.pnl-aa-lista'); return [e.getAttribute('data-pnl-aa'), d ? { n: d.querySelectorAll('li').length, t: d.textContent } : null]; })));
    ok('AA7 listas que abrem: base inteira, fora do público por cargo, não ativas (com quem saiu) e não vão fazer', ab.base.n === 24 && ab.cargo.n === 2 && /Conselheiro · 1/.test(ab.cargo.t) && /A lista guardada tem 2/.test(ab.cargo.t) && ab.inativas.n === 1 && /AFAST TRES/.test(ab.inativas.t) && /Saiu: FOI QUATRO \(passou para a base\)/.test(L.inativas[4]) && ab['nao-vai'].n === 1 && !ab.total, ab);
    const sp = await y.page.evaluate(() => {
      const r = window.faPainelPrograma._estado().r, linhas = [...document.querySelectorAll('[data-pnl-sitpub]')];
      const porG = {}; r.lista.forEach((p) => { porG[p.publico] = (porG[p.publico] || 0) + 1; });
      return { ordem: linhas.map((l) => l.getAttribute('data-pnl-sitpub')), confere: linhas.every((l) => { const g = l.getAttribute('data-pnl-sitpub'), n = porG[g]; const det = [...l.querySelectorAll('.pnl-sitpub-det b')].reduce((s, b) => s + Number(b.textContent), 0); const larg = [...l.querySelectorAll('.pnl-barra span')].reduce((s, e) => s + parseFloat(e.style.width), 0); return new RegExp('^' + n + ' pessoa').test(l.querySelector('.pnl-sitpub-cab span').textContent) && det === n && Math.abs(larg - 100) < 0.01; }), legenda: document.querySelectorAll('[data-pnl="sit-publico"] .pnl-leg span').length, juntou: ![...document.querySelectorAll('.pnl-sitpub-det')].some((p) => /Faltou|cadastro/.test(p.textContent)) && [...document.querySelectorAll('.pnl-sitpub-det')].some((p) => /Não fez/.test(p.textContent)) };
    });
    ok('AA9 situação por público: técnicos, gestores, assessores, diretores (os que existem), cada barra soma o grupo e o detalhe em texto também; faltou, com cadastro sem inscrição e sem cadastro juntos em "Não fez"', sp.ordem.length > 0 && sp.ordem.join(',') === ['tecnicos', 'gestores', 'assessores', 'diretores'].filter((g) => sp.ordem.includes(g)).join(',') && sp.confere && sp.legenda >= 2 && sp.juntou, sp);
    if (ctxOpts.viewport.width >= 1180) {
      const fixo = await y.page.evaluate(() => { const th = document.querySelector('.pnl-aa thead th'), w = th.closest('.table-scroll-wrap'), cs = getComputedStyle(th); return { pos: cs.position, top: parseFloat(cs.top), over: getComputedStyle(w).overflowY }; });
      ok('AA10 no computador, o título das colunas para abaixo do menu ao rolar a página', fixo.pos === 'sticky' && fixo.top > 0 && fixo.over === 'visible', fixo);
    }
    ok('AA2 cabe na tela, sem rolagem lateral nem erro', await semRolagem(y.page) && !y.erros.length, y.erros);
    const pvA = await verificarTela(y.page, { escopo: '#page-painel', largura: ctxOpts.viewport.width, focos: 0 });
    ok('AA3 padrão visual da consulta', !pvA.length, pvA.slice(0, 3));
    await foto(y.page, rotulo.slice(0, 3) + '-publico');
    const [dl] = await Promise.all([y.page.waitForEvent('download', { timeout: 15000 }), y.page.click('[data-pnl="aa-excel"]')]);
    ok('AA4 baixa o Excel', /^publico-antes-e-agora-.*\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const sobre = await y.page.evaluate(() => {
      const P = window.faPainelPrograma, r = P._estado().r, caixa = document.createElement('div'); caixa.style.cssText = 'position:absolute;left:0;top:0;width:640px'; document.body.appendChild(caixa);
      const bate = (html) => { caixa.innerHTML = html; const t = [...caixa.querySelectorAll('svg text')].map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() })), out = []; const tela = caixa.querySelector('svg').getBoundingClientRect();
        t.forEach((a, i) => { if (a.b.right > tela.right + 1 || a.b.left < tela.left - 1 || a.b.top < tela.top - 1 || a.b.bottom > tela.bottom + 1) out.push('fora: ' + a.t); t.slice(i + 1).forEach((c) => { if (a.b.left < c.b.right - 1 && c.b.left < a.b.right - 1 && a.b.top < c.b.bottom - 3 && c.b.top < a.b.bottom - 3) out.push(a.t + ' × ' + c.t); }); }); return out; };
      const res = {};
      [[87.6, 91.8, 95.7], [98, 99, 100], [40, 95, 97], [5, 8, 10], [50, 60, 72]].forEach((p) => { res['regua ' + p] = bate(P._regua(Object.assign({}, r, { pct: Object.assign({}, r.pct, { realizado: p[0], maxPlanejado: p[1], maxExpansao: p[2] }) }))); });
      const mais = (n) => { const d = new Date(r.hoje + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      [0, 1, 3, 30].forEach((n) => { res['evolucao prazo +' + n] = bate(P._evolucao(Object.assign({}, r, { prazo: mais(n) }))); });
      caixa.remove(); return res;
    });
    ok('AA5 rótulos da régua e da Evolução não se sobrepõem nem saem do desenho, mesmo com valores e datas próximos', Object.values(sobre).every((l) => !l.length), sobre);
    await y.page.evaluate(() => { location.hash = '#painel'; }); await y.page.waitForSelector('[data-pnl="publico-conta"]', { timeout: 10000 });
    ok('AA8 cartão Cobertura explica o público: planilha − facilitadores', /^23 = 24 da planilha − 1 facilitador$/.test((await texto(y.page, '[data-pnl="publico-conta"]')).trim()), await texto(y.page, '[data-pnl="publico-conta"]'));
    { const r = await y.page.evaluate(() => window.faPainelPrograma._estado().r);   /* o número de facilitadores abre quem são (admin geral) */
    const nomesF = r.facilitadoresLista.filter((f) => f.naBase).map((f) => f.nome || f.email);
    const fechada = await y.page.$eval('[data-pnl-lista="planilha"]', (e) => e.hidden);
    await y.page.click('[data-pnl-lista-ver="planilha"]');
    const aberta = await y.page.$eval('[data-pnl-lista="planilha"]', (e) => ({ hidden: e.hidden, nomes: [...e.querySelectorAll('li')].map((l) => l.firstChild.textContent.trim()) }));
    await y.page.click('[data-pnl-lista-ver="planilha"]');
    const fechouDeNovo = await y.page.$eval('[data-pnl-lista="planilha"]', (e) => e.hidden);
    ok('N3g clicar no número de facilitadores mostra quem são (e clicar de novo fecha)', fechada && !aberta.hidden && JSON.stringify(aberta.nomes) === JSON.stringify(nomesF) && fechouDeNovo, { fechada, aberta, nomesF, fechouDeNovo });
    const contas = await y.page.$$eval('[data-pnl="divisao-base"] [data-pnl-lista-ver]', (bs) => bs.map((b) => { b.click(); const l = document.querySelector('[data-pnl-lista="' + b.getAttribute('data-pnl-lista-ver') + '"]'); return [b.getAttribute('data-pnl-lista-ver'), Number(b.textContent), l && !l.hidden ? l.querySelectorAll('li').length : -1]; }));
    ok('N3h cada número do quadro "Quem está na planilha" abre a lista de pessoas, com tantos nomes quanto o número', contas.length >= 4 && contas.every((c) => c[1] === c[2]) && contas.some((c) => c[0] === 'nao-fez'), contas);
    ok('N3i rótulos: "Não realizado (com/sem justificativa)" e "Total de pessoas" (sem "treinadas")', /Não realizado \(com justificativa\)/.test(await texto(y.page, '[data-pnl="divisao-base"]')) && /Não realizado \(sem justificativa\)/.test(await texto(y.page, '[data-pnl="divisao-base"]')) && !/Total de pessoas treinadas/.test(await texto(y.page, '[data-pnl="treinados"]')));
    }
    await y.ctx.close();
    const z = await abrir(browser, ctxOpts, { db: banco(), user: user(CONV) }, '#painel?v=publico');
    await esperarCondicao(z.page, () => /administração geral/.test((document.getElementById('painelConteudo') || {}).textContent || ''), null, { limite: 15000, descricao: 'o aviso de que a consulta é só da administração geral' });
    ok('AA6 convidado não vê a consulta', !(await z.page.$('[data-pnl-aa]')));
    await z.ctx.close();
  }

  /* A: convidado */
  db = banco();
  x = await abrir(browser, ctxOpts, { db, user: user(CONV) }, '#painel');
  await esperarPainel(x);
  ok('A3 convidado vê o painel com os mesmos números', (await texto(x.page, '[data-pnl="realizou"]')) === String(esperado(db).realizou));
  ok('A3b convidado: os números dos Gaps não abrem nomes', !(await x.page.$('[data-pnl-gap-ver], [data-pnl-gap-nomes-de]')));
  ok('A4 convidado não vê o ADMIN', await x.page.evaluate(() => document.getElementById('navAdmin').hidden));
  await x.page.evaluate(() => { location.hash = '#painel?v=mobilizacao'; }); await x.page.waitForTimeout(250);
  await x.page.evaluate(() => { location.hash = '#painel?v=diretorias'; }); await x.page.waitForTimeout(250);
  ok('A4c convidado em Diretorias: só números (sem nomes nem botão de nomes; gerências pequenas agrupadas)', !(await x.page.$('[data-pnl-nomes], .pnl-nomes-lista')) && (await x.page.$$('tr.pnl-ger')).length > 0);
  await x.page.evaluate(() => { location.hash = '#painel?v=mobilizacao'; }); await x.page.waitForTimeout(250);
  ok('A4b convidado não vê o botão de exportar com nomes nem "Ver as pessoas" na Mobilização', !(await x.page.$('[data-pnl="exportar"]')) && !(await x.page.$('[data-pnl-ver], [data-pnl="mob-lista"]')) &&!!(await x.page.$('[data-pnl="bloco-gaps"], #painelConteudo h1')));
  await x.page.evaluate(() => { location.hash = '#painel'; }); await x.page.waitForTimeout(250);
  ok('A5 convidado não grava nada ao abrir e atualizar', await x.page.evaluate(() => !(window.__ESCRITAS || []).some((w) => /^(programa|fa-painel)/.test(w.path))));
  await x.ctx.close();
  /* A: convidado com leitura lenta: não é expulso enquanto não se sabe */
  x = await abrir(browser, ctxOpts, { db: banco(), user: user(CONV), delays: { 'fa-painel-convidados': 1500 } }, '#painel');
  await x.page.waitForTimeout(700);
  ok('A6 leitura lenta do convidado: continua em #painel ("Verificando acesso…")', /#painel/.test(x.page.url()) && /Verificando acesso/.test(await texto(x.page, '#painelConteudo')));
  await esperarPainel(x);
  ok('A7 quando a leitura chega, o painel abre', true);
  await x.ctx.close();
  /* A: leitura do convidado que falha */
  x = await abrir(browser, ctxOpts, { db: banco(), user: user(CONV), fail: ['fa-painel-convidados'] }, '#painel');
  await x.page.waitForTimeout(1500);
  ok('A8 leitura do convidado que falha: aviso na página, sem expulsar', /#painel/.test(x.page.url()) && /Não foi possível verificar seu acesso/.test(await texto(x.page, '#painelConteudo')));
  await x.ctx.close();
  /* A: pessoa comum */
  x = await abrir(browser, ctxOpts, { db: banco(), user: user(COMUM) }, '#painel');
  await x.page.waitForTimeout(1800);
  ok('A9 pessoa comum é tirada de #painel e não vê o menu', !/#painel/.test(x.page.url()) && await x.page.evaluate(() => document.querySelector('.nav-link-painel').hidden));
  ok('A10 pessoa comum não leu nenhum dado do painel na tela', !(await x.page.$('[data-pnl="bloco-cobertura"]')));
  await x.ctx.close();
  /* P: configuração incompleta */
  x = await abrir(browser, ctxOpts, { db: banco({ semConfig: true, semBase: true }), user: user(ADM) }, '#painel');
  await x.page.waitForSelector('[data-pnl="pendencias"]', { timeout: 15000 });
  ok('P1 sem configuração nem base: diz o que falta e não mostra número', /data-limite/.test(await texto(x.page, '[data-pnl="pendencias"]')) && /base oficial/.test(await texto(x.page, '[data-pnl="pendencias"]')) && !(await x.page.$('[data-pnl="realizou"]')));
  await x.ctx.close();
  /* M: margem e composição do público */
  db = banco(); db['programa-config'].margem = 2; db['programa-config'].composicao = { total: 100, situacaoInativa: 6, cargoIncompativel: 72 };
  r = esperado(db);
  x = await abrir(browser, ctxOpts, { db, user: user(ADM) }, '#painel');
  await esperarPainel(x);
  ok('M1 meta exibida = público − margem, com o quanto falta (do núcleo)', new RegExp('Meta: ' + r.meta + ' \\(público − margem de 2\\) · faltam ' + r.faltamParaMeta).test(await texto(x.page, '[data-pnl="meta"]')), await texto(x.page, '[data-pnl="meta"]'));
  ok('M2 composição que não fecha: aviso com a soma e a diferença', /não fecha/.test(await texto(x.page, '[data-pnl="composicao"]')) && new RegExp('= ' + (6 + 72 + r.N) + ' \\(diferença de ' + Math.abs(100 - (6 + 72 + r.N))).test(await texto(x.page, '[data-pnl="composicao"]')), await texto(x.page, '[data-pnl="composicao"]'));
  await x.ctx.close();
}

/* NV: não vão fazer — segunda conta na visão executiva e em Diretorias e áreas; o convidado vê números, nunca o motivo */
async function naoVaoFazer(browser, rotulo, ctxOpts) {
  console.log('\n== NV. não vão fazer (' + rotulo + ') ==');
  for (const quem of [ADM, CONV]) {
    const db = banco(); db['programa-nao-participa'] = { [chave('p21@previ.com.br')]: true, [chave('p0@previ.com.br')]: true };
    db['programa-nao-participa-detalhe'] = { [chave('p21@previ.com.br')]: { motivo: 'licenca', em: 1, por: ADM } };
    const x = await abrir(browser, ctxOpts, { db, user: user(quem) }, '#painel'); await esperarPainel(x);
    const res = await texto(x.page, '[data-pnl="nao-vao"]');
    ok('NV1 visão executiva mostra as duas contas', (await texto(x.page, '[data-pnl="publico"]')) === '24' && res === '1 pessoa não vai fazer. Sem ela: 34,8% realizado, faltam 15 pessoas', res);
    const rp = await x.page.evaluate(() => window.faPainelPrograma._estado().r.porPublico.todos), T = rp.total;
    const gps = await x.page.$$eval('[data-pnl-gap-possivel]', (l) => l.map((e) => [e.closest('[data-pnl-dir]').getAttribute('data-pnl-dir'), Number(e.getAttribute('data-pnl-gap-possivel'))]));
    ok('NV7 bloco Gaps mostra também o gap sem quem não vai, no total e na diretoria', (await texto(x.page, '[data-pnl="gaps-possivel"]')) === 'Sem quem não vai fazer (1): falta ' + T.gapPossivel && JSON.stringify(gps) === JSON.stringify(rp.diretorias.filter((d) => d.naoVao).map((d) => [d.nome, d.gapPossivel])) && await semRolagem(x.page), gps);
    if (process.env.FA_FOTOS && quem === ADM) await x.page.locator('[data-pnl="bloco-gaps"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'nvg-' + ctxOpts.viewport.width + '.png') });
    await x.page.evaluate(() => { location.hash = '#painel?v=diretorias'; }); await x.page.waitForSelector('[data-pnl="nao-vao-total"]');
    /* 02/12 (pedido da dona): quem não vai fazer sai da tabela de cima; a de baixo mostra "Com todos" e "Sem quem não vai fazer" lado a lado */
    const tSel = (s) => texto(x.page, s);
    ok('NV8 Situação por diretoria: só os gaps do público inteiro, sem colunas de quem não vai fazer', (await tSel('[data-pnl="diretorias"] [data-pnl="gap-real-total"]')) === '16' && (await tSel('[data-pnl="diretorias"] [data-pnl="gap-total"]')) === String(T.gap) && !(await x.page.$('[data-pnl="diretorias"] [data-pnl="gap-possivel-total"], [data-pnl="diretorias"] [data-pnl="gap-real-possivel-total"]')) && !/Gap possível/i.test(await tSel('[data-pnl="diretorias"] thead')));
    ok('NV8b tabela de baixo: grupos "Com todos" e "Sem quem não vai fazer", cada um com cobertura e os dois gaps', /Com todos/.test(await tSel('[data-pnl="nao-vao-tabela"] thead')) && /Sem quem não vai fazer/.test(await tSel('[data-pnl="nao-vao-tabela"] thead')) &&
      (await tSel('[data-pnl="nao-vao-tabela"] [data-pnl="nv-gap-real-total"]')) === '16' && (await tSel('[data-pnl="nao-vao-tabela"] [data-pnl="nv-gap-total"]')) === String(T.gap) && (await tSel('[data-pnl="nao-vao-tabela"] [data-pnl="gap-real-possivel-total"]')) === '15' && (await tSel('[data-pnl="nao-vao-tabela"] [data-pnl="gap-possivel-total"]')) === String(T.gapPossivel));
    /* letra tão larga quanto a Space Mono publicada (0,612 em), seja qual for a da máquina */
    if (ctxOpts.viewport.width > 1000) await x.page.addStyleTag({ content: '#page-painel .pnl-tabela th { font-family: "Courier New", "Liberation Mono", "DejaVu Sans Mono", monospace !important; letter-spacing: .012em !important; }' });
    if (ctxOpts.viewport.width > 1000) for (const w of [1180, 1366]) {
      await x.page.setViewportSize({ width: w, height: 900 });
      const m = await x.page.$eval('[data-pnl="diretorias"] table', (t) => [Math.round(t.getBoundingClientRect().right), Math.round(t.parentElement.getBoundingClientRect().right), [...t.querySelectorAll('th')].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent + ' ' + h.scrollWidth + '>' + h.clientWidth)]);
      ok('NV9 ' + w + ' px: a tabela cabe no cartão e nenhum título invade o vizinho', m[0] <= m[1] + 1 && !m[2].length, m);
      const m2 = await x.page.$eval('[data-pnl="nao-vao-tabela"] table', (t) => [Math.round(t.getBoundingClientRect().right), Math.round(t.parentElement.getBoundingClientRect().right), [...t.querySelectorAll('th')].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent + ' ' + h.scrollWidth + '>' + h.clientWidth)]);
      ok('NV9b ' + w + ' px: a tabela "Com e sem quem não vai fazer" também cabe no cartão', m2[0] <= m2[1] + 1 && !m2[2].length, m2);
    }
    if (process.env.FA_FOTOS && quem === ADM) await x.page.locator('[data-pnl="diretorias"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'nvd-' + ctxOpts.viewport.width + '.png') });
    const tot = await x.page.$$eval('[data-pnl="nao-vao-total"] td', (l) => l.map((e) => e.textContent).join('|'));
    ok('NV2 tabela: total confere (público, não vão, realizou | com todos: cobertura, gaps | sem quem não vai: público possível, cobertura, gaps)', tot === 'Total|24|1|8|33,3%|16|' + T.gap + '|23|34,8%|15|' + T.gapPossivel, tot);
    /* NV10 (02/12): ao rolar a tabela "Com e sem quem não vai fazer", as 2 linhas do cabeçalho ficam presas juntas,
       uma embaixo da outra, e nenhum número aparece por trás delas */
    const cab = await x.page.evaluate(async () => {
      const w = document.querySelector('[data-pnl="nao-vao-tabela"] .table-scroll-wrap'); w.style.maxHeight = '170px'; w.style.overflow = 'auto'; w.querySelector('thead').style.top = '0';
      const t = w.querySelector('tbody'); for (let i = 0; i < 6; i++) t.appendChild(t.rows[0].cloneNode(true));
      w.scrollTop = 120; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const [l1, l2] = [...w.querySelectorAll('thead tr')].map((tr) => tr.getBoundingClientRect()), wr = w.getBoundingClientRect();
      const corpo = [...t.rows].find((tr) => { const q = tr.getBoundingClientRect(); return q.bottom > l2.top && q.top < l2.bottom; });
      const thSem = w.querySelector('thead tr:last-child th.pnl-nv-sem'), cel = corpo && document.elementFromPoint(thSem.getBoundingClientRect().left + 5, l2.top + l2.height / 2);
      return { presa: Math.abs(l1.top - wr.top) < 3, emOrdem: l2.top >= l1.bottom - 1, porCima: !cel || !!cel.closest('thead') };
    });
    ok('NV10 rolando a tabela, as duas linhas do cabeçalho ficam presas no topo, em ordem, sem números por trás', cab.presa && cab.emOrdem && cab.porCima, cab);
    await x.page.evaluate(() => { const w = document.querySelector('[data-pnl="nao-vao-tabela"] .table-scroll-wrap'); w.style.maxHeight = ''; w.style.overflow = ''; w.querySelector('thead').style.top = ''; w.scrollTop = 0; });
    /* NV11 (02/12, pedido da dona): a tabela "Com e sem quem não vai fazer" mostra TODAS as gerências, não só as que têm alguém indicado */
    if (quem === ADM) { const esp = await x.page.evaluate(() => window.faPainelPrograma._estado().r.porPublico.todos.diretorias.reduce((s, d) => s + d.gerenciasTodas.length, 0));
      const lin = await x.page.$$eval('[data-pnl="nao-vao-tabela"] tbody tr.pnl-ger', (l) => l.length);
      ok('NV11 tabela "Com e sem quem não vai fazer": todas as gerências de cada diretoria, com ou sem alguém indicado', esp > 1 && lin === esp, [lin, esp]); }
    ok('NV3 sem rolagem lateral; motivo não aparece no painel', await semRolagem(x.page) && !/licen[cç]a/i.test(await texto(x.page, '#page-painel')));
    if (process.env.FA_FOTOS && quem === ADM) await x.page.locator('[data-pnl="nao-vao-tabela"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'nv-' + ctxOpts.viewport.width + '.png') });
    const pv = await verificarTela(x.page, { escopo: '#page-painel', largura: ctxOpts.viewport.width, focos: 0 });
    ok('NV4 padrão visual', !pv.length, pv.slice(0, 3));
    if (quem === ADM) ok('NV5 Excel marca a pessoa e o nome recebe o selo', (await x.page.evaluate(() => window.faPainelPrograma._planilha('todos')[0].linhas.filter((l) => l[l.length - 1] === 'Sim').map((l) => l[0]).join())) === 'P21' && (await x.page.$$('[data-pnl-nao-vai]')).length === 1);
    if (quem === ADM) {   /* 02/12: o selo fica na mesma linha do nome (antes ficava entre dois nomes) */
      const mesma = await x.page.evaluate(() => { const sel = document.querySelector('[data-pnl-nao-vai]'); if (!sel) return false; const nome = sel.previousElementSibling; if (!nome) return false; const a = sel.getBoundingClientRect(), b = nome.getBoundingClientRect(); return sel.parentElement.classList.contains('pnl-nome-linha') && (a.width === 0 || Math.abs(a.top - b.top) < b.height + 4); });
      ok('NV9 selo "não vai fazer" junto do nome, na mesma linha', mesma);
      /* NV12 (03/12, pedido da dona): o Relatório de pessoas também mostra o selo, e o Excel dele tem a coluna "Não vai fazer" */
      await x.page.evaluate(() => { location.hash = '#painel?v=relatorio'; });
      await esperarCondicao(x.page, () => !!document.querySelector('[data-pnl="rel-lista"]'), null, { limite: 10000, descricao: 'lista do relatório' });
      const rel = await x.page.evaluate(() => { const p = window.faPainelPrograma._relatorio()[0], i = p.cab.indexOf('Não vai fazer');
        return { selos: [...document.querySelectorAll('[data-pnl="rel-lista"] li:has([data-pnl-nao-vai])')].map((l) => l.querySelector('.pnl-nome-linha > span').textContent).join(), col: i, sim: i < 0 ? '' : p.linhas.filter((l) => l[i] === 'Sim').map((l) => l[0]).join() }; });
      ok('NV12 Relatório de pessoas: selo "não vai fazer" no nome e coluna no Excel do relatório', rel.selos === 'P21' && rel.col === 7 && rel.sim === 'P21' && await semRolagem(x.page), rel);
      if (process.env.FA_FOTOS) { await x.page.evaluate(() => { let e = document.querySelector('[data-pnl-nao-vai]'); while (e) { if (e.hidden) e.hidden = false; e = e.parentElement; } }); const li = x.page.locator('li:has([data-pnl-nao-vai])').first(); if (await li.isVisible()) await li.locator('xpath=..').screenshot({ path: path.join(process.env.FA_FOTOS, 'selo-nv-' + ctxOpts.viewport.width + '.png') }); }
    }
    ok('NV6 sem erro de JavaScript', !x.erros.length, x.erros); await x.ctx.close();
  }
}
async function admin(browser, ctxOpts) {
  console.log('\n== D. ADMIN › Painel do Programa ==');
  const x = await abrir(browser, ctxOpts, { db: banco({ semBase: true }), user: user(ADM) }, '#admin');
  await x.page.waitForSelector('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]', { timeout: 15000 });
  await x.page.click('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]');
  /* 21/12/2026: a aba abre na lista de programas; a edição fica na página de cada programa */
  await x.page.waitForSelector('[data-abrir-programa="principal"]', { timeout: 10000 });
  await x.page.click('[data-abrir-programa="principal"]');
  await x.page.waitForSelector('#pnlaConvAdd', { timeout: 10000 });
  /* sugestões das pessoas cadastradas ao digitar (nome ou e-mail); escolher preenche os dois campos, sem gravar */
  await x.page.fill('#pnlaConvNome', 'p1');
  { const sug = await x.page.$$eval('#pnlaConvSug:not([hidden]) [data-sug]', (l) => l.map((e) => e.getAttribute('data-sug')));
    await x.page.click('#pnlaConvSug [data-sug="p12_previ_com_br"]');
    const nome = await x.page.inputValue('#pnlaConvNome'), email = await x.page.inputValue('#pnlaConvEmail'), fechou = await x.page.$eval('#pnlaConvSug', (u) => u.hidden);
    await x.page.fill('#pnlaConvEmail', 'p13'); const porEmail = await x.page.$$eval('#pnlaConvSug:not([hidden]) [data-sug]', (l) => l.map((e) => e.getAttribute('data-sug'))); await x.page.press('#pnlaConvEmail', 'Escape');
    ok('D0 convidado: ao digitar, sugere quem tem conta no site (pelo nome ou e-mail); escolher preenche nome e e-mail e não grava nada', sug.includes('p1_previ_com_br') && sug.includes('p12_previ_com_br') && sug.length <= 8 && nome === 'P12' && email === 'p12@previ.com.br' && fechou && JSON.stringify(porEmail) === '["p13_previ_com_br"]' && await x.page.$eval('#pnlaConvSug', (u) => u.hidden) &&await x.page.evaluate(() => !(window.__CFG.db['fa-painel-convidados'] || {})['p12_previ_com_br']), { sug, nome, email, fechou, porEmail }); }
  await x.page.fill('#pnlaConvNome', 'Nova Pessoa'); await x.page.evaluate(() => { const i = document.getElementById('pnlaConvEmail'); i.value = 'nova@previ.com.br'; });  /* como colar: o campo completa "@previ.com.br" ao receber o foco */ await x.page.click('#pnlaConvAdd');
  await x.page.waitForTimeout(400);
  ok('D1 incluir convidado grava o registro com a autoria de quem incluiu', await x.page.evaluate(() => { const v = window.__CFG.db['fa-painel-convidados']['nova_previ_com_br']; return !!v && v.addedBy === 'adm@previ.com.br' && v.name === 'NOVA PESSOA'; }), { msg: await texto(x.page, '#pnlaConvMsg'), email: await x.page.inputValue('#pnlaConvEmail').catch(() => '?'), conv: await x.page.evaluate(() => Object.keys(window.__CFG.db['fa-painel-convidados'] || {})) });
  await x.page.waitForSelector('#pnlaSalvarCfg');
  const limTAntes = await x.page.inputValue('#pnlaLimT'); await x.page.fill('#pnlaLimT', '11');
  await x.page.click('#pnlaSalvarCfg'); await x.page.waitForTimeout(200);
  ok('D2 configuração inválida não grava e diz por quê', /limites de turmas/.test(await texto(x.page, '#pnlaCfgMsg')) && await x.page.evaluate(() => !(window.__ESCRITAS || []).some((w) => /^programa-config$/.test(w.path))));
  await x.page.fill('#pnlaLimT', limTAntes); await x.page.fill('#pnlaPrazo', util(30)); await x.page.fill('#pnlaFacil', 'p0@previ.com.br');
  await x.page.click('#pnlaSalvarCfg'); await x.page.waitForTimeout(500);
  ok('D3 configuração válida grava e acrescenta auditoria', await x.page.evaluate(() => { const c = window.__CFG.db['programa-config']; const a = window.__CFG.db['programa-config-auditoria'] || {}; return !!c && !!c.facilitadores && Object.keys(a).length >= 2; }));
  await x.page.waitForSelector('#pnlaCompTotal');
  await x.page.fill('#pnlaCompTotal', '592'); await x.page.fill('#pnlaCompInativa', '6'); await x.page.fill('#pnlaCompCargo', '72'); await x.page.fill('#pnlaMargem', '4');
  /* 10/12: formato de turma extra e facilitação compartilhada saíram da tela; valor já gravado é preservado ao salvar */
  ok('D3e sem os campos de turma extra, facilitação compartilhada e ocupação esperada', !(await x.page.$('[data-pnla="facilitacao"], #pnlaFacDisp, [data-pnla-fmt], #pnlaOcupacao')));
  ok('D3b sem base importada, a conta pede a base (não inventa número)', /Importe a base oficial/.test(await texto(x.page, '#pnlaCompConta')));
  await x.page.click('#pnlaSalvarCfg'); await x.page.waitForTimeout(500);
  ok('D3c total, situação não ativa, cargo não compatível e margem gravados; a ocupação esperada já gravada (sem campo na tela) é preservada', await x.page.evaluate(() => { const c = window.__CFG.db['programa-config']; return c.margem === 4 && c.ocupacaoEsperada === 70 && !c.facilitacao && !c.formatos && c.composicao && c.composicao.total === 592 && c.composicao.situacaoInativa === 6 && c.composicao.cargoIncompativel === 72; }));
  /* planilha com um e-mail repetido e um fora do domínio */
  const linhas = [['ANNOME', 'ANEMAIL', 'GERENCIA', 'DIRETORIA', 'nivel']];
  for (let i = 0; i < 24; i++) linhas.push(['P' + i, 'p' + i + '@previ.com.br', 'G' + (i % 3), i < 12 ? 'DIRA' : 'DIRB', i === 0 ? 'diretor' : i === 1 ? 'assessor' : 'tecnico']);
  linhas.push(['Repetida', 'p1@previ.com.br', 'G1', 'DIRA', 'tecnico']); linhas.push(['Provisorio', 'prov@adcmflex.com.br', 'INFOR', 'DISEG', 'tecnico']);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), 'base');
  const arq = path.join(require('os').tmpdir(), 'base-painel-teste.xlsx'); fs.writeFileSync(arq, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  await x.page.setInputFiles('#pnlaArquivo', arq);
  await x.page.waitForSelector('[data-pnla="previa"]', { timeout: 10000 });
  const pv = await texto(x.page, '[data-pnla="previa"]');
  await foto(x.page, 'admin-' + (ctxOpts.viewport.width) + '-previa');
  const pv2 = await texto(x.page, '[data-pnla="previa"]');
  ok('D4b prévia separa técnicos, gestores, diretores e assessores pela coluna nível', /Técnicoss*23/.test(pv2) && /Diretoress*1/.test(pv2) && /Assessoress*1/.test(pv2) && /coluna nível da planilha/.test(pv2), pv2.slice(0, 400));
  ok('D4 prévia mostra os totais e sinaliza repetido e fora do domínio, sem gravar', /Pessoas válidas\s*25/.test(pv) && /E-mail repetido/.test(pv) && /fora de @previ/.test(pv) && await x.page.evaluate(() => !window.__CFG.db['programa-publico-alvo']), pv.slice(0, 300));
  await x.page.click('#pnlaImportar'); await x.page.waitForTimeout(200);
  ok('D5 com pontos sinalizados, pede a confirmação de que conferiu', /Marque/.test(await texto(x.page, '#pnlaImpMsg')) && await x.page.evaluate(() => !window.__CFG.db['programa-publico-alvo']));
  await x.page.check('#pnlaConferi'); await x.page.click('#pnlaImportar'); await x.page.waitForTimeout(600);
  ok('D6 confirmada: versão 1 gravada e vigente, com 25 pessoas', await x.page.evaluate(() => { const b = window.__CFG.db['programa-publico-alvo']; return !!b && b.vigente === 1 && Object.keys(b.versoes['1'].pessoas).length === 25 && b.versoes['1'].total === 25 && b.versoes['1'].pessoas['p0_previ_com_br'].nivel === 'diretor' && b.versoes['1'].pessoas['p1_previ_com_br'].nivel === 'assessor'; }));
  /* D10: baixar a base vigente — é o que o painel usa, no formato do importador; baixar e importar de novo não muda ninguém */
  await x.page.waitForSelector('#pnlaBaixarBase', { timeout: 8000 });
  ok('D10 a base vigente diz de qual arquivo veio', /arquivo base-painel-teste\.xlsx \(26 linhas\)/.test(await texto(x.page, '[data-pnla="base-vigente"]')), await texto(x.page, '[data-pnla="base-vigente"]'));
  {
    const [dl] = await Promise.all([x.page.waitForEvent('download', { timeout: 15000 }), x.page.click('#pnlaBaixarBase')]);
    const baixado = path.join(require('os').tmpdir(), 'base-painel-baixada.xlsx'); await dl.saveAs(baixado);
    const wbB = XLSX.read(fs.readFileSync(baixado), { type: 'buffer' }), aba = wbB.SheetNames[0], m = XLSX.utils.sheet_to_json(wbB.Sheets[aba], { header: 1, defval: '' });
    const p0 = m.find((l) => l[1] === 'p0@previ.com.br'), p5 = m.find((l) => l[1] === 'p5@previ.com.br');
    ok('D11 o arquivo baixado tem a 1ª aba no formato do importador, com as 25 pessoas da versão vigente e o nível de cada uma', /^base-oficial-versao-1-\d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.suggestedFilename()) && aba === 'publico alvo' && JSON.stringify(m[0]) === JSON.stringify(['ANNOME', 'ANEMAIL', 'GERENCIA', 'DIRETORIA', 'nivel']) && m.length === 26 && p0 && p0[4] === 'diretor' && p5 && p5[4] === 'tecnico' && wbB.SheetNames[1] === 'Sobre esta base' && /Arquivo gerado: versão 1, 25 pessoas/.test(await texto(x.page, '#pnlaBaixarMsg')), { nome: dl.suggestedFilename(), aba, n: m.length, cab: m[0] });
    const antes = await x.page.evaluate(() => (window.__ESCRITAS || []).length);
    await x.page.setInputFiles('#pnlaArquivo', baixado);
    await x.page.waitForSelector('[data-pnla="previa"]', { timeout: 10000 });
    const pvB = await texto(x.page, '[data-pnla="previa"]');
    ok('D12 importar o arquivo baixado: prévia com as mesmas 25 pessoas, ninguém entra, sai ou muda, e nada gravado sem confirmar', /Pessoas válidas\s*25/.test(pvB) && /0 entram, 0 saem, 0 mudam/.test(pvB) && await x.page.evaluate((a) => (window.__ESCRITAS || []).length === a, antes), pvB.slice(0, 400));
    await x.page.click('#pnlaDescartar');
  }
  /* D13: cadastro × base — área do cadastro (fa-users.area) contra a gerência/diretoria da base vigente; só leitura */
  {
    await x.page.evaluate(() => { const u = window.__CFG.db['fa-users'], a = { p2: 'G2', p3: 'dira', p4: 'INTEC', p5: ' g2 ', p7: 'INTEC', p12: 'INFOR' }; Object.keys(a).forEach((n) => { u[n + '_previ_com_br'].area = a[n]; }); });
    const antes = await x.page.evaluate(() => (window.__ESCRITAS || []).length);
    await x.page.click('#pnlaCxb'); await x.page.waitForSelector('[data-pnla="cxb-resumo"]', { timeout: 8000 });
    const res = await texto(x.page, '[data-pnla="cxb-resumo"]');
    const pares = await x.page.$$eval('[data-pnla="cxb-pares"] tbody tr', (l) => l.map((t) => [...t.children].map((c) => c.textContent).join('|')));
    const nomes = await x.page.$$eval('[data-pnla="cxb-nomes"] tbody tr', (l) => l.map((t) => t.children[0].textContent));
    /* p4 e p7 (G1/DIRA) e p12 (G0/DIRB) diferentes; p2, p3 e p5 coincidem (gerência ou diretoria, sem diferença de caixa e espaço); 14 sem área */
    ok('D13 cadastro × base: lista quem tem a área do cadastro diferente da gerência e da diretoria da base, agrupado por combinação, sem gravar nada', /25 pessoas, 20 com cadastro/.test(res) && /3 com a área do cadastro diferente/.test(res) && /3 coincidem/.test(res) && /14 sem área/.test(res) &&
      JSON.stringify(pares) === JSON.stringify(['INTEC|G1|DIRA|2', 'INFOR|G0|DIRB|1']) && JSON.stringify(nomes) === JSON.stringify(['P12', 'P4', 'P7']) && await x.page.evaluate((a) => (window.__ESCRITAS || []).length === a, antes), { res, pares, nomes });
    await x.page.click('[data-pnla="cxb-nomes"] summary'); if (process.env.FA_FOTOS) await x.page.locator('[data-pnla="cxb"]').screenshot({ path: path.join(process.env.FA_FOTOS, 'admin-' + ctxOpts.viewport.width + '-cxb.png') }).catch(() => {});
    const [dl] = await Promise.all([x.page.waitForEvent('download', { timeout: 15000 }), x.page.click('#pnlaCxbXlsx')]);
    const arqC = path.join(require('os').tmpdir(), 'cadastro-x-base.xlsx'); await dl.saveAs(arqC);
    const wbC = XLSX.read(fs.readFileSync(arqC), { type: 'buffer' }), dif = XLSX.utils.sheet_to_json(wbC.Sheets['Diferentes'], { header: 1, defval: '' });
    ok('D13b Excel da conferência: abas Diferentes, Resumo e Sem área no cadastro, com as mesmas pessoas da tela', JSON.stringify(wbC.SheetNames) === JSON.stringify(['Diferentes', 'Resumo', 'Sem área no cadastro']) && dif.length === 4 && dif[1][0] === 'P12' && dif[1][2] === 'INFOR', { abas: wbC.SheetNames, dif });
  }
  /* Não vão fazer: escolher na base, motivo obrigatório, grava marca + motivo + auditoria; retirar apaga os dois */
  await x.page.waitForSelector('#pnlaNvNome'); await x.page.fill('#pnlaNvNome', 'p12'); await x.page.click('#pnlaNvSug [data-sug="p12_previ_com_br"]'); await x.page.click('#pnlaNvAdd');
  ok('D14 sem motivo não grava', /motivo/.test(await texto(x.page, '#pnlaNvMsg')) && await x.page.evaluate(() => !(window.__CFG.db['programa-nao-participa'] || {}).p12_previ_com_br));
  ok('D14a motivos da indicação: Férias, Licença, Saiu da empresa, Outro motivo', JSON.stringify(await x.page.$$eval('#pnlaNvMotivo option', (o) => o.filter((e) => e.value).map((e) => e.value + '=' + e.textContent))) === JSON.stringify(['ferias=Férias', 'licenca=Licença', 'saiu=Saiu da empresa', 'outro=Outro motivo']));
  await x.page.selectOption('#pnlaNvMotivo', 'licenca'); await x.page.fill('#pnlaNvVolta', '2020-01-02'); await x.page.click('#pnlaNvAdd'); await x.page.waitForSelector('tr[data-nv="p12_previ_com_br"]');
  ok('D14b indica: marca sem motivo num nó, motivo e volta no outro, auditoria; avisa volta antes da data-limite', await x.page.evaluate(() => { const b = window.__CFG.db, d = (b['programa-nao-participa-detalhe'] || {}).p12_previ_com_br || {}; return b['programa-nao-participa'].p12_previ_com_br === true && d.motivo === 'licenca' && d.volta === '2020-01-02' && d.por === 'adm@previ.com.br' && Object.values(b['programa-config-auditoria']).some((a) => a.campo === 'nao-vai-fazer' && /Licença/.test(a.depois)); }) && /ainda pode fazer/.test(await texto(x.page, 'tr[data-nv="p12_previ_com_br"]')));
  if (process.env.FA_FOTOS) await x.page.locator('#pnlaNaoVao').screenshot({ path: path.join(process.env.FA_FOTOS, 'nv-admin-' + ctxOpts.viewport.width + '.png') });
  /* editar o motivo: sem mudar nada não grava; trocar para "Saiu da empresa" e tirar a volta grava o detalhe, mantém a marca e audita antes/depois */
  await x.page.click('[data-nv-ed="p12_previ_com_br"]'); await x.page.click('#pnlaNaoVao [data-nv-ed-ok]');
  ok('D14d editar sem mudar nada não grava', /Nada mudou/.test(await texto(x.page, '#pnlaNaoVao [data-nv-ed-msg]')));
  await x.page.selectOption('#pnlaNaoVao [data-nv-ed-motivo]', 'saiu'); await x.page.fill('#pnlaNaoVao [data-nv-ed-volta]', ''); await x.page.click('#pnlaNaoVao [data-nv-ed-ok]');
  await esperarCondicao(x.page, () => !document.querySelector('#pnlaNaoVao [data-nv-ed-ok]') || /não foi possível/i.test((document.querySelector('#pnlaNaoVao [data-nv-ed-msg]') || {}).textContent || ''), undefined, { limite: 8000, descricao: 'edição do motivo gravada (ou erro mostrado) no ADMIN › Não vão fazer' });
  const msgEd = await x.page.$eval('#pnlaNaoVao [data-nv-ed-msg]', (e) => e.textContent).catch(() => '');
  ok('D14e editar o motivo: "Saiu da empresa", sem volta, marca mantida, auditoria com antes e depois, fora de "Saíram da lista"', await x.page.evaluate(() => { const b = window.__CFG.db, d = b['programa-nao-participa-detalhe'].p12_previ_com_br; const a = Object.values(b['programa-config-auditoria']).find((e) => e.campo === 'nao-vai-fazer' && /Licença/.test(e.antes) && /Saiu da empresa/.test(e.depois)); return b['programa-nao-participa'].p12_previ_com_br === true && d.motivo === 'saiu' && !d.volta && !!a && a.motivo === 'Motivo alterado' && ![...document.querySelectorAll('[data-nv-saida]')].some((t) => /Saiu da empresa/.test(t.textContent)); }), msgEd);
  await x.page.click('[data-nv-rem="p12_previ_com_br"]'); await x.page.selectOption('#pnlaNaoVao [data-nv-saida-motivo]', 'Vai fazer o programa'); await x.page.click('#pnlaNaoVao [data-sim]'); await x.page.waitForSelector('tr[data-nv="p12_previ_com_br"]', { state: 'detached' });
  ok('D14c retirar (com o motivo da saída) apaga a marca e o motivo e registra a saída na auditoria', await x.page.evaluate(() => !(window.__CFG.db['programa-nao-participa'] || {}).p12_previ_com_br && !(window.__CFG.db['programa-nao-participa-detalhe'] || {}).p12_previ_com_br && Object.values(window.__CFG.db['programa-config-auditoria'] || {}).some((a) => a.campo === 'nao-vai-fazer' && a.motivo === 'Vai fazer o programa')));
  ok('D7 ADMIN sem rolagem lateral', await semRolagem(x.page));
  const fixoAdm = await x.page.evaluate((larga) => [...document.querySelectorAll('#adminPainelPrograma .admin-table thead th')].map((th) => { const cs = getComputedStyle(th), w = th.closest('.table-scroll-wrap'), ws = w && getComputedStyle(w);
    return cs.position === 'sticky' && !/rgba\(.*, 0\)|transparent/.test(cs.backgroundColor) && (!w || (larga ? ws.overflowY === 'visible' && parseFloat(cs.top) > 0 : ws.overflowY === 'auto' && parseFloat(cs.top) === 0)); }), ctxOpts.viewport.width >= 1180);
  ok('D7b ADMIN › Painel: títulos das colunas das tabelas ficam à vista ao rolar (abaixo do menu no computador; no topo do quadro no celular)', fixoAdm.length > 0 && fixoAdm.every(Boolean), fixoAdm);
  const pva = await verificarTela(x.page, { escopo: '#adminPainelPrograma', largura: ctxOpts.viewport.width, focos: 0 });
  ok('D9 padrão visual na aba do ADMIN', !pva.length, pva.slice(0, 3));
  ok('D8 nenhum erro de JavaScript (ADMIN)', !x.erros.length, x.erros);
  await x.ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await rodada(browser, 'Desktop', { viewport: { width: 1366, height: 900 } });
  await rodada(browser, 'Celular (375 px)', Object.assign({}, devices['iPhone 12'], { viewport: { width: 375, height: 800 } }));
  await gapsGrandes(browser, 'Desktop', { viewport: { width: 1366, height: 900 } });
  await gapsGrandes(browser, 'Celular (375 px)', Object.assign({}, devices['iPhone 12'], { viewport: { width: 375, height: 800 } }));
  await naoVaoFazer(browser, 'Desktop', { viewport: { width: 1366, height: 900 } });
  await naoVaoFazer(browser, 'Celular (375 px)', Object.assign({}, devices['iPhone 12'], { viewport: { width: 375, height: 800 } }));
  await admin(browser, { viewport: { width: 1366, height: 900 } });
  await admin(browser, Object.assign({}, devices['iPhone 12'], { viewport: { width: 375, height: 800 } }));
  await browser.close();
  console.log('\n' + oks + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
