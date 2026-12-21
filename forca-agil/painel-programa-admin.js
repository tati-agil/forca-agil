/* ============================================================
   Força Ágil — ADMIN › PAINEL DO PROGRAMA
   Cinco seções, todas de edição de verdade para quem vê a aba (qualquer admin geral) — as mesmas pessoas que as regras do
   banco deixam gravar (fa-painel-convidados, programa-config, programa-calendario, programa-publico-alvo,
   programa-config-auditoria; teste-rules-programa-painel.js):
     1. Convidados: quem vê o painel além do admin geral (só consulta).
     2. Configuração: data-limite, eventos do programa, facilitadores fora do público, antecedência, limites de turmas
        simultâneas — cada alteração vai para a auditoria (só acréscimo).
     3. Dias sem expediente: o calendário útil do painel.
     4. Base oficial: importação da planilha com PRÉVIA e confirmação; cada importação é uma versão nova (a anterior fica).
     5. Não vão fazer: pessoas da base que não vão fazer o programa e o motivo (programa-nao-participa, só a marca, que o
        painel lê; programa-nao-participa-detalhe, motivo e data de volta, só do admin geral).
   Toda gravação confere o erro do Firebase e mostra o resultado; nada fecha como se tivesse dado certo.
   ============================================================ */
(function () {
  'use strict';
  var NUC = window.faProgramaCobertura;
  /* VÁRIOS PROGRAMAS (20/12/2026): tudo aqui vale para o programa escolhido no topo da aba (lembrado neste navegador,
     o mesmo do Painel). O programa principal continua nos nós de sempre; os outros, em programas-dados/<id> — quem sabe
     disso é programas.js. Os dias sem expediente valem para todos os programas. */
  var PR = window.faProgramas;
  var pid = PR.escolhido();
  function cam(p) { return PR.caminho(pid, p); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sessao() { return window.faAuth && window.faAuth.getSession(); }
  function eu() { var s = sessao(); return s ? String(s.email || '').toLowerCase() : ''; }
  function db() { return firebase.database(); }
  function TS() { return firebase.database.ServerValue.TIMESTAMP; }
  function brAno(iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function quando(ms) { if (!ms) return '—'; var d = new Date(ms); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function msg(el, texto, erro) { if (!el) return; el.textContent = texto; el.className = 'pnla-msg' + (erro ? ' pnla-msg--erro' : ' pnla-msg--ok'); el.setAttribute('role', erro ? 'alert' : 'status'); }
  function auditoria(campo, antes, depois, motivo) {
    var r = { campo: campo, antes: String(antes == null ? '' : antes).slice(0, 4000), depois: String(depois == null ? '' : depois).slice(0, 4000), em: TS(), por: eu() };
    if (motivo) r.motivo = String(motivo).slice(0, 500);
    return r;
  }
  function chaveAud() { return db().ref(cam('auditoria')).push().key; }

  function init() {
    var c = $('adminPainelPrograma'); if (!c) return;
    c.innerHTML = '<p class="loading-msg">Carregando os programas…</p>';
    PR.listar().then(function (lista) {
      if (!lista.some(function (p) { return p.id === pid; })) pid = PR.PRINCIPAL;
      desenharAba(c, lista);
    }, function () { pid = PR.PRINCIPAL; desenharAba(c, [{ id: PR.PRINCIPAL, nome: PR.NOME_PADRAO }]); });
  }
  var _listaAtual = [];
  function desenharAba(c, lista) {
    _listaAtual = lista;
    var atual = lista.filter(function (p) { return p.id === pid; })[0] || lista[0];
    c.innerHTML =
      '<section class="pnla-secao pnla-programas" id="pnlaProgramas"><h4>Programa</h4>' +
        '<div class="admin-colab-row"><label class="pnla-campo"><span>Programa em edição</span><select id="pnlaProgSel" class="avp-select">' +
          lista.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === pid ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label></div>' +
        '<p class="pnla-ajuda">Tudo abaixo — convidados, configuração (eventos, prazo, capacidade), base oficial, "não vão fazer" e auditoria — vale só para o programa escolhido. Os dias sem expediente valem para todos. Um mesmo evento pode estar em mais de um programa.</p>' +
        '<div class="admin-colab-form"><div class="admin-colab-row"><input id="pnlaProgNome" type="text" maxlength="120" placeholder="Nome" aria-label="Nome do programa" value="' + esc(atual.nome) + '" />' +
          '<button type="button" class="btn" id="pnlaProgRenomear">Renomear</button></div>' +
          '<div class="admin-colab-row"><input id="pnlaProgNovo" type="text" maxlength="120" placeholder="Nome do novo programa" aria-label="Nome do novo programa" />' +
          '<button type="button" class="btn btn--primary" id="pnlaProgCriar">Criar programa</button></div><p id="pnlaProgMsg" class="pnla-msg"></p></div></section>' +
      '<section class="pnla-secao" id="pnlaQuadro"><h4>Programas e eventos</h4><p class="loading-msg">Carregando…</p></section>' +
      '<p class="admin-empty pnla-intro">O Painel do Programa (menu <b>Painel</b>) mostra cobertura, capacidade e viabilidade da meta. Só o admin geral e os convidados abaixo o veem. Os números são calculados na hora a partir das turmas, inscrições e presenças do site — aqui ficam só os parâmetros e a base oficial.</p>' +
      '<section class="pnla-secao" id="pnlaConvidados"><h4>Convidados</h4><p class="loading-msg">Carregando…</p></section>' +
      '<section class="pnla-secao" id="pnlaConfig"><h4>Configuração do programa</h4><p class="loading-msg">Carregando…</p></section>' +
      '<section class="pnla-secao" id="pnlaCalendario"><h4>Dias sem expediente</h4><p class="loading-msg">Carregando…</p></section>' +
      '<section class="pnla-secao" id="pnlaNaoVao"><h4>Não vão fazer</h4><p class="loading-msg">Carregando…</p></section>' +
      '<section class="pnla-secao" id="pnlaBase"><h4>Base oficial do público-alvo</h4><p class="loading-msg">Carregando…</p></section>';
    convidados(); configuracao(); calendario(); naoVao(); base(); quadro(lista);
    $('pnlaProgSel').addEventListener('change', function () { pid = this.value; PR.escolher(pid); desenharAba(c, lista); });
    $('pnlaProgRenomear').addEventListener('click', function () {
      var nome = String($('pnlaProgNome').value || '').trim(), m = $('pnlaProgMsg');
      if (!nome) { msg(m, 'Escreva o nome.', true); return; }
      if (nome === atual.nome) { msg(m, 'O nome não mudou.'); return; }
      var upd = {}; upd['programas/' + pid] = { nome: nome.slice(0, 120), ordem: atual.ordem || 0, em: TS(), por: eu() };
      upd[cam('auditoria') + '/' + chaveAud()] = auditoria('programa-nome', atual.nome, nome);
      db().ref().update(upd, function (err) { if (err) { msg(m, 'Não foi possível renomear (' + (err.code || err.message) + '). Nada foi gravado.', true); return; } init(); });
    });
    $('pnlaProgCriar').addEventListener('click', function () {
      var nome = String($('pnlaProgNovo').value || '').trim(), m = $('pnlaProgMsg'), btn = this;
      if (!nome) { msg(m, 'Escreva o nome do novo programa.', true); return; }
      if (lista.some(function (p) { return p.nome.toLowerCase() === nome.toLowerCase(); })) { msg(m, 'Já existe um programa com esse nome.', true); return; }
      var ja = {}; lista.forEach(function (p) { ja[p.id] = true; });
      var id = PR.idParaNome(nome, ja);
      btn.disabled = true;
      db().ref('programas/' + id).set({ nome: nome.slice(0, 120), ordem: lista.length, em: TS(), por: eu() }, function (err) {
        btn.disabled = false;
        if (err) { msg(m, 'Não foi possível criar (' + (err.code || err.message) + '). Nada foi gravado.', true); return; }
        pid = id; PR.escolher(id); init();
        setTimeout(function () { msg($('pnlaProgMsg'), 'Programa "' + nome + '" criado. Configure os eventos, a data-limite e a base abaixo.'); }, 300);
      });
    });
  }

  /* QUADRO "PROGRAMAS E EVENTOS" (21/12/2026, pedido da dona: "o que sei o que está ligado com o quê?"): só consulta —
     todos os eventos nas linhas, todos os programas nas colunas, ✔ onde o evento faz parte do programa; a última coluna
     diz em quantos programas o evento está (e destaca "nenhum"). Embaixo, de cada programa: convidados, pessoas na base
     vigente e "não vão fazer". Para mudar uma ligação: escolher o programa no seletor acima e marcar os eventos na
     Configuração — o botão "Editar" de cada coluna faz essa escolha. Leitura que falha diz que falhou. */
  function quadro(lista, aviso) {
    var el = $('pnlaQuadro'); if (!el) return;
    var conta = function (s) { return Object.keys(s.val() || {}).length; };
    var porPrograma = lista.map(function (p) {
      var c = function (peca) { return PR.caminho(p.id, peca); };
      return Promise.all([
        db().ref(c('config') + '/eventos').once('value').then(function (s) { return s.val() || {}; }),
        db().ref(c('convidados')).once('value').then(conta),
        db().ref(c('nao-participa')).once('value').then(conta),
        db().ref(c('publico-alvo') + '/vigente').once('value').then(function (s) {
          var v = s.val(); if (!v) return null;
          return db().ref(c('publico-alvo') + '/versoes/' + v + '/total').once('value').then(function (t) { return t.val(); });
        })
      ]).then(function (r) { return { id: p.id, nome: p.nome, eventos: r[0], conv: r[1], nao: r[2], base: r[3] }; });
    });
    Promise.all([db().ref('eventos').once('value').then(function (s) { return s.val() || {}; }), Promise.all(porPrograma)]).then(function (r) {
      var eventos = r[0], progs = r[1];
      var evs = Object.keys(eventos).sort(function (a, b) { return ((eventos[a].order || 0) - (eventos[b].order || 0)) || String(eventos[a].nome || a).localeCompare(String(eventos[b].nome || b), 'pt'); });
      var nenhum = 0, emTexto = function (n) { return n ? (n === 1 ? '1 programa' : n + ' programas') : 'nenhum programa'; };
      var linhas = evs.map(function (k) {
        var em = progs.filter(function (p) { return !!p.eventos[k]; }).length; if (!em) nenhum++;
        return '<tr data-quadro-ev="' + esc(k) + '"><td>' + esc(eventos[k].nome || k) + '</td>' + progs.map(function (p) {
          return '<td class="pnla-quadro-cel"><label class="pnla-quadro-marca"><input type="checkbox" data-quadro-liga="' + esc(p.id) + '" data-quadro-evento="' + esc(k) + '"' + (p.eventos[k] ? ' checked' : '') +
            ' aria-label="' + esc((eventos[k].nome || k) + ' faz parte de ' + p.nome) + '" /></label></td>'; }).join('') +
          '<td class="pnla-quadro-em' + (em ? '' : ' pnla-quadro-em--nenhum') + '" data-quadro-em>' + emTexto(em) + '</td></tr>';
      }).join('');
      /* cada total leva à lista com os nomes, no programa daquela coluna (21/12/2026: "só conta, mas não tem como chegar a quais?") */
      var rodape = function (rot, secao, f) { return '<tr class="pnla-quadro-total"><td>' + rot + '</td>' + progs.map(function (p) {
        var v = f(p);
        return '<td class="pnla-quadro-cel">' + (typeof v === 'number' && v > 0 ? '<button type="button" class="pnla-quadro-ir" data-quadro-ir="' + esc(p.id) + '" data-quadro-secao="' + secao + '" title="Ver quais (' + esc(p.nome) + ')">' + v + '</button>' : v) + '</td>'; }).join('') + '<td></td></tr>'; };
      el.innerHTML = '<h4>Programas e eventos</h4><p class="pnla-ajuda">O que está ligado a quê, de uma vez — e onde se muda: marque ou desmarque a caixa do evento na coluna de cada programa e toque em <b>Salvar ligações</b> (cada programa alterado ganha o registro no histórico dele). ' +
        (nenhum ? '<b>' + (nenhum === 1 ? '1 evento não está' : nenhum + ' eventos não estão') + ' em nenhum programa</b> (não contam em nenhum Painel e não barram ninguém por "não vai fazer"). ' : '') +
        'Um evento pode estar em mais de um programa ou em nenhum. Toque num número embaixo para ver quais são.</p>' +
        '<div class="table-scroll-wrap"><table class="admin-table pnla-quadro" data-pnla="quadro"><thead><tr><th>Evento</th>' +
        progs.map(function (p) { return '<th class="pnla-quadro-cel"><span class="pnla-quadro-prog">' + esc(p.nome) + '</span>' + (p.id === pid ? '<span class="pnla-quadro-atual">em edição</span>' : '<button type="button" class="pnla-quadro-editar" data-quadro-editar="' + esc(p.id) + '">Editar</button>') + '</th>'; }).join('') +
        '<th>Em quantos</th></tr></thead><tbody>' + (linhas || '<tr><td colspan="' + (progs.length + 2) + '" class="admin-empty">Nenhum evento cadastrado.</td></tr>') +
        rodape('Eventos no programa', 'pnlaConfig', function (p) { return Object.keys(p.eventos).filter(function (k) { return eventos[k]; }).length; }) +
        rodape('Convidados', 'pnlaConvidados', function (p) { return p.conv; }) +
        rodape('Pessoas na base oficial', 'pnlaBase', function (p) { return p.base == null ? '<span class="pnla-quadro-nao">sem base</span>' : p.base; }) +
        rodape('Não vão fazer', 'pnlaNaoVao', function (p) { return p.nao; }) +
        '</tbody></table></div>' +
        '<div class="admin-colab-row pnla-quadro-acoes"><button type="button" class="btn btn--primary" id="pnlaQuadroSalvar" disabled>Salvar ligações</button>' +
        '<button type="button" class="btn" id="pnlaQuadroDescartar" disabled>Descartar</button></div><p id="pnlaQuadroMsg" class="pnla-msg"></p>';
      if (aviso) msg($('pnlaQuadroMsg'), aviso);
      /* EDIÇÃO DAS LIGAÇÕES (21/12/2026, decisão da dona: "no quadro"): o quadro é o lugar de marcar a quais programas cada
         evento pertence. Grava só <config>/eventos/<evento> (true ou apagado) de cada programa alterado, com atualizadoEm/Por
         e um registro "eventos" (antes → depois) na auditoria DELE — as mesmas regras que deixam o admin geral salvar a
         Configuração (programa-config e programas-dados/<id>/config). Nada é gravado até "Salvar ligações". */
      var mudancas = function () {
        var m = {};
        el.querySelectorAll('[data-quadro-liga]').forEach(function (c) {
          var pid2 = c.getAttribute('data-quadro-liga'), ev = c.getAttribute('data-quadro-evento'), prog = progs.filter(function (x) { return x.id === pid2; })[0];
          if (!!(prog && prog.eventos[ev]) !== c.checked) (m[pid2] = m[pid2] || {})[ev] = c.checked;
        });
        return m;
      };
      var atualizarEstado = function () {
        el.querySelectorAll('tr[data-quadro-ev]').forEach(function (tr) {
          var n = tr.querySelectorAll('[data-quadro-liga]:checked').length, td = tr.querySelector('[data-quadro-em]');
          td.textContent = emTexto(n); td.classList.toggle('pnla-quadro-em--nenhum', !n);
        });
        var m = mudancas(), qtd = Object.keys(m).reduce(function (s2, k) { return s2 + Object.keys(m[k]).length; }, 0);
        $('pnlaQuadroSalvar').disabled = !qtd; $('pnlaQuadroDescartar').disabled = !qtd;
        msg($('pnlaQuadroMsg'), qtd ? (qtd === 1 ? '1 ligação alterada, ainda não salva.' : qtd + ' ligações alteradas, ainda não salvas.') : '');
      };
      el.querySelectorAll('[data-quadro-liga]').forEach(function (c) { c.addEventListener('change', atualizarEstado); });
      $('pnlaQuadroDescartar').addEventListener('click', function () { quadro(lista); });
      $('pnlaQuadroSalvar').addEventListener('click', function () {
        var m = mudancas(), b = this, upd = {};
        Object.keys(m).forEach(function (pid2) {
          var prog = progs.filter(function (x) { return x.id === pid2; })[0], c = PR.caminho(pid2, 'config'), aud = PR.caminho(pid2, 'auditoria');
          var antes = {}; Object.keys(prog.eventos).forEach(function (k) { if (prog.eventos[k]) antes[k] = true; });
          var depois = JSON.parse(JSON.stringify(antes));
          Object.keys(m[pid2]).forEach(function (ev) { upd[c + '/eventos/' + ev] = m[pid2][ev] ? true : null; if (m[pid2][ev]) depois[ev] = true; else delete depois[ev]; });
          upd[c + '/atualizadoEm'] = TS(); upd[c + '/atualizadoPor'] = eu();
          upd[aud + '/' + db().ref(aud).push().key] = auditoria('eventos', JSON.stringify(antes), JSON.stringify(depois), 'Quadro "Programas e eventos"');
        });
        if (!Object.keys(upd).length) return;
        b.disabled = true; msg($('pnlaQuadroMsg'), 'Salvando…');
        db().ref().update(upd, function (err) {
          if (err) { b.disabled = false; msg($('pnlaQuadroMsg'), 'Não foi possível salvar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
          var n = Object.keys(m).length;
          configuracao();
          quadro(lista, 'Ligações salvas (' + (n === 1 ? '1 programa alterado' : n + ' programas alterados') + ', com registro no histórico). O Painel usa os eventos novos no próximo "Atualizar dados".');
        });
      });
      el.querySelectorAll('[data-quadro-ir]').forEach(function (b) {
        b.addEventListener('click', function () {
          var alvo = b.getAttribute('data-quadro-ir'), secao = b.getAttribute('data-quadro-secao'), sel = $('pnlaProgSel');
          if (alvo !== pid) { sel.value = alvo; sel.dispatchEvent(new Event('change')); }
          /* espera a aba terminar de carregar (até 8 s) para a rolagem não cair no lugar errado */
          var t0 = Date.now();
          (function ir() {
            var sec = $(secao); if (!sec) return;
            /* a aba INTEIRA: as seções acima, ao terminarem de carregar, crescem e empurrariam a lista para baixo */
            var carregando = ['pnlaQuadro', 'pnlaConvidados', 'pnlaConfig', 'pnlaCalendario', 'pnlaNaoVao', 'pnlaBase'].some(function (id) { var e = $(id); return e && e.querySelector(':scope > .loading-msg'); });
            if (carregando && Date.now() - t0 < 8000) { setTimeout(ir, 150); return; }
            sec.scrollIntoView({ block: 'start' });
            var foco = sec.querySelector('h4'); if (foco) { foco.setAttribute('tabindex', '-1'); foco.focus({ preventScroll: true }); }
          })();
        });
      });
      el.querySelectorAll('[data-quadro-editar]').forEach(function (b) {
        b.addEventListener('click', function () { var sel = $('pnlaProgSel'); sel.value = b.getAttribute('data-quadro-editar'); sel.dispatchEvent(new Event('change')); $('pnlaProgramas').scrollIntoView({ block: 'start' }); });
      });
    }, function (e) { el.innerHTML = '<h4>Programas e eventos</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível montar o quadro (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }

  /* Sugestões ao digitar no nome ou no e-mail: pessoas com conta no site (fa-users, já lido junto com os convidados),
     @previ.com.br e ainda não convidadas. Escolher uma preenche nome e e-mail; nada é gravado até "Incluir convidado". */
  function sugestoesConvidado(users, lista) {
    var ul = $('pnlaConvSug'), nomeIn = $('pnlaConvNome'), emailIn = $('pnlaConvEmail');
    if (!ul || !nomeIn || !emailIn) return;
    var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    var pessoas = Object.keys(users).map(function (k) { var u = users[k] || {}; return { k: k, nome: String(u.name || '').trim(), email: String(u.email || '').trim().toLowerCase() }; })
      .filter(function (p) { return /@previ\.com\.br$/.test(p.email) && !lista[p.k]; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt'); });
    var fechar = function () { ul.hidden = true; ul.innerHTML = ''; };
    var mostrar = function (txt) {
      var q = norm(txt).replace(/@previ\.com\.br$/, '').trim();
      if (q.length < 2) { fechar(); return; }
      var achados = pessoas.filter(function (p) { return norm(p.nome).indexOf(q) !== -1 || p.email.indexOf(q) !== -1; }).slice(0, 8);
      if (!achados.length) { ul.innerHTML = '<li class="pnla-sug-vazio">Ninguém cadastrado com esse nome ou e-mail (ou já é convidado).</li>'; ul.hidden = false; return; }
      ul.innerHTML = achados.map(function (p) { return '<li><button type="button" role="option" data-sug="' + esc(p.k) + '"><b>' + esc(p.nome || p.email) + '</b><span>' + esc(p.email) + '</span></button></li>'; }).join('');
      ul.hidden = false;
    };
    [nomeIn, emailIn].forEach(function (inp) {
      inp.setAttribute('autocomplete', 'off');
      inp.addEventListener('input', function () { mostrar(inp.value); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
    });
    ul.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-sug]'); if (!b) return;
      var p = pessoas.filter(function (x) { return x.k === b.getAttribute('data-sug'); })[0]; if (!p) return;
      nomeIn.value = p.nome; emailIn.value = p.email; fechar(); $('pnlaConvAdd').focus();
    });
    /* tocar fora fecha a lista (o clique numa sugestão chega antes, pelo listener acima) */
    document.addEventListener('click', function fora(e) {
      if (!document.body.contains(ul)) { document.removeEventListener('click', fora); return; }
      if (e.target !== nomeIn && e.target !== emailIn && !ul.contains(e.target)) fechar();
    });
  }

  /* ---------- 1. convidados ---------- */
  function convidados() {
    var el = $('pnlaConvidados');
    Promise.all([db().ref(cam('convidados')).once('value'), db().ref('fa-users').once('value')]).then(function (s) {
      var lista = s[0].val() || {}, users = s[1].val() || {};
      var ks = Object.keys(lista).sort(function (a, b) { return String(lista[a].name || '').localeCompare(String(lista[b].name || ''), 'pt'); });
      var h = '<h4>Convidados <span class="admin-badge">' + ks.length + '</span></h4><p class="pnla-ajuda">Convidado só consulta o painel: não vê o ADMIN e não grava nada. Precisa de conta no site com e-mail @previ.com.br. Como o cálculo acontece no navegador, ele recebe os dados de inscrição e presença necessários — inclua só pessoas de confiança.</p>';
      h += ks.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>E-mail</th><th>Conta no site</th><th>Incluído em</th><th></th></tr></thead><tbody>' + ks.map(function (k) {
        var p = lista[k];
        return '<tr data-conv="' + esc(k) + '"><td>' + esc(p.name) + '</td><td>' + esc(p.email) + '</td><td>' + (users[k] ? 'Sim' : '<span class="pnla-atencao">Ainda não</span>') + '</td><td>' + brAno(p.addedAt) + ' · ' + esc(p.addedBy || '') + '</td>' +
          '<td class="pnla-acoes"><button type="button" class="admin-del-btn" data-conv-rem="' + esc(k) + '">Remover</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Nenhum convidado. O admin geral já vê o painel.</p>';
      h += '<div class="admin-colab-form"><div class="admin-colab-row"><input id="pnlaConvNome" type="text" placeholder="Nome completo" aria-label="Nome do convidado" />' +
        '<input id="pnlaConvEmail" type="email" placeholder="e-mail @previ.com.br" aria-label="E-mail do convidado" /><button type="button" class="btn btn--primary" id="pnlaConvAdd">Incluir convidado</button></div>' +
        '<ul id="pnlaConvSug" class="pnla-sug" role="listbox" aria-label="Pessoas cadastradas" hidden></ul><p id="pnlaConvMsg" class="pnla-msg"></p></div>';
      el.innerHTML = h;
      if (window.faAuth && window.faAuth.autoPreviDominio) window.faAuth.autoPreviDominio($('pnlaConvEmail'));
      sugestoesConvidado(users, lista);
      $('pnlaConvAdd').addEventListener('click', function () {
        var nome = window.faTurmasUtil.nomePessoa($('pnlaConvNome').value), email = String($('pnlaConvEmail').value || '').trim().toLowerCase(), m = $('pnlaConvMsg');
        if (!nome || !email) { msg(m, 'Preencha nome e e-mail.', true); return; }
        if (!/^[^\s@]+@previ\.com\.br$/.test(email)) { msg(m, 'Use um e-mail @previ.com.br.', true); return; }
        var k = NUC.emailKey(email);
        if (lista[k]) { msg(m, 'Essa pessoa já é convidada.', true); return; }
        db().ref(cam('convidados') + '/' + k).set({ email: email, name: nome, addedAt: new Date().toISOString(), addedBy: eu() }, function (err) {
          if (err) { msg(m, 'Não foi possível incluir (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
          convidados(); setTimeout(function () { msg($('pnlaConvMsg'), nome + ' incluído(a). Ele(a) passa a ver o menu Painel no próximo acesso.'); }, 50);
        });
      });
      el.querySelectorAll('[data-conv-rem]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-conv-rem'), td = b.parentNode;
          td.innerHTML = '<span class="pnla-confirma">Remover o acesso ao painel?</span> <button type="button" class="admin-del-btn" data-sim>Confirmar remoção</button> <button type="button" class="btn btn--sm" data-nao>Cancelar</button>';
          td.querySelector('[data-nao]').addEventListener('click', convidados);
          td.querySelector('[data-sim]').addEventListener('click', function () {
            db().ref(cam('convidados') + '/' + k).remove(function (err) {
              if (err) { td.innerHTML = '<span class="pnla-msg pnla-msg--erro" role="alert">Não foi possível remover (' + esc(err.code || err.message) + ').</span>'; return; }
              convidados();
            });
          });
        });
      });
    }, function (e) { el.innerHTML = '<h4>Convidados</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar os convidados (' + esc(e && (e.code || e.message)) + '). Recarregue a página.</p>'; });
  }

  /* ---------- 2. configuração ---------- */
  function configuracao() {
    var el = $('pnlaConfig');
    Promise.all([db().ref(cam('config')).once('value'), db().ref('eventos').once('value'), db().ref(cam('publico-alvo') + '/vigente').once('value')]).then(function (s) {
      var cfg = s[0].val() || {}, eventos = s[1].val() || {}, vigente = s[2].val();
      return (vigente ? db().ref(cam('publico-alvo') + '/versoes/' + vigente + '/total').once('value').then(function (t) { return t.val(); }, function () { return null; }) : Promise.resolve(null)).then(function (totalBase) { desenharConfig(el, cfg, eventos, totalBase); });
    }, function (e) { el.innerHTML = '<h4>Configuração do programa</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar a configuração (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }
  function desenharConfig(el, cfg, eventos, totalBase) {
    (function () {
      var evs = Object.keys(eventos).sort(function (a, b) { return (eventos[a].order || 0) - (eventos[b].order || 0); });
      var lim = cfg.limiteParalelo || {}, comp = cfg.composicao || {};
      var facil = Object.keys(cfg.facilitadores || {}).map(function (k) { return cfg.facilitadores[k]; }).join('\n');
      var h = '<h4>Configuração do programa</h4>' + (cfg.atualizadoEm ? '<p class="pnla-ajuda">Última alteração: ' + quando(cfg.atualizadoEm) + ' · ' + esc(cfg.atualizadoPor || '') + '</p>' : '<p class="pnla-ajuda">Ainda não configurado: o painel avisa o que falta.</p>') +
        '<div class="pnla-campos">' +
        '<label class="pnla-campo"><span>Data-limite da meta</span><input type="date" id="pnlaPrazo" value="' + esc(cfg.prazo || '') + '" /><small>Até quando 100% do público precisa ter realizado. Turmas que terminam depois não contam na viabilidade.</small></label>' +
        '<label class="pnla-campo"><span>Antecedência mínima de turma nova (dias úteis)</span><input type="number" id="pnlaAntecedencia" min="0" max="60" step="1" value="' + esc(cfg.antecedenciaDiasUteis == null ? '' : cfg.antecedenciaDiasUteis) + '" /><small>Quantos dias úteis depois de hoje uma turma extra poderia começar (convocação e inscrição). 0 = a partir do próximo dia útil.</small></label>' +
        '<label class="pnla-campo"><span>Turmas simultâneas de técnicos (máximo)</span><input type="number" id="pnlaLimT" min="1" max="10" step="1" value="' + esc(lim.tecnicos || '') + '" /></label>' +
        '<label class="pnla-campo"><span>Turmas simultâneas de gestores (máximo)</span><input type="number" id="pnlaLimG" min="1" max="10" step="1" value="' + esc(lim.gestores || '') + '" /><small>Simultâneas = no mesmo dia, em qualquer horário (há um período de oficina por dia). Regra: até o limite de técnicos por dia, e turma de gestores ou sem público de cargo ocupa o dia inteiro (o limite de gestores fica sem efeito).</small></label>' +
        '</div>' +
        '<fieldset class="pnla-eventos"><legend>Eventos que fazem parte do programa</legend>' + (evs.length ? evs.map(function (k) {
          return '<label class="pnla-check"><input type="checkbox" data-pnla-evento="' + esc(k) + '"' + ((cfg.eventos || {})[k] ? ' checked' : '') + ' /> ' + esc(eventos[k].nome || k) + '</label>'; }).join('') : '<p class="admin-empty">Nenhum evento cadastrado.</p>') +
        '<small>Só turmas desses eventos contam na cobertura e na capacidade. Realizar um deles basta para a pessoa contar como atendida.</small></fieldset>' +
        '<label class="pnla-campo pnla-campo--largo"><span>Facilitadores fora do público (um e-mail por linha)</span><textarea id="pnlaFacil" rows="5" placeholder="nome@previ.com.br">' + esc(facil) + '</textarea><small>Saem do denominador, da cobertura e das pendências, mesmo que estejam na base oficial.</small></label>' +
        '<fieldset class="pnla-eventos" data-pnla="composicao"><legend>Composição do público e margem</legend><div class="pnla-campos">' +
        '<label class="pnla-campo"><span>Total de pessoas</span><input type="number" id="pnlaCompTotal" min="1" step="1" value="' + esc(comp.total || '') + '" /></label>' +
        '<label class="pnla-campo"><span>Situação não ativa (fora do público)</span><input type="number" id="pnlaCompInativa" min="0" step="1" value="' + esc(comp.situacaoInativa == null ? '' : comp.situacaoInativa) + '" /></label>' +
        '<label class="pnla-campo"><span>Cargo não compatível (fora do público)</span><input type="number" id="pnlaCompCargo" min="0" step="1" value="' + esc(comp.cargoIncompativel == null ? '' : comp.cargoIncompativel) + '" /></label>' +
        '<label class="pnla-campo"><span>Margem (dentro do público)</span><input type="number" id="pnlaMargem" min="0" step="1" value="' + esc(cfg.margem == null ? '' : cfg.margem) + '" /><small>Quantas pessoas do público podem não realizar sem comprometer a meta. Meta = público − margem.</small></label>' +
        '</div><p class="pnla-ajuda" id="pnlaCompConta" aria-live="polite"></p><small>A conta precisa fechar: total = situação não ativa + cargo não compatível + público da base vigente' + (totalBase ? ' (' + totalBase + ')' : ' (nenhuma base importada)') + '.</small></fieldset>' +
        '<label class="pnla-campo pnla-campo--largo"><span>Motivo da alteração (opcional, fica na auditoria)</span><input type="text" id="pnlaMotivo" maxlength="500" /></label>' +
        '<button type="button" class="btn btn--primary" id="pnlaSalvarCfg">Salvar configuração</button><p id="pnlaCfgMsg" class="pnla-msg"></p>' +
        '<details class="pnla-aud"><summary>Histórico de alterações</summary><div id="pnlaAud"><p class="loading-msg">Carregando…</p></div></details>';
      el.innerHTML = h;
      var conta = function () {
        var t = Number($('pnlaCompTotal').value), i = Number($('pnlaCompInativa').value) || 0, c = Number($('pnlaCompCargo').value) || 0, m = Number($('pnlaMargem').value) || 0, p = $('pnlaCompConta');
        if (!($('pnlaCompTotal').value) || !totalBase) { p.textContent = totalBase ? 'Informe o total para conferir a conta.' + (m ? ' Meta: ' + (totalBase - m) + ' pessoas.' : '') : 'Importe a base oficial para conferir a conta.'; p.className = 'pnla-ajuda'; return; }
        var soma = i + c + totalBase, fecha = soma === t;
        p.textContent = i + ' + ' + c + ' + ' + totalBase + ' = ' + soma + (fecha ? ' — a conta fecha com o total (' + t + ').' : ' — NÃO fecha com o total ' + t + ' (diferença de ' + Math.abs(t - soma) + ').') + (m ? ' Meta: ' + (totalBase - m) + ' pessoas (público ' + totalBase + ' − margem ' + m + ').' : '');
        p.className = 'pnla-msg ' + (fecha ? 'pnla-msg--ok' : 'pnla-msg--erro');
      };
      ['pnlaCompTotal', 'pnlaCompInativa', 'pnlaCompCargo', 'pnlaMargem'].forEach(function (id) { $(id).addEventListener('input', conta); });
      conta();
      el.querySelector('details.pnla-aud').addEventListener('toggle', function (e) { if (e.target.open) carregarAuditoria(); });
      $('pnlaSalvarCfg').addEventListener('click', function () { salvarConfig(cfg, eventos); });
    })();
  }
  function salvarConfig(atual, eventos) {
    var m = $('pnlaCfgMsg'), erros = [];
    var prazo = $('pnlaPrazo').value, ant = $('pnlaAntecedencia').value, limT = $('pnlaLimT').value, limG = $('pnlaLimG').value;
    var int = function (v, a, b) { var n = Number(v); return v !== '' && n % 1 === 0 && n >= a && n <= b ? n : null; };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prazo)) erros.push('a data-limite');
    var antN = ant === '' ? 0 : int(ant, 0, 60); if (antN === null) erros.push('a antecedência (0 a 60 dias úteis)');
    var lt = int(limT, 1, 10), lg = int(limG, 1, 10); if (lt === null || lg === null) erros.push('os limites de turmas simultâneas (1 a 10)');
    var evSel = {}; document.querySelectorAll('#pnlaConfig [data-pnla-evento]').forEach(function (c) { if (c.checked && eventos[c.getAttribute('data-pnla-evento')]) evSel[c.getAttribute('data-pnla-evento')] = true; });
    if (!Object.keys(evSel).length) erros.push('pelo menos um evento do programa');
    var facil = {}, invalidos = [];
    String($('pnlaFacil').value || '').split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean).forEach(function (e) { if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) facil[NUC.emailKey(e)] = e; else invalidos.push(e); });
    if (invalidos.length) erros.push('os e-mails de facilitadores (' + invalidos.join(', ') + ')');
    var compT = $('pnlaCompTotal').value, compI = $('pnlaCompInativa').value, compC = $('pnlaCompCargo').value, margemV = $('pnlaMargem').value, composicao = null, margemN = null;
    if (compT !== '' || compI !== '' || compC !== '') {
      var ct = int(compT, 1, 1000000), ci = compI === '' ? 0 : int(compI, 0, 1000000), cc = compC === '' ? 0 : int(compC, 0, 1000000);
      if (ct === null || ci === null || cc === null) erros.push('a composição do público (números inteiros; o total é obrigatório quando houver composição)'); else composicao = { total: ct, situacaoInativa: ci, cargoIncompativel: cc };
    }
    if (margemV !== '') { margemN = int(margemV, 0, 100000); if (margemN === null) erros.push('a margem (número inteiro, 0 ou mais)'); }
    if (erros.length) { msg(m, 'Confira: ' + erros.join('; ') + '. Nada foi gravado.', true); return; }
    var novo = { prazo: prazo, eventos: evSel, antecedenciaDiasUteis: antN, limiteParalelo: { tecnicos: lt, gestores: lg }, atualizadoEm: TS(), atualizadoPor: eu() };
    if (Object.keys(facil).length) novo.facilitadores = facil;
    if (atual.formatos) novo.formatos = atual.formatos;   /* sem campo na tela desde 10/12 (o painel usa o formato da turma mais recente); um valor já gravado é preservado */
    if (composicao) novo.composicao = composicao;
    if (margemN !== null) novo.margem = margemN;
    if (atual.ocupacaoEsperada != null) novo.ocupacaoEsperada = atual.ocupacaoEsperada;   /* idem: sem campo, preservado */
    if (atual.facilitacao) novo.facilitacao = atual.facilitacao;   /* sem campo na tela desde 10/12; um valor já gravado é preservado */
    var motivo = $('pnlaMotivo').value, upd = {}, mudou = 0;
    ['prazo', 'eventos', 'facilitadores', 'antecedenciaDiasUteis', 'limiteParalelo', 'formatos', 'composicao', 'margem', 'ocupacaoEsperada', 'facilitacao'].forEach(function (k) {
      var a = JSON.stringify(atual[k] == null ? null : atual[k]), b = JSON.stringify(novo[k] == null ? null : novo[k]);
      if (a !== b) { mudou++; upd[cam('auditoria') + '/' + chaveAud()] = auditoria(k, a === 'null' ? '' : a, b === 'null' ? '' : b, motivo); }
    });
    if (!mudou) { msg(m, 'Nenhuma alteração para salvar.'); return; }
    upd[cam('config')] = novo;
    $('pnlaSalvarCfg').disabled = true;
    db().ref().update(upd, function (err) {
      $('pnlaSalvarCfg').disabled = false;
      if (err) { msg(m, 'Não foi possível salvar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
      configuracao(); quadro(_listaAtual); setTimeout(function () { msg($('pnlaCfgMsg'), 'Configuração salva (' + mudou + ' alteração' + (mudou > 1 ? 'ões' : '') + ' na auditoria). O painel usa os valores novos no próximo "Atualizar dados".'); }, 50);
    });
  }
  function carregarAuditoria() {
    var el = $('pnlaAud');
    db().ref(cam('auditoria')).once('value').then(function (s) {
      var v = s.val() || {}, ks = Object.keys(v).sort(function (a, b) { return (v[b].em || 0) - (v[a].em || 0); });
      el.innerHTML = ks.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Antes</th><th>Depois</th><th>Motivo</th></tr></thead><tbody>' + ks.map(function (k) { var x = v[k];
        return '<tr><td>' + quando(x.em) + '</td><td>' + esc(x.por) + '</td><td>' + esc(x.campo) + '</td><td class="pnla-valor">' + esc(x.antes) + '</td><td class="pnla-valor">' + esc(x.depois) + '</td><td>' + esc(x.motivo || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Nenhuma alteração registrada.</p>';
    }, function (e) { el.innerHTML = '<p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar o histórico (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }

  /* ---------- 3. dias sem expediente ---------- */
  function calendario() {
    var el = $('pnlaCalendario');
    db().ref('programa-calendario').once('value').then(function (s) {
      var v = s.val() || {}, ks = Object.keys(v).sort();
      var h = '<h4>Dias sem expediente <span class="admin-badge">' + ks.length + '</span></h4><p class="pnla-ajuda">Sábados e domingos já não contam. Cadastre aqui feriados nacionais, estaduais e municipais e os dias sem expediente da PREVI. Ponto facultativo só entra se não houver expediente. Nenhuma turma extra é simulada nesses dias. O calendário vale para todos os programas.</p>';
      h += ks.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Data</th><th>Motivo</th><th>Cadastrado por</th><th></th></tr></thead><tbody>' + ks.map(function (k) {
        return '<tr><td>' + brAno(k) + '</td><td>' + esc(v[k].motivo) + '</td><td>' + esc(v[k].por || '') + '</td><td class="pnla-acoes"><button type="button" class="admin-del-btn" data-dia-rem="' + esc(k) + '">Remover</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Nenhum dia cadastrado.</p>';
      h += '<div class="admin-colab-form"><div class="admin-colab-row"><input id="pnlaDia" type="date" aria-label="Data sem expediente" /><input id="pnlaDiaMotivo" type="text" maxlength="200" placeholder="Motivo (ex.: Dia da Consciência Negra)" aria-label="Motivo" /><button type="button" class="btn btn--primary" id="pnlaDiaAdd">Cadastrar dia</button></div><p id="pnlaDiaMsg" class="pnla-msg"></p></div>';
      el.innerHTML = h;
      $('pnlaDiaAdd').addEventListener('click', function () {
        var d = $('pnlaDia').value, mo = String($('pnlaDiaMotivo').value || '').trim(), m = $('pnlaDiaMsg');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !mo) { msg(m, 'Preencha a data e o motivo.', true); return; }
        var w = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).getDay();
        if (w === 0 || w === 6) { msg(m, 'Essa data cai no fim de semana, que já não conta. Nada foi gravado.', true); return; }
        if (v[d]) { msg(m, 'Esse dia já está cadastrado.', true); return; }
        var upd = {}; upd['programa-calendario/' + d] = { motivo: mo.slice(0, 200), em: TS(), por: eu() }; upd[cam('auditoria') + '/' + chaveAud()] = auditoria('calendario', '', d + ' ' + mo);
        db().ref().update(upd, function (err) {
          if (err) { msg(m, 'Não foi possível cadastrar (' + (err.code || err.message) + '). Nada foi gravado.', true); return; }
          calendario(); setTimeout(function () { msg($('pnlaDiaMsg'), brAno(d) + ' cadastrado.'); }, 50);
        });
      });
      el.querySelectorAll('[data-dia-rem]').forEach(function (b) {
        b.addEventListener('click', function () {
          var d = b.getAttribute('data-dia-rem'), td = b.parentNode;
          td.innerHTML = '<span class="pnla-confirma">Retirar este dia?</span> <button type="button" class="admin-del-btn" data-sim>Confirmar</button> <button type="button" class="btn btn--sm" data-nao>Cancelar</button>';
          td.querySelector('[data-nao]').addEventListener('click', calendario);
          td.querySelector('[data-sim]').addEventListener('click', function () {
            var upd = {}; upd['programa-calendario/' + d] = null; upd[cam('auditoria') + '/' + chaveAud()] = auditoria('calendario', d + ' ' + (v[d].motivo || ''), '');
            db().ref().update(upd, function (err) { if (err) { td.innerHTML = '<span class="pnla-msg pnla-msg--erro" role="alert">Não foi possível retirar (' + esc(err.code || err.message) + ').</span>'; return; } calendario(); });
          });
        });
      });
    }, function (e) { el.innerHTML = '<h4>Dias sem expediente</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }

  /* ---------- 5. não vão fazer ---------- */
  var MOTIVOS = { ferias: 'Férias', licenca: 'Licença', saiu: 'Saiu da empresa', outro: 'Outro motivo' };   /* 13/12/2026: "Saiu da empresa" (pedido da dona) */
  var SAIDAS = ['Vai fazer o programa', 'Já fez', 'Voltou de férias ou licença', 'Indicação errada', 'Outro'];
  function naoVao() {
    var el = $('pnlaNaoVao'); if (!el) return;
    var um = function (p) { return db().ref(p).once('value').then(function (s) { return s.val(); }); };
    Promise.all([um(cam('nao-participa')), um(cam('nao-participa-detalhe')), um(cam('config') + '/prazo'),
      um(cam('publico-alvo') + '/vigente').then(function (v) { return v ? um(cam('publico-alvo') + '/versoes/' + v + '/pessoas') : null; }),
      /* 02/12 (decisão da dona): quem está indicado e JÁ tem inscrição confirmada numa turma ganha um alerta — a leitura das
         turmas é só para o alerta; se falhar, a lista aparece igual, sem ele */
      um('turmas-interesse').catch(function () { return null; }), um('turmas').catch(function () { return null; }),
      um(cam('auditoria')).catch(function () { return null; })]).then(function (x) {
      var marc = x[0] || {}, det = x[1] || {}, prazo = x[2] || '', pessoas = x[3] || {}, ti = x[4] || {}, turmasDb = x[5] || {}, aud = x[6];
      var hojeISO = new Date().toISOString().slice(0, 10);
      var inscricoesDe = function (k) {
        return Object.keys(ti).filter(function (t) { var r = (ti[t] || {})[k]; return r && !r.removed && r.status === 'inscrito' && r.confirmedByAdmin; }).map(function (t) {
          var tt = turmasDb[t] || {}, dias = (Array.isArray(tt.dias) ? tt.dias : Object.keys(tt.dias || {}).map(function (q) { return tt.dias[q]; })).filter(Boolean).sort();
          var ult = dias[dias.length - 1] || '';
          return '<span class="pnla-atencao" data-nv-inscrita>' + (ult && ult < hojeISO ? 'esteve inscrita em ' : 'inscrita em ') + esc(tt.label || t) + (ult ? ' (' + brAno(ult) + ')' : '') +
            (ult && ult < hojeISO ? ': confira se já fez — se fez, retire a indicação' : ': se vai fazer, retire a indicação; se não, tire a inscrição') + '</span>';
        });
      };
      var nome = function (k) { var p = pessoas[k] || {}; return p.nome || p.email || k; };
      var ks = Object.keys(marc).sort(function (a, b) { return nome(a).localeCompare(nome(b), 'pt-BR'); });
      var h = '<h4>Não vão fazer <span class="admin-badge">' + ks.length + '</span></h4><p class="pnla-ajuda">Indique quem está na base oficial e não vai fazer o programa. O painel mantém as contas de hoje e mostra também o percentual sem essas pessoas. Quem já realizou continua contando como realizou. O motivo só aparece aqui, para o admin geral; nenhuma inscrição é alterada.</p>';
      h += ks.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>Diretoria</th><th>Gerência</th><th>Motivo</th><th>Volta em</th><th>Indicado por</th><th></th></tr></thead><tbody>' + ks.map(function (k) {
        var p = pessoas[k], d = det[k] || {}, antes = d.volta && prazo && d.volta <= prazo;
        return '<tr data-nv="' + esc(k) + '"><td>' + esc(nome(k)) + (p ? '' : ' <span class="pnla-atencao">fora da base vigente</span>') + inscricoesDe(k).map(function (h) { return ' ' + h; }).join('') + '</td><td>' + esc(p && p.diretoria || '—') + '</td><td>' + esc(p && p.gerencia || '—') + '</td><td>' + esc(MOTIVOS[d.motivo] || '—') + '</td><td>' + brAno(d.volta) +
          (antes ? ' <span class="pnla-atencao">volta até a data-limite: ainda pode fazer</span>' : '') + '</td><td>' + esc(d.por || '') + ' · ' + quando(d.em) + '</td><td class="pnla-acoes"><button type="button" class="btn btn--sm" data-nv-ed="' + esc(k) + '">Editar</button> <button type="button" class="admin-del-btn" data-nv-rem="' + esc(k) + '">Retirar</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Ninguém indicado.</p>';
      /* 02/12/2026 (pedido da dona): quem saiu da lista e por quê — lido da auditoria do Painel (que nunca some): toda saída
         (Retirar, com o motivo escolhido, e a retirada automática ao inscrever) é um registro "nao-vai-fazer" com o antes
         preenchido e o depois vazio */
      if (aud) {
        var saidas = Object.keys(aud).map(function (q) { return aud[q]; }).filter(function (a) { return a && a.campo === 'nao-vai-fazer' && a.antes && !a.depois; })
          .sort(function (a, b) { return (b.em || 0) - (a.em || 0); });
        var partes = function (antes) { var i = String(antes).lastIndexOf(' · '); return i < 0 ? [antes, ''] : [antes.slice(0, i), antes.slice(i + 3)]; };
        h += '<details class="pnla-aud" data-nv-saidas><summary>Saíram da lista <span class="admin-badge">' + saidas.length + '</span></summary>' +
          (saidas.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>Motivo da indicação</th><th>Motivo da saída</th><th>Quem tirou</th><th>Quando</th></tr></thead><tbody>' +
            saidas.map(function (a) { var p = partes(a.antes); return '<tr data-nv-saida><td>' + esc(p[0]) + '</td><td>' + esc(p[1] || '—') + '</td><td>' + esc(a.motivo || 'não informado') + '</td><td>' + esc(a.por || '') + '</td><td>' + quando(a.em) + '</td></tr>'; }).join('') +
            '</tbody></table></div>' : '<p class="pnla-ajuda">Ninguém saiu da lista ainda.</p>') + '</details>';
      }
      h += Object.keys(pessoas).length ? '<div class="admin-colab-form"><div class="admin-colab-row"><input id="pnlaNvNome" type="text" autocomplete="off" placeholder="Buscar por nome ou e-mail na base" aria-label="Pessoa da base oficial" />' +
        '<select id="pnlaNvMotivo" class="avp-select" aria-label="Motivo"><option value="">Motivo…</option>' + Object.keys(MOTIVOS).map(function (m) { return '<option value="' + m + '">' + MOTIVOS[m] + '</option>'; }).join('') + '</select>' +
        '<label class="pnla-campo"><span>Volta em (opcional)</span><input id="pnlaNvVolta" type="date" /></label><button type="button" class="btn btn--primary" id="pnlaNvAdd">Indicar</button></div>' +
        '<ul id="pnlaNvSug" class="pnla-sug" role="listbox" aria-label="Pessoas da base oficial" hidden></ul><p id="pnlaNvMsg" class="pnla-msg"></p></div>' : '<p class="pnla-ajuda">Importe a base oficial para indicar pessoas.</p>';
      el.innerHTML = h;
      var nvNome = $('pnlaNvNome'), ul = $('pnlaNvSug'), escolhida = null;
      if (nvNome) {
        var fechar = function () { ul.hidden = true; ul.innerHTML = ''; };
        nvNome.addEventListener('input', function () {
          escolhida = null;
          var q = norm(nvNome.value).trim(); if (q.length < 2) { fechar(); return; }
          var a = Object.keys(pessoas).filter(function (k) { return !marc[k] && (norm(pessoas[k].nome).indexOf(q) !== -1 || String(pessoas[k].email || '').toLowerCase().indexOf(q) !== -1); })
            .sort(function (m, n) { return nome(m).localeCompare(nome(n), 'pt-BR'); }).slice(0, 8);
          ul.innerHTML = a.length ? a.map(function (k) { return '<li><button type="button" role="option" data-sug="' + esc(k) + '"><b>' + esc(nome(k)) + '</b><span>' + esc([pessoas[k].gerencia, pessoas[k].diretoria].filter(Boolean).join(' · ')) + '</span></button></li>'; }).join('') : '<li class="pnla-sug-vazio">Ninguém na base com esse nome ou e-mail (ou já foi indicado).</li>';
          ul.hidden = false;
        });
        nvNome.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
        ul.addEventListener('click', function (e) {
          var b = e.target.closest && e.target.closest('[data-sug]'); if (!b) return;
          escolhida = b.getAttribute('data-sug'); nvNome.value = nome(escolhida); fechar(); $('pnlaNvMotivo').focus();
        });
        $('pnlaNvAdd').addEventListener('click', function () {
          var m = $('pnlaNvMsg'), mot = $('pnlaNvMotivo').value, volta = $('pnlaNvVolta').value, k = escolhida, btn = this;
          if (!k) { msg(m, 'Escolha a pessoa na lista que aparece ao digitar.', true); return; }
          if (!MOTIVOS[mot]) { msg(m, 'Escolha o motivo.', true); return; }
          var d = { motivo: mot, em: TS(), por: eu() }; if (volta) d.volta = volta;
          var upd = {}; upd[cam('nao-participa') + '/' + k] = true; upd[cam('nao-participa-detalhe') + '/' + k] = d;
          upd[cam('auditoria') + '/' + chaveAud()] = auditoria('nao-vai-fazer', '', nome(k) + ' · ' + MOTIVOS[mot] + (volta ? ' · volta em ' + brAno(volta) : ''));
          btn.disabled = true;
          db().ref().update(upd, function (err) {
            btn.disabled = false;
            if (err) { msg(m, 'Não foi possível indicar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
            naoVao(); setTimeout(function () { msg($('pnlaNvMsg'), nome(k) + ': indicação salva. O painel considera no próximo "Atualizar dados".'); }, 50);
          });
        });
      }
      /* 13/12/2026 (pedido da dona): editar o motivo (e a data de volta) sem retirar e indicar de novo. Grava o detalhe com o
         horário e a autoria de quem alterou (as regras exigem), e a auditoria guarda o antes e o depois — não conta como saída. */
      var rotulo = function (k, dd) { return nome(k) + ' · ' + (MOTIVOS[dd.motivo] || '') + (dd.volta ? ' · volta em ' + brAno(dd.volta) : ''); };
      el.querySelectorAll('[data-nv-ed]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-nv-ed'), td = b.parentNode, d = det[k] || {};
          td.innerHTML = '<select class="avp-select" data-nv-ed-motivo aria-label="Motivo">' + Object.keys(MOTIVOS).map(function (m) { return '<option value="' + m + '"' + (m === d.motivo ? ' selected' : '') + '>' + MOTIVOS[m] + '</option>'; }).join('') + '</select>' +
            ' <input type="date" data-nv-ed-volta aria-label="Volta em (opcional)" value="' + esc(d.volta || '') + '" />' +
            ' <button type="button" class="btn btn--primary btn--sm" data-nv-ed-ok>Salvar</button> <button type="button" class="btn btn--sm" data-nao>Cancelar</button> <span class="pnla-msg" data-nv-ed-msg></span>';
          td.querySelector('[data-nao]').addEventListener('click', naoVao);
          td.querySelector('[data-nv-ed-ok]').addEventListener('click', function () {
            var mot = td.querySelector('[data-nv-ed-motivo]').value, volta = td.querySelector('[data-nv-ed-volta]').value, m = td.querySelector('[data-nv-ed-msg]');
            if (!MOTIVOS[mot]) { msg(m, 'Escolha o motivo.', true); return; }
            if (mot === d.motivo && (volta || '') === (d.volta || '')) { msg(m, 'Nada mudou.', true); return; }
            var nd = { motivo: mot, em: TS(), por: eu() }; if (volta) nd.volta = volta;
            var upd = {}; upd[cam('nao-participa-detalhe') + '/' + k] = nd;
            upd[cam('auditoria') + '/' + chaveAud()] = auditoria('nao-vai-fazer', rotulo(k, d), rotulo(k, nd), 'Motivo alterado');
            db().ref().update(upd, function (err) {
              if (err) { msg(m, 'Não foi possível salvar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
              naoVao(); setTimeout(function () { msg($('pnlaNvMsg'), nome(k) + ': motivo alterado. O painel considera no próximo "Atualizar dados".'); }, 50);
            });
          });
        });
      });
      el.querySelectorAll('[data-nv-rem]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-nv-rem'), td = b.parentNode, d = det[k] || {};
          /* 02/12/2026 (pedido da dona): a saída pede o motivo — vai para a auditoria e para "Saíram da lista" */
          td.innerHTML = '<span class="pnla-confirma">Retirar a indicação? Motivo da saída:</span> <select class="avp-select" data-nv-saida-motivo aria-label="Motivo da saída"><option value="">Escolha…</option>' +
            SAIDAS.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select> <input type="text" class="pnla-nv-outro" data-nv-saida-texto maxlength="300" placeholder="Qual?" aria-label="Outro motivo" hidden />' +
            ' <button type="button" class="admin-del-btn" data-sim>Confirmar</button> <button type="button" class="btn btn--sm" data-nao>Cancelar</button> <span class="pnla-msg" data-nv-saida-msg></span>';
          var sel = td.querySelector('[data-nv-saida-motivo]'), txt = td.querySelector('[data-nv-saida-texto]');
          sel.addEventListener('change', function () { txt.hidden = sel.value !== 'Outro'; if (!txt.hidden) txt.focus(); });
          td.querySelector('[data-nao]').addEventListener('click', naoVao);
          td.querySelector('[data-sim]').addEventListener('click', function () {
            var mot = sel.value === 'Outro' ? (txt.value || '').trim() : sel.value;
            if (!mot) { msg(td.querySelector('[data-nv-saida-msg]'), sel.value === 'Outro' ? 'Escreva o motivo.' : 'Escolha o motivo da saída.', true); return; }
            var upd = {}; upd[cam('nao-participa') + '/' + k] = null; upd[cam('nao-participa-detalhe') + '/' + k] = null;
            upd[cam('auditoria') + '/' + chaveAud()] = auditoria('nao-vai-fazer', nome(k) + ' · ' + (MOTIVOS[d.motivo] || ''), '', mot);
            db().ref().update(upd, function (err) { if (err) { td.innerHTML = '<span class="pnla-msg pnla-msg--erro" role="alert">Não foi possível retirar (' + esc(err.code || err.message) + ').</span>'; return; } naoVao(); });
          });
        });
      });
    }).catch(function (e) { el.innerHTML = '<h4>Não vão fazer</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }

  /* ---------- 4. base oficial (prévia + confirmação) ---------- */
  var COLUNAS = { nome: ['ANNOME', 'NOME'], email: ['ANEMAIL', 'EMAIL', 'E-MAIL'], gerencia: ['GERENCIA'], diretoria: ['DIRETORIA'] };
  var OPCIONAIS = { nivel: ['NIVEL', 'PUBLICO'] };   /* técnico, gerente, diretor ou assessor; sem a coluna, gestor = lista de Gerentes do site */
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase(); }
  function carregarXlsx(cb) {
    if (window.XLSX) { cb(); return; }
    var src = 'forca-agil/xlsx.mini.min.js', ex = document.querySelector('script[data-avp-lib="' + src + '"]');
    if (ex) { ex.addEventListener('load', function () { cb(); }); ex.addEventListener('error', function () { cb(new Error('falha')); }); return; }
    var sc = document.createElement('script'); sc.src = src; sc.setAttribute('data-avp-lib', src);
    sc.onload = function () { cb(); }; sc.onerror = function () { cb(new Error('falha')); }; document.head.appendChild(sc);
  }
  function linhasDaPlanilha(matriz) {
    var cab = -1, idx = {};
    for (var i = 0; i < Math.min(matriz.length, 10) && cab < 0; i++) {
      var r = (matriz[i] || []).map(norm), achou = {};
      Object.keys(COLUNAS).forEach(function (c) { var j = r.findIndex(function (x) { return COLUNAS[c].indexOf(x) !== -1; }); if (j !== -1) achou[c] = j; });
      if (Object.keys(achou).length === 4) { cab = i; idx = achou; Object.keys(OPCIONAIS).forEach(function (c) { var j = r.findIndex(function (x) { return OPCIONAIS[c].indexOf(x) !== -1; }); if (j !== -1) idx[c] = j; }); }
    }
    if (cab < 0) return null;
    return matriz.slice(cab + 1).filter(function (r) { return r && r.some(function (x) { return String(x == null ? '' : x).trim(); }); })
      .map(function (r) { return { nome: String(r[idx.nome] == null ? '' : r[idx.nome]).trim(), email: String(r[idx.email] == null ? '' : r[idx.email]).trim(), gerencia: String(r[idx.gerencia] == null ? '' : r[idx.gerencia]).trim(), diretoria: String(r[idx.diretoria] == null ? '' : r[idx.diretoria]).trim(), nivel: idx.nivel == null ? '' : String(r[idx.nivel] == null ? '' : r[idx.nivel]).trim() }; });
  }
  function base() {
    var el = $('pnlaBase');
    db().ref(cam('publico-alvo')).once('value').then(function (s) {
      var v = s.val() || {}, vig = v.vigente, ver = vig && (v.versoes || {})[vig];
      /* O arquivo de origem em destaque e a base vigente para baixar: a dúvida "qual planilha o site está lendo?" se
         resolve baixando exatamente o que ele usa; para corrigir, edita-se esse arquivo e importa-se de novo. */
      var h = '<h4>Base oficial do público-alvo</h4>' + (ver ? '<p class="pnla-ajuda" data-pnla="base-vigente">Vigente: <b>versão ' + vig + '</b> · ' + ver.total + ' pessoas · arquivo <b>' + esc(ver.origem) + '</b> · importada em ' + quando(ver.importadaEm) + ' por ' + esc(ver.importadaPor) + '. Versões anteriores ficam guardadas.</p>' +
        '<div class="pnla-botoes"><button type="button" class="btn btn--sm" id="pnlaBaixarBase">Baixar a base vigente (Excel)</button></div><p id="pnlaBaixarMsg" class="pnla-msg"></p>' +
        '<p class="pnla-ajuda">O arquivo baixado é exatamente o que o painel usa (versão ' + vig + '). Para corrigir alguém: edite a primeira aba, salve e importe aqui; a prévia mostra quem entra, sai ou muda antes de gravar.</p>' +
        '<div class="pnla-previa pnla-cxb" data-pnla="cxb"><h5>Cadastro × base</h5><p class="pnla-ajuda">O painel mostra cada pessoa na gerência e na diretoria da base oficial, não na área que ela informou no cadastro do site. Esta conferência lista quem tem as duas diferentes. Só consulta: nada é corrigido.</p>' +
        '<div class="pnla-botoes"><button type="button" class="btn btn--sm" id="pnlaCxb">Conferir cadastro × base</button></div><p id="pnlaCxbMsg" class="pnla-msg"></p><div id="pnlaCxbRes"></div></div>' : '<p class="pnla-ajuda">Nenhuma base importada: o painel não calcula sem ela.</p>') +
        '<p class="pnla-ajuda">Planilha (.xlsx ou .csv) com as colunas <b>nome</b> (ou ANNOME), <b>e-mail</b> (ou ANEMAIL), <b>gerência</b> e <b>diretoria</b>, na primeira aba. Primeiro aparece a prévia; nada é gravado até você confirmar. Nada é corrigido nem excluído: os pontos estranhos são só sinalizados.</p>' +
        '<label class="pnla-arquivo">Escolher planilha<input type="file" id="pnlaArquivo" accept=".xlsx,.csv" /></label><p id="pnlaBaseMsg" class="pnla-msg"></p><div id="pnlaPrevia"></div>';
      el.innerHTML = h;
      $('pnlaArquivo').addEventListener('change', function (e) { var f = e.target.files && e.target.files[0]; if (f) ler(f, v); });
      if (ver) { $('pnlaBaixarBase').addEventListener('click', function () { baixarBase(vig, ver); }); $('pnlaCxb').addEventListener('click', function () { conferirCadastro(vig, ver); }); }
    }, function (e) { el.innerHTML = '<h4>Base oficial do público-alvo</h4><p class="pnla-msg pnla-msg--erro" role="alert">Não foi possível carregar (' + esc(e && (e.code || e.message)) + ').</p>'; });
  }
  /* Cadastro × base (só leitura): lê fa-users na hora e compara a área do cadastro com a gerência/diretoria da versão
     vigente (critério em programa-cobertura-nucleo.js cadastroXBase). Resumo por combinação, lista com os nomes e Excel. */
  function conferirCadastro(vig, ver) {
    var m = $('pnlaCxbMsg'), res = $('pnlaCxbRes'), b = $('pnlaCxb'); b.disabled = true; res.innerHTML = ''; msg(m, 'Lendo os cadastros…');
    db().ref('fa-users').once('value').then(function (s) {
      b.disabled = false; m.textContent = ''; m.className = 'pnla-msg';
      var c = NUC.cadastroXBase(s.val() || {}, ver.pessoas || {});
      var linhaP = function (p) { return '<tr><td>' + esc(p.nome) + '</td><td>' + esc(p.email) + '</td><td>' + esc(p.cadastro || '—') + '</td><td>' + esc(p.gerencia || '—') + '</td><td>' + esc(p.diretoria || '—') + '</td></tr>'; };
      var cab = '<thead><tr><th>Nome</th><th>E-mail</th><th>Área no cadastro</th><th>Gerência na base</th><th>Diretoria na base</th></tr></thead>';
      res.innerHTML = '<p class="pnla-ajuda" data-pnla="cxb-resumo">Base versão ' + vig + ': ' + c.naBase + ' pessoas, ' + c.comCadastro + ' com cadastro no site. <b>' + c.divergentes.length + '</b> com a área do cadastro diferente da base; ' + c.coincidem + ' coincidem; ' + c.semArea.length + ' sem área no cadastro.</p>' +
        (c.divergentes.length ? '<div class="table-scroll-wrap"><table class="admin-table" data-pnla="cxb-pares"><thead><tr><th>Área no cadastro</th><th>Gerência na base</th><th>Diretoria na base</th><th class="pnl-n">Pessoas</th></tr></thead><tbody>' +
          c.pares.map(function (p) { return '<tr><td>' + esc(p.cadastro) + '</td><td>' + esc(p.gerencia || '—') + '</td><td>' + esc(p.diretoria || '—') + '</td><td class="pnl-n">' + p.pessoas + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          '<details data-pnla="cxb-nomes"><summary>Ver as ' + c.divergentes.length + ' pessoas</summary><div class="table-scroll-wrap"><table class="admin-table">' + cab + '<tbody>' + c.divergentes.map(linhaP).join('') + '</tbody></table></div></details>' : '<p class="pnla-msg pnla-msg--ok">Nenhuma diferença entre a área do cadastro e a base.</p>') +
        (c.semArea.length ? '<details data-pnla="cxb-semarea"><summary>Sem área no cadastro (' + c.semArea.length + ')</summary><div class="table-scroll-wrap"><table class="admin-table">' + cab + '<tbody>' + c.semArea.map(linhaP).join('') + '</tbody></table></div></details>' : '') +
        (c.divergentes.length || c.semArea.length ? '<div class="pnla-botoes"><button type="button" class="btn btn--sm" id="pnlaCxbXlsx">Baixar a conferência (Excel)</button></div><p id="pnlaCxbXlsxMsg" class="pnla-msg"></p>' : '') +
        '<p class="pnla-ajuda">Para o painel mudar, corrija a base (baixar, editar, importar). Para o cadastro mudar, corrija em ADMIN › Cadastrados.</p>';
      var bx = $('pnlaCxbXlsx'); if (bx) bx.addEventListener('click', function () { baixarCxb(vig, c); });
    }, function (e) { b.disabled = false; msg(m, 'Não foi possível ler os cadastros (' + (e && (e.code || e.message)) + ').', true); });
  }
  function baixarCxb(vig, c) {
    var m = $('pnlaCxbXlsxMsg');
    carregarXlsx(function (falha) {
      if (falha) { msg(m, 'Não foi possível carregar o gerador de planilhas. Recarregue a página.', true); return; }
      try {
        var X = window.XLSX, wb = X.utils.book_new(), cab = ['Nome', 'E-mail', 'Área no cadastro', 'Gerência na base', 'Diretoria na base'];
        var lin = function (p) { return [p.nome, p.email, p.cadastro, p.gerencia, p.diretoria]; };
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([cab].concat(c.divergentes.map(lin))), 'Diferentes');
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Área no cadastro', 'Gerência na base', 'Diretoria na base', 'Pessoas']].concat(c.pares.map(function (p) { return [p.cadastro, p.gerencia, p.diretoria, p.pessoas]; }))), 'Resumo');
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([cab].concat(c.semArea.map(lin))), 'Sem área no cadastro');
        var d = new Date(), hoje = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        X.writeFile(wb, 'cadastro-x-base-versao-' + vig + '-' + hoje + '.xlsx');
        msg(m, 'Arquivo gerado: ' + c.divergentes.length + ' diferentes, ' + c.semArea.length + ' sem área.');
      } catch (e) { msg(m, 'Não foi possível gerar o arquivo (' + (e && e.message) + ').', true); }
    });
  }
  /* Planilha da versão vigente, no mesmo formato que o importador lê (primeira aba, colunas ANNOME, ANEMAIL, GERENCIA,
     DIRETORIA, nivel): baixar, corrigir e importar de novo devolve as mesmas pessoas. Só leitura; nada é gravado. */
  function planilhaBase(vig, ver) {
    var ps = Object.keys(ver.pessoas || {}).map(function (k) { return ver.pessoas[k]; }).sort(function (a, b) {
      return String(a.diretoria || '').localeCompare(String(b.diretoria || ''), 'pt-BR') || String(a.gerencia || '').localeCompare(String(b.gerencia || ''), 'pt-BR') || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
    });
    return {
      base: [['ANNOME', 'ANEMAIL', 'GERENCIA', 'DIRETORIA', 'nivel']].concat(ps.map(function (p) { return [p.nome || '', p.email || '', p.gerencia || '', p.diretoria || '', p.nivel || '']; })),
      sobre: [['Base oficial do público-alvo — Painel do Programa'], ['Versão', vig], ['Pessoas', ps.length], ['Arquivo de origem', ver.origem || ''], ['Importada em', quando(ver.importadaEm)], ['Importada por', ver.importadaPor || ''], [''],
        ['Para corrigir: edite a aba "publico alvo" (a primeira), salve e importe em ADMIN › Painel do Programa › Base oficial do público-alvo.'],
        ['O site guarda nome, e-mail, gerência, diretoria e nível; outras colunas da planilha original (como a descrição do cargo) não vêm neste arquivo.']]
    };
  }
  function baixarBase(vig, ver) {
    var m = $('pnlaBaixarMsg'), b = $('pnlaBaixarBase'); b.disabled = true; msg(m, 'Gerando o arquivo…');
    carregarXlsx(function (falha) {
      b.disabled = false;
      if (falha) { msg(m, 'Não foi possível carregar o gerador de planilhas. Recarregue a página.', true); return; }
      try {
        var X = window.XLSX, pl = planilhaBase(vig, ver), wb = X.utils.book_new();
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(pl.base), 'publico alvo');
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(pl.sobre), 'Sobre esta base');
        var d = new Date(), hoje = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        X.writeFile(wb, 'base-oficial-versao-' + vig + '-' + hoje + '.xlsx');
        msg(m, 'Arquivo gerado: versão ' + vig + ', ' + (pl.base.length - 1) + ' pessoas.');
      } catch (e) { msg(m, 'Não foi possível gerar o arquivo (' + (e && e.message) + ').', true); }
    });
  }
  function ler(arquivo, atual) {
    var m = $('pnlaBaseMsg'), alvo = $('pnlaPrevia'); alvo.innerHTML = ''; msg(m, 'Lendo a planilha…');
    carregarXlsx(function (falha) {
      if (falha) { msg(m, 'Não foi possível carregar o leitor de planilhas. Recarregue a página.', true); return; }
      var fr = new FileReader();
      fr.onerror = function () { msg(m, 'Não foi possível ler o arquivo.', true); };
      fr.onload = function () {
        var linhas;
        try { var wb = window.XLSX.read(new Uint8Array(fr.result), { type: 'array' }); linhas = linhasDaPlanilha(window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' })); }
        catch (e) { msg(m, 'O arquivo não parece uma planilha válida.', true); return; }
        if (!linhas) { msg(m, 'Não encontrei as quatro colunas (nome, e-mail, gerência, diretoria) nas primeiras linhas da primeira aba.', true); return; }
        if (!linhas.length) { msg(m, 'A planilha não tem linhas de dados.', true); return; }
        msg(m, 'Conferindo com os cadastros do site…');
        var op = db().ref('fa-outros-publicos').once('value').then(function (s) { return s.val() || {}; }, function () { return null; });
        Promise.all([db().ref('fa-users').once('value'), db().ref('fa-gerentes').once('value'), db().ref(cam('config') + '/facilitadores').once('value'), op]).then(function (s) {
          var vig = atual.vigente && (atual.versoes || {})[atual.vigente];
          var pr = NUC.previaBase(linhas, { users: s[0].val() || {}, gerentes: s[1].val() || {}, facilitadores: s[2].val() || {}, outrosPublicos: s[3], vigente: vig || null });
          msg(m, ''); m.textContent = '';
          previa(pr, arquivo.name, atual, s[3] === null);
        }, function (e) { msg(m, 'Não foi possível ler os cadastros para a conferência (' + (e && (e.code || e.message)) + '). Nada foi gravado.', true); });
      };
      fr.readAsArrayBuffer(arquivo);
    });
  }
  function previa(pr, nomeArq, atual, semOutros) {
    var alvo = $('pnlaPrevia'), P = pr.problemas;
    var lista = function (titulo, itens, fmt) { return itens.length ? '<li><b>' + titulo + ' (' + itens.length + '):</b> ' + itens.slice(0, 30).map(fmt).map(esc).join(' · ') + (itens.length > 30 ? ' …' : '') + '</li>' : ''; };
    var probs = lista('E-mail repetido — só a primeira linha entra', P.emailRepetido, function (x) { return 'linha ' + x.linha + ' (' + x.email + ', igual à linha ' + x.primeira + ')'; }) +
      lista('E-mail inválido — linha não entra', P.emailInvalido, function (x) { return 'linha ' + x.linha + ' (' + x.email + ')'; }) +
      lista('Sem e-mail — linha não entra', P.semEmail, function (x) { return 'linha ' + x; }) +
      lista('E-mail fora de @previ.com.br — entra, sinalizado (não terá cadastro no site, que só aceita @previ)', P.foraDoDominio, function (x) { return x.email; }) +
      lista('Mesmo nome em linhas diferentes — entram as duas, conferir', P.nomeRepetido, function (x) { return x.nome + ' (linhas ' + x.linhas.join(', ') + ')'; }) +
      lista('Sem diretoria', P.semDiretoria, function (x) { return 'linha ' + x; }) + lista('Sem gerência', P.semGerencia, function (x) { return 'linha ' + x; }) +
      lista('Cadastradas em Outros públicos — conferir o nível', pr.outrosPublicos, function (x) { return x; }) +
      lista('Nível que o painel não reconhece (use técnico, gerente, diretor ou assessor)', P.nivelDesconhecido || [], function (x) { return 'linha ' + x.linha + ' (' + x.nivel + ')'; }) +
      lista('Gerente na planilha e fora da lista de Gerentes do site (as regras de inscrição não a tratam como gerente)', pr.gerenteForaDaLista, function (x) { return x; }) +
      lista('Na lista de Gerentes do site, mas com outro nível na planilha', pr.naListaNaoGerente, function (x) { return x; });
    var d = pr.diferenca, dirs = Object.keys(pr.diretorias).sort();
    var h = '<div class="pnla-previa" data-pnla="previa"><h5>Prévia de ' + esc(nomeArq) + '</h5><div class="pnla-numeros">' +
      [['Linhas lidas', pr.total], ['Pessoas válidas', pr.validas], ['Com cadastro no site', pr.cadastrados], ['Sem cadastro', pr.semCadastro], ['Técnicos', pr.porPublico.tecnicos], ['Gestores', pr.porPublico.gestores], ['Diretores', pr.porPublico.diretores], ['Assessores', pr.porPublico.assessores], ['Facilitadores na base', pr.facilitadoresNaBase.length], ['Público do painel', pr.publicoEfetivo]]
        .map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      (probs ? '<ul class="pnla-problemas">' + probs + '</ul>' : '<p class="pnla-msg pnla-msg--ok">Nenhum ponto a conferir.</p>') +
      '<p class="pnla-ajuda">' + (pr.comNivel ? 'Público de cada pessoa pela coluna nível da planilha (' + pr.comNivel + ' de ' + pr.validas + ' com nível).' : 'Sem a coluna nível: gestor = está na lista de Gerentes do site; o resto conta como técnico.') + '</p>' +
      (semOutros ? '<p class="pnla-ajuda">A lista de Outros públicos só os super-admins leem: ela não foi conferida nesta prévia.</p>' : '') +
      (d ? '<p class="pnla-ajuda">Em relação à versão vigente: ' + d.entram.length + ' entram, ' + d.saem.length + ' saem, ' + d.mudam.length + ' mudam de nome, gerência ou diretoria.</p>' : '') +
      '<details><summary>Pessoas por diretoria (' + dirs.length + ')</summary><div class="table-scroll-wrap"><table class="admin-table"><tbody>' + dirs.map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + pr.diretorias[k] + '</td></tr>'; }).join('') + '</tbody></table></div></details>' +
      (probs ? '<label class="pnla-check"><input type="checkbox" id="pnlaConferi" /> Conferi os pontos sinalizados e quero importar assim mesmo.</label>' : '') +
      '<div class="pnla-botoes"><button type="button" class="btn btn--primary" id="pnlaImportar"' + (pr.validas ? '' : ' disabled') + '>Confirmar importação</button><button type="button" class="btn" id="pnlaDescartar">Descartar</button></div><p id="pnlaImpMsg" class="pnla-msg"></p></div>';
    alvo.innerHTML = h;
    $('pnlaDescartar').addEventListener('click', function () { alvo.innerHTML = ''; $('pnlaArquivo').value = ''; });
    $('pnlaImportar').addEventListener('click', function () {
      var m = $('pnlaImpMsg');
      if ($('pnlaConferi') && !$('pnlaConferi').checked) { msg(m, 'Marque que conferiu os pontos sinalizados.', true); return; }
      var nums = Object.keys(atual.versoes || {}).map(Number).filter(function (x) { return x > 0; }), n = (nums.length ? Math.max.apply(null, nums) : 0) + 1;
      var pessoas = {}; Object.keys(pr.pessoas).forEach(function (k) { var p = pr.pessoas[k]; pessoas[k] = { email: p.email.slice(0, 200), nome: p.nome.slice(0, 200), gerencia: p.gerencia.slice(0, 60), diretoria: p.diretoria.slice(0, 60) }; if (p.nivel) pessoas[k].nivel = p.nivel; });
      var upd = {};
      upd[cam('publico-alvo') + '/versoes/' + n] = { importadaEm: TS(), importadaPor: eu(), total: pr.validas, origem: (nomeArq + ' (' + pr.total + ' linhas)').slice(0, 200), pessoas: pessoas };
      upd[cam('publico-alvo') + '/vigente'] = n;
      upd[cam('auditoria') + '/' + chaveAud()] = auditoria('base', atual.vigente ? 'versão ' + atual.vigente : '', 'versão ' + n + ' (' + pr.validas + ' pessoas, ' + nomeArq + ')');
      $('pnlaImportar').disabled = true; msg(m, 'Gravando…');
      db().ref().update(upd, function (err) {
        if (err) { $('pnlaImportar').disabled = false; msg(m, 'Não foi possível gravar (' + (err.code || err.message || 'erro') + '). Nada foi gravado.', true); return; }
        base(); naoVao(); setTimeout(function () { msg($('pnlaBaseMsg'), 'Versão ' + n + ' importada e vigente (' + pr.validas + ' pessoas).'); }, 50);
      });
    });
  }

  window.faInitPainelAdmin = init;
  window.faPainelAdminInterno = { linhasDaPlanilha: linhasDaPlanilha };
})();
