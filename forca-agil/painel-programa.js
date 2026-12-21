/* ============================================================
   Força Ágil — PAINEL DO PROGRAMA (#painel)

   Visão executiva (4 blocos: cobertura, viabilidade, principais gaps, decisões) e consultas (#painel?v=diretorias |
   mobilizacao | ausencias | capacidade | evolucao). Só para o admin geral e os convidados (fa-painel-convidados; router.js
   e as regras do banco). Convidado só consulta: nada aqui grava no banco.

   Atualização: os dados são lidos do Firebase UMA vez ao abrir e de novo a cada "Atualizar dados" — sem ouvintes
   permanentes, sem agendamento. O horário mostrado é o da última LEITURA concluída (relógio do servidor), nunca o da
   abertura da página. Falha de leitura mantém os números anteriores, com o horário deles e o aviso.

   Todo número vem de faProgramaCobertura.calcular (programa-cobertura-nucleo.js). Nada é calculado aqui.
   ============================================================ */
(function () {
  'use strict';
  var NUC = window.faProgramaCobertura;
  /* VÁRIOS PROGRAMAS (20/12/2026): o Painel mostra UM programa por vez — o escolhido no seletor do topo (lembrado neste
     navegador). Admin geral vê todos; convidado, só os programas em que foi convidado (faAuth.programasConvidado). Os
     caminhos de cada programa vêm de programas.js; o calendário de dias sem expediente vale para todos. */
  var PR = window.faProgramas;
  function pidAtual() { return (st && st.pid) || PR.PRINCIPAL; }
  function cam(p) { return PR.caminho(pidAtual(), p); }
  function souAdminGeral() { var A = window.faAuth, s = A && A.getSession(); return !!(s && A.isAdmin && A.isAdmin(s.email)); }
  function garantirProgramas() {
    if (st.programas) return Promise.resolve();
    return PR.listar().then(function (lista) {
      var conv = (window.faAuth && window.faAuth.programasConvidado) ? window.faAuth.programasConvidado() : [];
      var vis = souAdminGeral() ? lista : lista.filter(function (p) { return conv.indexOf(p.id) !== -1; });
      if (!vis.length) vis = [lista[0]];
      st.programas = vis;
      var lembrado = PR.escolhido();
      st.pid = vis.some(function (p) { return p.id === lembrado; }) ? lembrado : vis[0].id;
    }, function () { st.programas = [{ id: PR.PRINCIPAL, nome: PR.NOME_PADRAO }]; st.pid = PR.PRINCIPAL; });
  }
  function nomePrograma() { var p = (st.programas || []).filter(function (x) { return x.id === pidAtual(); })[0]; return p ? p.nome : ''; }
  function trocarPrograma(id) {
    if (!id || id === st.pid) return;
    PR.escolher(id); st.pid = id;
    st.r = null; st.base = null; st.lidoEm = null; st.erro = null; st.marcas = null; st.antes = undefined;
    atualizar();
  }
  var NOS = ['eventos', 'turmas', 'turmas-config', 'turmas-interesse', 'turmas-checkin', 'fa-users', 'fa-gerentes', 'fa-diretores',
    'eventos-publico', 'turmas-publico'];
  var VISTAS = { diretorias: 'Diretorias e áreas', mobilizacao: 'Mobilização', ausencias: 'Ausências e registros de presença', capacidade: 'Capacidade e calendário', evolucao: 'Evolução', relatorio: 'Relatório de pessoas', publico: 'Público: antes e agora', conflitos: 'Conflitos' };
  var ROT = { realizou: 'Realizou', inscrita: 'Inscrita', interessada: 'Interessada', 'sem-engajamento': 'Cadastrada sem engajamento', 'sem-cadastro': 'Sem cadastro' };
  var COR = { realizou: '#7ee2a8', inscrita: '#4a90f0', interessada: '#b58cff', 'sem-engajamento': '#f5b041', 'sem-cadastro': '#e5484d' };
  var FATOR = { capacidade: 'Capacidade insuficiente', mobilizacao: 'Mobilização insuficiente', calendario: 'Calendário insuficiente' };
  var NOMEG = { tecnicos: 'técnicos', gestores: 'gestores', diretores: 'diretores', assessores: 'assessores' };
  var PUBS = { todos: 'Todos', tecnicos: 'Técnicos', gestores: 'Gestores', diretores: 'Diretores', assessores: 'Assessores' };
  /* pub = filtro de público (Gaps por diretoria e Diretorias e áreas); modo = o que o bloco de gaps mostra ('gap' pessoas a
     alcançar | 'cob' cobertura %). Sobrevivem a "Atualizar dados". */
  var st = { r: null, lidoEm: null, carregando: false, erro: null, base: null, pub: 'todos', modo: 'gap',
    rel: { ev: null, sit: null } };   /* Relatório de pessoas: eventos e situações escolhidos (null = todos); sobrevivem a "Atualizar dados" */
  function recorte(r) { return (r.porPublico && r.porPublico[st.pub]) || r.porPublico.todos; }
  function filtroPublico() {
    return '<div class="pnl-ordem" role="group" aria-label="Público" data-pnl="filtro-publico">' + Object.keys(PUBS).map(function (k) {
      return '<button type="button" class="btn btn--sm" data-pnl-pub="' + k + '" aria-pressed="' + (st.pub === k) + '">' + PUBS[k] + '</button>'; }).join('') + '</div>';
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1).replace('.', ','); }
  function pct(a, b) { return b ? f1(a / b * 100) + '%' : '—'; }
  function br(iso) { if (!iso) return '—'; var p = iso.split('-'); return p[2] + '/' + p[1]; }
  function brAno(iso) { if (!iso) return '—'; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function hojeLocal() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hora(ms) { var d = new Date(ms); return brAno(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')) + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function vista() { var m = /[?&]v=([a-z]+)/.exec(location.hash || ''); return m && VISTAS[m[1]] ? m[1] : 'executiva'; }
  function linkVista(v, txt) { return '<a class="avp-voltar-link pnl-nav" href="#painel?v=' + v + '">' + esc(txt) + ' →</a>'; }
  /* Parâmetros do endereço: d = diretoria a abrir em Diretorias e áreas; foco = bloco (data-pnl) a mostrar; de = bloco da
     visão executiva de onde a pessoa veio (o "← Voltar ao painel" devolve a ela, não ao topo). */
  function params() {
    var o = {}; (String(location.hash || '').split('?')[1] || '').split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) { try { o[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); } catch (e) { /* parâmetro malformado: ignorado */ } } });
    return o;
  }
  function blocoValido(b) { return /^[a-z0-9-]+$/.test(b || '') ? b : ''; }
  /* Cada decisão leva à consulta onde se age sobre ela. Decisão sem destino aqui fica sem link (etiqueta neutra). */
  var DESTINO_DECISAO = {
    'abrir-turmas': ['capacidade', '', 'Ver capacidade e calendário'], prazo: ['capacidade', '', 'Ver capacidade e calendário'],
    'turma-outros-publicos': ['capacidade', '', 'Ver capacidade e calendário'], duplicadas: ['capacidade', '', 'Ver capacidade e vagas'],
    mobilizar: ['mobilizacao', 'mob-sem-cadastro', 'Ver quem falta'], converter: ['mobilizacao', 'mob-interessada', 'Ver as interessadas'],
    reconvocar: ['ausencias', 'aus-pendentes', 'Ver as ausências'], 'conferir-presenca': ['ausencias', '', 'Ver o registro de presença'],
    'encerrar-turmas': ['ausencias', '', 'Ver o registro de presença']
  };
  function hrefDecisao(x) { var d = DESTINO_DECISAO[x.tipo]; return d ? '#painel?v=' + d[0] + (d[1] ? '&foco=' + d[1] : '') + '&de=bloco-decisoes' : ''; }
  /* Depois de desenhar: abre a diretoria pedida (d) ou rola até o bloco pedido (foco). Uma vez por endereço, para que
     "Atualizar dados" e os filtros não puxem a tela de volta. */
  function aplicarFoco() {
    if (!st.r || st.focoAplicado === location.hash) return;
    var p = params(), alvo = null;
    if (p.d && vista() === 'diretorias') {
      [].some.call(document.querySelectorAll('#painelConteudo tr[data-pnl-dir-nome]'), function (tr) {
        if (tr.getAttribute('data-pnl-dir-nome') !== p.d) return false;
        var b = tr.querySelector('[data-pnl-abrir]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click();
        alvo = tr; return true;
      });
    } else if (blocoValido(p.foco)) alvo = document.querySelector('#painelConteudo [data-pnl="' + p.foco + '"]');
    st.focoAplicado = location.hash;
    /* Imediato (não suave): o site tem scroll-behavior: smooth e a troca de endereço sobe ao topo; no celular, com a
       página longa, as duas animações se atropelavam e o destino não aparecia. */
    if (alvo) setTimeout(function () { alvo.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 0);
  }

  /* ---------- leitura (uma passada; nenhum ouvinte fica aberto) ---------- */
  function ler() {
    var db = firebase.database();
    var umaVez = function (p) { return db.ref(p).once('value').then(function (s) { return s.val(); }, function (e) { var x = new Error('leitura'); x.no = p; x.causa = e; throw x; }); };
    var offset = db.ref('.info/serverTimeOffset').once('value').then(function (s) { return Number(s.val()) || 0; }, function () { return 0; });
    var ativo = db.ref('publicos-config/ativo').once('value').then(function (s) { return s.val() === true; }, function () { return null; });
    var base = umaVez(cam('publico-alvo') + '/vigente').then(function (v) {
      if (!v) return null;
      return umaVez(cam('publico-alvo') + '/versoes/' + v).then(function (ver) { return ver ? { versao: v, importadaEm: ver.importadaEm, origem: ver.origem, total: ver.total, pessoas: ver.pessoas || {} } : null; });
    });
    var prog = { config: cam('config'), calendario: 'programa-calendario', nao: cam('nao-participa') };
    var lista = NOS.concat([prog.config, prog.calendario, prog.nao]);
    return Promise.all([Promise.all(lista.map(umaVez)), base, ativo, offset]).then(function (x) {
      var d = {}; lista.forEach(function (n, i) { d[n] = x[0][i] || {}; });
      return { dados: d, base: x[1], ativo: x[2], offset: x[3], prog: prog };
    });
  }
  function montarEntrada(l) {
    var d = l.dados;
    return { hoje: hojeLocal(), eventos: d.eventos, turmas: d.turmas, config: d['turmas-config'], interesse: d['turmas-interesse'], checkin: d['turmas-checkin'],
      users: d['fa-users'], gerentes: d['fa-gerentes'], diretores: d['fa-diretores'], eventosPublico: d['eventos-publico'], turmasPublico: d['turmas-publico'],
      publicosAtivo: l.ativo, programa: d[l.prog.config] || {}, calendario: d[l.prog.calendario] || {}, naoParticipa: d[l.prog.nao] || {}, base: l.base };
  }
  function atualizar() {
    if (st.carregando) return;
    st.carregando = true; st.erro = null; render();
    st.antes = undefined;   /* "Atualizar dados" relê também o antes e agora do público */
    if (st.marcas) carregarMarcasConflitos(true);   /* "Atualizar dados" relê também as marcações dos conflitos */
    garantirProgramas().then(ler).then(function (l) {
      var r = NUC.calcular(montarEntrada(l), window.faTurmasUtil, window.faPublicosNucleo);
      st.r = r; st.base = l.base; st.lidoEm = Date.now() + l.offset;
    }).catch(function (e) {
      console.warn('[painel] leitura falhou', e && e.no, e && e.causa);
      st.erro = e && e.no ? 'Não foi possível ler os dados agora (' + e.no + ').' : 'Não foi possível calcular os indicadores agora.';
    }).then(function () { st.carregando = false; render(); });
  }

  /* ---------- cabeçalho ---------- */
  function cabecalho(titulo, sub, comVoltar) {
    var r = st.r, h = '<div class="pnl-topo"><div class="pnl-topo-titulo">' + (comVoltar ? '<a class="avp-voltar-link" href="#painel' + (blocoValido(params().de) ? '?foco=' + params().de : '') + '">← Voltar ao painel</a>' : '') +
      '<span class="eyebrow">Painel do Programa' + (st.programas && st.programas.length < 2 && nomePrograma() && st.programas[0].id !== PR.PRINCIPAL ? ' · ' + esc(nomePrograma()) : '') + '</span>' +
      (st.programas && st.programas.length > 1 ? '<label class="pnl-programa">Programa <select data-pnl="programa" class="avp-select" aria-label="Programa">' + st.programas.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === pidAtual() ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' : '') +
      '<h1>' + esc(titulo) + '</h1>' + (sub ? '<p class="pnl-sub">' + esc(sub) + '</p>' : '') + '</div>';
    h += '<div class="pnl-estado" aria-live="polite">';
    if (r && r.prazo) h += '<span class="pnl-prazo">Data-limite da meta: <b>' + brAno(r.prazo) + '</b></span>';
    h += '<span class="pnl-lido" data-pnl="lido">' + (st.lidoEm ? 'Dados lidos em ' + hora(st.lidoEm) : 'Dados ainda não lidos') + '</span>';
    h += '<button type="button" class="btn btn--sm" data-pnl="atualizar"' + (st.carregando ? ' disabled aria-busy="true"' : '') + '>' + (st.carregando ? 'Atualizando…' : 'Atualizar dados') + '</button>';
    if (st.erro) h += '<span class="pnl-erro" role="alert" data-pnl="erro">' + esc(st.erro) + (st.lidoEm ? ' Os números exibidos são de ' + hora(st.lidoEm) + '.' : '') + '</span>';
    return h + '</div></div>';
  }
  function avisoPendencias(r) {
    var faltam = r.pendencias.map(function (p) { return { prazo: 'a data-limite', eventos: 'os eventos que fazem parte do programa', base: 'a base oficial do público-alvo' }[p]; });
    var admin = window.faAuth && window.faAuth.getSession() && window.faAuth.isAdmin(window.faAuth.getSession().email);
    return '<div class="pnl-alerta" data-pnl="pendencias"><b>Configuração incompleta.</b> Falta definir ' + faltam.join(', ') + '. ' +
      (admin ? '<a class="avp-mapa-link" href="#admin" data-pnl-admin>Configurar em ADMIN › Painel do Programa</a>' : 'Peça à administração do programa.') + '</div>';
  }

  /* ---------- visão executiva ---------- */
  function regua(r) {
    var W = 640, x = function (v) { return Math.max(0, Math.min(W, v / 100 * W)); }, p = r.pct;
    /* Realizado e "Com as que cabem" dividem o alto da régua: se ficariam um sobre o outro, o Realizado sobe uma linha */
    var xR = Math.min(575, Math.max(62, x(p.realizado))), xE = Math.min(540, Math.max(120, x(p.maxExpansao))), junto = Math.abs(xE - xR) < 165, yR = junto ? 8 : 26;
    var xP = Math.min(560, Math.max(90, x(p.maxPlanejado)));
    return '<svg class="pnl-regua" viewBox="0 ' + (junto ? '-8 640 120' : '0 640 112') + '" role="img" aria-label="Realizado ' + f1(p.realizado) + '%; máximo com as turmas planejadas ' + f1(p.maxPlanejado) + '%; máximo com as turmas que cabem no calendário ' + f1(p.maxExpansao) + '%; meta 100%">' +
      '<defs><pattern id="pnlHach" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#ff3b30" stroke-width="3" opacity=".55"/></pattern></defs>' +
      '<rect x="0" y="40" width="640" height="24" rx="12" fill="rgba(255,255,255,.07)"/>' +
      '<rect x="0" y="40" width="' + x(p.maxExpansao) + '" height="24" rx="12" fill="rgba(122,240,232,.10)" stroke="#7af0e8" stroke-dasharray="4 3"/>' +
      '<rect x="0" y="40" width="' + x(p.maxPlanejado) + '" height="24" rx="12" fill="rgba(122,240,232,.35)"/>' +
      '<rect x="0" y="40" width="' + x(p.realizado) + '" height="24" rx="12" fill="#7ee2a8"/>' +
      (p.maxExpansao < 100 ? '<rect x="' + x(p.maxExpansao) + '" y="40" width="' + (W - x(p.maxExpansao)) + '" height="24" fill="url(#pnlHach)"/>' : '') +
      '<line x1="' + Math.min(638, x(r.pctMeta)) + '" y1="30" x2="' + Math.min(638, x(r.pctMeta)) + '" y2="74" stroke="#f5c518" stroke-width="3"/>' +
      '<g font-family="Oswald, sans-serif" font-size="14">' +
      '<text x="' + xR + '" y="' + yR + '" fill="#7ee2a8" text-anchor="middle">Realizado ' + f1(p.realizado) + '%</text>' +
      '<text x="' + xP + '" y="84" fill="#b8c6e4" text-anchor="middle">Planejadas ' + f1(p.maxPlanejado) + '%</text>' +
      '<text x="' + xE + '" y="26" fill="#7af0e8" text-anchor="middle">Com as que cabem ' + f1(p.maxExpansao) + '%</text>' +
      '<text x="' + Math.min(634, x(r.pctMeta)) + '" y="104" fill="#f5c518" text-anchor="end">Meta ' + f1(r.pctMeta) + '%</text></g></svg>';
  }
  /* Segunda conta: sem quem a administração indicou que não vai fazer. O público, a meta e a capacidade não mudam. */
  function naoVaoResumo(r) {
    var t = r.porPublico.todos.total; if (!t.naoVao) return '';
    return '<p class="pnl-sub" data-pnl="nao-vao">' + (t.naoVao === 1 ? '1 pessoa não vai' : t.naoVao + ' pessoas não vão') + ' fazer. ' + (t.naoVao === 1 ? 'Sem ela' : 'Sem elas') + ': <b>' + f1(t.coberturaPossivel) + '%</b> realizado, <b>' + (t.faltaPossivel === 1 ? 'falta 1 pessoa' : 'faltam ' + t.faltaPossivel + ' pessoas') + '</b></p>';
  }
  /* 02/12 (pedido da dona): os números de quem não vai fazer saem da tabela "Situação por diretoria" e ficam só aqui, com
     as duas informações lado a lado e separadas — "Com todos" (o público inteiro) e "Sem quem não vai fazer". */
  function naoVaoTabela(rec) {
    var T = rec.total; if (!T.naoVao) return '';
    var linha = function (o, nome, cls, neg) {
      var b = function (x) { return neg ? '<b>' + x + '</b>' : x; };
      var td = function (v, c, k) { return '<td class="pnl-n' + (c ? ' ' + c : '') + '"' + (neg && k ? ' data-pnl="' + k + '"' : '') + '>' + b(v) + '</td>'; };
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + (neg ? ' data-pnl="nao-vao-total"' : '') + '><td>' + nome + '</td>' +
        td(o.total) + td(o.naoVao) + td(o.realizou) +
        td(o.total ? f1(o.cobertura) + '%' : '—', 'pnl-nv-com pnl-nv-ini') + td(o.total - o.realizou, 'pnl-nv-com', 'nv-gap-real-total') + td(o.gap, 'pnl-nv-com', 'nv-gap-total') +
        td(o.publicoPossivel, 'pnl-nv-sem pnl-nv-ini') + td(o.publicoPossivel ? f1(o.coberturaPossivel) + '%' : '—', 'pnl-nv-sem') + td(o.faltaPossivel, 'pnl-nv-sem', 'gap-real-possivel-total') + td(o.gapPossivel, 'pnl-nv-sem', 'gap-possivel-total') + '</tr>';
    };
    var th = function (c, cls, tit) { return '<th class="pnl-n' + (cls ? ' ' + cls : '') + '"' + (tit ? ' title="' + tit + '"' : '') + '>' + c + '</th>'; };
    return '<article class="pnl-card" data-pnl="nao-vao-tabela"><h2>Com e sem quem não vai fazer' + (st.pub === 'todos' ? '' : ' · ' + esc(PUBS[st.pub])) + '</h2><div class="table-scroll-wrap"><table class="admin-table pnl-tabela pnl-tabela-nv"><thead>' +
      '<tr class="pnl-nv-grupos"><th rowspan="2">Diretoria</th><th class="pnl-n" rowspan="2">Público</th><th class="pnl-n" rowspan="2">Não vão fazer</th><th class="pnl-n" rowspan="2">Realizou</th>' +
      '<th colspan="3" class="pnl-nv-com pnl-nv-ini" scope="colgroup">Com todos</th><th colspan="4" class="pnl-nv-sem pnl-nv-ini" scope="colgroup">Sem quem não vai fazer</th></tr><tr>' +
      th('Cobertura', 'pnl-nv-com pnl-nv-ini') + th('Gap (real.)', 'pnl-nv-com', 'Gap (realizado) = público − realizou') + th('Gap (proj.)', 'pnl-nv-com', 'Gap (projetado) = público − projetados') +
      th('Público possível', 'pnl-nv-sem pnl-nv-ini') + th('Cobertura', 'pnl-nv-sem') + th('Gap (real.)', 'pnl-nv-sem', 'Gap (realizado) sem quem não vai fazer = público possível − realizou') + th('Gap (proj.)', 'pnl-nv-sem', 'Gap (projetado) sem quem não vai fazer') + '</tr></thead><tbody>' +
      rec.diretorias.map(function (d) {
        return linha(d, esc(d.nome)) + (podeExportar() ? d.gerenciasTodas : d.gerencias).map(function (g) { return linha(g, '<span class="pnl-ger-nome">' + esc(g.nome) + '</span>', 'pnl-ger'); }).join('');
      }).join('') + linha(T, '<b>Total</b>', '', true) + '</tbody></table></div>' +
      '<p class="pnl-nota">Não vão fazer = pessoas indicadas pela administração que ainda não realizaram; todas as gerências aparecem, com ou sem alguém indicado. <b>Com todos</b>: as contas do público inteiro (as mesmas da tabela de cima). <b>Sem quem não vai fazer</b>: público possível = público − não vão fazer; gap (realizado) = público possível − realizou; gap (projetado) = o gap projetado sem essas pessoas (quem tem vaga já não estava nele). O público, a meta e as outras contas do painel não mudam.</p></article>';
  }
  /* 02/12 (pedido da dona): "extremamente claro" — a planilha inteira como uma conta, de cima para baixo: cada pessoa
     em uma linha só (Facilitador > Fez = aprovado > Não vai fazer > Ainda não fez, aberto pela situação). */
  /* 13/12/2026 (pedido da dona): o número de facilitadores abre a lista de quem são, logo abaixo da linha (só admin geral,
     como as outras listas de nomes do painel). 14/12/2026 (pedido da dona): vale para todos os números do quadro "Quem está na
     planilha" — cada um abre as pessoas daquela linha. onde = identificador da lista; lista = [{ nome, email, gerencia }]. */
  function numLista(v, k, onde, lista) {
    if (!podeExportar() || !lista.length) return '<b data-pnl="' + k + '">' + v + '</b>';
    return '<b data-pnl="' + k + '"><button type="button" class="pnl-conta-ver" data-pnl-lista-ver="' + onde + '" aria-expanded="false" aria-controls="pnlLista-' + onde + '" title="Ver quem são">' + v + '</button></b>';
  }
  function nomesLista(onde, lista) {
    if (!podeExportar() || !lista.length) return '';
    var ord = lista.slice().sort(function (a, b) { return String(a.nome || a.email).localeCompare(String(b.nome || b.email), 'pt-BR'); });
    return '<li class="pnl-conta-nomes" id="pnlLista-' + onde + '" data-pnl-lista="' + onde + '" hidden><ul>' + ord.map(function (x) { return '<li>' + esc(x.nome || x.email) + (x.gerencia ? ' <small>' + esc(x.gerencia) + '</small>' : '') + '</li>'; }).join('') + '</ul></li>';
  }
  function contaBase(r) {
    var d = r.divisaoBase; if (!d) return '';
    var lis = r.lista || [], facBase = (r.facilitadoresLista || []).filter(function (x) { return x.naBase; });
    var de = function (fn) { return lis.filter(fn); };
    var li = function (sinal, rot, v, k, onde, lista, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + (sinal ? '<i aria-hidden="true">' + sinal + '</i> ' : '') + rot + '</span>' + numLista(v, k, onde, lista) + '</li>' + nomesLista(onde, lista); };
    var f = r.faltam || {};   /* as mesmas categorias da Mobilização */
    var sub = function (rot, cat) { return li('', rot, f[cat] || 0, 'base-nf-' + cat, 'nf-' + cat, de(function (p) { return p.situacao !== 'realizou' && !p.naoVaiFazer && p.falta === cat; }), 'pnl-conta-sub'); };
    return '<div class="pnl-conta" data-pnl="divisao-base"><p class="pnl-conta-tit">Quem está na planilha (base oficial)</p><ul>' +
      li('', 'Total da planilha', d.total, 'base-total', 'total', lis.concat(facBase), 'pnl-conta-tot') +
      li('=', 'Fez <small>(aprovado com a frequência mínima)</small>', d.fez, 'base-fez', 'fez', de(function (p) { return p.situacao === 'realizou'; })) +
      li('+', 'Facilitadores', d.facilitadores, 'base-facilitadores', 'planilha', facBase) +
      /* 14/12/2026 (pedido da dona): "Não vai fazer" e "Ainda não fez" passam a "Não realizado", com e sem justificativa */
      li('+', 'Não realizado <small>(com justificativa)</small>', d.naoVai, 'base-nao-vai', 'nao-vai', de(function (p) { return p.situacao !== 'realizou' && p.naoVaiFazer; })) +
      li('+', 'Não realizado <small>(sem justificativa)</small>', d.naoFez, 'base-nao-fez', 'nao-fez', de(function (p) { return p.situacao !== 'realizou' && !p.naoVaiFazer; })) +
      sub('já inscritas numa turma', 'inscrita') + sub('interessadas, sem inscrição', 'interessada') + sub('faltaram e não se inscreveram de novo', 'faltou') +
      sub('com cadastro, sem inscrição', 'sem-inscricao') + sub('sem cadastro no site', 'sem-cadastro') +
      '</ul></div>';
  }
  function executiva(r) {
    carregarMarcasConflitos();   /* só admin geral: para o número de conflitos em aberto nas Consultas */
    var c = r.cap, nec = (c.tecnicos.necessarias || 0) + (c.gestores.necessarias || 0), cabem = (c.tecnicos.abrir || 0) + (c.gestores.abrir || 0);
    var semTurma = Math.max(0, r.meta - r.realizou - r.maxExpansao), ang = r.N ? r.realizou / r.N * 314.16 : 0;
    var h = '<div class="pnl-grade">';
    /* 1. cobertura */
    h += '<article class="pnl-card" data-pnl="bloco-cobertura"><h2>1 · Cobertura</h2><div class="pnl-cob">' +
      '<svg class="pnl-anel" viewBox="0 0 120 120" role="img" aria-label="' + pct(r.realizou, r.N) + ' realizado"><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="14"/>' +
      '<circle cx="60" cy="60" r="50" fill="none" stroke="#7ee2a8" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + ang + ' 314.2" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="64" text-anchor="middle" fill="#eaf1ff" font-family="Anton, sans-serif" font-size="24">' + pct(r.realizou, r.N) + '</text></svg>' +
      '<div><div class="pnl-big"><span data-pnl="realizou">' + r.realizou + '</span> <small>de <span data-pnl="publico">' + r.N + '</span></small></div><p class="pnl-sub">pessoas do público-alvo realizaram</p>' +
      (r.excluidosFacilitadores ? '<p class="pnl-sub" data-pnl="publico-conta"><small>' + r.N + ' = ' + (r.N + r.excluidosFacilitadores) + ' da planilha − ' + r.excluidosFacilitadores + (r.excluidosFacilitadores === 1 ? ' facilitador' : ' facilitadores') + '</small></p>' : '') +
      '<p class="pnl-pend"><span data-pnl="pendentes">' + r.pendentes + '</span> pendentes</p>' + naoVaoResumo(r) +
      /* 02/12 (decisão da dona): alunos e facilitadores separados, somados no total de treinados; a cobertura acima é só dos alunos */
      (r.margem ? '<p class="pnl-sub" data-pnl="meta">Meta: <b>' + r.meta + '</b> (público − margem de ' + r.margem + ') · ' + (r.metaAtingida ? '<b class="pnl-ouro">meta atingida</b>' : 'faltam <b>' + r.faltamParaMeta + '</b>') + '</p>' : '') + '<p class="pnl-sub">Data-limite: <b class="pnl-ouro">' + brAno(r.prazo) + '</b></p></div></div>' +
      (r.treinados ? '<div class="pnl-conta" data-pnl="treinados"><p class="pnl-conta-tit">Pessoas treinadas <small>(outra conta: não muda a cobertura)</small></p><ul><li><span>Fizeram o programa</span><b>' + r.treinados.alunos + '</b></li><li><span><i aria-hidden="true">+</i> Facilitadores <small>(dão o programa)</small></span>' + numLista(r.treinados.facilitadores, 'treinados-facilitadores', 'treinados', r.facilitadoresLista || []) + '</li>' + nomesLista('treinados', r.facilitadoresLista || []) + '<li class="pnl-conta-tot"><span><i aria-hidden="true">=</i> Total de pessoas</span><b data-pnl="treinados-total">' + r.treinados.total + '</b></li></ul></div>' : '') + contaBase(r);
    if (r.qualidade.alertaExecutivo) h += '<div class="pnl-alerta" data-pnl="alerta-qualidade"><b>Registro de presença:</b> ' + r.qualidade.naoVerificaveisPendentes + ' pessoas estão em turma sem check-in completo; a realização delas não pode ser verificada.</div>';
    h += linkVista('mobilizacao', 'Quem falta e em que situação') + '</article>';
    /* 2. viabilidade */
    /* Veredito em três tons: comporta (verde); depende de ações que cabem no calendário (dourado); depende de decisão sobre
       prazo ou formato, porque nem o calendário comporta (vermelho). Os números são os mesmos de antes. */
    var inviavel = r.realizou + r.maxPlanejado < r.meta, tom = !inviavel ? 'ok' : r.fatores.calendario ? 'decisao' : 'acao';
    var frase = r.indeterminado ? 'Não dá para estimar as turmas extras: ainda não há turma que sirva de modelo (encontros, horário e vagas).'
      : r.fatores.calendario ? 'Seriam necessárias ' + nec + ' turmas extras, mas só ' + cabem + ' cabem no calendário até o prazo. Mesmo abrindo todas, ' + semTurma + ' pessoas para a meta ficam sem turma possível.'
      : inviavel ? 'Faltam ' + (r.meta - r.realizou - r.maxPlanejado) + ' vagas nas turmas planejadas, mesmo se todas lotarem' + (r.margem ? ' (com a margem de ' + r.margem + ')' : '') + '. ' + (nec === 1 ? 'A turma extra necessária cabe no calendário: atingir a meta depende de abri-la' : 'As ' + nec + ' turmas extras necessárias cabem no calendário: atingir a meta depende de abri-las') + ' e de garantir inscrição e presença.'
      : 'Se todas as turmas planejadas lotarem, elas comportam todo o público pendente. O desafio é inscrever e garantir presença.';
    var titV = { ok: r.margem ? 'As turmas planejadas comportam a meta' : 'As turmas planejadas comportam 100%', acao: 'Atingir a meta depende de ações', decisao: 'Meta depende de decisão sobre prazo ou formato' }[tom];
    h += '<article class="pnl-card" data-pnl="bloco-viabilidade"><h2>2 · Viabilidade até ' + br(r.prazo) + '</h2>' +
      '<div class="pnl-veredito' + (tom === 'decisao' ? '' : ' pnl-veredito--' + tom) + '" data-pnl="veredito" data-tom="' + tom + '"><strong>' + titV + '</strong><span>' + esc(frase) + '</span></div>' +
      '<p class="pnl-premissa" data-pnl="premissa-maximo"><b>Premissa:</b> cenário máximo — todas as turmas planejadas lotam e todos os inscritos comparecem' + (r.realista ? '. O cenário realista está logo abaixo.' : '.') + '</p>' +
      regua(r) + '<p class="pnl-regua-texto">Realizado <b>' + f1(r.pct.realizado) + '%</b> · com as turmas planejadas <b>' + f1(r.pct.maxPlanejado) + '%</b> · com as que cabem no calendário <b>' + f1(r.pct.maxExpansao) + '%</b> · meta ' + f1(r.pctMeta) + '%</p>' +
      (r.realista ? '<p class="pnl-realista" data-pnl="realista"><b>Cenário realista</b> (ocupação esperada de ' + r.realista.ocupacao + '%): chega a <b>' + f1(r.realista.pctEsperado) + '%</b> com as turmas planejadas; faltariam <b>' + r.realista.falta + '</b> pessoas' + (r.realista.falta ? ' · turmas extras: <b>' + (r.realista.turmasExtras == null ? 'indeterminado' : r.realista.turmasExtras) + '</b>' + GRUPOS_TXT(r.realista) : '') + '.</p>' : '') +
      '<div class="pnl-linha"><span>Com as inscrições confirmadas: <b>' + f1(r.pct.potencial) + '%</b></span><span>Turmas extras: <b>' + (r.indeterminado ? 'indeterminado' : nec + (nec === 1 ? ' necessária · ' : ' necessárias · ') + cabem + (cabem === 1 ? ' cabe' : ' cabem') + ' até ' + br(r.prazo)) + '</b></span></div>' +
      '<div class="pnl-chips" data-pnl="fatores">' + (r.principal ? '<span class="pnl-sub">Impedimento principal:</span>' : '') +
      ['calendario', 'capacidade', 'mobilizacao'].filter(function (k) { return r.fatores[k]; }).map(function (k) { return '<span class="pnl-chip' + (k === r.principal ? ' pnl-chip--principal' : '') + '">' + FATOR[k] + '</span>'; }).join('') +
      '</div><p class="pnl-nota">O máximo com as turmas que cabem é um cenário, não capacidade autorizada.</p>' + linkVista('capacidade', 'Capacidade, calendário e premissas') + '</article>';
    /* 3. gaps */
    h += blocoGaps(r);
    /* 4. decisões */
    h += '<article class="pnl-card" data-pnl="bloco-decisoes"><h2>4 · Decisões necessárias</h2>' + (r.decisoes.length ? '<ol class="pnl-decisoes">' + r.decisoes.map(function (x) {
      /* O cartão inteiro leva à consulta da decisão; a etiqueta diz para onde. Sem destino, nada parece link. */
      var href = hrefDecisao(x), d = DESTINO_DECISAO[x.tipo];
      var miolo = '<b>' + esc(x.titulo) + '</b><span>' + esc(x.texto) + '</span><span class="pnl-decisao-pe"><span class="pnl-tag">' + esc(x.tag) + '</span>' + (href ? '<span class="pnl-decisao-ir">' + esc(d[2]) + ' →</span>' : '') + '</span>';
      return '<li data-pnl-decisao="' + x.tipo + '"' + (href ? ' class="pnl-decisao--link"><a class="pnl-decisao-link" href="' + href + '">' + miolo + '</a>' : '>' + miolo) + '</li>'; }).join('') + '</ol>'
      : '<p class="admin-empty">Nenhuma decisão pendente pelos dados atuais.</p>') + '</article>';
    h += '</div><nav class="pnl-consultas" aria-label="Consultas"><span class="pnl-sub">Consultas:</span>' + Object.keys(VISTAS).filter(function (v) { return (v !== 'relatorio' && v !== 'conflitos' && v !== 'publico') || podeExportar(); }).map(function (v) { return linkVista(v, VISTAS[v] + (v === 'conflitos' ? rotuloConflitosAbertos(r) : '')); }).join('') + '</nav>';
    return h;
  }

  /* ---------- consultas ---------- */
  /* Realizou e quem ainda não fez, nas mesmas categorias da lista abaixo dela (cada pessoa uma vez; a soma é o público) */
  function barraSituacoes(r) {
    var f = r.faltam, partes = [['Realizou', r.realizou, COR.realizou], ['Já inscrita', f.inscrita, COR.inscrita], ['Precisa ser chamada', f.chamar, COR['sem-cadastro']], ['Não vai fazer', f['nao-vai'], '#8a94a8']];
    var s = '<div class="pnl-barra" role="img" aria-label="Situação das ' + r.N + ' pessoas">';
    partes.forEach(function (x) { if (x[1]) s += '<span style="width:' + (x[1] / r.N * 100) + '%;background:' + x[2] + '"></span>'; });
    s += '</div><div class="pnl-leg" data-pnl="mob-legenda">'; partes.forEach(function (x) { if (x[1]) s += '<span><i style="background:' + x[2] + '"></i>' + x[0] + ' <b>' + x[1] + '</b></span>'; });
    return s + '</div>';
  }
  function bloco(titulo, valor, texto, chave, extra) { return '<div class="pnl-bloco"' + (chave ? ' data-pnl="' + chave + '"' : '') + '><h3>' + esc(titulo) + '</h3><div class="pnl-v">' + valor + '</div><p>' + esc(texto) + '</p>' + (extra || '') + '</div>'; }
  /* ---------- 3 · Gaps por diretoria (v3 aprovada em 10/11/2026) ----------
     Dois modos sobre o MESMO recorte do núcleo (porPublico[pub]); aqui nada é recalculado, só lido. A única conta da tela
     é participação potencial = projetados − realizado (inscrição ou interesse com vaga até o prazo), que o núcleo já soma.
     - Pessoas a alcançar: uma barra por diretoria, escala absoluta comum (0 a um limite redondo ≥ maior GAP do recorte),
       maior GAP primeiro; o total fica no resumo do topo (não cabe na mesma régua sem achatar as diretorias).
     - Cobertura (%): escala fixa 0–100%, realizado + participação potencial até a projetada, menor cobertura primeiro (a
       ordem do núcleo); um divisor marca, na lista, onde está a cobertura do recorte (no lugar de uma linha sobre as barras).
     Nenhuma diretoria é suprimida: as sem ninguém no recorte aparecem no fim, sem barra. A sigla leva às gerências. */
  var ENTRE = { todos: 'no programa', tecnicos: 'entre técnicos', gestores: 'entre gestores', diretores: 'entre diretores', assessores: 'entre assessores' };
  /* limite redondo da escala de pessoas: o menor de 2, 4, 5, 6, 8, 10 × 10^k ≥ m (o 5 só a partir de 50, para a metade ser inteira) */
  function escalaGap(m) {
    if (!(m > 0)) return 0;
    for (var p = 1; ; p *= 10) { var c = p > 1 ? [2, 4, 5, 6, 8, 10] : [2, 4, 6, 8, 10]; for (var i = 0; i < c.length; i++) if (c[i] * p >= m) return c[i] * p; }
  }
  var GAP_TIT = { gap: 'Falta alcançar', possivel: 'Falta alcançar sem quem não vai fazer', realizou: 'Realizado', potencial: 'Participação potencial', publico: 'Público' };
  /* quem é cada número da linha da diretoria: realizado = situação realizou; potencial = não realizou e tem vaga até o prazo;
     falta alcançar = não realizou e sem vaga até o prazo (público − realizado − potencial); sem quem não vai = falta alcançar sem
     as pessoas indicadas */
  function pessoasDoGap(dir, tipo) {
    var r = st.r; if (!r || !r.lista) return [];
    return r.lista.filter(function (p) {
      if (p.diretoria !== dir || (st.pub !== 'todos' && p.publico !== st.pub)) return false;
      var falta = p.situacao !== 'realizou' && !p.vagaAtePrazo;
      return tipo === 'publico' ? true : tipo === 'realizou' ? p.situacao === 'realizou' : tipo === 'potencial' ? p.situacao !== 'realizou' && !!p.vagaAtePrazo : tipo === 'possivel' ? falta && !p.naoVaiFazer : falta;
    });
  }
  function nomesDoGap(dir, tipo) {
    var ps = pessoasDoGap(dir, tipo);
    if (!ps.length) return '<p class="pnl-gaps-nomes-tit">' + esc(GAP_TIT[tipo]) + ' · 0</p>';
    return '<p class="pnl-gaps-nomes-tit">' + esc(GAP_TIT[tipo]) + ' · ' + ps.length + '</p><ul class="pnl-nomes-lista pnl-gaps-nomes-lista">' + ps.map(function (p) {
      return '<li data-sit="' + p.situacao + '">' + nomeComSelo(p.nome || p.email, p) + '<span class="pnl-nomes-sit" style="border-color:' + COR[p.situacao] + '">' + esc(p.gerencia) + ' · ' + esc(SIT_NOME[p.situacao] || p.situacao) + (p.vagaAtePrazo ? ' · ' + esc(p.vagaAtePrazo) : '') + '</span></li>';
    }).join('') + '</ul>';
  }
  function blocoGaps(r) {
    var rec = recorte(r), T = rec.total, modo = st.modo === 'cob' ? 'cob' : 'gap';
    var pot = function (o) { return o.projetados - o.realizou; };
    var dirs = rec.diretorias.map(function (d, iCob) { return { d: d, i: iCob }; });
    if (modo === 'gap') dirs.sort(function (a, b) { return (!a.d.total) - (!b.d.total) || b.d.gap - a.d.gap || a.i - b.i; });
    var sigla = function (d) { return '<a class="pnl-gaps-sig pnl-gp-link" href="#painel?v=diretorias&amp;d=' + encodeURIComponent(d.nome) + '&amp;de=bloco-gaps" aria-label="' + esc(d.nome) + ': ver as gerências">' + esc(d.nome) + '</a>'; };
    var abre = function (x, extra) { return '<div class="pnl-gaps-lin' + (extra || '') + '" data-pnl-dir="' + esc(x.d.nome) + '" data-gap="' + x.d.gap + '" data-ord-cob="' + x.i + '">'; };
    var vazia = function (x) { return abre(x, ' pnl-gaps-lin--vazia') + sigla(x.d) + '<span class="pnl-gaps-sem">sem pessoas neste público</span></div>'; };
    var h = '<article class="pnl-card pnl-gaps pnl-gaps--' + modo + '" data-pnl="bloco-gaps" data-modo="' + modo + '"><h2>3 · Gaps por diretoria</h2>' +
      '<div class="pnl-gaps-ctrl"><span class="pnl-gaps-rot">Público</span>' + filtroPublico() +
      '<span class="pnl-gaps-rot">Mostrar</span><div class="pnl-seg" role="group" aria-label="Mostrar">' + [['gap', 'Pessoas a alcançar'], ['cob', 'Cobertura (%)']].map(function (o) {
        return '<button type="button" data-pnl-modo="' + o[0] + '" aria-pressed="' + (modo === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    var fim = linkVista('diretorias', 'Todas as diretorias e gerências' + (st.pub === 'todos' ? '' : ' (' + PUBS[st.pub].toLowerCase() + ')')) + '</article>';
    if (!T.total) return h + '<p class="admin-empty" data-pnl="gaps-vazio">Nenhuma pessoa ' + (st.pub === 'todos' ? '' : 'do público ' + PUBS[st.pub] + ' ') + 'na base oficial.</p>' + fim;
    if (modo === 'gap') {
      /* 02/12 (pedido da dona): para a administração geral (quem vê nomes no painel), cada número da diretoria abre a lista
         de quem são as pessoas — as mesmas que o núcleo contou (r.lista no recorte do público). */
      var verNomes = podeExportar();
      var num = function (d, tipo, valor, forte) {
        if (!verNomes) return forte ? '<strong>' + valor + '</strong>' : '<b>' + valor + '</b>';
        return '<button type="button" class="pnl-gaps-num' + (forte ? ' pnl-gaps-num--apoio' : '') + '" data-pnl-gap-ver="' + esc(d.nome) + '|' + tipo + '" aria-expanded="false" aria-label="' + esc(d.nome) + ': ver ' + GAP_TIT[tipo].toLowerCase() + ' (' + valor + ')">' + valor + '</button>';
      };
      var max = escalaGap(Math.max.apply(null, rec.diretorias.map(function (d) { return d.gap; }).concat([0])));
      /* espaço reservado para o número na ponta da barra, pelo tamanho do maior número */
      var res = (String(max).length * 0.62 + 0.8).toFixed(2) + 'rem';
      h += '<div class="pnl-gaps-resumo" data-pnl="gaps-total"><b>' + T.gap + '</b><span class="pnl-gaps-rt">' + (T.gap === 1 ? 'pessoa falta' : 'pessoas faltam') + ' alcançar ' + ENTRE[st.pub] + '</span>' +
        /* 02/12 (pedido da dona: "confuso entender o total e o que falta"): a conta escrita por extenso */
        '<span class="pnl-gaps-rs pnl-gaps-conta" data-pnl="gaps-conta">público ' + T.total + ' − realizado ' + T.realizou + ' − participação potencial ' + pot(T) + ' = <strong>falta ' + T.gap + '</strong></span>' + (T.naoVao ? '<span class="pnl-gaps-rs" data-pnl="gaps-possivel">Sem quem não vai fazer (' + T.naoVao + '): falta <strong>' + T.gapPossivel + '</strong></span>' : '') + '</div>' +
        '<div class="pnl-gaps-lista" data-pnl="gaps-linhas" data-escala="' + max + '" style="--pnl-res:' + res + '"><div class="pnl-gaps-lin pnl-gaps-cab" aria-hidden="true"><span>Diretoria</span><span>Falta alcançar (pessoas)' +
        (max ? '<span class="pnl-gaps-eixo" data-pnl="gaps-eixo"><span style="left:0">0</span><span style="left:50%">' + max / 2 + '</span><span style="left:100%">' + max + '</span></span>' : '') + '</span></div>' +
        dirs.map(function (x) {
          var d = x.d; if (!d.total) return vazia(x);
          return abre(x) + sigla(d) + '<span class="pnl-gaps-gbar"><i role="img" aria-label="' + esc(d.nome) + ': faltam alcançar ' + d.gap + ' de ' + d.total + '" style="width:calc((100% - var(--pnl-res)) * ' + (max ? d.gap / max : 0) + ')"></i>' + num(d, 'gap', d.gap) + '</span>' +
            '<span class="pnl-gaps-apoio pnl-gaps-conta" data-pnl-gap-conta>Público ' + num(d, 'publico', d.total, true) + ' − realizado ' + num(d, 'realizou', d.realizou, true) + ' − participação potencial ' + num(d, 'potencial', pot(d), true) + ' = <strong class="pnl-gaps-falta">falta ' + d.gap + '</strong></span>' + (d.naoVao ? '<span class="pnl-gaps-apoio" data-pnl-gap-possivel="' + d.gapPossivel + '">Sem quem não vai fazer (' + d.naoVao + '): falta ' + num(d, 'possivel', d.gapPossivel, true) + '</span>' : '') +
            (verNomes ? '<div class="pnl-gaps-nomes" data-pnl-gap-nomes-de="' + esc(d.nome) + '" hidden></div>' : '') + '</div>';
        }).join('') + '</div>' +
        '<p class="pnl-nota" data-pnl="gaps-exemplo">Falta alcançar = público − realizado − participação potencial (inscrição ou interesse com vaga numa turma que termina até o prazo).' + (T.naoVao ? ' Sem quem não vai fazer = o mesmo número descontando as pessoas indicadas pela administração; quem tem vaga já não estava nele.' : '') + ' Toque na sigla para ver as gerências' + (verNomes ? '; nos números, para ver quem são as pessoas' : '') + '.</p>';
      return h + fim;
    }
    /* divisor da cobertura do recorte: entre a última diretoria abaixo dela e a primeira no nível dela ou acima */
    var pos = -1;
    dirs.forEach(function (x, i) { if (pos < 0 && i > 0 && x.d.total && x.d.cobertura >= T.cobertura && dirs[i - 1].d.cobertura < T.cobertura) pos = i; });
    var ref = '<div class="pnl-gaps-ref" data-pnl="gaps-ref" data-cob="' + T.cobertura + '">' + (st.pub === 'todos' ? 'Programa' : PUBS[st.pub]) + ' ' + f1(T.cobertura) + '%</div>';
    h += '<div class="pnl-gaps-resumo" data-pnl="gaps-total"><b>' + f1(T.cobertura) + '%</b><span class="pnl-gaps-rt">realizado ' + ENTRE[st.pub] + '</span>' +
      '<span class="pnl-gaps-rs">projetada ' + f1(T.coberturaProjetada) + '% com a participação potencial · ' + T.realizou + ' de ' + T.total + '</span></div>' +
      '<div class="pnl-leg" data-pnl="gaps-legenda"><span><i class="pnl-leg-real"></i>Realizado</span><span><i class="pnl-leg-pot"></i>Participação potencial (até a projetada)</span></div>' +
      '<div class="pnl-gaps-lista" data-pnl="gaps-linhas"><div class="pnl-gaps-lin pnl-gaps-cab" aria-hidden="true"><span>Diretoria</span><span><span class="pnl-gaps-eixo pnl-gaps-eixo--pct"><span style="left:0">0</span><span style="left:50%">50</span><span style="left:100%">100%</span></span></span>' +
      '<span class="pnl-n">Realizado<span class="pnl-gaps-so-cel"> / Projetada</span></span><span class="pnl-n pnl-gaps-col-proj">Projetada</span></div>' +
      dirs.map(function (x, i) {
        var d = x.d; if (!d.total) return vazia(x);
        return (i === pos ? ref : '') + abre(x) + sigla(d) +
          '<span class="pnl-gaps-cbar" role="img" aria-label="' + esc(d.nome) + ': realizado ' + f1(d.cobertura) + '%, projetada ' + f1(d.coberturaProjetada) + '%">' +
          (d.coberturaProjetada > d.cobertura ? '<span class="pnl-gaps-pot" style="left:' + d.cobertura + '%;width:' + (d.coberturaProjetada - d.cobertura) + '%"></span>' : '') + '<span class="pnl-gaps-real" style="width:' + d.cobertura + '%"></span></span>' +
          '<span class="pnl-gaps-pct">' + f1(d.cobertura) + '%<small>' + f1(d.coberturaProjetada) + '%</small></span><span class="pnl-n pnl-gaps-col-proj">' + f1(d.coberturaProjetada) + '%</span></div>';
      }).join('') + '</div>' +
      '<p class="pnl-nota" data-pnl="gaps-exemplo">Realizado = concluiu com a frequência mínima. Projetada = realizado + participação potencial, que não garante a participação. Toque na sigla para ver as gerências.</p>';
    return h + fim;
  }
  /* Exportação com nomes: só o ADMIN geral vê o botão (convidados ficam com os números). */
  function podeExportar() { var A = window.faAuth, s = A && A.getSession(); return !!(s && A.isAdmin(s.email)); }
  /* pub: recorte da exportação (só Diretorias e áreas passa o filtro de público; as outras consultas exportam todos). */
  function rotuloExportar(pub) { return 'Exportar Excel com os nomes' + (pub && pub !== 'todos' ? ' (' + PUBS[pub].toLowerCase() + ')' : ''); }
  /* 02/12 (pedido da dona): o selo "não vai fazer" fica NA MESMA LINHA do nome, em destaque — antes era uma linha discreta
     entre dois nomes e não dava para saber de quem era */
  function seloNaoVai(p) { return p.naoVaiFazer ? '<span class="pnl-selo-naovai" data-pnl-nao-vai>não vai fazer</span>' : ''; }
  function nomeComSelo(nome, p) { return '<span class="pnl-nome-linha"><span>' + esc(nome) + '</span>' + seloNaoVai(p) + '</span>'; }
  function botaoExportar(pub) {
    return podeExportar() ? '<div class="pnl-exportar"><button type="button" class="btn" data-pnl="exportar" data-pub="' + (pub || 'todos') + '">' + rotuloExportar(pub) + '</button><span class="pnl-nota" data-pnl="exportar-msg" role="status"></span></div>' : '';
  }
  var SIT_NOME = { realizou: 'Realizou', inscrita: 'Inscrita', interessada: 'Interessada', 'sem-engajamento': 'Cadastrada sem engajamento', 'sem-cadastro': 'Sem cadastro' };
  var PUB_NOME = { tecnicos: 'Técnico', gestores: 'Gestor', diretores: 'Diretor', assessores: 'Assessor' };
  function carregarXlsx(cb) {
    if (window.XLSX) { cb(); return; }
    var src = 'forca-agil/xlsx.mini.min.js', ex = document.querySelector('script[data-avp-lib="' + src + '"]');
    if (ex) { ex.addEventListener('load', function () { cb(); }); ex.addEventListener('error', function () { cb(new Error('falha')); }); return; }
    var sc = document.createElement('script'); sc.src = src; sc.setAttribute('data-avp-lib', src);
    sc.onload = function () { cb(); }; sc.onerror = function () { cb(new Error('falha')); }; document.head.appendChild(sc);
  }
  /* Abas: Todas + uma por categoria do painel. Devolvida pronta para gravar (e conferível nos testes). */
  function planilhaExportacao(r, pub) {
    var cab = ['Nome', 'E-mail', 'Diretoria', 'Gerência', 'Público', 'Situação', 'Realizou em', 'Data da realização', 'Inscrição em', 'Interesse em', 'Vaga até o prazo', 'Cabe em vaga livre de', 'Ausências', 'Não vai fazer'];
    var linha = function (p) { return [p.nome, p.email, p.diretoria, p.gerencia, PUB_NOME[p.publico] || p.publico, SIT_NOME[p.situacao] || p.situacao, p.realizouEm, p.realizouData ? br(p.realizouData) + '/' + p.realizouData.slice(0, 4) : '', p.inscricoes, p.interesses, p.vagaAtePrazo, p.cabeEmVagaLivre, p.ausencias, p.naoVaiFazer ? 'Sim' : '']; };
    var doRecorte = !pub || pub === 'todos' ? r.lista : r.lista.filter(function (p) { return p.publico === pub; });
    var so = function (f) { return doRecorte.filter(f).map(linha); };
    return [
      ['Todas', so(function () { return true; })],
      [MOB.inscrita, so(daFalta('inscrita'))],
      [MOB.interessada, so(daFalta('interessada'))],
      [MOB.faltou, so(daFalta('faltou'))],
      [MOB['sem-inscricao'], so(daFalta('sem-inscricao'))],
      [MOB['sem-cadastro'], so(daFalta('sem-cadastro'))],
      [MOB['nao-vai'], so(daFalta('nao-vai'))],
      ['Realizaram', so(function (p) { return p.situacao === 'realizou'; })],
      ['Com ausência (histórico)', so(function (p) { return !!p.ausencias; })]
    ].map(function (a) { return { nome: a[0], cab: cab, linhas: a[1] }; }).concat(
      /* 02/12: aba dos facilitadores (fora do público; somam no total de treinados) — só no arquivo de todos os públicos */
      /* 02/12 (pedido da dona): a planilha inteira, uma linha por pessoa, com a categoria da conta "Quem está na planilha" */
      (!pub || pub === 'todos') && r.divisaoBase ? [{ nome: 'Planilha por categoria', cab: ['Nome', 'E-mail', 'Diretoria', 'Gerência', 'Categoria', 'Situação', 'Turma'],
        linhas: r.lista.map(function (p) {
          var cat = p.situacao === 'realizou' ? 'Fez' : p.naoVaiFazer ? 'Não realizado (com justificativa)' : 'Não realizado (sem justificativa)';
          return [p.nome, p.email, p.diretoria, p.gerencia, cat, SIT_NOME[p.situacao] || p.situacao, p.realizouEm || p.inscricoes || p.interesses || ''];
        }).concat((r.facilitadoresLista || []).filter(function (f) { return f.naBase; }).map(function (f) { return [f.nome, f.email, f.diretoria, f.gerencia, 'Facilitador', '', '']; })) }] : []).concat(
      (!pub || pub === 'todos') && r.facilitadoresLista && r.facilitadoresLista.length ? [{ nome: 'Facilitadores', cab: ['Nome', 'E-mail', 'Na base oficial'],
        linhas: r.facilitadoresLista.map(function (f) { return [f.nome, f.email, f.naBase ? 'Sim' : 'Não']; }) }] : []);
  }
  function exportar(btn) {
    var msg = document.querySelector('[data-pnl="exportar-msg"]'), r = st.r, pub = btn.getAttribute('data-pub') || 'todos';
    var fim = function (t) { btn.disabled = false; btn.textContent = rotuloExportar(pub); if (msg) msg.textContent = t || ''; };
    if (!r || !r.lista || !podeExportar()) return;
    btn.disabled = true; btn.textContent = 'Gerando…'; if (msg) msg.textContent = '';
    carregarXlsx(function (erro) {
      if (erro || !window.XLSX) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); return; }
      try {
        gravarXlsx(planilhaExportacao(r, pub), 'painel-programa-pessoas-' + (pub === 'todos' ? '' : pub + '-') + r.hoje + '.xlsx');
        fim('Arquivo gerado com os dados lidos em ' + (st.lidoEm ? new Date(st.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—') + '.');
      } catch (e) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); }
    });
  }
  function gravarXlsx(abas, arquivo) {
    var X = window.XLSX, wb = X.utils.book_new();
    abas.forEach(function (a) {
      var ws = X.utils.aoa_to_sheet([a.cab].concat(a.linhas));
      ws['!cols'] = a.cab.map(function (c, i) { return { wch: Math.min(48, Math.max.apply(null, [String(c).length + 2].concat(a.linhas.map(function (l) { return String(l[i] == null ? '' : l[i]).length + 2; })))) }; });
      ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: a.linhas.length, c: a.cab.length - 1 } }) };
      X.utils.book_append_sheet(wb, ws, a.nome);
    });
    X.writeFile(wb, arquivo);
  }

  /* ---------- Relatório de pessoas (#painel?v=relatorio; só admin geral) ----------
     Escolhe eventos do programa e situações. A situação de cada pessoa considera SÓ os eventos marcados
     (faProgramaCobertura.situacaoNosEventos: mesma ordem e mesmos registros do painel). Com todos os eventos marcados, é a
     situação do painel. A tela e o Excel saem da mesma lista (relDados). */
  var REL_SITS = ['realizou', 'inscrita', 'interessada', 'sem-engajamento', 'sem-cadastro'];
  function relEventos(r) {
    var todos = r.eventosPrograma.map(function (e) { return e.key; });
    return st.rel.ev === null ? todos : st.rel.ev.filter(function (k) { return todos.indexOf(k) >= 0; });
  }
  function relSituacoes() { return st.rel.sit === null ? REL_SITS.slice() : st.rel.sit.slice(); }
  function relTrocarSituacao(s) {
    if (s === 'todas') { st.rel.sit = null; return; }
    var atual = relSituacoes(), i = atual.indexOf(s);
    if (st.rel.sit === null) atual = [s];   /* com "Todas" ligado, tocar numa situação mostra só ela */
    else if (i >= 0) atual.splice(i, 1); else atual.push(s);
    st.rel.sit = atual.length === REL_SITS.length ? null : REL_SITS.filter(function (x) { return atual.indexOf(x) >= 0; });
  }
  function relDados(r) {
    var ev = relEventos(r), sits = relSituacoes(), cont = {};
    REL_SITS.forEach(function (x) { cont[x] = 0; });
    var todas = ev.length ? r.lista.map(function (p) { var s = NUC.situacaoNosEventos(p, ev); cont[s.situacao]++; return { p: p, sit: s.situacao, turmas: s.turmas }; }) : [];
    return { ev: ev, sits: sits, cont: cont, linhas: todas.filter(function (x) { return sits.indexOf(x.sit) >= 0; }) };
  }
  function relRedesenhar(focoSel) {
    render();
    var alvo = focoSel && document.querySelector(focoSel); if (alvo) alvo.focus({ preventScroll: true });
  }
  function relatorio(r) {
    if (!podeExportar()) return '<article class="pnl-card"><h2>Relatório de pessoas</h2><p class="pnl-nota">O relatório com nomes é só da administração geral.</p></article>';
    var d = relDados(r), nomesEv = {}; r.eventosPrograma.forEach(function (e) { nomesEv[e.key] = e.nome; });
    var todasSits = st.rel.sit === null, todosEv = st.rel.ev === null;
    var h = '<article class="pnl-card" data-pnl="relatorio"><h2>Escolha os eventos e as situações</h2>' +
      '<p class="pnl-nota">A situação considera só os eventos marcados: quem realizou outro evento aparece pela situação que tem nestes. Com todos os eventos marcados, é a mesma situação do painel.</p>' +
      '<fieldset class="pnl-rel-eventos" data-pnl="rel-eventos"><legend>Eventos do programa</legend>' +
      '<div class="pnl-ordem pnl-rel-acoes"><button type="button" class="btn btn--sm" data-pnl-rel-todos="sim"' + (todosEv ? ' disabled' : '') + '>Marcar todos</button><button type="button" class="btn btn--sm" data-pnl-rel-todos="nao"' + (d.ev.length ? '' : ' disabled') + '>Desmarcar todos</button></div>' +
      r.eventosPrograma.map(function (e) { return '<label class="pnl-rel-check"><input type="checkbox" data-pnl-rel-ev="' + esc(e.key) + '"' + (d.ev.indexOf(e.key) >= 0 ? ' checked' : '') + ' /> ' + esc(e.nome) + ' <small>(' + e.turmas + (e.turmas === 1 ? ' turma' : ' turmas') + ')</small></label>'; }).join('') +
      '</fieldset>' +
      '<div class="pnl-rel-sits"><span class="pnl-rel-rot" id="pnlRelSitRot">Situações</span><div class="pnl-ordem" role="group" aria-labelledby="pnlRelSitRot" data-pnl="rel-situacoes">' +
      '<button type="button" class="btn btn--sm" data-pnl-rel-sit="todas" aria-pressed="' + todasSits + '">Todas (' + (d.ev.length ? r.lista.length : 0) + ')</button>' +
      REL_SITS.map(function (x) { return '<button type="button" class="btn btn--sm" data-pnl-rel-sit="' + x + '" aria-pressed="' + (!todasSits && d.sits.indexOf(x) >= 0) + '"><span class="pnl-rel-cor" style="background:' + COR[x] + '" aria-hidden="true"></span>' + esc(SIT_NOME[x]) + ' (' + d.cont[x] + ')</button>'; }).join('') +
      '</div></div>';
    if (!d.ev.length) return h + '<p class="pnl-nota" role="status" data-pnl="rel-contagem">Marque pelo menos um evento.</p></article>';
    if (!d.sits.length) return h + '<p class="pnl-nota" role="status" data-pnl="rel-contagem">Escolha pelo menos uma situação.</p></article>';
    var qtd = function (n) { return n + (n === 1 ? ' pessoa' : ' pessoas'); }, nomeDe = function (x) { return x.p.nome || x.p.email || ''; };
    var grupos = {}; d.linhas.forEach(function (x) { var dd = x.p.diretoria && x.p.diretoria !== '—' ? x.p.diretoria : ''; (grupos[dd] = grupos[dd] || []).push(x); });
    var dirs = Object.keys(grupos).sort(function (a, b) { return (!a) - (!b) || a.localeCompare(b, 'pt-BR'); });
    h += '<p class="pnl-rel-total" role="status" data-pnl="rel-contagem"><b>' + qtd(d.linhas.length) + '</b> · ' + esc(todosEv ? 'todos os eventos do programa' : d.ev.map(function (k) { return nomesEv[k]; }).join(', ')) + '</p>';
    h += botaoRelatorio();
    h += d.linhas.length ? '<div class="pnl-mob-lista" data-pnl="rel-lista">' + dirs.map(function (dd) {
      var gs = grupos[dd].sort(function (a, b) { return nomeDe(a).localeCompare(nomeDe(b), 'pt-BR'); });
      return '<section class="pnl-mob-grupo"><h4>' + esc(dd || 'Sem diretoria na base') + ' · ' + qtd(gs.length) + '</h4><ul class="pnl-nomes-lista pnl-nomes-lista--mob">' + gs.map(function (x) {
        var ger = x.p.gerencia && x.p.gerencia !== '—' ? x.p.gerencia : 'sem gerência na base';
        return '<li data-sit="' + x.sit + '">' + nomeComSelo(nomeDe(x), x.p) + '<span class="pnl-nomes-sit" style="border-color:' + COR[x.sit] + '">' + esc(SIT_NOME[x.sit]) + ' · ' + esc(ger) + (x.turmas.length ? ' · ' + esc(x.turmas.join('; ')) : '') + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('') + '</div>' : '<p class="pnl-nota">Nenhuma pessoa nesta combinação.</p>';
    return h + '</article>';
  }
  function botaoRelatorio() {
    return '<div class="pnl-exportar"><button type="button" class="btn" data-pnl="rel-exportar">Exportar Excel deste relatório</button><span class="pnl-nota" data-pnl="rel-exportar-msg" role="status"></span></div>';
  }
  /* Duas abas: as pessoas (as mesmas da tela, na mesma ordem) e os filtros usados. */
  function planilhaRelatorio(r) {
    var d = relDados(r), nomesEv = {}; r.eventosPrograma.forEach(function (e) { nomesEv[e.key] = e.nome; });
    var nomeDe = function (x) { return x.p.nome || x.p.email || ''; };
    var linhas = d.linhas.slice().sort(function (a, b) { return (a.p.diretoria || '').localeCompare(b.p.diretoria || '', 'pt-BR') || nomeDe(a).localeCompare(nomeDe(b), 'pt-BR'); })
      .map(function (x) { return [x.p.nome, x.p.email, x.p.diretoria, x.p.gerencia, PUB_NOME[x.p.publico] || x.p.publico, SIT_NOME[x.sit] || x.sit, x.turmas.join('; '), x.p.naoVaiFazer ? 'Sim' : '']; });
    return [
      { nome: 'Relatório', cab: ['Nome', 'E-mail', 'Diretoria', 'Gerência', 'Público', 'Situação nos eventos escolhidos', 'Turmas (nos eventos escolhidos)', 'Não vai fazer'], linhas: linhas },
      { nome: 'Filtros', cab: ['Filtro', 'Valor'], linhas: [
        ['Eventos', st.rel.ev === null ? 'Todos os eventos do programa' : d.ev.map(function (k) { return nomesEv[k]; }).join('; ')],
        ['Situações', st.rel.sit === null ? 'Todas' : d.sits.map(function (x) { return SIT_NOME[x]; }).join('; ')],
        ['Pessoas', String(linhas.length)],
        ['Dados lidos em', st.lidoEm ? new Date(st.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'],
        ['Regra', 'A situação considera só os eventos escolhidos, na ordem realizou > inscrita > interessada > cadastrada sem engajamento > sem cadastro.']] }
    ];
  }
  function exportarRelatorio(btn) {
    var msg = document.querySelector('[data-pnl="rel-exportar-msg"]'), r = st.r, rot = btn.textContent;
    var fim = function (t) { btn.disabled = false; btn.textContent = rot; if (msg) msg.textContent = t || ''; };
    if (!r || !r.lista || !podeExportar()) return;
    btn.disabled = true; btn.textContent = 'Gerando…'; if (msg) msg.textContent = '';
    carregarXlsx(function (erro) {
      if (erro || !window.XLSX) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); return; }
      try { gravarXlsx(planilhaRelatorio(r), 'painel-relatorio-pessoas-' + r.hoje + '.xlsx'); fim('Arquivo gerado com os dados lidos em ' + (st.lidoEm ? new Date(st.lidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—') + '.'); }
      catch (e) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); }
    });
  }
  function GRUPOS_TXT(re) {
    var p = ['tecnicos', 'gestores'].filter(function (g) { return re.porGrupo[g].turmasExtras; }).map(function (g) { return re.porGrupo[g].turmasExtras + ' de ' + (g === 'gestores' ? 'gestores' : 'técnicos'); });
    return p.length ? ' (' + p.join(' e ') + ')' : '';
  }
  function diretorias(r) {
    /* Filtro de público (o mesmo do bloco de gaps). Quem pode ver nomes (admin geral) vê cada gerência e, ao tocar nela,
       as pessoas com a situação; convidados veem só números, com as gerências de menos de 5 pessoas agrupadas. */
    /* colunas de situação: inscrita e interessada somadas numa só (as duas ainda precisam comparecer; a soma fecha o público) */
    var COLS = [['realizou', 'Realizou'], ['insInt', 'Inscrita ou interessada'], ['sem-engajamento', 'Cadastrada sem engajamento'], ['sem-cadastro', 'Sem cadastro']];
    var val = function (o, c) { return c === 'insInt' ? o.inscrita + o.interessada : o[c]; };
    var rec = recorte(r), nomes = podeExportar(), nv = rec.total.naoVao > 0, nCol = 2 + COLS.length + 4;  /* 02/12: as colunas de quem não vai fazer ficam só na tabela de baixo */
    var h = '<article class="pnl-card" data-pnl="diretorias"><h2>Situação por diretoria' + (st.pub === 'todos' ? '' : ' · ' + esc(PUBS[st.pub])) + '</h2>' + filtroPublico() +
      '<div class="table-scroll-wrap"><table class="admin-table pnl-tabela"><thead><tr><th>Diretoria</th><th class="pnl-n">Público</th>' +
      COLS.map(function (c) { return '<th class="pnl-n">' + c[1] + '</th>'; }).join('') + '<th class="pnl-n">Cobertura (realizado)</th><th class="pnl-n" title="Com inscritos e interessados">Projetada</th><th class="pnl-n" title="Público − realizou">Gap (realizado)</th><th class="pnl-n" title="Público − realizados − inscritos e interessados com vaga">Gap (projetado)</th></tr></thead><tbody>';
    /* Dois gaps (pedido da dona, 14/11): o do realizado (quem ainda não realizou) e o do projetado (quem falta mesmo
       contando inscritos e interessados com vaga) — cada um ao lado da sua cobertura. */
    // A mesma linha serve para a diretoria, para cada gerência dela (que abre logo abaixo, com as mesmas colunas) e para o total.
    var linha = function (o, nome, attrs, neg) {
      var b = function (x) { return neg ? '<b>' + x + '</b>' : x; };
      var cor = !o.total || neg ? '' : ' style="background:' + (o.cobertura < 15 ? 'rgba(255,59,48,.30)' : o.cobertura < 30 ? 'rgba(246,190,123,.25)' : 'rgba(126,226,168,.18)') + '"';
      return '<tr' + attrs + '><td>' + nome + '</td><td class="pnl-n">' + b(o.total) + '</td>' + COLS.map(function (c) { return '<td class="pnl-n">' + b(val(o, c[0])) + '</td>'; }).join('') +
        '<td class="pnl-n"' + cor + '>' + b(o.total ? f1(o.cobertura) + '%' : '—') + '</td><td class="pnl-n"' + (neg ? ' data-pnl="proj-total"' : '') + '>' + b(o.total ? f1(o.coberturaProjetada) + '%' : '—') + '</td><td class="pnl-n"' + (neg ? ' data-pnl="gap-real-total"' : '') + '>' + b(o.total - o.realizou) + '</td><td class="pnl-n"' + (neg ? ' data-pnl="gap-total"' : '') + '>' + b(o.gap) + '</td></tr>';
    };
    var ordemSit = Object.keys(ROT);
    var pessoasDe = function (dir, ger) {
      return r.lista.filter(function (p) { return p.diretoria === dir && p.gerencia === ger && (st.pub === 'todos' || p.publico === st.pub); })
        .sort(function (a, b) { return ordemSit.indexOf(a.situacao) - ordemSit.indexOf(b.situacao) || a.nome.localeCompare(b.nome, 'pt-BR'); });
    };
    rec.diretorias.forEach(function (d, i) {
      var gs = nomes ? d.gerenciasTodas : d.gerencias;
      h += linha(d, gs.length ? '<button type="button" class="pnl-dir-abrir" data-pnl-abrir="' + i + '" aria-expanded="false"><span aria-hidden="true">▸</span> ' + esc(d.nome) + '</button>' : '<span class="pnl-dir-vazia">' + esc(d.nome) + '</span>', ' class="pnl-dir" data-pnl-dir-nome="' + esc(d.nome) + '"');
      gs.forEach(function (g, j) {
        if (!nomes) { h += linha(g, '<span class="pnl-ger-nome">' + esc(g.nome) + '</span>', ' class="pnl-ger" data-pnl-ger="' + i + '" hidden'); return; }
        var id = i + '-' + j, ps = pessoasDe(d.nome, g.nome);
        h += linha(g, '<button type="button" class="pnl-ger-nome pnl-ger-abrir" data-pnl-nomes="' + id + '" aria-expanded="false"><span aria-hidden="true">▸</span> ' + esc(g.nome) + '</button>', ' class="pnl-ger" data-pnl-ger="' + i + '" hidden');
        /* Agrupadas por situação (na ordem das colunas), com o nome em ordem alfabética dentro de cada grupo. */
        h += '<tr class="pnl-nomes" data-pnl-nomes-de="' + id + '" data-pnl-nomes-dir="' + i + '" hidden><td colspan="' + nCol + '"><div class="pnl-nomes-grupos">' + ordemSit.map(function (s) {
          var doGrupo = ps.filter(function (p) { return p.situacao === s; }); if (!doGrupo.length) return '';
          return '<section class="pnl-nomes-sitgrupo" data-pnl-nomes-sit="' + s + '"><h4 style="border-color:' + COR[s] + '">' + esc(SIT_NOME[s] || s) + ' · ' + doGrupo.length + '</h4><ul class="pnl-nomes-lista">' + doGrupo.map(function (p) {
            var turma = p.inscricoes || p.interesses;
            return '<li data-sit="' + p.situacao + '">' + nomeComSelo(p.nome || p.email, p) + (turma ? '<span class="pnl-nomes-sit" style="border-color:' + COR[p.situacao] + '">' + esc(turma) + '</span>' : '') + '</li>'; }).join('') + '</ul></section>';
        }).join('') + '</div></td></tr>';
      });
    });
    h += linha(rec.total, '<b>Total</b>', '', true) + '</tbody></table></div>' +
      '<p class="pnl-nota">Cada pessoa aparece numa situação só; as linhas somam o público' + (st.pub === 'todos' ? '' : ' de ' + PUBS[st.pub].toLowerCase()) + '. Gap (realizado) = público − realizou; Gap (projetado) = público − projetados' + (nv ? ' (as contas sem quem não vai fazer estão na tabela abaixo)' : '') + '. Projetada = realizados + inscritos e interessados com vaga numa turma que termina até o prazo, se comparecerem com a frequência mínima (interesse ainda precisa da confirmação; inscrição em turma depois do prazo, em turma passada sem encerrar ou em andamento sem chance de atingir o mínimo não entra). Toque na diretoria para ver as gerências, com as mesmas colunas' +
      (nomes ? '; toque na gerência para ver as pessoas e a situação de cada uma.' : '; gerências com menos de 5 pessoas aparecem agrupadas.') + '</p>' + botaoExportar(st.pub) + '</article>' + naoVaoTabela(rec);
    return h;
  }
  /* Mobilização: cada número leva às pessoas dele (só admin geral, como a exportação; convidados ficam com os números).
     As categorias são as de "quem ainda não fez" do núcleo (r.faltam, lista[i].falta): cada pessoa em UMA só. Os nomes são
     também os das abas da exportação, para a lista e o Excel nunca divergirem. */
  var MOB = { inscrita: 'Já inscritas', interessada: 'Interessadas sem inscrição', faltou: 'Faltaram, sem nova inscrição',
    'sem-inscricao': 'Com cadastro, sem inscrição', 'sem-cadastro': 'Sem cadastro', 'nao-vai': 'Não vão fazer' };
  function daFalta(cat) { return function (p) { return p.falta === cat; }; }
  function verPessoas(cat, n) {
    return podeExportar() && n ? '<button type="button" class="pnl-ver-pessoas" data-pnl-ver="' + cat + '" aria-expanded="false" aria-controls="pnlMobLista">' + (n === 1 ? 'Ver a pessoa' : 'Ver as ' + n + ' pessoas') + ' <span aria-hidden="true">▸</span></button>' : '';
  }
  /* Interessada: a confirmação é feita no ADMIN › Eventos, na turma do interesse. O link abre a turma e destaca a pessoa
     (#admin?turma=<turma>&p=<pessoa>, admin.js); com interesse em mais de uma turma, um link por turma. */
  function linksConfirmar(p) {
    var ts = p.turmasInteresse || [];
    return ts.map(function (t) {
      return '<a class="avp-voltar-link pnl-mob-confirmar" data-pnl-confirmar="' + esc(t.turma) + '" href="#admin?turma=' + encodeURIComponent(t.turma) + (p.chave ? '&amp;p=' + encodeURIComponent(p.chave) : '') + '">' +
        (ts.length > 1 ? 'Confirmar em ' + esc(t.rotulo) : 'Confirmar na turma') + ' →</a>';
    }).join('');
  }
  function listaMob(cat) {
    var r = st.r, m = MOB[cat] && [MOB[cat], daFalta(cat)]; if (!r || !r.lista || !m || !podeExportar()) return '';
    /* Agrupada por diretoria (um título por grupo), nomes em ordem alfabética dentro dela; o filtro Diretoria mostra um
       grupo só (só esconde; a lista e a contagem vêm do mesmo cálculo). */
    var nomeDe = function (p) { return p.nome || p.email || ''; };
    var ps = r.lista.filter(m[1]), grupos = {};
    ps.forEach(function (p) { var d = p.diretoria && p.diretoria !== '—' ? p.diretoria : ''; (grupos[d] = grupos[d] || []).push(p); });
    var dirs = Object.keys(grupos).sort(function (a, b) { return (!a) - (!b) || a.localeCompare(b, 'pt-BR'); });
    var rotDir = function (d) { return d || 'Sem diretoria na base'; };
    var qtd = function (n) { return n + (n === 1 ? ' pessoa' : ' pessoas'); };
    return '<h3>' + esc(m[0]) + ' · ' + qtd(ps.length) + '</h3><p class="pnl-nota">Por diretoria, em ordem alfabética. A mesma lista está na aba "' + esc(m[0]) + '" do Excel.</p>' +
      (dirs.length > 1 ? '<div class="avp-filters"><div class="avp-filtro"><label class="avp-filtro-rotulo" for="pnlMobDir">Diretoria</label><select class="avp-select" id="pnlMobDir" data-pnl-mob-dir>' +
        '<option value="">Todas (' + ps.length + ')</option>' + dirs.map(function (d) { return '<option value="' + esc(d || '-') + '">' + esc(rotDir(d)) + ' (' + grupos[d].length + ')</option>'; }).join('') + '</select></div></div>' : '') +
      dirs.map(function (d) {
        var gs = grupos[d].sort(function (a, b) { return nomeDe(a).localeCompare(nomeDe(b), 'pt-BR'); });
        return '<section class="pnl-mob-grupo" data-pnl-mob-grupo="' + esc(d || '-') + '"><h4>' + esc(rotDir(d)) + ' · ' + qtd(gs.length) + '</h4><ul class="pnl-nomes-lista pnl-nomes-lista--mob">' + gs.map(function (p) {
          var turma = p.inscricoes || p.interesses, ger = p.gerencia && p.gerencia !== '—' ? p.gerencia : 'sem gerência na base';
          return '<li data-sit="' + p.situacao + '">' + nomeComSelo(nomeDe(p), p) + '<span class="pnl-nomes-sit" style="border-color:' + COR[p.situacao] + '">' + esc(ger) + (turma ? ' · ' + esc(turma) : '') + (cat === 'faltou' ? ' · faltou: ' + esc(p.ausencias) : cat === 'inscrita' && p.ausencias ? ' · já faltou: ' + esc(p.ausencias) : cat === 'nao-vai' ? ' · ' + esc(SIT_NOME[p.situacao] || p.situacao) : '') + '</span>' + (cat === 'interessada' ? linksConfirmar(p) : '') + '</li>'; }).join('') + '</ul></section>';
      }).join('');
  }
  /* 10/12 (decisão da dona): no lugar dos cartões que repetiam pessoas, uma conta só — cada pessoa aparece uma vez e a
     soma fecha com o público menos quem realizou. */
  function mobilizacao(r) {
    var f = r.faltam, p = function (n) { return n === 1 ? 'pessoa' : 'pessoas'; };
    var li = function (cat, titulo, texto, sub) {
      return '<li class="pnl-falta-linha' + (sub ? ' pnl-falta-linha--sub' : '') + '" data-pnl="mob-' + cat + '"><span class="pnl-falta-n">' + f[cat] + '</span><div class="pnl-falta-txt"><strong>' + esc(titulo) + '</strong><p>' + esc(texto) + '</p></div>' + verPessoas(cat, f[cat]) + '</li>';
    };
    return '<article class="pnl-card"><h2>Ainda não fizeram: <span data-pnl="mob-total">' + f.total + '</span> ' + p(f.total) + '</h2><p class="pnl-nota">Cada pessoa aparece uma vez só: ' + f.inscrita + (f.inscrita === 1 ? ' já inscrita' : ' já inscritas') + ' + ' + f.chamar + ' a chamar + ' + f['nao-vai'] + ' que não ' + (f['nao-vai'] === 1 ? 'vai' : 'vão') + ' fazer = ' + f.total + '.</p>' +
      barraSituacoes(r) + '<ul class="pnl-falta" data-pnl="mob-cartoes">' +
      li('inscrita', 'Já inscritas numa turma', 'Confirme a presença.' + (f.inscritaJaFaltou ? ' ' + (f.inscritaJaFaltou === 1 ? '1 delas já faltou antes.' : f.inscritaJaFaltou + ' delas já faltaram antes.') : '')) +
      '<li class="pnl-falta-grupo"><span class="pnl-falta-n" data-pnl="mob-chamar">' + f.chamar + '</span><strong>Precisam ser chamadas</strong></li>' +
      (f.interessada ? li('interessada', 'Interessadas, sem inscrição confirmada', 'Confirme a inscrição. Há ' + r.vagasLivres + ' vagas livres até o prazo.', true) : '') +
      li('faltou', 'Faltaram e não se inscreveram de novo', 'Reconvoque.', true) +
      li('sem-inscricao', 'Têm cadastro e não estão em nenhuma turma', 'Convide para uma turma.', true) +
      li('sem-cadastro', 'Não têm cadastro no site', 'Peça o cadastro. Confira antes se não se cadastraram com outro e-mail.', true) +
      li('nao-vai', 'Não vão fazer', 'Indicadas pela administração, com motivo. Nada a fazer.') +
      '</ul>' + (podeExportar() ? '<div class="pnl-mob-lista" id="pnlMobLista" data-pnl="mob-lista" role="region" aria-label="Pessoas da situação escolhida" hidden></div>' : '') +
      '<p class="pnl-nota">A lista de espera não entra em nenhum número do painel.</p>' + botaoExportar() + '</article>';
  }
  function ausencias(r) {
    var a = r.ausencias, q = r.qualidade;
    var h = '<article class="pnl-card"><h2>Qualidade do registro de presença</h2>';
    if (q.turmasSemRegistro.length) h += '<div class="pnl-alerta"><b>Turma encerrada sem nenhum check-in:</b> ' + esc(q.turmasSemRegistro.join(', ')) + '. Quem estava inscrito nela não conta como realizado nem como ausente: fica como realização não verificável até a presença ser conferida.</div>';
    if (q.turmasParciais.length) h += '<div class="pnl-alerta"><b>Check-in incompleto</b> (algum encontro sem nenhum registro): ' + esc(q.turmasParciais.join(', ')) + '.</div>';
    if (q.turmasPassadasAbertas.length) h += '<div class="pnl-alerta"><b>Turma que já aconteceu e não foi encerrada:</b> ' + esc(q.turmasPassadasAbertas.join(', ')) + '. Sem o encerramento, ninguém dela aparece como realizado.</div>';
    if (!q.turmasSemRegistro.length && !q.turmasParciais.length && !q.turmasPassadasAbertas.length) h += '<p class="pnl-nota">Todas as turmas encerradas do programa têm check-in em todos os encontros.</p>';
    h += '<div class="pnl-blocos">' + bloco('Realização confirmada', r.realizou, 'Frequência igual ou acima do mínimo do evento numa turma encerrada.') +
      bloco('Não comparecimento confirmado', a.naoCompareceu, 'Inscrição confirmada, nenhuma presença, check-in registrado.') +
      bloco('Frequência insuficiente', a.frequenciaInsuficiente, 'Esteve presente, abaixo do mínimo do evento.') +
      bloco('Realização não verificável', q.naoVerificaveisPendentes, 'Encontros sem nenhum registro: não é presença nem ausência.', 'nao-verificaveis') + '</div>' +
      (q.historicoIncerto ? '<p class="pnl-nota">' + q.historicoIncerto + ' inscrições removidas sem data de remoção: o histórico delas não pôde ser avaliado.</p>' : '') +
      (q.realizacoesComInscricaoRemovida ? '<p class="pnl-nota">' + q.realizacoesComInscricaoRemovida + ' pessoas realizaram com a inscrição removida depois; contam como realizadas no painel. Os certificados seguem a regra deles, sem mudança.</p>' : '') + '</article>';
    h += '<article class="pnl-card"><h2>Ausências (o histórico nunca some)</h2><div class="pnl-blocos">' +
      bloco('Ocorrências', a.ocorrencias, 'Uma por inscrição confirmada em turma encerrada sem a frequência mínima.', 'aus-ocorrencias') + bloco('Pessoas únicas', a.pessoas, 'Quem teve pelo menos uma ausência.', 'aus-pessoas') +
      bloco('Recuperadas', a.recuperadas, 'Faltaram e depois realizaram; a falta continua no histórico.', 'aus-recuperadas') + bloco('Ainda pendentes', a.pendentes, a.pendentesComNovaInscricao + ' com nova inscrição.', 'aus-pendentes') + '</div>';
    if (r.ausenciasPorTurma.length) h += '<div class="table-scroll-wrap pnl-rola-pagina"><table class="admin-table pnl-tabela"><thead><tr><th>Turma</th><th>Data de realização</th><th class="pnl-c">Ausências</th><th>Registro de presença</th></tr></thead><tbody>' +
      r.ausenciasPorTurma.map(function (x) { return '<tr><td>' + esc(x.turma) + '</td><td data-pnl-aus-data>' + brAno(x.data) + '</td><td class="pnl-c">' + x.ausencias + '</td><td>' + ({ completo: 'completo', parcial: 'incompleto', 'sem-registro': 'sem check-in' }[x.qualidade] || '—') + '</td></tr>'; }).join('') +
      /* 02/12 (pedido da dona): linha de total — a soma das ausências das turmas (= ocorrências) */
      '<tr data-pnl="aus-total"><td><b>Total</b></td><td></td><td class="pnl-c"><b>' + r.ausenciasPorTurma.reduce(function (s, x) { return s + x.ausencias; }, 0) + '</b></td><td></td></tr></tbody></table></div>';
    return h + botaoExportar() + '</article>';
  }
  var AJUDA_CAP = {
    pendentes: 'Pessoas do público que ainda não realizaram a formação.',
    comInscricao: 'Pendentes com inscrição confirmada numa turma planejada: a vaga já é delas.',
    comVaga: 'Pendentes que já ocupam uma vaga numa turma planejada, por inscrição confirmada ou por interesse registrado.',
    alocaveis: 'Pendentes sem vaga própria que ainda caberiam nas vagas livres das turmas planejadas, respeitando quem pode entrar em cada turma (regras de entrada).',
    maximo: 'O máximo de pendentes que as turmas já planejadas conseguem atender: os que têm vaga própria mais os que cabem nas vagas livres.',
    deficitVagas: 'Pendentes que ficam sem lugar mesmo enchendo todas as turmas planejadas (pendentes − máximo). É o que falta para chegar a 100% do público.',
    margemUsada: 'Quantas pessoas deste público a margem configurada no ADMIN deixa de fora da meta (a margem é quantas pessoas do público podem não realizar sem comprometer a meta). Ela é descontada do déficit de vagas, primeiro no público com o maior déficit. Com margem 0, a meta é 100% e o déficit para a meta é igual ao déficit de vagas.',
    deficitMeta: 'Pessoas que ainda precisam de vaga para a meta ser atingida: déficit de vagas − margem aplicada. São elas que as turmas extras precisam cobrir.',
    necessarias: 'Turmas novas precisas para cobrir o déficit para a meta: o déficit dividido pelas vagas por turma do formato deste público, arredondado para cima.',
    cabem: 'Quantas turmas novas ainda cabem nos dias úteis livres até a data final, pela regra do calendário (um período por dia; no máximo 2 turmas de técnicos juntas; gestores e turmas sem público de cargo sozinhas no dia). "(pelo menos)" quando o cálculo não é exato.',
    abrir: 'O menor entre as turmas necessárias e as que cabem: o que dá para abrir de fato até a data final.',
    deficitCalendario: 'Turmas que faltam para chegar à meta e que não cabem mais no calendário (necessárias − a abrir). Acima de 0, a meta não é alcançável só abrindo turmas: seria preciso estender a data, aumentar as vagas por turma ou ter mais facilitação.',
    'realista-esperado': 'Quantos pendentes devem realizar nas turmas planejadas se a ocupação real for a configurada no ADMIN (e não 100%): o máximo nas turmas planejadas × a ocupação.',
    'realista-falta': 'Quantos ainda faltariam para a meta nesse cenário: pendentes − margem aplicada − os que realizam pelo cenário realista.',
    'realista-turmasExtras': 'Turmas novas precisas para cobrir os que faltariam, contando que cada turma nova também só enche pela ocupação configurada (vagas por turma × ocupação).'
  };
  /* 02/12/2026 (pedido da dona: "continua parecendo erro"): a conta da turma encerrada escrita por extenso, só com as
     partes que existem — "13 = 12 realizaram + 1 faltou e saiu". O total é a soma das partes. */
  function contaDaTurma(t) {
    if (t.realizados == null) return '<span data-pnl="turma-realizados">—</span>';
    var n = function (v, um, varios) { return v === 1 ? um : varios; };
    var partes = ['<span data-pnl="turma-realizados">' + t.realizados + '</span> ' + n(t.realizados, 'realizou', 'realizaram')];
    if (t.faltaram) partes.push(t.faltaram + ' ' + n(t.faltaram, 'faltou', 'faltaram'));
    if (t.faltaramSairam) partes.push(t.faltaramSairam + ' ' + n(t.faltaramSairam, 'faltou e saiu', 'faltaram e saíram'));
    if (t.foraDoPublico) partes.push(t.foraDoPublico + ' fora do público');
    if (t.naoVerificaveis) partes.push(t.naoVerificaveis + ' sem presença conferida');
    var total = t.realizados + (t.faltaram || 0) + (t.faltaramSairam || 0) + (t.foraDoPublico || 0) + (t.naoVerificaveis || 0);
    return '<b data-pnl="turma-inscritas">' + total + '</b> = ' + partes.join(' + ');
  }
  function capacidade(r) {
    var c = r.cap, h = '<article class="pnl-card"><h2>Do déficit de vagas ao déficit de calendário</h2><div class="table-scroll-wrap"><table class="admin-table pnl-tabela"><thead><tr><th></th><th class="pnl-n">Técnicos</th><th class="pnl-n">Gestores</th><th class="pnl-n">Diretores</th><th class="pnl-n">Assessores</th></tr></thead><tbody>';
    var L = [['Pendentes', 'pendentes'], ['Com vaga por inscrição confirmada', 'comInscricao'], ['Com vaga própria (inscrição ou interesse)', 'comVaga'], ['Cabem nas vagas livres (pelas regras de entrada)', 'alocaveis'],
      ['Máximo nas turmas planejadas', 'maximo'], ['Déficit de vagas (para 100%)', 'deficitVagas'], ['Margem aplicada', 'margemUsada'], ['Déficit para a meta', 'deficitMeta'], ['Turmas extras necessárias (para a meta)', 'necessarias'], ['Turmas novas que cabem no calendário', 'cabem'], ['Turmas a abrir (necessárias que cabem)', 'abrir'], ['Déficit de calendário (turmas)', 'deficitCalendario']];
    /* ⓘ por linha (17/11, pedido dela): a explicação fica numa linha escondida logo abaixo, uma aberta por vez — o mesmo
       componente das ajudas de campo do ADMIN (.ajuda-campo-btn / .ajuda-campo). */
    var rotulo = function (txt, k) { return '<td><span class="pnl-rotulo-ajuda">' + esc(txt) + ' <button type="button" class="ajuda-campo-btn" data-pnl-ajuda="' + k + '" aria-expanded="false" aria-controls="pnlAjuda-' + k + '" aria-label="Explicação: ' + esc(txt) + '" title="Explicação">ⓘ</button></span></td>'; };
    var explicacao = function (k) { return '<tr class="pnl-ajuda-linha" data-pnl-ajuda-de="' + k + '" hidden><td colspan="5"><div class="ajuda-campo" id="pnlAjuda-' + k + '" role="note"><p>' + AJUDA_CAP[k] + '</p><button type="button" class="ajuda-campo-fechar" data-pnl-ajuda-fecha="' + k + '">Fechar explicação</button></div></td></tr>'; };
    L.forEach(function (l) {
      var v = function (g) { var x = c[g][l[1]]; return x == null ? 'indeterminado' : x + (l[1] === 'cabem' && x != null && !c[g].cabemExato ? ' (pelo menos)' : ''); };
      h += '<tr>' + rotulo(l[0], l[1]) + ['tecnicos', 'gestores', 'diretores', 'assessores'].map(function (g) { return '<td class="pnl-n">' + ((g === 'diretores' || g === 'assessores') && /necessarias|cabem|abrir|deficitCalendario/.test(l[1]) ? '—' : v(g)) + '</td>'; }).join('') + '</tr>' + explicacao(l[1]);
    });
    if (r.realista) [['Realista (' + r.realista.ocupacao + '%): realizam nas turmas planejadas', 'esperado'], ['Realista: faltariam', 'falta'], ['Realista: turmas extras', 'turmasExtras']].forEach(function (l) {
      h += '<tr class="pnl-realista-linha" data-pnl="realista-' + l[1] + '">' + rotulo(l[0], 'realista-' + l[1]) + ['tecnicos', 'gestores', 'diretores', 'assessores'].map(function (g) { var x = r.realista.porGrupo[g][l[1]]; return '<td class="pnl-n">' + ((g === 'diretores' || g === 'assessores') && l[1] === 'turmasExtras' ? '—' : x == null ? 'indeterminado' : x) + '</td>'; }).join('') + '</tr>' + explicacao('realista-' + l[1]);
    });
    var semPrev = ['diretores', 'assessores'].filter(function (g) { return c[g] && c[g].semTurmaPrevista > 0; });
    h += '</tbody></table></div><p class="pnl-nota">Vagas livres = vagas − registros ativos (interesse e inscrição, inclusive de quem está fora da base): nenhuma vaga ocupada no sistema é liberada pelo cálculo. ' + (r.vagasPresas ? r.vagasPresas + ' vagas estão presas por inscrição duplicada.' : '') + ' Diretores e assessores não entram em turma de técnicos nem de gestores: só em turma sem público de cargo; turma extra só é estimada para técnicos e gestores.' + (semPrev.length ? ' <b>Sem turma prevista: ' + semPrev.map(function (g) { return c[g].semTurmaPrevista + ' ' + NOMEG[g]; }).join(' e ') + '.</b>' : '') + '</p></article>';
    var sitDe = function (t) { return t.cancelada ? 'cancelada' : t.encerrada ? 'encerrada' : t.passadaAberta ? 'já aconteceu, sem encerrar' : !t.terminaAtePrazo ? 'termina depois do prazo' : t.comecou ? 'em andamento' : 'planejada'; };
    var pubDe = function (t) { return t.grupo === 'conflito' ? 'em conflito' : t.publico || (t.grupo ? NOMEG[t.grupo] : '—'); };   /* o próprio parâmetro do evento (Público-alvo); a restrição de cargo vem dele */
    var opcoes = function (vals) { return '<option value="">Todos</option>' + vals.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (v) { return '<option>' + esc(v) + '</option>'; }).join(''); };
    var filtro = function (id, rot, campo, vals) { return '<div class="avp-filtro"><label class="avp-filtro-rotulo" for="pnlF' + id + '">' + rot + '</label><select class="avp-select" id="pnlF' + id + '" data-pnl-filtro="' + campo + '">' + opcoes(vals) + '</select></div>'; };
    h += '<article class="pnl-card" data-pnl="turmas-programa"><h2>Turmas do programa</h2><div class="avp-filters">' + filtro('Ev', 'Evento', 'ev', r.turmas.map(function (t) { return t.evento || '—'; })) + filtro('Pub', 'Público', 'pub', r.turmas.map(pubDe)) + filtro('Sit', 'Situação', 'sit', r.turmas.map(sitDe)) +
      '</div><p class="pnl-nota" data-pnl="turmas-contagem" aria-live="polite">' + r.turmas.length + ' de ' + r.turmas.length + ' turmas</p><div class="table-scroll-wrap"><table class="admin-table pnl-tabela"><thead><tr><th>Evento</th><th>Turma</th><th>Datas</th><th>Público</th><th class="pnl-n">Vagas</th><th class="pnl-n" title="Interesses e inscrições que estão na turma agora">Na turma hoje</th><th title="Só nas turmas encerradas: quem estava inscrito no encontro, com a conta de cada parte">Inscritas no encontro</th><th class="pnl-n">Livres</th><th>Situação</th></tr></thead><tbody>' +
      r.turmas.map(function (t) {
        var sit = sitDe(t);
        return '<tr data-ev="' + esc(t.evento || '—') + '" data-pub="' + esc(pubDe(t)) + '" data-sit="' + esc(sit) + '"><td data-pnl="turma-evento">' + esc(t.evento || '—') + '</td><td>' + esc(t.label) + '</td><td>' + t.dias.map(br).join(', ') + (t.horario ? ' · ' + esc(t.horario) : '') + '</td><td>' + esc(pubDe(t)) + '</td><td class="pnl-n">' + (t.vagas || '—') + '</td><td class="pnl-n">' + t.ocupacao + '</td><td data-pnl="turma-conta">' + contaDaTurma(t) + '</td><td class="pnl-n">' + (t.valida ? t.livres : '—') + '</td><td>' + sit + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="pnl-nota" data-pnl="turmas-nota">Inscritas no encontro (só nas turmas encerradas) = quem estava na turma no encontro, com a conta de cada parte: realizaram (frequência mínima atingida), faltaram, faltaram e saíram (faltou e depois foi para outra turma ou foi removida — por isso não está em "Na turma hoje"), fora do público (facilitadores e pessoas fora da base) e sem presença conferida. As faltas são as mesmas da consulta Ausências.</p></article>';
    h += calendario(r);
    var al = r.alertas.filter(function (a) { return /paralelismo|facilitacao|horario|indisponivel|vagas|lotacao|conflito|datas/.test(a.tipo); });
    if (al.length) h += '<article class="pnl-card"><h2>Alertas de planejamento</h2><ul class="pnl-lista">' + al.map(function (a) { return '<li>' + esc(textoAlerta(a)) + '</li>'; }).join('') + '</ul></article>';
    var f = r.formatos;
    h += '<article class="pnl-card"><h2>Premissas desta simulação</h2><ul class="pnl-lista">' +
      (r.facilitacao && r.facilitacao.padrao ? '<li data-pnl="premissa-dia">Um período de oficina por dia: até <b>' + r.facilitacao.disponiveis + '</b> turmas de técnicos no mesmo dia (em qualquer horário); turma de gestores ou sem público de cargo (ex.: Despertar) ocupa o dia inteiro — nem outra de gestores nem de técnicos no mesmo dia.</li>' +
        '<li>Turmas extras de gestores são encaixadas primeiro; as de técnicos, no que sobra. Para outro número de facilitadores, configure a facilitação compartilhada em ADMIN › Painel do Programa.</li>'
      : r.facilitacao ? '<li data-pnl="premissa-facilitacao">Facilitadores disponíveis: <b>' + r.facilitacao.disponiveis + '</b> ao mesmo tempo. Turma de técnicos usa <b>' + r.facilitacao.tecnicos + '</b>, de gestores <b>' + r.facilitacao.gestores + '</b>, sem público de cargo <b>' + r.facilitacao.aberta + '</b>. Simultâneo = mesmo dia, em qualquer horário (há um período de oficina por dia).</li>' +
        '<li>Turmas extras de gestores são encaixadas primeiro; as de técnicos, no que sobra (técnicos e gestores disputam os mesmos facilitadores).</li>'
      : '<li>Turmas simultâneas: até <b>' + (r.limites.tecnicos || '—') + '</b> de técnicos e <b>' + (r.limites.gestores || '—') + '</b> de gestores. Simultâneo = mesmo dia, em qualquer horário (há um período de oficina por dia).</li>' +
        '<li>Premissa: turmas de técnicos e de gestores não disputam os mesmos facilitadores e salas (configure a facilitação compartilhada em ADMIN se disputam).</li>') +
      (r.margem ? '<li>Margem de ' + r.margem + ' pessoas: a meta é ' + r.meta + ' (público ' + r.N + ' − margem). A margem reduz primeiro o déficit do público que tem o maior déficit.</li>' : '') +
      ['tecnicos', 'gestores'].map(function (g) { var x = f[g]; return '<li>Turma nova de ' + NOMEG[g] + ': ' + (x ? x.encontros + ' encontros em dias úteis seguidos, ' + esc(x.horario) + ', ' + x.vagas + ' vagas (' + (x.origem === 'configurado' ? 'formato configurado no ADMIN' : 'como a turma mais recente, ' + esc(x.ref)) + ').' : 'sem formato: configure no ADMIN.') + '</li>'; }).join('') +
      '<li>Dias úteis: sem sábados, domingos e os dias sem expediente cadastrados. Primeira data para turma nova: ' + brAno(r.primeiraData) + ' (antecedência de ' + r.antecedencia + ' dias úteis).</li>' +
      '<li>Disponibilidade de facilitadores e salas não está cadastrada: o encaixe mostra o que o calendário comporta, nunca a garantia de execução.</li></ul></article>';
    return h;
  }
  function textoAlerta(a) {
    switch (a.tipo) {
      case 'facilitacao-excedida': if (a.padrao) return 'Já planejado: mais turmas do que o dia comporta em ' + brAno(a.dia) + ' (até ' + a.disponiveis + ' de técnicos por dia; gestores ou sem público de cargo, sozinhas no dia).';
        return 'Já planejado: ' + a.usados + ' facilitadores necessários ao mesmo tempo em ' + brAno(a.dia) + ' (disponíveis: ' + a.disponiveis + ').';
      case 'paralelismo-excedido': return 'Já planejado: ' + a.simultaneas + ' turmas de ' + NOMEG[a.grupo] + ' ao mesmo tempo em ' + brAno(a.dia) + ' (limite ' + a.limite + ').';
      case 'turma-sem-horario': return a.turma + ': sem horário registrado (conta como o dia inteiro ocupado).';
      case 'encontro-em-dia-indisponivel': return a.turma + ': encontro em ' + brAno(a.dia) + ', dia sem expediente cadastrado.';
      case 'turma-sem-vagas': return a.turma + ': sem número de vagas (não entra na capacidade).';
      case 'turma-acima-da-lotacao': return a.turma + ': ' + a.ocupacao + ' registros para ' + a.vagas + ' vagas.';
      case 'turma-publico-conflito': return a.turma + ': o público da turma contradiz o do evento; ninguém pode entrar.';
      case 'turma-sem-datas': return a.turma + ': sem datas.';
      default: return a.turma || a.tipo;
    }
  }
  function calendario(r) {
    if (!r.uteis.length) return '<article class="pnl-card"><h2>Calendário útil</h2><p class="pnl-nota">Sem dias úteis entre a primeira data possível e o prazo.</p></article>';
    var marca = {}; function m(dia, txt, cls, qt, dica) { (marca[dia] = marca[dia] || []).push('<span class="pnl-t ' + cls + '" title="' + esc((qt ? qt.titulo + ' · ' : '') + (dica || txt)) + '">' + (qt ? '<b class="pnl-t-qt" data-pnl="cal-ocupacao">' + esc(qt.curto) + '</b> ' : '') + esc(txt) + '</span>'); }
    var temCancelada = false;
    /* início: a semana da primeira turma (as já realizadas também aparecem, esmaecidas como os dias que passaram) */
    var inicioIso = r.primeiraData;
    r.turmas.forEach(function (t) {
      var d0 = !t.cancelada && (t.dias || []).slice().sort()[0];
      if (d0 && d0 < inicioIso) inicioIso = d0;
      var fim = t.encerrada ? ' · encerrada' : '';
      // Turma cancelada continua no calendário, riscada e marcada, para não parecer dia livre nem turma que conta.
      if (t.cancelada) { (t.dias || []).forEach(function (d) { temCancelada = true; m(d, 'Cancelada · ' + t.label, 'pnl-t--cancel'); }); return; }
      // Interessados + inscritos (registros ativos) sobre as vagas, para ver de relance quanto cada turma já tem.
      var qt = { curto: t.ocupacao + (t.vagas ? '/' + t.vagas : ''), titulo: t.ocupacao + ' interessados e inscritos' + (t.vagas ? ' para ' + t.vagas + ' vagas' : '') };
      // Turma de vários encontros aparece em todos os dias (ocupa o calendário), mas o número só no 1º: os outros dizem
      // "2º de 5"… — assim somar os números do calendário dá as pessoas, sem contar a mesma turma várias vezes.
      var ds = t.dias.slice().sort(), n = ds.length, cls = t.grupo === 'gestores' ? 'pnl-t--g' : 'pnl-t--t';
      ds.forEach(function (d, i) {
        var enc = n > 1 ? ' · ' + (i + 1) + 'º de ' + n : '';
        m(d, t.label + enc + (t.horario ? ' · ' + t.horario : ''), cls + (i ? ' pnl-t--cont' : ''), i ? null : qt, (t.evento ? t.evento + ' · ' : '') + t.label + enc + (t.horario ? ' · ' + t.horario : '') + (i ? ' (mesmas pessoas do 1º encontro: ' + qt.curto + ')' : '') + fim);
      });
    });
    ['tecnicos', 'gestores'].forEach(function (g) { (r.cap[g].turmasAbrir || []).forEach(function (dias, i) { dias.forEach(function (d) { m(d, 'Nova ' + (g === 'gestores' ? 'G' : 'T') + (i + 1), g === 'gestores' ? 'pnl-t--ng' : 'pnl-t--nt'); }); }); });
    var ini = new Date(+inicioIso.slice(0, 4), +inicioIso.slice(5, 7) - 1, +inicioIso.slice(8)); ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7));
    var h = '<article class="pnl-card" data-pnl="calendario"><h2>Calendário útil até ' + br(r.prazo) + ' (simulação)</h2>' +
      '<div class="pnl-cal-visao" role="group" aria-label="Turmas simuladas no calendário"><button type="button" class="btn btn--sm" data-pnl-sim="com" aria-pressed="true">Com simulação</button><button type="button" class="btn btn--sm" data-pnl-sim="sem" aria-pressed="false">Sem simulação</button></div>' +
      '<div class="table-scroll-wrap"><div class="pnl-cal">' + ['seg', 'ter', 'qua', 'qui', 'sex'].map(function (x) { return '<div class="pnl-cal-cab">' + x + '</div>'; }).join('');
    /* semana inteiramente anterior à primeira data possível e sem nenhuma turma não aparece (o calendário não vira agosto a dezembro) */
    var semana = '', semTurma = true, passada = true;
    for (var x = new Date(ini); ; x.setDate(x.getDate() + 1)) {
      var w = x.getDay(), iso = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
      if (w === 1) { if (!(semTurma && passada)) h += semana; semana = ''; semTurma = true; passada = true; if (iso > r.prazo) break; }
      if (w === 0 || w === 6) continue;
      var ind = r.indisponiveis[iso], fora = iso < r.primeiraData || iso > r.prazo;
      if (marca[iso]) semTurma = false;
      if (iso >= r.primeiraData) passada = false;
      semana += '<div class="pnl-dia' + (ind ? ' pnl-dia--ind' : '') + (fora ? ' pnl-dia--fora' : '') + '"><b>' + br(iso) + '</b>' + (ind ? '<span class="pnl-nota">' + esc(ind) + '</span>' : '') + (marca[iso] || []).join('') + '</div>';
    }
    return h + '</div></div><div class="pnl-leg"><span><i class="pnl-t--t"></i>Turma de técnicos</span><span><i class="pnl-t--g"></i>Turma de gestores</span><span class="pnl-leg-sim"><i class="pnl-t--nt"></i>Nova de técnicos (simulada)</span><span class="pnl-leg-sim"><i class="pnl-t--ng"></i>Nova de gestores (simulada)</span><span><i class="pnl-dia--ind"></i>Dia sem expediente</span><span><b class="pnl-t-qt">18/20</b>&nbsp;interessados + inscritos / vagas (só no 1º encontro; "2º de 5" = mesma turma, mesmas pessoas)</span>' + (temCancelada ? '<span data-pnl="leg-cancelada"><i class="pnl-t--cancel"></i>Turma cancelada (não conta)</span>' : '') + '</div></article>';
  }
  function evolucao(r) {
    if (!r.evolucao.length) return '<article class="pnl-card"><h2>Realizado acumulado</h2><p class="pnl-nota">Ainda não há turma encerrada com realização.</p></article>';
    var W = 860, H = 230, x0 = 50, ini = r.evolucao[0].data, fim = r.prazo > r.hoje ? r.prazo : r.hoje;
    var t = function (iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)).getTime(); };
    var dx = function (iso) { return x0 + (t(iso) - t(ini)) / Math.max(1, t(fim) - t(ini)) * (W - x0 - 30); }, dy = function (v) { return 20 + (1 - v / r.N) * (H - 40); };
    var pts = [[dx(ini), dy(0)]]; r.evolucao.forEach(function (p) { pts.push([dx(p.data), pts[pts.length - 1][1]]); pts.push([dx(p.data), dy(p.acumulado)]); }); pts.push([dx(r.hoje), dy(r.realizou)]);
    var s = '<svg class="pnl-evo" viewBox="0 0 900 260" role="img" aria-label="Realizado acumulado e limites até o prazo"><g font-family="Oswald, sans-serif" font-size="13" fill="#8fa0c4">';
    [0, 25, 50, 75, 100].forEach(function (p) { var y = dy(r.N * p / 100); s += '<line x1="' + x0 + '" y1="' + y + '" x2="' + (W - 30) + '" y2="' + y + '" stroke="rgba(120,160,220,.16)"/><text x="' + (x0 - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + p + '%</text>'; });
    /* 14/12/2026 (pedido da dona): marcas a cada 15 dias (dias 1º e 15 de cada mês) entre o início e o prazo, para dar ideia da
       evolução; uma marca que encostaria no início, no prazo, em "hoje" (quando ele fica na linha das datas) ou na marca anterior
       não aparece, para não embaralhar */
    var hojeEmbaixo = dx(fim) - dx(r.hoje) >= 90, d = new Date(t(ini)), ultX = -1e9;
    d.setDate(d.getDate() < 15 ? 15 : 1); if (d.getDate() === 1) d.setMonth(d.getMonth() + 1);
    while (d.getTime() < t(fim)) {
      var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), xm = dx(iso);
      if (xm - dx(ini) >= 60 && dx(fim) - xm >= 60 && xm - ultX >= 50 && (!hojeEmbaixo || Math.abs(xm - dx(r.hoje)) >= 50)) { s += '<line data-pnl="evo-marca" x1="' + xm + '" y1="20" x2="' + xm + '" y2="' + (H - 20) + '" stroke="rgba(120,160,220,.10)"/><text x="' + xm + '" y="250" text-anchor="middle">' + br(iso) + '</text>'; ultX = xm; }
      if (d.getDate() === 1) d.setDate(15); else { d.setDate(1); d.setMonth(d.getMonth() + 1); }
    }
    s += '<text x="' + dx(ini) + '" y="250">' + br(ini) + '</text>' +
      /* perto do prazo, "hoje" sobe uma linha e termina no ponto, para não ficar em cima da data-limite (nem sair do gráfico) */
      (dx(fim) - dx(r.hoje) < 90 ? '<text x="' + dx(r.hoje) + '" y="232" text-anchor="end" fill="#eaf1ff">hoje</text>' : '<text x="' + dx(r.hoje) + '" y="250" fill="#eaf1ff">hoje</text>') +
      '<text x="' + dx(fim) + '" y="250" text-anchor="end" fill="#f5c518">' + br(r.prazo) + '</text></g>';
    s += '<line x1="' + x0 + '" y1="' + dy(r.N) + '" x2="' + (W - 30) + '" y2="' + dy(r.N) + '" stroke="#f5c518" stroke-width="2"/><polyline fill="none" stroke="#7ee2a8" stroke-width="3" points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '"/>';
    if (r.prazo > r.hoje) {
      var lim = [[r.realizou + r.comVaga, '7 5', 'Com inscritos e interessados'], [r.realizou + r.maxPlanejado, '2 4', 'Planejadas'], [r.realizou + r.maxExpansao, '10 3 2 3', 'Com as que cabem']];
      lim.forEach(function (l) { s += '<line x1="' + dx(r.hoje) + '" y1="' + dy(r.realizou) + '" x2="' + dx(fim) + '" y2="' + dy(l[0]) + '" stroke="#7af0e8" stroke-width="2" stroke-dasharray="' + l[1] + '"/>'; });
    }
    s += '</svg>';
    // Legenda fora do gráfico: com valores próximos, rótulos dentro do desenho encostam nas linhas e uns nos outros.
    var amostra = function (cor, tr, larg) { return '<svg class="pnl-evo-amostra" viewBox="0 0 34 10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke="' + cor + '" stroke-width="' + (larg || 2) + '"' + (tr ? ' stroke-dasharray="' + tr + '"' : '') + '/></svg>'; };
    var item = function (sv, txt, v) { return '<span data-pnl="evo-leg">' + sv + txt + ' <b>' + v + '</b></span>'; };
    var leg = item(amostra('#7ee2a8', '', 3), 'Realizado', pct(r.realizou, r.N));
    if (r.prazo > r.hoje) leg += item(amostra('#7af0e8', '7 5'), 'Com inscritos e interessados', pct(r.realizou + r.comVaga, r.N)) + item(amostra('#7af0e8', '2 4'), 'Planejadas', pct(r.realizou + r.maxPlanejado, r.N)) + item(amostra('#7af0e8', '10 3 2 3'), 'Com as que cabem', pct(r.realizou + r.maxExpansao, r.N));
    leg += item(amostra('#f5c518', ''), '100% do público', r.margem ? '(meta ' + f1(r.pctMeta) + '%)' : '= meta');
    var legenda = '<div class="pnl-leg pnl-evo-leg" data-pnl="evo-legenda">' + leg + '</div>';
    return '<article class="pnl-card"><h2>Realizado acumulado e limites até o prazo</h2><div class="table-scroll-wrap">' + s + '</div>' + legenda + '<p class="pnl-nota">À esquerda de "hoje": o realizado, pela data de conclusão de cada turma. À direita: limites, não tendência — se todos os inscritos e interessados com vaga realizarem, o teto das turmas planejadas e o teto com as turmas que cabem no calendário.</p></article>';
  }

  /* ---------- PÚBLICO: ANTES E AGORA (pedido da dona, 10/12/2026 — prestação de contas; só admin geral) ----------
     "Antes" = o dia em que a composição do público foi configurada pela primeira vez (programa-config-auditoria) e a versão
     da base que valia naquele momento. "Agora" = a base vigente e a configuração atual; o total é SOMADO (base + cargo não
     compatível + situação não ativa), não o digitado. Só consulta: nada é gravado. */
  function carregarAntes() {
    if (st.antes !== undefined || !podeExportar()) return;
    st.antes = null;
    var db = firebase.database(), le = function (p) { return db.ref(p).once('value').then(function (s) { return s.val(); }); };
    var ms = function (x) { return typeof x === 'number' ? x : Date.parse(x) || 0; };
    le(cam('auditoria')).then(function (aud) {
      var lista = Object.keys(aud || {}).map(function (k) { return aud[k]; }).filter(Boolean).sort(function (a, b) { return ms(a.em) - ms(b.em); });
      var ler = function (a) { try { return JSON.parse(a.depois) || {}; } catch (e) { return {}; } };
      var c0 = lista.filter(function (a) { return a.campo === 'composicao' && ler(a).total > 0; })[0], m0 = lista.filter(function (a) { return a.campo === 'margem'; })[0];
      if (!c0) return { sem: true };
      var nv = 0; lista.forEach(function (a) { if (a.campo === 'nao-vai-fazer' && ms(a.em) <= ms(c0.em)) nv += a.depois && !a.antes ? 1 : a.antes && !a.depois ? -1 : 0; });
      /* nomes de quem está fora do público (só admin geral); sem eles a tela funciona, só sem essas listas */
      var pFora = le(cam('fora-publico')).then(function (x) { return x; }, function () { return null; });
      var vig = Number((st.base || {}).versao) || 0, vs = []; for (var i = 1; i <= vig; i++) vs.push(i);
      return Promise.all(vs.map(function (v) { return le(cam('publico-alvo') + '/versoes/' + v + '/importadaEm'); })).then(function (ems) {
        var v0 = 0; vs.forEach(function (v, i) { if (ems[i] && ms(ems[i]) <= ms(c0.em)) v0 = v; });
        if (!v0) v0 = vs[0];
        return Promise.all([le(cam('publico-alvo') + '/versoes/' + v0 + '/pessoas'), pFora]).then(function (x) {
          var pessoas = x[0];
          var fac = {}; lista.forEach(function (a) { if (a.campo === 'facilitadores' && ms(a.em) <= ms(c0.em)) fac = ler(a); });   /* facilitadores configurados naquele dia */
          return { facil: fac, fora: x[1], em: ms(c0.em), versao: v0, comp: ler(c0), margem: m0 && ms(m0.em) - ms(c0.em) < 60000 ? Number(m0.depois) || 0 : 0, naoVai: Math.max(0, nv), pessoas: pessoas || {} };
        });
      });
    }).then(function (a) { st.antes = a; }, function () { st.antes = { erro: true }; }).then(render);
  }
  /* As linhas da tabela (a tela e o Excel saem daqui). mudou = o que explicar, com os nomes. */
  function linhasAntesAgora(r) {
    var a = st.antes, c = r.composicao || {}, cmp = NUC.comparaPublico(a.pessoas, (st.base || {}).pessoas), naoVao = r.lista.filter(function (p) { return p.naoVaiFazer; }).map(function (p) { return { nome: p.nome.trim(), det: p.gerencia }; });
    var alfa = function (x, y) { return x.nome.localeCompare(y.nome, 'pt-BR'); };
    var pb = (st.base || {}).pessoas || {}, daBase = function (nivel) { return Object.keys(pb).map(function (k) { return pb[k]; }).filter(function (p) { return !nivel || (NUC.publicoDoNivel(p.nivel) || 'semNivel') === nivel; }).map(function (p) { return { nome: String(p.nome || p.email || '').trim(), det: p.gerencia || '' }; }).sort(alfa); };
    var fora = Object.keys(a.fora || {}).map(function (k) { return a.fora[k] || {}; }), doGrupo = function (g, saiu) { return fora.filter(function (p) { return p.grupo === g && !!p.saiu === !!saiu; }).map(function (p) { return { nome: String(p.nome || '').trim(), det: p.cargo || '', saiu: p.saiu || '' }; }).sort(alfa); };
    var saiuDe = function (g) { return doGrupo(g, true).map(function (p) { return 'Saiu: ' + p.nome + ' (' + p.saiu + ').'; }).join(' '); };
    var ina0 = Number(a.comp.situacaoInativa) || 0, car0 = Number(a.comp.cargoIncompativel) || 0, ina = c.situacaoInativa || 0, car = c.cargoIncompativel || 0;
    var quem = [cmp.entraram.length ? 'Entraram: ' + cmp.entraram.join(', ') + '.' : '', cmp.sairam.length ? 'Saíram: ' + cmp.sairam.join(', ') + '.' : ''].filter(Boolean).join(' ');
    var nA = cmp.niveisAntes, nB = cmp.niveisAgora;
    /* facilitadores que estão na base, antes e agora (a lista de facilitadores é pelo e-mail) */
    var f0 = Object.keys(a.facil || {}).filter(function (k) { return a.pessoas[k]; }), f1 = (r.facilitadoresLista || []).filter(function (x) { return x.naBase; }).map(function (x) { return NUC.emailKey(x.email); }), nomeBase = function (k) { return String((pb[k] || a.pessoas[k] || {}).nome || k).trim(); };
    var facMais = f1.filter(function (k) { return f0.indexOf(k) < 0; }).map(nomeBase).sort(), facMenos = f0.filter(function (k) { return f1.indexOf(k) < 0; }).map(nomeBase).sort();
    var quemFac = [facMais.length ? 'Entraram: ' + facMais.join(', ') + '.' : '', facMenos.length ? 'Saíram: ' + facMenos.join(', ') + '.' : ''].filter(Boolean).join(' ');
    var quemNivel = function (n) { var m = cmp.maisNivel[n], s = cmp.menosNivel[n]; return [m.length ? 'Entraram: ' + m.join(', ') + '.' : '', s.length ? 'Saíram: ' + s.join(', ') + '.' : ''].filter(Boolean).join(' '); };
    var sinal = function (d) { return (d > 0 ? '+' : '−') + Math.abs(d); };
    var partes = [['base', cmp.agora - cmp.antes], ['cargo não compatível', car - car0], ['situação não ativa', ina - ina0]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ' ' + sinal(x[1]); });
    return [
      { k: 'total', rot: 'Total de pessoas', antes: cmp.antes + car0 + ina0, agora: cmp.agora + car + ina, expl: 'Base + cargo não compatível + situação não ativa.' + (partes.length ? ' Mudou: ' + partes.join(', ') + '.' : ''), forte: true },
      { k: 'base', rot: 'Base (público)', antes: cmp.antes, agora: cmp.agora, expl: quem, lista: daBase() },
      { k: 'tecnicos', rot: 'Técnicos', antes: nA.tecnicos, agora: nB.tecnicos, sub: true, expl: quemNivel('tecnicos'), lista: daBase('tecnicos') }, { k: 'gestores', rot: 'Gestores', antes: nA.gestores, agora: nB.gestores, sub: true, expl: quemNivel('gestores'), lista: daBase('gestores') },
      { k: 'diretores', rot: 'Diretores', antes: nA.diretores, agora: nB.diretores, sub: true, expl: quemNivel('diretores'), lista: daBase('diretores') }, { k: 'assessores', rot: 'Assessores', antes: nA.assessores, agora: nB.assessores, sub: true, expl: quemNivel('assessores'), lista: daBase('assessores') },
      nA.semNivel || nB.semNivel ? { k: 'sem-nivel', rot: 'Sem nível na planilha', antes: nA.semNivel, agora: nB.semNivel, sub: true, expl: quemNivel('semNivel'), lista: daBase('semNivel') } : null,
      { k: 'facilitadores', rot: 'Facilitadores', antes: f0.length, agora: f1.length, expl: ['Dão o curso: estão na base, mas não precisam fazer.', quemFac].filter(Boolean).join(' '), lista: f1.map(function (k) { return { nome: nomeBase(k), det: (pb[k] || {}).gerencia || '' }; }).sort(alfa) },
      { k: 'precisa', rot: 'Público que precisa fazer', antes: cmp.antes - f0.length, agora: cmp.agora - f1.length, expl: 'Base − facilitadores. É o número da cobertura.', forte: true },
      { k: 'cargo', rot: 'Cargo não compatível', antes: car0, agora: car, expl: ['Fora do público: conselheiros, estagiários, aprendizes.', saiuDe('cargo')].filter(Boolean).join(' '), lista: doGrupo('cargo'), porDet: true },
      { k: 'inativas', rot: 'Situação não ativa', antes: ina0, agora: ina, expl: ['Fora do público: afastados e extraquadro.', saiuDe('inativa')].filter(Boolean).join(' '), lista: doGrupo('inativa') },
      { k: 'nao-vai', rot: 'Não vão fazer', antes: a.naoVai, agora: naoVao.length, expl: 'Já contadas na base: não mudam o total.', lista: naoVao.sort(alfa) },
      { k: 'margem', rot: 'Margem', antes: a.margem, agora: r.margem || 0, expl: 'Quantas pessoas da base podem não fazer sem comprometer a meta.' }
    ].filter(Boolean);
  }
  /* A lista de nomes de uma linha, que abre e fecha. Com porDet, agrupada (ex.: por cargo). Se a lista guardada não tiver o
     mesmo número da linha, ela diz quantos nomes tem. */
  function listaAA(l) {
    if (!l.lista || !l.lista.length) return '';
    var n = l.lista.length, li = function (p, comDet) { return '<li>' + esc(p.nome) + (comDet && p.det ? ' <small>' + esc(p.det) + '</small>' : '') + '</li>'; }, miolo;
    if (l.porDet) {
      var g = {}; l.lista.forEach(function (p) { (g[p.det || 'Outros'] = g[p.det || 'Outros'] || []).push(p); });
      miolo = Object.keys(g).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (k) { return '<h4>' + esc(k) + ' · ' + g[k].length + '</h4><ul>' + g[k].map(function (p) { return li(p, false); }).join('') + '</ul>'; }).join('');
    } else miolo = '<ul>' + l.lista.map(function (p) { return li(p, true); }).join('') + '</ul>';
    return '<details class="pnl-aa-lista"><summary>' + (n === 1 ? 'Ver a pessoa' : 'Ver as ' + n + ' pessoas') + '</summary><div class="pnl-aa-nomes" tabindex="0" role="region" aria-label="' + esc(l.rot) + '">' + miolo + '</div>' + (n !== l.agora ? '<p class="pnl-nota">A lista guardada tem ' + n + (n === 1 ? ' nome' : ' nomes') + '; o número da linha é ' + l.agora + '.</p>' : '') + '</details>';
  }
  function difTxt(l) { var d = l.agora - l.antes; return d ? (d > 0 ? '+' : '−') + Math.abs(d) : 'não mudou'; }
  /* 13/12/2026 (pedido da dona): situação de hoje por público (técnicos, gestores, assessores, diretores) — cada pessoa uma
     vez, a soma é o público do grupo. A barra usa os mesmos quatro segmentos e cores da barra de situações do painel; embaixo,
     o detalhe completo em texto (a leitura não depende só da cor). Tudo lido de r.lista (núcleo), nada recalculado. */
  var SIT_PUB_ORDEM = ['tecnicos', 'gestores', 'assessores', 'diretores'];
  var SIT_DET = [['realizou', 'Realizou'], ['inscrita', 'Já inscrita'], ['interessada', 'Interessada'], ['faltou', 'Faltou e não se inscreveu de novo'], ['sem-inscricao', 'Com cadastro, sem inscrição'], ['sem-cadastro', 'Sem cadastro'], ['nao-vai', 'Não vai fazer']];
  function situacaoPorPublico(r) {
    return SIT_PUB_ORDEM.map(function (g) {
      var c = { total: 0 }; SIT_DET.forEach(function (s) { c[s[0]] = 0; });
      r.lista.forEach(function (p) { if (p.publico !== g) return; c.total++; c[p.situacao === 'realizou' ? 'realizou' : p.falta]++; });
      return { g: g, c: c };
    }).filter(function (x) { return x.c.total; });
  }
  function graficoSituacaoPublico(r) {
    var gs = situacaoPorPublico(r); if (!gs.length) return '';
    /* 13/12/2026 (pedido da dona): só neste gráfico, "faltou e não se inscreveu de novo", "com cadastro, sem inscrição" e
       "sem cadastro" viram uma situação só, "Não fez" (o Excel e o quadro "Quem está na planilha" mantêm o detalhe) */
    var segs = [['Realizou', function (c) { return c.realizou; }, COR.realizou], ['Já inscrita', function (c) { return c.inscrita; }, COR.inscrita],
      ['Interessada', function (c) { return c.interessada; }, COR.interessada],
      ['Não fez', function (c) { return c.faltou + c['sem-inscricao'] + c['sem-cadastro']; }, COR['sem-cadastro']], ['Não vai fazer', function (c) { return c['nao-vai']; }, '#8a94a8']];
    segs = segs.filter(function (s) { return gs.some(function (x) { return s[1](x.c); }); });   /* a legenda só traz o que aparece */
    return '<div class="pnl-sitpub" data-pnl="sit-publico"><h3>Situação de hoje, por público</h3><p class="pnl-nota">Cada pessoa uma vez: a soma de cada barra é o público daquele grupo.</p>' +
      gs.map(function (x) {
        var c = x.c, pctR = c.total ? Math.round(c.realizou / c.total * 1000) / 10 : 0;
        return '<div class="pnl-sitpub-l" data-pnl-sitpub="' + x.g + '"><div class="pnl-sitpub-cab"><b>' + esc(PUBS[x.g]) + '</b><span>' + c.total + (c.total === 1 ? ' pessoa' : ' pessoas') + ' · ' + String(pctR).replace('.', ',') + '% realizou</span></div>' +
          '<div class="pnl-barra" role="img" aria-label="' + esc(PUBS[x.g]) + ': ' + segs.map(function (s) { return s[0] + ' ' + s[1](c); }).join(', ') + '">' +
          segs.map(function (s) { var v = s[1](c); return v ? '<span title="' + esc(s[0] + ': ' + v) + '" style="width:' + (v / c.total * 100) + '%;background:' + s[2] + '"></span>' : ''; }).join('') + '</div>' +
          '<p class="pnl-sitpub-det">' + segs.filter(function (s) { return s[1](c); }).map(function (s) { return s[0] + ' <b>' + s[1](c) + '</b>'; }).join(' · ') + '</p></div>';
      }).join('') +
      '<div class="pnl-leg">' + segs.map(function (s) { return '<span><i style="background:' + s[2] + '"></i>' + s[0] + '</span>'; }).join('') + '</div></div>';
  }
  function publicoAntesAgora(r) {
    var tit = '<h2>Público: antes e agora</h2>';
    if (!podeExportar()) return '<article class="pnl-card">' + tit + '<p class="pnl-nota">Esta consulta é só da administração geral.</p></article>';
    carregarAntes();
    var a = st.antes;
    if (!a) return '<article class="pnl-card" data-pnl="antes-agora">' + tit + '<p class="loading-msg">Lendo o histórico…</p></article>';
    if (a.erro) return '<article class="pnl-card" data-pnl="antes-agora">' + tit + '<div class="pnl-alerta" role="alert">Não foi possível ler o histórico agora. Use "Atualizar dados".</div></article>';
    if (a.sem) return '<article class="pnl-card" data-pnl="antes-agora">' + tit + '<p class="pnl-nota">A composição do público ainda não foi configurada em ADMIN › Painel do Programa.</p></article>';
    var ls = linhasAntesAgora(r), d = new Date(a.em), dia = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(), c = r.composicao;
    return '<article class="pnl-card" data-pnl="antes-agora">' + tit + '<p class="pnl-nota">Antes = ' + dia + ', quando o público foi definido (base versão ' + a.versao + '). Agora = base versão ' + esc((st.base || {}).versao) + '.</p>' +
      '<div class="table-scroll-wrap"><table class="admin-table pnl-tabela pnl-aa"><thead><tr><th>O que</th><th class="pnl-n">Antes</th><th class="pnl-n">Agora</th><th>Mudança</th><th>Por quê</th></tr></thead><tbody>' +
      ls.map(function (l) {
        return '<tr data-pnl-aa="' + l.k + '"' + (l.sub ? ' class="pnl-aa-sub"' : l.forte ? ' class="pnl-aa-tot"' : '') + '><td data-label="O que">' + esc(l.rot) + '</td><td class="pnl-n" data-label="Antes">' + l.antes + '</td><td class="pnl-n" data-label="Agora"><b>' + l.agora + '</b></td><td data-label="Mudança"' + (l.agora !== l.antes ? ' class="pnl-aa-mudou"' : '') + '>' + difTxt(l) + '</td><td data-label="Por quê">' + esc(l.expl || '') + listaAA(l) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (c && !c.fecha ? '<p class="pnl-nota" data-pnl="aa-total">O total digitado em ADMIN › Painel do Programa é ' + c.total + '; a soma dá ' + c.soma + '. Corrija lá para o aviso do painel sair.</p>' : '') +
      graficoSituacaoPublico(r) +
      '<div class="pnl-exportar"><button type="button" class="btn btn--sm" data-pnl="aa-excel">Baixar em Excel</button><p class="pnl-nota" data-pnl="aa-msg" aria-live="polite"></p></div></article>';
  }
  function baixarAntesAgora() {
    var m = document.querySelector('[data-pnl="aa-msg"]'), r = st.r; if (!r || !st.antes || !st.antes.comp) return;
    carregarXlsx(function (falha) {
      if (falha) { if (m) m.textContent = 'Não foi possível carregar o gerador de planilhas. Recarregue a página.'; return; }
      try {
        var ls = linhasAntesAgora(r), nomes = function (k) { var l = ls.filter(function (x) { return x.k === k; })[0]; return (l && l.lista) || []; };
        gravarXlsx([{ nome: 'Antes e agora', cab: ['O que', 'Antes', 'Agora', 'Mudança', 'Por quê'], linhas: ls.map(function (l) { return [(l.sub ? '   ' : '') + l.rot, l.antes, l.agora, difTxt(l), l.expl || '']; }) },
          { nome: 'Base', cab: ['Nome', 'Gerência'], linhas: nomes('base').map(function (p) { return [p.nome, p.det]; }) },
          { nome: 'Fora do público', cab: ['Nome', 'Cargo ou situação', 'Grupo'], linhas: nomes('cargo').map(function (p) { return [p.nome, p.det, 'Cargo não compatível']; }).concat(nomes('inativas').map(function (p) { return [p.nome, p.det, 'Situação não ativa']; })) },
          { nome: 'Não vão fazer', cab: ['Nome', 'Gerência'], linhas: nomes('nao-vai').map(function (p) { return [p.nome, p.det]; }) },
          { nome: 'Situação por público', cab: ['Público', 'Total'].concat(SIT_DET.map(function (s) { return s[1]; })), linhas: situacaoPorPublico(r).map(function (x) { return [PUBS[x.g], x.c.total].concat(SIT_DET.map(function (s) { return x.c[s[0]]; })); }) }], 'publico-antes-e-agora-' + r.hoje + '.xlsx');
        if (m) m.textContent = 'Arquivo gerado.';
      } catch (e) { if (m) m.textContent = 'Não foi possível gerar o arquivo.'; }
    });
  }

  /* ---------- CONFLITOS (decisão da dona, 02/12/2026) ----------
     O núcleo lista as situações que se contradizem ou pedem decisão (r.conflitos, com id fixo); a administração geral marca
     cada uma como "Tratado" (nota opcional) ou "Vai ficar assim" (nota obrigatória) em programa-conflitos/<id>, com
     registro em programa-config-auditoria; "Reabrir" apaga a marcação (e também fica na auditoria). As marcações são lidas
     só para o admin geral (convidados não leem o nó) e uma vez por leitura do painel. */
  var TIPOS_CONFLITO = [
    ['fora-da-base', 'Inscritas fora da base', 'Ocupam uma turma do programa, mas o e-mail não está na planilha da base oficial: não contam na meta. Confira se deveriam estar na base (importar versão nova) ou se ficam de fora.'],
    ['outro-email', 'Mesma pessoa com outro e-mail', 'O nome do cadastro é igual ao de alguém da planilha, mas o e-mail é diferente: o que ela faz por esse cadastro não conta. Confira se é a mesma pessoa e corrija o e-mail em ADMIN › Cadastrados.'],
    ['area-diferente', 'Área diferente da planilha', 'A área do cadastro não é a gerência nem a diretoria da planilha (o painel usa a da planilha). Corrija em ADMIN › Cadastrados ou importe a planilha corrigida.'],
    ['nome-diferente', 'Nome diferente da planilha', 'O e-mail é o mesmo, mas o nome está escrito de outro jeito. Não muda as contas. Corrija em ADMIN › Cadastrados ou importe a planilha corrigida.'],
    ['facilitador-inscrito', 'Facilitadores inscritos em turma', 'Estão na lista de facilitadores (fora do público) e também ocupam uma turma. A inscrição não conta para nada no painel.'],
    ['nao-vai-inscrita', '"Não vai fazer" e inscritas', 'Indicadas como "não vai fazer", mas inscritas numa turma: retire a indicação (se vai fazer) ou a inscrição (se não vai).'],
    ['turma-cancelada', 'Em turma cancelada', 'Continuam inscritas ou interessadas numa turma que foi cancelada. O cancelamento guarda o registro e o painel não o conta: mova a pessoa para outra turma ou retire-a, conforme o caso.'],
    ['nao-vai-fez', '"Não vai fazer" e já fizeram', 'Indicadas como "não vai fazer", mas já realizaram (contam como realizou). Retire a indicação para limpar a lista.']
  ];
  var ROT_CONFLITO = {}; TIPOS_CONFLITO.forEach(function (x) { ROT_CONFLITO[x[0]] = x[1]; });
  var ESTADO_CONFLITO = { tratado: 'Tratado', aceito: 'Vai ficar assim' };
  var chaveConflito = function (id) { return String(id).replace(/[.#$\[\]\/]/g, '_'); };
  function carregarMarcasConflitos(forcar) {
    if (!podeExportar() || (st.marcas !== undefined && !forcar)) return;
    if (!forcar) st.marcas = null;
    firebase.database().ref(cam('conflitos')).once('value').then(function (s) { st.marcas = s.val() || {}; st.marcasErro = false; render(); },
      function () { st.marcas = {}; st.marcasErro = true; render(); });
  }
  function conflitosAbertos(r) { return (r && r.conflitos || []).filter(function (c) { return !(st.marcas || {})[chaveConflito(c.id)]; }); }
  function rotuloConflitosAbertos(r) { if (!podeExportar() || !st.marcas || !r || !r.conflitos) return ''; var n = conflitosAbertos(r).length; return n ? ' (' + n + ' em aberto)' : ''; }
  function conflitos(r) {
    if (!podeExportar()) return '<article class="pnl-card"><h2>Conflitos</h2><p class="pnl-nota">Os conflitos são só da administração geral.</p></article>';
    carregarMarcasConflitos();
    if (!st.marcas) return '<article class="pnl-card" data-pnl="conflitos"><h2>Conflitos</h2><p class="loading-msg">Lendo as marcações…</p></article>';
    var todos = r.conflitos || [], marcas = st.marcas, filtro = st.cfFiltro === 'todos' ? 'todos' : 'aberto';
    var abertos = todos.filter(function (c) { return !marcas[chaveConflito(c.id)]; }).length;
    var h = '<article class="pnl-card" data-pnl="conflitos"><h2>Conflitos <span class="admin-badge" data-pnl="conflitos-abertos">' + abertos + ' em aberto</span></h2>' +
      '<p class="pnl-nota">Situações em que os dados se contradizem ou pedem uma decisão. Marque cada uma como <b>Tratado</b> ou <b>Vai ficar assim</b> (com o porquê). As marcações ficam registradas na auditoria do Painel; nada aqui muda as contas.</p>' +
      (st.marcasErro ? '<div class="pnl-alerta" role="alert">Não foi possível ler as marcações agora: todos aparecem como em aberto. Use "Atualizar dados".</div>' : '') +
      '<div class="pnl-seg" role="group" aria-label="Mostrar">' + [['aberto', 'Em aberto (' + abertos + ')'], ['todos', 'Todos (' + todos.length + ')']].map(function (o) {
        return '<button type="button" data-pnl-cf-filtro="' + o[0] + '" aria-pressed="' + (filtro === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
    var algum = false;
    TIPOS_CONFLITO.forEach(function (tp) {
      var lista = todos.filter(function (c) { return c.tipo === tp[0] && (filtro === 'todos' || !marcas[chaveConflito(c.id)]); });
      if (!lista.length) return;
      algum = true;
      h += '<section class="pnl-cf-grupo" data-pnl-cf-tipo="' + tp[0] + '"><h3>' + esc(tp[1]) + ' · ' + lista.length + '</h3><p class="pnl-nota">' + esc(tp[2]) + '</p><ul class="pnl-cf-lista">' + lista.map(function (c) {
        var m = marcas[chaveConflito(c.id)];
        return '<li class="pnl-cf-item' + (m ? ' pnl-cf-item--' + m.estado : '') + '" data-pnl-cf="' + esc(c.id) + '"><div class="pnl-cf-quem"><b>' + esc(c.nome) + '</b>' + (c.email ? ' <span class="pnl-cf-mail">' + esc(c.email) + '</span>' : '') +
          '<span class="pnl-cf-det">' + esc([c.turma, c.data ? brAno(c.data) : '', c.detalhe].filter(Boolean).join(' · ')) + '</span></div>' +
          '<div class="pnl-cf-estado">' + (m ? '<span class="pnl-cf-chip" data-pnl-cf-estado="' + esc(m.estado) + '">' + esc(ESTADO_CONFLITO[m.estado] || m.estado) + '</span> <span class="pnl-cf-por">' + esc(m.por || '') + (m.em ? ' · ' + new Date(m.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '') + '</span>' + (m.nota ? '<span class="pnl-cf-nota">' + esc(m.nota) + '</span>' : '') +
            ' <button type="button" class="btn btn--sm" data-pnl-cf-acao="reabrir">Reabrir</button>'
            : '<button type="button" class="btn btn--sm" data-pnl-cf-acao="tratado">Tratado</button> <button type="button" class="btn btn--sm" data-pnl-cf-acao="aceito">Vai ficar assim</button>') +
          '</div><div class="pnl-cf-form" hidden></div></li>';
      }).join('') + '</ul></section>';
    });
    if (!algum) h += '<p class="admin-empty" data-pnl="conflitos-vazio">' + (filtro === 'aberto' ? 'Nenhum conflito em aberto.' : 'Nenhum conflito.') + '</p>';
    return h + '</article>';
  }
  function gravarConflito(id, estado, nota, li) {
    var A = window.faAuth, s = A && A.getSession(), c = ((st.r && st.r.conflitos) || []).filter(function (x) { return x.id === id; })[0];
    var msgEl = li.querySelector('[data-pnl-cf-msg]');
    var falha = function (t) { if (msgEl) { msgEl.textContent = t; msgEl.className = 'pnla-msg pnla-msg--erro'; } };
    if (!s || !c) { falha('Não deu para gravar agora (sessão ou dado). Recarregue a página.'); return; }
    var k = chaveConflito(id), antes = (st.marcas || {})[k], upd = {}, TS = firebase.database.ServerValue.TIMESTAMP, por = String(s.email || '').toLowerCase();
    var resumo = String((ROT_CONFLITO[c.tipo] || c.tipo) + ': ' + c.nome + (c.turma ? ' · ' + c.turma : '')).slice(0, 300);
    upd[cam('conflitos') + '/' + k] = estado ? Object.assign({ estado: estado, em: TS, por: por, tipo: c.tipo, resumo: resumo }, nota ? { nota: String(nota).slice(0, 500) } : {}) : null;
    upd[cam('auditoria') + '/' + firebase.database().ref(cam('auditoria')).push().key] = { campo: 'conflito', antes: antes ? (ESTADO_CONFLITO[antes.estado] || antes.estado) + (antes.nota ? ' · ' + antes.nota : '') : 'em aberto',
      depois: estado ? ESTADO_CONFLITO[estado] + (nota ? ' · ' + String(nota).slice(0, 500) : '') : 'em aberto (reaberto)', motivo: resumo.slice(0, 500), em: TS, por: por };
    li.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    firebase.database().ref().update(upd, function (err) {
      if (err) { li.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); falha('Não foi possível gravar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.'); return; }
      if (estado) st.marcas[k] = { estado: estado, em: Date.now(), por: por, nota: nota || undefined }; else delete st.marcas[k];
      render();
    });
  }

  /* ---------- desenho ---------- */
  function render() {
    var el = $('painelConteudo'); if (!el) return;
    var A = window.faAuth, s = A && A.getSession();
    if (!s || !A.isPainelReady || !A.isPainelReady()) { el.innerHTML = '<p class="loading-msg">Verificando acesso…</p>'; return; }
    if (A.painelLeituraFalhou && A.painelLeituraFalhou() && !A.isAdmin(s.email)) { el.innerHTML = '<div class="pnl-alerta" role="alert">Não foi possível verificar seu acesso ao painel agora. Recarregue a página para tentar de novo.</div>'; return; }
    if (!A.podePainel()) { el.innerHTML = '<p class="loading-msg">Verificando acesso…</p>'; return; }
    var v = vista(), r = st.r;
    /* o título da visão executiva é o nome do programa; o principal, enquanto não for renomeado, segue "Programa Força Ágil" */
    var nomeP = nomePrograma(), titulo = v === 'executiva' ? (nomeP && !(pidAtual() === PR.PRINCIPAL && nomeP === PR.NOME_PADRAO) ? nomeP : 'Programa Força Ágil') : VISTAS[v];
    var h = cabecalho(titulo, v === 'executiva' ? 'Quanto realizamos, se chegaremos a 100% até o prazo, o que impede e o que decidir agora.' : '', v !== 'executiva');
    if (!r) h += st.erro ? '' : '<p class="loading-msg">Lendo os dados…</p>';
    else if (r.inconsistencias.length) h += '<div class="pnl-alerta" role="alert" data-pnl="inconsistencia"><b>Os números não fecharam</b> (' + esc(r.inconsistencias.join(', ')) + ') e não são exibidos. Use "Atualizar dados"; se continuar, avise a administração.</div>';
    else {
      if (r.pendencias.length) h += avisoPendencias(r);
      if (r.composicao && !r.composicao.fecha) h += '<div class="pnl-alerta" role="alert" data-pnl="composicao"><b>A conta do público não fecha.</b> Total configurado: ' + r.composicao.total + '. Situação não ativa ' + r.composicao.situacaoInativa + ' + cargo não compatível ' + r.composicao.cargoIncompativel + ' + base importada ' + r.composicao.base + (r.composicao.facilitadores ? ' (público ' + r.composicao.publico + ' + ' + r.composicao.facilitadores + ' facilitador' + (r.composicao.facilitadores === 1 ? '' : 'es') + ')' : '') + ' = ' + r.composicao.soma + ' (diferença de ' + Math.abs(r.composicao.diferenca) + ' pessoa' + (Math.abs(r.composicao.diferenca) === 1 ? '' : 's') + '). Confira a base importada e os parâmetros em ADMIN › Painel do Programa.</div>';
      if (r.N) h += ({ executiva: executiva, diretorias: diretorias, mobilizacao: mobilizacao, ausencias: ausencias, capacidade: capacidade, evolucao: evolucao, relatorio: relatorio, conflitos: conflitos, publico: publicoAntesAgora })[v](r);
    }
    el.innerHTML = h;
    medirMenu();
    aplicarFoco();
  }
  /* Os títulos das tabelas param logo abaixo do menu fixo, cuja altura muda com a largura da tela e com o zoom. */
  function medirMenu() {
    var el = $('painelConteudo'), nav = document.querySelector('.nav');
    if (el && nav && nav.offsetHeight) el.style.setProperty('--nav-h', nav.offsetHeight + 'px');
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var b = document.querySelector('[data-pnl-ajuda][aria-expanded="true"]'), lin = b && document.querySelector('[data-pnl-ajuda-de="' + b.getAttribute('data-pnl-ajuda') + '"]');
    if (!b) return;
    if (lin) lin.hidden = true;
    b.setAttribute('aria-expanded', 'false'); b.focus();
  });
  document.addEventListener('change', function (e) {
    var s = e.target.closest && e.target.closest('select[data-pnl="programa"]');
    if (s) trocarPrograma(s.value);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pnl="atualizar"]');
    if (b && $('page-painel') && !$('page-painel').hidden) { e.preventDefault(); atualizar(); return; }
    var sim = e.target.closest && e.target.closest('[data-pnl-sim]');
    if (sim) { var cal = sim.closest('[data-pnl="calendario"]'), sem = sim.getAttribute('data-pnl-sim') === 'sem'; if (cal) { cal.classList.toggle('pnl-cal--sem-sim', sem); cal.querySelectorAll('[data-pnl-sim]').forEach(function (b) { b.setAttribute('aria-pressed', (b.getAttribute('data-pnl-sim') === 'sem') === sem ? 'true' : 'false'); }); } return; }
    var aj = e.target.closest && e.target.closest('[data-pnl-ajuda], [data-pnl-ajuda-fecha]');
    if (aj) {
      e.preventDefault();
      var chave = aj.getAttribute('data-pnl-ajuda') || aj.getAttribute('data-pnl-ajuda-fecha'), abrir = aj.hasAttribute('data-pnl-ajuda') && aj.getAttribute('aria-expanded') !== 'true';
      document.querySelectorAll('[data-pnl-ajuda][aria-expanded="true"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); var lin = document.querySelector('[data-pnl-ajuda-de="' + b.getAttribute('data-pnl-ajuda') + '"]'); if (lin) lin.hidden = true; });
      var botao = document.querySelector('[data-pnl-ajuda="' + chave + '"]'), linha = document.querySelector('[data-pnl-ajuda-de="' + chave + '"]');
      if (abrir && linha) { linha.hidden = false; botao.setAttribute('aria-expanded', 'true'); } else if (!abrir && botao && aj !== botao) botao.focus();
      return;
    }
    var cff = e.target.closest && e.target.closest('[data-pnl-cf-filtro]');
    if (cff) { st.cfFiltro = cff.getAttribute('data-pnl-cf-filtro'); render(); return; }
    var cfa = e.target.closest && e.target.closest('[data-pnl-cf-acao], [data-pnl-cf-ok], [data-pnl-cf-cancelar]');
    if (cfa) {
      var li = cfa.closest('[data-pnl-cf]'), idc = li && li.getAttribute('data-pnl-cf'), form = li && li.querySelector('.pnl-cf-form');
      if (!li) return;
      if (cfa.hasAttribute('data-pnl-cf-cancelar')) { form.hidden = true; form.innerHTML = ''; return; }
      if (cfa.hasAttribute('data-pnl-cf-ok')) {
        var est = cfa.getAttribute('data-pnl-cf-ok'), nota = (form.querySelector('textarea').value || '').trim();
        if (est === 'aceito' && nota.length < 3) { var m = form.querySelector('[data-pnl-cf-msg]'); m.textContent = 'Escreva por que vai ficar assim.'; m.className = 'pnla-msg pnla-msg--erro'; return; }
        gravarConflito(idc, est, nota, li); return;
      }
      var acao = cfa.getAttribute('data-pnl-cf-acao');
      if (acao === 'reabrir') { gravarConflito(idc, null, '', li); return; }
      form.innerHTML = '<label class="pnl-cf-rot">' + (acao === 'aceito' ? 'Por que vai ficar assim? (obrigatório)' : 'Nota (opcional): o que foi feito') + '<textarea rows="2" maxlength="500"></textarea></label>' +
        '<button type="button" class="btn btn--primary btn--sm" data-pnl-cf-ok="' + acao + '">' + (acao === 'aceito' ? 'Confirmar: vai ficar assim' : 'Confirmar: tratado') + '</button> <button type="button" class="btn btn--sm" data-pnl-cf-cancelar>Cancelar</button> <span class="pnla-msg" data-pnl-cf-msg role="status"></span>';
      form.hidden = false; form.querySelector('textarea').focus();
      return;
    }
    var gv = e.target.closest && e.target.closest('[data-pnl-gap-ver]');
    if (gv) {
      /* um número aberto por diretoria: tocar no aberto fecha; tocar noutro troca a lista */
      var lin = gv.closest('.pnl-gaps-lin'), caixa = lin && lin.querySelector('[data-pnl-gap-nomes-de]'), par = gv.getAttribute('data-pnl-gap-ver').split('|'), abrirG = gv.getAttribute('aria-expanded') !== 'true';
      if (!caixa) return;
      lin.querySelectorAll('[data-pnl-gap-ver]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      if (abrirG) { caixa.innerHTML = nomesDoGap(par[0], par[1]); caixa.hidden = false; gv.setAttribute('aria-expanded', 'true'); } else { caixa.hidden = true; caixa.innerHTML = ''; }
      return;
    }
    var ab = e.target.closest && e.target.closest('[data-pnl-abrir]');
    if (ab) {
      var aberto = ab.getAttribute('aria-expanded') !== 'true', di = ab.getAttribute('data-pnl-abrir'); ab.setAttribute('aria-expanded', aberto ? 'true' : 'false'); ab.firstChild.textContent = aberto ? '▾' : '▸';
      document.querySelectorAll('[data-pnl-ger="' + di + '"]').forEach(function (tr) { tr.hidden = !aberto; });
      /* fechar a diretoria fecha também os nomes abertos das gerências dela */
      if (!aberto) { document.querySelectorAll('[data-pnl-nomes-dir="' + di + '"]').forEach(function (tr) { tr.hidden = true; }); document.querySelectorAll('[data-pnl-ger="' + di + '"] [data-pnl-nomes]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); b.firstChild.textContent = '▸'; }); }
      return;
    }
    var nb = e.target.closest && e.target.closest('[data-pnl-nomes]');
    if (nb) { var ab2 = nb.getAttribute('aria-expanded') !== 'true', lin = document.querySelector('[data-pnl-nomes-de="' + nb.getAttribute('data-pnl-nomes') + '"]'); nb.setAttribute('aria-expanded', ab2 ? 'true' : 'false'); nb.firstChild.textContent = ab2 ? '▾' : '▸'; if (lin) lin.hidden = !ab2; return; }
    var fb = e.target.closest && e.target.closest('[data-pnl-lista-ver]');
    if (fb) { var abF = fb.getAttribute('aria-expanded') !== 'true', lf = document.querySelector('[data-pnl-lista="' + fb.getAttribute('data-pnl-lista-ver') + '"]'); fb.setAttribute('aria-expanded', abF ? 'true' : 'false'); if (lf) lf.hidden = !abF; return; }
    var vp = e.target.closest && e.target.closest('[data-pnl-ver]');
    if (vp) {
      /* um cartão aberto por vez: abrir outro troca a lista; tocar no aberto fecha */
      var painel = document.querySelector('[data-pnl="mob-lista"]'), abrir = vp.getAttribute('aria-expanded') !== 'true';
      document.querySelectorAll('[data-pnl-ver]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); b.lastChild.textContent = '▸'; });
      if (!painel) return;
      if (!abrir) { painel.hidden = true; painel.innerHTML = ''; return; }
      vp.setAttribute('aria-expanded', 'true'); vp.lastChild.textContent = '▾';
      painel.innerHTML = listaMob(vp.getAttribute('data-pnl-ver')); painel.hidden = false;
      if (painel.scrollIntoView) painel.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    var pb = e.target.closest && e.target.closest('[data-pnl-pub]');
    if (pb) { st.pub = pb.getAttribute('data-pnl-pub'); render(); return; }
    var md = e.target.closest && e.target.closest('[data-pnl-modo]');
    if (md) {
      st.modo = md.getAttribute('data-pnl-modo') === 'cob' ? 'cob' : 'gap'; render();
      var nb = document.querySelector('[data-pnl-modo="' + st.modo + '"]'); if (nb) nb.focus({ preventScroll: true });
      return;
    }
    var rs = e.target.closest && e.target.closest('[data-pnl-rel-sit]');
    if (rs) { relTrocarSituacao(rs.getAttribute('data-pnl-rel-sit')); relRedesenhar('[data-pnl-rel-sit="' + rs.getAttribute('data-pnl-rel-sit') + '"]'); return; }
    var rt = e.target.closest && e.target.closest('[data-pnl-rel-todos]');
    if (rt) { st.rel.ev = rt.getAttribute('data-pnl-rel-todos') === 'sim' ? null : []; relRedesenhar('[data-pnl-rel-todos="' + rt.getAttribute('data-pnl-rel-todos') + '"]'); return; }
    var rx = e.target.closest && e.target.closest('[data-pnl="rel-exportar"]');
    if (rx) { e.preventDefault(); exportarRelatorio(rx); return; }
    if (e.target.closest && e.target.closest('[data-pnl="aa-excel"]')) { baixarAntesAgora(); return; }
    var ex = e.target.closest && e.target.closest('[data-pnl="exportar"]');
    if (ex) { e.preventDefault(); exportar(ex); return; }
    var a = e.target.closest && e.target.closest('[data-pnl-admin]');
    if (a) { e.preventDefault(); location.hash = '#admin'; setTimeout(function () { var t = document.querySelector('.admin-tab-btn[data-panel="adminPanelPainelPrograma"]'); if (t) t.click(); }, 300); }
  });
  /* Relatório de pessoas: marcar ou desmarcar um evento refaz a situação de todos (só nos eventos marcados). */
  document.addEventListener('change', function (e) {
    var cb = e.target.closest && e.target.closest('[data-pnl-rel-ev]'); if (!cb || !st.r) return;
    var marcados = []; document.querySelectorAll('[data-pnl-rel-ev]').forEach(function (x) { if (x.checked) marcados.push(x.getAttribute('data-pnl-rel-ev')); });
    st.rel.ev = marcados.length === st.r.eventosPrograma.length ? null : marcados;
    relRedesenhar('[data-pnl-rel-ev="' + cb.getAttribute('data-pnl-rel-ev') + '"]');
  });
  /* Filtro Diretoria da lista de pessoas da Mobilização: mostra só o grupo escolhido (vazio = todos). */
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-pnl-mob-dir]'); if (!sel) return;
    document.querySelectorAll('[data-pnl-mob-grupo]').forEach(function (g) { g.hidden = !!sel.value && g.getAttribute('data-pnl-mob-grupo') !== sel.value; });
  });
  /* Filtros da tabela Turmas do programa: só escondem linhas (os números do painel não mudam). */
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-pnl-filtro]'); if (!sel) return;
    var card = sel.closest('[data-pnl="turmas-programa"]'); if (!card) return;
    var f = {}; card.querySelectorAll('[data-pnl-filtro]').forEach(function (x) { if (x.value) f[x.getAttribute('data-pnl-filtro')] = x.value; });
    var linhas = card.querySelectorAll('tbody tr'), vis = 0;
    linhas.forEach(function (tr) { var ok = Object.keys(f).every(function (k) { return tr.getAttribute('data-' + k) === f[k]; }); tr.hidden = !ok; if (ok) vis++; });
    var c = card.querySelector('[data-pnl="turmas-contagem"]'); if (c) c.textContent = vis + ' de ' + linhas.length + ' turmas';
  });
  window.addEventListener('resize', medirMenu);
  window.addEventListener('hashchange', function () { if (/^#painel/.test(location.hash)) { st.focoAplicado = null; window.scrollTo(0, 0); render(); } });
  /* A primeira leitura sai assim que o acesso está decidido — a sessão, a lista de admins e o registro de convidado chegam
     em qualquer ordem (no celular, em segundos), então qualquer um dos três sinais tenta de novo. */
  function primeiraLeitura() {
    if (!/^#painel/.test(location.hash)) return;
    render();
    var A = window.faAuth;
    if (!st.r && !st.carregando && !st.erro && A && A.getSession() && A.isPainelReady && A.isPainelReady() && A.podePainel()) atualizar();
  }
  ['fa-painel-ready', 'fa-admin-ready', 'fa-auth-ready', 'fa-auth-change'].forEach(function (ev) { window.addEventListener(ev, primeiraLeitura); });

  function init() { primeiraLeitura(); }
  if (window.faRouter && window.faRouter.onPageInit) window.faRouter.onPageInit('painel', init);
  window.faPainelPrograma = { atualizar: atualizar, _estado: function () { return st; }, _escalaGap: escalaGap, _evolucao: evolucao, _regua: regua, _planilha: function (pub) { return st.r ? planilhaExportacao(st.r, pub) : null; }, _relatorio: function () { return st.r ? planilhaRelatorio(st.r) : null; } };
})();
