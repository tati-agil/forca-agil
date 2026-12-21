/* ============================================================
   Força Ágil — Admin Module
   Área restrita: tatianefdirene@previ.com.br | danilfrazao@previ.com.br
   ============================================================ */
(function () {
  'use strict';

  /* Fora do DOMContentLoaded de propósito: com a página aberta já em #admin (F5), initAdmin roda
     no instante do onPageInit abaixo — antes das linhas seguintes — e o bloco da Arquitetura já
     precisa poder abrir a própria aba. */
  function ativarAba(target) {
    document.querySelectorAll('.admin-tab-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.panel === target); });
    document.querySelectorAll('.admin-tab-panel').forEach(function (p) { p.classList.toggle('active', p.id === target); });
    if (target === 'adminPanelManual') abrirManual();
  }

  /* O Manual (manual.js) é documentação para a administradora: só é baixado na primeira vez que
     a aba abre — quem nunca abre (toda participante no celular) não paga por ele. Rede lenta mostra
     "Carregando o Manual…"; se o arquivo não chegar em 15 s, ou falhar, a aba diz isso e oferece
     tentar de novo, em vez de ficar em branco. */
  var _manualPedido = null;
  function abrirManual() {
    var alvo = document.getElementById('adminManual');
    if (window.faInitManual) { if (alvo && !alvo.querySelector('.man-wrap')) window.faInitManual(); return; }
    if (_manualPedido) return;
    if (alvo) alvo.innerHTML = '<p class="loading-msg" id="manualCarregando">Carregando o Manual…</p>';
    var script = document.createElement('script');
    var encerrado = false;
    function falhou() {
      if (encerrado) return;
      encerrado = true; _manualPedido = null;
      if (script.parentNode) script.parentNode.removeChild(script);
      if (!alvo) return;
      alvo.innerHTML = '<p class="loading-msg" id="manualErro">Não foi possível carregar o Manual agora. ' +
        '<button type="button" class="btn btn--sm" id="manualTentarDeNovo">Tentar novamente</button></p>';
      var b = document.getElementById('manualTentarDeNovo');
      if (b) b.addEventListener('click', abrirManual);
    }
    var limite = setTimeout(falhou, 15000);
    script.src = 'forca-agil/manual.js';
    script.onload = function () {
      if (encerrado) return;
      encerrado = true; clearTimeout(limite); _manualPedido = null;
      if (window.faInitManual) window.faInitManual(); else falhou();
    };
    script.onerror = function () { clearTimeout(limite); falhou(); };
    _manualPedido = script;
    document.head.appendChild(script);
  }
  /* A Arquitetura tem endereço próprio por área (#admin?arq=…, ver avaliacao-produto.js):
     quem chega por ele (F5, Voltar do navegador) cai direto na aba; trocar para outra aba
     devolve o endereço a #admin, para um F5 lá não reabrir a Arquitetura. */
  /* A FLORESTA — GESTÃO: "Avaliações e Mapa" e "Taxonomia" deixaram de ser abas do ADMIN; ficam na Gestão da Floresta
     (#arquitetura?arq=<área>, avaliacao-produto.js). Quem pede uma delas pelo nome antigo (Manual, atalhos) é levado para
     lá; já dentro da Gestão, só o painel é mostrado (sem tocar no histórico). */
  var PAINEIS_GESTAO = { adminPanelArquitetura: 'inicio', adminPanelTaxonomia: 'taxonomia' };
  function naGestao() { return /^#arquitetura\?(?:[^#]*&)?arq=/.test(location.hash || ''); }
  window.faAdminAbrirAba = function (target) {
    if (PAINEIS_GESTAO[target]) {
      if (!naGestao()) { location.hash = '#arquitetura?arq=' + PAINEIS_GESTAO[target]; return true; }
      return window.faGestaoMostrar ? window.faGestaoMostrar(target) : false;
    }
    var btn = document.querySelector('.admin-tab-btn[data-panel="' + target + '"]');
    if (!btn || btn.hidden) return false;
    ativarAba(target);
    return true;
  };

  /* Entrada no ADMIN por um atalho do Início de Avaliações (avaliacao-produto.js marca a entrada do histórico com
     faVoltaInicio e, para a aba sem endereço próprio, faAbaAdmin): mostra "← Voltar ao Início de Avaliações" e reabre a aba
     (F5, Voltar/Avançar). Sem a marca — quem entra no ADMIN direto —, nada aparece. Fica logo acima do título da área
     (depois das abas), perto do que a pessoa veio ver e separado do retorno interno "← Voltar para Avaliação e Mapa". */
  function marcaVoltaInicio() { var st = history.state; return st && st.faVoltaInicio ? st : null; }
  window.faAdminAtualizarVoltaInicio = function () {
    var pag = document.getElementById('page-admin'), wrap = pag && pag.querySelector('.wrap');
    if (!wrap) return;
    var el = document.getElementById('adminVoltaInicio');
    if (!el) {
      el = document.createElement('p'); el.className = 'admin-volta-inicio'; el.id = 'adminVoltaInicio'; el.hidden = true;
      el.innerHTML = '<a href="#arquitetura" id="adminVoltaInicioLink">← Voltar para A Floresta</a>';
      var abas = wrap.querySelector('.admin-tabs-bar');
      if (abas) abas.parentNode.insertBefore(el, abas.nextSibling); else wrap.insertBefore(el, wrap.firstChild);
    }
    var m = marcaVoltaInicio();
    el.hidden = !(m && /^#admin(\?|$)/.test(location.hash || ''));
    if (m && m.faAbaAdmin && !el.hidden) window.faAdminAbrirAba(m.faAbaAdmin);
  };
  window.addEventListener('hashchange', function () { window.faAdminAtualizarVoltaInicio(); });
  window.addEventListener('popstate', function () { window.faAdminAtualizarVoltaInicio(); });

  /* TAXONOMIA ABERTA A PARTIR DE OUTRA TELA (Gestão da Floresta, atalhos): a Taxonomia é a área #arquitetura?arq=taxonomia
     da Gestão, e a origem é a do faNav — a mesma de toda a Floresta. A Taxonomia mostra "← Voltar para <origem>" só com
     essa marca, nos três espaços; o retorno é o Voltar do navegador, conferido. Entrar direto não inventa origem. Nada aqui
     descarta o que está sendo editado na Taxonomia: o estado dela fica na memória enquanto a área está escondida. */
  function noAdmin() { return /^#admin(\?|$)/.test(location.hash || ''); }
  window.faAdminOrigemTaxonomia = function () {
    if (!/^#arquitetura\?(?:[^#]*&)?arq=taxonomia(&|$)/.test(location.hash || '')) return null;
    return window.faNav ? window.faNav.origem() : null;
  };
  /* só para quem tem a Taxonomia (admin geral) — nunca um atalho para área inacessível */
  window.faAdminPodeTaxonomia = function () {
    var A = window.faAuth, s = A && A.getSession && A.getSession();
    return !!(s && A.isAdmin && A.isAdmin(s.email));
  };
  window.faAdminIrTaxonomiaComOrigem = function (dominio) {
    if (!window.faAdminPodeTaxonomia() || !window.faNav) return false;
    window.faNav.ir('#arquitetura?arq=taxonomia' + (dominio ? '&dominio=' + encodeURIComponent(dominio) : ''));
    return true;
  };
  /* RETORNO À ORIGEM, CONFERIDO: o Voltar do navegador devolve a mesma área e a mesma posição; se ele não levar ao endereço
     de origem (histórico diferente do esperado — outra aba, entradas intermediárias), vai direto ao endereço guardado e reabre
     a aba. Nunca deixa a pessoa num lugar diferente do prometido pelo botão. Usado pela Taxonomia e pelo Mapa (aberto do ADMIN). */
  window.faVoltarParaOrigem = function (hash, aba) {
    if (!hash) return;
    var chegou = false;
    function conferir() {
      window.removeEventListener('popstate', aoVoltar);
      if (location.hash === hash) { if (aba) window.faAdminAbrirAba(aba); return; }
      location.hash = hash; /* fallback: o histórico não levava à origem */
      if (aba) setTimeout(function () { window.faAdminAbrirAba(aba); }, 0);
    }
    function aoVoltar() { if (chegou) return; chegou = true; setTimeout(conferir, 0); }
    window.addEventListener('popstate', aoVoltar);
    history.back();
    setTimeout(function () { if (!chegou) { chegou = true; conferir(); } }, 700); /* sem entrada anterior: nada voltou */
  };
  /* NAVEGAÇÃO COM ORIGEM (faNav) — uma tela aberta a partir de outra guarda, na entrada do histórico, de onde veio
     (navOrigem: endereço, rótulo e, no ADMIN, a aba). O botão de retorno da tela usa essa origem quando ela existe
     ("← Voltar para o Posicionamento", "← Voltar para Trabalhos de avaliação"…) e volta pelo retorno conferido acima;
     sem marca (link direto, F5 de entrada sem origem, entrada pela própria tela), cada tela mantém o retorno de sempre.
     As telas que empilham entradas próprias copiam a marca (faNav.comOrigem), para a origem não se perder no caminho.
     avp:1 nas entradas criadas aqui: a área Avaliação não as reescreve. */
  var ROTULOS_ORIGEM = [
    /* Gestão da Floresta (#arquitetura?arq=<área>; o antigo #admin?arq= é reescrito): antes das demais, porque o endereço
       de uma área pode levar parâmetros de volta (&po=, &objeto=) */
    [/^#(?:arquitetura|admin)\?arq=taxonomia/, 'a Taxonomia'],
    [/^#(?:arquitetura|admin)\?arq=estruturas/, 'as Estruturas do Mapa da Floresta'],
    [/^#(?:arquitetura|admin)\?arq=documentacao/, 'a Documentação'],
    [/^#(?:arquitetura|admin)\?arq=/, 'a Gestão da Floresta'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?(tr=1|mf=catalogo)(&.*)?&item=/, 'o registro'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?(tr=1|mf=catalogo)/, 'os Trabalhos'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?po=(lista|todas|atuacoes)(&|$)/, 'os Posicionamentos'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?po=/, 'o Posicionamento'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?sq=/, 'a Adequação à Squad'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?mf=mapa/, 'o Mapa da Floresta'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?an=/, 'a Análise Organizacional'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?(avp|editar)=/, 'a avaliação de Produto/Serviço'],
    [/^#(?:arquitetura|avaliacoes)\?(.*&)?av=/, 'as avaliações de Produto/Serviço'],
    [/^#(?:arquitetura|avaliacoes)$/, 'A Floresta'],
    [/^#admin/, 'o ADMIN']
  ];
  function rotuloOrigem(hash) { for (var i = 0; i < ROTULOS_ORIGEM.length; i++) if (ROTULOS_ORIGEM[i][0].test(hash || '')) return ROTULOS_ORIGEM[i][1]; return 'a tela anterior'; }
  function origemValida(o) { return !!(o && typeof o.hash === 'string' && /^#(arquitetura|avaliacoes|admin)(\?|$)/.test(o.hash)); }
  window.faNav = {
    rotuloOrigem: rotuloOrigem,
    /* a origem registrada na entrada atual (ou null) */
    origem: function () { var st = history.state; return st && origemValida(st.navOrigem) ? st.navOrigem : null; },
    /* "← Voltar para …" da origem atual, ou o rótulo padrão da tela */
    rotuloVoltar: function (padrao) { var o = window.faNav.origem(); return o ? '← Voltar para ' + o.rotulo : padrao; },
    /* abre o destino guardando a tela atual como origem (opts.rotulo/opts.aba opcionais; opts.estado: chaves a mais) */
    ir: function (destino, opts) {
      opts = opts || {};
      var aqui = location.hash || '#home';
      var o = { hash: aqui, rotulo: opts.rotulo || rotuloOrigem(aqui) };
      if (opts.aba) o.aba = opts.aba; else if (/^#admin/.test(aqui)) { var at = document.querySelector('.admin-tab-btn.active'); if (at) o.aba = at.dataset.panel; }
      var st = { avp: 1, seq: Date.now(), origem: null, navOrigem: o };
      if (opts.estado) Object.keys(opts.estado).forEach(function (k) { st[k] = opts.estado[k]; });
      /* a entrada nasce JÁ com a origem (pushState) e só então as telas são avisadas, como o navegador faria numa troca de
         endereço — trocar location.hash avisava as telas (popstate) antes de a marca existir e o rótulo saía sem origem */
      var antes = location.href, ev = null;
      try { ev = new HashChangeEvent('hashchange', { oldURL: antes, newURL: antes.split('#')[0] + destino }); } catch (e) { ev = null; }
      if (ev) { history.pushState(st, '', destino); window.dispatchEvent(ev); }
      else { location.hash = destino; history.replaceState(st, '', location.href); } /* navegador sem HashChangeEvent */
    },
    /* estado novo para um pushState da própria tela, levando a origem da entrada atual */
    comOrigem: function (estado) { var o = window.faNav.origem(); if (o && !estado.navOrigem) estado.navOrigem = o; return estado; },
    /* volta à origem registrada (conferido); devolve false se não há origem */
    voltar: function () { var o = window.faNav.origem(); if (!o) return false; window.faVoltarParaOrigem(o.hash, o.aba); return true; },
    /* liga cliques em links simples (<a href="#…">) para abrirem com origem — Ctrl/Cmd/Shift continuam abrindo em outra aba */
    ligarLinks: function (raiz, seletor, opts) {
      if (!raiz) return;
      Array.prototype.forEach.call(raiz.querySelectorAll(seletor), function (a) {
        if (a._faNav) return; a._faNav = true;
        a.addEventListener('click', function (ev) {
          if (ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.defaultPrevented) return;
          var h = a.getAttribute('href'); if (!h || h.charAt(0) !== '#') return;
          ev.preventDefault(); window.faNav.ir(h, opts);
        });
      });
    }
  };
  window.faAdminVoltarDaTaxonomia = function () { var o = window.faAdminOrigemTaxonomia(); if (o) window.faVoltarParaOrigem(o.hash, o.aba); };
  /* Voltar/Avançar e F5 numa entrada marcada: reabre a aba registrada (e, na origem, a posição em que a pessoa estava) */
  function aplicarAbaDoHistorico() {
    var st = history.state;
    if (!st || !st.faAbaAtual || !noAdmin()) return;
    if (!window.faAdminAbrirAba(st.faAbaAtual)) return;
    if (st.faAbaAtual === 'adminPanelArquitetura' && typeof st.faRolagem === 'number') {
      var y = st.faRolagem;
      requestAnimationFrame(function () { window.scrollTo(0, y); });
    }
  }
  window.addEventListener('popstate', aplicarAbaDoHistorico);

  document.addEventListener('DOMContentLoaded', function () {
    if (window.faRouter) window.faRouter.onPageInit('admin', initAdmin);
    window.faAdminAtualizarVoltaInicio(); /* F5 numa entrada marcada pelo atalho do Início */
    aplicarAbaDoHistorico(); /* F5 numa entrada marcada pela Taxonomia aberta de "Avaliações e Mapa" */

    /* Tab switching inside admin */
    document.querySelectorAll('.admin-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = btn.dataset.panel;
        ativarAba(target);
        var stAba = history.state;
        if (stAba && (stAba.faTaxOrigem || stAba.faAbaAtual)) {
          var limpo = {}; Object.keys(stAba).forEach(function (k) { if (k !== 'faTaxOrigem' && k !== 'faAbaAtual' && k !== 'faRolagem') limpo[k] = stAba[k]; });
          history.replaceState(limpo, '', location.hash);
        }
        if (target !== 'adminPanelArquitetura' && /[?&]arq=/.test(location.hash)) history.replaceState(history.state, '', '#admin');
        else if (target === 'adminPanelArquitetura') window.dispatchEvent(new CustomEvent('fa-admin-aba-arquitetura'));
      });
    });
  });

  function emailKey(e) {
    return (e || '').toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
  }

  const SUPER_ADMINS = ['tatianefdirene@previ.com.br', 'danielfrazao@previ.com.br'];
  window.faSuperAdmins = SUPER_ADMINS;

  var _aguardandoAuth = false;

  function initAdmin() {
    var sess = window.faAuth && window.faAuth.getSession();
    /* Ao abrir #admin direto (link salvo, F5, endereço digitado), o router
       dispara este init ANTES do Firebase resolver a sessão. Sem esperar o
       fa-auth-ready, a função retornava em silêncio e o painel inteiro ficava
       preso nos "Carregando…" estáticos do HTML, sem erro no console. */
    if (!sess) {
      if (_aguardandoAuth) return;
      _aguardandoAuth = true;
      window.addEventListener('fa-auth-ready', function onReady() {
        window.removeEventListener('fa-auth-ready', onReady);
        _aguardandoAuth = false;
        initAdmin();
      });
      return;
    }
    /* isAdmin() responde false enquanto a leitura de fa-admins não volta.
       Como este return é definitivo — initAdmin não roda de novo sozinho —
       sair aqui cedo demais deixava o painel inteiro sem carregar, com as
       abas presas em "Carregando…". Espera a lista antes de desistir. */
    if (window.faAuth.isAdminReady && !window.faAuth.isAdminReady()) {
      window.addEventListener('fa-admin-ready', function onAdm() {
        window.removeEventListener('fa-admin-ready', onAdm);
        initAdmin();
      });
      return;
    }
    if (!window.faAuth.isAdmin(sess.email)) {
      /* Não é admin geral. Quem tem o tipo "Avaliação + Configuração" entra
         aqui SÓ para a aba Avaliação e Mapa — nenhum outro carregador roda (nem as
         migrações, que gravam dados), e as regras do banco barram o resto
         mesmo que alguém chame direto. O tipo vem de OUTRA leitura: "ainda não
         sei" espera, só "sei que não" desiste. */
      if (window.faAuth.isAvaliacaoReady && !window.faAuth.isAvaliacaoReady()) {
        window.addEventListener('fa-avaliacao-ready', function onAv() {
          window.removeEventListener('fa-avaliacao-ready', onAv);
          initAdmin();
        });
        return;
      }
      if (window.faAuth.isAdminRestrito && window.faAuth.isAdminRestrito()) initAdminArquitetura();
      return;
    }
    /* Quem entra aqui como admin geral na MESMA página em que antes esteve o admin restrito
       (sem recarregar) encontraria o cabeçalho do ADMIN ainda escondido por ele. */
    restaurarAdminCompleto();
    migrateNameCase();
    migrarEsperaPorOrigem();
    migrarEsperaEventoKey();
    seedMissaoJornadaImersao();
    /* Cria o treinamento que já existia (ligado aos eventos de hoje) antes de
       desenhar a aba, senão a primeira carga a mostraria vazia. */
    seedTreinamentoPadrao(function () { loadTreinamentos(); });
    loadInterests();
    loadRepoAdmin();
    loadCadastrados();
    loadAdmins();
    loadTiposAtividade();
    loadDiretores();
    loadGerentes();
    loadOutrosPublicos();
    loadFacilitadores();
    loadSorteios();
    if (window.faInitPedidos) window.faInitPedidos();
    if (window.faInitDashboard) window.faInitDashboard();
    if (window.faInitPainelAdmin) window.faInitPainelAdmin();
    /* Avaliações e Mapa e Taxonomia: na Gestão da Floresta (avaliacao-produto.js sobe os módulos ao abrir #arquitetura?arq=…) */
    initCertificados();
    window.faAdminAtualizarVoltaInicio();
    aplicarAbaDoHistorico();
  }

  /* "Avaliação + Configuração" (sem ser admin geral): a área dela — Avaliações e Mapa — é a Gestão da Floresta, dentro de
     A FLORESTA; no ADMIN não há nada para esse perfil. O router já redireciona quando o perfil é conhecido; aqui cobre o
     caso de ele chegar depois de o ADMIN abrir (rede lenta). As regras do banco seguem negando o resto. */
  function restaurarAdminCompleto() { /* o ADMIN não esconde mais abas para o perfil restrito: nada a desfazer */ }
  function initAdminArquitetura() {
    if (/^#admin(\?|$)/.test(location.hash || '')) location.replace('#arquitetura?arq=inicio');
  }

  /* fa-espera guardava UMA entrada por pessoa. Agora guarda uma por pessoa e
     por origem — fa-espera/<eKey>/<turma ou "lista"> —, porque a estrutura
     antiga fazia a segunda migração escrever por cima da primeira e levar
     junto a data do interesse original, que é o que ordena a fila.

     Esta conversão é mecânica: cada registro antigo desce um nível, para
     debaixo da origem que ele já declarava. Nenhum dado é inventado, e as
     entradas que já se perderam na sobrescrita continuam perdidas — a
     informação para recriá-las não está mais aqui. Roda a cada carga do
     painel e não faz nada quando não há o que converter. */
  function migrarEsperaPorOrigem() {
    firebase.database().ref('fa-espera').once('value', function (snap) {
      var data = snap.val() || {};
      var updates = {};
      Object.keys(data).forEach(function (eKey) {
        var v = data[eKey];
        /* Formato novo já não tem os campos da pessoa na raiz do nó. */
        if (!v || typeof v !== 'object' || !v.email) return;
        var origem = v.migratedFrom || (window.faTurmasUtil && window.faTurmasUtil.ORIGEM_DIRETA) || 'lista';
        var novo = {};
        novo[origem] = v;
        /* Substitui o nó inteiro: escrever o filho e apagar o pai no mesmo
           update seriam caminhos sobrepostos, que o Firebase recusa. */
        updates['fa-espera/' + eKey] = novo;
      });
      if (Object.keys(updates).length) firebase.database().ref().update(updates);
    });
  }

  /* Preenche o eventoKey que falta em registros ANTIGOS da fila. Não é uma
     regra permanente do sistema: daqui em diante ninguém entra na fila sem
     evento, porque o card de espera é de UM evento e a pessoa escolhe em
     qual entrar (renderEsperaCard em app.js). O sistema não adivinha nada —
     quem entra, diz.

     O que sobrou para consertar é dado de antes disso existir, e vem de dois
     lugares:

     1. Migrado de uma turma (fa-espera/<eKey>/<turmaKey>): a turma já sabe o
        evento dela, em turmas/<turmaKey>/eventoKey. Basta copiar.

     2. Entrado direto pelo card do site, quando o card ainda era um só e não
        perguntava o evento. Naquela época o card exigia que o evento tivesse
        turma, então esses registros são todos do único evento que chegou a
        ter turma — nenhum outro podia ter fila. Por isso a conta aqui é de
        eventos COM TURMA, e não de eventos: um evento cadastrado e ainda
        vazio não muda nada, e não pode fazer estes registros voltarem para o
        limbo.

        Atenção ao ler isto: a fila HOJE não depende mais de turma — evento
        sem turma nenhuma pode ter fila. Isso não invalida a conta acima, que
        é sobre registros antigos, gravados sob a regra antiga; só quer dizer
        que "evento com turma" aqui é uma marca de época, não a regra atual.

     Se algum dia dois eventos tiverem turma E ainda houver registro sem
     dono, esta função não escolhe por conta própria: deixa como está, na
     seção "sem evento" do painel, para o admin resolver.

     Roda a cada carga do painel e só grava o que ainda falta — idempotente. */
  function migrarEsperaEventoKey() {
    firebase.database().ref('fa-espera').once('value', function (espSnap) {
      var esp = espSnap.val() || {};
      firebase.database().ref('turmas').once('value', function (tSnap) {
        var turmasVal = tSnap.val() || {};
        firebase.database().ref('eventos').once('value', function (evSnap) {
          var eventosVal = evSnap.val() || {};
          /* Evento sem turma nunca teve card de espera, então nunca teve fila:
             fica fora da conta de "quem poderia ser o dono destas órfãs". */
          var comTurma = [];
          Object.keys(turmasVal).forEach(function (tk) {
            var ek = turmasVal[tk] && turmasVal[tk].eventoKey;
            if (ek && eventosVal[ek] && comTurma.indexOf(ek) === -1) comTurma.push(ek);
          });
          var evUnico = comTurma.length === 1 ? comTurma[0] : '';
          var updates = {};
          Object.keys(esp).forEach(function (eKey) {
            var pessoa = esp[eKey];
            if (!pessoa || typeof pessoa !== 'object' || pessoa.email) return; /* formato antigo, ainda não convertido */
            Object.keys(pessoa).forEach(function (origem) {
              var entry = pessoa[origem];
              if (!entry || typeof entry !== 'object' || entry.eventoKey) return;
              var turma = turmasVal[origem];
              var destino = (turma && turma.eventoKey) || evUnico;
              if (destino) {
                updates['fa-espera/' + eKey + '/' + origem + '/eventoKey'] = destino;
              }
            });
          });
          if (Object.keys(updates).length) firebase.database().ref().update(updates);
        });
      });
    });
  }

  /* O bloco "A Missão / Como funciona / Plano de Voo" era HTML fixo na
     página Turmas, descrevendo só a Jornada de Imersão. Virou conteúdo por
     evento (missaoTitulo/missaoTexto/topicos/itinerario) — sem esta
     migração, o evento que já existe em produção ficaria sem esse conteúdo
     até alguém preencher no painel, e o texto sumiria do site público de uma
     hora pra outra. Roda uma vez: só grava se o nome bater exatamente com o
     que já está em produção E o evento ainda não tiver itinerário — não
     sobrescreve o que o admin já tiver editado. Não inventa texto novo, só
     transporta o que já existia na página, agora editável. */
  function seedMissaoJornadaImersao() {
    var NOME_ALVO = 'FORÇA ÁGIL · JORNADA DE IMERSÃO';
    firebase.database().ref('eventos').once('value', function (snap) {
      var val = snap.val() || {};
      var updates = {};
      Object.keys(val).forEach(function (key) {
        var e = val[key] || {};
        if ((e.nome || '').trim().toUpperCase() !== NOME_ALVO) return;
        if (e.itinerario && e.itinerario.length) return;
        updates['eventos/' + key + '/missaoTitulo'] = 'Oficina de Agilidade Organizacional';
        updates['eventos/' + key + '/missaoTexto']  =
          'Eficiência com foco no futuro: trabalhar de forma mais simples, colaborativa e com propósito — para que cada entrega faça diferença na vida dos associados.';
        updates['eventos/' + key + '/topicos'] =
          'Serão abordados: fundamentos ágeis, OKR, Scrum, Design Thinking, leitura de cenário, resolução de problemas, liderança e prototipação. Não é necessário nenhum conhecimento prévio.';
        updates['eventos/' + key + '/itinerario'] = [
          'O Despertar da Força', 'A Postura do Guardião', 'Prova da Força', 'O Confronto Interior', 'O Julgamento Jedi'
        ];
      });
      if (Object.keys(updates).length) firebase.database().ref().update(updates);
    });
  }

  function migrateNameCase() {
    /* fa-admins: estrutura plana { key: { name, email } } */
    ['fa-admins'].forEach(function (path) {
      firebase.database().ref(path).once('value', function (snap) {
        const data = snap.val() || {};
        const updates = {};
        Object.entries(data).forEach(function (entry) {
          const key = entry[0], p = entry[1];
          const newName  = (p.name  || '').toUpperCase();
          const newEmail = (p.email || '').toLowerCase();
          if (p.name !== newName || p.email !== newEmail) {
            updates[path + '/' + key + '/name']  = newName;
            updates[path + '/' + key + '/email'] = newEmail;
          }
        });
        if (Object.keys(updates).length) firebase.database().ref().update(updates);
      });
    });

    /* turmas-interesse: estrutura { turmaKey: { eKey: { name, email } } } */
    firebase.database().ref('turmas-interesse').once('value', function (snap) {
      const data = snap.val() || {};
      const updates = {};
      Object.entries(data).forEach(function (tEntry) {
        const turmaKey = tEntry[0], pessoas = tEntry[1] || {};
        Object.entries(pessoas).forEach(function (pEntry) {
          const eKey = pEntry[0], p = pEntry[1];
          if (!p || typeof p !== 'object') return;
          const newName = (p.name || '').toUpperCase();
          if (p.name && p.name !== newName) {
            updates['turmas-interesse/' + turmaKey + '/' + eKey + '/name'] = newName;
          }
        });
      });
      if (Object.keys(updates).length) firebase.database().ref().update(updates);
    });
  }

  /* Frequência mínima para o certificado: o parâmetro do EVENTO ("Frequência mínima p/ certificado (%)",
     eventos/<ev>/percentualMinimo; ausente = 75), o mesmo que a Minha Área e os Certificados usam. Antes a tabela da
     turma, o CSV e a lista de presença usavam 75% fixo. */
  function percentualMinimoDaTurma(t) {
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === (t && t.eventoKey); })[0];
    var p = Number(ev && ev.percentualMinimo);
    return p > 0 ? p : 75;
  }
  function minimoDiasDaTurma(t) { return Math.ceil((t.dias || []).length * percentualMinimoDaTurma(t) / 100); }

  /* Turmas não são mais fixas — vêm de turmas/ no Firebase, editável pelo admin
     (criar, excluir, adicionar/remover datas). loadTurmasList() repopula isto
     antes de qualquer tela do admin que precise da lista. */
  var TURMAS_LIST = [];

  function loadTurmasList(cb) {
    firebase.database().ref('turmas').once('value', function (snap) {
      var val = snap.val() || {};
      TURMAS_LIST = Object.keys(val).map(function (key) {
        var t = val[key] || {};
        var dias = (t.dias || []).slice().sort();
        var fmt = window.faTurmasUtil.formatDias(dias);
        return { key: key, label: t.label || key.toUpperCase(), dates: fmt.dates, dias: dias, order: t.order || 0, cmflexLink: t.cmflexLink || '', eventoKey: t.eventoKey || '', avaliacaoHabilitada: !!t.avaliacaoHabilitada, resultadoEsperado: t.resultadoEsperado || '', publicoRestrito: !!t.publicoRestrito, horarioInicio: t.horarioInicio || '09:00', horarioFim: t.horarioFim || '13:00', sala: t.sala || '',
          vagas: window.faTurmasUtil.vagasDaTurma(t), publicoCargo: window.faTurmasUtil.cargoDaTurma(t) };
      }).sort(function (a, b) { return a.order - b.order; });
      cb();
    });
  }

  /* Sempre chama de volta: com a lista lida (ok=true) ou dizendo que não deu
     (ok=false). Sem isto, uma leitura que falha deixava a aba Eventos inteira
     presa em "Carregando dados…" — a lista é de uma feature opcional, não
     pode derrubar o painel que a admin usa no dia da oficina. */
  function lerPublico(cb) {
    /* As duas listas viajam juntas porque o card da turma precisa das duas
       para decidir: a turma pode ser restrita, o evento dela pode ser, ou os
       dois. Uma só falhar já basta para o painel não saber responder quem
       pode entrar, então ok é o E das duas leituras — meio conhecimento
       decidiria errado com a cara de quem sabe. */
    var listas = Promise.all([
      firebase.database().ref('turmas-publico').once('value'),
      firebase.database().ref('eventos-publico').once('value')
    ]).then(function (snaps) { return { pub: snaps[0].val() || {}, pubEv: snaps[1].val() || {}, ok: true }; },
      function () { return { pub: {}, pubEv: {}, ok: false }; });
    /* Gerentes e diretores, lidos uma vez e em paralelo, só para o selo "Fora do público atual" (sinalizacaoForaDoPublico):
       ok próprio, porque falhar aqui não muda nada do que as portas recusam — só impede o painel de dizer quem saiu do
       público por cargo ou por diretores. */
    var cargos = Promise.all([
      firebase.database().ref('fa-gerentes').once('value'),
      firebase.database().ref('fa-diretores').once('value')
    ]).then(function (snaps) { return { gerentes: snaps[0].val() || {}, diretores: snaps[1].val() || {}, ok: true }; },
      function () { return { gerentes: null, diretores: null, ok: false }; });
    /* a ativação dos públicos (publicos-config/ativo) e, com ela ligada, Outros públicos: a lista inteira só os super-admins
       leem (D6); o admin comum lê só os registros de quem tem vínculo ativo numa turma (um por pessoa). Falha = null. */
    var db = firebase.database();
    var publicos = db.ref('publicos-config/ativo').once('value').then(function (s) { return s.val() === true; }, function () { return null; })
      .then(function (ativo) {
        if (ativo !== true) return { ativo: ativo, outros: ativo === false ? {} : null };
        return db.ref('fa-outros-publicos').once('value').then(function (s) { return { ativo: true, outros: s.val() || {} }; }, function () {
          return db.ref('turmas-interesse').once('value').then(function (si) { return si.val() || {}; }, function () { return null; }).then(function (interesses) {
          if (!interesses) return { ativo: true, outros: null };
          var chaves = {};
          Object.keys(interesses || {}).forEach(function (tk) { Object.keys(interesses[tk] || {}).forEach(function (k) {
            var r = interesses[tk][k]; if (r && !r.removed && r.status !== 'removido') chaves[k] = true; }); });
          var outros = {}, falhou = false;
          return Promise.all(Object.keys(chaves).map(function (k) {
            return db.ref('fa-outros-publicos/' + k + '/categorias').once('value').then(function (s) { if (s.val()) outros[k] = { categorias: s.val() }; }, function () { falhou = true; });
          })).then(function () { return { ativo: true, outros: falhou ? null : outros }; });
          });
        });
      });
    Promise.all([listas, cargos, publicos]).then(function (r) {
      r[1].ativo = r[2].ativo; r[1].outros = r[2].outros;
      _publicosAtivo = r[2].ativo;
      cb(r[0].pub, r[0].pubEv, r[0].ok, r[1]);
    });
  }

  /* Eventos — entidade que agrupa turmas. Armazena nome e carga horária
     para que múltiplas turmas do mesmo evento compartilhem esses dados. */
  var EVENTOS_LIST = [];

  function loadEventosList(cb) {
    firebase.database().ref('eventos').once('value', function (snap) {
      var val = snap.val() || {};
      EVENTOS_LIST = Object.keys(val).map(function (key) {
        var e = val[key] || {};
        return {
          key: key, nome: e.nome || '', cargaHoraria: e.cargaHoraria || '20',
          percentualMinimo: Number(e.percentualMinimo || 75), order: e.order || 0,
          missaoTitulo: e.missaoTitulo || '', missaoTexto: e.missaoTexto || '',
          topicos: e.topicos || '', itinerario: e.itinerario || [],
          /* Ausente = ligada/publicado. Evento criado antes destes controles
             existirem continua como sempre esteve, sem migração. */
          esperaAtiva: e.esperaAtiva !== false,
          publicado: e.publicado !== false,
          restritoADiretores: !!e.restritoADiretores,
          publicoRestrito: !!e.publicoRestrito,
          /* quem VÊ o evento na página Turmas (ausente = 'elegivel'): faTurmasUtil.visibilidadeDoEvento */
          visibilidade: window.faTurmasUtil.visibilidadeDoEvento(e),
          visibilidadeGravada: e.visibilidade !== undefined,
          bloqueiaParticipantesDe: e.bloqueiaParticipantesDe || null,
          umaTurmaPorPessoa: !!e.umaTurmaPorPessoa,
          dispensaCmflex: !!e.dispensaCmflex,
          vagasPorTurma: e.vagasPorTurma || 0,
          umaTurmaComEventos: e.umaTurmaComEventos || null,
          modalidadeLabel: e.modalidadeLabel || '', modalidadeDesc: e.modalidadeDesc || '',
          publicoLabel: e.publicoLabel || '', publicoDesc: e.publicoDesc || '',
          formato: e.formato || 'presencial'
        };
      }).sort(function (a, b) { return a.order - b.order; });
      cb();
    });
  }

  function eventoLabel(key) {
    var ev = EVENTOS_LIST.filter(function (x) { return x.key === key; })[0];
    return ev ? ev.nome : key;
  }

  function turmaLabel(key) {
    var t = TURMAS_LIST.filter(function (x) { return x.key === key; })[0];
    return t ? t.label : key;
  }

  function turmaEventoKey(key) {
    var t = TURMAS_LIST.filter(function (x) { return x.key === key; })[0];
    return (t && t.eventoKey) || '';
  }
  /* evento que não usa o CMFlex (eventos/<ev>/dispensaCmflex; ausente = usa, como sempre foi): muda só os textos —
     o fluxo é o mesmo (interesse → o admin confirma → inscrita) */
  function eventoDispensaCmflex(eventoKey) {
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === eventoKey; })[0];
    return !!(ev && ev.dispensaCmflex);
  }

  function fmtDia(iso) {
    /* "2026-08-11" → "11/08" */
    var p = iso.split('-');
    return p[2] + '/' + p[1];
  }

  /* Datas dos encontros com mês e ano, para ler sem abrir a turma — t.dates sai sem mês quando a turma é de um mês só
     ("10, 12 e 14"), porque no site o mês está no rótulo ao lado; no painel e na lista de presença não está. */
  function datasDaTurma(t) { return window.faTurmasUtil.periodoCertificado(t && t.dias) || (t && t.dates) || ''; }
  /* Período do evento: do primeiro ao último encontro das turmas dele ("03/11/2026 a 03/12/2026") */
  function periodoDoEvento(turmas) {
    var dias = [];
    (turmas || []).forEach(function (t) { dias = dias.concat(t.dias || []); });
    dias = dias.filter(Boolean).sort();
    if (!dias.length) return '';
    var f = window.faTurmasUtil.formatISOBr;
    return dias[0] === dias[dias.length - 1] ? f(dias[0]) : f(dias[0]) + ' a ' + f(dias[dias.length - 1]);
  }
  /* "2026-11-10" → "ter 10/11/2026" (dia local, nunca UTC) */
  function diaComSemana(iso) {
    var p = String(iso || '').split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] + ' ' + window.faTurmasUtil.formatISOBr(iso);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  /* Ordem de exibição das pessoas: alfabética pelo nome. O Firebase devolve
     os registros na ordem das chaves (que são derivadas do e-mail), então
     sem isto a lista sai ordenada por e-mail — parece alfabética no começo
     e desanda logo em seguida. localeCompare com 'pt-BR' e sensitivity
     'base' faz acento e caixa não mudarem a posição (ANDRÉA junto de
     ANDREA); empate cai no e-mail, que é único. */
  function cmpNome(a, b) {
    var n = String((a && a.name) || '').trim();
    var m = String((b && b.name) || '').trim();
    /* registro sem nome (importação incompleta) vai para o fim, não para o topo */
    if (!n !== !m) return n ? -1 : 1;
    var r = n.localeCompare(m, 'pt-BR', { sensitivity: 'base' });
    if (r) return r;
    return String((a && a.email) || '').localeCompare(String((b && b.email) || ''), 'pt-BR', { sensitivity: 'base' });
  }

  /* Um único lugar no painel responde "essa pessoa está inscrita?".
     A resposta exige os DOIS campos, igual ao resto do sistema (auth.js
     isInscrito, aluno.js, dashboard.js, avaliacao.js): status 'inscrito'
     E confirmedByAdmin. Existe como função porque o painel faz essa mesma
     pergunta em quatro lugares — contagem do cabeçalho, filtro
     "Confirmados", pool do sorteio e a linha da tabela — e eles precisam
     concordar entre si. Quando divergiram, o cabeçalho dizia "1 confirmado"
     e a linha do único confirmado aparecia como pendente. */
  function inscricaoValida(r) {
    return !!(r && !r.removed && r.status === 'inscrito' && r.confirmedByAdmin);
  }
  /* Registro com o status mas sem quem confirmou: não vale como inscrição,
     e é o que o selo "Confirmação incompleta" denuncia na tabela. */
  function confirmacaoIncompletaDe(r) {
    return !!(r && !r.removed && r.status === 'inscrito' && !r.confirmedByAdmin);
  }

  /* O contrário de inscricaoValida, do lado de quem ESCREVE: as portas que
     criam o registro inteiro montam por aqui, para que um campo novo não
     precise ser lembrado em cada uma delas. É a lição do PR #113 (ver a
     skill criterio-de-estado): quando a leitura passou a exigir os DOIS
     campos, uma porta continuou gravando só o status e produziu gente
     "inscrita" sem acesso a nada, em silêncio, por 27 dias.

     Quem chama com 'inscrito' precisa de sessão de admin — gravar
     confirmedByAdmin: null APAGA o campo no Realtime Database, que é a
     mesma escrita do Desconfirmar. */
  function registroInscricaoAdmin(pessoa, status, sess, quando) {
    var adminName = sess ? (sess.name || sess.email) : 'Admin';
    var reg = {
      name:  window.faTurmasUtil.nomePessoa(pessoa.name),
      email: (pessoa.email || '').toLowerCase(),
      area:  pessoa.area || '',
      date: quando,
      status: status,
      addedByAdmin: true,
      addedByAdminName: adminName
    };
    if (status === 'inscrito') {
      reg.confirmedByAdmin = sess.email;
      reg.confirmedByAdminName = adminName;
      reg.confirmedDate = quando;
    }
    return reg;
  }

  /* ---- Público restrito da turma -----------------------------------------
     Turma marcada "publicoRestrito" só admite quem está na lista dela
     (turmas-publico/<turma>/<chave do e-mail>). A lista NÃO é só sobre o que
     a pessoa vê: ela é a fonte da verdade de quem pode estar na turma, e vale
     também para as portas do painel. Querer incluir alguém de fora é incluir
     na lista primeiro — é isso que mantém a lista verdadeira, em vez de
     virar enfeite ao lado de uma turma que aceita qualquer um por outro
     caminho.

     Por isso o critério é UMA função, como manda a skill criterio-de-estado:
     as portas que produzem "estar na turma" — Confirmar, "＋ Participante" e
     a movimentação para uma turma (movimentarParaTurma) — perguntam todas aqui. Acrescentar uma exigência
     nova se faz mudando esta função, nunca as três cópias. O lado público
     (app.js) faz a mesma pergunta com os mesmos dois dados. */
  /* turmas-config da última carga do painel (encerrada etc.): o "Já realizado" das listas de eventos do formulário */
  var _configTurmasAdmin = {};
  /* turmas-interesse da última carga do painel: o selo "Fora das regras do evento" e a exceção já gravada num registro */
  var _interessesAdmin = {};
  /* 02/12/2026 (decisão da dona): etiqueta "não vai fazer" na linha da pessoa na turma (nao-participa, só a marca).
     Lida à parte, sem atrasar a lista: chega depois e marca as linhas já desenhadas; leitura que falha só deixa sem
     etiqueta (a confirmação avisa de novo, lerNaoVaiFazer). 20/12/2026 (vários programas): a marca é por programa e só
     aparece na turma de um evento que faz parte do programa em que a pessoa está marcada (turma sem evento: só o
     programa principal). */
  var _naoVaiAdmin = {};       /* { [programa]: { [emailKey]: true } } */
  var _eventosProgAdmin = {};  /* { [programa]: { [eventoKey]: true } } */
  var _programasAdmin = null;  /* [{ id, nome }] na ordem do cadastro; null = ainda não lido */
  /* 21/12/2026: etiqueta em cada evento de ADMIN › Eventos com os programas de que ele faz parte (ou "em nenhum
     programa") — para saber o que está ligado a quê sem abrir a configuração de cada programa. */
  function textoProgramasDoEvento(evKey) {
    if (!_programasAdmin) return '';
    var nomes = _programasAdmin.filter(function (p) { return !!(_eventosProgAdmin[p.id] || {})[evKey]; }).map(function (p) { return p.nome; });
    return nomes.length ? (nomes.length === 1 ? 'programa: ' : 'programas: ') + nomes.join(' · ') : 'em nenhum programa';
  }
  function atualizarSelosProgramas() {
    document.querySelectorAll('#adminInterests [data-ev-programas]').forEach(function (el) {
      var t = textoProgramasDoEvento(el.getAttribute('data-ev-programas'));
      el.textContent = t; el.hidden = !t;
      el.classList.toggle('ev-programas-selo--nenhum', t === 'em nenhum programa');
    });
  }
  function programasDaTurmaAdmin(turmaKey) {
    var PR = window.faProgramas, ev = (turmaPorKey(turmaKey) || {}).eventoKey || '';
    if (!ev) return [PR.PRINCIPAL];
    return Object.keys(_eventosProgAdmin).filter(function (pid) { return !!_eventosProgAdmin[pid][ev]; });
  }
  function marcadaNaoVaiAdmin(eKey, turmaKey) {
    return programasDaTurmaAdmin(turmaKey).some(function (pid) { return !!(_naoVaiAdmin[pid] || {})[eKey]; });
  }
  function seloNaoVaiAdmin(eKey, turmaKey) { return marcadaNaoVaiAdmin(eKey, turmaKey) ? ' <span class="motivo-badge nv-badge" data-nv-badge title="Indicada no Painel do Programa como &quot;não vai fazer&quot;">não vai fazer</span>' : ''; }
  function atualizarSelosNaoVai() {
    document.querySelectorAll('#adminInterests td[data-nv-ekey]').forEach(function (td) {
      var ek = td.getAttribute('data-nv-ekey'), tk = td.getAttribute('data-nv-turma');
      var tem = !!td.querySelector('[data-nv-badge]'), deve = marcadaNaoVaiAdmin(ek, tk);
      if (deve && !tem) td.insertAdjacentHTML('beforeend', seloNaoVaiAdmin(ek, tk));
      if (!deve && tem) td.querySelector('[data-nv-badge]').remove();
    });
  }
  function carregarNaoVaiAdmin() {
    var PR = window.faProgramas, db = firebase.database();
    PR.listar().then(function (lista) {
      return Promise.all(lista.map(function (p) {
        return Promise.all([
          db.ref(PR.caminho(p.id, 'config') + '/eventos').once('value').then(function (s) { return s.val() || {}; }, function () { return {}; }),
          db.ref(PR.caminho(p.id, 'nao-participa')).once('value').then(function (s) { return s.val() || {}; }, function () { return {}; })
        ]).then(function (r) { _eventosProgAdmin[p.id] = r[0]; _naoVaiAdmin[p.id] = r[1]; });
      })).then(function () { _programasAdmin = lista.map(function (p) { return { id: p.id, nome: p.nome }; }); });
    }).then(function () { atualizarSelosNaoVai(); atualizarSelosProgramas(); }, function () { /* sem etiqueta */ });
  }
  var _publicoPorTurma  = {};  /* { [turmaKey]:  { [emailKey]: {name,email,area,...} } } */
  /* Mesma ideia um nível acima: evento marcado "publicoRestrito" só admite
     quem está em eventos-publico/<evento>/<chave do e-mail>, e isso vale para
     TODAS as turmas dele. As duas restrições são independentes e se somam —
     turma restrita dentro de evento restrito exige estar nas duas listas.
     Restringir o evento é o caminho para uma turma fechada a um público
     predefinido sem ter de repetir a mesma lista em cada turma nova. */
  var _publicoPorEvento = {};  /* { [eventoKey]: { [emailKey]: {name,email,area,...} } } */
  /* "Não sei ainda" é diferente de "a lista está vazia" — a lição do PR #111,
     aqui do lado do painel. Se a leitura de turmas-publico falhar, tratar como
     vazia faria o painel recusar TODO MUNDO e acusar toda a turma de estar
     fora da lista, como se a admin tivesse feito algo errado. Então o painel
     diz que não conseguiu verificar: continua recusando (é o lado seguro),
     mas explicando o motivo certo, e não pinta o aviso de divergência. */
  var _publicoResolvido = true;
  /* Gerentes e diretores para o selo "Fora do público atual" — null = ainda não sei; ok=false = a leitura falhou. */
  var _cargosPublico = { gerentes: null, diretores: null, ok: true };
  /* a ativação dos públicos (publicos-config/ativo): true | false | null (não sei) — lida em lerPublico */
  var _publicosAtivo = null;
  /* o perfil de público de uma pessoa, com o que o painel já carregou (lerPublico) — o mesmo formato de
     faTurmasUtil.lerPerfilPublico; null = não sei */
  function perfilDoPainel(k) {
    var cg = _cargosPublico || {};
    return { ativo: cg.ativo === undefined ? null : cg.ativo, gerente: cg.gerentes ? !!cg.gerentes[k] : null,
      gerenteNivel: cg.gerentes ? window.faPublicosNucleo.nivelGerente(cg.gerentes[k]) : null, diretor: cg.diretores ? !!cg.diretores[k] : null,
      categorias: cg.outros ? ((cg.outros[k] && cg.outros[k].categorias) || {}) : null };
  }

  function turmaRestrita(turmaKey) {
    for (var i = 0; i < TURMAS_LIST.length; i++) {
      if (TURMAS_LIST[i].key === turmaKey) return !!TURMAS_LIST[i].publicoRestrito;
    }
    return false;
  }
  function noPublicoDaTurma(turmaKey, eKey) {
    var p = _publicoPorTurma[turmaKey];
    return !!(p && p[eKey]);
  }
  function eventoRestrito(eventoKey) {
    if (!eventoKey) return false;
    for (var i = 0; i < EVENTOS_LIST.length; i++) {
      if (EVENTOS_LIST[i].key === eventoKey) return !!EVENTOS_LIST[i].publicoRestrito;
    }
    return false;
  }
  function noPublicoDoEvento(eventoKey, eKey) {
    var p = _publicoPorEvento[eventoKey];
    return !!(p && p[eKey]);
  }
  function falhaLeituraPublico(alvo) {
    return 'Não consegui ler o público restrito de ' + alvo + ' nesta carga da página.\n\n' +
      'Como só admite quem está na lista, não dá para decidir sem ela — ' +
      'recarregue a página e tente de novo. Nada foi gravado.';
  }

  /* Devolve a mensagem de recusa, ou null quando pode seguir. A mensagem diz
     o conserto: recusar sem dizer como resolver é o que faz a admin achar
     que o site quebrou. */
  function barradoPeloPublico(turmaKey, nome, eKey) {
    var evKey = turmaEventoKey(turmaKey);
    /* O evento é verificado ANTES da turma porque é a restrição mais ampla:
       quem não pode estar no evento não pode estar em turma nenhuma dele, e
       mandar a admin procurar a lista da turma nesse caso é mandar consertar
       no lugar errado. */
    if (eventoRestrito(evKey)) {
      if (!_publicoResolvido) return falhaLeituraPublico('o evento "' + eventoLabel(evKey) + '"');
      if (!noPublicoDoEvento(evKey, eKey)) {
        return (nome || 'Essa pessoa') + ' não está no público restrito do evento "' + eventoLabel(evKey) + '".\n\n' +
          'Este evento só admite quem está na lista dele, em qualquer uma de suas turmas. Para incluir, ' +
          'abra "\u{1F465} Público restrito" no cabeçalho do evento, adicione a pessoa lá e volte aqui.\n\nNada foi gravado.';
      }
    }
    if (!turmaRestrita(turmaKey)) return null;
    if (!_publicoResolvido) {
      return falhaLeituraPublico('a turma "' + turmaLabel(turmaKey) + '"');
    }
    if (noPublicoDaTurma(turmaKey, eKey)) return null;
    return (nome || 'Essa pessoa') + ' não está no público restrito de "' + turmaLabel(turmaKey) + '".\n\n' +
      'Esta turma só admite quem está na lista. Para incluir, abra o menu ⋯ da turma → ' +
      '"\u{1F465} Público restrito", adicione a pessoa lá e volte aqui.\n\nNada foi gravado.';
  }

  /* "FORA DO PÚBLICO ATUAL" — só SINALIZA, nunca grava nem remove: o sistema sinaliza, o admin decide. Vale para quem
     tem vínculo ativo (interesse ou inscrição não removidos) numa turma por vir ou em andamento; turma realizada não
     gera alerta (participação histórica não é inconsistência atual). O critério é faTurmasUtil.foraDoPublicoAtual, com
     as listas e os cargos lidos UMA vez na carga do painel (lerPublico). Devolve { estado, motivos } ou null quando a
     pessoa não é avaliada. */
  function sinalizacaoForaDoPublico(t, r, encerrada) {
    if (!r || r.removed || r.status === 'removido') return null;
    var agora = new Date();
    var hoje = agora.getFullYear() + '-' + String(agora.getMonth() + 1).padStart(2, '0') + '-' + String(agora.getDate()).padStart(2, '0');
    if (window.faTurmasUtil.turmaJaRealizada(t.dias, encerrada, hoje)) return null;
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0] || null;
    var k = emailKey(r.email), cg = _cargosPublico || {};
    var dispensadas = (r.excecaoAdmin && r.excecaoAdmin.regras) || {};
    var pf = perfilDoPainel(k);
    var res = window.faTurmasUtil.foraDoPublicoAtual(t, ev, {
      gerente: pf.gerente, gerenteNivel: pf.gerenteNivel, ativo: pf.ativo, diretorCadastro: pf.diretor, categorias: pf.categorias,
      diretor: cg.diretores ? !!cg.diretores[k] : null,
      naListaEvento: _publicoResolvido ? !!(ev && noPublicoDoEvento(ev.key, k)) : null,
      naListaTurma: _publicoResolvido ? noPublicoDaTurma(t.key, k) : null,
      falhou: !_publicoResolvido || cg.ok === false
    });
    /* a exceção autorizada pelo admin cobre o que ela dispensou (cargo-evento e cargo-turma = "cargo") */
    if (res && res.motivos && res.motivos.length) {
      res.motivos = res.motivos.filter(function (m) { return !dispensadas[m.indexOf('cargo') === 0 ? 'cargo' : m]; });
      if (!res.motivos.length && res.estado === 'incompativel') return null;
    }
    return res;
  }
  /* "FORA DAS REGRAS DO EVENTO" — só SINALIZA: interesse ou inscrição (turma por vir ou em andamento) que contraria a
     participação anterior impeditiva ou "uma turma por pessoa" — por exemplo gravado direto no banco, que não confere essas
     regras. É o mesmo critério da pessoa (faTurmasUtil.conflitosDeParticipacao = regrasDeEntrada), sem o que uma exceção
     autorizada já dispensou. O Confirmar recusa (ou pede a exceção). Nada é gravado nem removido. */
  function sinalizacaoForaDasRegras(t, r, encerrada) {
    if (!r || r.removed || r.status === 'removido' || !t.eventoKey) return null;
    var agora = new Date();
    var hoje = agora.getFullYear() + '-' + String(agora.getMonth() + 1).padStart(2, '0') + '-' + String(agora.getDate()).padStart(2, '0');
    if (window.faTurmasUtil.turmaJaRealizada(t.dias, encerrada, hoje)) return null;
    var eventos = {}, turmas = {};
    EVENTOS_LIST.forEach(function (e) { eventos[e.key] = e; });
    TURMAS_LIST.forEach(function (x) { turmas[x.key] = { eventoKey: x.eventoKey, label: x.label }; });
    var c = window.faTurmasUtil.conflitosDeParticipacao({ eventos: eventos, turmas: turmas, interesses: _interessesAdmin, config: _configTurmasAdmin }, t.eventoKey, emailKey(r.email), t.key);
    var dispensadas = (r.excecaoAdmin && r.excecaoAdmin.regras) || {};
    var textos = [];
    if (c.participacao.length && !dispensadas.participacao) textos.push('já tem interesse ou inscrição em ' + c.participacao.map(function (e) { return e.nome; }).join(', '));
    if (c.umaTurma.length && !dispensadas.umaTurma) textos.push('já está em ' + c.umaTurma.map(function (x) { return '"' + x.label + '"'; }).join(', ') + ' (uma turma por pessoa)');
    return textos.length ? textos.join('; ') : null;
  }
  function textoForaDoPublico(t, s) {
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0] || null;
    return s.motivos.map(function (m) { return window.faTurmasUtil.textoMotivoForaDoPublico(m, t, ev); }).join(' · ');
  }

  /* REGRAS DE ENTRADA da turma (público gerentes/técnicos, participação anterior, uma turma por pessoa, vagas) — o MESMO
     critério da pessoa (faTurmasUtil.regrasDeEntrada, turmas-util.js), lido do banco na hora. Vale para as portas do
     painel que põem alguém numa turma: ＋ Participante, Confirmar e Mover da fila (o Sorteio tem regras próprias).
     cb(mensagem de recusa | null, lotacao | null): as três primeiras regras recusam; a turma LOTADA não recusa — devolve
     a lotação, e a porta pede o motivo (pedirMotivoAcimaDasVagas) antes de gravar. */
  function barradoPelasRegrasDoEvento(turmaKey, eKey, nome, cb) {
    window.faTurmasUtil.regrasDeEntrada({ eventoKey: turmaEventoKey(turmaKey), eKey: eKey, turmaKey: turmaKey }, function (r) {
      if (r.estado === 'livre') { cb(null, null); return; }
      if (r.regra === 'lotada') { cb(null, { vagas: r.vagas, ocupadas: r.ocupadas, mensagem: window.faTurmasUtil.mensagemRegraAdmin(r, nome) }); return; }
      cb(window.faTurmasUtil.mensagemRegraAdmin(r, nome), null);
    });
  }

  /* PORTA ÚNICA DO PAINEL para pôr alguém numa turma — ＋ Participante, Confirmar, Mover da fila e "Adicionar à turma" em
     lote decidem igual. Junta TODAS as regras que barram a pessoa: as listas (do evento e da turma) e "só diretores" lidas
     na carga do painel, e as de regrasDeEntrada (cargo, participação anterior, uma turma por pessoa) — cada regra vista é
     dispensada na rodada seguinte, para achar a próxima. Leitura que falha RECUSA (falha não é exceção). Se alguma regra
     barra, o admin pode incluir COMO EXCEÇÃO, com motivo obrigatório: o registro daquela turma leva
     excecaoAdmin = { regras, motivo, por, porNome, em, turma } — vale só ali, não muda o cadastro, o público nem o acesso
     ao site de ninguém (que continua vindo só da inscrição confirmada). O banco exige a exceção quando o admin põe na
     turma alguém fora do público que ele consegue conferir (montar-regras-inscricoes.js). Turma lotada: o pedido de motivo
     de sempre (acimaDasVagas), à parte. */
  var ROTULO_REGRA_EXCECAO = {
    'lista-evento': 'fora da lista de convidados do evento', 'lista-turma': 'fora da lista da turma', diretores: 'evento só para diretores',
    cargo: 'fora do público (cargo) do evento ou da turma', participacao: 'participação em evento impeditivo', umaTurma: 'já está em outra turma (uma turma por pessoa)'
  };
  function turmaEstaCancelada(turmaKey) { return window.faTurmasUtil.turmaCancelada((_configTurmasAdmin || {})[turmaKey]); }
  function motivosDePublicoAdmin(turmaKey, eKey, nome) {
    var evKey = turmaEventoKey(turmaKey), ev = EVENTOS_LIST.filter(function (e) { return e.key === evKey; })[0] || null, motivos = [];
    if ((eventoRestrito(evKey) || turmaRestrita(turmaKey)) && !_publicoResolvido) {
      return { falha: falhaLeituraPublico(eventoRestrito(evKey) ? 'o evento "' + eventoLabel(evKey) + '"' : 'a turma "' + turmaLabel(turmaKey) + '"') };
    }
    if (eventoRestrito(evKey) && !noPublicoDoEvento(evKey, eKey)) motivos.push({ regra: 'lista-evento', texto: nome + ' não está na lista de convidados do evento "' + eventoLabel(evKey) + '".' });
    if (turmaRestrita(turmaKey) && !noPublicoDaTurma(turmaKey, eKey)) motivos.push({ regra: 'lista-turma', texto: nome + ' não está na lista da turma "' + turmaLabel(turmaKey) + '".' });
    if (ev && ev.restritoADiretores) {
      var cg = _cargosPublico || {};
      if (!cg.diretores) return { falha: 'Não consegui ler a lista de Diretores nesta carga da página, e este evento é só para diretores. Recarregue a página e tente de novo. Nada foi gravado.' };
      if (!cg.diretores[eKey]) motivos.push({ regra: 'diretores', texto: nome + ' não está na lista de Diretores, e este evento é só para diretores.' });
    }
    return { motivos: motivos };
  }
  /* opcoes = { semVagas (não conferir lotação), jaDispensadas ({ regra: true } de uma exceção já gravada no registro),
     ignorarTurma (a turma de onde a pessoa sai na mesma gravação — transferência) } */
  function avaliarEntradaAdmin(turmaKey, eKey, nome, opcoes, cb) {
    nome = nome || 'Essa pessoa';
    /* turma cancelada não recebe ninguém: não é regra que uma exceção dispense */
    if (turmaEstaCancelada(turmaKey)) { cb({ erro: '"' + turmaLabel(turmaKey) + '" foi cancelada: não recebe mais ninguém. Nada foi gravado.' }); return; }
    var pub = motivosDePublicoAdmin(turmaKey, eKey, nome);
    if (pub.falha) { cb({ erro: pub.falha }); return; }
    var bloqueios = pub.motivos.slice(), dispensar = opcoes && opcoes.semVagas ? ['lotada'] : [];
    var ja = (opcoes && opcoes.jaDispensadas) || {};
    (function rodada() {
      window.faTurmasUtil.regrasDeEntrada({ eventoKey: turmaEventoKey(turmaKey), eKey: eKey, turmaKey: turmaKey, dispensar: dispensar.slice(), ignorarTurma: (opcoes && opcoes.ignorarTurma) || '' }, function (r) {
        if (r.estado === 'erro') { cb({ erro: window.faTurmasUtil.mensagemRegraAdmin(r, nome) }); return; }
        var fim = function (lotacao) { cb({ bloqueios: bloqueios.filter(function (b) { return !ja[b.regra]; }), lotacao: lotacao }); };
        if (r.estado === 'livre') { fim(null); return; }
        if (r.regra === 'lotada') { fim({ vagas: r.vagas, ocupadas: r.ocupadas, mensagem: window.faTurmasUtil.mensagemRegraAdmin(r, nome) }); return; }
        if (dispensar.indexOf(r.regra) !== -1 || !ROTULO_REGRA_EXCECAO[r.regra]) { cb({ erro: window.faTurmasUtil.mensagemRegraAdmin(r, nome) }); return; }
        bloqueios.push({ regra: r.regra, texto: window.faTurmasUtil.mensagemRegraAdmin(r, nome).replace(/\s*Nada foi gravado\.?\s*$/, '') });
        dispensar.push(r.regra);
        rodada();
      });
    })();
  }
  function montarExcecaoAdmin(regras, motivo, sess, turmaKey) {
    var r = {}; regras.forEach(function (x) { r[x] = true; });
    return { regras: r, motivo: motivo, por: sess.email, porNome: sess.name || sess.email, em: new Date().toISOString(), turma: turmaKey };
  }
  /* o pedido da exceção: diz quais regras barram, exige o motivo, e deixa claro que nada mais muda */
  function pedirExcecaoAdmin(titulo, linhas, cb, opcoesBotoes) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:10000';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.setAttribute('data-pedido-excecao', '1');
    box.style.cssText = 'max-width:520px;width:92%;padding:24px;display:flex;flex-direction:column;gap:14px;max-height:90vh;overflow-y:auto';
    var soQuemPode = opcoesBotoes && opcoesBotoes.soQuemPode;
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.55;color:var(--ink);margin:0">' + esc(titulo) + '</p>' +
      '<ul class="excecao-regras" style="margin:0;padding-left:18px;font-size:.86rem;line-height:1.5;color:var(--ink-2)">' + linhas.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<p style="font-size:.8rem;line-height:1.5;color:var(--ink-2);margin:0">Incluir como exceção vale só nesta turma e fica registrado (motivo, quem e quando). Não muda o cadastro, o público nem o acesso de ninguém.</p>' +
      '<label class="admin-field-label">Motivo da exceção<textarea class="admin-excecao-motivo" rows="3" maxlength="500" placeholder="Ex.: assessor convidado; substitui o gerente que não pôde participar." style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea></label>' +
      '<p class="admin-motivo-erro" style="color:var(--red);font-size:.8rem;margin:0" hidden></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        (soQuemPode ? '<button class="btn admin-excecao-so-quem-pode">' + esc(soQuemPode) + '</button>' : '') +
        '<button class="btn btn--primary admin-excecao-confirm-btn">Incluir como exceção</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    var campo = box.querySelector('.admin-excecao-motivo'), erro = box.querySelector('.admin-motivo-erro');
    function fechar() { if (overlay.parentNode) document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });
    if (soQuemPode) box.querySelector('.admin-excecao-so-quem-pode').addEventListener('click', function () { fechar(); cb(null); });
    box.querySelector('.admin-excecao-confirm-btn').addEventListener('click', function () {
      var motivo = (campo.value || '').trim();
      if (motivo.length < 5) { erro.textContent = 'Escreva o motivo da exceção (pelo menos 5 caracteres). Sem ele, nada é gravado.'; erro.hidden = false; campo.focus(); return; }
      fechar();
      cb(motivo);
    });
    campo.focus();
  }
  /* uma pessoa, uma porta: cb({ excecao, acima }) só quando pode gravar (com ou sem exceção); senão onErro(mensagem) */
  function portaDoAdmin(turmaKey, eKey, nome, sess, opcoes, onErro, cb) {
    avaliarEntradaAdmin(turmaKey, eKey, nome, opcoes, function (a) {
      if (a.erro) { onErro(a.erro); return; }
      function vagas(excecao) {
        if (!a.lotacao) { cb({ excecao: excecao, acima: null }); return; }
        pedirMotivoAcimaDasVagas(a.lotacao, sess, function (acima) { cb({ excecao: excecao, acima: acima }); });
      }
      if (!a.bloqueios.length) { vagas(null); return; }
      if (!sess) { onErro('Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo. Nada foi gravado.'); return; }
      pedirExcecaoAdmin((nome || 'Essa pessoa') + ' não pode entrar em "' + turmaLabel(turmaKey) + '" pelas regras:', a.bloqueios.map(function (b) { return b.texto; }), function (motivo) {
        if (!motivo) return;
        vagas(montarExcecaoAdmin(a.bloqueios.map(function (b) { return b.regra; }), motivo, sess, turmaKey));
      });
    });
  }

  /* Turma lotada: só o admin põe alguém a mais, e precisa dizer por quê. O motivo vai gravado no registro da pessoa
     (acimaDasVagas = { motivo, vagas, ocupadas, por, porNome, em }) e aparece na linha dela no painel. Sem motivo, nada
     é gravado. cb(acimaDasVagas) só quando confirmado. */
  function pedirMotivoAcimaDasVagas(lotacao, sess, cb) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:10000';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:460px;width:90%;padding:28px;display:flex;flex-direction:column;gap:16px';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(lotacao.mensagem) + '</p>' +
      '<label class="admin-field-label">Motivo<textarea class="admin-vagas-motivo" rows="3" maxlength="500" placeholder="Por que incluir acima das vagas?" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea></label>' +
      '<p class="admin-motivo-erro" style="color:var(--red);font-size:.8rem;margin:0" hidden></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-vagas-confirm-btn">Incluir mesmo assim</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    var campo = box.querySelector('.admin-vagas-motivo'), erro = box.querySelector('.admin-motivo-erro');
    function fechar() { document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });
    box.querySelector('.admin-vagas-confirm-btn').addEventListener('click', function () {
      var motivo = (campo.value || '').trim();
      if (!motivo) { erro.textContent = 'Escreva o motivo. Sem ele, nada é gravado.'; erro.hidden = false; campo.focus(); return; }
      if (!sess) { erro.textContent = 'Sua sessão de admin não está ativa neste momento — recarregue a página. Nada foi gravado.'; erro.hidden = false; return; }
      fechar();
      cb({ motivo: motivo, vagas: lotacao.vagas, ocupadas: lotacao.ocupadas, por: sess.email, porNome: sess.name || sess.email, em: new Date().toISOString() });
    });
    campo.focus();
  }

  /* ---- Turmas tab ---- */
  /* Estado da interface da aba Eventos, preservado entre recargas.
     loadInterests() reconstrói a aba inteira do zero — é chamada depois de
     cada ação (registrar presença, confirmar inscrição, remover…). Sem isto,
     registrar a presença de uma pessoa recolhia o evento e a turma e jogava a
     rolagem para o topo, obrigando a navegar tudo de novo a cada pessoa. */
  var _uiEventosAbertos   = {};   /* { [eventoKey]: true } */
  var _uiTurmasAbertas    = {};   /* { [turmaKey]:  true } */
  var _uiRemovidosAbertos = {};   /* { [turmaKey]:  true } */
  var _uiFiltroStatus     = {};   /* { [turmaKey]: 'todos' | 'confirmados' | 'nao_confirmados' } */
  var _uiFiltroEvento     = '';   /* valor do select "Ver evento" */

  /* Endereço direto para uma turma: #admin?turma=<turma>[&p=<chave da pessoa>] (o Painel do Programa leva as interessadas
     sem inscrição até aqui, onde se confirma). Abre a aba Eventos, o evento e a turma, mostra "Todos os interessados" e
     destaca a linha da pessoa. O destaque volta a cada redesenho da aba enquanto o endereço for o mesmo; a rolagem até a
     linha só nos primeiros segundos da chegada — a carga do ADMIN pode redesenhar a aba mais de uma vez (rede lenta) e
     cada redesenho devolveria a rolagem anterior —; depois disso, as recargas por ação (confirmar, presença…) devolvem a
     rolagem como sempre. Devolve true quando posicionou a tela. */
  var _turmaEnderecoFeito = '', _turmaEnderecoEm = 0, JANELA_TURMA_ENDERECO = 5000;
  function turmaDoEndereco() {
    var m = /^#admin\?([^#]*)$/.exec(location.hash || ''), q = {};
    if (!m) return null;
    m[1].split('&').forEach(function (par) { var i = par.indexOf('='); if (i > 0) { try { q[par.slice(0, i)] = decodeURIComponent(par.slice(i + 1)); } catch (e) {} } });
    return q.turma ? { turma: q.turma, pessoa: q.p || '' } : null;
  }
  function irParaTurmaDoEndereco() {
    var alvo = turmaDoEndereco();
    if (!alvo) { _turmaEnderecoFeito = ''; return false; }
    var card = document.getElementById('turma-card-' + alvo.turma);
    if (!card) return false;
    var achar = function () {
      if (!alvo.pessoa) return null;
      var b = card.querySelector('[data-ekey="' + (window.CSS && CSS.escape ? CSS.escape(alvo.pessoa) : alvo.pessoa) + '"]');
      return b && b.closest('tr');
    };
    var destacar = function (tr) {
      card.querySelectorAll('.turma-linha-destaque').forEach(function (x) { x.classList.remove('turma-linha-destaque'); });
      if (tr) tr.classList.add('turma-linha-destaque');
    };
    if (_turmaEnderecoFeito === location.hash) {
      if (Date.now() - _turmaEnderecoEm > JANELA_TURMA_ENDERECO) { destacar(achar()); return false; }
    } else { _turmaEnderecoFeito = location.hash; _turmaEnderecoEm = Date.now(); }
    if (window.faAdminAbrirAba) window.faAdminAbrirAba('adminPanelInteresses');
    var sec = card.closest('[data-ev-key]');
    if (sec) {
      var sel = document.querySelector('#adminInterests [data-filtro-evento]');
      if (sel && sel.value && sel.value !== sec.getAttribute('data-ev-key')) { sel.value = ''; sel.dispatchEvent(new Event('change')); }
      var tw = sec.querySelector('.ev-turmas-wrap'), ic = sec.querySelector('.ev-toggle-icon');
      if (tw) tw.style.display = 'flex';
      if (ic) ic.textContent = '▾';
      _uiEventosAbertos[sec.getAttribute('data-ev-key')] = true;
    }
    var body = card.querySelector('.turma-admin-body'), ti = card.querySelector('.turma-toggle-icon');
    if (body) body.style.display = '';
    if (ti) ti.textContent = '▾';
    _uiTurmasAbertas[alvo.turma] = true;
    var linha = achar();
    /* filtro da turma escondendo a pessoa (ex.: "Confirmados"): volta para "Todos os interessados" */
    if (alvo.pessoa && !linha) { var todos = card.querySelector('.turma-status-filtro-btn'); if (todos) { todos.click(); linha = achar(); } }
    destacar(linha);
    manterAVista(linha || card, linha ? 'center' : 'start');
    return true;
  }
  /* Rola até o destino e o mantém à vista enquanto a aba se acomoda (lista de espera e avisos de público entram depois,
     acima da turma, e empurrariam a linha para fora da tela): até o fim da janela da chegada, ou até a pessoa rolar ou
     tocar na tela — a partir daí a rolagem é dela. */
  var _pararAVista = null;
  function manterAVista(destino, bloco) {
    if (_pararAVista) _pararAVista();
    var rolar = function () { if (destino.isConnected) destino.scrollIntoView({ block: bloco }); };
    requestAnimationFrame(rolar);
    var aba = document.getElementById('adminInterests'), ro = null, timer = null;
    var EVS = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    var parar = function () {
      if (ro) ro.disconnect();
      clearTimeout(timer);
      EVS.forEach(function (ev) { window.removeEventListener(ev, parar, { capture: true }); });
      if (_pararAVista === parar) _pararAVista = null;
    };
    _pararAVista = parar;
    EVS.forEach(function (ev) { window.addEventListener(ev, parar, { capture: true, passive: true }); });
    timer = setTimeout(parar, Math.max(0, _turmaEnderecoEm + JANELA_TURMA_ENDERECO - Date.now()));
    if (false) { ro = new ResizeObserver(function () { if (destino.isConnected) rolar(); else parar(); }); ro.observe(aba); }
  }
  /* já no ADMIN, um link para outra turma (#admin → #admin?turma=…) não recarrega a aba: posiciona na que está desenhada */
  window.addEventListener('hashchange', function (e) {
    if (!/^#admin\?/.test(location.hash || '')) { _turmaEnderecoFeito = ''; return; }
    /* vindo de outra página, quem posiciona é a carga da aba (initAdmin → loadInterests), sobre a lista atualizada */
    if (!/#admin(\?|$)/.test(String(e.oldURL || '').replace(/^[^#]*/, ''))) return;
    setTimeout(irParaTurmaDoEndereco, 0);
  });

  function loadInterests() {
    var c = document.getElementById('adminInterests');
    if (!c) return;
    /* Guarda a rolagem para devolver a pessoa ao mesmo ponto depois do
       redesenho. E só mostra "Carregando" na primeira vez: numa recarga o
       conteúdo sumir e voltar faz a página saltar. */
    var scrollAntes = window.scrollY;
    var primeiraVez = !c.querySelector('[data-ev-key]');
    if (primeiraVez) c.innerHTML = '<p class="loading-msg">Carregando dados…</p>';

    carregarNaoVaiAdmin();
    loadTurmasList(function () {
    loadEventosList(function () {
    var db = firebase.database();
    db.ref('turmas-interesse').once('value', function (snapI) {
      db.ref('turmas-config').once('value', function (snapC) {
        db.ref('turmas-checkin').once('value', function (snapCk) {
        /* Entra na mesma corrente de leituras porque o card da turma precisa
           do público para desenhar o selo, o aviso de divergência e para as
           portas recusarem. Se viesse depois, a primeira pintura da tela
           mostraria turma restrita como se fosse aberta. */
        lerPublico(function (pub, pubEv, ok, cargos) {
          var data    = snapI.val()  || {};
          var config  = snapC.val()  || {};
          var checkin = snapCk.val() || {};
          _configTurmasAdmin = config;
          _interessesAdmin = data;
          _publicoPorTurma  = pub;
          _publicoPorEvento = pubEv;
          _publicoResolvido = ok;
          _cargosPublico    = cargos;
          /* Precisa vir antes de desenhar qualquer turma: é daqui que sai
             o "Já participou · Turma 1 — Agosto". */
          registrarTurmasConfirmadas(data, TURMAS_LIST.reduce(function (acc, t) {
            acc[t.key] = { label: t.label }; return acc;
          }, {}));
          c.innerHTML = '';

          /* ── Botões globais ────────────────────────────────────────────── */
          var globalBtnWrap = document.createElement('div');
          globalBtnWrap.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px';
          var newEventoBtn = document.createElement('button');
          newEventoBtn.className = 'btn btn--sm btn--primary';
          newEventoBtn.innerHTML = '+ Novo evento';
          newEventoBtn.addEventListener('click', function () { openEventoFormModal(null); });
          var exportBtn = document.createElement('button');
          exportBtn.className = 'btn btn--sm';
          exportBtn.innerHTML = '&#x2193; Estado atual';
          exportBtn.addEventListener('click', function () { exportAllInterests(data, config, checkin); });
          var exportLogBtn = document.createElement('button');
          exportLogBtn.className = 'btn btn--sm';
          exportLogBtn.innerHTML = '&#x2193; Histórico';
          exportLogBtn.addEventListener('click', function () { exportInterestLog(); });
          var qrAcessoBtn = document.createElement('a');
          qrAcessoBtn.className = 'btn btn--sm';
          qrAcessoBtn.innerHTML = '&#x2193; QR de acesso ao site';
          qrAcessoBtn.href = 'forca-agil/assets/qrcode-acesso.png';
          qrAcessoBtn.download = 'forca-agil-qrcode.png';
          qrAcessoBtn.title = 'Baixa o QR Code (com o logotipo da Força Ágil) que leva para forca-agil.previ.com.br — use em cartazes, slides ou materiais impressos';
          globalBtnWrap.appendChild(newEventoBtn);
          globalBtnWrap.appendChild(exportBtn);
          globalBtnWrap.appendChild(exportLogBtn);
          var exportParamBtn = document.createElement('button');
          exportParamBtn.className = 'btn btn--sm';
          exportParamBtn.id = 'exportTurmasParametrosBtn';
          exportParamBtn.title = 'Lista de turmas por evento com todos os parâmetros (sem pessoas)';
          exportParamBtn.innerHTML = '&#x1F4CA; Turmas e parâmetros';
          exportParamBtn.addEventListener('click', function () { exportTurmasParametros(exportParamBtn); });
          globalBtnWrap.appendChild(exportParamBtn);
          var exportCompletoBtn = document.createElement('button');
          exportCompletoBtn.className = 'btn btn--sm';
          exportCompletoBtn.id = 'exportExcelCompletoBtn';
          exportCompletoBtn.title = 'Um arquivo com quatro abas, de todos os eventos: Visão por pessoa, Estado atual, Lista de espera e Histórico';
          exportCompletoBtn.innerHTML = '&#x1F4CA; Excel completo';
          exportCompletoBtn.addEventListener('click', function () { exportExcelCompleto(exportCompletoBtn); });
          globalBtnWrap.appendChild(exportCompletoBtn);
          globalBtnWrap.appendChild(qrAcessoBtn);
          c.appendChild(globalBtnWrap);

          /* ── Barra de filtro e expand/collapse ───────────────────────────── */
          var filterBar = document.createElement('div');
          filterBar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:18px;width:100%;box-sizing:border-box;min-width:0';
          var filterLabel = document.createElement('span');
          filterLabel.style.cssText = 'color:var(--ink-2);font-size:.82rem;white-space:nowrap;flex-shrink:0';
          filterLabel.textContent = 'Ver evento:';
          var filterSel = document.createElement('select');
          filterSel.setAttribute('data-filtro-evento', '1');   /* endereço de turma (irParaTurmaDoEndereco) limpa o filtro */
          filterSel.style.cssText = 'background:var(--panel-2);border:1px solid var(--line-strong);border-radius:4px;color:var(--ink);padding:4px 8px;font-size:.82rem;cursor:pointer;max-width:240px;min-width:0;flex-shrink:1';
          var allOpt = document.createElement('option');
          allOpt.value = ''; allOpt.textContent = 'Todos';
          filterSel.appendChild(allOpt);
          EVENTOS_LIST.forEach(function (ev) {
            var opt = document.createElement('option');
            opt.value = ev.key; opt.textContent = ev.nome;
            filterSel.appendChild(opt);
          });
          var expandAllBtn = document.createElement('button');
          expandAllBtn.className = 'btn btn--sm';
          expandAllBtn.style.cssText = 'padding:4px 10px;font-size:.72rem;margin-left:auto;white-space:nowrap;flex-shrink:0';
          expandAllBtn.textContent = '↕ Expandir tudo';
          var collapseAllBtn = document.createElement('button');
          collapseAllBtn.className = 'btn btn--sm';
          collapseAllBtn.style.cssText = 'padding:4px 10px;font-size:.72rem;white-space:nowrap;flex-shrink:0';
          collapseAllBtn.textContent = '↕ Recolher tudo';
          filterBar.appendChild(filterLabel);
          filterBar.appendChild(filterSel);
          filterBar.appendChild(expandAllBtn);
          filterBar.appendChild(collapseAllBtn);
          c.appendChild(filterBar);

          if (!EVENTOS_LIST.length) {
            var noEventoMsg = document.createElement('p');
            noEventoMsg.className = 'admin-empty';
            noEventoMsg.textContent = 'Nenhum evento cadastrado. Clique em "+ Novo evento" para começar.';
            c.appendChild(noEventoMsg);
          }

          /* ── Função auxiliar: constrói e retorna o card de uma turma ───── */
          function buildTurmaCard(t) {
            var cfg        = config[t.key] || {};
            var finalizada = !!cfg.finalizada;
            var encerrada  = !!cfg.encerrada;
            var cancelada  = window.faTurmasUtil.turmaCancelada(cfg);
            var diaAtivo   = cfg.diaAtivo || null;
            var all        = (data[t.key] ? Object.values(data[t.key]) : []).sort(cmpNome);
            var active     = all.filter(function (r) { return !r.removed; });
            var removed    = all.filter(function (r) { return r.removed; });
            var checkinT   = checkin[t.key] || {};
            var inscritos    = active.filter(inscricaoValida);
            var interessados = active.filter(function (r) { return !inscricaoValida(r); });
            /* O cabeçalho fala a mesma língua dos filtros logo abaixo: quem
               não foi removida nem confirmada está aguardando uma decisão sua,
               e é o número que se procura ao planejar a próxima turma. */
            var aguardandoHdr = interessados.length;
            var countLabel = all.length + ' interessado' + (all.length !== 1 ? 's' : '') +
              ' · ' + inscritos.length + ' confirmado' + (inscritos.length !== 1 ? 's' : '') +
              (aguardandoHdr ? ' · ' + aguardandoHdr + ' aguardando decisão' : '') +
              /* vagas: ocupadas = interesse + inscrição não removidos (o mesmo critério do card) */
              (function () {
                var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0];
                var v = window.faTurmasUtil.vagasEfetivas(t, ev);
                return v ? ' · ' + active.length + '/' + v + ' vagas' + (active.length >= v ? ' (lotada)' : '') : '';
              })() +
              (function () {
                var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0];
                var c = window.faTurmasUtil.cargoEfetivo(t, ev, _publicosAtivo);
                if (c === 'conflito') return ' · ⚠ público da turma contradiz o do evento: ninguém entra';
                return c ? ' · só ' + window.faPublicosNucleo.definicao(c).nome : '';
              })();

            var card = document.createElement('div');
            card.className = 'turma-admin-card';
            card.id = 'turma-card-' + t.key;
            card.style.background = '#1a2035';

            var hdr = document.createElement('div');
            hdr.className = 'turma-admin-header';
            hdr.style.background = '#1a2035';

            var checkinBadge = '';
            if (finalizada && diaAtivo) {
              checkinBadge = '<span class="turma-status-badge badge-checkin-aberto">CHECK-IN ABERTO · ' + fmtDia(diaAtivo) + '</span>';
            }
            /* Turma restrita tem que se anunciar no cabeçalho: é a diferença
               entre "ninguém se inscreveu" e "ninguém PODE se inscrever", e
               sem o selo as duas se parecem na tela. */
            var publico      = _publicoPorTurma[t.key] || {};
            var noPublico    = Object.keys(publico).length;
            /* Botão, não etiqueta: o selo é o lugar óbvio para clicar quando
               se quer mexer na lista, e enquanto foi só texto o clique não
               fazia nada — a lista só se alcançava pelo item escondido no
               menu ⋯, que ninguém acha justo depois de "＋ Participante"
               recusar a pessoa. O evento já tinha botão visível no cabeçalho;
               a turma, não, e era a turma que barrava. */
            var restritoBadge = t.publicoRestrito
              ? '<button type="button" class="turma-status-badge badge-restrito js-pub-badge" ' +
                'title="Quem pode participar desta turma — clique para abrir a lista">' +
                '&#x1F465; PÚBLICO RESTRITO DESTA TURMA · ' + noPublico + '</button>'
              : '';
            hdr.innerHTML =
              '<div class="turma-admin-title" style="cursor:pointer;user-select:none">' +
                '<span class="turma-toggle-icon" style="color:var(--ink-2);font-size:.8rem;flex-shrink:0;margin-right:6px">▸</span>' +
                '<span class="turma-admin-name">' + esc(t.label) + '</span>' +
                '<span class="turma-admin-dates turma-admin-encontros">&#x1F4C5; ' + esc(datasDaTurma(t)) + '</span>' +
                '<span class="turma-admin-dates turma-admin-horario">&#x23F0; ' + esc(window.faTurmasUtil.formatHorario(t.horarioInicio, t.horarioFim)) + '</span>' +
                (t.sala ? '<span class="turma-admin-dates turma-admin-sala">&#x1F4CD; ' + esc(t.sala) + '</span>' : '') +
                (publicoDoEvento(t.eventoKey) ? '<span class="turma-admin-dates turma-admin-publico">&#x1F465; ' + esc(publicoDoEvento(t.eventoKey)) + '</span>' : '') +
                '<span class="turma-status-badge ' + (cancelada ? 'badge-cancelada' : finalizada ? 'badge-finalizada' : 'badge-aberta') + '">' +
                  (cancelada ? 'TURMA CANCELADA' : encerrada ? 'TURMA CONCLUÍDA' : finalizada ? 'INTERESSE ENCERRADO' : 'ABERTA') + '</span>' +
                (cancelada ? '<span class="turma-admin-dates turma-admin-cancelamento">' + esc(window.faTurmasUtil.motivoDoCancelamento(cfg.cancelamento)) +
                  ' · ' + esc(fmtDate(cfg.cancelamento.em)) + ' · ' + esc(cfg.cancelamento.porNome || cfg.cancelamento.por || '') + '</span>' : '') +
                '<span class="admin-badge">' + countLabel + '</span>' +
                restritoBadge +
                checkinBadge +
              '</div>' +
              '<div class="turma-admin-actions" id="turma-actions-' + t.key + '"></div>';
            card.appendChild(hdr);

            /* stopPropagation porque o selo mora dentro do título, e o título
               recolhe/expande o card: sem isso, abrir a lista também fecharia
               a turma embaixo do modal. */
            var pubBadgeBtn = hdr.querySelector('.js-pub-badge');
            if (pubBadgeBtn) {
              pubBadgeBtn.addEventListener('click', (function (tt) {
                return function (e) {
                  e.stopPropagation();
                  openPublicoModal({ tipo: 'turma', key: tt.key, label: tt.label });
                };
              })(t));
            }

            var actWrap = hdr.querySelector('#turma-actions-' + t.key);
            var primaryWrap = document.createElement('div');
            primaryWrap.className = 'taa-primary';
            var moreBtn = document.createElement('button');
            moreBtn.className = 'btn btn--sm taa-more-btn';
            moreBtn.innerHTML = '&#x22EF;';
            moreBtn.setAttribute('aria-label', 'Mais ações');
            var moreMenu = document.createElement('div');
            moreMenu.className = 'taa-dropdown';

            if (cancelada) {
              /* nada a abrir nem a encerrar: a turma fica para consulta */
            } else if (!finalizada) {
              var finBtn = document.createElement('button');
              finBtn.className = 'btn btn--sm btn--primary';
              finBtn.style.cssText = 'padding:6px 12px;box-shadow:none;font-size:.72rem';
              finBtn.textContent = 'Encerrar interesse';
              finBtn.addEventListener('click', (function (tk) {
                return function () { finalizeTurma(tk); };
              })(t.key));
              primaryWrap.appendChild(finBtn);
            } else {
              if (!diaAtivo) {
                var dSel = document.createElement('select');
                dSel.className = 'checkin-dia-select';
                var firstUnused = t.dias.find(function (d) { return !checkinT[d] || Object.keys(checkinT[d]).length === 0; }) || todayISO();
                t.dias.forEach(function (d) {
                  var opt = document.createElement('option');
                  opt.value = d; opt.textContent = fmtDia(d);
                  if (d === firstUnused) opt.selected = true;
                  dSel.appendChild(opt);
                });
                var openBtn = document.createElement('button');
                openBtn.className = 'btn btn--sm btn--primary';
                openBtn.style.cssText = 'padding:6px 12px;box-shadow:none;font-size:.72rem';
                openBtn.textContent = 'Abrir check-in';
                openBtn.addEventListener('click', (function (tk, s) {
                  return function () { openCheckin(tk, s.value); };
                })(t.key, dSel));
                primaryWrap.appendChild(dSel);
                primaryWrap.appendChild(openBtn);
              } else {
                var diaAtivoLabel = document.createElement('span');
                diaAtivoLabel.className = 'checkin-dia-aberto';
                diaAtivoLabel.textContent = fmtDia(diaAtivo);
                var closeBtn2 = document.createElement('button');
                closeBtn2.className = 'btn btn--sm';
                closeBtn2.style.cssText = 'padding:6px 10px;font-size:.72rem;border-color:rgba(255,80,80,.5);color:#ff8080';
                closeBtn2.textContent = 'Fechar check-in';
                closeBtn2.addEventListener('click', (function (tk) {
                  return function () { closeCheckin(tk); };
                })(t.key));
                primaryWrap.appendChild(diaAtivoLabel);
                primaryWrap.appendChild(closeBtn2);
              }
              var qrBtn = document.createElement('button');
              qrBtn.className = 'btn btn--sm';
              qrBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
              qrBtn.innerHTML = '&#x2318; QR';
              qrBtn.addEventListener('click', (function (tt) { return function () { openQrModal(tt); }; })(t));
              var reopenBtn = document.createElement('button');
              reopenBtn.className = 'btn btn--sm';
              reopenBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
              reopenBtn.textContent = '↺ Reabrir';
              reopenBtn.addEventListener('click', (function (tk) { return function () { reopenTurma(tk); }; })(t.key));
              moreMenu.appendChild(qrBtn);
              moreMenu.appendChild(reopenBtn);
            }

            var addBtn = document.createElement('button');
            addBtn.className = 'btn btn--sm';
            addBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            addBtn.textContent = '＋ Participante';
            addBtn.addEventListener('click', (function (tk) { return function () { addParticipante(tk); }; })(t.key));
            moreMenu.appendChild(addBtn);

            var csvTurmaBtn = document.createElement('button');
            csvTurmaBtn.className = 'btn btn--sm';
            csvTurmaBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            csvTurmaBtn.innerHTML = '&#x2193; CSV';
            csvTurmaBtn.addEventListener('click', (function (tt, a, f, ck) {
              return function () { exportTurmaCSV(tt, a, f, ck); };
            })(t, all, finalizada, checkinT));
            moreMenu.appendChild(csvTurmaBtn);

            var listaPresencaBtn = document.createElement('button');
            listaPresencaBtn.className = 'btn btn--sm';
            listaPresencaBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            listaPresencaBtn.innerHTML = '&#x1F5A8; Lista de presença';
            listaPresencaBtn.addEventListener('click', (function (tt, a, f, ck) {
              return function () { imprimirListaPresenca(tt, a, f, ck); };
            })(t, all, finalizada, checkinT));
            moreMenu.appendChild(listaPresencaBtn);

            var avalBtn = document.createElement('button');
            avalBtn.className = 'btn btn--sm';
            avalBtn.style.cssText = 'padding:6px 10px;font-size:.72rem;' + (t.avaliacaoHabilitada ? 'border-color:rgba(26,178,174,.5);color:var(--cyan)' : 'border-color:rgba(245,197,66,.4);color:var(--accent)');
            avalBtn.textContent = t.avaliacaoHabilitada ? '🔒 Encerrar avaliação' : '📋 Liberar avaliação';
            avalBtn.addEventListener('click', (function (tk, tl, habilitada) {
              return function () {
                var msg = habilitada
                  ? 'Encerrar a avaliação da turma "' + tl + '"?\n\nOs inscritos não verão mais a aba Avaliação.'
                  : 'Liberar a avaliação da turma "' + tl + '"?\n\nOs inscritos confirmados passarão a ver a aba Avaliação.';
                adminConfirm(msg, function () {
                  firebase.database().ref('turmas/' + tk + '/avaliacaoHabilitada').set(!habilitada, function (err) {
                    if (!err) loadInterests();
                  });
                });
              };
            })(t.key, t.label, t.avaliacaoHabilitada));
            moreMenu.appendChild(avalBtn);

            /* 19/12/2026: o botão "Liberar/Encerrar Construção da Aposta" saiu — a
               dinâmica não vive mais no site. */

            if (finalizada && !encerrada && !cancelada) {
              var encerrarBtn = document.createElement('button');
              encerrarBtn.className = 'btn btn--sm';
              encerrarBtn.style.cssText = 'padding:6px 10px;font-size:.72rem;border-color:rgba(255,165,0,.4);color:#ffb347';
              encerrarBtn.textContent = '✓ Encerrar como concluída';
              encerrarBtn.addEventListener('click', (function (tk, tl) {
                return function () {
                  adminConfirm('Encerrar a turma "' + tl + '" como concluída?\n\nUse quando a turma foi realizada. O card público passará a exibir "Turma realizada" — sem botão de inscrição — e os certificados são liberados. Se a turma não vai acontecer, use "Cancelar turma".', function () {
                    var db = firebase.database();
                    db.ref('turmas-config/' + tk + '/dataConclusao').once('value', function (snap) {
                      var updates = {};
                      updates['turmas-config/' + tk + '/encerrada'] = true;
                      if (!snap.val()) updates['turmas-config/' + tk + '/dataConclusao'] = todayISO();
                      db.ref().update(updates, function (err) {
                        if (err) { adminAlert('Erro ao encerrar. Tente novamente.'); return; }
                        loadInterests();
                      });
                    });
                  });
                };
              })(t.key, t.label));
              moreMenu.appendChild(encerrarBtn);
            }

            /* Vale também com o interesse aberto. Turma concluída não vira cancelada. */
            if (!encerrada && !cancelada) {
              var cancelarBtn = document.createElement('button');
              cancelarBtn.className = 'btn btn--sm turma-cancelar-btn';
              cancelarBtn.style.cssText = 'padding:6px 10px;font-size:.72rem;border-color:rgba(255,80,80,.5);color:#ff8080';
              cancelarBtn.textContent = '✕ Cancelar turma';
              cancelarBtn.addEventListener('click', (function (tt, n) {
                return function () { cancelarTurma(tt, n); };
              })(t, active.length));
              moreMenu.appendChild(cancelarBtn);
            }

            /* Sorteio — só entra quem está confirmado na turma */
            var sorteioBtn = document.createElement('button');
            sorteioBtn.className = 'btn btn--sm';
            sorteioBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            sorteioBtn.innerHTML = '&#x1F3B2; Sorteio';
            sorteioBtn.title = inscritos.length
              ? 'Sortear entre os ' + inscritos.length + ' participantes confirmados'
              : 'Nenhum participante confirmado nesta turma ainda';
            sorteioBtn.disabled = !inscritos.length;
            sorteioBtn.addEventListener('click', (function (tt, conf) {
              return function () { openSorteioModal(tt, conf); };
            })(t, inscritos));
            moreMenu.appendChild(sorteioBtn);

            /* turma cancelada: sem nada que ponha gente nela nem que a faça acontecer. Ficam a consulta, os arquivos e a edição do cadastro. */
            if (cancelada) [addBtn, avalBtn, sorteioBtn].forEach(function (b) { if (b && b.parentNode) b.parentNode.removeChild(b); });

            var equipeBtn = document.createElement('button');
            equipeBtn.className = 'btn btn--sm';
            equipeBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            equipeBtn.innerHTML = '&#x1F465; Equipe de facilitação';
            equipeBtn.addEventListener('click', (function (tt) { return function () { openEquipeModal(tt); }; })(t));
            moreMenu.appendChild(equipeBtn);

            var roteiroTurmaBtn = document.createElement('button');
            roteiroTurmaBtn.className = 'btn btn--sm';
            roteiroTurmaBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            roteiroTurmaBtn.innerHTML = '&#x1F4CB; Roteiro da turma';
            roteiroTurmaBtn.addEventListener('click', (function (tt) { return function () { openRoteiroTurmaModal(tt); }; })(t));
            moreMenu.appendChild(roteiroTurmaBtn);

            /* Só aparece em turma restrita: numa turma aberta a lista não
               decide nada, e um botão que não faz diferença só ocupa o menu.
               Marcar a caixa em "✎ Editar turma" redesenha a aba e ele surge. */
            if (t.publicoRestrito) {
              var publicoBtn = document.createElement('button');
              publicoBtn.className = 'btn btn--sm';
              publicoBtn.style.cssText = 'padding:6px 10px;font-size:.72rem;border-color:rgba(138,127,255,.5);color:#a99dff';
              publicoBtn.innerHTML = '&#x1F465; Público restrito desta turma';
              publicoBtn.addEventListener('click', (function (tt) {
                return function () { openPublicoModal({ tipo: 'turma', key: tt.key, label: tt.label }); };
              })(t));
              moreMenu.appendChild(publicoBtn);
            }

            var editTurmaBtn = document.createElement('button');
            editTurmaBtn.className = 'btn btn--sm';
            editTurmaBtn.style.cssText = 'padding:6px 10px;font-size:.72rem';
            editTurmaBtn.innerHTML = '&#x270E; Editar turma';
            editTurmaBtn.addEventListener('click', (function (tt) { return function () { openTurmaFormModal(tt); }; })(t));
            moreMenu.appendChild(editTurmaBtn);

            var delTurmaBtn = document.createElement('button');
            delTurmaBtn.className = 'btn btn--sm';
            delTurmaBtn.style.cssText = 'padding:6px 10px;font-size:.72rem;border-color:rgba(255,80,80,.5);color:#ff8080';
            delTurmaBtn.innerHTML = '&#x1F5D1; Excluir turma';
            delTurmaBtn.addEventListener('click', (function (tt, act, rem) {
              return function () { deleteTurma(tt, act, rem); };
            })(t, active, removed));
            moreMenu.appendChild(delTurmaBtn);

            moreBtn.addEventListener('click', function (e) {
              e.stopPropagation();
              var willOpen = !moreMenu.classList.contains('open');
              moreMenu.classList.toggle('open');
              if (willOpen) {
                /* Abre pra cima se não houver espaço suficiente embaixo
                   (ex: card perto do rodapé da página) */
                moreMenu.classList.remove('taa-dropdown--up');
                var rect = moreMenu.getBoundingClientRect();
                var espacoEmbaixo = window.innerHeight - rect.bottom;
                if (espacoEmbaixo < 0) moreMenu.classList.add('taa-dropdown--up');
              }
            });
            document.addEventListener('click', function () { moreMenu.classList.remove('open'); });

            actWrap.appendChild(primaryWrap);
            actWrap.appendChild(moreBtn);
            actWrap.appendChild(moreMenu);

            var body = document.createElement('div');
            body.className = 'turma-admin-body';

            /* Marcar "público restrito" numa turma (ou no evento dela) que já
               tem gente não expulsa ninguém — marcar uma caixa nunca deve
               remover pessoa em silêncio. Mas o que sobra é uma divergência
               real: gente na turma que a lista não reconhece. Em vez de
               esconder, o card diz quem são, para a decisão ser sua, vendo os
               nomes. As duas restrições fazem a mesma pergunta e ganham o
               mesmo aviso — separadas, porque o conserto de cada uma é numa
               lista diferente. */
            var restricoesDaTurma = [];
            if (t.publicoRestrito) {
              restricoesDaTurma.push({
                qual: 'público restrito desta turma',
                onde: 'no menu ⋯ da turma',
                virou: 'a turma virar restrita',
                path: 'turmas-publico/' + t.key,
                dentro: function (k) { return noPublicoDaTurma(t.key, k); }
              });
            }
            if (eventoRestrito(t.eventoKey)) {
              restricoesDaTurma.push({
                qual: 'público restrito do evento "' + eventoLabel(t.eventoKey) + '"',
                onde: 'no cabeçalho do evento',
                virou: 'o evento virar restrito',
                path: 'eventos-publico/' + t.eventoKey,
                dentro: function (k) { return noPublicoDoEvento(t.eventoKey, k); }
              });
            }
            restricoesDaTurma.forEach(function (r) {
              if (!_publicoResolvido) {
                var avisoFalha = document.createElement('p');
                avisoFalha.className = 'admin-empty turma-aviso-publico';
                avisoFalha.textContent = 'Não consegui ler o ' + r.qual + ' nesta carga da página. ' +
                  'A lista pode estar incompleta na tela, e adicionar ou confirmar alguém vai ser recusado até ' +
                  'a leitura funcionar — recarregue a página.';
                body.appendChild(avisoFalha);
                return;
              }
              if (!active.length) return;
              var foraDaLista = active.filter(function (reg) { return !r.dentro(emailKey(reg.email)); });
              if (!foraDaLista.length) return;
              var aviso = document.createElement('div');
              aviso.className = 'admin-empty turma-aviso-publico';
              var avisoTexto = document.createElement('p');
              avisoTexto.style.margin = '0';
              avisoTexto.textContent = foraDaLista.length + (foraDaLista.length !== 1
                  ? ' pessoas estão nesta turma sem estar no ' : ' pessoa está nesta turma sem estar no ') + r.qual + ': ' +
                foraDaLista.map(function (reg) { return reg.name || reg.email; }).join(', ') +
                '. Elas entraram antes de ' + r.virou + ' e continuam valendo — ' +
                'inclua na lista ' + r.onde + ' para regularizar, ou remova da turma.';
              aviso.appendChild(avisoTexto);

              /* Regularizar uma por uma no modal de "Público restrito" é o
                 caminho de sempre, mas buscar e clicar em N nomes duas vezes
                 (turma e evento) é trabalho repetitivo pra algo que a tela já
                 sabe listar. Este botão faz a mesma escrita que "Incluir
                 pessoa" faria pra cada uma, de uma vez só. */
              var addAllBtn = document.createElement('button');
              addAllBtn.className = 'btn btn--sm';
              addAllBtn.style.cssText = 'margin-top:8px;padding:5px 12px;font-size:.74rem;border-color:rgba(138,127,255,.5);color:#a99dff';
              addAllBtn.textContent = foraDaLista.length === 1
                ? 'Incluir esta pessoa na lista'
                : 'Incluir as ' + foraDaLista.length + ' na lista';
              addAllBtn.addEventListener('click', function () {
                addAllBtn.disabled = true;
                addAllBtn.textContent = 'Incluindo…';
                var sess = window.faAuth && window.faAuth.getSession();
                var payload = {};
                foraDaLista.forEach(function (reg) {
                  payload[emailKey(reg.email)] = {
                    name: window.faTurmasUtil.nomePessoa(reg.name), email: (reg.email || '').toLowerCase(), area: reg.area || '',
                    date: new Date().toISOString(),
                    addedBy: sess ? sess.email : null,
                    addedByName: sess ? (sess.name || sess.email) : null
                  };
                });
                firebase.database().ref(r.path).update(payload, function (err) {
                  if (err) {
                    adminAlert('Erro ao incluir. Tente novamente.');
                    addAllBtn.disabled = false;
                    addAllBtn.textContent = foraDaLista.length === 1
                      ? 'Incluir esta pessoa na lista'
                      : 'Incluir as ' + foraDaLista.length + ' na lista';
                    return;
                  }
                  loadInterests();
                });
              });
              aviso.appendChild(addAllBtn);
              body.appendChild(aviso);
            });

            /* "Fora do público atual" por CARGO ou por DIRETORES — as listas já têm o aviso acima (com "Incluir na lista"),
               então aqui só os outros motivos, sem repetir. Só sinaliza: nenhum botão, nada gravado. Se a leitura de
               gerentes/diretores falhou, diz que não dá para verificar, em vez de acusar ou absolver alguém. */
            (function () {
              var foraOutros = [], semVerificar = 0;
              active.forEach(function (reg) {
                var s = sinalizacaoForaDoPublico(t, reg, encerrada || cancelada);
                if (!s) return;
                var outros = s.motivos.filter(function (m) { return m !== 'lista-evento' && m !== 'lista-turma'; });
                if (outros.length) foraOutros.push((reg.name || reg.email) + ' (' + textoForaDoPublico(t, { motivos: outros }) + ')');
                else if (s.estado === 'falha' && _cargosPublico && _cargosPublico.ok === false) semVerificar++;
              });
              if (foraOutros.length) {
                var avisoFora = document.createElement('p');
                avisoFora.className = 'admin-empty turma-aviso-publico';
                avisoFora.setAttribute('data-aviso-fora-publico', '1');
                avisoFora.textContent = foraOutros.length + (foraOutros.length !== 1 ? ' pessoas estão' : ' pessoa está') +
                  ' fora do público atual desta turma: ' + foraOutros.join(', ') + '. O vínculo continua valendo — ' +
                  'nada foi alterado; a decisão de manter ou não é sua, com as ações de sempre.';
                body.appendChild(avisoFora);
              }
              if (semVerificar) {
                var avisoFalhaCargo = document.createElement('p');
                avisoFalhaCargo.className = 'admin-empty turma-aviso-publico';
                avisoFalhaCargo.setAttribute('data-aviso-fora-publico', 'falha');
                avisoFalhaCargo.textContent = 'Não consegui ler a lista de gerentes ou de diretores nesta carga da página, então não dá para ' +
                  'dizer quem está fora do público atual desta turma — recarregue a página.';
                body.appendChild(avisoFalhaCargo);
              }
            })();

            if (!active.length) {
              body.innerHTML = '<p class="admin-empty">Nenhum participante ativo.</p>';
            } else {
              /* ── Filtros por DESTINO ─────────────────────────────────────
                 Antes havia só "ativos" contra "removidos", e "não
                 confirmado" juntava quem ainda não foi analisada com quem
                 já teve destino decidido. Agora cada pessoa que manifestou
                 interesse está em exatamente um grupo, e "Todos" mostra o
                 total real de interessados na turma — incluindo quem saiu.

                 Aguardando decisão = ainda não confirmada E ainda sem
                 destino: é o que de fato exige ação sua. */
              var naEspera   = removed.filter(function (r) { return r.movedToEspera; });
              var outraTurma = removed.filter(function (r) { return !r.movedToEspera && r.removedParaTurma; });
              var saiu       = removed.filter(function (r) { return !r.movedToEspera && !r.removedParaTurma; });
              /* "Aguardando decisão" é quem ainda não foi removida E ainda
                 não foi confirmada. Antes esse conjunto vinha partido em dois
                 botões ("Aguardando decisão" e "Não confirmados"), separados
                 só por ter ou não um motivo anotado no "Justificar…". Com o
                 motivo virando coisa de quem sai, sobrou um grupo só — e o
                 nome que diz o que falta: decidir. */
              var aguardando = interessados;

              var GRUPOS = [
                { key: 'todos',       label: 'Todos os interessados', lista: all,        removida: false },
                { key: 'confirmados', label: 'Confirmados',           lista: inscritos,  removida: false },
                { key: 'aguardando',  label: 'Aguardando decisão',    lista: aguardando, removida: false },
                { key: 'espera',      label: 'Foram para a espera',   lista: naEspera,   removida: true  },
                { key: 'outra_turma', label: 'Foram para outra turma', lista: outraTurma, removida: true  },
                { key: 'removidos',   label: 'Removidos',             lista: saiu,       removida: true  },
              ];

              var filtroStatus = _uiFiltroStatus[t.key] || 'todos';
              var tabelaWrap = document.createElement('div');

              function grupoAtual() {
                for (var i = 0; i < GRUPOS.length; i++) if (GRUPOS[i].key === filtroStatus) return GRUPOS[i];
                return GRUPOS[0];
              }

              var redesenharTabela = function () {
                var g = grupoAtual();
                tabelaWrap.innerHTML = '';
                if (!g.lista.length) {
                  tabelaWrap.innerHTML = '<p class="admin-empty">Ninguém neste grupo.</p>';
                  return;
                }
                /* Quem já saiu da turma não tem ação possível — a tabela de
                   quem saiu mostra o motivo e o destino, não botões. */
                if (g.removida) {
                  /* As colunas de dia só entram aqui quando alguém do grupo
                     realmente tem presença registrada. Quem saiu sem nunca ter
                     sido confirmada — o caso comum — não tem check-in nenhum,
                     e a tabela virava cinco colunas de traço empurrando motivo
                     e destino para fora da tela. Quando existe presença, ela
                     continua aparecendo: o histórico de quem participou e
                     depois saiu é justamente o que não pode se perder. */
                  tabelaWrap.appendChild(finalizada && algumTemPresenca(t, g.lista, checkinT)
                    ? buildRemovedPresencaTable(t, g.lista, checkinT)
                    : buildRemovedInteressadosTable(t, g.lista));
                  return;
                }
                if (g.key === 'todos') {
                  tabelaWrap.appendChild(buildParticipantesTable(t, active, checkinT, finalizada, encerrada || cancelada));
                  if (removed.length) {
                    var nota = document.createElement('p');
                    nota.className = 'admin-empty';
                    nota.style.marginTop = '10px';
                    nota.textContent = '+ ' + removed.length + ' que já saíram da turma — veja em "Foram para a espera" e "Removidos".';
                    tabelaWrap.appendChild(nota);
                  }
                  return;
                }
                tabelaWrap.appendChild(buildParticipantesTable(t, g.lista, checkinT, finalizada, encerrada || cancelada));
              };

              /* A barra some quando há um grupo só: filtro de uma coisa
                 apenas é ruído. */
              if (GRUPOS.filter(function (g) { return g.lista.length; }).length > 1) {
                var filtroBar = document.createElement('div');
                filtroBar.className = 'turma-status-filtro';
                GRUPOS.forEach(function (g) {
                  if (!g.lista.length && g.key !== 'todos') return;
                  var b = document.createElement('button');
                  b.type = 'button';
                  b.className = 'turma-status-filtro-btn' + (g.key === filtroStatus ? ' active' : '');
                  b.textContent = g.label + ' (' + g.lista.length + ')';
                  b.addEventListener('click', function () {
                    filtroStatus = g.key;
                    _uiFiltroStatus[t.key] = g.key;
                    filtroBar.querySelectorAll('.turma-status-filtro-btn').forEach(function (x) { x.classList.remove('active'); });
                    b.classList.add('active');
                    redesenharTabela();
                  });
                  filtroBar.appendChild(b);
                });
                body.appendChild(filtroBar);
              }

              redesenharTabela();
              body.appendChild(tabelaWrap);
            }
            /* O acordeão "Removidos" saiu: quem saiu da turma agora aparece
               nos filtros por destino, separado entre "Foram para a espera" e
               "Removidos" — que diz mais do que a lista única de antes. */
            var turmaAberta = !!_uiTurmasAbertas[t.key];
            body.style.display = turmaAberta ? '' : 'none';
            card.appendChild(body);
            var titleDiv = hdr.querySelector('.turma-admin-title');
            var turmaToggleIcon = hdr.querySelector('.turma-toggle-icon');
            turmaToggleIcon.textContent = turmaAberta ? '▾' : '▸';
            titleDiv.addEventListener('click', function () {
              var collapsed = body.style.display === 'none';
              body.style.display = collapsed ? '' : 'none';
              turmaToggleIcon.textContent = collapsed ? '▾' : '▸';
              _uiTurmasAbertas[t.key] = collapsed;
            });
            return card;
          }

          /* ── Renderizar eventos com turmas agrupadas ────────────────────── */
          EVENTOS_LIST.forEach(function (ev) {
            /* turmas do evento pela data de início (1º dia); sem data vão para o fim; empate = ordem de criação */
            var turmasEvento = TURMAS_LIST.filter(function (t) { return t.eventoKey === ev.key; }).sort(function (a, b) {
              var da = a.dias[0] || '', db = b.dias[0] || '';
              if (da !== db) return !da ? 1 : !db ? -1 : da.localeCompare(db);
              return a.order - b.order;
            });

            var evSection = document.createElement('div');
            /* overflow:visible — não pode ser hidden: os cards de turma dentro
               têm menu "⋯" posicionado absoluto, que corta se um ancestral
               qualquer clipar o conteúdo. Arredondamento replicado no header/
               body abaixo em vez de depender do clip (mesmo motivo do fix em
               .turma-admin-card). */
            evSection.style.cssText = 'border:1px solid var(--line-strong);border-radius:8px;margin-bottom:24px;overflow:visible';
            evSection.setAttribute('data-ev-key', ev.key);

            /* cabeçalho do evento — clicável para expandir/recolher */
            var evHdr = document.createElement('div');
            evHdr.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:14px 18px;background:var(--panel-2);border-bottom:1px solid var(--line-strong);cursor:pointer;user-select:none;border-radius:8px 8px 0 0';
            var evToggleIcon = document.createElement('span');
            evToggleIcon.className = 'ev-toggle-icon';
            evToggleIcon.style.cssText = 'color:var(--ink-2);font-size:.85rem;flex-shrink:0;transition:transform .15s';
            evToggleIcon.textContent = '▸';
            /* flex:1;min-width:0;overflow-wrap:anywhere sem white-space:nowrap:
               o nome QUEBRA linha (só em caso extremo) em vez de truncar com
               "…". Um evento com poucos selos (sem público restrito) cabia
               inteiro numa linha e escondia o problema; um com "público
               restrito do evento · N" (dois selos, cada um mais largo que
               "fora da página" sozinho) disputava espaço na MESMA linha do
               nome — com nowrap+ellipsis, ele cortava o nome ("FORÇA ÁGIL -
               ..."). O nome do evento é a única coisa ali que não pode virar
               reticências: é o que identifica QUAL evento é aquele card.
               evQuebraLinha logo abaixo (flex-basis:100%) empurra meta/selos/
               botões pra uma segunda linha do flex — assim o nome não perde
               espaço pra eles em nomes do tamanho normal (só o toggle divide
               a primeira linha com ele) e continua quebrando sozinho, sem
               overflow escondido, no caso raro de um nome maior que a
               largura inteira do cabeçalho. */
            var evNome = document.createElement('span');
            evNome.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;font-family:var(--font-head);letter-spacing:.06em;font-size:.9rem;color:var(--ink)';
            evNome.textContent = ev.nome;
            var evQuebraLinha = document.createElement('span');
            evQuebraLinha.style.cssText = 'flex-basis:100%;height:0';
            var evMeta = document.createElement('span');
            evMeta.style.cssText = 'color:var(--ink-2);font-size:.85rem;min-width:0;overflow-wrap:anywhere';
            /* o período aparece com o evento FECHADO: é o que se procura ao bater o olho na lista de eventos */
            var evPeriodo = periodoDoEvento(turmasEvento);
            evMeta.className = 'ev-admin-meta';
            evMeta.textContent = (evPeriodo ? '📅 ' + evPeriodo + ' · ' : '') + ev.cargaHoraria + 'h · ' + turmasEvento.length + ' turma' + (turmasEvento.length !== 1 ? 's' : '');
            var evEditBtn = document.createElement('button');
            evEditBtn.className = 'btn btn--sm';
            evEditBtn.style.cssText = 'padding:4px 10px;font-size:.72rem';
            evEditBtn.innerHTML = '&#x270E; Editar evento';
            evEditBtn.addEventListener('click', function (e) { e.stopPropagation(); openEventoFormModal(ev); });
            var evNewTurmaBtn = document.createElement('button');
            evNewTurmaBtn.className = 'btn btn--sm btn--primary';
            evNewTurmaBtn.style.cssText = 'padding:4px 10px;font-size:.72rem';
            evNewTurmaBtn.innerHTML = '+ Nova turma';
            evNewTurmaBtn.addEventListener('click', function (e) { e.stopPropagation(); openTurmaFormModal(null, ev.key); });
            var evRoteiroBtn = document.createElement('button');
            evRoteiroBtn.className = 'btn btn--sm';
            evRoteiroBtn.style.cssText = 'padding:4px 10px;font-size:.72rem';
            evRoteiroBtn.innerHTML = '&#x1F4CB; Roteiro';
            evRoteiroBtn.title = 'Roteiro-base de facilitação deste evento — todas as turmas herdam, cada uma pode personalizar';
            evRoteiroBtn.addEventListener('click', function (e) { e.stopPropagation(); openRoteiroEventoModal(ev); });
            evHdr.appendChild(evToggleIcon);
            evHdr.appendChild(evNome);
            evHdr.appendChild(evQuebraLinha);
            evHdr.appendChild(evMeta);
            var evProg = document.createElement('span');
            evProg.className = 'ev-programas-selo';
            evProg.setAttribute('data-ev-programas', ev.key);
            evProg.title = 'Programas de que este evento faz parte (ADMIN › Programas › abrir o programa › Eventos, meta e capacidade).';
            evProg.textContent = textoProgramasDoEvento(ev.key); evProg.hidden = !evProg.textContent;
            if (evProg.textContent === 'em nenhum programa') evProg.classList.add('ev-programas-selo--nenhum');
            evHdr.appendChild(evProg);
            /* Evento fora do ar continua INTEIRO aqui: turmas, participantes,
               fila, presença, certificado — tudo se gerencia igual. Some só da
               página das pessoas. Sem este selo, não haveria como saber olhando
               o painel que ele não está sendo divulgado. Entra depois do meta e
               antes dos botões, com evEditBtn já filho do cabeçalho. */
            if (!ev.publicado) {
              var evOff = document.createElement('span');
              evOff.textContent = 'fora da página';
              evOff.title = 'Este evento não aparece na página Turmas. Ninguém foi removido: inscritas, fila e acessos continuam iguais.';
              evOff.style.cssText = 'flex-shrink:0;font-family:var(--font-mono);font-size:.62rem;letter-spacing:.08em;' +
                'text-transform:uppercase;color:var(--ink-2);border:1px solid var(--line-strong);' +
                'border-radius:99px;padding:3px 9px;white-space:nowrap';
              evHdr.appendChild(evOff);
            }
            /* Restrito a diretores: mesmo raciocínio do selo acima — sem ele,
               não dá pra saber olhando o painel que o resto das pessoas não
               vê este evento na página Turmas. */
            if (ev.restritoADiretores) {
              var evRestrito = document.createElement('span');
              evRestrito.textContent = 'só diretores/admin';
              evRestrito.title = 'Este evento só aparece na página Turmas para quem está na aba Diretores ou é administrador. Para os demais, some da vitrine como se estivesse fora da página.';
              evRestrito.style.cssText = 'flex-shrink:0;font-family:var(--font-mono);font-size:.62rem;letter-spacing:.08em;' +
                'text-transform:uppercase;color:var(--gold);border:1px solid rgba(245,197,24,.5);' +
                'border-radius:99px;padding:3px 9px;white-space:nowrap';
              evHdr.appendChild(evRestrito);
            }
            /* Terceiro selo da mesma família: sem ele, "ninguém se inscreveu"
               e "ninguém PODE se inscrever" se parecem na tela. O número é o
               tamanho da lista — lista vazia num evento restrito quer dizer
               que ele está invisível para todo mundo que não é admin. */
            if (ev.publicoRestrito) {
              var noPublicoEv = Object.keys(_publicoPorEvento[ev.key] || {}).length;
              var evPub = document.createElement('span');
              evPub.textContent = '\u{1F465} público restrito do evento · ' + noPublicoEv;
              evPub.title = 'Este evento só aparece na página Turmas, e só admite participantes, para quem está na lista dele. Vale para todas as turmas do evento.';
              evPub.style.cssText = 'flex-shrink:0;font-family:var(--font-mono);font-size:.62rem;letter-spacing:.08em;' +
                'text-transform:uppercase;color:#a99dff;border:1px solid rgba(138,127,255,.5);' +
                'border-radius:99px;padding:3px 9px;white-space:nowrap';
              evHdr.appendChild(evPub);
            }
            /* Só aparece em evento restrito, como o botão equivalente no menu
               ⋯ da turma: num evento aberto a lista não decide nada. */
            if (ev.publicoRestrito) {
              var evPublicoBtn = document.createElement('button');
              evPublicoBtn.className = 'btn btn--sm';
              evPublicoBtn.style.cssText = 'padding:4px 10px;font-size:.72rem;border-color:rgba(138,127,255,.5);color:#a99dff';
              evPublicoBtn.innerHTML = '&#x1F465; Público restrito do evento';
              evPublicoBtn.title = 'Quem pode ver e participar deste evento';
              evPublicoBtn.addEventListener('click', (function (ee) {
                return function (e) { e.stopPropagation(); openPublicoModal({ tipo: 'evento', key: ee.key, label: ee.nome }); };
              })(ev));
              evHdr.appendChild(evPublicoBtn);
            }
            evHdr.appendChild(evEditBtn);
            evHdr.appendChild(evNewTurmaBtn);
            evHdr.appendChild(evRoteiroBtn);
            evSection.appendChild(evHdr);

            /* turmas do evento — começa recolhido */
            var turmasWrap = document.createElement('div');
            turmasWrap.className = 'ev-turmas-wrap';
            var evAberto = !!_uiEventosAbertos[ev.key];
            turmasWrap.style.cssText = 'padding:16px;display:' + (evAberto ? 'flex' : 'none') + ';flex-direction:column;gap:16px';
            evToggleIcon.textContent = evAberto ? '▾' : '▸';
            evHdr.addEventListener('click', function () {
              var collapsed = turmasWrap.style.display === 'none';
              turmasWrap.style.display = collapsed ? 'flex' : 'none';
              evToggleIcon.textContent = collapsed ? '▾' : '▸';
              _uiEventosAbertos[ev.key] = collapsed;
            });
            if (!turmasEvento.length) {
              var tEmpty = document.createElement('p');
              tEmpty.className = 'admin-empty';
              tEmpty.style.marginBottom = '0';
              tEmpty.textContent = 'Nenhuma turma neste evento. Clique em "+ Nova turma" para criar.';
              turmasWrap.appendChild(tEmpty);
            } else {
              turmasEvento.forEach(function (t) { turmasWrap.appendChild(buildTurmaCard(t)); });
            }
            evSection.appendChild(turmasWrap);
            c.appendChild(evSection);
          });

          /* ── Turmas sem evento ──────────────────────────────────────────── */
          var semEvento = TURMAS_LIST.filter(function (t) { return !t.eventoKey; });
          if (semEvento.length) {
            var semEventoSection = document.createElement('div');
            /* Marcado como os eventos são por data-ev-key: é o outro lugar
               legítimo onde uma turma pode aparecer, e o teste automático
               usa isso pra garantir que nenhuma turma fica solta na aba. */
            semEventoSection.setAttribute('data-sem-evento', '1');
            semEventoSection.style.cssText = 'border:1px solid rgba(255,165,0,.3);border-radius:8px;margin-bottom:24px;overflow:visible';
            var semEventoHdr = document.createElement('div');
            semEventoHdr.style.cssText = 'display:flex;align-items:center;gap:10px;padding:12px 18px;background:var(--panel-2);border-bottom:1px solid rgba(255,165,0,.3);border-radius:8px 8px 0 0';
            semEventoHdr.innerHTML = '<span style="color:#ffb347;font-size:.8rem;font-family:var(--font-head);letter-spacing:.08em">⚠ TURMAS SEM EVENTO</span>' +
              '<span style="color:var(--ink-2);font-size:.82rem;flex:1">Edite cada turma e vincule a um evento.</span>';
            semEventoSection.appendChild(semEventoHdr);
            var semEventoWrap = document.createElement('div');
            semEventoWrap.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:16px';
            semEvento.forEach(function (t) { semEventoWrap.appendChild(buildTurmaCard(t)); });
            semEventoSection.appendChild(semEventoWrap);
            c.appendChild(semEventoSection);
          }

          /* Lista de Espera entra dentro do card de cada evento — precisa dos
             containers `.ev-turmas-wrap` já no DOM, por isso só depois de
             todos os c.appendChild(evSection) acima. */
          loadEspera();

          /* ── Callbacks: filtro e expand/collapse ─────────────────────────── */
          function setEvExpanded(evSec, expanded) {
            var tw = evSec.querySelector('.ev-turmas-wrap');
            var icon = evSec.querySelector('.ev-toggle-icon');
            if (tw) tw.style.display = expanded ? 'flex' : 'none';
            if (icon) icon.textContent = expanded ? '▾' : '▸';
            _uiEventosAbertos[evSec.getAttribute('data-ev-key')] = expanded;
          }
          function setTurmaExpanded(cardEl, expanded) {
            var b = cardEl.querySelector('.turma-admin-body');
            var icon = cardEl.querySelector('.turma-toggle-icon');
            if (b) b.style.display = expanded ? '' : 'none';
            if (icon) icon.textContent = expanded ? '▾' : '▸';
            _uiTurmasAbertas[cardEl.id.replace('turma-card-', '')] = expanded;
          }
          expandAllBtn.addEventListener('click', function () {
            Array.from(c.querySelectorAll('[data-ev-key]')).forEach(function (sec) { setEvExpanded(sec, true); });
            Array.from(c.querySelectorAll('.turma-admin-card')).forEach(function (cd) { setTurmaExpanded(cd, true); });
          });
          collapseAllBtn.addEventListener('click', function () {
            Array.from(c.querySelectorAll('[data-ev-key]')).forEach(function (sec) { setEvExpanded(sec, false); });
            Array.from(c.querySelectorAll('.turma-admin-card')).forEach(function (cd) { setTurmaExpanded(cd, false); });
          });
          function aplicarFiltroEvento(expandirEscolhido) {
            var chosen = filterSel.value;
            Array.from(c.querySelectorAll('[data-ev-key]')).forEach(function (sec) {
              var matches = !chosen || sec.getAttribute('data-ev-key') === chosen;
              sec.style.display = matches ? '' : 'none';
              if (matches && chosen && expandirEscolhido) setEvExpanded(sec, true);
            });
          }
          filterSel.addEventListener('change', function () {
            _uiFiltroEvento = filterSel.value;
            aplicarFiltroEvento(true);
          });
          /* Reaplica o filtro escolhido antes do redesenho — sem expandir de
             novo, para não desfazer o que a pessoa recolheu na mão. */
          if (_uiFiltroEvento) {
            filterSel.value = _uiFiltroEvento;
            if (filterSel.value !== _uiFiltroEvento) _uiFiltroEvento = '';  /* evento apagado nesse meio-tempo */
            else aplicarFiltroEvento(false);
          }

          /* Devolve a rolagem ao ponto onde a pessoa estava — a não ser que o endereço peça uma turma (aí vai até ela). */
          if (!irParaTurmaDoEndereco() && !primeiraVez && scrollAntes) {
            requestAnimationFrame(function () { window.scrollTo(0, scrollAntes); });
          }
        });
        });
      });
    });
    });
    });
  }

  /* Tabela única de participantes — usada em qualquer estado da turma (aberta
     ou com interesse encerrado). Confirmar/Desconfirmar/Adicionar/Remover não
     dependem de a turma estar encerrada: a inscrição real acontece no CMFlex,
     que não espera o portal fechar a captação de interesse. As colunas de
     presença/frequência exigem duas coisas: turma com interesse encerrado,
     porque o check-in em si (abrir dia, escanear QR) só existe aí, E alguém
     confirmada na lista, porque só ela pode ter presença. */
  function buildParticipantesTable(t, records, checkinT, finalizada, encerrada) {
    var minDias = minimoDiasDaTurma(t);
    var wrap = document.createElement('div');
    wrap.className = 'table-scroll-wrap';

    /* Presença só existe para quem foi confirmada. Numa lista em que ninguém
       é — o filtro "Aguardando decisão" — as colunas de dia sairiam todas com
       traço e ainda empurrariam a coluna de ações para fora da tela, fazendo
       parecer que não dá mais para confirmar ou remover. Mesma regra já usada
       na lista de quem saiu. */
    var comPresenca = finalizada && records.some(inscricaoValida);

    var tbl = '<table class="admin-table participantes-table' + (comPresenca ? ' presenca-table' : '') + '"><thead><tr>' +
      '<th>Nome</th><th>E-mail</th><th>Área</th><th>Status</th>';
    if (comPresenca) {
      t.dias.forEach(function (d) { tbl += '<th class="dia-th">' + fmtDia(d) + '</th>'; });
      tbl += '<th>Freq.</th>';
    } else {
      tbl += '<th>Data registro</th>';
    }
    tbl += '<th></th></tr></thead><tbody>';

    records.forEach(function (r) {
      var eKey = emailKeyFromEmail(r.email);
      /* MESMA regra do resto do sistema: inscrita é status 'inscrito' E
         confirmedByAdmin preenchido. Aqui o painel olhava só o status, e
         essa diferença escondeu um problema real (08-09/09/2026, turma
         de setembro): uma confirmação gravada sem sessão de admin ficava
         com o status 'inscrito' e sem quem confirmou, então o painel
         dizia "Inscrito" enquanto a pessoa não tinha acesso a
         Conteúdos/Treinamento e via a própria Minha Área como se
         ninguém a tivesse confirmado. Alinhado, o painel volta a
         mostrar essas pessoas como pendentes — com o selo abaixo
         explicando o porquê — e o botão da linha já vira "Confirmar",
         que conserta o registro num clique. */
      var confirmacaoIncompleta = confirmacaoIncompletaDe(r);
      var isInscrito = inscricaoValida(r);
      /* Registros anteriores ao fim do "Justificar…" ainda carregam
         motivoNaoConfirmado. O selo continua sendo desenhado para não
         apagar da tela o que já foi anotado — mas nada grava esse campo
         hoje, e essas pessoas voltaram a aparecer como aguardando decisão,
         que é o que de fato falta nelas. */
      var motivoBadge = '';
      if (!isInscrito && r.motivoNaoConfirmado) {
        var ondeFez = r.motivoNaoConfirmado === 'ja_participou' ? ondeJaParticipou(eKey, t.key) : [];
        var motivoLabel = r.motivoNaoConfirmado === 'sem_vagas' ? 'Sem vagas'
          : r.motivoNaoConfirmado === 'ja_participou'
              ? ('Já participou' + (ondeFez.length ? ' · ' + ondeFez.map(function (x) { return x.label; }).join(', ') : ''))
          : 'Substituída';
        var motivoCls = r.motivoNaoConfirmado === 'sem_vagas' ? 'motivo-sem-vagas'
          : r.motivoNaoConfirmado === 'ja_participou' ? 'motivo-ja-participou'
          : 'motivo-substituida';
        var porQuem = (r.motivoNaoConfirmado === 'substituida' && r.substituidaPorNome)
          ? ' por ' + r.substituidaPorNome : '';
        motivoBadge = '<span class="motivo-badge ' + motivoCls + '" title="' + esc(motivoLabel + porQuem) + '">' +
          motivoLabel + (porQuem ? ' <span class="motivo-porquem">' + esc(r.substituidaPorNome) + '</span>' : '') + '</span>';
      }
      if (confirmacaoIncompleta) {
        motivoBadge = '<span class="motivo-badge motivo-incompleta" title="Esta inscrição foi gravada sem registrar quem confirmou, então o sistema não a reconhece: a pessoa fica sem acesso a Conteúdos/Treinamento e vê a própria Minha Área como não confirmada. Clique em Confirmar para regravar corretamente.">Confirmação incompleta</span>' + motivoBadge;
      }
      /* incluída pelo admin com a turma lotada: o motivo fica à vista */
      if (r.acimaDasVagas) {
        var av = r.acimaDasVagas;
        motivoBadge += '<span class="motivo-badge motivo-acima-vagas" title="' + esc('Incluída acima das vagas (' + (av.ocupadas || 0) + ' de ' + (av.vagas || 0) + ') por ' + (av.porNome || av.por || 'admin') + ': ' + (av.motivo || '')) + '">Acima das vagas</span>';
      }
      /* fora do público atual: só sinaliza (o vínculo continua valendo; a decisão é do admin) */
      var fora = sinalizacaoForaDoPublico(t, r, encerrada);
      if (fora && fora.estado === 'incompativel') {
        var foraTxt = textoForaDoPublico(t, fora);
        motivoBadge += '<span class="motivo-badge motivo-fora-publico" data-fora-publico="' + fora.motivos.join(' ') + '" title="' +
          esc('Fora do público atual: ' + foraTxt + '. O vínculo continua valendo — nada foi alterado.') + '">Fora do público atual</span>' +
          '<span class="fora-publico-motivos">' + esc(foraTxt) + '</span>';
      }
      var foraRegras = sinalizacaoForaDasRegras(t, r, encerrada);
      if (foraRegras) {
        motivoBadge += '<span class="motivo-badge motivo-fora-publico" data-fora-regras="1" title="' + esc('Fora das regras do evento: ' + foraRegras + '. Nada foi alterado — confirmar só como exceção.') + '">Fora das regras do evento</span>' +
          '<span class="fora-publico-motivos">' + esc(foraRegras) + '</span>';
      }
      /* exceção autorizada pelo admin: o que foi dispensado, o motivo, quem e quando */
      if (r.excecaoAdmin) {
        var ex = r.excecaoAdmin, exRegras = Object.keys(ex.regras || {}).map(function (x) { return ROTULO_REGRA_EXCECAO[x] || x; }).join('; ');
        motivoBadge += '<span class="motivo-badge motivo-excecao" data-excecao-admin="' + esc(Object.keys(ex.regras || {}).join(' ')) + '" title="' +
          esc('Exceção autorizada por ' + (ex.porNome || ex.por || 'admin') + ' em ' + fmtDate(ex.em) + ': ' + exRegras + '. Motivo: ' + (ex.motivo || '')) + '">Exceção autorizada</span>' +
          '<span class="fora-publico-motivos">' + esc(exRegras + ' — ' + (ex.motivo || '') + ' (' + (ex.porNome || ex.por || 'admin') + ', ' + fmtDate(ex.em) + ')') + '</span>';
      }
      var statusCell = '<td><span class="status-badge ' + (isInscrito ? 'status-inscrito">Inscrito' : 'status-interessado">Interessado') + '</span>' + motivoBadge + '</td>';

      var midCells;
      if (comPresenca) {
        if (!isInscrito) {
          midCells = t.dias.map(function () { return '<td class="dia-cell">—</td>'; }).join('') + '<td>—</td>';
        } else {
          var diasPresente = 0;
          var cells = t.dias.map(function (d) {
            var ck = checkinT[d] && checkinT[d][eKey];
            if (ck) {
              diasPresente++;
              var ra = 'data-turma="' + t.key + '" data-dia="' + d + '" data-ekey="' + eKey + '" data-name="' + esc(r.name) + '"';
              var badge = ck.source === 'admin'
                ? '<button class="ck-badge ck-adm ck-undo-btn" title="Remover presença (admin)" ' + ra + '>✓ adm</button>'
                : '<button class="ck-badge ck-qr ck-undo-btn" title="Remover presença (QR)" ' + ra + '>✓ qr</button>';
              return '<td class="dia-cell">' + badge + '</td>';
            }
            /* botão para registrar retroativo */
            return '<td class="dia-cell"><button class="ck-manual-btn" ' +
              'data-turma="' + t.key + '" data-dia="' + d + '" ' +
              'data-ekey="' + eKey + '" data-name="' + esc(r.name) + '" ' +
              'data-email="' + esc(r.email) + '" data-area="' + esc(r.area || '') + '"' +
              '>—</button></td>';
          });
          var freq = diasPresente + '/' + t.dias.length;
          var atingiu = diasPresente >= minDias;
          var freqClass = atingiu ? 'freq-ok' : 'freq-nok';
          midCells = cells.join('') + '<td><span class="' + freqClass + '">' + freq + '</span></td>';
        }
      } else {
        midCells = '<td>' + fmtDate(r.date) + '</td>';
      }

      /* O seletor "Justificar…" saiu daqui. Ele criava um terceiro estado —
         "não confirmada, com um motivo, mas ainda na turma" — que não existe
         na prática: sem vagas, já participou ou substituída são razões para
         confirmar ou remover, não para deixar a pessoa parada na lista. Os
         três motivos viraram motivos de remoção. */
      var actionBtn = isInscrito
        ? '<button class="cf-unconfirm-btn" data-turma="' + t.key + '" data-ekey="' + eKey + '" data-name="' + esc(r.name) + '" data-email="' + esc(r.email) + '" data-area="' + esc(r.area || '') + '">Desconfirmar</button>'
        : turmaEstaCancelada(t.key) ? ''
        : '<button class="cf-confirm-btn" data-turma="' + t.key + '" data-ekey="' + eKey + '" data-name="' + esc(r.name) + '" data-email="' + esc(r.email) + '" data-area="' + esc(r.area || '') + '">Confirmar</button>';

      var dateOriginal = r.date || new Date().toISOString();
      tbl += '<tr><td data-nv-ekey="' + eKey + '" data-nv-turma="' + t.key + '">' + esc(r.name) + seloNaoVaiAdmin(eKey, t.key) + '</td><td>' + esc(r.email) + '</td><td>' +
        esc(r.area || '—') + '</td>' + statusCell + midCells +
        '<td class="turma-row-actions">' + actionBtn +
          /* Um caminho só: sair da turma. Ir para a lista de espera virou
             uma escolha DENTRO da remoção — na prática sempre foi a mesma
             decisão, com dois botões e duas listas de motivo que se
             sobrepunham ("sem vagas" e "a pedido" estavam nas duas). */
          '<button class="ck-remove-btn" data-turma="' + t.key + '" data-ekey="' + eKey + '" data-name="' + esc(r.name) + '" data-email="' + esc(r.email) + '" data-area="' + esc(r.area || '') + '" data-date="' + esc(dateOriginal) + '">Remover</button>' +
        '</td></tr>';
    });

    tbl += '</tbody></table>';
    wrap.innerHTML = tbl;

    /* delegação de eventos: confirmar/desconfirmar, desfazer check-in, check-in manual, remoção */
    wrap.addEventListener('click', function (e) {
      var confirmBtn = e.target.closest('.cf-confirm-btn');
      if (confirmBtn) {
        confirmarInscrito(confirmBtn.dataset.turma, confirmBtn.dataset.ekey, { name: confirmBtn.dataset.name, email: confirmBtn.dataset.email, area: confirmBtn.dataset.area });
        return;
      }
      var unconfirmBtn = e.target.closest('.cf-unconfirm-btn');
      if (unconfirmBtn) {
        desconfirmarInscrito(unconfirmBtn.dataset.turma, unconfirmBtn.dataset.ekey, { name: unconfirmBtn.dataset.name, email: unconfirmBtn.dataset.email, area: unconfirmBtn.dataset.area });
        return;
      }
      var undoBtn = e.target.closest('.ck-undo-btn');
      if (undoBtn) {
        adminConfirm('Remover presença de ' + undoBtn.dataset.name + ' em ' + fmtDia(undoBtn.dataset.dia) + '?', function () {
          firebase.database().ref('turmas-checkin/' + undoBtn.dataset.turma + '/' + undoBtn.dataset.dia + '/' + undoBtn.dataset.ekey).remove(function (err) {
            if (err) { adminAlert('Erro ao remover presença.'); return; }
            loadInterests();
          });
        });
        return;
      }
      var btn = e.target.closest('.ck-manual-btn');
      if (btn) {
        adminCheckin(btn.dataset.turma, btn.dataset.dia, btn.dataset.ekey, {
          name: btn.dataset.name, email: btn.dataset.email, area: btn.dataset.area
        });
        return;
      }
      /* O botão "→ Espera" deixou de existir: ir para a fila virou uma
         opção dentro de "Remover". O tratador dele saiu junto para não
         ficar código apontando para um botão que ninguém mais desenha. */
      var remBtn = e.target.closest('.ck-remove-btn');
      if (remBtn) {
        var sess2 = window.faAuth && window.faAuth.getSession();
        /* Remover passou a exigir motivo, como já acontece na lista de
           espera: sem isso a tabela de Removidos dizia só "Removida pelo
           admin", e o porquê se perdia — inclusive o caso mais comum, que
           é a própria pessoa ter pedido para sair. */
        adminConfirmComMotivo(
          'Remover ' + remBtn.dataset.name + ' da turma?\n\nEla sairá da lista de participantes. O histórico de presença é preservado.',
          MOTIVOS_REMOCAO_TURMA,
          function (motivo, detalhe, turmaDestino, para) {
            var pessoa = {
              name:  remBtn.dataset.name,
              email: remBtn.dataset.email,
              area:  remBtn.dataset.area || '',
              /* A fila respeita a ordem de chegada: vai sempre a data e hora
                 do interesse ORIGINAL, nunca a data da remoção. */
              date:  remBtn.dataset.date
            };

            function aplicar(subst) {
              var razao = subst ? ('Substituída por ' + subst.name) : (detalhe || motivoEsperaLabel(motivo));
              if (para && para.tipo === 'espera') {
                migrarParaEspera(remBtn.dataset.turma, remBtn.dataset.ekey, pessoa, motivo, razao, subst);
                return;
              }
              /* outra turma: a porta única da transferência valida o destino ANTES de tirar a pessoa daqui */
              if (para && para.tipo === 'turma') {
                movimentarParaTurma({ pessoa: pessoa, eKey: remBtn.dataset.ekey, destino: para.turmaKey, status: para.status,
                  origem: { tipo: 'turma', turmaKey: remBtn.dataset.turma }, motivo: motivo, razao: razao, subst: subst }, adminAlert, loadInterests);
                return;
              }
              /* "Já participou" também escolhe uma turma, mas a que ela JÁ
                 FEZ — guardar isso como destino a mandaria para o filtro
                 "Foram para outra turma", que é outra situação. */
              var destino = (turmaDestino && !turmaDestino.jaFeita) ? turmaDestino : null;
              var updates = {
                removed: true,
                removedParaTurma:      destino ? destino.key   : null,
                removedParaTurmaLabel: destino ? destino.label : null,
                removedDate: new Date().toISOString(),
                removedReason: razao,
                removedMotivo: motivo || null
              };
              if (turmaDestino && turmaDestino.jaFeita) {
                updates.jaParticipouTurma      = turmaDestino.key;
                updates.jaParticipouTurmaLabel = turmaDestino.label;
              }
              if (subst) {
                updates.substituidaPor      = subst.email || null;
                updates.substituidaPorNome  = subst.name  || null;
                updates.substituidaEm       = new Date().toISOString();
                updates.substituidaPorAdmin = sess2 ? (sess2.name || sess2.email) : null;
              }
              if (sess2) { updates.removedByAdmin = sess2.email; updates.removedByAdminName = sess2.name || sess2.email; }
              firebase.database().ref('turmas-interesse/' + remBtn.dataset.turma + '/' + remBtn.dataset.ekey).update(updates, function (err) {
                if (!err) loadInterests();
              });
            }

            /* "Substituída" é o único motivo que precisa de uma segunda
               pergunta: sem dizer QUEM ficou com a vaga, o registro não
               responde o que se pergunta depois. Cancelar aí desiste da
               remoção inteira — melhor do que gravar meia informação. */
            if (motivo === 'substituida') {
              escolherSubstituta(remBtn.dataset.turma, remBtn.dataset.ekey, remBtn.dataset.name, function (quem) {
                if (quem) aplicar(quem);
              });
              return;
            }
            aplicar(null);
          },
          (function () {
            /* a lista de espera só é oferecida quando o evento da turma a aceita (esperaAtiva) */
            var evR = EVENTOS_LIST.filter(function (x) { return x.key === turmaEventoKey(remBtn.dataset.turma); })[0];
            var aceita = !!(evR && evR.esperaAtiva);
            var regR = (_interessesAdmin[remBtn.dataset.turma] || {})[remBtn.dataset.ekey] || {};
            return { destinos: true, excluirTurma: remBtn.dataset.turma, padrao: aceita ? 'espera' : 'nenhum',
              espera: { permitida: aceita, nota: 'desligada neste evento ("Aceitar lista de espera" está desmarcado)' },
              origemInscrita: inscricaoValida(regR) };
          })(),
          ondeJaParticipou(remBtn.dataset.ekey, remBtn.dataset.turma));
      }
    });

    return wrap;
  }

  /* Removidos de uma turma ainda aberta — só leitura, com o motivo quando houver */
  /* Para onde a pessoa foi ao sair da turma. Antes isso ficava espremido
     dentro da célula de motivo, então não dava para varrer a coluna e
     responder "quem foi para outra turma, e qual?". */
  function destinoDeQuemSaiu(r) {
    if (r.movedToEspera)        return '<span class="destino-badge destino-espera">Lista de espera</span>';
    if (r.removedParaTurmaLabel) return '<span class="destino-badge destino-turma">' + esc(r.removedParaTurmaLabel) + '</span>';
    /* Quem saiu porque outra pessoa ficou com a vaga não é a mesma coisa que
       "saiu": o motivo aparece na coluna ao lado com o nome de quem entrou,
       mas a coluna Destino é a que se varre com o olho. */
    if (r.removedMotivo === 'substituida') return '<span class="destino-badge destino-substituida">Substituída</span>';
    return '<span class="destino-badge destino-saiu">Saiu</span>';
  }

  /* Quem tirou a pessoa da turma. A tela escrevia "Removida pelo admin"
     sempre que o motivo estava vazio — afirmando uma autoria que ela não
     conhecia: quem tira o próprio interesse pelo site também deixa o motivo
     vazio e aparecia como removida pelo admin. Agora só se afirma o que está
     gravado — o nome de quem removeu (só a remoção pelo painel grava), o
     status "removido" (só a saída pelo site grava), ou nada. */
  /* Três motivos pedem uma segunda resposta. Quando ela falta, o motivo
     está incompleto — não errado: "Já participou de uma turma" sem dizer
     qual, "Vai fazer em outra turma" sem a turma, "Substituída" sem quem.
     Isso é lacuna, e lacuna se preenche. */
  function motivoIncompleto(r) {
    if (!r.removedReason) return false;
    if (r.removedMotivo === 'ja_participou') return !r.jaParticipouTurmaLabel;
    if (r.removedMotivo === 'outra_turma')   return !r.removedParaTurmaLabel;
    if (r.removedMotivo === 'substituida')   return !r.substituidaPorNome;
    return false;
  }

  function motivoDeQuemSaiu(t, r) {
    var motivo = r.removedReason
      ? esc(r.removedReason)
      : '<span class="removido-sem-motivo">motivo não registrado</span>';
    var notas = [];
    if (r.removedByAdminName)         notas.push('por ' + r.removedByAdminName);
    else if (r.status === 'removido') notas.push('pela própria pessoa');
    /* O motivo preenchido depois não é a mesma coisa que o motivo capturado
       na hora da saída — o registro diz qual dos dois é. */
    if (r.motivoCompletadoPor)      notas.push('motivo completado depois por ' + r.motivoCompletadoPor);
    else if (r.motivoRegistradoPor) notas.push('motivo registrado depois por ' + r.motivoRegistradoPor);
    var linha = notas.length ? '<span class="removido-por">' + esc(notas.join(' · ')) + '</span>' : '';
    /* O botão aparece nas duas lacunas — motivo ausente e motivo sem o
       complemento — e em mais nada: escolha já registrada e completa não se
       reescreve por aqui. */
    var falta = !r.removedReason ? 'registrar' : (motivoIncompleto(r) ? 'completar' : '');
    var botao = !falta ? '' :
      '<button class="motivo-add-btn" data-turma="' + t.key + '" data-ekey="' + emailKeyFromEmail(r.email) +
      '" data-name="' + esc(r.name) + '" data-quando="' + esc(r.removedDate || '') +
      '" data-motivo="' + esc(falta === 'completar' ? (r.removedMotivo || '') : '') + '">+ ' + falta + ' motivo</button>';
    /* Sair da turma é reversível e fica no histórico; isto aqui não. Só
       aparece depois da remoção, então excluir de vez exige duas decisões
       separadas — é o que se quer numa ação que não dá para desfazer. */
    var excluir =
      '<button class="registro-del-btn" data-turma="' + t.key + '" data-ekey="' + emailKeyFromEmail(r.email) +
      '" data-name="' + esc(r.name) + '">&#x1F5D1; excluir registro</button>';
    return motivo + linha + botao + excluir;
  }

  /* Preenche o motivo de uma saída que ficou em branco — os casos anteriores
     à exigência de motivo, e os de quem saiu pelo site, que não pergunta
     nada. Não desfaz nem refaz a remoção: mexe apenas no motivo. */
  function registrarMotivoDepois(turmaKey, eKey, nome, quando, motivoAtual) {
    var sess = window.faAuth && window.faAuth.getSession();
    var completando = !!motivoAtual;
    adminConfirmComMotivo(
      completando
        ? ('Completar o motivo da saída de ' + nome + '?\n\nO motivo já está registrado, mas falta a informação que ele pede. Isto acrescenta só ela — o motivo, a saída, a data e o destino não mudam.')
        : ('Registrar o motivo da saída de ' + nome + '?\n\nEla saiu da turma em ' + fmtDate(quando) +
           ' e o motivo ficou em branco. Isto preenche só o motivo — a saída, a data e o destino não mudam.'),
      MOTIVOS_REMOCAO_TURMA,
      function (motivo, detalhe, turmaDestino) {
        function gravar(subst) {
          var base = 'turmas-interesse/' + turmaKey + '/' + eKey + '/';
          var u = {};
          u[base + 'removedMotivo'] = motivo;
          u[base + 'removedReason'] = subst ? ('Substituída por ' + subst.name) : (detalhe || motivoEsperaLabel(motivo));
          if (turmaDestino && !turmaDestino.jaFeita) {
            u[base + 'removedParaTurma']      = turmaDestino.key;
            u[base + 'removedParaTurmaLabel'] = turmaDestino.label;
          }
          if (turmaDestino && turmaDestino.jaFeita) {
            u[base + 'jaParticipouTurma']      = turmaDestino.key;
            u[base + 'jaParticipouTurmaLabel'] = turmaDestino.label;
          }
          if (subst) {
            u[base + 'substituidaPor']     = subst.email || null;
            u[base + 'substituidaPorNome'] = subst.name  || null;
          }
          var quemAgora = sess ? (sess.name || sess.email) : null;
          if (completando) {
            u[base + 'motivoCompletadoEm']  = new Date().toISOString();
            u[base + 'motivoCompletadoPor'] = quemAgora;
          } else {
            u[base + 'motivoRegistradoEm']  = new Date().toISOString();
            u[base + 'motivoRegistradoPor'] = quemAgora;
          }
          firebase.database().ref().update(u, function (err) {
            if (err) { adminAlert('Erro ao registrar o motivo. Tente novamente.'); return; }
            loadInterests();
          });
        }
        if (motivo === 'substituida') {
          escolherSubstituta(turmaKey, eKey, nome, function (quem) { if (quem) gravar(quem); });
          return;
        }
        gravar(null);
      },
      null,
      ondeJaParticipou(eKey, turmaKey),
      motivoAtual);
  }

  /* Delegação usada pelas duas tabelas de quem saiu. */
  function ligarBotaoMotivo(wrap) {
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('.motivo-add-btn');
      if (b) {
        registrarMotivoDepois(b.dataset.turma, b.dataset.ekey, b.dataset.name, b.dataset.quando, b.dataset.motivo || '');
        return;
      }
      var d = e.target.closest('.registro-del-btn');
      if (d) excluirRegistro(d.dataset.turma, d.dataset.ekey, d.dataset.name);
    });
  }

  /* Apaga de vez o registro de uma pessoa numa turma. Existe para o que
     nunca foi uma inscrição de verdade — teste e duplicado —, que a remoção
     comum não resolve: quem é removida continua contando em "Todos os
     interessados", e um registro de teste inflando esse número atrapalha
     justamente a conta que se usa para planejar a próxima turma.

     Some tudo o que aquela pessoa tem NAQUELA turma: o registro, o histórico
     e as presenças. Nas outras turmas e no cadastro dela, nada é tocado. */
  function excluirRegistro(turmaKey, eKey, nome) {
    var t = TURMAS_LIST.filter(function (x) { return x.key === turmaKey; })[0];
    adminConfirm(
      'Excluir definitivamente o registro de ' + nome + ' nesta turma?\n\n' +
      'Não é o mesmo que remover: some da lista de quem saiu, sai da contagem de interessados e leva junto o histórico e as presenças dela nesta turma.\n\n' +
      'Use para registro de teste ou duplicado. Essa ação não pode ser desfeita.',
      function () {
        var updates = {};
        updates['turmas-interesse/' + turmaKey + '/' + eKey] = null;
        updates['turmas-interesse-log/' + turmaKey + '/' + eKey] = null;
        (t && t.dias ? t.dias : []).forEach(function (d) {
          updates['turmas-checkin/' + turmaKey + '/' + d + '/' + eKey] = null;
        });
        firebase.database().ref().update(updates, function (err) {
          if (err) { adminAlert('Erro ao excluir. Tente novamente.'); return; }
          loadInterests();
        });
      });
  }

  function buildRemovedInteressadosTable(t, records) {
    var wrap = document.createElement('div');
    wrap.className = 'table-scroll-wrap';
    /* As duas datas juntas: quando ela manifestou interesse e quando saiu.
       Só a data de saída não responde há quanto tempo a pessoa esperava —
       que é o que pesa na hora de chamar alguém da fila ou de decidir quem
       entra na próxima turma. */
    var tbl = '<table class="admin-table"><thead><tr><th>Nome</th><th>E-mail</th><th>Área</th><th>Data interesse</th><th>Data remoção</th><th>Destino</th><th>Motivo</th></tr></thead><tbody>';
    records.forEach(function (r) {
      /* O motivo sozinho não conta a história toda: para onde ela foi e por
         quem foi substituída são justamente o que se pergunta depois. */
      var extra = '';
      /* Só para registro antigo: hoje o nome de quem entrou já vem dentro de
         removedReason ("Substituída por Fulana"), e repetir viraria eco. */
      if (!r.removedMotivo && r.motivoNaoConfirmado === 'substituida') {
        extra += '<span class="motivo-badge motivo-substituida">Substituída' +
          (r.substituidaPorNome ? ' <span class="motivo-porquem">' + esc(r.substituidaPorNome) + '</span>' : '') + '</span>';
      }
      tbl += '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.email) + '</td><td>' +
        esc(r.area || '—') + '</td><td>' + fmtDate(r.date) + '</td><td>' + fmtDate(r.removedDate) + '</td><td>' +
        destinoDeQuemSaiu(r) + '</td><td>' +
        motivoDeQuemSaiu(t, r) + extra + '</td></tr>';
    });
    wrap.innerHTML = tbl + '</tbody></table>';
    ligarBotaoMotivo(wrap);
    return wrap;
  }

  /* Alguém deste grupo tem presença em algum dia da turma? Decide se a
     tabela de quem saiu vale a pena carregar as colunas de dia. */
  function algumTemPresenca(t, lista, checkinT) {
    return lista.some(function (r) {
      var eKey = emailKeyFromEmail(r.email);
      return t.dias.some(function (d) { return !!(checkinT[d] && checkinT[d][eKey]); });
    });
  }

  /* Tabela de removidos — só leitura, com o histórico de presença preservado
     (os registros em turmas-checkin não são apagados ao remover alguém da turma) */
  function buildRemovedPresencaTable(t, removed, checkinT) {
    var minDias = minimoDiasDaTurma(t);
    var wrap = document.createElement('div');
    wrap.className = 'table-scroll-wrap';

    var tbl = '<table class="admin-table presenca-table"><thead><tr>' +
      '<th>Nome</th><th>E-mail</th><th>Área</th><th>Data interesse</th><th>Data remoção</th><th>Destino</th><th>Motivo</th>';
    t.dias.forEach(function (d) {
      tbl += '<th class="dia-th">' + fmtDia(d) + '</th>';
    });
    tbl += '<th>Freq.</th></tr></thead><tbody>';

    removed.forEach(function (r) {
      var eKey = emailKeyFromEmail(r.email);
      var diasPresente = 0;
      var cells = t.dias.map(function (d) {
        var ck = checkinT[d] && checkinT[d][eKey];
        if (ck) {
          diasPresente++;
          var badge = ck.source === 'admin'
            ? '<span class="ck-badge ck-adm" title="Registrado pelo admin">✓ adm</span>'
            : '<span class="ck-badge ck-qr" title="Registrado pelo próprio QR Code">✓ qr</span>';
          return '<td class="dia-cell">' + badge + '</td>';
        }
        return '<td class="dia-cell">—</td>';
      });

      var freq = diasPresente + '/' + t.dias.length;
      var atingiu = diasPresente >= minDias;
      var freqClass = atingiu ? 'freq-ok' : 'freq-nok';

      tbl += '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.email) + '</td><td>' +
        esc(r.area || '—') + '</td><td>' + fmtDate(r.date) + '</td><td>' + fmtDate(r.removedDate) + '</td><td>' + destinoDeQuemSaiu(r) + '</td><td>' + motivoDeQuemSaiu(t, r) + '</td>' + cells.join('') +
        '<td><span class="' + freqClass + '">' + freq + '</span></td></tr>';
    });

    tbl += '</tbody></table>';
    wrap.innerHTML = tbl;
    ligarBotaoMotivo(wrap);
    return wrap;
  }

  function emailKeyFromEmail(email) {
    return (email || '').toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
  }

  /* Rótulo de status usado nas exportações CSV. Usa o MESMO critério do
     painel (inscricaoValida): olhar só o status faria o arquivo entregue ao
     RH dizer "inscrito" para quem a tela mostra como pendente com o selo
     "Confirmação incompleta" — duas verdades sobre a mesma pessoa, e a que
     sai do sistema é a que ninguém confere. */
  function getStatus(r) {
    return inscricaoValida(r) ? 'inscrito' : 'interessado';
  }

  /* ---- Check-in actions ---- */
  function openCheckin(turmaKey, dia) {
    var partes = dia.split('-');
    var diaLabel = partes[2] + '/' + partes[1] + '/' + partes[0];
    var hoje = todayISO();
    var aviso = dia !== hoje
      ? '\n\n⚠️ ATENÇÃO: este dia (' + diaLabel + ') é diferente de hoje (' + hoje.split('-').reverse().join('/') + ')!'
      : '';
    if (!confirm('Abrir check-in para o dia ' + diaLabel + '?' + aviso)) return;
    firebase.database().ref('turmas-config/' + turmaKey + '/diaAtivo').set(dia, function (err) {
      if (err) { adminAlert('Erro ao abrir check-in.'); return; }
      loadInterests();
    });
  }

  function closeCheckin(turmaKey) {
    firebase.database().ref('turmas-config/' + turmaKey + '/diaAtivo').set(null, function (err) {
      if (err) { adminAlert('Erro ao fechar check-in.'); return; }
      loadInterests();
    });
  }

  function adminCheckin(turmaKey, dia, eKey, person) {
    var ref = firebase.database().ref('turmas-checkin/' + turmaKey + '/' + dia + '/' + eKey);
    ref.set({
      name: person.name, email: person.email, area: person.area || '',
      checkinAt: new Date().toISOString(), source: 'admin'
    }, function (err) {
      if (err) { adminAlert('Erro ao registrar presença.'); return; }
      loadInterests();
    });
  }

  /* ---- Helpers: modais visuais (substituem confirm/alert/prompt nativos) ---- */
  var AREAS_LIST = ['ASJUR','AUDIT','CONIN','DIPAR','DIPLA','DIRAD','DIRIN','DISEG',
    'GABIN','GEBEN','GECAP','GECAT','GECON','GEINT','GEPAR','GEPRO',
    'GERAI','GERAT','GEROP','GESOP','GETHO','INFOR','INTEC','OUVIR','PNSEG',
    'PRESI','SECEX'];

  function adminAlert(mensagem, callbackOk) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:420px;width:90%;padding:28px;display:flex;flex-direction:column;gap:18px';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(mensagem) + '</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px">' +
        '<button class="btn btn--primary admin-modal-ok-btn">OK</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function closeAlert() { document.body.removeChild(overlay); if (callbackOk) callbackOk(); }
    box.querySelector('.admin-modal-ok-btn').addEventListener('click', closeAlert);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeAlert(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeAlert(); } });
  }

  /* callbackNao (opcional): chamado quando a caixa fecha sem confirmar (Cancelar, clique fora, Esc) */
  /* htmlExtra: um bloco a mais entre o texto e os botões (as filas de espera da pessoa, em blocoFilasHtml); o "sim" recebe
     a caixa, para ler o que foi marcado nela */
  function adminConfirm(mensagem, callbackSim, callbackNao, htmlExtra) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:' + (htmlExtra ? '480px' : '420px') + ';width:90%;padding:28px;display:flex;flex-direction:column;gap:18px;max-height:90vh;overflow-y:auto;box-sizing:border-box';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(mensagem) + '</p>' +
      (htmlExtra || '') +
      '<div style="display:flex;justify-content:flex-end;gap:8px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-confirm-btn">Confirmar</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function closeConfirm() { document.body.removeChild(overlay); }
    function desistir() { closeConfirm(); if (callbackNao) callbackNao(); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', desistir);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) desistir(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); desistir(); } });
    box.querySelector('.admin-modal-confirm-btn').addEventListener('click', function () {
      closeConfirm();
      if (callbackSim) callbackSim(box);
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     SORTEIO DA TURMA

     Sorteia pessoas entre os participantes CONFIRMADOS de uma turma —
     mesmo conjunto que o filtro "Confirmados" da tabela mostra. Quem só
     manifestou interesse e ainda não foi confirmado nunca entra no
     sorteio: a confirmação é o que define quem de fato faz parte da
     turma.

     Cada sorteio fica gravado em turmas-sorteio/<turma>, com quem saiu,
     quando e quem sorteou. Isso serve a duas coisas: dá para provar
     depois quem foi sorteado, e permite não repetir ganhador.

     O embaralhamento usa crypto.getRandomValues quando disponível —
     Math.random() é previsível o bastante para que, num sorteio com
     plateia, a lisura seja questionável.
     ══════════════════════════════════════════════════════════════════ */

  /* Fisher-Yates com fonte aleatória criptográfica quando existir */
  function sortearAleatorio(lista, quantos) {
    var arr = lista.slice();
    function randInt(max) {
      if (window.crypto && window.crypto.getRandomValues) {
        var buf = new Uint32Array(1);
        var limite = Math.floor(4294967296 / max) * max;   /* descarta o resto para não enviesar */
        do { window.crypto.getRandomValues(buf); } while (buf[0] >= limite);
        return buf[0] % max;
      }
      return Math.floor(Math.random() * max);
    }
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr.slice(0, quantos);
  }

  function openSorteioModal(t, confirmados) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box sorteio-box';
    box.innerHTML =
      '<h3 class="sorteio-titulo">🎲 Sorteio — ' + esc(t.label) + '</h3>' +
      '<p class="sorteio-pool">Participando: <strong>' + confirmados.length + '</strong> pessoa' +
        (confirmados.length !== 1 ? 's' : '') + ' confirmada' + (confirmados.length !== 1 ? 's' : '') +
        ' nesta turma. Quem ainda não foi confirmado não entra no sorteio.</p>' +
      '<div class="sorteio-opcoes">' +
        '<label class="sorteio-campo">Quantas pessoas sortear' +
          '<input type="number" class="sorteio-qtd" min="1" value="1">' +
        '</label>' +
        '<label class="sorteio-check">' +
          '<input type="checkbox" class="sorteio-sem-repetir" checked>' +
          '<span>Não repetir quem já foi sorteado nesta turma</span>' +
        '</label>' +
        '<label class="sorteio-check sorteio-check--teste">' +
          '<input type="checkbox" class="sorteio-teste">' +
          '<span>Ensaio — não registra no histórico e não vale como sorteio</span>' +
        '</label>' +
      '</div>' +
      /* O modo vigente é declarado o tempo todo, nos dois sentidos — o
         ensaio avisava que não valia, mas o sorteio real não afirmava
         que valia, e ficava por conta de notar a ausência do aviso. */
      '<p class="sorteio-modo sorteio-modo--vale">✅ Sorteio para valer — o resultado será registrado no histórico desta turma e na aba Sorteios.</p>' +
      '<div class="sorteio-palco"><p class="sorteio-placeholder">Pronto para sortear. Vale.</p></div>' +
      '<div class="sorteio-hist-wrap"></div>' +
      '<div class="sorteio-acoes">' +
        '<button class="btn sorteio-fechar">Fechar</button>' +
        '<button class="btn btn--primary sorteio-btn">🎲 Sortear para valer</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    var qtdInput  = box.querySelector('.sorteio-qtd');
    var semRepInp = box.querySelector('.sorteio-sem-repetir');
    var testeInp  = box.querySelector('.sorteio-teste');
    var palco     = box.querySelector('.sorteio-palco');
    var histWrap  = box.querySelector('.sorteio-hist-wrap');
    var btnSortear= box.querySelector('.sorteio-btn');
    qtdInput.max = String(Math.max(1, confirmados.length));

    function fechar() {
      if (document.body.contains(overlay)) document.body.removeChild(overlay);
    }
    box.querySelector('.sorteio-fechar').addEventListener('click', fechar);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) fechar(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });

    var refSorteios = firebase.database().ref('turmas-sorteio/' + t.key);
    var historico   = [];   /* [{ _key, ganhadores:[], quando, sorteadoPorNome }] */

    function jaSorteados() {
      var set = {};
      historico.forEach(function (s) {
        (s.ganhadores || []).forEach(function (g) { set[(g.email || '').toLowerCase()] = true; });
      });
      return set;
    }

    function elegiveis() {
      if (!semRepInp.checked) return confirmados;
      var ja = jaSorteados();
      return confirmados.filter(function (p) { return !ja[(p.email || '').toLowerCase()]; });
    }

    function renderHistorico() {
      if (!historico.length) {
        histWrap.innerHTML = '<p class="sorteio-hist-vazio">Nenhum sorteio realizado nesta turma ainda.</p>';
        return;
      }
      var h = '<div class="sorteio-hist-head">' +
        '<span>Sorteios anteriores (' + historico.length + ')</span>' +
        '<button class="sorteio-limpar" type="button">Limpar histórico</button>' +
      '</div><ul class="sorteio-hist">';
      historico.forEach(function (s) {
        var quando = s.quando ? new Date(s.quando).toLocaleString('pt-BR') : '';
        h += '<li><span class="sorteio-hist-nomes">' +
             esc((s.ganhadores || []).map(function (g) { return g.name; }).join(', ')) +
             '</span><span class="sorteio-hist-meta">' + esc(quando) +
             (s.sorteadoPorNome ? ' · por ' + esc(s.sorteadoPorNome) : '') + '</span></li>';
      });
      h += '</ul>';
      histWrap.innerHTML = h;
      histWrap.querySelector('.sorteio-limpar').addEventListener('click', function () {
        adminConfirm('Limpar o histórico de sorteios da turma "' + t.label + '"?\n\nOs ' + historico.length +
          ' sorteio(s) já realizados serão apagados e todo mundo volta a poder ser sorteado.', function () {
          refSorteios.remove(function () { carregarHistorico(); loadSorteios(); });
        });
      });
    }

    function carregarHistorico() {
      refSorteios.once('value', function (snap) {
        var v = snap.val() || {};
        historico = Object.keys(v).map(function (k) {
          return Object.assign({ _key: k }, v[k]);
        }).sort(function (a, b) { return (b.quando || '').localeCompare(a.quando || ''); });
        renderHistorico();
        atualizarDisponivel();
      });
    }

    function atualizarDisponivel() {
      var pool = elegiveis();
      var aviso = box.querySelector('.sorteio-disponivel');
      if (!aviso) {
        aviso = document.createElement('p');
        aviso.className = 'sorteio-disponivel';
        box.querySelector('.sorteio-opcoes').appendChild(aviso);
      }
      aviso.textContent = semRepInp.checked
        ? 'Disponíveis para este sorteio: ' + pool.length + ' de ' + confirmados.length + '.'
        : 'Disponíveis para este sorteio: ' + confirmados.length + ' (todos, inclusive quem já foi sorteado).';
      btnSortear.disabled = pool.length === 0;
    }
    semRepInp.addEventListener('change', atualizarDisponivel);
    /* O modo ensaio muda o rótulo do botão e marca o modal inteiro — a
       ideia é ser impossível ensaiar achando que valeu, ou valer achando
       que era ensaio. */
    var faixaModo = box.querySelector('.sorteio-modo');
    testeInp.addEventListener('change', function () {
      var teste = testeInp.checked;
      box.classList.toggle('sorteio-box--teste', teste);
      btnSortear.textContent = teste ? '🎲 Ensaiar (não vale)' : '🎲 Sortear para valer';
      faixaModo.className = 'sorteio-modo ' + (teste ? 'sorteio-modo--teste' : 'sorteio-modo--vale');
      faixaModo.textContent = teste
        ? '⚠️ Ensaio — nada será registrado e ninguém sai do sorteio de verdade.'
        : '✅ Sorteio para valer — o resultado será registrado no histórico desta turma e na aba Sorteios.';
      palco.innerHTML = '<p class="sorteio-placeholder">' +
        (teste ? 'Modo ensaio: o resultado não será registrado.' : 'Pronto para sortear. Vale.') + '</p>';
    });

    btnSortear.addEventListener('click', function () {
      var pool = elegiveis();
      var qtd  = Math.max(1, Math.min(Number(qtdInput.value) || 1, pool.length));
      if (!pool.length) { adminAlert('Não há ninguém disponível para sortear.'); return; }
      if (Number(qtdInput.value) > pool.length) {
        adminAlert('Só há ' + pool.length + ' pessoa(s) disponível(is). Serão sorteadas ' + qtd + '.');
      }
      var ganhadores = sortearAleatorio(pool, qtd);
      var ehTeste    = testeInp.checked;

      /* Animação: passa nomes aleatórios na tela antes de parar no
         resultado. É teatro, mas é o que faz o sorteio parecer sorteio
         para quem está assistindo — o resultado já foi definido acima. */
      btnSortear.disabled = true;
      var giros = 0;
      var timer = setInterval(function () {
        var qualquer = pool[Math.floor(Math.random() * pool.length)];
        palco.innerHTML = '<p class="sorteio-girando">' + esc(qualquer.name || '') + '</p>';
        if (++giros > 18) {
          clearInterval(timer);
          /* No ensaio o resultado aparece marcado e não vai para o banco:
             ninguém "ganhou" nada, e o próximo sorteio de verdade continua
             com todo mundo concorrendo. */
          if (ehTeste) {
            palco.innerHTML = '<p class="sorteio-resultado-label sorteio-label-teste">Ensaio — não vale</p>' +
              '<ul class="sorteio-resultado sorteio-resultado--teste">' +
              ganhadores.map(function (g) { return '<li>' + esc(g.name || '') + '</li>'; }).join('') +
              '</ul>' +
              '<p class="sorteio-teste-obs">Nada foi registrado. Desmarque "Ensaio" para valer.</p>';
            btnSortear.disabled = false;
            return;
          }
          palco.innerHTML = '<p class="sorteio-resultado-label">' +
            (ganhadores.length > 1 ? 'Sorteados' : 'Sorteada(o)') + '</p>' +
            '<ul class="sorteio-resultado">' +
            ganhadores.map(function (g) { return '<li>🎉 ' + esc(g.name || '') + '</li>'; }).join('') +
            '</ul>';
          var sess = window.faAuth && window.faAuth.getSession();
          refSorteios.push({
            ganhadores: ganhadores.map(function (g) { return { name: g.name || '', email: g.email || '' }; }),
            quando: new Date().toISOString(),
            sorteadoPorNome: sess ? (sess.name || sess.email) : null,
            semRepetir: !!semRepInp.checked,
          }, function (errPush) {
            /* Só afirma "registrado" depois que o banco confirmou — dizer
               antes seria a mesma armadilha do ensaio parecendo real. */
            palco.insertAdjacentHTML('beforeend', errPush
              ? '<p class="sorteio-teste-obs">⚠️ O sorteio saiu, mas não foi possível registrar. Anote os nomes e tente de novo.</p>'
              : '<p class="sorteio-vale-obs">✓ Registrado no histórico desta turma e na aba Sorteios.</p>');
            carregarHistorico(); loadSorteios(); btnSortear.disabled = false;
          });
        }
      }, 70);
    });

    carregarHistorico();
  }

  /* ══════════════════════════════════════════════════════════════════
     ABA SORTEIOS — todos os sorteios, de todas as turmas, num lugar só

     O histórico dentro do modal só mostra a turma aberta. Esta aba
     reúne tudo, com filtro por evento e por turma, para consultar
     depois quem foi sorteado sem precisar entrar turma por turma.
     Ensaios nunca chegam aqui: eles não são gravados.
     ══════════════════════════════════════════════════════════════════ */
  function loadSorteios() {
    var c = document.getElementById('adminSorteios');
    if (!c) return;
    c.innerHTML = '<p class="loading-msg">Carregando sorteios…</p>';

    loadTurmasList(function () {
    loadEventosList(function () {
      firebase.database().ref('turmas-sorteio').once('value', function (snap) {
        var raw = snap.val() || {};
        /* Achata para uma lista única, já com evento e turma resolvidos */
        var linhas = [];
        Object.keys(raw).forEach(function (tk) {
          var turma  = TURMAS_LIST.filter(function (t) { return t.key === tk; })[0];
          var evento = turma && turma.eventoKey
            ? EVENTOS_LIST.filter(function (e) { return e.key === turma.eventoKey; })[0]
            : null;
          Object.keys(raw[tk] || {}).forEach(function (sk) {
            var s = raw[tk][sk] || {};
            linhas.push({
              turmaKey:   tk,
              turmaLabel: (turma && turma.label) || tk,
              eventoKey:  (turma && turma.eventoKey) || '',
              eventoNome: (evento && evento.nome) || '(sem evento)',
              ganhadores: s.ganhadores || [],
              quando:     s.quando || '',
              porNome:    s.sorteadoPorNome || '',
            });
          });
        });
        linhas.sort(function (a, b) { return (b.quando || '').localeCompare(a.quando || ''); });
        renderSorteios(c, linhas);
      }, function (err) {
        console.error('[sorteios]', err);
        c.innerHTML = '<p class="admin-empty">Erro ao carregar os sorteios. Recarregue a página.</p>';
      });
    });
    });
  }

  function renderSorteios(c, linhas) {
    var fEvento = '';
    var fTurma  = '';

    c.innerHTML = '';

    var barra = document.createElement('div');
    barra.className = 'sorteios-filtros';
    barra.innerHTML =
      '<label class="sorteios-filtro">Evento <select class="sorteios-f-evento"></select></label>' +
      '<label class="sorteios-filtro">Turma <select class="sorteios-f-turma"></select></label>' +
      '<button class="btn btn--sm sorteios-export" type="button">&#x2193; Exportar CSV</button>';
    c.appendChild(barra);

    var resumo = document.createElement('p');
    resumo.className = 'sorteios-resumo';
    c.appendChild(resumo);

    var lista = document.createElement('div');
    lista.className = 'sorteios-lista';
    c.appendChild(lista);

    var selEv = barra.querySelector('.sorteios-f-evento');
    var selTu = barra.querySelector('.sorteios-f-turma');

    /* Só oferece nos filtros o que realmente tem sorteio — um filtro que
       leva a "nenhum resultado" só faz perder tempo. */
    function opcoesEvento() {
      var vistos = {};
      linhas.forEach(function (l) { vistos[l.eventoKey] = l.eventoNome; });
      selEv.innerHTML = '<option value="">Todos os eventos</option>';
      Object.keys(vistos).forEach(function (k) {
        selEv.innerHTML += '<option value="' + esc(k) + '">' + esc(vistos[k]) + '</option>';
      });
    }
    function opcoesTurma() {
      var vistos = {};
      linhas.filter(function (l) { return !fEvento || l.eventoKey === fEvento; })
            .forEach(function (l) { vistos[l.turmaKey] = l.turmaLabel; });
      selTu.innerHTML = '<option value="">Todas as turmas</option>';
      Object.keys(vistos).forEach(function (k) {
        selTu.innerHTML += '<option value="' + esc(k) + '">' + esc(vistos[k]) + '</option>';
      });
      if (fTurma && !vistos[fTurma]) fTurma = '';   /* turma some ao trocar de evento */
      selTu.value = fTurma;
    }

    function filtradas() {
      return linhas.filter(function (l) {
        return (!fEvento || l.eventoKey === fEvento) && (!fTurma || l.turmaKey === fTurma);
      });
    }

    function desenhar() {
      var ls = filtradas();
      var pessoas = ls.reduce(function (n, l) { return n + l.ganhadores.length; }, 0);
      resumo.textContent = ls.length
        ? ls.length + ' sorteio' + (ls.length !== 1 ? 's' : '') + ' · ' +
          pessoas + ' pessoa' + (pessoas !== 1 ? 's' : '') + ' sorteada' + (pessoas !== 1 ? 's' : '')
        : '';

      if (!ls.length) {
        lista.innerHTML = '<p class="admin-empty">' +
          (linhas.length ? 'Nenhum sorteio neste filtro.'
                         : 'Nenhum sorteio realizado ainda. Os sorteios são feitos na aba Eventos, no menu “⋯” de cada turma. Ensaios não aparecem aqui.') +
          '</p>';
        return;
      }
      var h = '<table class="admin-table"><thead><tr>' +
        '<th>Quando</th><th>Evento</th><th>Turma</th><th>Sorteada(s)</th><th>Sorteado por</th>' +
        '</tr></thead><tbody>';
      ls.forEach(function (l) {
        h += '<tr>' +
          '<td class="sorteios-quando">' + esc(l.quando ? new Date(l.quando).toLocaleString('pt-BR') : '—') + '</td>' +
          '<td>' + esc(l.eventoNome) + '</td>' +
          '<td>' + esc(l.turmaLabel) + '</td>' +
          '<td class="sorteios-nomes">' + esc(l.ganhadores.map(function (g) { return g.name; }).join(', ')) + '</td>' +
          '<td class="sorteios-por">' + esc(l.porNome || '—') + '</td>' +
        '</tr>';
      });
      h += '</tbody></table>';
      lista.innerHTML = h;
    }

    selEv.addEventListener('change', function () {
      fEvento = selEv.value;
      opcoesTurma();
      desenhar();
    });
    selTu.addEventListener('change', function () { fTurma = selTu.value; desenhar(); });

    barra.querySelector('.sorteios-export').addEventListener('click', function () {
      var ls = filtradas();
      if (!ls.length) { adminAlert('Não há sorteios neste filtro para exportar.'); return; }
      var rows = [];
      ls.forEach(function (l) {
        /* Uma linha por pessoa — planilha com vários nomes numa célula
           não dá para filtrar nem contar. */
        (l.ganhadores.length ? l.ganhadores : [{ name: '', email: '' }]).forEach(function (g) {
          rows.push([
            l.quando ? new Date(l.quando).toLocaleString('pt-BR') : '',
            l.eventoNome, l.turmaLabel].concat(colunasTurma(turmaPorKey(l.turmaKey)), [g.name || '', g.email || '', l.porNome || '',
          ]));
        });
      });
      toXls(['Quando', 'Evento', 'Turma'].concat(COLUNAS_TURMA, ['Nome sorteado', 'E-mail', 'Sorteado por']),
        rows, 'sorteios-' + new Date().toISOString().slice(0, 10) + '.csv');
    });

    opcoesEvento();
    opcoesTurma();
    desenhar();
  }

  /* Motivos usados nos dois fluxos da lista de espera. "evento_encerrado"
     serve para limpar a lista quando o evento inteiro acabou e não haverá
     mais turmas — não é falha da pessoa nem escolha dela. */
  /* Mantida só para traduzir o motivo de quem JÁ está na lista de espera:
     esses registros foram gravados com estas chaves. A entrada na fila hoje
     usa MOTIVOS_REMOCAO_TURMA, pelo caminho único de remoção. */
  var MOTIVOS_ESPERA_ENTRADA = [
    { key: 'sem_vagas',        label: 'Turma sem vagas' },
    { key: 'turma_encerrada',  label: 'Turma já encerrada' },
    { key: 'remanejada',       label: 'Remanejada para próxima turma' },
    { key: 'a_pedido',         label: 'A pedido da pessoa' },
    { key: 'evento_encerrado', label: 'Evento encerrado' },
    { key: 'outro',            label: 'Outro' },
  ];
  var MOTIVOS_ESPERA_SAIDA = [
    /* com a pergunta de destino, este motivo marca "Outra turma" — e a pessoa entra de fato nela (movimentarParaTurma) */
    { key: 'movida_turma',     label: 'Vai para uma turma', pedeTurma: true },
    { key: 'desistiu',         label: 'Desistiu / não tem mais interesse' },
    /* Mesma pergunta da saída da turma: dizer QUAL turma ela já fez. Aqui a
       fila não tem destino nenhum, então a turma vive só no motivo. */
    { key: 'ja_participou',    label: 'Já participou de uma turma', pedeTurma: true, turmaJaFeita: true },
    { key: 'nao_responde',     label: 'Não respondeu aos contatos' },
    { key: 'evento_encerrado', label: 'Evento encerrado' },
    { key: 'duplicado',        label: 'Registro duplicado' },
    { key: 'outro',            label: 'Outro' },
  ];
  /* Em quais turmas cada pessoa já foi confirmada. Preenchido a cada
     carga da aba Eventos e usado para o selo "Já participou" dizer DE QUAL
     turma — a informação existe no sistema, não faz sentido exigir que o
     admin lembre. */
  var _turmasConfirmadas = {};
  function registrarTurmasConfirmadas(data, turmasVal) {
    _turmasConfirmadas = {};
    Object.keys(data || {}).forEach(function (tk) {
      var label = (turmasVal[tk] && turmasVal[tk].label) || tk;
      Object.keys(data[tk] || {}).forEach(function (k) {
        var r = data[tk][k];
        if (!inscricaoValida(r) || turmaEstaCancelada(tk)) return;
        (_turmasConfirmadas[k] = _turmasConfirmadas[k] || []).push({ tk: tk, label: label });
      });
    });
  }
  function ondeJaParticipou(eKey, turmaAtual) {
    return (_turmasConfirmadas[eKey] || []).filter(function (x) { return x.tk !== turmaAtual; });
  }

  /* Motivos de saída da turma. "Substituída" é um deles: quando outra
     pessoa fica com a vaga, quem saiu não continua na turma esperando uma
     decisão que já foi tomada — ou é confirmada, ou sai. Por isso a
     substituição deixou de ser um selo em quem fica e virou motivo de
     remoção, como os outros. */
  var MOTIVOS_REMOCAO_TURMA = [
    { key: 'a_pedido',         label: 'A pedido da própria pessoa' },
    /* pedeTurma: o modal troca o campo de texto por uma lista de turmas —
       sem dizer PARA ONDE a pessoa foi, o registro não serve de nada. */
    { key: 'outra_turma',      label: 'Vai fazer em outra turma', pedeTurma: true },
    { key: 'sem_vagas',        label: 'Turma sem vagas' },
    /* O tratador da remoção abre uma segunda pergunta neste motivo, para
       saber quem entrou no lugar. */
    { key: 'substituida',      label: 'Substituída por outra pessoa' },
    { key: 'data_nao_serviu',  label: 'A data não serviu' },
    /* Também pede uma turma, mas a que ela JÁ FEZ — não um destino. Sem a
       marca turmaJaFeita o registro trataria a turma antiga como para onde
       ela foi, e a pessoa cairia em "Foram para outra turma". */
    { key: 'ja_participou',    label: 'Já participou de uma turma', pedeTurma: true, turmaJaFeita: true },
    { key: 'nao_responde',     label: 'Não respondeu aos contatos' },
    { key: 'duplicado',        label: 'Registro duplicado' },
    { key: 'teste',            label: 'Registro de teste' },
    { key: 'evento_encerrado', label: 'Evento encerrado' },
    { key: 'outro',            label: 'Outro' },
  ];
  function motivoEsperaLabel(key) {
    var todos = MOTIVOS_ESPERA_ENTRADA.concat(MOTIVOS_ESPERA_SAIDA).concat(MOTIVOS_REMOCAO_TURMA);
    for (var i = 0; i < todos.length; i++) if (todos[i].key === key) return todos[i].label;
    return key || '';
  }

  /* Confirmação com escolha de motivo obrigatória. Quando "Outro" é escolhido,
     abre um campo de texto — também obrigatório, para não gravar motivo vazio. */
  /* Quem entrou no lugar de quem saiu. Oferece as pessoas da própria turma
     (a substituta normalmente já está lá, confirmada) e aceita digitar um
     nome, para o caso de ser alguém ainda não cadastrada na turma. */
  function escolherSubstituta(turmaKey, eKeySaiu, nomeSaiu, callback) {
    firebase.database().ref('turmas-interesse/' + turmaKey).once('value', function (snap) {
      var dados = snap.val() || {};
      var candidatas = Object.keys(dados)
        .filter(function (k) { return k !== eKeySaiu && dados[k] && !dados[k].removed && dados[k].email; })
        .map(function (k) { return dados[k]; })
        .sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); });

      var overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
      var box = document.createElement('div');
      box.className = 'modal-box';
      box.style.cssText = 'max-width:460px;width:90%;padding:28px;display:flex;flex-direction:column;gap:16px';
      box.innerHTML =
        '<p style="margin:0;line-height:1.6;color:var(--ink-2);font-size:.9rem">' +
          'Quem entrou no lugar de <strong>' + esc(nomeSaiu) + '</strong>?' +
        '</p>' +
        '<select class="admin-motivo-select subst-sel">' +
          '<option value="">— selecione —</option>' +
          candidatas.map(function (p) {
            return '<option value="' + esc(p.email) + '" data-nome="' + esc(p.name || p.email) + '">' +
                   esc(p.name || p.email) + (p.status === 'inscrito' ? ' · confirmada' : '') + '</option>';
          }).join('') +
          '<option value="__outra">Outra pessoa (digitar o nome)</option>' +
        '</select>' +
        '<input class="admin-motivo-outro subst-outra" type="text" placeholder="Nome de quem entrou" hidden>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end">' +
          '<button class="btn subst-cancelar">Cancelar</button>' +
          '<button class="btn btn--primary subst-ok">Confirmar</button>' +
        '</div>';
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      var selP  = box.querySelector('.subst-sel');
      var outra = box.querySelector('.subst-outra');
      function fechar(res) { document.body.removeChild(overlay); callback(res); }

      selP.addEventListener('change', function () {
        outra.hidden = selP.value !== '__outra';
        if (!outra.hidden) outra.focus();
      });
      box.querySelector('.subst-cancelar').addEventListener('click', function () { fechar(null); });
      box.querySelector('.subst-ok').addEventListener('click', function () {
        if (!selP.value) { adminAlert('Escolha quem entrou no lugar.'); return; }
        if (selP.value === '__outra') {
          var nome = (outra.value || '').trim();
          if (!nome) { adminAlert('Digite o nome de quem entrou.'); return; }
          fechar({ name: nome, email: '' });
          return;
        }
        var opt = selP.options[selP.selectedIndex];
        fechar({ name: opt.dataset.nome, email: selP.value });
      });
    });
  }

  /* "Para onde ela vai?" — p = { destinos: true, excluirTurma (a turma de origem), espera: { permitida, nota } (ausente =
     a opção não se aplica, como na saída da própria fila), padrao, origemInscrita } */
  function blocoDestinoHtml(p) {
    var esp = p.espera;
    return '<fieldset class="mov-destino"><legend class="admin-field-label">Para onde ela vai?</legend>' +
      '<label class="mov-op"><input type="radio" name="movDestino" value="nenhum"> Nenhum lugar — só sai</label>' +
      (esp ? '<label class="mov-op' + (esp.permitida ? '' : ' mov-op--off') + '"><input type="radio" name="movDestino" value="espera"' + (esp.permitida ? '' : ' disabled') + '> ' +
        'Lista de espera do evento <span class="mov-nota">' + esc(esp.permitida ? 'mantém a data original do interesse' : esp.nota) + '</span></label>' : '') +
      '<label class="mov-op"><input type="radio" name="movDestino" value="turma"> Outra turma</label>' +
      '<div class="mov-turma" hidden>' +
        '<select class="admin-motivo-select mov-turma-select" aria-label="Turma de destino"><option value="">— escolha a turma de destino —</option>' +
          opcoesTurmaDestino(p.excluirTurma || '') + '</select>' +
        '<p class="mov-resumo" hidden></p>' +
        '<div class="mov-situacao" role="radiogroup" aria-label="Situação no destino"><span class="mov-nota">Entra como:</span>' +
          '<label class="mov-op"><input type="radio" name="movSituacao" value="interessado"> Interessada</label>' +
          '<label class="mov-op"><input type="radio" name="movSituacao" value="inscrito"> Inscrita</label>' +
        '</div>' +
        '<p class="mov-aviso" hidden></p>' +
      '</div></fieldset>';
  }

  /* ---- Filas de espera da pessoa, ao pô-la numa turma ------------------------
     Quem entra numa turma pelo ＋ Participante, pelo Confirmar ou pelo lote pode continuar numa lista de espera — e a fila
     passa a mostrar alguém que já tem lugar. Antes de gravar, o painel lê as filas da pessoa e pergunta, fila por fila, se
     ela sai: vem marcada a do MESMO evento da turma (e a sem evento, de antes da separação por evento — a mesma regra da
     transferência), desmarcada a de outro evento, porque esperar por outro evento é outra coisa. A saída vai na mesma
     gravação da entrada, com movedToTurma e a situação, como no "Tirar da lista". Leitura que falha não trava a entrada:
     a fila só não é alterada, e a caixa diz isso. */
  function lerFilasDe(eKeys, cb) {
    /* rede que não responde (4G da sala) não pode prender a entrada: depois de 8 s segue como leitura falha */
    var respondeu = false, fim = function (v) { if (respondeu) return; respondeu = true; cb(v); };
    setTimeout(function () { fim(null); }, 8000);
    Promise.all(eKeys.map(function (k) { return firebase.database().ref('fa-espera/' + k).once('value'); })).then(function (snaps) {
      var itens = [];
      snaps.forEach(function (snap, i) {
        var grupos = {};
        window.faTurmasUtil.esperaAtivas(snap.val()).forEach(function (e) {
          var g = e.eventoKey || '';
          if (!grupos[g]) { grupos[g] = { eKey: eKeys[i], nome: e.name || '', eventoKey: g, entradas: [], desde: '' }; itens.push(grupos[g]); }
          grupos[g].entradas.push(e);
          if (e.date && (!grupos[g].desde || e.date < grupos[g].desde)) grupos[g].desde = e.date;
        });
      });
      fim(itens);
    }, function () { fim(null); });
  }
  function blocoFilasHtml(itens, turmaKey, comNome) {
    if (itens === null) return '<p class="mov-aviso">Não consegui ler a lista de espera agora — se ela estiver em alguma, continua lá.</p>';
    if (!itens.length) return '';
    var destEv = turmaEventoKey(turmaKey) || '';
    return '<fieldset class="mov-destino fila-pessoa"><legend class="admin-field-label">' + (comNome ? 'Estão na lista de espera' : 'Ela está na lista de espera') + '</legend>' +
      itens.map(function (it, i) {
        var marcada = !it.eventoKey || it.eventoKey === destEv;
        return '<label class="mov-op"><input type="checkbox" class="fila-sair" value="' + i + '"' + (marcada ? ' checked' : '') + '> ' +
          '<span>' + (comNome ? esc(it.nome || it.eKey) + ' — ' : '') + 'tirar da lista de espera ' + esc(it.eventoKey ? 'de ' + eventoLabel(it.eventoKey) : 'sem evento') +
          ' <span class="mov-nota">na fila desde ' + esc(fmtDate(it.desde)) + (it.eventoKey && it.eventoKey !== destEv ? ' · outro evento' : '') + '</span></span></label>';
      }).join('') +
      '<p class="mov-nota">Marcada: sai da fila nesta mesma gravação, com o registro da turma para onde foi. Desmarcada: continua esperando.</p></fieldset>';
  }
  function filasMarcadas(box, itens) {
    if (!box || !itens) return [];
    return Array.prototype.map.call(box.querySelectorAll('.fila-sair:checked'), function (c) { return itens[+c.value]; }).filter(Boolean);
  }
  /* "NÃO VAI FAZER" AO INSCREVER (decisão da dona, 02/12/2026): quem foi indicado no Painel do Programa como "não vai
     fazer" (programa-nao-participa + -detalhe) e é inscrito numa turma tem a indicação RETIRADA na mesma gravação, com
     registro em programa-config-auditoria — e a caixa de confirmação avisa antes. Vale em todas as portas que inscrevem:
     Confirmar, Adicionar pessoa como Inscrita, adicionar em lote e mover/tirar da lista como Inscrita. Leitura que não
     responde (8 s) ou falha não trava a inscrição: segue sem retirar, e a caixa diz que não deu para verificar. */
  var MOTIVO_NAO_VAI = { ferias: 'Férias', licenca: 'Licença', saiu: 'Saiu da empresa', outro: 'Outro motivo' };
  /* Por programa (20/12/2026): olha só os programas que incluem o evento da turma (turma sem evento: o principal). Cada
     item é { eKey, pid, prog (nome), d (detalhe) } — a mesma pessoa pode vir uma vez por programa. */
  function lerNaoVaiFazer(turmaKey, eKeys, cb) {
    var respondeu = false, fim = function (v) { if (respondeu) return; respondeu = true; cb(v); };
    setTimeout(function () { fim(null); }, 8000);
    var PR = window.faProgramas, db = firebase.database(), ev = (turmaPorKey(turmaKey) || {}).eventoKey || '';
    Promise.all([PR.listar(), ev ? PR.programasDoEvento(ev) : Promise.resolve([PR.PRINCIPAL])]).then(function (r) {
      var nomes = {}; r[0].forEach(function (p) { nomes[p.id] = p.nome; });
      var pares = [];
      r[1].forEach(function (pid) { eKeys.forEach(function (k) { pares.push({ eKey: k, pid: pid, prog: nomes[pid] || pid }); }); });
      return Promise.all(pares.map(function (x) {
        return db.ref(PR.caminho(x.pid, 'nao-participa-detalhe') + '/' + x.eKey).once('value').then(function (s) { x.d = s.val(); return x; });
      })).then(function (itens) { fim(itens.filter(function (x) { return x.d; })); });
    }).then(null, function () { fim(null); });
  }
  function avisoNaoVaiFazer(itens, nomeDe) {
    if (itens === null) return '\n\nNão consegui verificar agora se há indicação de "não vai fazer" no Painel do Programa — se houver, ela continua lá.';
    if (!itens.length) return '';
    var umaSo = itens.length === 1 && !nomeDe;
    return '\n\n' + (umaSo ? 'Ela está indicada' : 'Indicadas') + ' no Painel do Programa como "não vai fazer":\n' +
      itens.map(function (x) {
        var d = x.d || {};
        return '• ' + (nomeDe ? nomeDe(x.eKey) + ' — ' : '') + (x.prog && x.pid !== window.faProgramas.PRINCIPAL ? '[' + x.prog + '] ' : '') + (MOTIVO_NAO_VAI[d.motivo] || 'motivo não informado') + (d.por ? ', por ' + d.por : '') + (d.em ? ' em ' + new Date(d.em).toLocaleDateString('pt-BR') : '');
      }).join('\n') +
      '\n\nAo inscrever, essa indicação é retirada (fica registrado na auditoria do Painel).';
  }
  function retirarNaoVaiFazer(updates, itens, turmaKey, sess, nomeDe) {
    var PR = window.faProgramas;
    (itens || []).forEach(function (x) {
      var d = x.d || {}, pid = x.pid || PR.PRINCIPAL, aud = PR.caminho(pid, 'auditoria');
      updates[PR.caminho(pid, 'nao-participa') + '/' + x.eKey] = null;
      updates[PR.caminho(pid, 'nao-participa-detalhe') + '/' + x.eKey] = null;
      updates[aud + '/' + firebase.database().ref(aud).push().key] = {
        campo: 'nao-vai-fazer', antes: String((nomeDe ? nomeDe(x.eKey) : x.eKey) + ' · ' + (MOTIVO_NAO_VAI[d.motivo] || '')).slice(0, 4000), depois: '',
        motivo: String('Inscrita em "' + turmaLabel(turmaKey) + '" (retirada automática)').slice(0, 500),
        em: firebase.database.ServerValue.TIMESTAMP, por: String(sess.email || '').toLowerCase()
      };
    });
  }
  function saidaDasFilas(updates, marcadas, turmaKey, status, sess, now) {
    marcadas.forEach(function (it) {
      it.entradas.forEach(function (e) {
        var b = 'fa-espera/' + it.eKey + '/' + e._origem + '/';
        updates[b + 'removed'] = true;
        updates[b + 'removedDate'] = now;
        updates[b + 'movedToTurma'] = turmaKey;
        updates[b + 'movedToStatus'] = status;
        updates[b + 'removedByName'] = sess ? (sess.name || sess.email) : null;
      });
    });
  }

  function adminConfirmComMotivo(mensagem, motivos, callbackSim, pergunta, jaFezTurmas, motivoInicial) {
    /* Turmas que a pessoa já fez, quando o chamador souber — vem de
       ondeJaParticipou(), a mesma fonte do selo "Já participou". */
    var jaFez = jaFezTurmas || [];
    /* pergunta.destinos: em vez da caixa "ir para a lista de espera", a pergunta "Para onde ela vai?" — nenhum lugar, a
       lista de espera (quando o evento aceita) ou outra turma, como Interessada ou Inscrita. O 4º argumento do callback
       passa a ser { tipo: 'nenhum' | 'espera' | 'turma', turmaKey, label, status }. */
    var comDestino = !!(pergunta && pergunta.destinos);
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    /* com a pergunta de destino a caixa cresce: no celular ela rola por dentro em vez de passar da tela */
    box.style.cssText = 'max-width:' + (comDestino ? '520px' : '460px') + ';width:90%;padding:' + (comDestino ? '22px' : '28px') +
      ';display:flex;flex-direction:column;gap:16px;max-height:90vh;overflow-y:auto;box-sizing:border-box';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(mensagem) + '</p>' +
      '<label class="admin-field-label">Motivo' +
        '<select class="admin-motivo-select">' +
          '<option value="">— selecione o motivo —</option>' +
          motivos.map(function (m) { return '<option value="' + esc(m.key) + '">' + esc(m.label) + '</option>'; }).join('') +
        '</select>' +
      '</label>' +
      '<input type="text" class="admin-motivo-outro" placeholder="Descreva o motivo" hidden />' +
      '<select class="admin-motivo-select admin-motivo-turma" hidden>' +
        '<option value="">— para qual turma? —</option>' +
        TURMAS_LIST.filter(function (t) { return !turmaEstaCancelada(t.key); }).map(function (t) {
          return '<option value="' + esc(t.key) + '" data-label="' + esc(t.label) + '">' + esc(t.label) + (t.dates ? ' (' + esc(t.dates) + ')' : '') + '</option>';
        }).join('') +
      '</select>' +
      /* A caixa vem MARCADA: quem sai da turma quase sempre continua
         querendo fazer, e a fila preserva a data original do interesse.
         Antes vinha marcada só em alguns motivos, o que fazia a escolha
         depender de lembrar quais eram. Quem não quer, desmarca. */
      (comDestino ? blocoDestinoHtml(pergunta)
        : pergunta ? '<label class="admin-motivo-check"><input type="checkbox" class="admin-motivo-extra" checked> ' + esc(pergunta.label) + '</label>' : '') +
      '<p class="admin-motivo-erro" style="color:var(--red);font-size:.8rem;margin:0" hidden></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-confirm-btn">Confirmar</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    var sel   = box.querySelector('.admin-motivo-select');
    var outro = box.querySelector('.admin-motivo-outro');
    var selTurma = box.querySelector('.admin-motivo-turma');
    function pedeTurma(k) { for (var i = 0; i < motivos.length; i++) if (motivos[i].key === k) return !!motivos[i].pedeTurma; return false; }
    function turmaJaFeita(k) { for (var i = 0; i < motivos.length; i++) if (motivos[i].key === k) return !!motivos[i].turmaJaFeita; return false; }
    var erro  = box.querySelector('.admin-motivo-erro');
    var chk     = box.querySelector('.admin-motivo-extra');
    var chkWrap = box.querySelector('.admin-motivo-check');
    /* Depois que a pessoa mexe na caixa, a escolha dela manda — a tela não
       volta a marcar sozinha ao trocar de motivo. */
    var chkTocado = false;
    if (chk) chk.addEventListener('change', function () { chkTocado = true; });

    var dst = comDestino ? box.querySelector('.mov-destino') : null;
    var selDest = dst ? dst.querySelector('.mov-turma-select') : null;
    function destinoEscolhido() { var r = dst && dst.querySelector('input[name="movDestino"]:checked'); return r ? r.value : ''; }
    function situacaoEscolhida() { var r = dst && dst.querySelector('input[name="movSituacao"]:checked'); return r ? r.value : ''; }
    function atualizarDestino() {
      dst.querySelector('.mov-turma').hidden = destinoEscolhido() !== 'turma';
      var res = dst.querySelector('.mov-resumo');
      res.hidden = !selDest.value;
      /* o resumo repete tudo (evento, turma, datas, situação, vagas): no celular a opção escolhida aparece cortada */
      var tD = TURMAS_LIST.filter(function (x) { return x.key === selDest.value; })[0];
      if (tD) res.textContent = 'Destino: ' + eventoLabel(tD.eventoKey) + ' › ' + rotuloTurmaDestino(tD);
      /* inscrita que vai como Interessada perde o acesso na hora — dizer ANTES de confirmar */
      var av = dst.querySelector('.mov-aviso');
      var perde = !!pergunta.origemInscrita && situacaoEscolhida() === 'interessado';
      av.hidden = !perde;
      if (perde) av.textContent = 'Ela é inscrita aqui e vai entrar como Interessada: perde o acesso a Conteúdos e Treinamento até ser confirmada no destino.';
    }
    function marcarDestino(v) {
      var r = dst.querySelector('input[name="movDestino"][value="' + v + '"]');
      if (r && !r.disabled) r.checked = true;
      atualizarDestino();
    }
    if (dst) { marcarDestino(pergunta.padrao || 'nenhum'); dst.addEventListener('change', atualizarDestino); }

    function fechar() { document.body.removeChild(overlay); }
    sel.addEventListener('change', function () {
      outro.hidden = sel.value !== 'outro';
      selTurma.hidden = !pedeTurma(sel.value);
      /* "Vai fazer em outra turma" com a pergunta de destino: a turma é escolhida ali, e ela entra de fato */
      if (comDestino && pedeTurma(sel.value) && !turmaJaFeita(sel.value)) { selTurma.hidden = true; marcarDestino('turma'); }
      /* A mesma lista serve às duas perguntas — o rótulo é que diz qual
         delas está sendo feita, senão "qual turma?" fica ambíguo. */
      if (!selTurma.hidden) {
        selTurma.options[0].textContent = turmaJaFeita(sel.value) ? '— qual turma ela já fez? —' : '— para qual turma? —';
        /* Quando o sistema já sabe de UMA turma que a pessoa fez, ela vem
           escolhida: o dado existe, não faz sentido exigir que você lembre.
           Com mais de uma, a escolha é sua. */
        selTurma.value = (turmaJaFeita(sel.value) && jaFez.length === 1) ? jaFez[0].tk : '';
      }
      /* "Vai fazer em outra turma" já É o destino: mandar para a fila ao
         mesmo tempo se contradiz, e o registro da turma escolhida seria
         descartado. Nesse motivo a caixa some e não vale. */
      if (chkWrap) {
        var conflita = pedeTurma(sel.value);
        chkWrap.hidden = conflita;
        if (chk) {
          if (conflita) chk.checked = false;
          else if (!chkTocado) chk.checked = true;
        }
      }
      erro.hidden = true;
      if (!outro.hidden) outro.focus();
      else if (!selTurma.hidden) selTurma.focus();
    });
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) fechar(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });
    box.querySelector('.admin-modal-confirm-btn').addEventListener('click', function () {
      if (!sel.value) { erro.textContent = 'Escolha um motivo.'; erro.hidden = false; sel.focus(); return; }
      if (sel.value === 'outro' && !outro.value.trim()) {
        erro.textContent = 'Descreva o motivo.'; erro.hidden = false; outro.focus(); return;
      }
      var destinoNaTurma = comDestino && pedeTurma(sel.value) && !turmaJaFeita(sel.value);
      if (pedeTurma(sel.value) && !destinoNaTurma && !selTurma.value) {
        erro.textContent = turmaJaFeita(sel.value) ? 'Escolha a turma que ela já fez.' : 'Escolha a turma em que ela vai fazer.';
        erro.hidden = false; selTurma.focus(); return;
      }
      var destino = null;
      if (comDestino) {
        var tipoD = destinoEscolhido() || 'nenhum';
        if (destinoNaTurma && tipoD !== 'turma') { erro.textContent = 'Esse motivo pede a turma: em "Para onde ela vai?", escolha "Outra turma".'; erro.hidden = false; return; }
        if (tipoD === 'turma' && !selDest.value) { erro.textContent = 'Escolha a turma de destino.'; erro.hidden = false; selDest.focus(); return; }
        if (tipoD === 'turma' && !situacaoEscolhida()) { erro.textContent = 'Escolha se ela entra no destino como Interessada ou Inscrita.'; erro.hidden = false; return; }
        destino = { tipo: tipoD, turmaKey: tipoD === 'turma' ? selDest.value : '', label: tipoD === 'turma' ? destinoPorExtenso(selDest.value) : '',
          status: tipoD === 'turma' ? situacaoEscolhida() : '' };
      }
      var motivo = sel.value;
      var detalhe = sel.value === 'outro' ? outro.value.trim() : '';
      var turmaEscolhida = null;
      if (destinoNaTurma) {
        turmaEscolhida = { key: destino.turmaKey, label: turmaLabel(destino.turmaKey), jaFeita: false };
        detalhe = 'Vai fazer na ' + destino.label;
      } else if (pedeTurma(sel.value) && selTurma.value) {
        var o = selTurma.options[selTurma.selectedIndex];
        var jaFeita = turmaJaFeita(sel.value);
        turmaEscolhida = { key: selTurma.value, label: o.dataset.label, jaFeita: jaFeita };
        detalhe = (jaFeita ? 'Já participou da ' : 'Vai fazer na ') + o.dataset.label;
      }
      var extra = !!(chk && chk.checked && chkWrap && !chkWrap.hidden);
      fechar();
      if (callbackSim) callbackSim(motivo, detalhe, turmaEscolhida, comDestino ? destino : extra);
    });
    /* Completar um motivo já escolhido abre com ele selecionado e travado:
       trocar de motivo aqui seria reescrever a decisão, não preencher a
       lacuna. O foco vai direto para o campo que falta. */
    if (motivoInicial) {
      sel.value = motivoInicial;
      sel.dispatchEvent(new Event('change'));
      sel.disabled = true;
      sel.title = 'O motivo já foi registrado na saída e não muda aqui';
    } else {
      sel.focus();
    }
  }

  /* ---- Adicionar participante manualmente (turma aberta ou com interesse
     encerrado) — modal visual. O admin escolhe o status na hora: Interessada
     (uso típico: alguém que avisou o interesse fora do site) ou Inscrita
     (uso típico: alguém que já se inscreveu direto no CMFlex). */
  function addParticipante(turmaKey) {
    var sess = window.faAuth && window.faAuth.getSession();
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';

    var evKeyPart  = turmaEventoKey(turmaKey);
    var evRestrito = eventoRestrito(evKeyPart);
    var restrita   = turmaRestrita(turmaKey);

    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:460px;width:90%;padding:28px;display:flex;flex-direction:column;gap:14px';
    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">Adicionar Participante</h3>' +

      /* busca */
      '<div id="addPartSearchWrap">' +
        '<label class="auth-label" style="margin:0">Buscar pelo nome ou e-mail' +
          '<input type="text" id="addPartSearch" placeholder="Digite para buscar…" autocomplete="off" />' +
        '</label>' +
        '<ul id="addPartResults" style="margin:4px 0 0;padding:0;list-style:none;max-height:180px;overflow-y:auto;border:1px solid var(--line-strong);border-radius:6px;background:var(--panel-2);display:none"></ul>' +
      '</div>' +

      /* pessoa selecionada */
      '<div id="addPartSelected" style="display:none;background:rgba(255,255,255,.05);border:1px solid var(--accent);border-radius:8px;padding:10px 14px;font-size:.88rem;line-height:1.5">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start">' +
          '<div id="addPartSelectedInfo"></div>' +
          '<button id="addPartClearSel" style="background:none;border:none;color:var(--ink-3);font-size:.85rem;cursor:pointer;padding:0 0 0 8px;white-space:nowrap">✕ Trocar</button>' +
        '</div>' +
      '</div>' +

      /* aviso quando não encontrar — em lista restrita, mandar "peça o
         cadastro" é a dica errada e cara: a pessoa costuma JÁ ter cadastro e
         só estar fora da lista, e quem acredita no texto vai esperar por um
         cadastro que já existe em vez de abrir a lista. */
      '<p style="font-size:.8rem;color:var(--ink-3);margin:0">' +
        (evRestrito || restrita
          ? 'Não encontrou a pessoa? Ela pode já ter cadastro no site e apenas não estar na lista — ' +
            'abra a lista acima e inclua. Só peça cadastro a quem nunca entrou no site.'
          : 'Não encontrou a pessoa? Peça que ela faça o cadastro no site primeiro — após isso, ela aparecerá aqui na busca.') +
      '</p>' +

      '<label class="auth-label" style="margin:0">Status<select id="addPartStatus" style="width:100%;padding:10px 12px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body)">' +
        '<option value="">Selecione o status…</option>' +
        '<option value="interessado">Interessada</option>' +
        '<option value="inscrito">Inscrita</option>' +
      '</select></label>' +

      '<p id="addPartErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none;margin:0"></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-add-btn">Adicionar</button>' +
      '</div>';

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    var errEl       = box.querySelector('#addPartErr');
    var searchInput = box.querySelector('#addPartSearch');
    var resultsList = box.querySelector('#addPartResults');
    var selectedDiv = box.querySelector('#addPartSelected');
    var selectedInfo= box.querySelector('#addPartSelectedInfo');
    var clearSelBtn = box.querySelector('#addPartClearSel');

    var allUsers = [];   /* carregados do Firebase */
    var selected = null; /* { name, email, area } */
    var usuariosCarregados = false;
    var usuariosFalharam   = false;

    /* Melhor não oferecer do que recusar depois de escolher: numa turma (ou
       evento) de público restrito a busca só enxerga quem está na lista. A
       checagem de verdade acontece de novo ao gravar (barradoPeloPublico),
       porque a lista pode mudar com o modal aberto.

       O aviso não manda mais procurar: leva. Dizer "feche isto e use o menu ⋯
       da turma" é mandar caçar um botão escondido no meio da tarefa que
       acabou de falhar — e quem não acha conclui que falta cadastro ou
       inscrição da pessoa, que é falso e faz esperar por quem já está pronta. */
    function avisoRestrito(texto, alvo) {
      var wrap = document.createElement('div');
      wrap.style.cssText = 'font-size:.8rem;color:#a99dff;margin:0;line-height:1.5;' +
        'display:flex;flex-direction:column;gap:8px;align-items:flex-start';
      var p = document.createElement('p');
      p.style.cssText = 'margin:0';
      p.innerHTML = texto;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm';
      btn.style.cssText = 'padding:7px 12px;font-size:.72rem;border-color:rgba(138,127,255,.5);color:#a99dff';
      /* Rótulo inteiro em cada ramo, não montado por pedaços: é assim que
         teste-rotulos-doc.js consegue casar o que a documentação promete
         com o que a tela escreve. */
      btn.innerHTML = alvo.tipo === 'evento'
        ? '&#x1F465; Abrir a lista do evento'
        : '&#x1F465; Abrir a lista desta turma';
      btn.addEventListener('click', function () { closeModal(); openPublicoModal(alvo); });
      wrap.appendChild(p);
      wrap.appendChild(btn);
      box.insertBefore(wrap, box.querySelector('#addPartSearchWrap'));
    }
    if (evRestrito) {
      avisoRestrito('&#x1F465; O evento <strong>' + esc(eventoLabel(evKeyPart)) + '</strong> tem ' +
        '<strong>público restrito</strong>: a busca abaixo só encontra quem está na lista dele.',
        { tipo: 'evento', key: evKeyPart, label: eventoLabel(evKeyPart) });
    }
    if (restrita) {
      avisoRestrito('&#x1F465; Esta turma tem <strong>público restrito</strong>: a busca abaixo só ' +
        'encontra quem está na lista dela. As duas listas se somam — estar na do evento não basta.',
        { tipo: 'turma', key: turmaKey, label: turmaLabel(turmaKey) });
    }

    /* A lição do PR #111 nesta busca: enquanto fa-users não chega, "ainda não
       sei" não pode ser dito como "não tem". A caixa abre na hora e aceita
       digitação antes da leitura terminar — no 4G da sala isso são segundos
       em que o campo afirmava "Nenhum cadastro encontrado" sobre uma lista
       que ainda estava vazia, e quem lia ia procurar um problema que não
       existia (cadastro da pessoa, lista errada) em vez de esperar. */
    firebase.database().ref('fa-users').once('value', function (snap) {
      var data = snap.val() || {};
      allUsers = Object.values(data).filter(function (u) { return u.email && u.name; });
      /* As duas listas se somam: numa turma restrita dentro de um evento
         restrito, só sobra quem está nas duas. */
      if (evRestrito) {
        allUsers = allUsers.filter(function (u) {
          return noPublicoDoEvento(evKeyPart, emailKey(u.email));
        });
      }
      if (restrita) {
        allUsers = allUsers.filter(function (u) {
          return noPublicoDaTurma(turmaKey, emailKey(u.email));
        });
      }
      usuariosCarregados = true;
      renderBusca();
    }, function () {
      usuariosFalharam = true;
      renderBusca();
    });

    function selectUser(u) {
      selected = u;
      selectedInfo.innerHTML = '<strong>' + esc(u.name) + '</strong><br>' + esc(u.email) + ' · ' + esc(u.area || '—');
      selectedDiv.style.display = '';
      resultsList.style.display = 'none';
      searchInput.value = '';
      box.querySelector('#addPartStatus').focus();
    }

    clearSelBtn.addEventListener('click', function () {
      selected = null;
      selectedDiv.style.display = 'none';
      searchInput.value = '';
      searchInput.focus();
    });

    function vazioDaBusca() {
      if (usuariosFalharam) return 'Não consegui ler os cadastros. Recarregue a página e tente de novo.';
      if (!usuariosCarregados) return 'Carregando cadastros…';
      /* "Nenhum cadastro encontrado" numa lista restrita aponta para a
         causa errada: o mais provável é que a pessoa tenha cadastro e
         esteja fora da lista, não que não tenha conta. */
      return (evRestrito || restrita)
        ? 'Ninguém com esse nome na lista de quem pode participar.'
        : 'Nenhum cadastro encontrado.';
    }

    function renderBusca() {
      var q = searchInput.value.trim().toLowerCase();
      if (!q) { resultsList.style.display = 'none'; return; }
      var matches = allUsers.filter(function (u) {
        return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      }).slice(0, 8);
      resultsList.innerHTML = '';
      if (!matches.length) {
        var li = document.createElement('li');
        li.style.cssText = 'padding:10px 14px;font-size:.83rem;color:var(--ink-3)';
        li.textContent = vazioDaBusca();
        resultsList.appendChild(li);
      } else {
        matches.forEach(function (u) {
          var li = document.createElement('li');
          li.style.cssText = 'padding:9px 14px;font-size:.83rem;cursor:pointer;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:2px';
          li.innerHTML = '<span style="color:var(--ink);font-weight:600">' + esc(u.name) + '</span>' +
            '<span style="color:var(--ink-3);font-size:.78rem">' + esc(u.email) + ' · ' + esc(u.area || '—') + '</span>';
          li.addEventListener('mouseenter', function () { li.style.background = 'rgba(255,255,255,.06)'; });
          li.addEventListener('mouseleave', function () { li.style.background = ''; });
          li.addEventListener('click', function () { selectUser(u); });
          resultsList.appendChild(li);
        });
      }
      resultsList.style.display = '';
    }

    searchInput.addEventListener('input', renderBusca);

    function closeModal() { document.body.removeChild(overlay); }

    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    box.querySelector('.admin-modal-add-btn').addEventListener('click', function () {
      var name, email, area;

      if (!selected) {
        errEl.textContent = 'Busque e selecione uma pessoa da lista.';
        errEl.style.display = ''; return;
      }
      name  = window.faTurmasUtil.nomePessoa(selected.name);
      email = selected.email.toLowerCase();
      area  = selected.area || '';

      var status = (box.querySelector('#addPartStatus').value || '').trim();

      errEl.style.display = 'none';
      if (!status) { errEl.textContent = 'Selecione o status.'; errEl.style.display = ''; return; }

      /* Adicionar já como Inscrita É uma confirmação — precisa gravar quem
         confirmou, igual ao botão "Confirmar". Sem sessão não dá pra saber
         quem é, e gravar sem esse campo cria o registro pela metade descrito
         em save(). Melhor recusar do que gravar errado. */
      if (status === 'inscrito' && !sess) {
        errEl.textContent = 'Sua sessão de admin não está ativa neste momento — recarregue a página e adicione de novo. Nada foi gravado.';
        errEl.style.display = ''; return;
      }

      var eKey = emailKeyFromEmail(email);
      /* Rede de segurança: a lista pode ter mudado noutra aba com este modal
         aberto. Mesmo critério das outras portas, uma função só. */
      /* a porta única do painel: todas as regras que barram, a exceção com motivo e a lotação (acimaDasVagas) */
      portaDoAdmin(turmaKey, eKey, name, sess, null, function (msg) { errEl.textContent = msg; errEl.style.display = ''; }, function (res) {
      seguirAdicionando(res.acima, res.excecao);
      function seguirAdicionando(acimaDasVagas, excecaoAdmin) {
      var ref  = firebase.database().ref('turmas-interesse/' + turmaKey + '/' + eKey);
      ref.once('value', function (snap) {
        if (snap.val() && !snap.val().removed) {
          errEl.textContent = 'Este participante já está na turma.'; errEl.style.display = ''; return;
        }

        function save(overlaps, filasSaem, naoVai) {
          var now = new Date().toISOString();
          var updates = {};
          if (status === 'inscrito') retirarNaoVaiFazer(updates, naoVai, turmaKey, sess, function () { return name || email; });
          /* Registro montado no lugar único (registroInscricaoAdmin): é ele
             que garante os DOIS campos que fazem a inscrição ser reconhecida
             pelo resto do sistema. */
          var registro = registroInscricaoAdmin(
            { name: name, email: email, area: area }, status, sess, now);
          if (acimaDasVagas) registro.acimaDasVagas = acimaDasVagas;
          if (excecaoAdmin) registro.excecaoAdmin = excecaoAdmin;
          updates['turmas-interesse/' + turmaKey + '/' + eKey] = registro;
          overlaps.forEach(function (o) {
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removed'] = true;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedDate'] = now;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedReason'] = 'Inscrita automaticamente na turma "' + turmaLabel(turmaKey) + '"';
          });
          saidaDasFilas(updates, filasSaem || [], turmaKey, status, sess, now);
          firebase.database().ref().update(updates, function (err) {
            if (err) { errEl.textContent = 'Erro ao adicionar. Tente novamente.'; errEl.style.display = ''; return; }
            closeModal();
            loadInterests();
          });
        }

        /* Adicionar direto como Inscrita exige a mesma exclusividade que o
           "Confirmar" já garante — ninguém pode ficar inscrita em mais de
           uma turma. Como "Interessada" não tem esse limite, só checa
           sobreposição quando o status escolhido é "inscrito". */
        /* As filas de espera da pessoa entram na mesma pergunta (lerFilasDe); sem fila e sem outra inscrição, grava direto. */
        lerFilasDe([eKey], function (filas) {
          var blocoFilas = blocoFilasHtml(filas, turmaKey);
          /* só como Inscrita: interesse não retira a indicação de "não vai fazer" */
          var lerNv = status === 'inscrito' ? function (k, cb) { lerNaoVaiFazer(turmaKey, k, cb); } : function (k, cb) { cb([]); };
          lerNv([eKey], function (naoVai) {
          var avisoNv = avisoNaoVaiFazer(naoVai);
          var perguntar = function (overlaps) {
            if (!overlaps.length && !blocoFilas && !avisoNv) { save([], [], naoVai); return; }
            var msg = 'Adicionar ' + name + ' como ' + (status === 'inscrito' ? 'Inscrita' : 'Interessada') + ' em "' + turmaLabel(turmaKey) + '"?';
            if (overlaps.length) {
              msg += '\n\nEla já é inscrita em outra turma. Se continuar, essa outra inscrição será removida automaticamente (ninguém pode ficar inscrita em mais de uma):\n\n' +
                overlaps.map(function (o) { return '• já está inscrita na "' + turmaLabel(o.turma) + '"'; }).join('\n');
            }
            msg += avisoNv;
            adminConfirm(msg, function (caixa) { save(overlaps, filasMarcadas(caixa, filas), naoVai); }, null, blocoFilas);
          };
          if (status === 'inscrito') checkOutrasTurmas(turmaKey, [eKey], perguntar);
          else perguntar([]);
          });
        });
      });
      }
      });
    });
  }

  /* LISTA DE EVENTOS PARA MARCAR — os blocos "Não aceitar interesse de quem já participou de" e "Contando também as
     turmas de", no formulário do evento. A origem e a gravação continuam as de sempre: EVENTOS_LIST (todos os eventos do
     banco, na ordem do painel) e { <chave do evento>: true }. Aqui só se monta a seleção:
     - o próprio evento não entra (não faz sentido um evento restringir pelos próprios participantes);
     - os não publicados vão para o fim, ainda selecionáveis; etiquetas "Não publicado" e "Já realizado";
     - chave já gravada de evento que não existe mais continua na lista, marcada, como "Evento não encontrado (<chave>)"
       com a etiqueta "Referência antiga" — salvar outra
       coisa não apaga a referência; só sai se o admin desmarcar;
     - busca por nome, uma em cada lista: esconder um item NÃO o desmarca (salvar lê todas as caixas, inclusive as
       escondidas), e "Marcar todos" / "Desmarcar todos" só mexem nos itens visíveis;
     - o bloco (details) mostra no título quantos estão marcados, também fechado. */
  function montarListaDeEventos(host, classe, marcadosAntes, keyProprio) {
    var antes = marcadosAntes || {};
    var agora = new Date();
    var hoje = agora.getFullYear() + '-' + String(agora.getMonth() + 1).padStart(2, '0') + '-' + String(agora.getDate()).padStart(2, '0');
    var norm = function (t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var realizado = function (ev) {
      var ts = TURMAS_LIST.filter(function (t) { return t.eventoKey === ev.key; });
      /* já realizado = alguma turma aconteceu e nenhuma ainda vai acontecer; cancelada não aconteceu nem vai acontecer */
      var feita = function (t) { return window.faTurmasUtil.turmaJaRealizada(t.dias, !!(_configTurmasAdmin[t.key] || {}).encerrada, hoje, turmaEstaCancelada(t.key)); };
      return ts.some(feita) && ts.every(function (t) { return feita(t) || turmaEstaCancelada(t.key); });
    };
    var outros = EVENTOS_LIST.filter(function (ev) { return ev.key !== keyProprio; });
    var itens = outros.filter(function (ev) { return ev.publicado; }).concat(outros.filter(function (ev) { return !ev.publicado; })).map(function (ev) {
      return { key: ev.key, nome: ev.nome || ev.key, etiquetas: (ev.publicado ? [] : ['Não publicado']).concat(realizado(ev) ? ['Já realizado'] : []) };
    });
    Object.keys(antes).forEach(function (k) {
      if (!antes[k] || k === keyProprio || itens.some(function (i) { return i.key === k; })) return;
      itens.push({ key: k, nome: 'Evento não encontrado (' + k + ')', etiquetas: ['Referência antiga'] });
    });
    var bloco = host.closest('details'), resumo = bloco && bloco.querySelector('.evento-lista-resumo');
    function atualizarResumo() {
      if (!resumo) return;
      var n = host.querySelectorAll('.' + classe + ':checked').length;
      resumo.textContent = n === 0 ? 'Nenhum evento marcado' : n === 1 ? '1 evento marcado' : n + ' eventos marcados';
      resumo.classList.toggle('evento-lista-resumo--ativo', n > 0);
    }
    if (!itens.length) { host.innerHTML = '<span class="evento-lista-ajuda">Nenhum outro evento cadastrado.</span>'; atualizarResumo(); return; }
    host.innerHTML =
      '<div class="evento-lista-ferramentas"><label class="auth-label evento-lista-busca-rotulo"><span class="sr-only">Buscar evento</span>' +
        '<input type="search" class="evento-lista-busca" placeholder="Buscar evento pelo nome…" autocomplete="off" /></label>' +
      '<div class="evento-lista-acoes"><button type="button" class="avp-mapa-link" data-evento-lista-marcar="1">Marcar todos</button>' +
        '<button type="button" class="avp-mapa-link" data-evento-lista-marcar="0">Desmarcar todos</button></div></div>' +
      itens.map(function (i) {
        return '<label class="evento-lista-item" data-nome="' + esc(norm(i.nome)) + '">' +
          '<input type="checkbox" class="' + classe + '" value="' + esc(i.key) + '"' + (antes[i.key] ? ' checked' : '') + ' />' +
          '<span class="evento-lista-nome">' + esc(i.nome) +
            i.etiquetas.map(function (e) { return ' <span class="evento-lista-tag">' + esc(e) + '</span>'; }).join('') + '</span></label>';
      }).join('') +
      '<p class="evento-lista-vazia evento-lista-ajuda" hidden>Nenhum evento com esse nome.</p>';
    atualizarResumo();
    host.addEventListener('change', atualizarResumo);
    var busca = host.querySelector('.evento-lista-busca');
    if (busca) busca.addEventListener('input', function () {
      var q = norm(busca.value).trim(), algum = false;
      host.querySelectorAll('.evento-lista-item').forEach(function (l) { var ve = !q || l.getAttribute('data-nome').indexOf(q) !== -1; l.hidden = !ve; if (ve) algum = true; });
      host.querySelector('.evento-lista-vazia').hidden = algum;
    });
    host.querySelectorAll('[data-evento-lista-marcar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-evento-lista-marcar') === '1';
        host.querySelectorAll('.evento-lista-item:not([hidden]) .' + classe).forEach(function (cb) { cb.checked = v; });
        atualizarResumo();
      });
    });
  }

  /* ---- Criar / Editar evento ---- */
  /* AJUDA DE CAMPO (ⓘ): a explicação completa de um parâmetro, escondida até ser pedida, logo abaixo do próprio campo.
     Abre e fecha pelo botão (clique, Enter ou Espaço), pelo "Fechar explicação" ou pelo Esc — que, com uma explicação
     aberta, fecha só ela, nunca o formulário. Uma aberta por vez. Nada do que foi preenchido muda. */
  function ajudaBtn(id, rotulo) {
    return '<button type="button" class="ajuda-campo-btn" aria-expanded="false" aria-controls="' + id + '" aria-label="Explicação: ' + esc(rotulo) + '" title="Explicação">ⓘ</button>';
  }
  function ajudaTexto(id, html) {
    return '<div class="ajuda-campo" id="' + id + '" role="note" hidden><p>' + html + '</p>' +
      '<button type="button" class="ajuda-campo-fechar" data-fecha="' + id + '">Fechar explicação</button></div>';
  }
  function ligarAjudas(box) {
    function fechar(id, devolverFoco) {
      var p = box.querySelector('#' + id), b = box.querySelector('.ajuda-campo-btn[aria-controls="' + id + '"]');
      if (p) p.hidden = true;
      if (b) { b.setAttribute('aria-expanded', 'false'); if (devolverFoco) b.focus(); }
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.ajuda-campo-btn');
      if (b && box.contains(b)) {
        e.preventDefault();
        var id = b.getAttribute('aria-controls'), aberta = b.getAttribute('aria-expanded') === 'true';
        box.querySelectorAll('.ajuda-campo-btn[aria-expanded="true"]').forEach(function (x) { fechar(x.getAttribute('aria-controls')); });
        if (!aberta) { box.querySelector('#' + id).hidden = false; b.setAttribute('aria-expanded', 'true'); }
        return;
      }
      var f = e.target.closest('.ajuda-campo-fechar');
      if (f && box.contains(f)) { e.preventDefault(); fechar(f.getAttribute('data-fecha'), true); }
    });
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var aberto = box.querySelector('.ajuda-campo-btn[aria-expanded="true"]');
      if (!aberto) return;
      e.preventDefault(); e.stopPropagation();
      fechar(aberto.getAttribute('aria-controls'), true);
    });
  }
  /* PÚBLICO-ALVO do evento: as opções agrupadas pelo que FAZEM (tabela de publicos-nucleo.js). Antes da ativação, os
     públicos dela aparecem desabilitados — Diretores continua escolhível, como descrição, porque já é usado. */
  function opcoesPublicoAlvo(ativo) {
    var P = window.faPublicosNucleo, ja = [], depois = [];
    P.PUBLICOS.forEach(function (p) { (p.ativacao && ativo !== true ? depois : ja).push(p); });
    var opt = function (v, t, desab) { return '<option value="' + esc(v) + '"' + (desab ? ' disabled' : '') + '>' + esc(t) + '</option>'; };
    var html = '<optgroup label="Restringem quem participa">' + ja.map(function (p) { return opt(p.rotulo, p.rotulo); }).join('') + '</optgroup>';
    if (depois.length) {
      html += '<optgroup label="Restringem só depois da ativação dos públicos">' + depois.map(function (p) {
        return p.rotulo === 'Diretores' ? opt(p.rotulo, 'Diretores (hoje só descrição)') : opt(p.rotulo, p.rotulo + ' (após a ativação)', true);
      }).join('') + '</optgroup>';
    }
    return html + '<optgroup label="Só descrição (não restringem)">' + opt('', 'Empregados') + opt('Executivos', 'Executivos') +
      opt('Cedidos', 'Cedidos') + opt('Quadro próprio', 'Quadro próprio') + opt('Interno', 'Interno') + opt('Externo', 'Externo') + '</optgroup>';
  }

  function openEventoFormModal(existing) {
    var isEdit = !!existing;
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';

    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:480px;width:90%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';
    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' + (isEdit ? 'Editar Evento' : 'Novo Evento') + '</h3>' +
      '<label class="auth-label">Nome do evento<input type="text" id="eventoFormNome" placeholder="Ex: FORÇA ÁGIL · JORNADA DE IMERSÃO" autocomplete="off" /></label>' +
      '<label class="auth-label" style="flex-direction:row;align-items:center;gap:10px">Carga horária<input type="number" id="eventoFormCarga" placeholder="20" min="1" max="999" style="width:80px" /><span style="opacity:.7">horas</span></label>' +
      '<label class="auth-label" style="flex-direction:row;align-items:center;gap:10px">Frequência mínima p/ certificado<input type="number" id="eventoFormPercentual" placeholder="75" min="1" max="100" style="width:80px" /><span style="opacity:.7">%</span></label>' +
      '<p class="form-grupo-titulo">Divulgação e visibilidade</p>' +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormPublicado" style="width:auto;margin:0" />Divulgar este evento na página Turmas</label>' + ajudaBtn('ajudaEvDivulgar', 'Divulgar este evento') + '</div>' + ajudaTexto('ajudaEvDivulgar', 'Desmarcado, o evento inteiro some da página das pessoas — turmas, lista de espera e a Missão dele. Use para preparar um evento antes de divulgar, ou para tirar do ar um que já acabou. Não muda nada para quem já está inscrita: o acesso dela e a Minha Área continuam iguais, e aqui no painel o evento segue completo.') +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormEspera" style="width:auto;margin:0" />Aceitar lista de espera neste evento</label>' + ajudaBtn('ajudaEvEspera', 'Lista de espera') + '</div>' + ajudaTexto('ajudaEvEspera', 'Desmarcado, o card "Lista de Espera" não aparece na página Turmas e ninguém novo entra na fila deste evento. Quem já está na fila continua aqui no painel — nada é apagado.') +
      '<fieldset id="eventoFormVisibilidade" style="border:1px solid var(--line-strong);border-radius:8px;padding:10px 14px;margin:0">' +
        '<legend class="auth-label" style="padding:0 6px;flex-direction:row;align-items:center;gap:6px">Visibilidade do evento ' + ajudaBtn('ajudaEvVisibilidade', 'Visibilidade do evento') + '</legend>' +
        '<label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="radio" name="eventoFormVisibilidade" id="eventoFormVisElegivel" value="elegivel" style="width:auto;margin:0" />Somente para o público elegível (padrão)</label>' +
        '<label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="radio" name="eventoFormVisibilidade" id="eventoFormVisTodos" value="todos" style="width:auto;margin:0" />Mostrar para todos os usuários cadastrados</label>' +
        ajudaTexto('ajudaEvVisibilidade', 'Muda só quem VÊ o evento na página Turmas, nunca quem participa. No padrão, o evento aparece só para quem atende às restrições dele (só diretores, lista de e-mails, o público-alvo de "Quem participa" que restringe, e o público próprio de cada turma). Em "Mostrar para todos", qualquer pessoa logada vê o evento e as informações dele, com o público permitido dito no título; quem não é elegível vê o motivo no lugar do botão e continua sem poder manifestar interesse, entrar na lista de espera ou se inscrever. Turma com lista de e-mails própria nunca aparece para quem está fora dela. Quem já tem interesse ou inscrição numa turma sempre a vê.') +
      '</fieldset>' +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormRestritoDiretores" style="width:auto;margin:0" />Visível só para diretores e administradores</label>' + ajudaBtn('ajudaEvDiretores', 'Visível só para diretores') + '</div>' + ajudaTexto('ajudaEvDiretores', 'Marcado, só diretores (aba Diretores) e admins participam; na visibilidade padrão, o evento some da página Turmas para as demais pessoas. Quem tem acesso vê e se inscreve normalmente. Gerencie quem é diretor na aba Diretores.') +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormPublicoRestrito" style="width:auto;margin:0" />Visível só para um público predefinido (lista de e-mails)</label>' + ajudaBtn('ajudaEvLista', 'Público predefinido') + '</div>' + ajudaTexto('ajudaEvLista', 'Marcado, este evento só admite participantes — e, na visibilidade padrão, só aparece — para quem estiver na lista de e-mails dele, em qualquer uma de suas turmas. A lista se monta aqui no painel, em "\u{1F465} Público restrito" no cabeçalho do evento, depois de salvar. Enquanto estiver vazia, o evento fica invisível para todo mundo que não é admin. Marcar não remove ninguém: quem já está inscrita continua, e o card da turma avisa quem ficou fora da lista. É diferente de "só diretores": ali vale a aba Diretores inteira, aqui vale só quem você listar.') +
      '<p class="form-grupo-titulo">Participação</p>' +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px">Vagas por turma<input type="number" id="eventoFormVagas" min="1" max="999" step="1" placeholder="sem limite" style="width:110px" /></label>' + ajudaBtn('ajudaEvVagas', 'Vagas por turma') + '</div>' + ajudaTexto('ajudaEvVagas', 'Vale para todas as turmas deste evento (interesse + inscrição ocupam vaga). Lotada, o card não aceita interesse novo — quem já está continua podendo remover — e no painel incluir alguém a mais pede um motivo. Uma turma pode ter o próprio número em "Editar turma", que vale por cima deste. Vazio = sem limite.') +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormDispensaCmflex" style="width:auto;margin:0" />Não exige inscrição no CMFlex</label>' + ajudaBtn('ajudaEvCmflex', 'CMFlex') + '</div>' + ajudaTexto('ajudaEvCmflex', 'Marcado, o card não manda ninguém para o CMFlex: depois do interesse diz que a organização confirma a vaga, e o "Confirmar" aqui no painel confirma a vaga direto. O resto é igual — só a sua confirmação torna a pessoa inscrita. Desmarcado (padrão), como sempre foi: a inscrição oficial é no CMFlex.') +
      '<details class="evento-lista-bloco" id="eventoFormBloqueioBloco"><summary><span class="evento-lista-titulo">Impedir nova participação</span>' +
          '<span class="evento-lista-resumo"></span></summary>' +
        '<div class="evento-lista-corpo"><div class="campo-com-ajuda"><span class="evento-lista-ajuda">Eventos que impedem a participação</span>' + ajudaBtn('ajudaEvBloqueio', 'Impedir nova participação') + '</div>' + ajudaTexto('ajudaEvBloqueio', 'Quem tem interesse ou inscrição (não removidos) em turma de um evento marcado — inclusive já realizada — não consegue manifestar interesse neste evento nem entrar na lista de espera dele. Vale também aqui no painel (＋ Participante, Confirmar e Mover da fila). Ninguém é removido.') +
        '<div id="eventoFormBloqueioLista" class="evento-lista"></div></div></details>' +
      /* configuração anterior ("Contar turmas de outros eventos"), enquanto não for convertida: só informa */
      '<p id="eventoFormContarAntigo" class="evento-lista-ajuda" hidden></p>' +
      '<div class="campo-com-ajuda"><label class="auth-label" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="eventoFormUmaTurma" style="width:auto;margin:0" />Só uma turma por pessoa (interesse ou inscrição)</label>' + ajudaBtn('ajudaEvUmaTurma', 'Só uma turma por pessoa') + '</div>' + ajudaTexto('ajudaEvUmaTurma', 'Marcado, quem já tem interesse ou inscrição numa turma deste evento não consegue entrar em outra — o card mostra em qual ela está e como trocar. Vale também aqui no painel (＋ Participante, Confirmar e Mover da fila).') +
      '<hr style="border:none;border-top:1px solid var(--line-strong);margin:4px 0">' +
      '<div class="campo-com-ajuda"><p class="form-grupo-titulo">Conteúdo da página Turmas</p>' + ajudaBtn('ajudaEvConteudo', 'Conteúdo da página Turmas') + '</div>' +
      ajudaTexto('ajudaEvConteudo', 'Conteúdo público da página Turmas — aparece abaixo dos cards deste evento, só quando preenchido. Deixe em branco pra não mostrar nada.') +
      '<label class="auth-label">Missão (título curto)<input type="text" id="eventoFormMissaoTitulo" placeholder="Ex: Oficina de Agilidade Organizacional" autocomplete="off" /></label>' +
      '<label class="auth-label">Missão (texto)<textarea id="eventoFormMissaoTexto" rows="2" placeholder="Ex: Eficiência com foco no futuro: trabalhar de forma mais simples, colaborativa e com propósito..." style="resize:vertical;font-family:var(--font-body)"></textarea></label>' +
      '<label class="auth-label">Tópicos abordados<textarea id="eventoFormTopicos" rows="2" placeholder="Ex: Serão abordados: fundamentos ágeis, OKR, Scrum..." style="resize:vertical;font-family:var(--font-body)"></textarea></label>' +
      '<label class="auth-label">Formato dos encontros<select id="eventoFormFormato" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' +
        '<option value="presencial">Presencial</option>' +
        '<option value="remoto">Remoto (Teams)</option>' +
        '<option value="hibrido">Híbrido (presencial e Teams, ao mesmo tempo)</option>' +
      '</select></label>' +
      '<div>' +
        '<span class="auth-label" style="display:block;margin-bottom:8px">Itinerário — jornada dia a dia</span>' +
        '<div id="eventoItinerarioList" style="display:flex;flex-direction:column;gap:8px;"></div>' +
        '<button type="button" class="btn btn--sm" id="eventoAddDiaBtn" style="margin-top:8px">+ Adicionar dia</button>' +
      '</div>' +
      '<div class="campo-com-ajuda"><p class="form-grupo-titulo">Chips do bloco "Como funciona" e público-alvo</p>' + ajudaBtn('ajudaEvChips', 'Chips e público-alvo') + '</div>' +
      ajudaTexto('ajudaEvChips', 'Os dois últimos chips do bloco "Como funciona" (abaixo do itinerário, na página Turmas). Os quatro campos são listas fechadas, pra não ter "Híbrido"/"hibrido" escrito diferente em cada evento. Em "Quem participa" você escolhe só a categoria — o site completa sozinho com "aberta a todos os ___ da Previ" na frente e atrás. <b>Gerentes</b> e <b>Técnicos</b> também decidem quem entra, em todas as turmas do evento: Gerentes = só quem está na aba Gerentes; Técnicos = só quem não está (depois da ativação dos públicos, também fora de Diretores e de Outros públicos). Diretores, as categorias de Outros públicos e os dois agrupados passam a decidir depois da ativação; Empregados, Executivos, Cedidos e Quadro próprio são só descrição. O próprio menu separa as opções que restringem das que só descrevem.') +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
        '<label class="auth-label" style="flex:1;min-width:140px">Modalidade (chip curto)<select id="eventoFormModalidadeLabel" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' +
          '<option value="">— usar padrão (Prática) —</option>' +
          '<option value="Prática">Prática</option>' +
          '<option value="Teórica">Teórica</option>' +
          '<option value="Mista">Mista</option>' +
        '</select></label>' +
        '<label class="auth-label" style="flex:2;min-width:220px">Modalidade (descrição)<input type="text" id="eventoFormModalidadeDesc" placeholder="dinâmicas, jogos e exercícios em grupo" autocomplete="off" /></label>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
        '<label class="auth-label" style="flex:1;min-width:140px">Participação (chip curto)<select id="eventoFormPublicoLabel" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' +
          '<option value="">— usar padrão (Opcional) —</option>' +
          '<option value="Opcional">Opcional</option>' +
          '<option value="Obrigatória">Obrigatória</option>' +
        '</select></label>' +
        '<label class="auth-label" style="flex:2;min-width:220px">Público-alvo (Quem participa)<select id="eventoFormPublicoDesc" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' +
          opcoesPublicoAlvo(_publicosAtivo) +
        '</select></label>' +
      '</div>' +
      '<p id="eventoFormErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none"></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-save-btn">' + (isEdit ? 'Salvar' : 'Criar evento') + '</button>' +
      '</div>';

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    ligarAjudas(box);
    var nomeInput         = box.querySelector('#eventoFormNome');
    var cargaInput        = box.querySelector('#eventoFormCarga');
    var percentualInput   = box.querySelector('#eventoFormPercentual');
    var missaoTituloInput = box.querySelector('#eventoFormMissaoTitulo');
    var missaoTextoInput  = box.querySelector('#eventoFormMissaoTexto');
    var topicosInput      = box.querySelector('#eventoFormTopicos');
    var esperaInput       = box.querySelector('#eventoFormEspera');
    var publicadoInput    = box.querySelector('#eventoFormPublicado');
    var restritoInput     = box.querySelector('#eventoFormRestritoDiretores');
    var dispensaCmflexInput = box.querySelector('#eventoFormDispensaCmflex');
    var vagasEventoInput = box.querySelector('#eventoFormVagas');
    var publicoRestritoInput = box.querySelector('#eventoFormPublicoRestrito');
    var visTodosInput    = box.querySelector('#eventoFormVisTodos');
    var visElegivelInput = box.querySelector('#eventoFormVisElegivel');
    var bloqueioLista     = box.querySelector('#eventoFormBloqueioLista');
    var umaTurmaInput     = box.querySelector('#eventoFormUmaTurma');
    var contarAntigo      = box.querySelector('#eventoFormContarAntigo');
    var formatoInput      = box.querySelector('#eventoFormFormato');
    var modalidadeLabelInput = box.querySelector('#eventoFormModalidadeLabel');
    var modalidadeDescInput  = box.querySelector('#eventoFormModalidadeDesc');
    var publicoLabelInput    = box.querySelector('#eventoFormPublicoLabel');
    var publicoDescInput     = box.querySelector('#eventoFormPublicoDesc');
    var itinerarioList    = box.querySelector('#eventoItinerarioList');
    var errEl             = box.querySelector('#eventoFormErr');

    nomeInput.value         = isEdit ? existing.nome : '';
    cargaInput.value        = isEdit ? existing.cargaHoraria : '20';
    percentualInput.value   = isEdit ? (existing.percentualMinimo || '75') : '75';
    missaoTituloInput.value = isEdit ? (existing.missaoTitulo || '') : '';
    missaoTextoInput.value  = isEdit ? (existing.missaoTexto || '') : '';
    topicosInput.value      = isEdit ? (existing.topicos || '') : '';
    /* Evento novo já nasce aceitando espera: é o comportamento que sempre
       valeu, e desmarcar é a decisão consciente. */
    esperaInput.checked     = isEdit ? existing.esperaAtiva !== false : true;
    publicadoInput.checked  = isEdit ? existing.publicado !== false : true;
    restritoInput.checked   = isEdit ? !!existing.restritoADiretores : false;
    if (_publicosAtivo === true && !restritoInput.checked) {
      var linhaDiretores = restritoInput.closest('.campo-com-ajuda');
      linhaDiretores.hidden = true; box.querySelector('#ajudaEvDiretores').hidden = true;
    }
    /* os OUTROS eventos, para marcar de quais a participação impede este (ausente = sem restrição) */
    var bloqueioAtual = (isEdit && existing.bloqueiaParticipantesDe) || {};
    montarListaDeEventos(bloqueioLista, 'evento-bloqueio-cb', bloqueioAtual, isEdit ? existing.key : '');
    /* uma turma por pessoa: a caixa e o grupo (os outros eventos que contam junto com este) */
    umaTurmaInput.checked = isEdit ? !!existing.umaTurmaPorPessoa : false;
    /* ausente = exige o CMFlex: evento antigo continua como sempre foi */
    dispensaCmflexInput.checked = isEdit ? !!existing.dispensaCmflex : false;
    vagasEventoInput.value = isEdit && existing.vagasPorTurma ? String(existing.vagasPorTurma) : '';
    /* "Contar turmas de outros eventos" saiu da tela: "Impedir nova participação" bloqueia as mesmas pessoas. O campo
       antigo (umaTurmaComEventos) continua valendo até a conversão (converter-contar-turmas.js) e não é gravado aqui —
       salvar não o apaga nem o muda. Enquanto existir, o formulário só avisa, para nada valer escondido. */
    var antigos = Object.keys((isEdit && existing.umaTurmaComEventos) || {}).filter(function (k) { return existing.umaTurmaComEventos[k] && k !== existing.key; });
    if (antigos.length) {
      contarAntigo.hidden = false;
      contarAntigo.textContent = 'Configuração anterior ainda guardada: com "Só uma turma por pessoa" ligada, quem tem turma em ' +
        antigos.map(function (k) { return eventoLabel(k); }).join(', ') + ' também não entra neste evento' +
        (existing.umaTurmaPorPessoa ? '' : ' (hoje sem efeito, porque a caixa está desligada)') + '. Ela passa para a lista acima na conversão; salvar não a apaga.';
    }
    /* Ausente = evento aberto: evento criado antes deste controle continua
       exatamente como sempre esteve, sem migração nenhuma. */
    publicoRestritoInput.checked = isEdit ? !!existing.publicoRestrito : false;
    /* evento novo, ou antigo sem o campo: "Somente para o público elegível" — é o que ele já faz na página Turmas */
    var visTodos = isEdit && existing.visibilidade === 'todos';
    visTodosInput.checked = visTodos;
    visElegivelInput.checked = !visTodos;
    formatoInput.value      = isEdit ? (existing.formato || 'presencial') : 'presencial';
    modalidadeLabelInput.value = isEdit ? (existing.modalidadeLabel || '') : '';
    modalidadeDescInput.value  = isEdit ? (existing.modalidadeDesc  || '') : '';
    publicoLabelInput.value    = isEdit ? (existing.publicoLabel    || '') : '';
    publicoDescInput.value     = isEdit ? (existing.publicoDesc     || '') : '';

    /* Renumera os rótulos "D1", "D2"... depois de qualquer adição/remoção —
       a ordem é só a posição na lista, sem arrastar/reordenar. */
    function renumerarDias() {
      itinerarioList.querySelectorAll('.evento-dia-num').forEach(function (el, i) {
        el.textContent = 'D' + (i + 1);
      });
    }
    function addDiaRow(value) {
      var row = document.createElement('div');
      row.className = 'evento-dia-row';
      row.style.cssText = 'display:flex;gap:8px;align-items:center;';
      row.innerHTML =
        '<span class="evento-dia-num" style="font-family:var(--font-mono);font-size:.8rem;color:var(--accent);min-width:24px">D1</span>' +
        '<input type="text" placeholder="Ex: O Despertar da Força" style="flex:1;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body)" />' +
        '<button type="button" class="btn btn--sm evento-dia-remove" style="padding:6px 10px">✕</button>';
      row.querySelector('input').value = value || '';
      row.querySelector('.evento-dia-remove').addEventListener('click', function () { row.remove(); renumerarDias(); });
      itinerarioList.appendChild(row);
      renumerarDias();
    }
    (isEdit && existing.itinerario && existing.itinerario.length ? existing.itinerario : []).forEach(function (d) { addDiaRow(d); });
    box.querySelector('#eventoAddDiaBtn').addEventListener('click', function () { addDiaRow(''); });

    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    box.querySelector('.admin-modal-save-btn').addEventListener('click', function () {
      var nome       = (nomeInput.value || '').trim();
      var carga      = (cargaInput.value || '').trim();
      var percentual = (percentualInput.value || '75').trim();
      var itinerario = Array.prototype.map.call(itinerarioList.querySelectorAll('input[type=text]'), function (i) { return i.value.trim(); })
        .filter(Boolean);
      errEl.style.display = 'none';
      if (!nome) { errEl.textContent = 'Dê um nome ao evento.'; errEl.style.display = ''; return; }
      if (!carga || isNaN(Number(carga)) || Number(carga) < 1) {
        errEl.textContent = 'Informe a carga horária (mín. 1 hora).'; errEl.style.display = ''; return;
      }
      if (!percentual || isNaN(Number(percentual)) || Number(percentual) < 1 || Number(percentual) > 100) {
        errEl.textContent = 'Frequência mínima deve ser entre 1 e 100%.'; errEl.style.display = ''; return;
      }
      var eventData = {
        nome: nome, cargaHoraria: carga, percentualMinimo: percentual,
        missaoTitulo: (missaoTituloInput.value || '').trim(),
        missaoTexto: (missaoTextoInput.value || '').trim(),
        topicos: (topicosInput.value || '').trim(),
        itinerario: itinerario,
        esperaAtiva: !!esperaInput.checked,
        publicado: !!publicadoInput.checked,
        restritoADiretores: !!restritoInput.checked,
        publicoRestrito: !!publicoRestritoInput.checked,
        bloqueiaParticipantesDe: (function () {
          var marcados = {};
          bloqueioLista.querySelectorAll('.evento-bloqueio-cb:checked').forEach(function (cb) { marcados[cb.value] = true; });
          return Object.keys(marcados).length ? marcados : null;
        })(),
        umaTurmaPorPessoa: !!umaTurmaInput.checked,
        dispensaCmflex: !!dispensaCmflexInput.checked,
        /* vazio = sem limite (null apaga o campo) */
        vagasPorTurma: (function () { var n = Math.floor(Number(vagasEventoInput.value)); return n >= 1 && n <= 999 ? n : null; })(),
        formato: formatoInput.value || 'presencial',
        modalidadeLabel: (modalidadeLabelInput.value || '').trim(),
        modalidadeDesc: (modalidadeDescInput.value || '').trim(),
        publicoLabel: (publicoLabelInput.value || '').trim(),
        publicoDesc: (publicoDescInput.value || '').trim()
      };
      /* a visibilidade só é gravada por escolha do admin: "Mostrar para todos", ou a troca de um valor já gravado.
         Evento sem o campo salvo em "Somente elegível" continua sem ele (ausente já é "elegível") — nada é escrito
         nos eventos existentes só por terem sido abertos e salvos por outro motivo. */
      if (visTodosInput.checked || (isEdit && existing.visibilidadeGravada)) eventData.visibilidade = visTodosInput.checked ? 'todos' : 'elegivel';
      if (isEdit) {
        firebase.database().ref('eventos/' + existing.key).update(eventData, function (err) {
          if (err) { errEl.textContent = 'Erro ao salvar. Tente novamente.'; errEl.style.display = ''; return; }
          closeModal();
          loadInterests();
        });
      } else {
        eventData.order = Date.now();
        eventData.createdAt = new Date().toISOString();
        firebase.database().ref('eventos').push().set(eventData, function (err) {
          if (err) { errEl.textContent = 'Erro ao criar. Tente novamente.'; errEl.style.display = ''; return; }
          closeModal();
          loadInterests();
        });
      }
    });
  }

  /* ---- Criar / Editar turma — modal com nome + datas dos encontros ---- */
  function openTurmaFormModal(existing, defaultEventoKey) {
    var isEdit = !!existing;
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';

    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:460px;width:90%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';
    var eventoOpts = '<option value="">— sem evento —</option>' +
      EVENTOS_LIST.map(function (ev) {
        return '<option value="' + esc(ev.key) + '">' + esc(ev.nome) + ' (' + ev.cargaHoraria + 'h)</option>';
      }).join('');

    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' + (isEdit ? 'Editar Turma' : 'Nova Turma') + '</h3>' +
      '<label class="auth-label">Evento<select id="turmaFormEvento" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' + eventoOpts + '</select></label>' +
      '<label class="auth-label">Nome da turma<input type="text" id="turmaFormLabel" placeholder="Ex: Turma 4 — Janeiro" autocomplete="off" /></label>' +
      /* grid + auto-fit em vez de flex:1: o input nativo type=time tem uma
         largura mínima que o flex não respeita, e num modal estreito (375px,
         a referência de celular) os dois lado a lado espremiam e vazavam do
         card. Com auto-fit, quando não cabem os dois lado a lado eles
         empilham sozinhos — sem depender de media query. */
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px">' +
        '<label class="auth-label">Início<input type="time" id="turmaFormHoraInicio" autocomplete="off" /></label>' +
        '<label class="auth-label">Término<input type="time" id="turmaFormHoraFim" autocomplete="off" /></label>' +
      '</div>' +
      '<label class="auth-label">Sala <span style="opacity:.6;font-weight:400">(opcional)</span><input type="text" id="turmaFormSala" placeholder="Ex: Sala de Treinamento GETHO" maxlength="120" autocomplete="off" /></label>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px">' +
        '<div class="campo-com-ajuda"><label class="auth-label">Vagas <span style="opacity:.6;font-weight:400">(vazio = igual ao evento)</span><input type="number" id="turmaFormVagas" min="1" max="999" step="1" placeholder="Ex: 20" autocomplete="off" /></label>' + ajudaBtn('ajudaTuVagas', 'Vagas') + '</div>' +
        '<label class="auth-label" id="turmaFormPublicoCargoBox">Público da turma<select id="turmaFormPublicoCargo" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' +
          '<option value="">Igual ao evento (padrão)</option><option value="gerentes">Só gerentes</option><option value="gerentesExecutivos">Só gerentes executivos</option>' +
          '<option value="gerentesNucleo">Só gerentes de núcleo</option><option value="tecnicos">Só técnicos</option>' +
        '</select></label>' +
      '</div>' +
      ajudaTexto('ajudaTuVagas', 'Vagas: vazio segue as "Vagas por turma" do evento; preenchido, vale só para esta turma. Interesse + inscrição contam. Lotada, o card não aceita interesse novo (quem já está continua podendo remover) e aqui no painel incluir alguém a mais pede um motivo.') +
      '<p id="turmaFormCargoAviso" role="alert" hidden style="font-size:.82rem;color:#ffb347;margin:-4px 0 0"></p>' +
      '<label class="auth-label" id="turmaFormCmflexBox">Link do CMFlex <span style="opacity:.6;font-weight:400">(opcional)</span><input type="url" id="turmaFormCmflex" placeholder="https://..." autocomplete="off" /></label>' +
      '<label class="auth-label">Resultado esperado da turma <span style="opacity:.6;font-weight:400">(opcional)</span><textarea id="turmaFormResultadoEsperado" rows="3" placeholder="O que se espera alcançar com esta turma?" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea></label>' +
      /* Duas opções explícitas em vez de uma caixa solta — o MESMO campo publicoRestrito e a MESMA lista
         (turmas-publico), sem dado novo nem migração: "Seguir as regras do evento" = desmarcado. */
      '<fieldset style="border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:6px">' +
        '<legend class="auth-label" style="padding:0;margin-bottom:6px;flex-direction:row;align-items:center;gap:6px">Lista de convidados da turma ' + ajudaBtn('ajudaTuLista', 'Lista de convidados da turma') + '</legend>' +
        ajudaTexto('ajudaTuLista', 'A turma segue o público-alvo do evento. ' +
          'A lista específica soma-se às regras do evento, nunca as substitui: quem o evento não admite continua de fora, mesmo na lista. ' +
          'O card não aparece para quem está fora da lista, e o painel recusa adicionar quem não está nela. ' +
          'Lista vazia = ninguém além do admin vê a turma. A lista se monta no menu ⋯ da turma, depois de salvar; ' +
          'mudar esta opção não remove ninguém da turma. ' +
          'Para incluir alguém fora do público, use a exceção do ADMIN (＋ Participante, Confirmar, Mover): fica registrada, com o motivo, e não muda a categoria da pessoa. ' +
          'As listas de e-mails do evento e da turma são restrições à parte, que se somam ao público.') +
        '<label class="admin-motivo-check" style="display:flex;gap:8px;align-items:flex-start">' +
          '<input type="radio" name="turmaFormPublicoModo" id="turmaFormPublicoEvento" style="margin-top:3px">' +
          '<span>Sem lista específica <span style="opacity:.65">(padrão)</span></span>' +
        '</label>' +
        '<label class="admin-motivo-check" style="display:flex;gap:8px;align-items:flex-start">' +
          '<input type="radio" name="turmaFormPublicoModo" id="turmaFormPublicoRestrito" style="margin-top:3px">' +
          '<span>Restringir a uma lista específica de e-mails</span>' +
        '</label>' +
      '</fieldset>' +
      '<div>' +
        '<span class="auth-label" style="display:block;margin-bottom:8px">Datas dos encontros</span>' +
        '<div id="turmaDatesList" style="display:flex;flex-direction:column;gap:8px;"></div>' +
        '<button type="button" class="btn btn--sm" id="turmaAddDateBtn" style="margin-top:8px">+ Adicionar data</button>' +
      '</div>' +
      '<p id="turmaFormErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none"></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-save-btn">' + (isEdit ? 'Salvar' : 'Criar turma') + '</button>' +
      '</div>';

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    ligarAjudas(box);  /* as mesmas ajudas ⓘ do formulário de evento */
    var eventoSel   = box.querySelector('#turmaFormEvento');
    var labelInput  = box.querySelector('#turmaFormLabel');
    var horaInicioInput = box.querySelector('#turmaFormHoraInicio');
    var horaFimInput    = box.querySelector('#turmaFormHoraFim');
    var salaInput   = box.querySelector('#turmaFormSala');
    var vagasInput  = box.querySelector('#turmaFormVagas');
    var cargoInput  = box.querySelector('#turmaFormPublicoCargo');
    var cmflexInput = box.querySelector('#turmaFormCmflex');
    var resultadoInput = box.querySelector('#turmaFormResultadoEsperado');
    var restritoInput  = box.querySelector('#turmaFormPublicoRestrito');
    var datesList   = box.querySelector('#turmaDatesList');
    var errEl       = box.querySelector('#turmaFormErr');

    eventoSel.value   = isEdit ? (existing.eventoKey || '') : (defaultEventoKey || '');
    labelInput.value  = isEdit ? existing.label : '';
    /* Ausente = 09:00–13:00: era o horário fixo do card antes deste campo
       existir, então turma antiga abre aqui já mostrando o valor que
       sempre esteve na tela, não um campo vazio. */
    horaInicioInput.value = isEdit ? (existing.horarioInicio || '09:00') : '09:00';
    horaFimInput.value    = isEdit ? (existing.horarioFim    || '13:00') : '13:00';
    /* Ausente = sem sala informada: turma criada antes deste campo continua como estava */
    salaInput.value   = isEdit ? (existing.sala || '') : '';
    /* Ausente = sem limite de vagas / público "Todos": turma antiga continua como estava */
    vagasInput.value  = isEdit && existing.vagas ? String(existing.vagas) : '';
    cargoInput.value  = isEdit ? (existing.publicoCargo || '') : '';
    /* A turma HERDA o público-alvo do evento. O seletor antigo ("Só gerentes"/"Só técnicos") só aparece numa turma que já
       tenha um valor próprio gravado — para continuar visível e poder voltar a "Igual ao evento"; nas outras (todas as
       reais, conferência de 03/11/2026) some, e salvar grava o mesmo de sempre (sem valor = igual ao evento). Para
       restringir a turma use a lista de e-mails dela; para incluir alguém fora do público, a exceção do ADMIN. */
    if (!cargoInput.value) box.querySelector('#turmaFormPublicoCargoBox').style.display = 'none';  /* .auth-label é display:flex: [hidden] não venceria */
    cmflexInput.value = isEdit ? (existing.cmflexLink || '') : '';
    /* evento que não exige o CMFlex: o campo some (o valor gravado, se houver, fica como está) */
    function mostrarCampoCmflex() { box.querySelector('#turmaFormCmflexBox').style.display = eventoDispensaCmflex(eventoSel.value) ? 'none' : ''; }  /* .auth-label é display:flex: [hidden] não venceria */
    eventoSel.addEventListener('change', mostrarCampoCmflex);
    mostrarCampoCmflex();
    resultadoInput.value = isEdit ? (existing.resultadoEsperado || '') : '';
    /* Ausente = turma aberta: turma criada antes deste controle continua
       exatamente como sempre esteve, sem migração nenhuma. */
    restritoInput.checked = isEdit ? !!existing.publicoRestrito : false;
    box.querySelector('#turmaFormPublicoEvento').checked = !restritoInput.checked;

    /* Aviso ao vivo: o "Público" da turma contradiz o "Quem participa" do evento escolhido (cargoEfetivo = 'conflito',
       turmas-util.js) → ninguém consegue entrar. Não impede salvar (a admin pode estar a meio de ajustar o evento);
       o card da turma no painel repete o aviso enquanto a contradição existir. */
    var cargoAviso = box.querySelector('#turmaFormCargoAviso');
    function avisarCargoContraditorio() {
      var ev = EVENTOS_LIST.filter(function (e) { return e.key === eventoSel.value; })[0];
      var conflito = window.faTurmasUtil.cargoEfetivo({ publicoCargo: cargoInput.value }, ev, _publicosAtivo) === 'conflito';
      cargoAviso.hidden = !conflito;
      cargoAviso.textContent = conflito
        ? '⚠ Contraditório: o evento é só para ' + window.faPublicosNucleo.definicao(window.faTurmasUtil.cargoDoEvento(ev, _publicosAtivo)).nome +
          ' e esta turma só para ' + window.faPublicosNucleo.definicao(cargoInput.value).nome +
          '. As regras se somam, então ninguém conseguiria entrar nesta turma. Escolha "Igual ao evento" ou ajuste o evento.'
        : '';
    }
    cargoInput.addEventListener('change', avisarCargoContraditorio);
    eventoSel.addEventListener('change', avisarCargoContraditorio);
    avisarCargoContraditorio();

    function addDateRow(value) {
      var row = document.createElement('div');
      row.className = 'turma-date-row';
      row.style.cssText = 'display:flex;gap:8px;align-items:center;';
      row.innerHTML =
        '<input type="date" style="flex:1;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body)" />' +
        '<button type="button" class="btn btn--sm turma-date-remove" style="padding:6px 10px">✕</button>';
      row.querySelector('input').value = value || '';
      row.querySelector('.turma-date-remove').addEventListener('click', function () { row.remove(); });
      datesList.appendChild(row);
    }

    if (isEdit && existing.dias.length) {
      existing.dias.forEach(function (d) { addDateRow(d); });
    } else {
      addDateRow('');
    }

    box.querySelector('#turmaAddDateBtn').addEventListener('click', function () { addDateRow(''); });

    /* fechar só se ainda está aberto: Esc/Cancelar durante o Salvar fechava duas vezes (removeChild de quem já saiu) */
    function closeModal() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    box.querySelector('.admin-modal-save-btn').addEventListener('click', function () {
      var label = (labelInput.value || '').trim();
      var horarioInicio = horaInicioInput.value || '';
      var horarioFim    = horaFimInput.value || '';
      var cmflexLink = (cmflexInput.value || '').trim();
      var dias = Array.prototype.map.call(datesList.querySelectorAll('input[type=date]'), function (i) { return i.value; })
        .filter(Boolean).sort();

      errEl.style.display = 'none';
      if (!label) { errEl.textContent = 'Dê um nome pra turma.'; errEl.style.display = ''; return; }
      if (!dias.length) { errEl.textContent = 'Adicione pelo menos uma data.'; errEl.style.display = ''; return; }
      if (!horarioInicio || !horarioFim) { errEl.textContent = 'Preencha o horário de início e término.'; errEl.style.display = ''; return; }
      if (horarioFim <= horarioInicio) { errEl.textContent = 'O término precisa ser depois do início.'; errEl.style.display = ''; return; }
      var vagasTxt = (vagasInput.value || '').trim();
      var vagas = vagasTxt ? Number(vagasTxt) : null;
      if (vagasTxt && !(vagas >= 1 && vagas <= 999 && Math.floor(vagas) === vagas)) { errEl.textContent = 'Vagas: um número inteiro de 1 a 999, ou vazio para sem limite.'; errEl.style.display = ''; return; }

      var resultadoEsperado = (resultadoInput.value || '').trim();
      var data = { label: label, dias: dias, horarioInicio: horarioInicio, horarioFim: horarioFim, sala: (salaInput.value || '').trim(), cmflexLink: cmflexLink, resultadoEsperado: resultadoEsperado, eventoKey: eventoSel.value || '', publicoRestrito: !!restritoInput.checked, vagas: vagas, publicoCargo: cargoInput.value || null };
      if (isEdit) {
        firebase.database().ref('turmas/' + existing.key).update(data, function (err) {
          if (err) { errEl.textContent = 'Erro ao salvar. Tente novamente.'; errEl.style.display = ''; return; }
          closeModal();
          loadInterests();
        });
      } else {
        data.order = Date.now();
        data.createdAt = new Date().toISOString();
        firebase.database().ref('turmas').push().set(data, function (err) {
          if (err) { errEl.textContent = 'Erro ao criar. Tente novamente.'; errEl.style.display = ''; return; }
          closeModal();
          loadInterests();
        });
      }
    });
  }

  /* ---- Excluir turma — apaga a turma e todos os dados ligados a ela ---- */
  function deleteTurma(t, active, removed) {
    var msg = 'Excluir a turma "' + t.label + '"?\n\nIsso apaga permanentemente a turma e todos os dados ligados a ela';
    if (active.length || removed.length) {
      msg += ' — incluindo ' + active.length + ' participante' + (active.length !== 1 ? 's' : '') + ' ativo' + (active.length !== 1 ? 's' : '') +
        (removed.length ? ' e ' + removed.length + ' removido' + (removed.length !== 1 ? 's' : '') : '') + ', presenças e histórico';
    }
    msg += '.\n\nEssa ação não pode ser desfeita.';
    adminConfirm(msg, function () {
      var updates = {};
      updates['turmas/' + t.key] = null;
      updates['turmas-interesse/' + t.key] = null;
      updates['turmas-config/' + t.key] = null;
      updates['turmas-checkin/' + t.key] = null;
      updates['turmas-interesse-log/' + t.key] = null;
      updates['turmas-equipe/' + t.key] = null;
      updates['turmas-roteiro/' + t.key] = null;
      /* Sem isto, os sorteios da turma ficavam órfãos: a aba Sorteios lê
         turmas-sorteio inteiro e, sem a turma na lista, rotula a linha com a
         chave crua sob "(sem evento)" — um fantasma para sempre, porque o
         "Limpar histórico" mora no card da turma que acabou de ser apagada. */
      updates['turmas-sorteio/' + t.key] = null;
      updates['turmas-publico/' + t.key] = null;
      firebase.database().ref().update(updates, function (err) {
        if (err) { adminAlert('Erro ao excluir. Tente novamente.'); return; }
        loadInterests();
      });
    });
  }

  /* ---- Público restrito de uma turma OU de um evento ---------------------
     A lista mora em turmas-publico/<turma>/<chave do e-mail> ou em
     eventos-publico/<evento>/<chave do e-mail> e é a fonte da verdade de quem
     pode estar ali. A do evento vale para todas as turmas dele, e é o caminho
     para abrir um evento só a um público predefinido sem repetir a mesma
     lista em cada turma nova; as duas se somam quando as duas existem.
     Só admin escreve (ver database.rules.json) — diferente de turmas-interesse, que qualquer pessoa
     logada pode escrever, então esta lista é a parte do mecanismo que o banco
     de fato protege.

     Só entra quem já tem cadastro no site: sem cadastro a pessoa não
     consegue entrar para ver a turma, então convidar um e-mail solto criaria
     uma linha que nunca vira participante. Mesma busca do "＋ Participante".

     Remover daqui NÃO remove da turma. São duas decisões: a lista diz quem
     PODE, a turma diz quem ESTÁ. Quem sobra numa e não na outra aparece no
     aviso do card, com nome — em vez de o sistema decidir sozinho. */
  function openPublicoModal(alvo) {
    var ehEvento = alvo.tipo === 'evento';
    /* Um modal só para as duas listas: mudam o nó, o alcance e as palavras —
       a mecânica (quem já está, quem entra, quem sai) é a mesma, e duas
       cópias dela é que fariam as duas restrições divergirem com o tempo. */
    var noPath   = ehEvento ? 'eventos-publico/' : 'turmas-publico/';
    var oQue     = ehEvento ? 'evento' : 'turma';
    /* "o turma" — o artigo tem de acompanhar a palavra que varia. */
    var oAQue    = ehEvento ? 'o evento' : 'a turma';
    /* O que acabou de ser gravado vale na hora, não só depois que a aba
       inteira recarregar. _publicoPorTurma/_publicoPorEvento só eram
       reescritos por loadInterests(), e é dele que "＋ Participante" e
       barradoPeloPublico tiram a resposta: no 4G da sala, entre fechar este
       modal e a releitura terminar, a pessoa recém-incluída continuava
       invisível na busca — a admin concluía que a inclusão não pegou e
       repetia tudo. Escrita bem-sucedida atualiza o cache aqui mesmo; a
       releitura depois só confirma. */
    function sincronizarCache(eKey, registro) {
      var cache = ehEvento ? _publicoPorEvento : _publicoPorTurma;
      if (registro) {
        if (!cache[alvo.key]) cache[alvo.key] = {};
        cache[alvo.key][eKey] = registro;
      } else if (cache[alvo.key]) {
        delete cache[alvo.key][eKey];
      }
    }
    var alcance  = ehEvento
      ? 'Só quem está nesta lista vê o evento no site — em todas as turmas dele — pode manifestar ' +
        'interesse, entrar na lista de espera e ser adicionada por você.'
      : 'Só quem está nesta lista vê a turma no site, pode manifestar interesse e pode ser ' +
        'adicionada por você.';
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:560px;width:92%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';
    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' +
        '&#x1F465; Público restrito ' + (ehEvento ? 'do evento' : 'da turma') + ' &mdash; ' + esc(alvo.label) + '</h3>' +
      '<p style="font-size:.82rem;color:var(--ink-3);margin:0;line-height:1.6">' +
        alcance + ' Remover daqui não remove ninguém da turma.</p>' +
      '<div id="pubBody"><div class="loading-bloco"><p class="loading-msg">Carregando…</p></div></div>' +
      '<div style="display:flex;justify-content:flex-end"><button class="btn admin-modal-cancel-btn">Fechar</button></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    /* Fechar redesenha a aba: o selo do cabeçalho conta quantas pessoas estão
       na lista, e o aviso de divergência depende dela. */
    function closeModal() { document.body.removeChild(overlay); loadInterests(); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    var body = box.querySelector('#pubBody');

    function reload() {
      Promise.all([
        firebase.database().ref(noPath + alvo.key).once('value'),
        firebase.database().ref('fa-users').once('value'),
        /* Na turma basta o nó dela. No evento a pergunta é outra — "está em
           ALGUMA turma deste evento?" — e a resposta se monta juntando os
           nós das turmas dele. */
        ehEvento
          ? firebase.database().ref('turmas-interesse').once('value')
          : firebase.database().ref('turmas-interesse/' + alvo.key).once('value')
      ]).then(function (snaps) {
        var interesse = snaps[2].val() || {};
        if (ehEvento) {
          var doEvento = {};
          TURMAS_LIST.forEach(function (t) {
            if (t.eventoKey !== alvo.key) return;
            var reg = interesse[t.key] || {};
            Object.keys(reg).forEach(function (k) {
              /* Uma pessoa não pode estar inscrita em duas turmas do mesmo
                 evento, mas PODE ter saído de uma e estar noutra: o registro
                 ativo é que vale, senão o removido apagaria o bom. */
              if (!doEvento[k] || (doEvento[k].removed && !reg[k].removed)) doEvento[k] = reg[k];
            });
          });
          interesse = doEvento;
        }
        render(snaps[0].val() || {}, snaps[1].val() || {}, interesse);
      }).catch(function () {
        body.innerHTML = '<p class="admin-empty">Não foi possível carregar a lista. Feche e abra de novo.</p>';
      });
    }

    function render(lista, users, interesse) {
      body.innerHTML = '';
      var chaves = Object.keys(lista);

      /* ── Quem já está na lista ── */
      if (!chaves.length) {
        body.insertAdjacentHTML('beforeend',
          '<p class="admin-empty">Ninguém na lista ainda. Enquanto estiver vazia, ' +
          oAQue + ' não aparece para pessoa nenhuma no site &mdash; só para você, no painel.</p>');
      } else {
        var wrap = document.createElement('div');
        wrap.className = 'table-scroll-wrap';
        var linhas = chaves.map(function (k) { return Object.assign({ _key: k }, lista[k]); })
          .sort(cmpNome)
          .map(function (pp) {
            var reg = interesse[pp._key];
            var naTurma = reg && !reg.removed
              ? (inscricaoValida(reg)
                  ? '<span class="destino-badge destino-turma">Inscrita</span>'
                  : '<span class="destino-badge">Interessada</span>')
              : '<span style="color:var(--ink-3)">—</span>';
            /* Só se afirma o que está gravado: linha antiga sem quem incluiu
               não ganha uma autoria inventada. */
            var quem = pp.addedByName ? '<span class="removido-por">por ' + esc(pp.addedByName) + '</span>' : '';
            /* nome, e-mail e "Remover" na MESMA célula: no celular a tabela rola para o lado, e a ação na última coluna
               ficava longe do nome — dava para remover a pessoa errada */
            return '<tr><td class="pub-pessoa"><div class="pub-pessoa-linha"><span class="pub-pessoa-id"><strong>' + esc(pp.name || '—') + '</strong>' +
                '<span class="pub-pessoa-email">' + esc(pp.email || '—') + '</span></span>' +
              '<button class="btn btn--sm pub-del-btn" data-ekey="' + esc(pp._key) +
                '" data-name="' + esc(pp.name || pp.email || '') + '" data-email="' + esc(pp.email || '') +
                '" aria-label="' + esc('Remover ' + (pp.name || pp.email || '') + ' (' + (pp.email || '') + ')') +
                '" style="padding:4px 9px;font-size:.72rem;border-color:rgba(255,80,80,.5);color:#ff8080">Remover</button></div></td>' +
              '<td>' + esc(pp.area || '—') + '</td><td>' + naTurma + '</td>' +
              '<td>' + (pp.date ? fmtDate(pp.date) : '—') + quem + '</td></tr>';
          }).join('');
        wrap.innerHTML = '<table class="admin-table"><thead><tr>' +
          '<th>Pessoa</th><th>Área</th><th>' + (ehEvento ? 'Em alguma turma' : 'Na turma') + '</th><th>Incluída em</th>' +
          '</tr></thead><tbody>' + linhas + '</tbody></table>';
        body.appendChild(wrap);
        wrap.addEventListener('click', function (e) {
          var b = e.target.closest('.pub-del-btn');
          if (!b) return;
          var reg = interesse[b.dataset.ekey];
          var extra = (reg && !reg.removed)
            ? '\n\nAtenção: ela está ' + (ehEvento ? 'numa turma deste evento' : 'NA TURMA') + ' agora. ' +
              'Remover da lista não a remove da turma — ' +
              'ela continua participando, e o card vai passar a avisar que está lá sem estar na lista.'
            : '';
          adminConfirm('Remover ' + b.dataset.name + (b.dataset.email ? ' (' + b.dataset.email + ')' : '') + ' do público restrito de "' + alvo.label + '"?' + extra,
            function () {
              firebase.database().ref(noPath + alvo.key + '/' + b.dataset.ekey).remove(function (err) {
                if (err) { adminAlert('Erro ao remover. Tente novamente.'); return; }
                sincronizarCache(b.dataset.ekey, null);
                reload();
              });
            });
        });
      }

      /* ── Matricular de uma vez quem está na lista e ainda não está na turma ──
         A lista diz quem PODE, a turma diz quem ESTÁ, e uma não vira a outra
         sozinha — isso é de propósito. Mas montar uma turma fechada é quase
         sempre "são estas pessoas", e sem isto cada uma exige um "＋
         Participante" inteiro: buscar, escolher o status, adicionar, repetir.
         Com 12 na lista viram 12 formulários. Continua sendo decisão da
         admin: o botão só faz de uma vez o que ela faria N vezes, passando
         pelas MESMAS recusas (ver skill criterio-de-estado). */
      if (!ehEvento) {
        var foraDaTurma = chaves.filter(function (k) {
          var reg = interesse[k];
          return !reg || reg.removed;
        });
        if (foraDaTurma.length) {
          var bulkWrap = document.createElement('div');
          bulkWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:flex-start;margin-top:4px';
          var bulkBtn = document.createElement('button');
          bulkBtn.type = 'button';
          bulkBtn.className = 'btn btn--sm';
          bulkBtn.style.cssText = 'padding:8px 14px;font-size:.75rem;border-color:rgba(138,127,255,.5);color:#a99dff';
          bulkBtn.textContent = '＋ Adicionar à turma as ' + foraDaTurma.length +
            (foraDaTurma.length > 1 ? ' que ainda não estão' : ' que ainda não está');
          var bulkHint = document.createElement('p');
          bulkHint.style.cssText = 'font-size:.78rem;color:var(--ink-3);margin:0';
          bulkHint.textContent = 'Entram como Inscritas, com você como quem confirmou — o mesmo que "＋ Participante" faria uma por uma.';
          bulkWrap.appendChild(bulkBtn);
          bulkWrap.appendChild(bulkHint);
          body.appendChild(bulkWrap);
          bulkBtn.addEventListener('click', function () { matricularNaTurma(foraDaTurma, lista); });
        }
      }

      /* ── Incluir pessoa ── */
      var addWrap = document.createElement('div');
      addWrap.style.cssText = 'margin-top:4px';
      addWrap.innerHTML =
        '<label class="auth-label" style="margin:0">Incluir pessoa' +
          '<input type="text" id="pubSearch" placeholder="Buscar por nome ou e-mail…" autocomplete="off" />' +
        '</label>' +
        '<ul id="pubResults" style="margin:4px 0 0;padding:0;list-style:none;max-height:180px;overflow-y:auto;' +
          'border:1px solid var(--line-strong);border-radius:6px;background:var(--panel-2);display:none"></ul>' +
        '<p style="font-size:.78rem;color:var(--ink-3);margin:6px 0 0">' +
          'Aparecem só pessoas já cadastradas no site: sem cadastro ninguém consegue entrar para ver ' + oAQue + '.</p>';
      body.appendChild(addWrap);

      var candidatos = Object.values(users).filter(function (u) {
        return u.email && u.name && !lista[emailKey(u.email)];
      });
      var searchInput = addWrap.querySelector('#pubSearch');
      var resultsList = addWrap.querySelector('#pubResults');

      searchInput.addEventListener('input', function () {
        var q = searchInput.value.trim().toLowerCase();
        if (!q) { resultsList.style.display = 'none'; return; }
        var matches = candidatos.filter(function (u) {
          return u.name.toLowerCase().indexOf(q) !== -1 || u.email.toLowerCase().indexOf(q) !== -1;
        }).slice(0, 8);
        resultsList.innerHTML = '';
        if (!matches.length) {
          var li0 = document.createElement('li');
          li0.style.cssText = 'padding:10px 14px;font-size:.83rem;color:var(--ink-3)';
          li0.textContent = 'Nenhum cadastro encontrado fora da lista.';
          resultsList.appendChild(li0);
        } else {
          matches.forEach(function (u) {
            var li = document.createElement('li');
            li.style.cssText = 'padding:9px 14px;font-size:.83rem;cursor:pointer;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:2px';
            li.innerHTML = '<span style="color:var(--ink);font-weight:600">' + esc(u.name) + '</span>' +
              '<span style="color:var(--ink-3);font-size:.78rem">' + esc(u.email) + ' · ' + esc(u.area || '—') + '</span>';
            li.addEventListener('click', function () { incluir(u); });
            resultsList.appendChild(li);
          });
        }
        resultsList.style.display = '';
      });

      function incluir(u) {
        var sess = window.faAuth && window.faAuth.getSession();
        var eKey = emailKey(u.email);
        var registro = {
          name: window.faTurmasUtil.nomePessoa(u.name), email: u.email.toLowerCase(), area: u.area || '',
          date: new Date().toISOString(),
          addedBy: sess ? sess.email : null,
          addedByName: sess ? (sess.name || sess.email) : null
        };
        firebase.database().ref(noPath + alvo.key + '/' + eKey).set(registro, function (err) {
          if (err) { adminAlert('Erro ao incluir. Tente novamente.'); return; }
          sincronizarCache(eKey, registro);
          searchInput.value = '';
          resultsList.style.display = 'none';
          reload();
        });
      }
    }

    /* Porta nova para o estado "inscrita" — a quarta, ao lado de Confirmar,
       "＋ Participante" e a movimentação para uma turma. Por isso repete as exigências
       das outras, e não um atalho por ser em massa:
         · sem sessão de admin não grava (registro pela metade é pior);
         · barradoPeloPublico pessoa por pessoa — estar na lista DA TURMA não
           basta quando o EVENTO também é restrito, e a lista pode ter mudado
           noutra aba com este modal aberto;
         · exclusividade de turma (checkOutrasTurmas), removendo a inscrição
           anterior como o "＋ Participante" faz;
         · registro montado por registroInscricaoAdmin, com os dois campos.
       Uma escrita multi-caminho só: ou entra todo mundo, ou não entra
       ninguém — meia turma gravada seria pior que o erro. */
    function matricularNaTurma(eKeys, lista) {
      var sess = window.faAuth && window.faAuth.getSession();
      if (!sess) {
        adminAlert('Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo.\n\nNada foi gravado.');
        return;
      }

      /* a porta única do painel, pessoa por pessoa (sem pedir nada ainda): quem passa, quem as regras barram e por quê */
      var avaliados = [], pend = eKeys.length;
      eKeys.forEach(function (k) {
        var p = lista[k] || {};
        avaliarEntradaAdmin(alvo.key, k, p.name || p.email || k, { semVagas: true }, function (a) {
          avaliados.push({ k: k, nome: p.name || p.email || k, a: a });
          if (--pend === 0) decidirLote();
        });
      });
      function decidirLote() {
        var erros = avaliados.filter(function (x) { return x.a.erro; });
        if (erros.length) {
          adminAlert('Não consegui verificar as regras da turma para:\n' + erros.map(function (x) { return x.nome; }).join('\n') +
            '\n\nRecarregue a página e tente de novo. Nada foi gravado.');
          return;
        }
        var barrados = avaliados.filter(function (x) { return x.a.bloqueios.length; });
        var livres = avaliados.filter(function (x) { return !x.a.bloqueios.length; });
        if (!barrados.length) { conferirVagasLote(livres.map(function (x) { return { k: x.k, excecao: null }; }), []); return; }
        pedirExcecaoAdmin(barrados.length + (barrados.length > 1 ? ' pessoas não podem' : ' pessoa não pode') + ' entrar em "' + alvo.label + '" pelas regras:',
          barrados.map(function (x) { return x.nome + ' — ' + x.a.bloqueios.map(function (b) { return ROTULO_REGRA_EXCECAO[b.regra] || b.regra; }).join('; '); }),
          function (motivo) {
            if (!motivo) { /* só quem pode */
              if (!livres.length) { adminAlert('Ninguém desta lista pode entrar na turma sem exceção. Nada foi gravado.'); return; }
              conferirVagasLote(livres.map(function (x) { return { k: x.k, excecao: null }; }), barrados);
              return;
            }
            conferirVagasLote(livres.map(function (x) { return { k: x.k, excecao: null }; }).concat(barrados.map(function (x) {
              return { k: x.k, excecao: montarExcecaoAdmin(x.a.bloqueios.map(function (b) { return b.regra; }), motivo, sess, alvo.key) };
            })), []);
          },
          { soQuemPode: livres.length ? 'Incluir só quem pode (' + livres.length + ')' : '' });
      }
      /* vagas: a turma com limite pede o motivo de sempre (acimaDasVagas) se o lote passar dele */
      function conferirVagasLote(entram, deFora) {
        var t = TURMAS_LIST.filter(function (x) { return x.key === alvo.key; })[0] || {};
        var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0] || {};
        var vagas = window.faTurmasUtil.vagasEfetivas({ vagas: t.vagas }, { vagasPorTurma: ev.vagasPorTurma });
        if (!vagas) { gravarLote(entram, deFora, null); return; }
        firebase.database().ref('turmas-interesse/' + alvo.key).once('value', function (snapT) {
          var atuais = snapT.val() || {}, chaves = entram.map(function (x) { return x.k; });
          var ocupadas = Object.keys(atuais).filter(function (k) { var v = atuais[k]; return chaves.indexOf(k) === -1 && v && !v.removed && v.status !== 'removido'; }).length;
          if (ocupadas + entram.length <= vagas) { gravarLote(entram, deFora, null); return; }
          pedirMotivoAcimaDasVagas({ vagas: vagas, ocupadas: ocupadas, mensagem: 'A turma tem ' + vagas + ' vagas e ' + ocupadas + ' ocupadas; incluir ' + entram.length +
            (entram.length > 1 ? ' pessoas' : ' pessoa') + ' passa do limite. Para incluir mesmo assim, escreva o motivo.' }, sess, function (acima) { gravarLote(entram, deFora, acima); });
        }, function () { adminAlert('Não consegui ler as vagas da turma agora. Recarregue a página e tente de novo. Nada foi gravado.'); });
      }
      function gravarLote(entram, deFora, acimaDasVagas) {
      var podem = entram.map(function (x) { return x.k; });
      /* as filas de espera de quem entra vêm na mesma pergunta, pessoa por pessoa (lerFilasDe) */
      lerFilasDe(podem, function (filas) {
      lerNaoVaiFazer(alvo.key, podem, function (naoVai) {
      var nomeNoLote = function (k) { var p = lista[k] || {}; return p.name || p.email || k; };
      checkOutrasTurmas(alvo.key, podem, function (overlaps) {
        var msg = 'Adicionar ' + podem.length + (podem.length > 1 ? ' pessoas' : ' pessoa') +
          ' à turma "' + alvo.label + '" como INSCRITAS?\n\n' +
          'Elas passam a ter acesso a Conteúdos e Treinamento, como se você tivesse confirmado uma por uma.';
        var comExcecao = entram.filter(function (x) { return x.excecao; }).length;
        if (comExcecao) msg += '\n\n' + comExcecao + (comExcecao > 1 ? ' delas entram' : ' delas entra') + ' como exceção, com o motivo registrado.';
        if (deFora.length) {
          msg += '\n\nFicam de fora, pelas regras da turma:\n' + deFora.map(function (x) { return x.nome; }).join('\n');
        }
        if (overlaps.length) {
          msg += '\n\nJá inscritas em outra turma — essa inscrição anterior será removida, porque ninguém fica em duas:\n' +
            overlaps.map(function (o) { return '• ' + o.name + ' — ' + turmaLabel(o.turma); }).join('\n');
        }
        msg += avisoNaoVaiFazer(naoVai, nomeNoLote);
        adminConfirm(msg, function (caixa) {
          var now = new Date().toISOString();
          var updates = {};
          retirarNaoVaiFazer(updates, naoVai, alvo.key, sess, nomeNoLote);
          entram.forEach(function (x) {
            var registro = registroInscricaoAdmin(lista[x.k] || {}, 'inscrito', sess, now);
            if (x.excecao) registro.excecaoAdmin = x.excecao;
            if (acimaDasVagas) registro.acimaDasVagas = acimaDasVagas;
            updates['turmas-interesse/' + alvo.key + '/' + x.k] = registro;
          });
          overlaps.forEach(function (o) {
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removed'] = true;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedDate'] = now;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedReason'] = 'Inscrita automaticamente na turma "' + turmaLabel(alvo.key) + '"';
          });
          saidaDasFilas(updates, filasMarcadas(caixa, filas), alvo.key, 'inscrito', sess, now);
          firebase.database().ref().update(updates, function (err) {
            if (err) { adminAlert('Erro ao adicionar à turma. Nada foi gravado — tente novamente.'); return; }
            reload();
          });
        }, null, blocoFilasHtml(filas, alvo.key, true));
      });
      });
      });
      }
    }

    reload();
  }

  /* ---- Equipe de facilitação de uma turma ----
     Cadastro de facilitador (fa-facilitadores) é global; participação
     numa turma é outra coisa (turmas-equipe) — a mesma pessoa pode ser
     responsável numa turma, apoio em outra e não participar de uma
     terceira. Regra de ouro: no máximo 1 responsável ativo por turma,
     garantida aqui e em faRoteiro.definirResponsavel (troca atômica dos
     dois lugares que apontam pro responsável: turmas/<key>/
     responsavelFacilitadorKey e o papel na própria linha da equipe). */
  function openEquipeModal(turma) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:560px;width:92%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';
    box.innerHTML = '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">Equipe de facilitação — ' + esc(turma.label) + '</h3><div id="equipeBody"><div class="loading-bloco"><p class="loading-msg">Carregando…</p></div></div>' +
      '<div style="display:flex;justify-content:flex-end"><button class="btn admin-modal-cancel-btn">Fechar</button></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    var body = box.querySelector('#equipeBody');

    function reload() {
      Promise.all([
        new Promise(function (res) { window.faRoteiro.carregarEquipeTurma(turma.key, function (err, l) { res(l || []); }); }),
        firebase.database().ref('fa-facilitadores').once('value')
      ]).then(function (r) {
        var equipe = r[0];
        var todos = Object.keys(r[1].val() || {}).map(function (k) { return Object.assign({ key: k }, r[1].val()[k]); })
          .filter(function (f) { return f.ativo !== false; });
        desenhar(equipe, todos);
      });
    }

    function desenhar(equipe, todosFacilitadores) {
      var responsavel = equipe.filter(function (f) { return f.papel === 'responsavel'; })[0];
      var outros = equipe.filter(function (f) { return f.papel !== 'responsavel'; });
      var jaNaEquipeKeys = equipe.map(function (f) { return f.key; });
      var disponiveis = todosFacilitadores.filter(function (f) { return jaNaEquipeKeys.indexOf(emailKey(f.email)) === -1; });

      body.innerHTML =
        '<h4 style="margin:0">Responsável pela turma</h4>' +
        (responsavel
          ? '<p style="margin:4px 0"><span style="color:var(--gold)">⭐ ' + esc(responsavel.name) + '</span> <button class="btn btn--sm eq-remover" data-key="' + esc(responsavel.key) + '" data-resp="1" style="margin-left:8px;padding:3px 9px;font-size:.7rem;border-color:rgba(255,80,80,.5);color:#ff8080">Remover</button></p>'
          : '<p class="admin-empty" style="margin:4px 0">Nenhum responsável definido ainda.</p>') +
        '<h4 style="margin:18px 0 0">Outros facilitadores</h4>' +
        (outros.length
          ? '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">' + outros.map(function (f) {
              return '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--panel-2);border-radius:6px">' +
                '<span style="flex:1;color:var(--ink)">' + esc(f.name) + '</span>' +
                '<button class="btn btn--sm eq-tornar-resp" data-key="' + esc(f.key) + '" data-name="' + esc(f.name) + '" style="padding:3px 9px;font-size:.7rem">Tornar responsável</button>' +
                '<button class="btn btn--sm eq-remover" data-key="' + esc(f.key) + '" style="padding:3px 9px;font-size:.7rem;border-color:rgba(255,80,80,.5);color:#ff8080">Remover</button>' +
              '</div>';
            }).join('') + '</div>'
          : '<p class="admin-empty" style="margin:6px 0 0">Nenhum.</p>') +
        '<h4 style="margin:18px 0 0">+ Adicionar facilitador</h4>' +
        (disponiveis.length
          ? '<div style="display:flex;flex-direction:column;gap:10px;margin-top:6px">' +
              '<select id="eqAddSel" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink)">' +
                disponiveis.map(function (f) { return '<option value="' + esc(emailKey(f.email)) + '">' + esc(f.name) + '</option>'; }).join('') +
              '</select>' +
              '<div style="display:flex;gap:16px">' +
                '<label style="display:flex;align-items:center;gap:6px;font-size:.85rem;color:var(--ink-2)"><input type="radio" name="eqPapel" value="facilitador" checked /> Facilitador</label>' +
                '<label style="display:flex;align-items:center;gap:6px;font-size:.85rem;color:var(--ink-2)"><input type="radio" name="eqPapel" value="responsavel" /> Responsável</label>' +
              '</div>' +
              '<button class="btn btn--primary" id="eqAddBtn" style="align-self:flex-start">Adicionar</button>' +
            '</div>'
          : '<p class="admin-empty" style="margin:6px 0 0">Todos os facilitadores ativos já estão nesta turma. Cadastre mais na aba Facilitadores.</p>');

      body.querySelectorAll('.eq-remover').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.dataset.key, eraResp = !!btn.dataset.resp;
          var pessoa = equipe.filter(function (f) { return f.key === key; })[0];
          adminConfirm('Remover ' + (pessoa ? pessoa.name : '') + ' da equipe desta turma? O cadastro dela como facilitadora continua intacto.', function () {
            window.faRoteiro.removerDaEquipe(turma.key, key, eraResp, function () { reload(); loadFacilitadores(); });
          });
        });
      });
      body.querySelectorAll('.eq-tornar-resp').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var novo = todosFacilitadores.filter(function (f) { return emailKey(f.email) === btn.dataset.key; })[0] || outros.filter(function (f) { return f.key === btn.dataset.key; })[0];
          var candidato = { key: btn.dataset.key, email: novo.email, name: novo.name };
          function trocar() { window.faRoteiro.definirResponsavel(turma.key, candidato, responsavel ? responsavel.key : null, function () { reload(); loadFacilitadores(); }); }
          if (responsavel) {
            adminConfirm('Esta turma já possui ' + responsavel.name + ' como facilitador responsável.\nDeseja substituir por ' + candidato.name + '?', trocar);
          } else trocar();
        });
      });
      var addSel = body.querySelector('#eqAddSel'), addBtn = body.querySelector('#eqAddBtn');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          var facEmail = addSel.value;
          var fac = disponiveis.filter(function (f) { return emailKey(f.email) === facEmail; })[0];
          var papel = body.querySelector('input[name="eqPapel"]:checked').value;
          var candidato = { key: emailKey(fac.email), email: fac.email, name: fac.name };
          if (papel === 'responsavel') {
            function trocar() { window.faRoteiro.definirResponsavel(turma.key, candidato, responsavel ? responsavel.key : null, function () { reload(); loadFacilitadores(); }); }
            if (responsavel) adminConfirm('Esta turma já possui ' + responsavel.name + ' como facilitador responsável.\nDeseja substituir por ' + candidato.name + '?', trocar);
            else trocar();
          } else {
            window.faRoteiro.adicionarFacilitadorApoio(turma.key, candidato, function () { reload(); loadFacilitadores(); });
          }
        });
      }
    }

    reload();
  }

  /* ---- Roteiro-base de um evento ---- */
  function openRoteiroEventoModal(evento) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:880px;width:94%;padding:28px;display:flex;flex-direction:column;gap:12px;max-height:90vh;overflow:auto';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<h3 style="font-size:1.05rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">Roteiro de Facilitação — ' + esc(evento.nome) + '</h3>' +
        '<button class="btn btn--sm rt-fechar">Fechar</button></div>' +
      '<p class="admin-empty" style="margin:0">Roteiro-base do evento: toda turma criada aqui herda este roteiro e pode personalizá-lo sem afetar as demais (aba "Roteiro da turma", dentro de cada turma).</p>' +
      '<div id="rtEventoBody"><div class="loading-bloco"><p class="loading-msg">Carregando…</p></div></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.rt-fechar').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });
    window.faRoteiro.renderRoteiroBaseEditor(box.querySelector('#rtEventoBody'), evento.key);
  }

  /* ---- Roteiro efetivo de uma turma (base + personalização) ---- */
  function openRoteiroTurmaModal(turma) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:920px;width:94%;padding:28px;display:flex;flex-direction:column;gap:12px;max-height:90vh;overflow:auto';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<h3 style="font-size:1.05rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">Roteiro da turma — ' + esc(turma.label) + '</h3>' +
        '<button class="btn btn--sm rt-fechar">Fechar</button></div>' +
      '<div id="rtTurmaBody"><div class="loading-bloco"><p class="loading-msg">Carregando…</p></div></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.rt-fechar').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    window.faRoteiro.carregarEquipeTurma(turma.key, function (err, equipe) {
      window.faRoteiro.renderRoteiroTurma(box.querySelector('#rtTurmaBody'), turma, { editable: true, equipe: equipe || [] });
    });
  }

  /* ---- Finalizar / Reabrir turma ---- */

  /* Verifica se algum dos candidatos a inscrito também está interessado (não removido)
     em outra turma — precisa saber ANTES de finalizar, para avisar o admin */
  /* Só existe conflito de verdade quando a pessoa já é Inscrita em outra
     turma — interesse (status "interessado") em quantas turmas quiser não é
     problema, então não entra aqui. Ao confirmar/adicionar como Inscrita
     numa turma, só a inscrição já existente em outra é removida. */
  function checkOutrasTurmas(turmaKey, candidatos, cb) {
    /* a inscrição numa turma cancelada fica como está: é histórico, não conflito */
    var outras = TURMAS_LIST.map(function (t) { return t.key; }).filter(function (k) { return k !== turmaKey && !turmaEstaCancelada(k); });
    var pending = candidatos.length * outras.length;
    if (!pending) { cb([]); return; }
    var overlaps = [];
    outras.forEach(function (t) {
      candidatos.forEach(function (eKey) {
        firebase.database().ref('turmas-interesse/' + t + '/' + eKey).once('value', function (snap) {
          pending--;
          var val = snap.val();
          if (val && !val.removed && val.status === 'inscrito') overlaps.push({ eKey: eKey, name: val.name || eKey, turma: t });
          if (pending === 0) cb(overlaps);
        });
      });
    });
  }

  /* Encerrar interesse só fecha a captação pro público e libera check-in/certificados —
     não promove mais ninguém a inscrito automaticamente. A inscrição oficial agora
     acontece no CMFlex, fora do portal; quem de fato se inscreveu lá é confirmado
     manualmente, pessoa por pessoa (ver confirmarInscrito). */
  function finalizeTurma(turmaKey) {
    adminConfirm(
      'Encerrar o interesse da turma "' + turmaLabel(turmaKey) + '"?\n\n' +
      (eventoDispensaCmflex(turmaEventoKey(turmaKey))
        ? 'O card público vai parar de aceitar novo interesse. Ninguém vira inscrita automaticamente — você confirma a vaga de cada pessoa aqui no painel.'
        : 'O card público vai parar de aceitar novo interesse e passa a orientar as pessoas pra se inscreverem no CMFlex. ' +
          'Ninguém vira inscrita automaticamente — você confirma cada pessoa manualmente depois, quando souber que ela se inscreveu de fato no CMFlex.'),
      function () {
        firebase.database().ref('turmas-config/' + turmaKey + '/finalizada').set(true, function (err) {
          if (err) { adminAlert('Erro ao encerrar. Tente novamente.'); return; }
          loadInterests();
        });
      }
    );
  }

  /* Cancelar turma (turmas-config/<turma>/cancelamento): motivo, data e responsável. Não usa encerrada nem dataConclusao, que
     significam "realizada". Fecha o check-in, a avaliação e a Construção da Aposta da turma, que deixam de fazer sentido. Não
     toca em turmas-interesse, no histórico nem em fa-espera: quem estava na turma continua registrado, e ninguém é movido. */
  function cancelarTurma(t, nAtivos) {
    var sess = window.faAuth && window.faAuth.getSession();
    if (!sess) { adminAlert('Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo. Nada foi gravado.'); return; }
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.setAttribute('data-cancelar-turma', '1');
    box.style.cssText = 'max-width:480px;width:92%;padding:24px;display:flex;flex-direction:column;gap:14px;max-height:90vh;overflow-y:auto';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.55;color:var(--ink);margin:0">Cancelar a turma "' + esc(t.label) + '"?</p>' +
      '<p style="font-size:.84rem;line-height:1.55;color:var(--ink-2);margin:0">Ela não será realizada: só quem tem inscrição ou interesse ativo nela, e a equipe dela, continuam vendo, como "Turma cancelada", sem o motivo. Ninguém novo entra e não há certificado. ' +
        (nAtivos ? (nAtivos === 1 ? 'A pessoa registrada continua' : 'As ' + nAtivos + ' pessoas registradas continuam') + ' na turma, com o histórico preservado; ninguém vai para a lista de espera. ' : '') +
        'Essa ação não pode ser desfeita pelo painel.</p>' +
      '<label class="admin-field-label">Motivo do cancelamento<select class="admin-motivo-select turma-cancelar-motivo">' +
        '<option value="">Escolha…</option>' +
        window.faTurmasUtil.MOTIVOS_CANCELAMENTO.map(function (m) { return '<option value="' + esc(m.key) + '">' + esc(m.label) + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="admin-field-label turma-cancelar-just-campo" hidden>Justificativa<textarea class="admin-motivo-outro turma-cancelar-just" rows="3" maxlength="500" style="display:block;box-sizing:border-box;resize:vertical"></textarea></label>' +
      '<p class="admin-motivo-erro" style="color:var(--red);font-size:.8rem;margin:0" hidden></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn admin-modal-cancel-btn">Voltar</button>' +
        '<button type="button" class="btn btn--primary turma-cancelar-confirmar">Cancelar turma</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    var sel = box.querySelector('.turma-cancelar-motivo'), just = box.querySelector('.turma-cancelar-just'),
      campoJust = box.querySelector('.turma-cancelar-just-campo'), erro = box.querySelector('.admin-motivo-erro'), ok = box.querySelector('.turma-cancelar-confirmar');
    function fechar() { if (overlay.parentNode) document.body.removeChild(overlay); }
    function pedeJust() { return window.faTurmasUtil.MOTIVOS_CANCELAMENTO.some(function (m) { return m.key === sel.value && m.pedeJustificativa; }); }
    function falhou(msg) { erro.textContent = msg; erro.hidden = false; ok.disabled = false; }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });
    sel.addEventListener('change', function () { campoJust.hidden = !pedeJust(); erro.hidden = true; });
    ok.addEventListener('click', function () {
      var texto = (just.value || '').trim();
      if (!sel.value) { falhou('Escolha o motivo do cancelamento. Sem ele, nada é gravado.'); sel.focus(); return; }
      if (pedeJust() && texto.length < 5) { falhou('Escreva a justificativa (pelo menos 5 caracteres). Sem ela, nada é gravado.'); just.focus(); return; }
      ok.disabled = true;
      var db = firebase.database();
      /* lido na hora: outra pessoa pode ter encerrado ou cancelado com esta tela aberta */
      db.ref('turmas-config/' + t.key).once('value', function (snap) {
        var atual = snap.val() || {};
        if (atual.encerrada) { falhou('Esta turma já foi concluída e não pode ser cancelada. Nada foi gravado.'); return; }
        if (atual.cancelamento) { falhou('Esta turma já foi cancelada. Nada foi gravado.'); return; }
        var c = { motivo: sel.value, em: new Date().toISOString(), por: sess.email, porNome: sess.name || sess.email };
        if (pedeJust()) c.justificativa = texto;
        var updates = {};
        updates['turmas-config/' + t.key + '/cancelamento'] = c;
        updates['turmas-config/' + t.key + '/diaAtivo'] = null;
        if (t.avaliacaoHabilitada) updates['turmas/' + t.key + '/avaliacaoHabilitada'] = false;
        db.ref().update(updates, function (err) {
          if (err) { falhou('Não foi possível cancelar agora. Nada foi gravado. Tente novamente.'); return; }
          fechar();
          loadInterests();
        });
      }, function () { falhou('Não foi possível ler a turma agora. Nada foi gravado. Tente novamente.'); });
    });
    sel.focus();
  }

  function reopenTurma(turmaKey) {
    adminConfirm('Reabrir o interesse da turma "' + turmaLabel(turmaKey) + '"?\n\nO card volta a aceitar novas manifestações de interesse. Quem já foi confirmado como inscrito continua inscrito.', function () {
      var updates = {};
      updates['turmas-config/' + turmaKey + '/finalizada'] = false;
      updates['turmas-config/' + turmaKey + '/diaAtivo']   = null;
      firebase.database().ref().update(updates, function (err) {
        if (err) { adminAlert('Erro ao reabrir. Tente novamente.'); return; }
        loadInterests();
      });
    });
  }

  /* ---- Confirmar / Desconfirmar inscrição no CMFlex (por pessoa) ---- */
  function confirmarInscrito(turmaKey, eKey, pessoa) {
    /* Vale para quem já está na turma também: se a turma virou restrita
       depois, confirmar alguém de fora da lista faria a lista mentir. O card
       mostra essa divergência com os nomes, e o conserto é um clique. */
    /* a porta única do painel (sem lotação: a pessoa já está na turma); a exceção já gravada no registro vale */
    var regAtual = (_interessesAdmin[turmaKey] || {})[eKey] || {};
    var sessPorta = window.faAuth && window.faAuth.getSession();
    portaDoAdmin(turmaKey, eKey, pessoa && pessoa.name, sessPorta, { semVagas: true, jaDispensadas: (regAtual.excecaoAdmin && regAtual.excecaoAdmin.regras) || {} }, adminAlert, function (res) {
    var excecaoAdmin = res.excecao;
    /* as filas de espera dela vêm na mesma pergunta (lerFilasDe) */
    lerFilasDe([eKey], function (filas) {
    lerNaoVaiFazer(turmaKey, [eKey], function (naoVai) {
    checkOutrasTurmas(turmaKey, [eKey], function (overlaps) {
      var msg = (eventoDispensaCmflex(turmaEventoKey(turmaKey))
          ? 'Confirmar a vaga de ' + pessoa.name + ' em "' + turmaLabel(turmaKey) + '"?'
          : 'Confirmar que ' + pessoa.name + ' se inscreveu no CMFlex para "' + turmaLabel(turmaKey) + '"?') +
        '\n\nEla passa a ter acesso a Conteúdos, Treinamento Jedi e pode registrar presença.';
      if (overlaps.length) {
        var lista = overlaps.map(function (o) { return '• já está inscrita na "' + turmaLabel(o.turma) + '"'; }).join('\n');
        msg += '\n\nEla já é inscrita em outra turma. Se continuar, essa outra inscrição será removida automaticamente (ninguém pode ficar inscrita em mais de uma):\n\n' + lista;
      }
      msg += avisoNaoVaiFazer(naoVai);
      adminConfirm(msg, function (caixa) {
        var sess = window.faAuth && window.faAuth.getSession();
        /* Sem sessão NÃO dá para confirmar ninguém. Gravar
           confirmedByAdmin: null aqui apagaria o campo (no Realtime
           Database null é remoção) e criaria uma confirmação pela
           metade: status 'inscrito' sem quem confirmou. O painel
           mostrava "Inscrito" — ele olhava só o status — enquanto o
           resto do sistema, que exige os dois campos, tratava a pessoa
           como não confirmada: sem acesso a Conteúdos/Treinamento e
           aparecendo na Minha Área dela como se ninguém a tivesse
           confirmado. Aconteceu em campo (08-09/09/2026, turma de
           setembro) — a sessão do admin some sozinha quando a leitura
           do perfil falha na rede, e o clique seguinte gravava isso
           sem nenhum aviso. */
        if (!sess) {
          adminAlert('Sua sessão de admin não está ativa neste momento — recarregue a página e confirme de novo. Nada foi gravado.');
          return;
        }
        var updates = {};
        updates['turmas-interesse/' + turmaKey + '/' + eKey + '/status'] = 'inscrito';
        updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedByAdmin'] = sess.email;
        updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedByAdminName'] = sess.name || sess.email;
        updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedDate'] = new Date().toISOString();
        if (excecaoAdmin) updates['turmas-interesse/' + turmaKey + '/' + eKey + '/excecaoAdmin'] = excecaoAdmin;
        var now = new Date().toISOString();
        overlaps.forEach(function (o) {
          updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removed'] = true;
          updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedDate'] = now;
          updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedReason'] = 'Inscrita automaticamente na turma "' + turmaLabel(turmaKey) + '"';
        });
        saidaDasFilas(updates, filasMarcadas(caixa, filas), turmaKey, 'inscrito', sess, now);
        retirarNaoVaiFazer(updates, naoVai, turmaKey, sess, function () { return pessoa.name || pessoa.email || eKey; });
        firebase.database().ref().update(updates, function (err) {
          if (err) { adminAlert('Erro ao confirmar. Tente novamente.'); return; }
          firebase.database().ref('turmas-interesse-log/' + turmaKey + '/' + eKey).push({
            name: pessoa.name, email: pessoa.email, area: pessoa.area || '',
            action: 'confirmado', date: now,
            adminName: sess ? (sess.name || sess.email) : 'Admin'
          });
          loadInterests();
        });
      }, null, blocoFilasHtml(filas, turmaKey));
    });
    });
    });
    });
  }

  function desconfirmarInscrito(turmaKey, eKey, pessoa) {
    adminConfirm('Desconfirmar a inscrição de ' + pessoa.name + ' em "' + turmaLabel(turmaKey) + '"?\n\nEla perde na hora o acesso a Conteúdos, Treinamento Jedi e não poderá mais registrar presença. Continua como interessada na turma.', function () {
      var sess = window.faAuth && window.faAuth.getSession();
      var now = new Date().toISOString();
      var updates = {};
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/status'] = 'interessado';
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedByAdmin'] = null;
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedByAdminName'] = null;
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/confirmedDate'] = null;
      firebase.database().ref().update(updates, function (err) {
        if (err) { adminAlert('Erro ao desconfirmar. Tente novamente.'); return; }
        firebase.database().ref('turmas-interesse-log/' + turmaKey + '/' + eKey).push({
          name: pessoa.name, email: pessoa.email, area: pessoa.area || '',
          action: 'desconfirmado', date: now,
          adminName: sess ? (sess.name || sess.email) : 'Admin'
        });
        loadInterests();
      });
    });
  }

  /* ---- QR Code modal ---- */
  function openQrModal(t) {
    var modal   = document.getElementById('qrModal');
    var canvas  = document.getElementById('qrCanvas');
    var errEl   = document.getElementById('qrModalError');
    var turmaEl = document.getElementById('qrModalTurma');
    var urlEl   = document.getElementById('qrModalUrl');
    if (!modal || !canvas) return;
    var url = window.location.origin + window.location.pathname + '#checkin?turma=' + t.key;
    turmaEl.textContent = t.label + ' (' + t.dates + ')';
    urlEl.textContent   = url;
    canvas.hidden = false;
    if (errEl) errEl.hidden = true;
    if (typeof QRCode !== 'undefined') {
      QRCode.toCanvas(canvas, url, { width: 220, color: { dark: '#ffffff', light: '#0d1b2a' } }, function (err) {
        if (err) {
          console.warn('QR error:', err);
          canvas.hidden = true;
          if (errEl) errEl.hidden = false;
        }
      });
    } else {
      /* Biblioteca externa (CDN) não carregou — evita deixar o quadro em branco sem explicação */
      canvas.hidden = true;
      if (errEl) errEl.hidden = false;
    }
    modal.hidden = false;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var closeBtn = document.getElementById('qrModalClose');
    var modal    = document.getElementById('qrModal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', function () { modal.hidden = true; });
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });
    }
  });

  /* ---- CSV exports ---- */
  function exportTurmaCSV(t, all, finalizada, checkinT) {
    var minDias = minimoDiasDaTurma(t);
    var rows = [];
    /* MUDANÇA 1: exportar apenas não-removidos */
    var active = all.filter(function (r) { return r.removed !== true; });
    active.forEach(function (r) {
      var eKey = emailKeyFromEmail(r.email);
      var st = getStatus(r);
      var addedBy = r.addedByAdmin === true ? (r.addedByAdminName || 'Admin') : '';
      var row = [t.label].concat(colunasTurma(t), [r.name||'', r.email||'', r.area||'', st,
        r.date ? new Date(r.date).toLocaleString('pt-BR') : '', addedBy]);
      if (finalizada) {
        var diasPresente = 0;
        t.dias.forEach(function (d) {
          var ck = checkinT[d] && checkinT[d][eKey];
          row.push(ck ? (ck.source === 'admin' ? 'adm' : 'qr') : '');
          if (ck) diasPresente++;
        });
        row.push(textoFrequencia(diasPresente, t.dias.length));
        row.push(diasPresente >= minDias ? 'Sim' : 'Não');
      }
      rows.push(row);
    });
    var headers = ['Turma'].concat(COLUNAS_TURMA, ['Nome','E-mail','Área','Status','Data Registro','Adicionado por']);
    if (finalizada) {
      t.dias.forEach(function (d) { headers.push(fmtDia(d)); });
      headers.push('Frequência', 'Atingiu critério (' + percentualMinimoDaTurma(t) + '%)');
    }
    toXls(headers, rows, 'turma-' + t.key + '-' + new Date().toISOString().slice(0,10) + '.csv');
  }

  /* ---- Lista de presença (documento para impressão/PDF, ex.: envio ao RH) ---- */
  function imprimirListaPresenca(t, all, finalizada, checkinT) {
    /* só quem confirmou presença (inscrito) pode ter check-in — ver checkin.js */
    var inscritos = all.filter(function (r) { return r.removed !== true && r.status === 'inscrito'; });
    if (!inscritos.length) { adminAlert('Não há inscritos confirmados nesta turma para gerar a lista de presença.'); return; }

    var minDias = minimoDiasDaTurma(t);
    var geradoEm = new Date().toLocaleString('pt-BR');

    var diaCols = t.dias.map(function (d) { return '<th>' + esc(fmtDia(d)) + '</th>'; }).join('');
    var rowsHtml = inscritos.map(function (r, i) {
      var eKey = emailKeyFromEmail(r.email);
      var diasPresente = 0;
      var diaCells = t.dias.map(function (d) {
        var ck = checkinT[d] && checkinT[d][eKey];
        if (ck) diasPresente++;
        return '<td class="lp-dia">' + (ck ? '&#x2713;' : '') + '</td>';
      }).join('');
      var freqCell = finalizada
        ? '<td>' + diasPresente + '/' + t.dias.length + '</td><td>' + (diasPresente >= minDias ? 'Sim' : 'Não') + '</td>'
        : '';
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name || '') + '</td><td>' + esc(r.email || '') +
        '</td><td>' + esc(r.area || '') + '</td>' + diaCells + freqCell + '</tr>';
    }).join('');

    var freqHead = finalizada
      ? '<th>Frequência</th><th>Atingiu critério (' + percentualMinimoDaTurma(t) + '%)</th>'
      : '';

    /* A folha vai para o RH sozinha, sem o painel ao lado: tem de dizer de QUAL evento é a turma (há "Turma 1" em
       vários) e as datas com mês e ano — antes saíam só "Turma 3" e "10, 12 e 14". */
    var evLp = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0] || null;
    var nomeEvento = evLp ? evLp.nome : '';
    var encontros = (t.dias || []).map(diaComSemana).join(' · ');
    var metaLp = [
      ['Evento', nomeEvento || '—'],
      ['Turma', t.label],
      ['Datas dos encontros', (encontros || '—') + (t.dias && t.dias.length ? ' (' + t.dias.length + ' encontro' + (t.dias.length !== 1 ? 's' : '') + ')' : '')],
      ['Horário', window.faTurmasUtil.formatHorario(t.horarioInicio, t.horarioFim)],
      ['Sala', t.sala || ''],
      ['Carga horária', evLp && evLp.cargaHoraria ? evLp.cargaHoraria + 'h' : '']
    ].filter(function (l) { return l[1]; }).map(function (l) {
      return '<div><span class="lp-rot">' + esc(l[0]) + ':</span> ' + esc(l[1]) + '</div>';
    }).join('');
    var tituloLp = 'Lista de presença — ' + (nomeEvento ? nomeEvento + ' — ' : '') + t.label;

    var html = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(tituloLp) + '</title>' +
      '<style>' +
      'body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px;}' +
      'h1{font-size:1.3rem;margin:0 0 4px;}' +
      '.lp-meta{font-size:.85rem;color:#444;margin-bottom:16px;display:flex;flex-direction:column;gap:2px;}' +
      '.lp-rot{font-weight:bold;color:#111;}' +
      'table{border-collapse:collapse;width:100%;font-size:.78rem;}' +
      'th,td{border:1px solid #999;padding:4px 6px;text-align:left;}' +
      'th{background:#eee;}' +
      '.lp-dia{text-align:center;min-width:28px;}' +
      '.lp-assinaturas{margin-top:40px;display:flex;gap:60px;}' +
      '.lp-assinatura{flex:1;border-top:1px solid #333;padding-top:6px;font-size:.8rem;}' +
      '.lp-actions{margin-bottom:16px;}' +
      '@media print{.lp-actions{display:none;} body{margin:10px;}}' +
      '@page{size:A4 landscape;margin:14mm;}' +
      '</style></head><body>' +
      '<div class="lp-actions"><button id="lp-print-btn">Imprimir / salvar como PDF</button></div>' +
      '<h1>Lista de presença</h1>' +
      '<div class="lp-meta">' + metaLp + '<div><span class="lp-rot">Gerado em:</span> ' + esc(geradoEm) + '</div></div>' +
      '<table><thead><tr><th>#</th><th>Nome</th><th>E-mail</th><th>Área</th>' + diaCols + freqHead + '</tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody></table>' +
      '<div class="lp-assinaturas"><div class="lp-assinatura">Responsável pela turma</div><div class="lp-assinatura">RH</div></div>' +
      '</body></html>';

    var win = window.open('', '_blank');
    if (!win) { adminAlert('Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups.'); return; }
    win.document.open();
    win.document.write(html);
    win.document.close();
    var printBtn = win.document.getElementById('lp-print-btn');
    if (printBtn) printBtn.addEventListener('click', function () { win.print(); });
  }

  function exportAllInterests(data, config, checkin) {
    var rows = [];
    var h = new Date(), hojeISO = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
    TURMAS_LIST.forEach(function (t) {
      var cfgT       = config[t.key] || {};
      var finalizada = !!cfgT.finalizada;
      var checkinT   = checkin[t.key] || {};
      /* Resultado (pedido da dona, 02/12): Aprovado/Reprovado pela frequência mínima do EVENTO (a mesma regra do
         certificado, percentualMinimoDaTurma — ausente = 75%), só para quem confirmou presença (inscrito) numa turma já
         realizada (encerrada ou com o último dia no passado) e não cancelada; nas outras linhas, em branco. */
      var diasOrd    = (t.dias || []).slice().sort();
      var realizada  = !window.faTurmasUtil.turmaCancelada(cfgT) && (cfgT.encerrada || (diasOrd.length && hojeISO > diasOrd[diasOrd.length - 1]));
      var pctMin     = percentualMinimoDaTurma(t), minDias = minimoDiasDaTurma(t);
      var all = (data[t.key] ? Object.values(data[t.key]) : []).sort(cmpNome);
      /* MUDANÇA 1: exportar apenas não-removidos */
      var active = all.filter(function (r) { return r.removed !== true; });
      active.forEach(function (r) {
        var eKey = emailKeyFromEmail(r.email);
        var st = getStatus(r);
        var diasPresente = 0;
        t.dias.forEach(function (d) { if (checkinT[d] && checkinT[d][eKey]) diasPresente++; });
        rows.push([t.label].concat(colunasTurma(t), [r.name||'', r.email||'', r.area||'', st,
          r.date ? new Date(r.date).toLocaleString('pt-BR') : '',
          (finalizada || realizada) ? textoFrequencia(diasPresente, t.dias.length) : '',
          pctMin + '%',
          (realizada && st === 'inscrito') ? (diasPresente >= minDias ? 'Aprovado' : 'Reprovado') : '']));
      });
    });
    toXls(['Turma'].concat(COLUNAS_TURMA, ['Nome','E-mail','Área','Status','Data Registro','Frequência','Frequência mínima','Resultado']),
      rows, 'turmas-estado-' + new Date().toISOString().slice(0,10) + '.csv');
  }

  function situacaoDaTurma(cfg, primeiro, ultimo, vagas, ocupadas, hojeISO) {
    return window.faTurmasUtil.turmaCancelada(cfg) ? 'Cancelada'
      : cfg.encerrada || (ultimo && hojeISO > ultimo) ? 'Realizada'
      : (primeiro && hojeISO >= primeiro) ? 'Em andamento'
      : cfg.finalizada ? 'Inscrições encerradas'
      : (vagas && ocupadas >= vagas) ? 'Lotada' : 'Aberta';
  }

  /* "📊 Excel completo": um arquivo só, com quatro abas e todos os eventos. Visão por pessoa (tudo o que cada uma tem agora), Estado atual (interessadas e inscritas, sem quem
     saiu), Lista de espera (quem aguarda agora) e Histórico (linhasDoHistorico). A coluna "Fonte do dado" diz de onde veio
     cada movimentação, porque o histórico não cobre tudo: ver a função. Lido do banco na hora; nada é gravado. */
  function exportExcelCompleto(btn) {
    if (btn.disabled) return;
    var rotuloBtn = btn.innerHTML;
    btn.disabled = true; btn.textContent = 'Gerando…';
    function fim(msg) { btn.disabled = false; btn.innerHTML = rotuloBtn; if (msg) adminAlert(msg); }
    var db = firebase.database();
    var prazo = new Promise(function (_, falhar) { setTimeout(function () { falhar(new Error('sem-resposta')); }, 20000); });
    Promise.race([Promise.all(['eventos', 'turmas', 'turmas-config', 'turmas-checkin', 'turmas-interesse', 'turmas-interesse-log', 'fa-espera'].map(function (n) { return db.ref(n).once('value'); })), prazo]).then(function (s) {
      var eventos = s[0].val() || {}, turmas = s[1].val() || {}, config = s[2].val() || {}, checkin = s[3].val() || {},
        interesse = s[4].val() || {}, log = s[5].val() || {}, espera = s[6].val() || {};
      carregarXlsxAdmin(function (erro) {
        if (erro || !window.XLSX) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); return; }
        var h = new Date(), hojeISO = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
        var nomeEvento = function (k) { return k ? ((eventos[k] || {}).nome || k) : 'Sem evento'; };
        var data = function (d) { return d ? fmtDate(d) : ''; };
        var ordemEvento = {};
        EVENTOS_LIST.forEach(function (e, i) { ordemEvento[e.key] = i; });
        var posEvento = function (k) { return ordemEvento[k] === undefined ? 9999 : ordemEvento[k]; };

        var estado = [];
        turmasDaExportacao(interesse, log, true).forEach(function (t) {
          var cfg = config[t.key] || {}, dias = (t.dias || []).slice().sort(), checkinT = checkin[t.key] || {};
          var regs = Object.keys(interesse[t.key] || {}).map(function (k) { return interesse[t.key][k]; }).filter(function (r) { return r && r.removed !== true; });
          var ocupadas = regs.filter(function (r) { return r.status !== 'removido'; }).length;
          var vagas = turmas[t.key] ? window.faTurmasUtil.vagasEfetivas(turmas[t.key], eventos[t.eventoKey] || {}) : null;
          var situacaoT = situacaoDaTurma(cfg, dias[0] || '', dias[dias.length - 1] || '', vagas, ocupadas, hojeISO);
          regs.sort(cmpNome).forEach(function (r) {
            var presentes = 0, eKey = emailKeyFromEmail(r.email);
            dias.forEach(function (d) { if (checkinT[d] && checkinT[d][eKey]) presentes++; });
            estado.push([nomeEvento(t.eventoKey), t.label].concat(colunasTurma(t), [situacaoT, r.name || '', r.email || '', r.area || '',
              getStatus(r) === 'inscrito' ? 'Inscrita' : 'Interessada', data(r.date),
              r.addedByAdmin ? 'Admin — ' + (r.addedByAdminName || r.addedByAdmin) : r.movimentadaEm ? 'Transferência' : 'Participante',
              r.confirmedByAdminName || r.confirmedByAdmin || '', data(r.confirmedDate), cfg.finalizada ? textoFrequencia(presentes, dias.length) : '']));
          });
        });

        var fila = [];
        Object.keys(espera).forEach(function (eKey) {
          window.faTurmasUtil.esperaAtivas(espera[eKey]).forEach(function (p) { fila.push(p); });
        });
        fila.sort(function (a, b) { return (posEvento(a.eventoKey) - posEvento(b.eventoKey)) || cmpNome(a, b) || (a.date || '').localeCompare(b.date || ''); });
        var linhasFila = fila.map(function (p) {
          var o = origemDaEspera(p, turmas);
          return [nomeEvento(p.eventoKey), o.rotulo, o.dias, o.motivo, p.name || '', p.email || '', p.area || '', 'Aguardando', data(p.date), o.veioDeTurma ? data(p.migratedAt) : ''];
        });

        var posTurma = {};
        TURMAS_LIST.forEach(function (t, i) { posTurma[t.key] = i; });
        var pos = function (l) { return l.t && posTurma[l.t.key] !== undefined ? posTurma[l.t.key] : 9999; };
        var linhasHist = linhasDoHistorico(log, interesse, espera, true).sort(function (a, b) {
          return (posEvento(a.eventoKey) - posEvento(b.eventoKey)) || (pos(a) - pos(b)) || String(a.ts).localeCompare(String(b.ts));
        }).map(function (l) {
          return [nomeEvento(l.eventoKey), l.row[0]].concat(colunasTurma(l.t), l.row.slice(1), [l.fonte]);
        });

        /* Visão por pessoa: uma linha com tudo o que ela tem agora, para ver quem está inscrita numa turma e na fila de outro
           evento ao mesmo tempo. Mesmos critérios das abas Estado atual e Lista de espera. */
        var pessoas = {};
        var pessoaDe = function (k, r) {
          var p = pessoas[k] = pessoas[k] || { name: '', email: '', area: '', inscrita: [], interessada: [], fila: [], temInscricao: false, temInteresse: false };
          if (!p.name) p.name = r.name || ''; if (!p.email) p.email = r.email || ''; if (!p.area) p.area = r.area || '';
          return p;
        };
        turmasDaExportacao(interesse, log, true).forEach(function (t) {
          Object.keys(interesse[t.key] || {}).forEach(function (k) {
            var r = interesse[t.key][k];
            if (!r || r.removed === true) return;
            var cancelada = window.faTurmasUtil.turmaCancelada(config[t.key]);
            var p = pessoaDe(k, r), onde = nomeEvento(t.eventoKey) + ' › ' + t.label + (cancelada ? ' (turma cancelada)' : '');
            /* o vínculo com turma cancelada aparece na coluna, mas não conta na classificação */
            if (getStatus(r) === 'inscrito') { p.inscrita.push(onde); if (!cancelada) p.temInscricao = true; }
            else { p.interessada.push(onde); if (!cancelada) p.temInteresse = true; }
          });
        });
        Object.keys(espera).forEach(function (k) {
          window.faTurmasUtil.esperaAtivas(espera[k]).forEach(function (e) {
            var p = pessoaDe(k, e);
            p.fila.push(nomeEvento(e.eventoKey) + ' (' + origemDaEspera(e, turmas).rotulo + ')');
          });
        });
        var linhasPessoa = Object.keys(pessoas).map(function (k) { return pessoas[k]; }).sort(cmpNome).map(function (p) {
          return [p.name, p.email, p.area, p.inscrita.join('; '), p.interessada.join('; '), p.fila.join('; '),
            !p.fila.length ? 'Não' : p.temInscricao ? 'Sim, inscrita' : p.temInteresse ? 'Sim, interessada' : 'Não'];
        });

        function aba(cab, linhas) {
          var ws = window.XLSX.utils.aoa_to_sheet([cab].concat(linhas));
          ws['!cols'] = cab.map(function (c, i) {
            return { wch: Math.min(48, Math.max.apply(null, [String(c).length + 2].concat(linhas.map(function (l) { return String(l[i] == null ? '' : l[i]).length + 2; })))) };
          });
          ws['!autofilter'] = { ref: window.XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: linhas.length, c: cab.length - 1 } }) };
          return ws;
        }
        var wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, aba(['Nome', 'E-mail', 'Área', 'Inscrita em', 'Interessada em', 'Na lista de espera de', 'Interessada/Inscrita e na lista de espera?'], linhasPessoa), 'Visão por pessoa');
        window.XLSX.utils.book_append_sheet(wb, aba(['Evento', 'Turma'].concat(COLUNAS_TURMA, ['Situação da turma', 'Nome', 'E-mail', 'Área', 'Situação', 'Data do registro', 'Registrado por', 'Confirmado por', 'Data da confirmação', 'Frequência']), estado), 'Estado atual');
        window.XLSX.utils.book_append_sheet(wb, aba(['Evento', 'Origem', 'Data da turma de origem', 'Motivo', 'Nome', 'E-mail', 'Área', 'Situação', 'Data interesse', 'Data remoção'], linhasFila), 'Lista de espera');
        window.XLSX.utils.book_append_sheet(wb, aba(['Evento', 'Turma'].concat(COLUNAS_TURMA, ['Nome', 'E-mail', 'Área', 'Data', 'Hora', 'Ação', 'Responsável', 'Motivo', 'Destino', 'Fonte do dado']), linhasHist), 'Histórico');
        window.XLSX.writeFile(wb, 'forca-agil-excel-completo-' + hojeISO + '.xlsx');
        fim();
      });
    }).catch(function (e) {
      fim(e && e.message === 'sem-resposta'
        ? 'O banco de dados não respondeu em 20 segundos. Verifique a conexão (se continuar, tente outra rede), recarregue a página e tente de novo.'
        : 'Não foi possível ler os dados agora. Recarregue a página e tente de novo.');
    });
  }

  /* "📊 Turmas e parâmetros": Excel com a lista de turmas por evento e TODOS os parâmetros — sem pessoas (das inscrições
     só entram contagens). Duas abas: "Turmas" (uma linha por turma, agrupada por evento e em ordem de data, com os
     parâmetros do evento repetidos para dar para filtrar) e "Eventos" (uma linha por evento). Lido do banco na hora. */
  function exportTurmasParametros(btn) {
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Gerando…';
    function fim(msg) { btn.disabled = false; btn.innerHTML = '&#x1F4CA; Turmas e parâmetros'; if (msg) adminAlert(msg); }
    var db = firebase.database();
    /* Banco que não responde (rede cortando a conexão) deixava o botão em "Gerando…" para sempre (23/10/2026):
       passado o prazo, desiste e diz o motivo. */
    var prazo = new Promise(function (_, falhar) { setTimeout(function () { falhar(new Error('sem-resposta')); }, 20000); });
    Promise.race([Promise.all(['eventos', 'turmas', 'turmas-config', 'turmas-interesse'].map(function (n) { return db.ref(n).once('value'); })), prazo]).then(function (s) {
      var eventos = s[0].val() || {}, turmas = s[1].val() || {}, config = s[2].val() || {}, interesse = s[3].val() || {};
      carregarXlsxAdmin(function (erro) {
        if (erro || !window.XLSX) { fim('Não foi possível gerar o arquivo agora. Tente de novo.'); return; }
        var sim = function (v) { return v ? 'Sim' : 'Não'; };
        var br = function (iso) { var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; };
        var nomesDe = function (o) { return Object.keys(o || {}).filter(function (k) { return o[k]; }).map(function (k) { return (eventos[k] || {}).nome || k; }).join('; '); };
        var h = new Date(), hojeISO = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
        var PUBLICO_TURMA = { conflito: 'Contraditório (turma × evento): ninguém entra' };
        window.faPublicosNucleo.PUBLICOS.forEach(function (p) { PUBLICO_TURMA[p.chave] = 'Só ' + p.nome; });
        function paramsEvento(e) {
          return {
            'Quem participa': e.publicoDesc || 'Empregados',
            'Participação (chip)': e.publicoLabel || 'Opcional',
            'Exige CMFlex': sim(!e.dispensaCmflex),
            'Divulgado na página Turmas': sim(e.publicado !== false),
            'Aceita lista de espera': sim(e.esperaAtiva !== false),  /* ausente = aceita, como no site (app.js) */
            'Só diretores e admins': sim(!!e.restritoADiretores),
            'Público restrito (lista do evento)': sim(!!e.publicoRestrito),
            'Não aceita quem participou de': nomesDe(e.bloqueiaParticipantesDe),
            'Uma turma por pessoa': sim(!!e.umaTurmaPorPessoa),
            'Contando também as turmas de': e.umaTurmaPorPessoa ? nomesDe(e.umaTurmaComEventos) : ''
          };
        }
        var evOrdem = Object.keys(eventos).sort(function (a, b) { return (eventos[a].order || 0) - (eventos[b].order || 0); });
        var porEvento = {};
        Object.keys(turmas).forEach(function (k) { var ev = turmas[k].eventoKey || ''; (porEvento[ev] = porEvento[ev] || []).push(k); });
        var linhasT = [];
        evOrdem.concat(porEvento[''] ? [''] : []).forEach(function (evk) {
          var e = eventos[evk] || { nome: '(sem evento)' };
          (porEvento[evk] || []).sort(function (a, b) {
            var da = (turmas[a].dias || []).slice().sort()[0] || '', dbb = (turmas[b].dias || []).slice().sort()[0] || '';
            return da.localeCompare(dbb) || String(turmas[a].label || '').localeCompare(String(turmas[b].label || ''), 'pt', { numeric: true });
          }).forEach(function (tk) {
            var t = turmas[tk], cfg = config[tk] || {};
            var dias = (t.dias || []).slice().sort();
            var regs = Object.keys(interesse[tk] || {}).map(function (k) { return interesse[tk][k]; }).filter(function (r) { return r && !r.removed && r.status !== 'removido'; });
            var vagas = window.faTurmasUtil.vagasEfetivas(t, e);
            var ultimo = dias[dias.length - 1] || '', primeiro = dias[0] || '';
            var situacao = situacaoDaTurma(cfg, primeiro, ultimo, vagas, regs.length, hojeISO);
            linhasT.push(Object.assign({
              'Evento': e.nome || evk,
              'Turma': t.label || tk,
              'Data da turma': dias.map(br).join(', '),
              'Horário': (t.horarioInicio || '09:00') + '–' + (t.horarioFim || '13:00'),
              'Sala': t.sala || '',
              'Situação': situacao,
              'Motivo do cancelamento': window.faTurmasUtil.motivoDoCancelamento(cfg.cancelamento),
              'Cancelada em': cfg.cancelamento ? fmtDate(cfg.cancelamento.em) : '',
              'Cancelada por': cfg.cancelamento ? (cfg.cancelamento.porNome || cfg.cancelamento.por || '') : '',
              'Vagas': vagas || 'Sem limite',
              'Ocupadas (interesse + inscrição)': regs.length,
              'Inscritas confirmadas': regs.filter(inscricaoValida).length,
              'Público da turma': PUBLICO_TURMA[window.faTurmasUtil.cargoEfetivo(t, e, _publicosAtivo)] || 'Todos',
              'Público restrito (lista da turma)': sim(!!t.publicoRestrito),
              'Avaliação liberada': sim(!!t.avaliacaoHabilitada),
              'Link do CMFlex': t.cmflexLink || '',
              'Resultado esperado': t.resultadoEsperado || ''
            }, paramsEvento(e)));
          });
        });
        var linhasE = evOrdem.map(function (evk) {
          var e = eventos[evk];
          return Object.assign({
            'Evento': e.nome || evk,
            'Nº de turmas': (porEvento[evk] || []).length,
            'Vagas por turma': window.faTurmasUtil.vagasDoEvento(e) || 'Sem limite',
            'Carga horária (h)': e.cargaHoraria || '',
            'Frequência mínima (%)': e.percentualMinimo || 75,
            'Formato': e.formato || 'presencial',
            'Modalidade (chip)': e.modalidadeLabel || '',
            'Modalidade (descrição)': e.modalidadeDesc || ''
          }, paramsEvento(e), {
            'Missão (título)': e.missaoTitulo || '',
            'Dias no Plano de Voo': (e.itinerario || []).length || ''
          });
        });
        if (!linhasT.length && !linhasE.length) { fim('Não há eventos nem turmas cadastrados.'); return; }
        function aba(linhas) {
          var ws = window.XLSX.utils.json_to_sheet(linhas);
          var cab = Object.keys(linhas[0] || {});
          ws['!cols'] = cab.map(function (c) {
            return { wch: Math.min(48, Math.max.apply(null, [c.length + 2].concat(linhas.map(function (l) { return String(l[c] == null ? '' : l[c]).length + 2; })))) };
          });
          if (cab.length) ws['!autofilter'] = { ref: window.XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: linhas.length, c: cab.length - 1 } }) };
          return ws;
        }
        var wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, aba(linhasT.length ? linhasT : [{ 'Evento': '', 'Turma': '' }]), 'Turmas');
        window.XLSX.utils.book_append_sheet(wb, aba(linhasE.length ? linhasE : [{ 'Evento': '' }]), 'Eventos');
        window.XLSX.writeFile(wb, 'forca-agil-turmas-por-evento-' + hojeISO + '.xlsx');
        fim();
      });
    }).catch(function (e) {
      fim(e && e.message === 'sem-resposta'
        ? 'O banco de dados não respondeu em 20 segundos. Verifique a conexão (se continuar, tente outra rede), recarregue a página e tente de novo.'
        : 'Não foi possível ler as turmas agora. Recarregue a página e tente de novo.');
    });
  }

  function exportInterestLog() {
    var db = firebase.database();
    db.ref('turmas-interesse-log').once('value', function (snapLog) {
      db.ref('turmas-interesse').once('value', function (snapI) {
      db.ref('fa-espera').once('value', function (snapE) {
        var linhas = linhasDoHistorico(snapLog.val() || {}, snapI.val() || {}, snapE.val() || {}, false);
        toXls(['Turma'].concat(COLUNAS_TURMA, ['Nome','E-mail','Área','Data','Hora','Ação','Origem','Motivo','Destino']),
          linhas.map(function (l) { return [l.row[0]].concat(colunasTurma(l.t), l.row.slice(1)); }),
          'historico-' + new Date().toISOString().slice(0,10) + '.csv');
      });
      });
    });
  }

  /* As turmas de uma exportação. No Excel completo entra também o que está no banco sob uma turma que não existe mais,
     em vez de sumir do arquivo. */
  function turmasDaExportacao(interestData, logData, completo) {
    if (!completo) return TURMAS_LIST;
    var extras = {};
    Object.keys(interestData).concat(Object.keys(logData)).forEach(function (k) {
      if (!turmaPorKey(k)) extras[k] = { key: k, label: k + ' (turma não cadastrada)', dias: [], eventoKey: '' };
    });
    return TURMAS_LIST.concat(Object.keys(extras).map(function (k) { return extras[k]; }));
  }

  /* As linhas do Histórico, uma por movimentação: { t, eventoKey, ts, fonte, row }.
     Fonte: "Linha do histórico" (turmas-interesse-log) ou o registro atual da turma ou da fila. Nem toda movimentação tem
     linha no histórico: ＋ Participante e remoção pelo painel só ficam no registro, e a entrada na fila só em fa-espera.
     Com completo = true (Excel completo), acrescenta o que o CSV não traz e o registro prova: a entrada na fila, a
     confirmação e o interesse sem linha no histórico. Só lê; nada é gravado. */
  function linhasDoHistorico(logData, interestData, esperaData, completo) {
        var rows = [];
        /* "EVENTO › Turma 3 · como Inscrita" — um lado de uma transferência, como foi gravado no histórico */
        function ladoTransf(x, comSituacao) {
          if (!x) return '';
          var onde = x.tipo === 'espera' ? 'Lista de espera' + (x.evento ? ' — ' + x.evento : '')
            : (x.evento ? x.evento + ' › ' : '') + (x.turmaLabel || x.turma || '');
          var sit = x.situacao === 'inscrito' ? 'Inscrita' : x.situacao === 'interessado' ? 'Interessada' : (x.situacao || '');
          if (comSituacao) return onde + (sit ? ' · como ' + sit : '');
          return onde + (sit && x.tipo !== 'espera' ? ' (era ' + sit + ')' : '');
        }

        function fmtData(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleDateString('pt-BR'); }
        function fmtHora(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleTimeString('pt-BR'); }

        turmasDaExportacao(interestData, logData, completo).forEach(function (t) {
          var entries = [];

          /* Ações de usuário (log) */
          var turmaLog = logData[t.key] || {};
          Object.values(turmaLog).forEach(function (userLog) {
            Object.values(userLog).forEach(function (entry) {
              var ACAO_LABELS = {
                registrado: 'Interesse registrado', removido: 'Interesse removido',
                confirmado: 'Confirmado como inscrita', desconfirmado: 'Desconfirmado (voltou a interessada)',
                transferida_saida: 'Transferida para outra turma', transferida_entrada: 'Entrou por transferência'
              };
              var acao = ACAO_LABELS[entry.action] || entry.action;
              var origem = entry.adminName ? 'Admin — ' + entry.adminName : 'Participante';
              /* transferência: a linha do histórico é a fonte (de onde, para onde, situação, motivo); o registro que a
                 entrada nova substituiu no destino — uma saída antiga — volta como a linha que era */
              var motivoL = '', destinoL = '';
              if (entry.action === 'transferida_saida') { motivoL = entry.motivo || ''; destinoL = ladoTransf(entry.para, true); }
              if (entry.action === 'transferida_entrada') {
                motivoL = entry.motivo || '';
                destinoL = 'Veio de ' + ladoTransf(entry.de, false) + ' · entrou como ' + (entry.para && entry.para.situacao === 'inscrito' ? 'Inscrita' : 'Interessada');
                var ant = entry.registroAnterior;
                if (ant && ant.removed && ant.status !== 'removido') {
                  entries.push({ fonte: 'Linha do histórico', ts: ant.removedDate || '', row: [t.label, ant.name||'', ant.email||'', ant.area||'', fmtData(ant.removedDate), fmtHora(ant.removedDate), 'Removido da turma',
                    ant.removedByAdminName ? 'Admin — ' + ant.removedByAdminName : 'Não registrado', ant.removedReason || '', ant.movedToEspera ? 'Lista de espera' : (ant.removedParaTurmaLabel || 'Saiu')] });
                }
              }
              entries.push({ fonte: 'Linha do histórico', ts: entry.date || '', row: [t.label, entry.name||'', entry.email||'', entry.area||'', fmtData(entry.date), fmtHora(entry.date), acao, origem, motivoL, destinoL] });
            });
          });

          /* Ações do admin lidas diretamente de turmas-interesse (add e remove) */
          var turmaI = interestData[t.key] || {};
          Object.keys(turmaI).forEach(function (eKey) {
            var r = turmaI[eKey];
            if (completo) {
              var doLog = Object.values(turmaLog[eKey] || {});
              var temLinha = function (acao) { return doLog.some(function (x) { return x.action === acao; }); };
              if (!r.addedByAdmin && !r.movimentadaEm && !temLinha('registrado')) {
                entries.push({ fonte: 'Registro da turma', ts: r.date || '', row: [t.label, r.name||'', r.email||'', r.area||'', fmtData(r.date), fmtHora(r.date), 'Interesse registrado', 'Não registrado', '', ''] });
              }
              if (r.confirmedByAdmin && !temLinha('confirmado') && !temLinha('transferida_entrada')) {
                entries.push({ fonte: 'Registro da turma', ts: r.confirmedDate || r.date || '', row: [t.label, r.name||'', r.email||'', r.area||'', fmtData(r.confirmedDate), fmtHora(r.confirmedDate), 'Confirmado como inscrita', 'Admin — ' + (r.confirmedByAdminName || r.confirmedByAdmin), '', ''] });
              }
            }
            /* entrada e saída por transferência já vieram do histórico acima, com origem e destino */
            if (r.addedByAdmin && r.addedByAdminName && !r.movimentadaEm) {
              entries.push({ fonte: 'Registro da turma', ts: r.date || '', row: [t.label, r.name||'', r.email||'', r.area||'', fmtData(r.date), fmtHora(r.date), 'Adicionado pelo admin', 'Admin — ' + r.addedByAdminName, '', ''] });
            }
            /* Quem tirou o próprio interesse já entrou pelo log acima (é o
               único caminho que grava status "removido"), então aqui só entra
               a saída pelo painel — inclusive a antiga, que não guardou o nome
               de quem removeu e antes sumia do histórico. */
            if (r.removed && r.status !== 'removido' && !r.removedParaStatus) {
              var autor = r.removedByAdminName ? 'Admin — ' + r.removedByAdminName : 'Não registrado';
              var destino = r.movedToEspera ? 'Lista de espera' : (r.removedParaTurmaLabel || 'Saiu');
              entries.push({ fonte: 'Registro da turma', ts: r.removedDate || '', row: [t.label, r.name||'', r.email||'', r.area||'', fmtData(r.removedDate), fmtHora(r.removedDate), 'Removido da turma', autor, r.removedReason || '', destino] });
            }
          });

          entries.sort(function (a, b) { return (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0); });
          entries.forEach(function (e) { rows.push({ t: t, eventoKey: t.eventoKey, ts: e.ts, fonte: e.fonte, row: e.row }); });
        });

        /* Saídas da lista de espera — a fila não é de turma, então a linha leva a turma de onde a pessoa veio para a fila
           (com as colunas dela) ou "Lista de espera — EVENTO" quando entrou direto pelo card. Sair da fila nunca apaga o
           registro (fica removed), e é isso que se lê aqui; o "excluir registro" apaga de vez e não aparece. */
        var saidasFila = [];
        Object.keys(esperaData).forEach(function (eKey) {
          window.faTurmasUtil.esperaEntradas(esperaData[eKey]).forEach(function (e) {
            if (completo) {
              var deT = e._origem && !window.faTurmasUtil.ehOrigemDireta(e._origem) ? turmaPorKey(e._origem) : null;
              var quando = e.migratedAt || e.date || '';
              saidasFila.push({ t: deT, eventoKey: e.eventoKey, fonte: 'Registro da fila', ts: quando, row: [deT ? deT.label : 'Lista de espera' + (e.eventoKey ? ' — ' + eventoLabel(e.eventoKey) : ''), e.name || '', e.email || '', e.area || '', fmtData(quando), fmtHora(quando),
                'Entrou na lista de espera', e.migratedByName ? 'Admin — ' + e.migratedByName : (deT ? 'Não registrado' : 'Participante'), e.motivoEntradaDetalhe || (e.motivoEntrada ? motivoEsperaLabel(e.motivoEntrada) : ''), 'Lista de espera'] });
            }
            if (!e.removed) return;
            var deTurma = e._origem && !window.faTurmasUtil.ehOrigemDireta(e._origem) ? turmaPorKey(e._origem) : null;
            var rotulo = deTurma ? deTurma.label : 'Lista de espera' + (e.eventoKey ? ' — ' + eventoLabel(e.eventoKey) : '');
            var autor = e.removedByName ? 'Admin — ' + e.removedByName : e.removedBySelf ? 'Participante' : 'Não registrado';
            var motivoF = e.motivoSaidaDetalhe || (e.motivoSaida ? motivoEsperaLabel(e.motivoSaida) : '') || (e.movedToTurma ? 'Movida para turma' : '');
            var destinoF = e.movedToTurma
              ? destinoPorExtenso(e.movedToTurma) + (e.movedToStatus ? ' · como ' + (e.movedToStatus === 'inscrito' ? 'Inscrita' : 'Interessada') : '')
              : 'Saiu da fila';
            saidasFila.push({ t: deTurma, eventoKey: e.eventoKey, fonte: 'Registro da fila', ts: e.removedDate || '', row: [rotulo].concat([e.name || '', e.email || '', e.area || '', fmtData(e.removedDate), fmtHora(e.removedDate),
              e.movedToTurma ? 'Saiu da lista de espera para uma turma' : 'Saiu da lista de espera', autor, motivoF, destinoF]) });
          });
        });
        saidasFila.sort(function (a, b) { return (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0); });
        return rows.concat(saidasFila);
  }

  /* Colunas da TURMA que vão em toda exportação por turma (Estado atual, Exportar da turma, Histórico, Sorteios), logo
     depois de "Turma": as datas, o horário, a sala e o "Quem participa" do evento (vazio no evento = Empregados, o mesmo
     padrão do formulário). */
  var COLUNAS_TURMA = ['Data da turma', 'Horário', 'Sala', 'Público'];
  function turmaPorKey(k) { return TURMAS_LIST.filter(function (x) { return x.key === k; })[0] || null; }
  function publicoDoEvento(eventoKey) {
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === eventoKey; })[0];
    return ev ? (ev.publicoDesc || 'Empregados') : '';
  }
  function colunasTurma(t) {
    if (!t) return ['', '', '', ''];
    var datas = (t.dias || []).slice().sort().map(function (d) { var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }).join(', ');
    var horario = t.horarioInicio && t.horarioFim ? t.horarioInicio + '–' + t.horarioFim : '';
    return [datas, horario, t.sala || '', publicoDoEvento(t.eventoKey)];
  }
  /* "1 de 2 (50%)": como texto. "1/2" o Excel lia como DATA (1º de fevereiro) — era o "aparece data/hora" na frequência. */
  function textoFrequencia(presentes, total) {
    return total ? presentes + ' de ' + total + ' (' + Math.round(presentes / total * 100) + '%)' : '';
  }

  function toXls(headers, rows, filename) {
    function csvCell(v) {
      var s = String(v == null ? '' : v).replace(/"/g, '""');
      return /["\n\r;]/.test(s) ? '"' + s + '"' : s;
    }
    var lines = [headers.map(csvCell).join(';')].concat(
      rows.map(function (row) { return row.map(csvCell).join(';'); })
    );
    var csvFilename = filename.replace(/\.xls$/i, '.csv');
    /* BOM UTF-8 (﻿) garante que Excel abra com encoding correto e em modo editável */
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = csvFilename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 100);
  }

  const REPO_SEEDS = [
    { type: 'doc',   title: 'The Scrum Guide',                       url: 'https://scrumguides.org/',                                                                                                                                              desc: '' },
    { type: 'video', title: 'Agile Product Ownership in a Nutshell', url: 'https://www.youtube.com/results?search_query=agile+product+ownership+in+a+nutshell+kniberg',                                                                           desc: '' },
    { type: 'video', title: 'O que é Agilidade? (busca)',            url: 'https://www.youtube.com/results?search_query=o+que+%C3%A9+agilidade+business+agility',                                                                                  desc: '' },
    { type: 'tool',  title: 'OKR — Objetivos e Key Results',         url: 'https://www.youtube.com/results?search_query=como+escrever+okr+objetivo+key+results',                                                                                   desc: '' },
    { type: 'tool',  title: 'Design Thinking & Duplo Diamante',      url: 'https://www.youtube.com/results?search_query=duplo+diamante+design+thinking',                                                                                            desc: '' },
    { type: 'book',  title: 'Team OKR em Ação',                      url: 'https://caroli.org/livro/team-okr/',                                                                                                                                      desc: '' },
    { type: 'book',  title: 'O Poder da Simplicidade no Mundo Ágil — Susanne Andrade', url: 'https://susanneandrade.com.br/livros-2',                                                                                                               desc: 'Indicado por Maira Prado.' },
    { type: 'video', title: 'MBA em Liderança Exponencial e Transformação Digital (Udemy)', url: 'https://www.udemy.com/course/xba-em-lideranca-exponencial-e-transformacao-digital/',                                                              desc: 'Indicado por Vanisa Miksucas.' },
    { type: 'book',  title: 'Kanban: Mudança Evolucionária de Sucesso — David J. Anderson', url: 'https://shop.leankanban.com/collections/kanban-mudanca-evolucionaria-de-sucesso-para-seu-negocio-de-tecnologia-david-j-anderson-portuguese/david-anderson', desc: 'Indicado por Pedro Ferrari.' },
    { type: 'video', title: 'Fome de Poder — Processos (Lean com analogias a Star Wars)', url: 'https://www.youtube.com/watch?v=8Xt63PHuMqU',                                                                                                      desc: 'Indicado por Daniel Frazão.' },
    { type: 'video', title: 'Desdobramento de OKR na prática',       url: 'https://www.youtube.com/watch?v=jP35UFXDnzA',                                                                                                                            desc: 'Indicado por Rodolfo Credi.' }
  ];

  const TYPE_LABEL = { doc: 'documento', video: 'vídeo', book: 'livro', tool: 'ferramenta', link: 'link' };

  function seedKey(url) {
    return (url || '').toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 80);
  }

  /* ---- Repo items for admin ---- */
  function loadRepoAdmin() {
    const c = document.getElementById('adminRepo');
    if (!c) return;
    c.innerHTML = '<p class="loading-msg">Carregando repositório…</p>';

    Promise.all([
      firebase.database().ref('fa-seeds-hidden').once('value'),
      firebase.database().ref('fa-seeds-deleted').once('value'),
      firebase.database().ref('fa-holocron-hidden').once('value'),
      firebase.database().ref('holocron').once('value')
    ]).then(function (snaps) {
      const hidden      = snaps[0].val() || {};
      const deleted     = snaps[1].val() || {};
      const hiddenHolo  = snaps[2].val() || {};
      const holoData    = snaps[3].val() || {};
      const fbEntries   = Object.entries(holoData);

      c.innerHTML = '';

      const visibleSeeds = REPO_SEEDS.filter(function (s) { return !deleted[seedKey(s.url)]; });
      const total = visibleSeeds.length + fbEntries.length;
      const h4 = document.createElement('h4');
      h4.innerHTML = 'Todos os conteúdos <span class="admin-badge">' + total + '</span>';
      c.appendChild(h4);

      /* Seeds curados */
      const seedSec = document.createElement('div');
      seedSec.innerHTML = '<p style="font-size:.75rem;color:var(--ink-3);margin:16px 0 8px;text-transform:uppercase;letter-spacing:.1em">Curados (seed)</p>';
      c.appendChild(seedSec);

      visibleSeeds.forEach(function (item) {
        const sk  = seedKey(item.url);
        const isHidden = !!hidden[sk];
        const row = document.createElement('div');
        row.className = 'admin-repo-row';
        if (isHidden) row.style.opacity = '.45';

        const by = (function () {
          var m = (item.desc || '').match(/Indicado por ([^.]+)/);
          return m ? ' · Indicado por ' + esc(m[1].trim()) : '';
        })();

        const actionBtns = isHidden
          ? '<button class="admin-del-btn admin-restore-btn">Restaurar</button>'
          : '<button class="admin-del-btn admin-hide-btn">Ocultar</button>';

        row.innerHTML =
          '<div class="admin-repo-info">' +
            '<span class="admin-repo-title">' + esc(item.title) + '</span>' +
            '<span class="admin-repo-by">curado · ' + esc(TYPE_LABEL[item.type] || item.type) + by + (isHidden ? ' · <em>oculto</em>' : '') + '</span>' +
          '</div>' +
          '<div style="display:flex;gap:6px">' + actionBtns + '<button class="admin-del-btn admin-perm-del-btn">Deletar</button></div>';

        row.querySelector('.admin-hide-btn, .admin-restore-btn').addEventListener('click', function () {
          if (isHidden) {
            adminConfirm('Restaurar "' + item.title + '" no repositório público?', function () {
              firebase.database().ref('fa-seeds-hidden/' + sk).remove(function () { loadRepoAdmin(); });
            });
          } else {
            adminConfirm('Ocultar "' + item.title + '" do repositório público?', function () {
              firebase.database().ref('fa-seeds-hidden/' + sk).set(true, function () { loadRepoAdmin(); });
            });
          }
        });

        row.querySelector('.admin-perm-del-btn').addEventListener('click', function () {
          adminConfirm('Deletar permanentemente "' + item.title + '"? Esta ação não pode ser desfeita.', function () {
            const updates = {};
            updates['fa-seeds-deleted/' + sk] = true;
            updates['fa-seeds-hidden/' + sk]  = true;
            firebase.database().ref().update(updates, function () { loadRepoAdmin(); });
          });
        });

        seedSec.appendChild(row);
      });

      /* Itens enviados por usuários */
      const userSec = document.createElement('div');
      userSec.innerHTML = '<p style="font-size:.75rem;color:var(--ink-3);margin:24px 0 8px;text-transform:uppercase;letter-spacing:.1em">Enviados por usuários</p>';
      c.appendChild(userSec);

      if (!fbEntries.length) {
        userSec.innerHTML += '<p class="admin-empty">Nenhum item enviado ainda.</p>';
      } else {
        fbEntries.forEach(function (e) {
          const key = e[0], item = e[1];
          const isHiddenHolo = !!hiddenHolo[key];
          const row = document.createElement('div');
          row.className = 'admin-repo-row';
          if (isHiddenHolo) row.style.opacity = '.45';

          row.innerHTML =
            '<div class="admin-repo-info">' +
              '<span class="admin-repo-title">' + esc(item.title || '—') + (isHiddenHolo ? ' <em style="color:var(--ink-3);font-size:.78rem">(oculto)</em>' : '') + '</span>' +
              '<span class="admin-repo-by">' + esc(item.authorName || '—') + (item.createdAt ? ' · ' + fmtDate(item.createdAt) : '') + '</span>' +
            '</div>' +
            '<div style="display:flex;gap:6px">' +
              (isHiddenHolo
                ? '<button class="admin-del-btn admin-restore-btn" data-key="' + esc(key) + '">Restaurar</button>'
                : '<button class="admin-del-btn admin-hide-btn" data-key="' + esc(key) + '">Ocultar</button>') +
              '<button class="admin-del-btn admin-perm-del-btn" data-key="' + esc(key) + '">Deletar</button>' +
            '</div>';

          row.querySelector('.admin-hide-btn, .admin-restore-btn').addEventListener('click', function () {
            if (isHiddenHolo) {
              adminConfirm('Restaurar "' + (item.title || '') + '" no repositório público?', function () {
                firebase.database().ref('fa-holocron-hidden/' + key).remove(function () { loadRepoAdmin(); });
              });
            } else {
              adminConfirm('Ocultar "' + (item.title || '') + '" do repositório público?', function () {
                firebase.database().ref('fa-holocron-hidden/' + key).set(true, function () { loadRepoAdmin(); });
              });
            }
          });

          row.querySelector('.admin-perm-del-btn').addEventListener('click', function () {
            adminConfirm('Deletar "' + esc(item.title || '') + '" do repositório? Esta ação não pode ser desfeita.', function () {
              firebase.database().ref('holocron/' + key).remove(function (err) {
                if (!err) { firebase.database().ref('fa-holocron-hidden/' + key).remove(); row.remove(); }
                else adminAlert('Erro ao deletar. Tente novamente.');
              });
            });
          });

          userSec.appendChild(row);
        });
      }
    });
  }

  /* O mesmo envio do "Esqueci minha senha" (faAuth.sendPasswordReset): link do Firebase em português, mensagens neutras
     (a proteção contra enumeração não deixa saber se a conta existe) e falhas com a causa. Nunca senha temporária. */
  function handlePwdReset(email, name) {
    adminConfirm('Enviar o link de redefinição de senha para ' + name + ' (' + email + ')?\nA própria pessoa cria a nova senha pelo link: você não vê nem escolhe a senha dela.', function () {
      if (!window.faAuth || !window.faAuth.sendPasswordReset) { adminAlert('Não foi possível enviar agora. Recarregue a página e tente de novo.'); return; }
      window.faAuth.sendPasswordReset(email, function (r) {
        if (r && r.success) {
          adminAlert('Pedido de redefinição enviado para ' + email + '.\nSe houver conta com esse endereço, ' + name + ' recebe o link de ' + (window.faAuth.REMETENTE_RESET || 'noreply@kyber-agil.firebaseapp.com') +
            ' em alguns minutos. Oriente a pessoa a verificar também a quarentena e o lixo eletrônico.');
        } else {
          adminAlert((r && r.error) || 'Não foi possível enviar agora. Tente de novo.');
        }
      });
    });
  }

  /* ---- Lista de Espera ---- */
  /* A fila é do evento da turma de origem (eventoKey, gravado na migração —
     ver migrarParaEsperaGravar e migrarEsperaEventoKey). Filtra o nó inteiro
     de fa-espera para as entradas de UM evento (evKey === null pega as
     órfãs: sem eventoKey, de antes desta separação existir). Mantém
     removidas junto com ativas — "Saíram da fila" precisa delas. */
  function filtrarEsperaPorEvento(dataEspera, evKey) {
    var out = {};
    Object.keys(dataEspera).forEach(function (eKeyPessoa) {
      var pessoa = dataEspera[eKeyPessoa];
      if (!pessoa || typeof pessoa !== 'object') return;
      var filtradas = {};
      Object.keys(pessoa).forEach(function (origem) {
        var entry = pessoa[origem];
        if (!entry || typeof entry !== 'object') return;
        var pertence = evKey === null ? !entry.eventoKey : entry.eventoKey === evKey;
        if (pertence) filtradas[origem] = entry;
      });
      if (Object.keys(filtradas).length) out[eKeyPessoa] = filtradas;
    });
    return out;
  }

  function filtrarInteressePorEvento(interesse, turmasVal, evKey) {
    var out = {};
    Object.keys(interesse).forEach(function (tk) {
      if (turmasVal[tk] && turmasVal[tk].eventoKey === evKey) out[tk] = interesse[tk];
    });
    return out;
  }

  function loadEspera() {
    firebase.database().ref('fa-espera').once('value', function (espSnap) {
      firebase.database().ref('turmas').once('value', function (tSnap) {
        firebase.database().ref('turmas-config').once('value', function (cfgSnap) {
          firebase.database().ref('turmas-interesse').once('value', function (iSnap) {
            renderEsperaTudo(espSnap.val() || {}, tSnap.val() || {}, cfgSnap.val() || {}, iSnap.val() || {});
          });
        });
      });
    });
  }

  /* Uma seção de Lista de Espera por evento, dentro do card recolhível dele
     — ao lado das turmas, não mais flutuando abaixo de todos. Evento sem
     ninguém esperando (ativo ou já saído) não ganha seção: ruído. Quem não
     tem eventoKey — registro de antes desta mudança, entrado direto pelo
     card do site, sem dizer para qual evento — cai numa seção à parte,
     abaixo de todos os eventos: não dá para adivinhar, e não pode sumir.
     Enquanto só um evento tiver turma isso não acontece: a migração
     adota essas entradas (ver migrarEsperaEventoKey), então esta seção fica
     vazia até um segundo evento ganhar turma e uma entrada nova nascer sem
     dono. */
  function renderEsperaTudo(dataEspera, turmasVal, cfgVal, interesse) {
    document.querySelectorAll('.ev-espera-section').forEach(function (el) { el.remove(); });

    EVENTOS_LIST.forEach(function (ev) {
      var evWrap = document.querySelector('[data-ev-key="' + ev.key + '"] .ev-turmas-wrap');
      if (!evWrap) return;
      var dataEv = filtrarEsperaPorEvento(dataEspera, ev.key);
      if (!Object.keys(dataEv).length) return;
      var interesseEv = filtrarInteressePorEvento(interesse, turmasVal, ev.key);
      var section = document.createElement('div');
      section.className = 'ev-espera-section';
      /* Fila desligada com gente dentro: sem este aviso, a lista aparece no
         painel e o card não aparece no site, e não dá pra saber por quê.
         Ninguém é escondido — desligar impede entrada nova, não apaga
         quem já entrou. */
      if (!ev.esperaAtiva) {
        var aviso = document.createElement('p');
        aviso.className = 'admin-empty';
        aviso.textContent = 'Lista de espera desligada neste evento: o card não aparece na página Turmas e ninguém novo entra. Quem já estava na fila continua abaixo — para voltar a aceitar, marque "Aceitar lista de espera" ao editar o evento.';
        section.appendChild(aviso);
      }
      section.appendChild(buildEsperaBlock(dataEv, turmasVal, cfgVal, interesseEv, ev.key));
      evWrap.appendChild(section);
    });

    var c = document.getElementById('adminEspera');
    if (!c) return;
    c.innerHTML = '';
    var orfaos = filtrarEsperaPorEvento(dataEspera, null);
    if (Object.keys(orfaos).length) {
      var hdrOrf = document.createElement('h4');
      hdrOrf.textContent = 'Lista de Espera — sem evento';
      c.appendChild(hdrOrf);
      var descOrf = document.createElement('p');
      descOrf.className = 'admin-empty';
      descOrf.textContent = 'Registros entrados direto pelo card do site sem dizer para qual evento, num momento em que havia mais de um evento com turma aberta. Não dá para adivinhar — mova para a turma certa manualmente.';
      c.appendChild(descOrf);
      c.appendChild(buildEsperaBlock(orfaos, turmasVal, cfgVal, interesse, null));
    }
  }

  /* Monta a Lista de Espera de UM grupo (um evento, ou as órfãs). dataEv já
     vem filtrado a esse grupo — inclusive "Tirar da lista" só tira a
     pessoa das origens DESTE grupo: se ela também espera por outro evento,
     essa espera não é tocada aqui. interesseEv já vem restrito às turmas
     deste evento (ou, nas órfãs, sem restrição — não tem evento para
     restringir a). evKeyOrNull é a chave do evento, ou null para as órfãs. */
  function buildEsperaBlock(dataEv, turmasVal, cfgVal, interesseEv, evKeyOrNull) {
    var box = document.createElement('div');

    /* Uma linha por pessoa E por origem: quem passou por duas turmas aparece
       duas vezes, com a data do interesse de cada uma. Em ordem alfabética pelo
       nome, para achar a pessoa; quem espera há mais tempo continua na coluna
       "Data interesse". As linhas da mesma pessoa ficam juntas, da mais antiga
       para a mais nova. */
    var list = [];
    Object.keys(dataEv).forEach(function (eKey) {
      window.faTurmasUtil.esperaAtivas(dataEv[eKey]).forEach(function (e) {
        e._key = eKey;
        list.push(e);
      });
    });
    list.sort(function (a, b) { return cmpNome(a, b) || (a.date || '').localeCompare(b.date || ''); });

    var pessoas = {};
    list.forEach(function (p) { pessoas[p._key] = true; });
    var nPessoas = Object.keys(pessoas).length;

    var hdr = document.createElement('h4');
    /* O selo conta PESSOAS — é quantas cabeças estão esperando, o número que
       se usa para planejar. A linha ao lado abre os dois, porque uma pessoa
       que espera desde três turmas é uma informação diferente de três
       pessoas esperando. */
    hdr.innerHTML = 'Lista de Espera <span class="admin-badge">' + nPessoas + '</span>' +
      (list.length !== nPessoas
        ? '<span class="espera-hdr-det">' + nPessoas + ' pessoa' + (nPessoas !== 1 ? 's' : '') +
          ' · ' + list.length + ' registros (quem passou por mais de uma turma aparece uma vez por turma)</span>'
        : '');
    box.appendChild(hdr);
    box.appendChild(resumoEspera(dataEv, interesseEv, turmasVal));

    if (!list.length) {
      box.insertAdjacentHTML('beforeend', '<p class="admin-empty">Ninguém esperando ativamente agora.</p>');
      box.appendChild(saidosDaFila(dataEv, turmasVal));
      return box;
    }

    box.appendChild(barraExportarEspera(list, turmasVal, evKeyOrNull));

    var wrap = document.createElement('div');
    wrap.className = 'table-scroll-wrap espera-tabela';
    var table = document.createElement('table');
    table.className = 'admin-table';
    table.innerHTML =
      '<thead><tr>' +
        '<th>Nome</th><th>E-mail</th><th>Área</th><th>Data interesse</th><th>Data remoção</th><th>Origem</th><th>Ações</th>' +
      '</tr></thead>';
    var tbody = document.createElement('tbody');

    list.forEach(function (p) {
      var tr = document.createElement('tr');
      /* A data vinha crua do banco ("2026-08-10"), sem hora e fora do
         formato brasileiro usado no resto do painel. A hora está
         gravada junto desde sempre — só não era exibida. */
      var dataFmt = fmtDate(p.date);
      /* A data da saída da turma ganhou coluna própria, ao lado da data
         do interesse. Antes ficava dentro da célula de Origem, misturada
         com o nome da turma e o motivo — dava para ler uma linha, não
         para varrer a coluna e comparar quem espera há mais tempo. Quem
         entrou direto pelo card do site não saiu de turma nenhuma, então
         não tem data de remoção. */
      var orig = origemDaEspera(p, turmasVal);
      var veioDeTurma = orig.veioDeTurma;
      var remocaoFmt = veioDeTurma ? fmtDate(p.migratedAt) : '—';
      /* Quem veio de uma turma tem migratedFrom gravado na migração —
         mostra de qual turma saiu, em vez de deixar o dado invisível
         no banco. */
      var origem = '<span style="color:var(--ink-3)">Entrou pela lista</span>';
      if (veioDeTurma) {
        origem = '<span class="espera-origem">↩ ' + esc(orig.rotulo) + '</span>' +
          (orig.motivo ? '<span class="espera-origem-motivo">' + esc(orig.motivo) + '</span>' : '');
      }
      tr.innerHTML =
        '<td>' + esc(p.name || '—') + '</td>' +
        '<td>' + esc(p.email || '—') + '</td>' +
        '<td>' + esc(p.area || '—') + '</td>' +
        '<td>' + dataFmt + '</td>' +
        '<td>' + remocaoFmt + '</td>' +
        '<td>' + origem + '</td>' +
        '<td></td>';

      /* A célula continua célula de tabela (display:flex nela desmontava a linha, e a coluna saía cortada pela rolagem).
         Um botão só: a caixa pergunta o motivo e o destino — nenhum lugar, ou uma turma como Interessada ou Inscrita. O
         antigo "Mover para turma" (seletor na linha, sempre como Inscrita) fazia a mesma coisa por outro caminho. */
      var tdAcoes = document.createElement('div');
      tdAcoes.className = 'espera-acoes';
      tr.querySelector('td:last-child').appendChild(tdAcoes);

      /* Tirar da lista — com ou sem destino */
      var remBtn = document.createElement('button');
      remBtn.className = 'btn btn--sm espera-tirar-btn';
      remBtn.textContent = 'Tirar da lista';
      remBtn.addEventListener('click', (function (person) {
        return function () {
          var sessRem = window.faAuth && window.faAuth.getSession();
          var registrosPessoa = window.faTurmasUtil.esperaAtivas(dataEv[person._key]).length;
          adminConfirmComMotivo(
            'Tirar ' + person.name + ' da lista de espera?' +
              (registrosPessoa > 1
                ? '\n\nEla tem ' + registrosPessoa +
                  ' registros na fila deste evento, um por turma de origem — e sai de todos eles.'
                : ''),
            MOTIVOS_ESPERA_SAIDA,
            function (motivo, detalhe, turmaEscolhida, para) {
              /* saída com destino: a mesma porta da transferência (valida a turma antes de tirar da fila) */
              if (para && para.tipo === 'turma') {
                movimentarParaTurma({ pessoa: person, eKey: person._key, destino: para.turmaKey, status: para.status,
                  origem: { tipo: 'espera', eventoKey: evKeyOrNull }, motivo: motivo, razao: detalhe || motivoEsperaLabel(motivo) }, adminAlert, loadInterests);
                return;
              }
              var agora = new Date().toISOString();
              /* Tirar da fila é sobre a pessoa NESTE evento — não sobre a
                 linha, mas também não sobre TODOS os eventos: se ela também
                 espera por outro evento, essa espera não é tocada aqui. */
              firebase.database().ref('fa-espera/' + person._key).once('value', function (snapF) {
                var updates = {};
                window.faTurmasUtil.esperaAtivas(snapF.val()).forEach(function (e) {
                  var pertence = evKeyOrNull === null ? !e.eventoKey : e.eventoKey === evKeyOrNull;
                  if (!pertence) return;
                  var b = 'fa-espera/' + person._key + '/' + e._origem + '/';
                  updates[b + 'removed']            = true;
                  updates[b + 'removedDate']        = agora;
                  updates[b + 'motivoSaida']        = motivo;
                  updates[b + 'motivoSaidaDetalhe'] = detalhe || null;
                  updates[b + 'removedByName']      = sessRem ? (sessRem.name || sessRem.email) : null;
                  if (turmaEscolhida && turmaEscolhida.jaFeita) {
                    updates[b + 'jaParticipouTurma']      = turmaEscolhida.key;
                    updates[b + 'jaParticipouTurmaLabel'] = turmaEscolhida.label;
                  }
                });
                firebase.database().ref().update(updates, function (err) {
                  if (err) { adminAlert('Erro ao remover. Tente novamente.'); return; }
                  loadEspera();
                });
              });
            },
            { destinos: true, excluirTurma: '', padrao: 'nenhum' },
            /* A chave da fila é a mesma chave de e-mail usada nas turmas,
               então dá para sugerir a turma que ela já fez. A sugestão
               depende da aba Eventos ter carregado; sem isso a lista
               aparece igual, só sem nada pré-escolhido. */
            ondeJaParticipou(person._key, '')
          );
        };
      })(p));
      tdAcoes.appendChild(remBtn);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    box.appendChild(wrap);
    box.appendChild(saidosDaFila(dataEv, turmasVal));
    return box;
  }

  /* De onde a pessoa veio para a fila: uma só leitura para a tabela e para as exportações. */
  function origemDaEspera(p, turmasVal) {
    var veioDeTurma = !!(p._origem && !window.faTurmasUtil.ehOrigemDireta(p._origem));
    if (!veioDeTurma) return { veioDeTurma: false, chave: 'direta', rotulo: 'Entrou pela lista', motivo: '', dias: '' };
    var t = turmasVal[p._origem] || {};
    return { veioDeTurma: true, chave: p._origem, rotulo: t.label || p._origem.toUpperCase(),
      motivo: p.motivoEntradaDetalhe || motivoEsperaLabel(p.motivoEntrada) || '',
      dias: (t.dias || []).slice().sort().map(function (d) { var x = d.split('-'); return x[2] + '/' + x[1] + '/' + x[0]; }).join(', ') };
  }

  /* Excel e PDF da lista de espera: o evento inteiro ou um recorte por turma de origem. A fila é do EVENTO; a turma só
     existe como a origem de quem saiu dela. Exporta o que está na tela, com a mesma ordem e só quem está esperando agora.
     Nada é gravado. */
  function barraExportarEspera(list, turmasVal, evKeyOrNull) {
    var ev = evKeyOrNull ? EVENTOS_LIST.filter(function (e) { return e.key === evKeyOrNull; })[0] : null;
    var nomeEvento = ev ? ev.nome : 'Sem evento';
    var origens = {};
    list.forEach(function (p) { var o = origemDaEspera(p, turmasVal); origens[o.chave] = o.rotulo; });
    var chaves = Object.keys(origens).sort(function (a, b) {
      if (a === 'direta' || b === 'direta') return a === b ? 0 : (a === 'direta' ? -1 : 1);
      return origens[a].localeCompare(origens[b], 'pt-BR', { numeric: true, sensitivity: 'base' });
    });

    var barra = document.createElement('div');
    barra.className = 'espera-exportar';
    barra.innerHTML = '<label class="gerentes-filtro">Exportar <select class="admin-motivo-select espera-exp-recorte">' +
      '<option value="todas">' + (ev ? 'Evento inteiro' : 'Todos') + '</option>' +
      chaves.map(function (k) { return '<option value="' + esc(k) + '">' + esc(origens[k]) + '</option>'; }).join('') +
      '</select></label>' +
      '<button type="button" class="btn btn--sm espera-exp-excel">&#x1F4CA; Excel</button>' +
      '<button type="button" class="btn btn--sm espera-exp-pdf">&#x1F5A8; Imprimir / PDF</button>';
    var sel = barra.querySelector('.espera-exp-recorte');

    function recorte() {
      var v = sel.value;
      return { rotulo: sel.options[sel.selectedIndex].text,
        linhas: list.filter(function (p) { return v === 'todas' || origemDaEspera(p, turmasVal).chave === v; }) };
    }
    function hojeLocal() {
      var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
      return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
    }
    function slug(s) {
      return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    }
    barra.querySelector('.espera-exp-excel').addEventListener('click', function () {
      var r = recorte();
      toXls(['Evento', 'Origem', 'Data da turma de origem', 'Motivo', 'Nome', 'E-mail', 'Área', 'Data interesse', 'Data remoção'],
        r.linhas.map(function (p) {
          var o = origemDaEspera(p, turmasVal);
          return [nomeEvento, o.rotulo, o.dias, o.motivo, p.name || '', p.email || '', p.area || '', p.date ? fmtDate(p.date) : '', o.veioDeTurma && p.migratedAt ? fmtDate(p.migratedAt) : ''];
        }),
        'lista-espera-' + slug(nomeEvento) + (sel.value === 'todas' ? '' : '-' + slug(r.rotulo)) + '-' + hojeLocal() + '.csv');
    });
    barra.querySelector('.espera-exp-pdf').addEventListener('click', function () {
      var r = recorte();
      imprimirListaEspera(nomeEvento, sel.value === 'todas' ? '' : r.rotulo, r.linhas, turmasVal);
    });
    return barra;
  }

  /* A folha sai sozinha, sem o painel ao lado: diz o evento, o recorte, o total e quando foi gerada. Mesma janela da lista de
     presença: "Salvar como PDF" é o destino da impressão do navegador. */
  function imprimirListaEspera(nomeEvento, nomeRecorte, linhas, turmasVal) {
    var pessoas = {};
    linhas.forEach(function (p) { pessoas[p._key] = true; });
    var nP = Object.keys(pessoas).length;
    var total = nP + ' pessoa' + (nP !== 1 ? 's' : '') + (linhas.length !== nP ? ' · ' + linhas.length + ' registros (quem passou por mais de uma turma aparece uma vez por turma)' : '');
    var meta = [['Evento', nomeEvento], ['Origem', nomeRecorte], ['Total', total], ['Gerado em', new Date().toLocaleString('pt-BR')]]
      .filter(function (l) { return l[1]; })
      .map(function (l) { return '<div><span class="le-rot">' + esc(l[0]) + ':</span> ' + esc(l[1]) + '</div>'; }).join('');
    var corpo = linhas.map(function (p, i) {
      var o = origemDaEspera(p, turmasVal);
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.email) + '</td><td>' + esc(p.area) + '</td><td>' + esc(o.rotulo) +
        (o.motivo ? '<div class="le-motivo">' + esc(o.motivo) + '</div>' : '') + '</td><td>' + esc(p.date ? fmtDate(p.date) : '') + '</td></tr>';
    }).join('');
    var titulo = 'Lista de espera — ' + nomeEvento + (nomeRecorte ? ' — ' + nomeRecorte : '');
    var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(titulo) + '</title>' +
      '<style>' +
      'body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px;}' +
      'h1{font-size:1.3rem;margin:0 0 4px;}' +
      '.le-meta{font-size:.85rem;color:#444;margin-bottom:16px;display:flex;flex-direction:column;gap:2px;}' +
      '.le-rot{font-weight:bold;color:#111;}' +
      '.le-tabela{overflow-x:auto;}' +
      'table{border-collapse:collapse;width:100%;font-size:.78rem;}' +
      'th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top;}' +
      'th{background:#eee;}' +
      'thead{display:table-header-group;}' +
      'tr{break-inside:avoid;}' +
      '.le-motivo{font-size:.7rem;color:#444;font-style:italic;}' +
      '.le-actions{margin-bottom:16px;}' +
      '@media print{.le-actions{display:none;} body{margin:10px;} .le-tabela{overflow:visible;}}' +
      '@page{size:A4 landscape;margin:14mm;}' +
      '</style></head><body>' +
      '<div class="le-actions"><button id="le-print-btn">Imprimir / salvar como PDF</button></div>' +
      '<h1>Lista de espera</h1><div class="le-meta">' + meta + '</div>' +
      '<div class="le-tabela"><table><thead><tr><th>#</th><th>Nome</th><th>E-mail</th><th>Área</th><th>Origem</th><th>Data interesse</th></tr></thead>' +
      '<tbody>' + corpo + '</tbody></table></div></body></html>';
    var win = window.open('', '_blank');
    if (!win) { adminAlert('Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups.'); return; }
    win.document.open();
    win.document.write(html);
    win.document.close();
    var printBtn = win.document.getElementById('le-print-btn');
    if (printBtn) printBtn.addEventListener('click', function () { win.print(); });
  }

  /* Quem saiu da fila. A lista mostra só quem está esperando agora, então
     não havia como responder "e a fulana, que estava aqui?" — nem conferir
     se alguém saiu por engano. Sair da fila nunca apaga nada: o registro
     continua no banco marcado como removido, e é isso que esta seção lê.
     Mesma ideia do filtro "Removidos" que as turmas já têm. */
  function saidosDaFila(dataEspera, turmasVal) {
    var U = window.faTurmasUtil;
    var box = document.createElement('div');

    var saidos = [];
    Object.keys(dataEspera).forEach(function (eKey) {
      U.esperaEntradas(dataEspera[eKey]).forEach(function (e) {
        if (e.removed) { e._key = eKey; saidos.push(e); }
      });
    });
    if (!saidos.length) return box;
    saidos.sort(function (a, b) { return String(b.removedDate || '').localeCompare(String(a.removedDate || '')); });

    var nomeTurma = function (tk) { return (turmasVal[tk] && turmasVal[tk].label) || tk; };
    var linhas = saidos.map(function (p) {
      var veioDeTurma = p._origem && !U.ehOrigemDireta(p._origem);
      var origem = veioDeTurma
        ? '<span class="espera-origem">↩ ' + esc(nomeTurma(p._origem)) + '</span>'
        : '<span class="espera-origem-card">Entrou pela lista</span>';
      var destino = p.movedToTurma
        ? '<span class="destino-badge destino-turma">' + esc(TURMAS_LIST.some(function (x) { return x.key === p.movedToTurma; }) ? destinoPorExtenso(p.movedToTurma) : nomeTurma(p.movedToTurma)) +
          (p.movedToStatus ? ' · como ' + (p.movedToStatus === 'inscrito' ? 'Inscrita' : 'Interessada') : '') + '</span>'
        : '<span class="destino-badge destino-saiu">Saiu da fila</span>';
      var motivo = p.motivoSaidaDetalhe || (p.motivoSaida ? motivoEsperaLabel(p.motivoSaida) : '') ||
        (p.movedToTurma ? 'Movida para turma' : '<span class="removido-sem-motivo">motivo não registrado</span>');
      /* Só se afirma o que está gravado: o nome de quem tirou (saída pelo
         painel) ou a marca de saída pelo site. Sem nenhum dos dois, nada é
         dito — mesma regra da tabela de quem saiu das turmas. */
      var quem = p.removedByName ? 'por ' + p.removedByName
        : p.removedBySelf        ? 'pela própria pessoa'
        : '';
      quem = quem ? '<span class="removido-por">' + esc(quem) + '</span>' : '';
      /* Sair da fila é reversível e fica no histórico; isto aqui não. Só
         aparece em quem já saiu, então excluir de vez exige duas decisões
         separadas — mesma regra da exclusão de registro nas turmas. */
      var excluir = '<button class="registro-del-btn" data-ekey="' + p._key +
        '" data-origem="' + esc(p._origem) + '" data-name="' + esc(p.name || p.email) + '">&#x1F5D1; excluir registro</button>';
      return '<tr><td>' + esc(p.name || '—') + '</td><td>' + esc(p.email || '—') + '</td><td>' +
        esc(p.area || '—') + '</td><td>' + fmtDate(p.date) + '</td><td>' + origem + '</td><td>' +
        fmtDate(p.removedDate) + '</td><td>' + destino + '</td><td>' + motivo + quem + excluir + '</td></tr>';
    }).join('');

    box.innerHTML =
      '<details class="espera-saidos"><summary>Saíram da fila (' + saidos.length + ')</summary>' +
      '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr>' +
      '<th>Nome</th><th>E-mail</th><th>Área</th><th>Data interesse</th><th>Origem</th>' +
      '<th>Saiu em</th><th>Destino</th><th>Motivo</th>' +
      '</tr></thead><tbody>' + linhas + '</tbody></table></div></details>';

    box.addEventListener('click', function (e) {
      var b = e.target.closest('.registro-del-btn');
      if (b) excluirRegistroDaFila(b.dataset.ekey, b.dataset.origem, b.dataset.name);
    });
    return box;
  }

  /* Apaga de vez um registro da fila. Existe para o que nunca foi uma espera
     de verdade — teste e duplicado. Sair da fila só marca como removido, e o
     registro continua aparecendo em "Saíram da fila" para sempre; um teste
     não deveria ocupar essa lista. Some só a entrada daquela origem: o
     cadastro da pessoa e os registros dela nas turmas não são tocados. */
  function excluirRegistroDaFila(eKey, origem, nome) {
    adminConfirm(
      'Excluir definitivamente o registro de ' + nome + ' na lista de espera?\n\n' +
      'Não é o mesmo que remover da fila: ele some de "Saíram da fila" e do banco, sem deixar histórico.\n\n' +
      'Use para registro de teste ou duplicado. Essa ação não pode ser desfeita.',
      function () {
        /* Registro antigo, anterior à separação por origem, mora na raiz do
           nó da pessoa — nesse caso é o nó inteiro que sai. */
        firebase.database().ref('fa-espera/' + eKey).once('value', function (snap) {
          var v = snap.val();
          var alvo = (v && v.email) ? ('fa-espera/' + eKey) : ('fa-espera/' + eKey + '/' + origem);
          firebase.database().ref(alvo).remove(function (err) {
            if (err) { adminAlert('Erro ao excluir. Tente novamente.'); return; }
            loadEspera();
          });
        });
      });
  }

  /* ── Conferência da fila ────────────────────────────────────────────────
     Dois números que nunca fecham por construção: fa-espera guarda uma
     entrada POR PESSOA, e cada turma registra uma saída POR TURMA. Quem foi
     mandada para a fila a partir de duas turmas conta duas vezes lá e uma
     aqui.

     Só que parte dessa diferença é perda de verdade: mandar alguém para a
     fila grava o registro inteiro por cima do anterior, então a segunda
     migração apaga a turma de origem, o motivo e — o que mais dói — a DATA
     do primeiro interesse, que é justamente o que define a ordem de chegada.
     Este bloco mede isso antes de qualquer conserto: separa o que é
     diferença esperada do que é registro engolido. */
  function resumoEspera(dataEspera, interesse, turmasVal) {
    var box = document.createElement('div');
    box.className = 'espera-resumo';
    var U = window.faTurmasUtil;

    /* Linhas ativas na fila (uma por pessoa E origem) e quantas cabeças são. */
    var linhas = [], pessoasNaFila = {};
    Object.keys(dataEspera).forEach(function (eKey) {
      U.esperaAtivas(dataEspera[eKey]).forEach(function (e) {
        e._key = eKey; linhas.push(e); pessoasNaFila[eKey] = true;
      });
    });
    /* Conta TODAS as entradas pelo card, inclusive as que já saíram: a
       pergunta "alguém entrou direto pela lista?" não se responde olhando só
       quem continua esperando. */
    var diretasTotal = 0;
    Object.keys(dataEspera).forEach(function (eKey) {
      U.esperaEntradas(dataEspera[eKey]).forEach(function (e) {
        if (U.ehOrigemDireta(e._origem)) diretasTotal++;
      });
    });

    /* Uma saída por pessoa E por turma — é o que os filtros das turmas somam. */
    var saidas = [];
    Object.keys(interesse).forEach(function (tk) {
      Object.keys(interesse[tk] || {}).forEach(function (k) {
        var r = interesse[tk][k];
        if (r && r.removed && r.movedToEspera) {
          saidas.push({ eKey: k, turma: tk, nome: r.name || k, desde: r.date, quando: r.removedDate });
        }
      });
    });
    var pessoasSaidas = {};
    saidas.forEach(function (x) { pessoasSaidas[x.eKey] = true; });

    function entradaDa(eKey, turma) {
      var todas = U.esperaEntradas(dataEspera[eKey]);
      for (var i = 0; i < todas.length; i++) if (todas[i]._origem === turma) return todas[i];
      return null;
    }

    var naFila = [], saiuDaFila = [], foiParaTurma = [], engolidas = [], semRastro = [];
    saidas.forEach(function (x) {
      var e = entradaDa(x.eKey, x.turma);
      if (!e) {
        (U.esperaEntradas(dataEspera[x.eKey]).length ? engolidas : semRastro).push(x);
        return;
      }
      if (e.movedToTurma) { foiParaTurma.push(x); return; }
      if (e.removed)      { saiuDaFila.push(x);   return; }
      naFila.push(x);
    });

    var nomeTurma = function (tk) { return (turmasVal[tk] && turmasVal[tk].label) || tk; };
    var item = function (rot, n, cls) {
      return '<span class="espera-resumo-item' + (cls ? ' ' + cls : '') + '"><strong>' + n + '</strong> ' + esc(rot) + '</span>';
    };

    var html = '<div class="espera-resumo-titulo">Conferência da fila</div><div class="espera-resumo-linha">' +
      item('pessoas na fila', Object.keys(pessoasNaFila).length) +
      item('registros na fila (um por turma de origem)', linhas.length) +
      item('saídas para a espera registradas nas turmas', saidas.length) +
      item('pessoas distintas nessas saídas', Object.keys(pessoasSaidas).length) +
      '</div>';

    html += '<div class="espera-resumo-linha">' +
      item('com registro próprio na fila', naFila.length) +
      item('já foram da fila para uma turma', foiParaTurma.length) +
      item('foram removidas da fila', saiuDaFila.length) +
      item('registros vindos do card do site', diretasTotal) +
      /* "Sem rastro" é o único que continua sendo alarme: se aparecer, é
         coisa nova e inexplicada. Vermelho só quando houver. */
      item('sem rastro na fila', semRastro.length, semRastro.length ? 'ruim' : '') +
      '</div>';

    /* As saídas engolidas são de antes da separação por origem — número
       fechado, que não cresce mais. Ficavam em vermelho na linha principal e
       pareciam alarme pendente todo dia; viraram nota de rodapé, que é o que
       são: história registrada, não pendência. */
    if (engolidas.length) {
      html += '<p class="espera-resumo-nota">' + engolidas.length + ' saída' + (engolidas.length !== 1 ? 's' : '') +
        ' de antes da separação por turma não tem registro próprio na fila: naquela época uma segunda migração' +
        ' escrevia por cima da primeira. É um número fechado — a estrutura atual não produz mais nenhum.</p>';
    }

    var problemas = engolidas.concat(semRastro);
    if (problemas.length) {
      html += '<details class="espera-resumo-det"><summary>Ver quais são</summary><ul>';
      problemas.sort(function (a, b) { return (a.nome || '').localeCompare(b.nome || '', 'pt-BR'); })
        .forEach(function (x) {
          html += '<li>' + esc(x.nome) + ' — saiu da <strong>' + esc(nomeTurma(x.turma)) + '</strong> em ' + fmtDate(x.quando) +
            ', com interesse desde ' + fmtDate(x.desde) + '.</li>';
        });
      html += '</ul></details>';
    } else {
      html += '<p class="espera-resumo-nota">Toda saída para a espera tem o seu registro na fila.</p>';
    }

    box.innerHTML = html;
    return box;
  }

  function migrarParaEspera(turmaKey, eKey, person, motivo, detalhe, subst) {
    var sess = window.faAuth && window.faAuth.getSession();
    var now  = new Date().toISOString();
    var alvo = 'fa-espera/' + eKey + '/' + turmaKey;
    /* Lê o que já existe NESTA origem antes de gravar: sair da mesma turma
       duas vezes tem que continuar sendo um registro só, e com a data mais
       antiga das duas. Sem isso a pessoa perderia lugar na fila por um
       segundo clique. */
    firebase.database().ref(alvo).once('value', function (snapAtual) {
      migrarParaEsperaGravar(turmaKey, eKey, person, motivo, detalhe, subst, sess, now, alvo, snapAtual.val());
    });
  }

  function migrarParaEsperaGravar(turmaKey, eKey, person, motivo, detalhe, subst, sess, now, alvo, atual) {
    var updates = {};
    /* Remove da turma (soft-delete) */
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removed']            = true;
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removedDate']        = now;
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removedReason']      = 'Movida para lista de espera — ' + (detalhe || motivoEsperaLabel(motivo));
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/movedToEspera']      = true;
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removedMotivo']      = motivo || null;
    if (subst) {
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/substituidaPor']      = subst.email || null;
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/substituidaPorNome']  = subst.name  || null;
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/substituidaEm']       = now;
      updates['turmas-interesse/' + turmaKey + '/' + eKey + '/substituidaPorAdmin'] = sess ? (sess.name || sess.email) : null;
    }
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removedByAdmin']     = sess ? sess.email : null;
    updates['turmas-interesse/' + turmaKey + '/' + eKey + '/removedByAdminName'] = sess ? (sess.name || sess.email) : null;
    /* Entra na fila sob a ORIGEM, preservando a data original de interesse —
       e, se já houver registro desta mesma turma, fica a mais antiga. */
    var dataFila = person.date;
    if (atual && atual.date && (!dataFila || atual.date < dataFila)) dataFila = atual.date;
    updates[alvo] = {
      name: person.name, email: person.email, area: person.area || '',
      date: dataFila,             /* data original — não a data de migração */
      migratedAt: (atual && atual.migratedAt) || now,
      migratedFrom: turmaKey,
      /* A fila é do evento da turma de origem — sem isso, a pessoa some da
         Lista de Espera desse evento e não dá pra oferecer "mover para
         turma" só dentro do mesmo evento que ela realmente está esperando. */
      eventoKey: turmaEventoKey(turmaKey) || null,
      motivoEntrada: motivo || null,
      motivoEntradaDetalhe: detalhe || null,
      migratedByName: sess ? (sess.name || sess.email) : null,
      removed: false
    };
    firebase.database().ref().update(updates, function (err) {
      if (err) { adminAlert('Erro ao migrar. Tente novamente.'); return; }
      loadInterests();
    });
  }

  /* ---- Escolha da turma de destino ------------------------------------------
     Uma lista só para todo lugar que manda alguém PARA uma turma (Remover com destino da turma e Tirar da
     lista de espera): agrupada por evento — há "Turma 1" em vários, e o nome sozinho é ambíguo —, cada opção com as
     datas dos encontros, a situação e as vagas. Turma realizada (encerrada) não entra. Vagas = interesse + inscrição não
     removidos, o mesmo critério da regra de lotação (regrasDeEntrada). */
  function rotuloTurmaDestino(t) {
    var ev = EVENTOS_LIST.filter(function (e) { return e.key === t.eventoKey; })[0];
    var v = window.faTurmasUtil.vagasEfetivas(t, ev);
    var ocup = Object.values((_interessesAdmin || {})[t.key] || {}).filter(function (r) { return r && !r.removed && r.status !== 'removido'; }).length;
    var sit = ((_configTurmasAdmin || {})[t.key] || {}).finalizada ? 'interesse encerrado' : 'aberta';
    var vagas = !v ? 'sem limite de vagas' : (ocup >= v ? 'lotada (' + ocup + '/' + v + ')' : (v - ocup) + ' vaga' + (v - ocup !== 1 ? 's' : '') + ' de ' + v);
    return t.label + ' · ' + datasDaTurma(t) + ' · ' + sit + ' · ' + vagas;
  }
  function opcoesTurmaDestino(excluirKey) {
    var cfgs = _configTurmasAdmin || {};
    var serve = function (t) { return t.key !== excluirKey && !(cfgs[t.key] || {}).encerrada && !window.faTurmasUtil.turmaCancelada(cfgs[t.key]); };
    var grupo = function (nome, ts) {
      return ts.length ? '<optgroup label="' + esc(nome) + '">' + ts.map(function (t) {
        return '<option value="' + esc(t.key) + '" data-label="' + esc(t.label) + '">' + esc(rotuloTurmaDestino(t)) + '</option>';
      }).join('') + '</optgroup>' : '';
    };
    var html = EVENTOS_LIST.map(function (ev) {
      return grupo(ev.nome, TURMAS_LIST.filter(function (t) { return t.eventoKey === ev.key && serve(t); }));
    }).join('');
    return html + grupo('Sem evento', TURMAS_LIST.filter(function (t) {
      return serve(t) && !EVENTOS_LIST.some(function (e) { return e.key === t.eventoKey; });
    }));
  }
  /* o destino escrito por inteiro, para o resumo da escolha e para o registro: "EVENTO › Turma 3 · datas" */
  function destinoPorExtenso(turmaKey) {
    var t = TURMAS_LIST.filter(function (x) { return x.key === turmaKey; })[0];
    if (!t) return turmaKey;
    var ev = eventoLabel(t.eventoKey);
    return (ev && ev !== t.eventoKey ? ev + ' › ' : '') + t.label + ' · ' + datasDaTurma(t);
  }

  /* ---- Movimentação: sair de uma turma (ou da fila) e entrar em outra turma ---------------------------------------
     A porta única da transferência. Ordem fixa, e NADA é gravado antes do fim:
       1. o destino passa pela porta do painel (portaDoAdmin: público, participação, uma turma por pessoa, lotação — com
          exceção e motivo), sem contar contra ela a turma de onde está saindo (ignorarTurma);
       2. relê do banco a origem (ainda está lá?) e o destino (já está lá? → recusa, sem duplicar);
       3. Inscrita no destino tira a inscrição em outra turma, com aviso — a exclusividade do Confirmar;
       4. UMA gravação multi-caminho: a saída da origem, a entrada no destino, a fila do evento de destino (quem arranja
          vaga não espera mais por ele) e uma linha no histórico (turmas-interesse-log) de cada lado. O Realtime Database
          aplica tudo ou nada: falhou, a pessoa continua exatamente onde estava.
     A data do interesse ORIGINAL vai para o destino (a ordem de chegada não se perde); a da movimentação fica à parte
     (movimentadaEm), assim como de onde veio, a situação, o motivo e quem fez (movimentadaDe).
     mv = { pessoa: { name, email, area, date }, eKey, destino, status: 'interessado' | 'inscrito', motivo, razao, subst,
            origem: { tipo: 'turma', turmaKey } | { tipo: 'espera', eventoKey (null = fila sem evento) } } */
  var _movimentando = {};
  function movimentarParaTurma(mv, onErro, onFeito) {
    var sess = window.faAuth && window.faAuth.getSession();
    var eKey = mv.eKey, dest = mv.destino, origem = mv.origem || {}, nome = (mv.pessoa && mv.pessoa.name) || 'Essa pessoa';
    var deTurma = origem.tipo === 'turma' ? origem.turmaKey : '';
    if (!sess) { onErro('Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo. Nada foi gravado.'); return; }
    if (!dest || !TURMAS_LIST.some(function (t) { return t.key === dest; })) { onErro('Escolha a turma de destino. Nada foi gravado.'); return; }
    if (dest === deTurma) { onErro('A turma de destino é a mesma de onde ela está saindo. Nada foi gravado.'); return; }
    if (((_configTurmasAdmin || {})[dest] || {}).encerrada) { onErro('"' + turmaLabel(dest) + '" já foi realizada — não recebe mais ninguém. Nada foi gravado.'); return; }
    if (turmaEstaCancelada(dest)) { onErro('"' + turmaLabel(dest) + '" foi cancelada: não recebe mais ninguém. Nada foi gravado.'); return; }
    if (mv.status !== 'interessado' && mv.status !== 'inscrito') { onErro('Escolha se ela entra como Interessada ou Inscrita. Nada foi gravado.'); return; }
    /* dois cliques (ou duas confirmações seguidas) não fazem duas transferências da mesma pessoa: a trava vale da porta
       aprovada até a gravação terminar (antes disso só há caixas de diálogo, que se cancelam sem gravar nada) */
    if (_movimentando[eKey]) { onErro('Já há uma movimentação de ' + nome + ' em andamento. Aguarde terminar.'); return; }
    var falhar = function (m) { delete _movimentando[eKey]; onErro(m); };
    var db = firebase.database(), destEv = turmaEventoKey(dest);

    portaDoAdmin(dest, eKey, nome, sess, { ignorarTurma: deTurma }, onErro, function (res) {
      if (_movimentando[eKey]) { onErro('Já há uma movimentação de ' + nome + ' em andamento. Aguarde terminar.'); return; }
      _movimentando[eKey] = true;
      var lerOrigem = deTurma ? db.ref('turmas-interesse/' + deTurma + '/' + eKey).once('value') : Promise.resolve(null);
      Promise.all([lerOrigem, db.ref('turmas-interesse/' + dest + '/' + eKey).once('value'), db.ref('fa-espera/' + eKey).once('value')]).then(function (s) {
        var regOrigem = s[0] && s[0].val(), regDest = s[1].val(), fila = window.faTurmasUtil.esperaAtivas(s[2].val());
        if (deTurma && (!regOrigem || regOrigem.removed)) { falhar(nome + ' já não está em "' + turmaLabel(deTurma) + '" — a tela estava desatualizada. Nada foi gravado.'); return; }
        if (regDest && !regDest.removed && regDest.status !== 'removido') {
          falhar(nome + ' já está em "' + turmaLabel(dest) + '" (' + (regDest.status === 'inscrito' ? 'inscrita' : 'interessada') + '). Nada foi gravado.'); return;
        }
        var daFila = origem.tipo === 'espera' ? fila.filter(function (e) {
          return origem.eventoKey === null ? !e.eventoKey : e.eventoKey === origem.eventoKey;
        }) : [];
        if (origem.tipo === 'espera' && !daFila.length) { falhar(nome + ' já não está nesta lista de espera — a tela estava desatualizada. Nada foi gravado.'); return; }
        if (mv.status !== 'inscrito') { gravar([], []); return; }
        lerNaoVaiFazer(dest, [eKey], function (naoVai) {
        checkOutrasTurmas(dest, [eKey], function (todas) {
          var overlaps = todas.filter(function (o) { return o.turma !== deTurma; });
          var avisoNv = avisoNaoVaiFazer(naoVai);
          if (!overlaps.length && !avisoNv) { gravar([], naoVai); return; }
          var lista = overlaps.map(function (o) { return '• já está inscrita na "' + turmaLabel(o.turma) + '"'; }).join('\n');
          /* cancelar o aviso devolve a trava: a pessoa continua onde estava */
          adminConfirm('Transferir ' + nome + ' para "' + turmaLabel(dest) + '" como Inscrita?' +
            (overlaps.length ? '\n\nEla já é inscrita em outra turma. Se continuar, essa outra inscrição será removida automaticamente (ninguém pode ficar inscrita em mais de uma):\n\n' + lista : '') + avisoNv,
            function () { gravar(overlaps, naoVai); }, function () { delete _movimentando[eKey]; });
        });
        });

        function gravar(overlaps, naoVai) {
          var now = new Date().toISOString(), por = sess.name || sess.email, updates = {};
          if (mv.status === 'inscrito') retirarNaoVaiFazer(updates, naoVai, dest, sess, function () { return nome; });
          var dataOriginal = (origem.tipo === 'turma' ? (regOrigem && regOrigem.date) : daFila.map(function (e) { return e.date; }).filter(Boolean).sort()[0]) ||
            (mv.pessoa && mv.pessoa.date) || now;
          var situacaoOrigem = origem.tipo === 'espera' ? 'lista de espera'
            : (regOrigem.status === 'inscrito' && regOrigem.confirmedByAdmin ? 'inscrita' : 'interessada');
          var de = {
            tipo: origem.tipo, turma: deTurma || null, turmaLabel: deTurma ? turmaLabel(deTurma) : null,
            eventoKey: (deTurma ? turmaEventoKey(deTurma) : origem.eventoKey) || null,
            evento: (deTurma ? eventoLabel(turmaEventoKey(deTurma)) : (origem.eventoKey ? eventoLabel(origem.eventoKey) : null)) || null,
            situacao: situacaoOrigem, motivo: mv.motivo || null, motivoTexto: mv.razao || null, por: sess.email, porNome: por, em: now
          };
          var para = { turma: dest, turmaLabel: turmaLabel(dest), eventoKey: destEv || null, evento: eventoLabel(destEv) || null, situacao: mv.status };
          var pessoa = { name: (regOrigem && regOrigem.name) || mv.pessoa.name, email: (regOrigem && regOrigem.email) || mv.pessoa.email, area: (regOrigem && regOrigem.area) || mv.pessoa.area || '' };

          var reg = registroInscricaoAdmin(pessoa, mv.status, sess, dataOriginal);
          if (mv.status === 'inscrito') reg.confirmedDate = now;
          reg.movimentadaEm = now;
          reg.movimentadaDe = de;
          if (origem.tipo === 'espera') reg.fromEspera = true;
          if (res.acima) reg.acimaDasVagas = res.acima;
          if (res.excecao) reg.excecaoAdmin = res.excecao;
          updates['turmas-interesse/' + dest + '/' + eKey] = reg;

          if (deTurma) {
            var b = 'turmas-interesse/' + deTurma + '/' + eKey + '/';
            updates[b + 'removed'] = true;
            updates[b + 'removedDate'] = now;
            updates[b + 'removedReason'] = mv.razao || ('Transferida para ' + destinoPorExtenso(dest));
            updates[b + 'removedMotivo'] = mv.motivo || null;
            updates[b + 'removedParaTurma'] = dest;
            updates[b + 'removedParaTurmaLabel'] = destinoPorExtenso(dest) + ' · como ' + (mv.status === 'inscrito' ? 'Inscrita' : 'Interessada');
            updates[b + 'removedParaStatus'] = mv.status;
            updates[b + 'removedByAdmin'] = sess.email;
            updates[b + 'removedByAdminName'] = por;
            if (mv.subst) {
              updates[b + 'substituidaPor'] = mv.subst.email || null;
              updates[b + 'substituidaPorNome'] = mv.subst.name || null;
              updates[b + 'substituidaEm'] = now;
              updates[b + 'substituidaPorAdmin'] = por;
            }
          }
          overlaps.forEach(function (o) {
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removed'] = true;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedDate'] = now;
            updates['turmas-interesse/' + o.turma + '/' + o.eKey + '/removedReason'] = 'Inscrita automaticamente na turma "' + turmaLabel(dest) + '"';
          });
          /* a fila de onde saiu e a do evento de destino (e as sem evento, que arranjar vaga resolve) — a de outro evento
             continua: esperar por outro evento é outra coisa */
          fila.forEach(function (e) {
            var daOrigem = daFila.indexOf(e) !== -1;
            if (!daOrigem && e.eventoKey && e.eventoKey !== destEv) return;
            var f = 'fa-espera/' + eKey + '/' + e._origem + '/';
            updates[f + 'removed'] = true;
            updates[f + 'removedDate'] = now;
            updates[f + 'movedToTurma'] = dest;
            updates[f + 'movedToStatus'] = mv.status;
            updates[f + 'removedByName'] = por;
            if (daOrigem && mv.motivo && mv.motivo !== 'movida_turma') {
              updates[f + 'motivoSaida'] = mv.motivo;
              updates[f + 'motivoSaidaDetalhe'] = mv.razao || null;
            }
          });
          /* histórico: uma linha de cada lado; o registro anterior que a pessoa tinha no destino (saída antiga) vai junto,
             porque a entrada nova grava por cima dele */
          var linha = function (action) {
            return { name: pessoa.name, email: pessoa.email, area: pessoa.area, action: action, date: now, adminName: por,
              de: de, para: para, motivo: mv.razao || null };
          };
          var logDest = linha('transferida_entrada');
          if (regDest) logDest.registroAnterior = regDest;
          updates['turmas-interesse-log/' + dest + '/' + eKey + '/' + db.ref('turmas-interesse-log/' + dest + '/' + eKey).push().key] = logDest;
          if (deTurma) updates['turmas-interesse-log/' + deTurma + '/' + eKey + '/' + db.ref('turmas-interesse-log/' + deTurma + '/' + eKey).push().key] = linha('transferida_saida');

          db.ref().update(updates, function (err) {
            delete _movimentando[eKey];
            if (err) { onErro('Erro ao gravar a movimentação de ' + nome + '. Nada foi gravado — ela continua onde estava. Tente novamente.'); return; }
            onFeito();
          });
        }
      }, function () { falhar('Não consegui ler a situação atual de ' + nome + ' no banco. Recarregue a página e tente de novo. Nada foi gravado.'); });
    });
  }

  /* ---- Treinamentos ------------------------------------------------------
     Um treinamento pertence a UM OU MAIS eventos, e quem está inscrita numa
     turma de qualquer um desses eventos tem acesso a ele. Antes o Treinamento
     era uma página só, liberada para qualquer pessoa "enrolled" — o que
     funcionava por acidente, enquanto existia um treinamento só: no dia em que
     existisse um segundo, quem fez o evento A veria o treinamento do evento B.

     O registro guarda nome e a quais eventos pertence; o conteúdo (afirmações
     e patentes) vem do catálogo em game-data.js pela chave conteudoKey. */
  var TREINAMENTOS_LIST = [];

  function conteudosDisponiveis() {
    var cat = window.faGameConteudos || {};
    return Object.keys(cat).map(function (k) {
      return { key: k, nome: (cat[k] && cat[k].NOME) || k };
    });
  }

  function loadTreinamentosList(cb) {
    firebase.database().ref('treinamentos').once('value', function (snap) {
      var val = snap.val() || {};
      TREINAMENTOS_LIST = Object.keys(val).map(function (key) {
        var t = val[key] || {};
        return {
          key: key, nome: t.nome || key, conteudoKey: t.conteudoKey || '', link: t.link || '',
          eventos: t.eventos || {}, order: t.order || 0
        };
      }).sort(function (a, b) { return a.order - b.order; });
      cb();
    });
  }

  /* O treinamento existente nunca esteve no banco: era a página aberta a
     qualquer pessoa inscrita. Sem esta migração, o deploy tiraria o acesso de
     todo mundo de uma vez. Ela cria o registro já ligado a TODOS os eventos
     que existem hoje — preservando exatamente quem enxerga o treinamento
     agora. Evento criado depois não entra sozinho: é justamente a decisão que
     passa a ser sua. Roda uma vez; havendo qualquer treinamento, não faz nada. */
  function seedTreinamentoPadrao(cb) {
    firebase.database().ref('treinamentos').once('value', function (snap) {
      if (snap.exists() && Object.keys(snap.val() || {}).length) { cb && cb(); return; }
      firebase.database().ref('eventos').once('value', function (evSnap) {
        var eventos = {};
        Object.keys(evSnap.val() || {}).forEach(function (k) { eventos[k] = true; });
        var cat = conteudosDisponiveis()[0];
        firebase.database().ref('treinamentos').push().set({
          nome: (cat && cat.nome) || 'Treinamento',
          conteudoKey: (cat && cat.key) || '',
          eventos: eventos,
          order: Date.now(),
          createdAt: new Date().toISOString()
        }, function () { cb && cb(); });
      });
    });
  }

  /* Conteúdo próprio de cada treinamento (nó treinamentos-conteudo), criado
     aqui no painel. O catálogo em código continua existindo para o
     treinamento Jedi; o que muda é que agora dá para criar um treinamento
     novo sem depender de deploy. */
  var TREINO_CONTEUDOS = {};

  function loadTreinoConteudos(cb) {
    firebase.database().ref('treinamentos-conteudo').once('value', function (snap) {
      TREINO_CONTEUDOS = snap.val() || {};
      cb();
    }, function () { TREINO_CONTEUDOS = {}; cb(); });
  }

  /* O MESMO critério que a página do treinamento usa para decidir se dá para
     responder (window.faTreinoConteudo, em game-data.js). Um critério só: se
     o painel tivesse o seu, ele diria "pronto" numa tela onde a pessoa vê um
     quiz sem pergunta. */
  function conteudoProprioDe(t) {
    var c = window.faTreinoConteudo;
    if (!c) return null;
    return c.normalizar(TREINO_CONTEUDOS[t.key] || {});
  }
  function problemasDoTreinamento(t) {
    var c = window.faTreinoConteudo;
    if (!c || t.conteudoKey) return [];   /* conteúdo do código é sempre completo */
    return c.problemas(conteudoProprioDe(t));
  }

  function loadTreinamentos() {
    var c = document.getElementById('adminTreinamentos');
    if (!c) return;
    loadEventosList(function () {
      loadTreinamentosList(function () {
        loadTreinoConteudos(function () { renderTreinamentos(c); });
      });
    });
  }

  function renderTreinamentos(c) {
    c.innerHTML = '';

    var btnWrap = document.createElement('div');
    btnWrap.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px';
    var novoBtn = document.createElement('button');
    novoBtn.className = 'btn btn--sm btn--primary';
    novoBtn.innerHTML = '+ Novo treinamento';
    novoBtn.addEventListener('click', function () { openTreinamentoFormModal(null); });
    btnWrap.appendChild(novoBtn);
    c.appendChild(btnWrap);

    var intro = document.createElement('p');
    intro.className = 'admin-empty';
    intro.style.marginBottom = '18px';
    intro.textContent = 'Cada treinamento pertence a um ou mais eventos. Quem está inscrita numa turma de qualquer um desses eventos passa a ver esse treinamento — e só ele.';
    c.appendChild(intro);

    if (!TREINAMENTOS_LIST.length) {
      c.insertAdjacentHTML('beforeend', '<p class="admin-empty">Nenhum treinamento cadastrado. Clique em "+ Novo treinamento" para criar.</p>');
      return;
    }

    TREINAMENTOS_LIST.forEach(function (t) {
      var evKeys = Object.keys(t.eventos || {}).filter(function (k) { return t.eventos[k]; });
      var card = document.createElement('div');
      card.style.cssText = 'border:1px solid var(--line-strong);border-radius:8px;margin-bottom:14px;padding:16px 18px';

      var chips = evKeys.length
        ? evKeys.map(function (k) {
            return '<span class="destino-badge destino-turma">' + esc(eventoLabel(k)) + '</span>';
          }).join(' ')
        : '<span class="removido-sem-motivo">nenhum evento associado — ninguém vê este treinamento</span>';

      var conteudo = conteudosDisponiveis().filter(function (x) { return x.key === t.conteudoKey; })[0];
      var proprio = !t.conteudoKey;
      var faltas = problemasDoTreinamento(t);
      var linhaConteudo;
      if (proprio) {
        var cc = conteudoProprioDe(t) || { BLOCOS: [], RANKS: [], PONTO_MAX: 3 };
        var nAfirm = window.faTreinoConteudo ? window.faTreinoConteudo.totalAfirmacoes(cc) : 0;
        linhaConteudo = 'Conteúdo próprio — ' + nAfirm + ' afirmaç' + (nAfirm === 1 ? 'ão' : 'ões') +
          ' · ' + cc.RANKS.length + ' patente' + (cc.RANKS.length === 1 ? '' : 's');
      } else {
        linhaConteudo = 'Conteúdo: ' + (conteudo
          ? esc(conteudo.nome) + ' <span style="color:var(--ink-3)">(do código)</span>'
          : '<span class="removido-sem-motivo">conteúdo "' + esc(t.conteudoKey) + '" não existe no catálogo</span>');
      }

      /* Um treinamento associado a eventos mas sem conteúdo pronto não chega
         a ninguém. Sem dizer isso aqui, ela marcaria o evento, ninguém veria
         nada e a tela não daria pista nenhuma do motivo. */
      var aviso = faltas.length
        ? '<div class="treino-falta">⚠ Ainda não aparece para ninguém. Falta: ' +
            faltas.map(function (f) { return esc(f); }).join('; ') + '.</div>'
        : '';

      card.innerHTML =
        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px">' +
          '<span style="flex:1;min-width:180px;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' + esc(t.nome) + '</span>' +
        '</div>' +
        '<div style="font-size:.8rem;color:var(--ink-2);margin-bottom:8px">' + linhaConteudo + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + chips + '</div>' +
        aviso;

      var acoes = document.createElement('div');
      acoes.style.cssText = 'display:flex;gap:8px;margin-top:14px;flex-wrap:wrap';
      var editBtn = document.createElement('button');
      editBtn.className = 'btn btn--sm';
      editBtn.style.cssText = 'padding:4px 10px;font-size:.72rem';
      editBtn.innerHTML = '&#x270E; Editar';
      editBtn.addEventListener('click', function () { openTreinamentoFormModal(t); });
      var conteudoBtn = null;
      if (proprio) {
        conteudoBtn = document.createElement('button');
        conteudoBtn.className = 'btn btn--sm';
        conteudoBtn.style.cssText = 'padding:4px 10px;font-size:.72rem';
        conteudoBtn.innerHTML = '&#x270E; Editar conteúdo';
        conteudoBtn.addEventListener('click', function () { openTreinoConteudoModal(t); });
      }
      var delBtn = document.createElement('button');
      delBtn.className = 'btn btn--sm';
      delBtn.style.cssText = 'padding:4px 10px;font-size:.72rem;border-color:rgba(255,80,80,.5);color:#ff8080';
      delBtn.textContent = '🗑 Excluir';
      delBtn.addEventListener('click', function () { excluirTreinamento(t); });
      acoes.appendChild(editBtn);
      if (conteudoBtn) acoes.appendChild(conteudoBtn);
      acoes.appendChild(delBtn);
      card.appendChild(acoes);
      c.appendChild(card);
    });
  }

  function openTreinamentoFormModal(existing) {
    var isEdit = !!existing;
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';

    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:480px;width:90%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';

    /* Primeira opção: conteúdo criado aqui. É o caminho para um treinamento
       novo — o catálogo em código só cresce com deploy. */
    var conteudoOpts = '<option value="">Conteúdo próprio (escrito aqui no painel)</option>' +
      conteudosDisponiveis().map(function (x) {
        return '<option value="' + esc(x.key) + '">' + esc(x.nome) + ' (do código)</option>';
      }).join('');

    var eventosHtml = EVENTOS_LIST.length
      ? EVENTOS_LIST.map(function (ev) {
          return '<label style="display:flex;align-items:center;gap:8px;font-size:.85rem;color:var(--ink-2);cursor:pointer">' +
            '<input type="checkbox" class="treino-ev" value="' + esc(ev.key) + '" style="cursor:pointer" />' +
            '<span>' + esc(ev.nome) + '</span></label>';
        }).join('')
      : '<p class="admin-empty" style="margin:0">Nenhum evento cadastrado ainda. Crie um evento na aba Eventos primeiro.</p>';

    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' + (isEdit ? 'Editar Treinamento' : 'Novo Treinamento') + '</h3>' +
      '<label class="auth-label">Nome do treinamento<input type="text" id="treinoFormNome" placeholder="Ex: Treinamento Jedi" autocomplete="off" /></label>' +
      '<label class="auth-label">Conteúdo<select id="treinoFormConteudo" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' + conteudoOpts + '</select></label>' +
      '<p style="font-size:.76rem;color:var(--ink-3);margin:-8px 0 0">Com "conteúdo próprio", as afirmações e as patentes são escritas aqui mesmo, no botão "✎ Editar conteúdo" do treinamento — sem depender de publicação nova do site. As outras opções são conjuntos que já existem no código.</p>' +
      /* 20/12/2026: conteúdo que abre um endereço (ex.: Teaser da Jornada — o vídeo fica no Stream/OneDrive da Previ, nunca no
         repositório público). O campo só aparece para esses conteúdos; só https. */
      '<label class="auth-label" id="treinoFormLinkWrap" hidden>Endereço do vídeo (link)<input type="url" id="treinoFormLink" placeholder="https://…" autocomplete="off" inputmode="url" /></label>' +
      '<p id="treinoFormLinkAjuda" style="font-size:.76rem;color:var(--ink-3);margin:-8px 0 0" hidden>Cole o link do vídeo no Stream ou no OneDrive da Previ (começa com https://). "Assistir" abre esse endereço numa aba nova. Sem link, o treinamento aparece como "Em breve".</p>' +
      '<div>' +
        '<span class="auth-label" style="display:block;margin-bottom:8px">Eventos com acesso a este treinamento</span>' +
        '<div style="display:flex;flex-direction:column;gap:8px">' + eventosHtml + '</div>' +
        '<p style="font-size:.76rem;color:var(--ink-3);margin:8px 0 0">Quem está inscrita numa turma de um evento marcado vê este treinamento. Sem nenhum marcado, ninguém vê.</p>' +
      '</div>' +
      '<p id="treinoFormErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none"></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-save-btn">' + (isEdit ? 'Salvar' : 'Criar treinamento') + '</button>' +
      '</div>';

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    var nomeInput     = box.querySelector('#treinoFormNome');
    var conteudoSel   = box.querySelector('#treinoFormConteudo');
    var errEl         = box.querySelector('#treinoFormErr');

    nomeInput.value = isEdit ? existing.nome : '';
    conteudoSel.value = isEdit ? (existing.conteudoKey || '') : '';
    var linkInput = box.querySelector('#treinoFormLink'), linkWrap = box.querySelector('#treinoFormLinkWrap'), linkAjuda = box.querySelector('#treinoFormLinkAjuda');
    linkInput.value = isEdit ? (existing.link || '') : '';
    function pedeLink() { var c = (window.faGameConteudos || {})[conteudoSel.value]; return !!(c && c.JOGO && c.JOGO.linkDoTreinamento); }
    function mostrarLink() { var v = pedeLink(); linkWrap.hidden = linkAjuda.hidden = !v; linkWrap.style.display = linkAjuda.style.display = v ? '' : 'none'; }
    conteudoSel.addEventListener('change', mostrarLink);
    mostrarLink();
    if (isEdit) {
      box.querySelectorAll('.treino-ev').forEach(function (cb) {
        cb.checked = !!(existing.eventos || {})[cb.value];
      });
    }

    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var overlayMousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    box.querySelector('.admin-modal-save-btn').addEventListener('click', function () {
      var nome = (nomeInput.value || '').trim();
      errEl.style.display = 'none';
      if (!nome) { errEl.textContent = 'Dê um nome ao treinamento.'; errEl.style.display = ''; return; }

      var eventos = {};
      box.querySelectorAll('.treino-ev').forEach(function (cb) { if (cb.checked) eventos[cb.value] = true; });

      var link = pedeLink() ? String(linkInput.value || '').trim() : '';
      if (link && !/^https:\/\/[^\s]+$/i.test(link)) { errEl.textContent = 'O endereço do vídeo precisa começar com https:// (sem espaços).'; errEl.style.display = ''; return; }
      var data = { nome: nome, conteudoKey: conteudoSel.value || '', eventos: eventos, link: link || null };
      var ref = isEdit
        ? firebase.database().ref('treinamentos/' + existing.key)
        : firebase.database().ref('treinamentos').push();
      if (!isEdit) { data.order = Date.now(); data.createdAt = new Date().toISOString(); }

      (isEdit ? ref.update(data, done) : ref.set(data, done));
      function done(err) {
        if (err) { errEl.textContent = 'Erro ao salvar. Tente novamente.'; errEl.style.display = ''; return; }
        closeModal();
        loadTreinamentos();
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     EDITOR DE CONTEÚDO DO TREINAMENTO

     O conteúdo é o que a pessoa responde: as afirmações (em blocos) e as
     patentes que o resultado pode dar. Ele vivia só no código, então criar
     um treinamento diferente do Jedi dependia de deploy — e por isso, na
     prática, só existia um treinamento.

     As afirmações são escritas UMA POR LINHA numa caixa de texto, e não
     num campo por afirmação: quem escreve esse conteúdo já tem a lista
     pronta num documento, e colar vinte linhas de uma vez é o caminho
     real. Vinte campinhos seriam vinte colagens.

     Salvar sem terminar é permitido de propósito — ninguém escreve um
     treinamento inteiro numa sentada. O que não acontece é o conteúdo pela
     metade chegar a quem responde: a página só oferece treinamento sem
     pendência (mesmo critério, window.faTreinoConteudo), e tanto o card do
     painel quanto este editor dizem exatamente o que falta.
     ══════════════════════════════════════════════════════════════════ */
  function openTreinoConteudoModal(t) {
    var CT = window.faTreinoConteudo;
    if (!CT) { adminAlert('Não consegui carregar o editor de conteúdo. Recarregue a página.'); return; }

    /* Estado do editor: começa do que está gravado. */
    var atual = CT.normalizar(TREINO_CONTEUDOS[t.key] || {});
    var c = {
      levels: atual.LEVELS.slice(),
      blocos: atual.BLOCOS.map(function (b) {
        return { id: b.id, label: b.label, icon: b.icon, afirmacoes: b.afirmacoes.slice() };
      }),
      ranks: atual.RANKS.map(function (r) { return Object.assign({}, r); }),
    };
    if (!c.blocos.length) c.blocos.push({ id: 'bloco1', label: 'Bloco 1', icon: '🔹', afirmacoes: [] });

    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box treino-conteudo-modal';
    box.style.cssText = 'max-width:720px;width:94%;padding:24px;display:flex;flex-direction:column;gap:16px;max-height:88vh;overflow:auto';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    function fechar() { if (overlay.parentNode) document.body.removeChild(overlay); }

    /* Lê o que está na tela de volta para o estado. Roda antes de qualquer
       mudança de estrutura (adicionar/remover), senão o que foi digitado e
       ainda não saiu do DOM se perde no redesenho. */
    function sincronizar() {
      c.levels = Array.prototype.map.call(box.querySelectorAll('.tc-level'), function (i) { return i.value.trim(); })
        .filter(function (x) { return !!x; });
      c.blocos = Array.prototype.map.call(box.querySelectorAll('.tc-bloco'), function (el) {
        return {
          id: el.dataset.id,
          icon: el.querySelector('.tc-bloco-icon').value.trim() || '🔹',
          label: el.querySelector('.tc-bloco-label').value.trim(),
          afirmacoes: el.querySelector('.tc-bloco-afirm').value.split('\n')
            .map(function (x) { return x.trim(); }).filter(function (x) { return !!x; }),
        };
      });
      c.ranks = Array.prototype.map.call(box.querySelectorAll('.tc-rank'), function (el) {
        return {
          id: el.dataset.id,
          name: el.querySelector('.tc-rank-nome').value.trim(),
          tag: el.querySelector('.tc-rank-tag').value.trim(),
          icon: el.querySelector('.tc-rank-icon').value.trim() || '⭐',
          sym: el.querySelector('.tc-rank-sym').value,
          minDiag: Number(el.querySelector('.tc-rank-min').value) || 0,
          maxDiag: Number(el.querySelector('.tc-rank-max').value) || 0,
          desc: el.querySelector('.tc-rank-desc').value.trim(),
          carac: el.querySelector('.tc-rank-carac').value.split('\n')
            .map(function (x) { return x.trim(); }).filter(function (x) { return !!x; }),
          proximo: el.querySelector('.tc-rank-proximo').value.split('\n')
            .map(function (x) { return x.trim(); }).filter(function (x) { return !!x; }),
          frase: el.querySelector('.tc-rank-frase').value.trim(),
        };
      });
    }

    function resumo() {
      var norm = CT.normalizar(c);
      var total = CT.totalAfirmacoes(norm);
      var faltas = CT.problemas(norm);
      return {
        texto: total + ' afirmaç' + (total === 1 ? 'ão' : 'ões') + ' · pontuação de 0 a ' +
               (total * norm.PONTO_MAX) + ' · ' + norm.RANKS.length + ' patente' + (norm.RANKS.length === 1 ? '' : 's'),
        faltas: faltas,
        avisos: CT.avisos ? CT.avisos(norm) : [],
      };
    }

    function pintarResumo() {
      /* Lê da TELA, não do estado: o resumo existe para responder enquanto a
         pessoa digita, e o estado só é atualizado nas mudanças de estrutura. */
      sincronizar();
      var r = resumo();
      var el = box.querySelector('.tc-resumo');
      if (!el) return;
      el.innerHTML = '<span class="tc-resumo-conta">' + esc(r.texto) + '</span>' +
        (r.faltas.length
          ? '<span class="tc-resumo-falta">Falta para ficar disponível: ' +
              r.faltas.map(function (f) { return esc(f); }).join('; ') + '.</span>'
          : '<span class="tc-resumo-ok">✓ Pronto — quem está inscrita nos eventos deste treinamento já consegue responder.</span>') +
        (r.avisos.length
          ? '<span class="tc-resumo-aviso">⚠ ' + r.avisos.map(function (a) { return esc(a); }).join('; ') + '.</span>'
          : '');
    }

    function desenhar() {
      var totalAfirm = c.blocos.reduce(function (n, b) { return n + b.afirmacoes.length; }, 0);
      var maxPontos = totalAfirm * Math.max(0, c.levels.length - 1);

      var h = '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink);margin:0">' +
        'Conteúdo de “' + esc(t.nome) + '”</h3>';
      h += '<p class="tc-resumo"></p>';

      /* ESCALA */
      h += '<div class="tc-secao"><div class="tc-secao-head"><span class="tc-secao-titulo">Escala de resposta</span>' +
        '<button type="button" class="btn btn--sm tc-add-level">+ Opção</button></div>' +
        '<p class="tc-ajuda">Cada afirmação vale de 0 (primeira opção) a ' + Math.max(0, c.levels.length - 1) +
        ' (última). Com ' + totalAfirm + ' afirmações, a pontuação vai de 0 a ' + maxPontos + '.</p>' +
        '<div class="tc-levels">' +
        c.levels.map(function (lv, i) {
          return '<span class="tc-level-wrap"><span class="tc-level-num">' + i + '</span>' +
            '<input type="text" class="tc-level" value="' + esc(lv) + '" />' +
            '<button type="button" class="tc-x tc-del-level" data-i="' + i + '" aria-label="Remover opção">×</button></span>';
        }).join('') + '</div></div>';

      /* BLOCOS */
      h += '<div class="tc-secao"><div class="tc-secao-head"><span class="tc-secao-titulo">Blocos e afirmações</span>' +
        '<button type="button" class="btn btn--sm tc-add-bloco">+ Bloco</button></div>';
      c.blocos.forEach(function (b, i) {
        h += '<div class="tc-bloco" data-id="' + esc(b.id || ('bloco' + (i + 1))) + '">' +
          '<div class="tc-bloco-head">' +
            '<input type="text" class="tc-bloco-icon" value="' + esc(b.icon) + '" maxlength="4" aria-label="Ícone do bloco" />' +
            '<input type="text" class="tc-bloco-label" value="' + esc(b.label) + '" placeholder="Título do bloco" aria-label="Título do bloco" />' +
            '<button type="button" class="tc-x tc-del-bloco" data-i="' + i + '" aria-label="Remover bloco">×</button>' +
          '</div>' +
          '<textarea class="tc-bloco-afirm" rows="6" placeholder="Uma afirmação por linha…">' + esc(b.afirmacoes.join('\n')) + '</textarea>' +
          '<p class="tc-ajuda">Uma afirmação por linha. Dá para colar a lista inteira de uma vez.</p>' +
        '</div>';
      });
      h += '</div>';

      /* PATENTES */
      h += '<div class="tc-secao"><div class="tc-secao-head"><span class="tc-secao-titulo">Patentes</span>' +
        '<span style="display:flex;gap:6px;flex-wrap:wrap">' +
          (c.ranks.length ? '' : '<button type="button" class="btn btn--sm tc-copiar-jedi">Copiar as do Jedi</button>') +
          '<button type="button" class="btn btn--sm tc-add-rank">+ Patente</button>' +
        '</span></div>' +
        '<p class="tc-ajuda">As faixas precisam cobrir de 0 até ' + maxPontos + ' pontos, sem buraco e sem sobreposição — senão alguém termina o quiz e não recebe patente nenhuma.</p>';
      c.ranks.forEach(function (r, i) {
        h += '<div class="tc-rank" data-id="' + esc(r.id || ('patente' + (i + 1))) + '">' +
          '<div class="tc-rank-head">' +
            '<input type="text" class="tc-rank-icon" value="' + esc(r.icon) + '" maxlength="4" aria-label="Ícone da patente" />' +
            '<input type="text" class="tc-rank-nome" value="' + esc(r.name) + '" placeholder="Nome da patente" aria-label="Nome da patente" />' +
            '<button type="button" class="tc-x tc-del-rank" data-i="' + i + '" aria-label="Remover patente">×</button>' +
          '</div>' +
          '<div class="tc-rank-grid">' +
            '<label class="tc-campo">Subtítulo<input type="text" class="tc-rank-tag" value="' + esc(r.tag) + '" placeholder="Ex: Aprendiz Jedi" /></label>' +
            '<label class="tc-campo">Personagem<select class="tc-rank-sym">' +
              CT.PERSONAGENS.map(function (sym, si) {
                return '<option value="' + esc(sym) + '"' + (sym === r.sym ? ' selected' : '') + '>Personagem ' + (si + 1) + '</option>';
              }).join('') +
            '</select></label>' +
            '<label class="tc-campo">De (pontos)<input type="number" class="tc-rank-min" value="' + Number(r.minDiag || 0) + '" min="0" /></label>' +
            '<label class="tc-campo">Até (pontos)<input type="number" class="tc-rank-max" value="' + Number(r.maxDiag || 0) + '" min="0" /></label>' +
          '</div>' +
          '<label class="tc-campo">Descrição<input type="text" class="tc-rank-desc" value="' + esc(r.desc) + '" placeholder="Uma frase sobre quem chega aqui" /></label>' +
          '<label class="tc-campo">Características (uma por linha)<textarea class="tc-rank-carac" rows="3">' + esc((r.carac || []).join('\n')) + '</textarea></label>' +
          '<label class="tc-campo">Próximos passos (uma por linha)<textarea class="tc-rank-proximo" rows="3">' + esc((r.proximo || []).join('\n')) + '</textarea></label>' +
          '<label class="tc-campo">Frase de efeito<input type="text" class="tc-rank-frase" value="' + esc(r.frase) + '" /></label>' +
        '</div>';
      });
      h += '</div>';

      h += '<p id="tcErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none"></p>';
      h += '<div style="display:flex;justify-content:flex-end;gap:8px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary tc-salvar">Salvar conteúdo</button>' +
        '</div>';

      box.innerHTML = h;
      pintarResumo();
      ligar();
    }

    function ligar() {
      box.querySelector('.tc-add-level').addEventListener('click', function () {
        sincronizar(); c.levels.push(''); desenhar();
      });
      box.querySelectorAll('.tc-del-level').forEach(function (b) {
        b.addEventListener('click', function () {
          sincronizar();
          if (c.levels.length <= 2) { adminAlert('A escala precisa de pelo menos duas opções.'); return; }
          c.levels.splice(Number(b.dataset.i), 1); desenhar();
        });
      });
      box.querySelector('.tc-add-bloco').addEventListener('click', function () {
        sincronizar();
        c.blocos.push({ id: 'bloco' + (c.blocos.length + 1) + '-' + Date.now(), label: 'Bloco ' + (c.blocos.length + 1), icon: '🔹', afirmacoes: [] });
        desenhar();
      });
      box.querySelectorAll('.tc-del-bloco').forEach(function (b) {
        b.addEventListener('click', function () {
          sincronizar(); c.blocos.splice(Number(b.dataset.i), 1);
          if (!c.blocos.length) c.blocos.push({ id: 'bloco1', label: 'Bloco 1', icon: '🔹', afirmacoes: [] });
          desenhar();
        });
      });
      box.querySelector('.tc-add-rank').addEventListener('click', function () {
        sincronizar();
        var ultimo = c.ranks[c.ranks.length - 1];
        var de = ultimo ? Number(ultimo.maxDiag) + 1 : 0;
        c.ranks.push({ id: 'patente' + (c.ranks.length + 1) + '-' + Date.now(), name: '', tag: '', icon: '⭐',
          sym: CT.PERSONAGENS[c.ranks.length % CT.PERSONAGENS.length], minDiag: de, maxDiag: de, desc: '', carac: [], proximo: [], frase: '' });
        desenhar();
      });
      box.querySelectorAll('.tc-del-rank').forEach(function (b) {
        b.addEventListener('click', function () {
          sincronizar(); c.ranks.splice(Number(b.dataset.i), 1); desenhar();
        });
      });
      var copiar = box.querySelector('.tc-copiar-jedi');
      if (copiar) {
        copiar.addEventListener('click', function () {
          sincronizar();
          var jedi = (window.faGameConteudos || {}).jedi || window.faGameData || {};
          c.ranks = (jedi.RANKS || []).map(function (r) { return Object.assign({}, r); });
          desenhar();
        });
      }

      box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
      box.querySelector('.tc-salvar').addEventListener('click', salvar);
    }

    function salvar() {
      sincronizar();
      var errEl = box.querySelector('#tcErr');
      errEl.style.display = 'none';
      var semNome = c.ranks.filter(function (r) { return !r.name; });
      if (semNome.length) {
        errEl.textContent = 'Toda patente precisa de um nome — é o que aparece no resultado de quem responde.';
        errEl.style.display = '';
        return;
      }
      var sess = window.faAuth && window.faAuth.getSession();
      var dados = {
        blocos: c.blocos.map(function (b, i) {
          return { id: b.id || ('bloco' + (i + 1)), label: b.label || ('Bloco ' + (i + 1)), icon: b.icon || '🔹',
                   afirmacoes: b.afirmacoes };
        }),
        levels: c.levels,
        ranks: c.ranks,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: sess ? (sess.name || sess.email) : null,
      };
      firebase.database().ref('treinamentos-conteudo/' + t.key).set(dados, function (err) {
        if (err) {
          errEl.textContent = 'Erro ao salvar. Tente novamente.';
          errEl.style.display = '';
          return;
        }
        fechar();
        loadTreinamentos();
      });
    }

    var mousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { mousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (mousedownFora && !box.contains(e.target)) fechar(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });

    /* No box, uma vez só: desenhar() troca o innerHTML, então um listener
       registrado dentro de ligar() seria somado a cada redesenho. */
    box.addEventListener('input', pintarResumo);
    desenhar();
  }

  function excluirTreinamento(t) {
    adminConfirm(
      'Excluir o treinamento "' + t.nome + '"?\n\n' +
      'Quem tem acesso a ele pelos eventos associados deixa de vê-lo. O conteúdo em si não é apagado (ele vive no código) e o progresso de quem já respondeu continua guardado.\n\n' +
      'Essa ação não pode ser desfeita.',
      function () {
        firebase.database().ref('treinamentos/' + t.key).remove(function (err) {
          if (err) { adminAlert('Erro ao excluir. Tente novamente.'); return; }
          loadTreinamentos();
        });
      });
  }

  /* ---- Cadastrados (todos que fizeram cadastro) ---- */
  /* ---- Editar o cadastro de uma pessoa -----------------------------------
     O nome e a área NÃO moram só em fa-users. Toda vez que alguém entra numa
     turma, na fila de espera, numa lista de público restrito, numa equipe de
     facilitação ou registra presença, o nome e a área são COPIADOS para
     dentro daquele registro — é assim que o painel monta cada tabela sem ter
     de ler o cadastro de todo mundo.

     Então corrigir o nome só em fa-users conserta o cadastro e deixa o nome
     errado em todos os outros lugares: a admin corrigiria, olharia a tabela
     da turma e juraria que o site ignorou. É a divergência silenciosa que a
     skill criterio-de-estado existe para impedir. Por isso a edição atualiza
     o cadastro E todas as cópias, numa gravação atômica só — ou vai tudo, ou
     não vai nada.

     O que NÃO é reescrito, de propósito: turmas-interesse-log e os sorteios
     já realizados. Log e sorteio são história — registram o que aconteceu e
     com que nome na hora. Reescrever história é falsificá-la. */
  var CADASTRO_COPIAS = [
    /* nivel = em que profundidade a chave de e-mail aparece dentro do nó */
    { no: 'turmas-interesse', nivel: 2, campos: ['name', 'area'], oque: 'inscrição em turma' },
    { no: 'turmas-publico',   nivel: 2, campos: ['name', 'area'], oque: 'público restrito de turma', maiuscula: true },
    { no: 'eventos-publico',  nivel: 2, campos: ['name', 'area'], oque: 'público restrito de evento', maiuscula: true },
    { no: 'turmas-equipe',    nivel: 2, campos: ['name'],         oque: 'equipe de facilitação' },
    { no: 'turmas-checkin',   nivel: 3, campos: ['name', 'area'], oque: 'presença registrada' },
    { no: 'fa-admins',        nivel: 1, campos: ['name'],         oque: 'lista de administradores' },
    { no: 'fa-diretores',     nivel: 1, campos: ['name'],         oque: 'lista de diretores' },
    { no: 'fa-gerentes',      nivel: 1, campos: ['name'],         oque: 'lista de gerentes' },
    { no: 'fa-facilitadores', nivel: 1, campos: ['name'],         oque: 'lista de facilitadores' },
  ];

  /* Caminhos, dentro de um nó, onde esta pessoa tem registro. `nivel` é a
     profundidade da chave de e-mail: 1 em fa-admins/<eKey>, 2 em
     turmas-interesse/<turma>/<eKey>, 3 em turmas-checkin/<turma>/<data>/<eKey>. */
  function caminhosDaPessoa(raiz, eKey, nivel) {
    var achados = [];
    (function anda(obj, prefixo, nivelAtual) {
      if (!obj || typeof obj !== 'object') return;
      if (nivelAtual === nivel) {
        if (obj[eKey] && typeof obj[eKey] === 'object') achados.push(prefixo + eKey);
        return;
      }
      Object.keys(obj).forEach(function (k) { anda(obj[k], prefixo + k + '/', nivelAtual + 1); });
    })(raiz, '', 1);
    return achados;
  }

  /* Lê tudo que guarda uma cópia do nome/área desta pessoa. Sempre chama de
     volta: se alguma leitura falhar, devolve ok=false e a edição é recusada
     inteira, em vez de gravar só metade das cópias e deixar o nome divergente
     em lugares que ninguém vai conferir. */
  function lerCopiasDaPessoa(eKey, cb) {
    var refs = CADASTRO_COPIAS.map(function (c) {
      return firebase.database().ref(c.no).once('value');
    });
    refs.push(firebase.database().ref('fa-espera/' + eKey).once('value'));
    Promise.all(refs).then(function (snaps) {
      var copias = [];
      CADASTRO_COPIAS.forEach(function (c, i) {
        caminhosDaPessoa(snaps[i].val() || {}, eKey, c.nivel).forEach(function (caminho) {
          copias.push({ path: c.no + '/' + caminho, campos: c.campos, oque: c.oque, maiuscula: !!c.maiuscula });
        });
      });
      /* fa-espera é a exceção de formato: a chave da pessoa vem PRIMEIRO e os
         registros são os filhos dela (uma entrada por origem). */
      var espera = snaps[snaps.length - 1].val() || {};
      Object.keys(espera).forEach(function (origem) {
        copias.push({
          path: 'fa-espera/' + eKey + '/' + origem,
          campos: ['name', 'area'], oque: 'lista de espera', maiuscula: false
        });
      });
      cb(copias, true);
    }).catch(function () { cb([], false); });
  }

  /* Todo lugar onde a pessoa é indexada pela CHAVE do e-mail. Corrigir o
     e-mail muda essa chave, então tudo isto muda de endereço junto — senão a
     pessoa entra com o login novo e não encontra a própria turma, a própria
     presença nem o próprio certificado. */
  var CADASTRO_NOS_POR_CHAVE = [
    { no: 'fa-users',             nivel: 1 },
    { no: 'fa-users-log',         nivel: 1 },
    { no: 'fa-progress',          nivel: 1 },
    { no: 'fa-espera',            nivel: 1 },
    { no: 'fa-admins',            nivel: 1 },
    { no: 'fa-diretores',         nivel: 1 },
    { no: 'fa-gerentes',          nivel: 1 },
    { no: 'fa-facilitadores',     nivel: 1 },
    { no: 'fa-painel-convidados', nivel: 1 },   /* convidado do Painel do Programa: corrigir o e-mail não tira o acesso */
    { no: 'fa-reset-signal',      nivel: 1 },
    { no: 'turmas-interesse',     nivel: 2 },
    { no: 'turmas-interesse-log', nivel: 2 },
    { no: 'turmas-publico',       nivel: 2 },
    { no: 'eventos-publico',      nivel: 2 },
    { no: 'turmas-equipe',        nivel: 2 },
    { no: 'avaliacoes',           nivel: 2 },
    { no: 'turmas-checkin',       nivel: 3 },
  ];

  /* Move TUDO da chave antiga para a nova e já grava nome/área corrigidos.
     Uma gravação atômica só: ou a pessoa inteira muda de endereço, ou nada
     muda. Meia mudança aqui é o pior resultado possível — metade do histórico
     numa chave, metade na outra, e ninguém descobre até a pessoa reclamar. */
  function moverDadosDePessoa(eKeyAntigo, eKeyNovo, nome, area, emailAntigo, emailNovo, cbErro, cbOk) {
    var sess = window.faAuth && window.faAuth.getSession();
    var leituras = CADASTRO_NOS_POR_CHAVE.map(function (n) {
      return firebase.database().ref(n.no).once('value');
    });
    var nNos = CADASTRO_NOS_POR_CHAVE.length;
    leituras.push(firebase.database().ref('pedidos').once('value'));
    leituras.push(firebase.database().ref('holocron').once('value'));
    /* Conta de teste: a leitura NUNCA derruba a correção (o login já foi trocado quando isto roda) — falhou, segue sem
       a marca e avisa. */
    leituras.push(firebase.database().ref('fa-contas-teste/' + eKeyAntigo).once('value')
      .then(function (s) { return { ok: true, val: s.val() }; }, function () { return { ok: false, val: null }; }));

    Promise.all(leituras).then(function (snaps) {
      var updates = {};
      var movidos = 0;
      /* Os nomes das listas de público restrito são gravados em caixa alta por
         quem as escreve; manter a convenção evita a lista alternar de estilo. */
      var maiuscula = { 'turmas-publico': true, 'eventos-publico': true };

      CADASTRO_NOS_POR_CHAVE.forEach(function (n, i) {
        var raiz = snaps[i].val() || {};
        caminhosDaPessoa(raiz, eKeyAntigo, n.nivel).forEach(function (caminho) {
          var valor = caminho.split('/').reduce(function (o, k) { return o[k]; }, raiz);
          var copia = JSON.parse(JSON.stringify(valor));
          /* Nome, área e e-mail viajam já corrigidos — o registro novo não
             pode nascer repetindo o dado errado que motivou a correção. */
          if (Object.prototype.hasOwnProperty.call(copia, 'name')) {
            copia.name = maiuscula[n.no] ? nome.toUpperCase() : nome;
          }
          if (Object.prototype.hasOwnProperty.call(copia, 'area'))  copia.area = area;
          if (Object.prototype.hasOwnProperty.call(copia, 'email')) copia.email = emailNovo;
          var novoCaminho = caminho.split('/');
          novoCaminho[novoCaminho.length - 1] = eKeyNovo;
          updates[n.no + '/' + novoCaminho.join('/')] = copia;
          updates[n.no + '/' + caminho] = null;
          movidos++;
        });
      });

      /* fa-users é o único que pode não existir ainda na chave nova e precisa
         existir: é ele que segura nome, área e o e-mail corrigido. */
      var usuarios = snaps[0].val() || {};
      var cadastro = usuarios[eKeyAntigo];
      if (cadastro) {
        var novo = JSON.parse(JSON.stringify(cadastro));
        novo.name = nome; novo.area = area; novo.email = emailNovo;
        /* A confirmação era do e-mail ANTIGO: não viaja para o novo (as regras do banco também recusariam). */
        delete novo.emailConfirmado; delete novo.emailConfirmadoEm;
        novo.emailCorrigidoDe = emailAntigo;
        updates['fa-users/' + eKeyNovo] = novo;
      }

      /* Pedidos e conteúdos do Repositório não são indexados pela chave: a
         Minha Área acha os pedidos por emailEnviou e o Repositório decide
         quem pode editar por authorEmail. Sem atualizar os dois, a pessoa
         perde os próprios pedidos e o controle do próprio conteúdo. */
      var pedidos = snaps[nNos].val() || {};
      Object.keys(pedidos).forEach(function (k) {
        if (((pedidos[k] || {}).emailEnviou || '').toLowerCase() !== emailAntigo) return;
        updates['pedidos/' + k + '/emailEnviou'] = emailNovo;
        updates['pedidos/' + k + '/nomeEnviou']  = nome;
        movidos++;
      });
      var holocron = snaps[nNos + 1].val() || {};
      Object.keys(holocron).forEach(function (k) {
        if (((holocron[k] || {}).authorEmail || '').toLowerCase() !== emailAntigo) return;
        updates['holocron/' + k + '/authorEmail'] = emailNovo;
        movidos++;
      });

      var logKey = firebase.database().ref('fa-users-log/' + eKeyNovo).push().key;
      updates['fa-users-log/' + eKeyNovo + '/' + logKey] = {
        mudancas: [{ campo: 'email', de: emailAntigo, para: emailNovo }],
        porAdmin: sess ? sess.email : null,
        porAdminNome: sess ? (sess.name || sess.email) : null,
        quando: new Date().toISOString(),
        registrosMovidos: movidos
      };

      firebase.database().ref().update(updates, function (err) {
        if (err) {
          cbErro('O login já foi trocado para ' + emailNovo + ', mas os dados NÃO foram movidos.\n\n' +
            'A pessoa entra com o e-mail novo e ainda não encontra as turmas dela. ' +
            'Abra este cadastro de novo e salve outra vez para completar a mudança.');
          return;
        }
        transferirMarcaDeTeste(snaps[nNos + 2], function (aviso) { cbOk(movidos, aviso); });
      });

      /* Conta de teste: SÓ DEPOIS de os dados estarem na chave nova, numa gravação própria — a marca é identificação
         visual e nunca pode impedir a mudança dos dados. Chave nova marcada; a antiga desmarcada apontando para a nova
         (nada se apaga); evento "mover" na auditoria. Falhou: os dados já foram, e a admin é avisada para marcar de novo. */
      function transferirMarcaDeTeste(lida, cb) {
        if (!lida.ok) { cb('Não foi possível ler a marcação de conta de teste deste cadastro. Se ele era uma conta de teste, marque de novo pelo menu ⋯.'); return; }
        var marca = lida.val;
        if (!marca || marca.marcada !== true) { cb(''); return; }
        var usuario = firebase.auth().currentUser, por = usuario && usuario.email, TS = firebase.database.ServerValue.TIMESTAMP;
        var idMover = firebase.database().ref('fa-contas-teste-auditoria').push().key;
        var m = {};
        m['fa-contas-teste/' + eKeyNovo] = { marcada: true, email: emailNovo, por: por, em: TS, auditoria: idMover };
        m['fa-contas-teste/' + eKeyAntigo] = { marcada: false, email: emailAntigo, por: por, em: TS, auditoria: idMover, movidoPara: eKeyNovo };
        m['fa-contas-teste-auditoria/' + idMover] = { acao: 'mover', chave: eKeyNovo, chaveAnterior: eKeyAntigo,
          email: emailNovo, emailAnterior: emailAntigo, por: por, em: TS };
        firebase.database().ref().update(m, function (errMarca) {
          cb(errMarca ? 'A marcação de conta de teste não foi transferida para o e-mail novo (os dados da pessoa foram movidos normalmente). Marque de novo pelo menu ⋯.' : '');
        });
      }
    }).catch(function () {
      cbErro('O login já foi trocado para ' + emailNovo + ', mas não consegui ler os dados para movê-los.\n\n' +
        'Abra este cadastro de novo e salve outra vez para completar a mudança.');
    });
  }

  /* O e-mail é a IDENTIDADE: é o login no Firebase Auth e é a chave que liga
     a pessoa a inscrições, presenças, certificado, avaliações e fila. Trocar
     exige entrar na conta dela, e a única senha que o painel conhece é a
     padrão das contas que ele mesmo criou. Por isso a regra: só cadastro
     feito pelo admin (createdByAdmin) pode ter o e-mail corrigido — é
     exatamente o caso de quem digitou errado ao criar e deixou a pessoa sem
     conseguir entrar. Cadastro feito pela própria pessoa tem senha que só ela
     sabe; ali o e-mail é intocável. Nome e área, ao contrário, qualquer uma
     pode ter digitado errado — esses são sempre editáveis. */
  function podeCorrigirEmail(p) {
    return !!p.createdByAdmin;
  }

  /* ── Ações de uma pessoa ──────────────────────────────────────────
     Cada uma existia como uma coluna de botão na tabela. Viraram funções
     porque agora o menu "⋯" as chama de dentro de um modal, fora do tbody
     onde a delegação de clique vive. */

  function acaoResetarProgresso(eKey, email, name) {
    adminConfirm('Resetar TODO o progresso do jogo de ' + name + '?\n\nIsso apaga autodiagnóstico, patente e o histórico de resultados. Essa ação não pode ser desfeita.', function () {
      const updates = {};
      updates['fa-progress/' + eKey]           = null;
      /* Reset é "apaga tudo" — diferente de "Refazer autodiagnóstico" (da
         própria pessoa, ver game.js), que preserva o histórico de
         propósito. Sem esta linha, uma pessoa resetada ainda veria as
         patentes reveladas antes do reset, como se ele não tivesse
         acontecido. */
      updates['fa-progress-historico/' + eKey] = null;
      updates['fa-reset-signal/' + eKey] = { at: firebase.database.ServerValue.TIMESTAMP };
      firebase.database().ref('players').orderByChild('email').equalTo(email).once('value', function (snap) {
        snap.forEach(function (child) { updates['players/' + child.key] = null; });
        firebase.database().ref().update(updates, function (err) {
          if (err) { adminAlert('Erro ao resetar. Tente novamente.'); return; }
          loadCadastrados();
        });
      });
    });
  }

  function acaoBloquear(eKey, name, bloquear) {
    var msg = bloquear
      ? 'Bloquear ' + name + '?\n\nA pessoa não conseguirá mais acessar o portal.'
      : 'Desbloquear ' + name + '?\n\nA pessoa voltará a conseguir acessar o portal.';
    adminConfirm(msg, function () {
      firebase.database().ref('fa-users/' + eKey + '/blocked').set(bloquear ? true : null, function (err) {
        if (err) { adminAlert('Erro ao atualizar. Tente novamente.'); return; }
        loadCadastrados();
      });
    });
  }

  function acaoConfirmarCadastro(eKey, name) {
    adminConfirm(
      'Confirmar cadastro de ' + name + ' manualmente?\n\nO acesso ao portal será liberado sem que ela precise clicar no link de e-mail.',
      function () {
        var sess = window.faAuth && window.faAuth.getSession();
        var updates = {};
        updates['fa-users/' + eKey + '/adminApproved']       = true;
        updates['fa-users/' + eKey + '/approvedByAdmin']     = sess ? sess.email : null;
        updates['fa-users/' + eKey + '/approvedByAdminName'] = sess ? (sess.name || sess.email) : null;
        updates['fa-users/' + eKey + '/approvedAt']          = new Date().toISOString();
        firebase.database().ref().update(updates, function (err) {
          if (err) { adminAlert('Erro ao confirmar. Tente novamente.'); return; }
          loadCadastrados();
        });
      }
    );
  }

  /* Conta de teste: SÓ identificação administrativa em ADMIN › Cadastrados. Grava em fa-contas-teste (estado) e
     fa-contas-teste-auditoria (evento novo) numa gravação só — as regras recusam uma sem a outra. Não toca fa-users,
     login, senha, acesso, permissões, situação, inscrições nem históricos: nenhum outro código lê essa marca. */
  function acaoContaTeste(pessoa, marcar) {
    var nome = pessoa.name || pessoa.email || '—';
    var msg = (marcar ? 'Marcar ' + nome + ' como conta de teste?' : 'Desmarcar ' + nome + ' como conta de teste?') +
      '\n\nÉ só uma identificação nesta lista (filtro "Contas de teste" e o selo "Teste"). Não muda login, senha, acesso, ' +
      'permissões, situação, inscrições nem históricos. Fica registrado quem fez e quando.';
    adminConfirm(msg, function () {
      var usuario = firebase.auth().currentUser;
      var por = usuario && usuario.email;
      if (!por) { adminAlert('Sua sessão não está ativa. Entre de novo e tente outra vez.'); return; }
      var TS = firebase.database.ServerValue.TIMESTAMP;
      var id = firebase.database().ref('fa-contas-teste-auditoria').push().key;
      var updates = {};
      updates['fa-contas-teste/' + pessoa._key] = { marcada: !!marcar, email: pessoa.email, por: por, em: TS, auditoria: id };
      updates['fa-contas-teste-auditoria/' + id] = { acao: marcar ? 'marcar' : 'desmarcar', chave: pessoa._key, email: pessoa.email, por: por, em: TS };
      firebase.database().ref().update(updates, function (err) {
        if (err) { adminAlert('Não foi possível ' + (marcar ? 'marcar' : 'desmarcar') + ' agora. Nada foi alterado. Tente novamente.'); return; }
        loadCadastrados();
      });
    });
  }

  /* O menu "⋯" da linha. É um modal, não um balãozinho: a tabela vive dentro
     de um container que corta o que passa da borda, e no celular um menu
     flutuante minúsculo perto do rodapé é uma armadilha de dedo. O modal
     também resolve o risco de errar de linha numa lista de centenas — ele
     começa dizendo de quem é a ação, com nome, e-mail e situação. */
  /* Onde a pessoa está agora: as turmas em que ela é interessada ou inscrita e a lista de espera. Só consulta, lida do banco
     ao abrir a caixa (a aba Eventos pode nem ter sido aberta). Registro removido não aparece. Rede que não responde em 8 s
     ou leitura que falha nunca viram "não está em nenhuma": a caixa diz que não conseguiu ler, e as ações continuam. */
  function mostrarVinculosDaPessoa(host, eKey) {
    var db = firebase.database();
    var linha = function (titulo, nota, situacao, classe) {
      return '<li><span class="cad-vinculo-nome">' + esc(titulo) + '</span>' + (nota ? '<span class="cad-vinculo-nota">' + esc(nota) + '</span>' : '') +
        '<span class="cad-vinculo-situacao' + (classe ? ' ' + classe : '') + '">' + esc(situacao) + '</span></li>';
    };
    var lerTurmas = Promise.all([db.ref('turmas').once('value'), db.ref('eventos').once('value'), db.ref('turmas-config').once('value')]).then(function (s) {
      var turmas = s[0].val() || {};
      return Promise.all(Object.keys(turmas).map(function (k) {
        return db.ref('turmas-interesse/' + k + '/' + eKey).once('value').then(function (x) { return { k: k, r: x.val() }; }, function () { return { k: k, falhou: true }; });
      })).then(function (regs) { return { turmas: turmas, eventos: s[1].val() || {}, config: s[2].val() || {}, regs: regs }; });
    }).catch(function () { return null; });
    var limite = new Promise(function (res) { setTimeout(function () { res(null); }, 8000); });
    var lerFilas = new Promise(function (res) { lerFilasDe([eKey], res); });
    Promise.all([Promise.race([lerTurmas, limite]), lerFilas]).then(function (r) {
      var d = r[0], filas = r[1], html = '', avisos = [], total = 0;
      var nomeEv = function (k) { var e = d && d.eventos[k]; return (e && e.nome) || ''; };
      if (d) {
        var agora = new Date();
        var hoje = agora.getFullYear() + '-' + String(agora.getMonth() + 1).padStart(2, '0') + '-' + String(agora.getDate()).padStart(2, '0');
        var primeiroDia = function (t) { return ((t && t.dias) || []).slice().sort()[0] || ''; };
        if (d.regs.some(function (x) { return x.falhou; })) avisos.push('Não consegui ler todas as turmas: a lista pode estar incompleta.');
        d.regs.filter(function (x) { return x.r && !x.r.removed && x.r.status !== 'removido'; })
          .sort(function (a, b) { return primeiroDia(d.turmas[b.k]).localeCompare(primeiroDia(d.turmas[a.k])); })
          .forEach(function (x) {
            total++;
            var t = d.turmas[x.k] || {}, ev = nomeEv(t.eventoKey);
            var inscrita = x.r.status === 'inscrito';
            var cancelada = window.faTurmasUtil.turmaCancelada(d.config[x.k]);
            var realizada = window.faTurmasUtil.turmaJaRealizada(t.dias, !!(d.config[x.k] || {}).encerrada, hoje, cancelada);
            html += linha((ev ? ev + ' › ' : '') + (t.label || x.k), datasDaTurma(t),
              (inscricaoValida(x.r) ? 'Inscrita' : inscrita ? 'Inscrita sem confirmação' : 'Interessada') + (cancelada ? ' · turma cancelada' : realizada ? ' · turma realizada' : ''),
              inscricaoValida(x.r) ? 'cad-vinculo-situacao--inscrita' : '');
          });
      } else {
        avisos.push('Não consegui ler as turmas agora. Feche e abra de novo.');
      }
      if (filas) {
        filas.forEach(function (f) {
          total++;
          html += linha('Lista de espera' + (f.eventoKey ? ' — ' + (nomeEv(f.eventoKey) || f.eventoKey) : ' — sem evento'), f.desde ? 'na fila desde ' + fmtDate(f.desde) : '', 'Na fila', 'cad-vinculo-situacao--fila');
        });
      } else {
        avisos.push('Não consegui ler a lista de espera agora. Feche e abra de novo.');
      }
      var corpo = host.querySelector('.cad-vinculos-corpo');
      corpo.innerHTML = (html ? '<ul class="cad-vinculos-lista">' + html + '</ul><p class="cad-vinculos-msg cad-vinculos-dica" hidden>Role a lista para ver todas.</p>' : (avisos.length ? '' : '<p class="cad-vinculos-msg">Não está em nenhuma turma nem na lista de espera.</p>')) +
        avisos.map(function (a) { return '<p class="cad-vinculos-msg cad-vinculos-msg--aviso">' + esc(a) + '</p>'; }).join('');
      /* leitura incompleta não tem total: um número ali afirmaria o que não se sabe */
      var contador = host.querySelector('.cad-vinculos-contador');
      contador.textContent = String(total);
      contador.hidden = !!avisos.length;
      /* a lista tem altura limitada, para as ações não serem empurradas. No celular a barra de rolagem não aparece: a dica
         diz que há mais, e pelo teclado a lista recebe foco para rolar */
      var lista = corpo.querySelector('.cad-vinculos-lista');
      if (lista && lista.scrollHeight > lista.clientHeight + 1) {
        lista.tabIndex = 0;
        lista.setAttribute('aria-label', 'Lista de participações, com rolagem');
        corpo.querySelector('.cad-vinculos-dica').hidden = false;
      }
    });
  }

  function openCadastroAcoesModal(pessoa) {
    var eKey  = pessoa._key;
    var nome  = pessoa.name || pessoa.email || '—';
    var email = pessoa.email || '';
    var bloqueado = !!pessoa.blocked;
    /* Quem já confirmou o e-mail não precisa ser liberada — o botão some (situacaoCadastro). */
    var precisaVerificacao = situacaoCadastro(pessoa).precisaLiberacao;

    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box cad-acoes-modal';
    box.style.cssText = 'max-width:640px;width:92%;padding:24px;display:flex;flex-direction:column;gap:14px;max-height:90vh;overflow:auto';

    var acoes = [
      { id: 'editar',   rotulo: '&#x270E; Editar cadastro',
        ajuda: 'Corrigir nome, área/gerência' + (podeCorrigirEmail(pessoa) ? ' e e-mail.' : '. O e-mail deste cadastro não pode ser alterado.') },
      { id: 'senha',    rotulo: 'Enviar link de nova senha',
        ajuda: 'Envia para ' + (email || 'a pessoa') + ' um link para ela mesma criar uma senha nova.' },
      { id: 'progresso', rotulo: 'Resetar progresso do jogo',
        ajuda: 'Apaga autodiagnóstico e patente. Não dá para desfazer.' },
    ];
    if (precisaVerificacao) {
      acoes.push({ id: 'confirmar', rotulo: 'Confirmar cadastro',
        ajuda: 'Libera o acesso sem esperar ela clicar no link do e-mail.' });
    }
    acoes.push({ id: 'bloqueio', perigo: !bloqueado,
      rotulo: bloqueado ? 'Desbloquear acesso' : 'Bloquear acesso',
      ajuda: bloqueado ? 'Ela volta a conseguir entrar no portal.' : 'Ela deixa de conseguir entrar no portal. Nada é apagado.' });
    /* só com a marcação lida (sem ela não dá para saber o estado atual) */
    if (pessoa._marcasOk) {
      acoes.push({ id: 'teste', rotulo: pessoa._teste ? 'Desmarcar conta de teste' : 'Marcar como conta de teste',
        ajuda: 'Só identificação nesta lista. Não muda login, senha, acesso nem permissões.' });
    }

    box.innerHTML =
      '<div>' +
        '<h3 style="font-size:1.05rem;font-family:var(--font-head);letter-spacing:.04em;color:var(--ink);margin:0 0 4px">' + esc(nome) + '</h3>' +
        '<p style="font-size:.8rem;color:var(--ink-3);margin:0">' +
          '<span style="word-break:break-all">' + esc(email) + '</span>' +
          (pessoa.area ? ' · ' + esc(pessoa.area) : '') + '</p>' +
        (bloqueado ? '<p style="font-size:.8rem;color:var(--red,#ff3b30);margin:6px 0 0">Cadastro bloqueado.</p>' : '') +
      '</div>' +
      '<section class="cad-vinculos" data-cad-vinculos aria-live="polite"><h4 class="cad-secao-titulo">Participações <span class="admin-badge cad-vinculos-contador" hidden></span></h4>' +
        '<div class="cad-vinculos-corpo"><p class="cad-vinculos-msg">Carregando…</p></div></section>' +
      '<section class="cad-acoes-secao"><h4 class="cad-secao-titulo">Ações administrativas</h4>' +
      '<div class="cad-acoes-lista">' +
        acoes.map(function (a) {
          return '<button class="cad-acao-btn' + (a.perigo ? ' cad-acao-btn--perigo' : '') + '" data-acao="' + a.id + '">' +
                   '<span class="cad-acao-rotulo">' + a.rotulo + '</span>' +
                   '<span class="cad-acao-ajuda">' + esc(a.ajuda) + '</span>' +
                 '</button>';
        }).join('') +
      '</div></section>' +
      '<div style="display:flex;justify-content:flex-end">' +
        '<button class="btn admin-modal-cancel-btn">Fechar</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    function fechar() { if (overlay.parentNode) document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', fechar);
    var mousedownFora = false;
    overlay.addEventListener('mousedown', function (e) { mousedownFora = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (mousedownFora && !box.contains(e.target)) fechar(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fechar(); } });
    overlay.tabIndex = -1;
    overlay.focus();
    mostrarVinculosDaPessoa(box.querySelector('[data-cad-vinculos]'), eKey);

    /* Fecha ANTES de agir: toda ação abre a própria confirmação, e duas
       camadas de modal empilhadas escondem qual pergunta é qual. */
    box.querySelectorAll('.cad-acao-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.dataset.acao;
        fechar();
        if (acao === 'editar')    { openCadastroEditModal(pessoa); return; }
        if (acao === 'senha')     { handlePwdReset(email, nome); return; }
        if (acao === 'progresso') { acaoResetarProgresso(eKey, email, nome); return; }
        if (acao === 'confirmar') { acaoConfirmarCadastro(eKey, nome); return; }
        if (acao === 'bloqueio')  { acaoBloquear(eKey, nome, !bloqueado); return; }
        if (acao === 'teste')     { acaoContaTeste(pessoa, !pessoa._teste); return; }
      });
    });
  }

  function openCadastroEditModal(pessoa) {
    var eKey = pessoa._key;
    var emailEditavel = podeCorrigirEmail(pessoa);

    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:520px;width:92%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';

    /* Área fora da lista fechada (cadastro antigo) não pode sumir só porque
       o <select> não a conhece: ela entra como opção própria. */
    var areaAtual = pessoa.area || '';
    var areas = AREAS_LIST.slice();
    if (areaAtual && areas.indexOf(areaAtual) === -1) areas.unshift(areaAtual);
    var areaOptions = '<option value="">— sem área —</option>' + areas.map(function (a) {
      return '<option value="' + esc(a) + '"' + (a === areaAtual ? ' selected' : '') + '>' + esc(a) + '</option>';
    }).join('');

    box.innerHTML =
      '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' +
        '&#x270E; Editar cadastro</h3>' +
      '<label class="auth-label">Nome completo<input type="text" id="cadEditNome" autocomplete="off" /></label>' +
      '<label class="auth-label">Área / Gerência<select id="cadEditArea" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' + areaOptions + '</select></label>' +
      '<label class="auth-label">E-mail<input type="email" id="cadEditEmail" autocomplete="off"' + (emailEditavel ? '' : ' disabled') + ' /></label>' +
      (emailEditavel
        ? '<p style="font-size:.78rem;color:var(--ink-2);margin:-8px 0 0">Este cadastro foi criado pelo painel, então dá para corrigir o e-mail se ele foi digitado errado. Corrigir troca o login da pessoa e move TODOS os dados dela para a chave nova, de uma vez. Só funciona enquanto a senha ainda for a padrão (12345678) — se ela já entrou e trocou a senha, o e-mail não pode mais ser corrigido por aqui.</p>'
        : '<p style="font-size:.78rem;color:var(--ink-2);margin:-8px 0 0">O e-mail não pode ser alterado: foi a própria pessoa que se cadastrou, e a senha é só dela. Como o e-mail é o login e a chave que liga tudo (inscrições, presenças, certificado), trocá-lo exigiria entrar na conta dela. Se o e-mail está errado, crie a conta certa em "+ Criar conta para colaboradora" e bloqueie esta.</p>') +
      (emailEditavel
        ? '<label class="auth-label">Sua senha de admin <span style="opacity:.6;font-weight:400">(só se mudar o e-mail)</span><input type="password" id="cadEditAdminPwd" placeholder="Sua senha" autocomplete="off" /></label>'
        : '') +
      '<p id="cadEditInfo" style="font-size:.78rem;color:var(--ink-3);margin:0"></p>' +
      '<p id="cadEditErr" style="color:var(--red,#ff3b30);font-size:.85rem;display:none;white-space:pre-line"></p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">' +
        '<button class="btn admin-modal-cancel-btn">Cancelar</button>' +
        '<button class="btn btn--primary admin-modal-save-btn">Salvar</button>' +
      '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    var nomeInput  = box.querySelector('#cadEditNome');
    var areaInput  = box.querySelector('#cadEditArea');
    var emailInput = box.querySelector('#cadEditEmail');
    var pwdInput   = box.querySelector('#cadEditAdminPwd');
    var infoEl     = box.querySelector('#cadEditInfo');
    var errEl      = box.querySelector('#cadEditErr');
    var salvarBtn  = box.querySelector('.admin-modal-save-btn');

    nomeInput.value  = pessoa.name  || '';
    emailInput.value = pessoa.email || '';

    function closeModal() { document.body.removeChild(overlay); }
    box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
    var foraDoBox = false;
    overlay.addEventListener('mousedown', function (e) { foraDoBox = !box.contains(e.target); });
    overlay.addEventListener('click', function (e) { if (foraDoBox && !box.contains(e.target)) closeModal(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });

    /* Conta as cópias antes de salvar, para a admin saber o alcance da edição
       — e para a recusa por falha de leitura aparecer ANTES de ela digitar. */
    var _copias = null;
    salvarBtn.disabled = true;
    infoEl.textContent = 'Verificando onde este nome aparece…';
    lerCopiasDaPessoa(eKey, function (copias, ok) {
      if (!ok) {
        infoEl.textContent = '';
        errEl.textContent = 'Não consegui ler onde o nome desta pessoa aparece (inscrições, presenças, listas).\n\n' +
          'Salvar sem isso corrigiria o cadastro e deixaria o nome antigo em todo o resto, sem aviso. ' +
          'Recarregue a página e tente de novo. Nada foi gravado.';
        errEl.style.display = '';
        return;
      }
      _copias = copias;
      salvarBtn.disabled = false;
      infoEl.textContent = copias.length
        ? 'O nome e a área também serão atualizados em ' + copias.length +
          (copias.length === 1 ? ' outro registro' : ' outros registros') + ' (inscrições, presenças e listas).'
        : 'Esta pessoa ainda não aparece em nenhuma turma, fila ou lista.';
    });

    salvarBtn.addEventListener('click', function () {
      errEl.style.display = 'none';
      var nome  = window.faTurmasUtil.nomePessoa(nomeInput.value);
      var area  = areaInput.value || '';
      var email = (emailInput.value || '').trim().toLowerCase();
      var emailAntigo = (pessoa.email || '').trim().toLowerCase();
      var mudouEmail = emailEditavel && email !== emailAntigo;

      if (!nome) { errEl.textContent = 'O nome não pode ficar vazio.'; errEl.style.display = ''; return; }
      if (emailEditavel && !email) { errEl.textContent = 'O e-mail não pode ficar vazio.'; errEl.style.display = ''; return; }
      if (mudouEmail && !/@previ\.com\.br$/.test(email)) {
        errEl.textContent = 'Use um e-mail @previ.com.br.'; errEl.style.display = ''; return;
      }
      if (mudouEmail && !(pwdInput && pwdInput.value)) {
        errEl.textContent = 'Para trocar o e-mail, confirme sua senha de admin — o painel precisa dela para voltar à sua sessão depois.';
        errEl.style.display = ''; return;
      }
      if (!_copias) { errEl.textContent = 'Ainda verificando os registros. Aguarde um instante.'; errEl.style.display = ''; return; }

      function falhou(msg) {
        errEl.textContent = msg; errEl.style.display = '';
        salvarBtn.disabled = false; salvarBtn.textContent = 'Salvar';
      }
      function travar() { salvarBtn.disabled = true; salvarBtn.textContent = 'Salvando…'; }

      if (mudouEmail) {
        /* O botão só trava DEPOIS da confirmação: adminConfirm não avisa quando
           é cancelado, e travar antes deixaria o botão preso em "Salvando…"
           para quem desistiu. */
        adminConfirm(
          'Corrigir o e-mail de "' + nome + '"?\n\n' +
          'De:   ' + emailAntigo + '\n' +
          'Para: ' + email + '\n\n' +
          'Isso troca o LOGIN da pessoa e move todos os dados dela para a chave nova. ' +
          'Só funciona se ela ainda não trocou a senha padrão.',
          function () { travar(); salvarComEmail(nome, area, emailAntigo, email, falhou); }
        );
        return;
      }
      travar();
      salvarCampos(nome, area, null, falhou);
    });

    /* Grava nome/área no cadastro E em todas as cópias, de uma vez só. */
    function salvarCampos(nome, area, emailNovo, falhou) {
      var sess = window.faAuth && window.faAuth.getSession();
      if (!sess) { falhou('Sessão de admin não encontrada. Recarregue a página.'); return; }
      var updates = {};
      updates['fa-users/' + eKey + '/name'] = nome;
      updates['fa-users/' + eKey + '/area'] = area;
      if (emailNovo) updates['fa-users/' + eKey + '/email'] = emailNovo;
      _copias.forEach(function (c) {
        if (c.campos.indexOf('name') !== -1) {
          /* Cada lista mantém a convenção de quem a escreve: as de público
             restrito guardam o nome em CAIXA ALTA. Escrever diferente aqui
             faria a mesma lista alternar de estilo a cada edição. */
          updates[c.path + '/name'] = c.maiuscula ? nome.toUpperCase() : nome;
        }
        if (c.campos.indexOf('area') !== -1) updates[c.path + '/area'] = area;
        if (emailNovo) updates[c.path + '/email'] = emailNovo;
      });
      /* Histórico: o que mudou, de quê para quê, por quem e quando. Sem isso,
         um nome trocado vira mistério — ninguém sabe se foi correção ou engano. */
      var mudancas = [];
      if ((pessoa.name || '') !== nome) mudancas.push({ campo: 'nome', de: pessoa.name || '', para: nome });
      if ((pessoa.area || '') !== area) mudancas.push({ campo: 'area', de: pessoa.area || '', para: area });
      if (emailNovo) mudancas.push({ campo: 'email', de: pessoa.email || '', para: emailNovo });
      if (!mudancas.length) { closeModal(); return; }
      var logKey = firebase.database().ref('fa-users-log/' + eKey).push().key;
      updates['fa-users-log/' + eKey + '/' + logKey] = {
        mudancas: mudancas,
        porAdmin: sess.email,
        porAdminNome: sess.name || sess.email,
        quando: new Date().toISOString(),
        copiasAtualizadas: _copias.length
      };
      firebase.database().ref().update(updates, function (err) {
        if (err) { falhou('Erro ao salvar. Nada foi gravado — tente de novo.'); return; }
        closeModal();
        loadCadastrados();
      });
    }

    /* Trocar o e-mail é uma operação em duas etapas que NÃO é atômica: o login
       vive no Firebase Auth, os dados no banco. A ordem importa. Trocar o login
       PRIMEIRO deixa a falha recuperável — se a segunda etapa falhar, a admin
       vê o erro e reexecuta; o contrário deixaria os dados na chave nova com o
       login ainda no e-mail antigo, e a pessoa entraria num cadastro vazio sem
       ninguém saber por quê. */
    function salvarComEmail(nome, area, emailAntigo, emailNovo, falhou) {
      if (!window.faAuth || !window.faAuth.corrigirEmailPorAdmin) {
        falhou('Este painel não sabe corrigir e-mail. Recarregue a página.');
        return;
      }
      window.faAuth.corrigirEmailPorAdmin(
        { emailAntigo: emailAntigo, emailNovo: emailNovo },
        pwdInput.value,
        function (r) {
          if (r.error) { falhou(r.error); return; }
          /* Login já trocado. Agora os dados mudam de chave: o novo e-mail gera
             uma chave nova, e tudo que estava na antiga precisa ir junto, senão
             a pessoa entra e não encontra a própria turma. */
          moverDadosDePessoa(eKey, emailKey(emailNovo), nome, area, emailAntigo, emailNovo,
            falhou,
            function (movidos, avisoMarca) {
              closeModal();
              adminAlert('E-mail corrigido para ' + emailNovo + '.\n\n' +
                movidos + (movidos === 1 ? ' registro foi movido' : ' registros foram movidos') +
                ' para a chave nova. A senha continua a padrão 12345678.' + (avisoMarca ? '\n\n' + avisoMarca : ''));
              loadCadastrados();
            });
        }
      );
    }
  }

  /* Situação do cadastro — UM critério para o selo, o filtro "Pendentes", as contagens dos botões, o menu "⋯" e o Excel
     (skill criterio-de-estado). Confirmar o e-mail e ser liberada pelo admin são coisas DIFERENTES e aparecem separadas:
     - confirmou o e-mail: emailConfirmado, que o próprio site anota no login quando o Firebase Auth diz que o e-mail está
       confirmado (auth.js anotarEmailConfirmado). emailConfirmadoEm é quando o SITE registrou, não o clique no link; sem
       data = confirmação anterior ao registro (anotação única feita a partir do Auth).
     - liberada pelo admin: adminApproved (botão "Confirmar cadastro") ou conta criada pelo admin (createdByAdmin).
     Pendente = cadastro próprio que exige confirmação, sem confirmação registrada, sem liberação e SEM bloqueio. */
  function situacaoCadastro(p) {
    var confirmou = p.emailConfirmado === true;
    var liberado = !!(p.adminApproved || p.createdByAdmin);
    var precisaLiberacao = !!p.emailVerificationRequired && !confirmou && !liberado;
    return { bloqueado: !!p.blocked, confirmou: confirmou, liberado: liberado,
             precisaLiberacao: precisaLiberacao, pendente: precisaLiberacao && !p.blocked };
  }
  function rotuloSituacaoCadastro(s) { return s.bloqueado ? 'Bloqueado' : s.pendente ? 'Pendente' : 'Ativo'; }

  /* Confirmação do e-mail — só o que o CADASTRO comprova (o painel não lê o Firebase Auth). Categoria única para a
     célula, o filtro "Confirmação do e-mail" e o Excel:
     - 'confirmado'   emailConfirmado === true: anotada no login (com a data do registro) ou na anotação única de
                      30/10/2026 a partir do Auth (sem data — a data do clique não existe em lugar nenhum);
     - 'sem-registro' exige confirmação e não há a marca. O banco NÃO distingue "não confirmou" de "confirmou e ainda
                      não voltou ao site", por isso o texto diz "não registrada", nunca "não confirmou";
     - 'nao-exigida'  sem emailVerificationRequired: conta criada pelo admin, ou cadastro anterior à exigência de
                      confirmação (o cadastro grava a exigência desde 14/08/2026). */
  function confirmacaoCadastro(p) {
    if (p.emailConfirmado === true) return 'confirmado';
    return p.emailVerificationRequired ? 'sem-registro' : 'nao-exigida';
  }
  var ROTULO_CONFIRMACAO = { confirmado: 'Sim', 'sem-registro': 'Não registrada', 'nao-exigida': 'Não exigida' };

  /* Canal de criação — POR ONDE a conta foi criada. Não é a liberação administrativa (quem autorizou o acesso) e não
     comprova QUEM preencheu: o formulário grava já conectado como a conta nova e não registra quem digitou (um admin
     pode ter preenchido por outra pessoa). Um critério só para a célula, o filtro "Canal de criação" e o Excel;
     calculado na hora, nada é gravado:
     - createdByAdmin              → painel do administrador ("Criar conta para colaboradora", desde 14/08/2026; o
                                     e-mail do admin que criou fica gravado);
     - emailVerificationRequired   → formulário de cadastro (só o formulário grava essa marca);
     - nenhuma das duas, criado antes de 14/08/2026 21:41 (commit 277db9b, quando as duas marcas nasceram) → formulário
       pelo FLUXO da época: o único caminho que criava login e cadastro (auth.js register) — não há marca individual, e
       a tela diz isso;
     - qualquer outro caso         → não comprovado (nunca se presume o formulário). */
  var ORIGEM_MARCAS_DESDE = Date.parse('2026-08-14T21:41:44-03:00');
  function origemCadastro(p) {
    if (p.createdByAdmin) return { tipo: 'admin', historica: false };
    if (p.emailVerificationRequired) return { tipo: 'auto', historica: false };
    var t = Date.parse(p.createdAt);
    if (!isNaN(t) && t < ORIGEM_MARCAS_DESDE) return { tipo: 'auto', historica: true };
    return { tipo: 'nao-comprovada', historica: false };
  }
  var ROTULO_ORIGEM = { admin: 'Painel do administrador', auto: 'Formulário de cadastro', 'nao-comprovada': 'Não comprovado' };
  function textoOrigem(o) { return ROTULO_ORIGEM[o.tipo] + (o.historica ? ' (fluxo anterior a 14/08/2026)' : ''); }
  function textoConfirmouEmail(p) { return ROTULO_CONFIRMACAO[confirmacaoCadastro(p)]; }
  /* Data da confirmação para o Excel: a do registro pelo site; "data exata não registrada" na anotação única (a
     confirmação existe, a data do clique não — nunca se põe uma data no lugar). */
  function textoConfirmacaoEm(p) {
    if (confirmacaoCadastro(p) !== 'confirmado') return '';
    return p.emailConfirmadoEm ? dataHoraCad(p.emailConfirmadoEm) : 'data exata não registrada';
  }

  /* Liberação administrativa — quatro categorias que os campos distinguem com segurança (célula, filtro e Excel):
     - 'liberado' botão "Confirmar cadastro": adminApproved + approvedAt + quem (gravados juntos desde 15/08/2026);
     - 'criado'   conta criada pelo admin (createdByAdmin; a data é a da criação);
     - 'antiga'   adminApproved sem approvedAt e sem createdByAdmin: marcação anterior ao botão, SEM data nem autor —
                  no banco, todas são cadastros anteriores à exigência de confirmação; quem e quando marcou não existe;
     - 'nenhuma'  sem adminApproved e sem createdByAdmin. */
  function liberacaoTipo(p) {
    if (p.createdByAdmin) return 'criado';
    if (p.adminApproved) return p.approvedAt ? 'liberado' : 'antiga';
    return 'nenhuma';
  }
  var ROTULO_LIBERACAO = { liberado: 'Liberado pelo admin', criado: 'Conta criada pelo admin',
    antiga: 'Liberação antiga, sem data nem autor', nenhuma: 'Nenhuma' };
  function liberacaoCadastro(p) {
    var t = liberacaoTipo(p);
    return {
      tipo: t,
      quandoIso: t === 'criado' ? p.createdAt : t === 'liberado' ? p.approvedAt : null,
      porEmail: String((t === 'criado' ? p.createdByAdmin : t === 'liberado' ? p.approvedByAdmin : '') || '').toLowerCase(),
      porNome: t === 'liberado' ? (p.approvedByAdminName || p.approvedByAdmin || '') : t === 'criado' ? p.createdByAdmin : ''
    };
  }

  /* Data e hora no mesmo formato em toda a tela e no Excel (dd/mm/aaaa hh:mm, fuso do navegador). Na tela, data e hora
     ficam sempre juntas, numa linha só. */
  function dataHoraCad(v) {
    if (!v) return '';
    var d = new Date(v); if (isNaN(d)) return '';
    var p2 = function (n) { return String(n).padStart(2, '0'); };
    return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function dataHoraCadHtml(v) {
    var t = dataHoraCad(v); if (!t) return '—';
    var x = t.split(' ');
    return '<span class="cad-data">' + x[0] + ' ' + x[1] + '</span>';
  }
  /* E-mail que quebra em limites naturais: antes do "@" e depois dos pontos do nome (nunca no meio de uma palavra,
     a menos que um pedaço sozinho não caiba). */
  function emailCadHtml(e) {
    if (!e) return '—';
    var i = e.indexOf('@'); if (i < 0) return esc(e);
    return esc(e.slice(0, i)).replace(/\./g, '.<wbr>') + '<wbr>' + esc(e.slice(i));
  }

  function loadCadastrados() {
    const c = document.getElementById('adminCadastrados');
    if (!c) return;
    c.innerHTML = '<p class="loading-msg">Carregando…</p>';

    /* Conta de teste: só identificação administrativa (fa-contas-teste, lido só aqui). Se a leitura falhar, a lista
       aparece INTEIRA, com aviso — falhar escondendo alguém seria pior do que não separar os testes. */
    var marcas = firebase.database().ref('fa-contas-teste').once('value')
      .then(function (s) { return s.val() || {}; }, function () { return null; });
    Promise.all([firebase.database().ref('fa-users').once('value'), marcas]).then(function (r) {
      renderCadastrados(c, r[0].val() || {}, r[1]);
    });
  }

  /* Marca de conta de teste válida: marcada e com o e-mail do próprio cadastro (a regra do banco exige o mesmo). */
  function eContaDeTeste(p, marcas) {
    var m = marcas && marcas[p._key];
    return !!(m && m.marcada === true && String(m.email || '').toLowerCase() === String(p.email || '').toLowerCase());
  }

  function renderCadastrados(c, data, marcas) {
    const list = Object.entries(data)
      .map(function (entry) { return Object.assign({ _key: entry[0] }, entry[1]); })
      .sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); });
    c.innerHTML = '';

    const hdr = document.createElement('h4');
    hdr.innerHTML = 'Cadastrados <span class="admin-badge" id="cadastradosBadge">' + list.length + '</span>';
    c.appendChild(hdr);

    /* ---- Criar conta pelo admin ---- */
    var criarAreaOptions = '<option value="">Selecione…</option>' + AREAS_LIST.map(function (a) {
      return '<option value="' + a + '">' + a + '</option>';
    }).join('');

    const criarBox = document.createElement('div');
    criarBox.className = 'admin-criar-conta-box';
    criarBox.innerHTML =
      '<details class="admin-details">' +
      '<summary>+ Criar conta para colaboradora</summary>' +
      '<div class="admin-criar-conta-form">' +
      '<p style="font-size:.8rem;color:var(--text-muted);margin-bottom:12px">A conta é criada com senha padrão <strong>12345678</strong>. A pessoa deve trocar pelo "Esqueci minha senha".</p>' +
      '<div class="admin-field-row">' +
      '<label class="admin-field-label">Nome completo<input type="text" id="criarNome" placeholder="Nome completo" /></label>' +
      '<label class="admin-field-label">E-mail @previ.com.br<input type="email" id="criarEmail" placeholder="nome@previ.com.br" /></label>' +
      '<label class="admin-field-label">Área / Setor<select id="criarArea" style="padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);width:100%">' + criarAreaOptions + '</select></label>' +
      '<label class="admin-field-label">Sua senha (confirmação)<input type="password" id="criarAdminPwd" placeholder="Sua senha de admin" /></label>' +
      '</div>' +
      '<p class="admin-msg" id="criarMsg" style="margin-top:8px" hidden></p>' +
      '<button type="button" class="btn btn--sm" id="criarContaBtn">Criar conta</button>' +
      '</div>' +
      '</details>';
    c.appendChild(criarBox);

    if (window.faAuth && window.faAuth.autoPreviDominio) {
      window.faAuth.autoPreviDominio(document.getElementById('criarEmail'));
    }

    document.getElementById('criarContaBtn').addEventListener('click', function () {
      const btn  = this;
      const msg  = document.getElementById('criarMsg');
      msg.hidden = true; msg.style.color = '';
      btn.disabled = true; btn.textContent = 'Aguarde…';
      window.faAuth.criarContaPorAdmin(
        {
          name:  document.getElementById('criarNome').value,
          email: document.getElementById('criarEmail').value,
          area:  document.getElementById('criarArea').value
        },
        document.getElementById('criarAdminPwd').value,
        function (r) {
          btn.disabled = false; btn.textContent = 'Criar conta';
          if (r.error) {
            msg.textContent = r.error; msg.style.color = 'var(--danger, #f87171)'; msg.hidden = false;
          } else {
            msg.textContent = 'Conta criada com sucesso! Senha padrão: 12345678'; msg.style.color = 'var(--accent)'; msg.hidden = false;
            document.getElementById('criarNome').value = '';
            document.getElementById('criarEmail').value = '';
            document.getElementById('criarArea').value = '';
            document.getElementById('criarAdminPwd').value = '';
            loadCadastrados();
          }
        }
      );
    });

    /* ---- Filtros (combináveis) + busca + ordenação ----
       Tudo deriva dos MESMOS critérios da linha (situacaoCadastro, confirmacaoCadastro, liberacaoCadastro): não existe
       uma segunda lógica de situação. As opções de Área e de "Liberado por" saem só do que está gravado. A lista na tela
       (filtros + busca + ordem) é exatamente o que o Excel baixa. Os filtros ficam no fluxo da página — só o cabeçalho
       da tabela fica fixo na rolagem. */
    var marcasOk = marcas !== null && marcas !== undefined;
    list.forEach(function (p) {
      p._sit = situacaoCadastro(p); p._conf = confirmacaoCadastro(p); p._lib = liberacaoCadastro(p); p._orig = origemCadastro(p);
      p._teste = eContaDeTeste(p, marcas); p._marcasOk = marcasOk;
    });
    var nTestes = list.filter(function (p) { return p._teste; }).length;
    /* Conta de teste é um recorte combinável com os outros: o padrão esconde as marcadas (com aviso e "Mostrar todas") */
    function noTipo(p) { return filtros.teste === 'todas' || (filtros.teste === 'testes' ? p._teste : !p._teste); }
    function contagemDoTipo() {
      var base = list.filter(noTipo);
      return { ativos: base.filter(function (p) { return !p._sit.bloqueado; }).length,
               pendentes: base.filter(function (p) { return p._sit.pendente; }).length,
               bloqueados: base.filter(function (p) { return p._sit.bloqueado; }).length, todos: base.length };
    }
    var PADRAO = { status: 'ativos', q: '', area: '', conf: '', lib: '', origem: '', data: '', de: '', ate: '', por: '', ordem: 'nome', teste: 'nao-teste' };
    var filtros = Object.assign({}, PADRAO);
    var contagem = contagemDoTipo();

    var nomePorEmail = {};
    list.forEach(function (p) { if (p.email && p.name) nomePorEmail[String(p.email).toLowerCase()] = p.name; });
    function chavePor(p) { return p._lib.porEmail || (p._lib.porNome ? 'nome:' + p._lib.porNome : ''); }
    function contaPor(fn) {
      var o = {};
      list.forEach(function (p) { var k = fn(p); if (k) o[k] = (o[k] || 0) + 1; });
      return o;
    }
    var areas = contaPor(function (p) { return String(p.area || '').trim(); });
    var porQuem = contaPor(chavePor);
    /* Quem liberou: a IDENTIDADE é o e-mail gravado (approvedByAdmin no botão, createdByAdmin na conta criada — o banco
       não guarda UID). O nome gravado na hora (approvedByAdminName) muda com o tempo ("CADU" e o nome completo são o
       mesmo e-mail): com o e-mail, mostra-se o nome ATUAL do cadastro dessa pessoa; sem cadastro, o último nome gravado
       e, sem nenhum, o e-mail. Liberação sem e-mail gravado fica separada pelo nome gravado ("nome:…") — nunca se junta
       por semelhança de nome. Nada disso altera o que está gravado no banco. */
    var nomeGravadoPor = {}, quandoGravadoPor = {};
    list.forEach(function (p) {
      var k = chavePor(p), n = p._lib.porNome, t = Date.parse(p._lib.quandoIso) || 0;
      if (k && n && n.indexOf('@') < 0 && !(quandoGravadoPor[k] > t)) { nomeGravadoPor[k] = n; quandoGravadoPor[k] = t; }
    });
    function rotuloPor(k) {
      if (k.indexOf('nome:') === 0) return k.slice(5);
      return nomePorEmail[k] || nomeGravadoPor[k] || k;
    }
    function quemLiberou(p) { var k = chavePor(p); return k ? rotuloPor(k) : ''; }
    function opcoes(obj, rotulo) {
      return Object.keys(obj).sort(function (a, b) { return rotulo(a).localeCompare(rotulo(b), 'pt'); })
        .map(function (k) { return '<option value="' + esc(k) + '">' + esc(rotulo(k)) + ' (' + obj[k] + ')</option>'; }).join('');
    }
    var contConf = contaPor(function (p) { return p._conf; }), contLib = contaPor(function (p) { return p._lib.tipo; });
    var contOrig = contaPor(function (p) { return p._orig.tipo; });
    function opcoesFixas(rotulos, cont) {
      return Object.keys(rotulos).filter(function (k) { return cont[k]; })
        .map(function (k) { return '<option value="' + k + '">' + esc(rotulos[k]) + ' (' + cont[k] + ')</option>'; }).join('');
    }

    const controlsWrap = document.createElement('div');
    controlsWrap.className = 'cad-filtros';
    controlsWrap.innerHTML =
      '<div class="cad-filtros-linha">' +
        '<div class="admin-status-btns" role="group" aria-label="Situação">' +
        '<button type="button" class="admin-status-btn active" data-status="ativos">Ativos (' + contagem.ativos + ')</button>' +
        '<button type="button" class="admin-status-btn" data-status="pendentes" title="Cadastro próprio sem confirmação do e-mail registrada e sem liberação do admin (bloqueados não entram)">Pendentes (' + contagem.pendentes + ')</button>' +
        '<button type="button" class="admin-status-btn" data-status="bloqueados">Bloqueados (' + contagem.bloqueados + ')</button>' +
        '<button type="button" class="admin-status-btn" data-status="todos">Todos (' + list.length + ')</button>' +
        '</div>' +
        '<input id="cadastradosFiltro" type="search" placeholder="Filtrar por nome ou e-mail…" aria-label="Filtrar por nome ou e-mail" />' +
      '</div>' +
      '<details class="admin-details cad-mais-filtros" id="cadMaisFiltros">' +
        '<summary>Mais filtros <span class="cad-filtros-ativos" id="cadFiltrosAtivos"></span></summary>' +
        '<div class="cad-filtros-grade">' +
          '<label class="cad-filtro">Área<select id="cadFiltroArea"><option value="">Todas</option>' + opcoes(areas, function (k) { return k; }) + '</select></label>' +
          '<label class="cad-filtro">Confirmação do e-mail<select id="cadFiltroConf"><option value="">Todas</option>' + opcoesFixas(ROTULO_CONFIRMACAO, contConf) + '</select></label>' +
          '<label class="cad-filtro">Liberação administrativa<select id="cadFiltroLib"><option value="">Todas</option>' + opcoesFixas(ROTULO_LIBERACAO, contLib) + '</select></label>' +
          '<label class="cad-filtro">Canal de criação<select id="cadFiltroOrigem"><option value="">Todas</option>' + opcoesFixas(ROTULO_ORIGEM, contOrig) + '</select></label>' +
          '<label class="cad-filtro">Liberado por<select id="cadFiltroPor"><option value="">Qualquer pessoa</option>' + opcoes(porQuem, rotuloPor) + '</select></label>' +
          '<label class="cad-filtro">Contas de teste<select id="cadFiltroTeste">' +
            '<option value="nao-teste">Não marcadas como teste (' + (list.length - nTestes) + ')</option>' +
            '<option value="testes">Testes (' + nTestes + ')</option><option value="todas">Todas (' + list.length + ')</option></select></label>' +
          '<label class="cad-filtro">Data do cadastro<select id="cadFiltroData"><option value="">Qualquer data</option>' +
            '<option value="hoje">Hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option>' +
            '<option value="intervalo">Intervalo…</option></select></label>' +
          '<label class="cad-filtro" id="cadFiltroDeRotulo" hidden>De<input type="date" id="cadFiltroDe" /></label>' +
          '<label class="cad-filtro" id="cadFiltroAteRotulo" hidden>Até<input type="date" id="cadFiltroAte" /></label>' +
        '</div>' +
      '</details>' +
      '<div class="cad-filtros-linha cad-resultado-linha">' +
        '<p class="cad-resultado" id="cadastradosResultado" aria-live="polite"></p>' +
        '<p class="cad-aviso-teste" id="cadAvisoTeste" hidden><span id="cadAvisoTesteTexto"></span> ' +
          '<button type="button" class="avp-mapa-link" id="cadMostrarTodas">Mostrar todas</button></p>' +
        /* Uma explicação só, para a lista inteira — nenhuma linha repete isto. Confirmação do e-mail e liberação
           administrativa são registros independentes (auth.js: entra quem tem o e-mail confirmado no Firebase Auth OU
           adminApproved; bloqueio barra sempre), e a tela não pode sugerir qual deles deu o acesso. */
        '<details class="cad-ajuda" id="cadAjuda"><summary>Como ler esta lista</summary>' +
          '<ul class="cad-ajuda-texto">' +
            '<li><strong>Confirmação do e-mail</strong> (feita pela própria pessoa, pelo link) e <strong>liberação administrativa</strong> (botão "Confirmar cadastro") são mecanismos independentes: basta um deles para a pessoa ter acesso.</li>' +
            '<li>A mesma pessoa pode ter os dois registrados. Um não apaga nem substitui o outro.</li>' +
            '<li><strong>Canal de criação</strong> é <em>por onde</em> a conta foi criada: o painel do administrador ("Criar conta") ou o formulário de cadastro. <strong>Liberação administrativa</strong> é quem <em>autorizou o acesso</em> — uma conta criada pelo formulário pode ter sido liberada depois pelo administrador.</li>' +
            '<li>O canal não comprova quem preencheu o formulário: ele não registra quem digitou (um administrador pode ter cadastrado outra pessoa por ele). Pelo painel, fica registrado o administrador que criou.</li>' +
            '<li>Cadastros anteriores a 14/08/2026 não têm marca individual de canal: aparecem como formulário de cadastro porque, até essa data, o formulário era o único jeito de criar uma conta ("fluxo anterior a 14/08/2026").</li>' +
            '<li>Contas criadas pelo administrador e cadastros anteriores a 14/08/2026 não precisam confirmar o e-mail ("Não exigida").</li>' +
            '<li>Conta bloqueada não acessa, mesmo com confirmação ou liberação.</li>' +
            '<li>A confirmação aparece aqui quando o site a registra, no acesso seguinte da pessoa: uma confirmação já feita no e-mail pode ainda constar como "Não registrada".</li>' +
            '<li>Sem datas suficientes, não é possível saber qual dos dois mecanismos permitiu o acesso primeiro.</li>' +
          '</ul>' +
        '</details>' +
        '<label class="cad-filtro cad-ordem">Ordenar por<select id="cadOrdem">' +
          '<option value="nome">Nome (A–Z)</option><option value="cadastro-recente">Cadastro mais recente</option>' +
          '<option value="cadastro-antigo">Cadastro mais antigo</option><option value="liberacao-recente">Liberação mais recente</option>' +
          '<option value="liberacao-antiga">Liberação mais antiga</option></select></label>' +
        '<button type="button" class="btn btn--sm" id="cadLimparFiltros" hidden>Limpar filtros</button>' +
        '<button type="button" class="btn btn--sm" id="cadastradosExportarBtn" title="Baixa em Excel a lista que está na tela (com os filtros aplicados)">&#x1F4CA; Exportar Excel</button>' +
      '</div>';
    c.appendChild(controlsWrap);
    const exportMsg = document.createElement('p');
    exportMsg.className = 'admin-msg';
    exportMsg.id = 'cadastradosExportMsg';
    exportMsg.hidden = true;
    c.appendChild(exportMsg);

    const tbl = document.createElement('table');
    tbl.className = 'admin-table';
    /* Uma coluna por ação enchia a tabela de botões: dez colunas, cinco delas
       só de botão, todas vermelhas de "admin-del-btn" — e o que não cabia na
       tela ficava escondido atrás de uma rolagem lateral cuja barra só
       aparecia no fim de uma tabela de milhares de pixels de altura. Ninguém
       rola 3.000px para descobrir que existe um "Bloquear". Agora a linha
       mostra o que identifica a pessoa e a ação do dia a dia; o resto mora no
       menu "⋯", com o nome dela no topo — assim também não se erra de linha
       numa lista de centenas. */
    tbl.innerHTML = '<thead><tr><th scope="col">Nome</th><th scope="col">E-mail</th><th scope="col">Área</th>' +
      '<th scope="col" title="Data do cadastro e por onde a conta foi criada: painel do administrador ou formulário de cadastro. Não diz quem preencheu o formulário nem quem liberou o acesso.">Cadastro e canal</th>' +
      '<th scope="col" title="Registrada pelo site quando a pessoa entra com o e-mail já confirmado no Firebase. A data é a do registro, não a do clique no link.">Confirmação do <span class="cad-data">e-mail</span></th>' +
      '<th scope="col" title="Ação do administrador (botão Confirmar cadastro ou conta criada no painel). Independente da confirmação do e-mail.">Liberação administrativa</th><th scope="col">Situação</th><th scope="col">Ações</th></tr></thead>';
    const tbody = document.createElement('tbody');
    const vazio = document.createElement('p');
    vazio.className = 'cad-vazio'; vazio.id = 'cadastradosVazio'; vazio.hidden = true;
    vazio.textContent = 'Nenhum cadastro com esses filtros.';

    /* Data do cadastro: dias do calendário no fuso do navegador ("hoje" começa à meia-noite local). */
    function noPeriodo(p) {
      if (!filtros.data) return true;
      var d = p.createdAt ? new Date(p.createdAt) : null;
      if (!d || isNaN(d)) return false;
      var agora = new Date(), inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
      var diasAtras = function (n) { return new Date(inicioHoje.getFullYear(), inicioHoje.getMonth(), inicioHoje.getDate() - n); };
      if (filtros.data === 'hoje') return d >= inicioHoje;
      if (filtros.data === '7')    return d >= diasAtras(6);
      if (filtros.data === '30')   return d >= diasAtras(29);
      var de = filtros.de ? new Date(filtros.de + 'T00:00:00') : null, ate = filtros.ate ? new Date(filtros.ate + 'T23:59:59.999') : null;
      return (!de || d >= de) && (!ate || d <= ate);
    }
    function porNome(a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); }
    function ordenar(arr) {
      if (filtros.ordem === 'nome') return arr.sort(porNome);
      var deLiberacao = filtros.ordem.indexOf('liberacao') === 0, recente = /recente$/.test(filtros.ordem);
      var t = function (p) { var v = Date.parse(deLiberacao ? p._lib.quandoIso : p.createdAt); return isNaN(v) ? null : v; };
      /* sem data (liberação antiga, sem liberação) vai sempre para o fim, por nome */
      return arr.sort(function (a, b) {
        var x = t(a), y = t(b);
        if (x === y) return porNome(a, b);
        if (x === null) return 1;
        if (y === null) return -1;
        return recente ? y - x : x - y;
      });
    }
    function filtrosAtivos() {
      return ['area', 'conf', 'lib', 'origem', 'por', 'data'].filter(function (k) { return filtros[k]; }).length + (filtros.teste !== PADRAO.teste ? 1 : 0);
    }
    var ROTULO_STATUS = { ativos: 'Ativos', pendentes: 'Pendentes', bloqueados: 'Bloqueados', todos: 'Todos' };

    var listaNaTela = []; /* o que a tabela está mostrando agora (filtros + busca + ordem) — é o que a exportação baixa */
    function applyFilters() {
      const q = filtros.q.trim().toLowerCase();
      /* o mesmo filtro, com e sem o recorte de teste: a diferença é o que o aviso conta */
      function passa(p, comTipo) {
        if (comTipo && !noTipo(p)) return false;
        var bloqueado = p._sit.bloqueado;
        if (filtros.status === 'ativos'     && bloqueado)  return false;
        if (filtros.status === 'pendentes'  && !p._sit.pendente) return false;
        if (filtros.status === 'bloqueados' && !bloqueado) return false;
        if (filtros.area && String(p.area || '').trim() !== filtros.area) return false;
        if (filtros.conf && p._conf !== filtros.conf) return false;
        if (filtros.lib && p._lib.tipo !== filtros.lib) return false;
        if (filtros.origem && p._orig.tipo !== filtros.origem) return false;
        if (filtros.por && chavePor(p) !== filtros.por) return false;
        if (!noPeriodo(p)) return false;
        if (!q) return true;
        return (p.name || '').toLowerCase().indexOf(q) !== -1 || (p.email || '').toLowerCase().indexOf(q) !== -1;
      }
      var filtered = ordenar(list.filter(function (p) { return passa(p, true); }));
      listaNaTela = filtered;
      tbody.innerHTML = '';
      var badgeEl = document.getElementById('cadastradosBadge');
      if (badgeEl) badgeEl.textContent = filtered.length;
      var n = filtered.length, extras = filtrosAtivos();
      var cont = contagemDoTipo();
      controlsWrap.querySelectorAll('.admin-status-btn').forEach(function (b) { b.textContent = ROTULO_STATUS[b.dataset.status] + ' (' + cont[b.dataset.status] + ')'; });
      document.getElementById('cadastradosResultado').textContent =
        n + (n === 1 ? ' cadastro encontrado' : ' cadastros encontrados') + ' de ' + cont.todos;
      /* Aviso: o que o recorte de teste está escondendo (inclusive resultados da busca); nunca esconde em silêncio */
      var aviso = '';
      if (!marcasOk) aviso = 'Não foi possível carregar a marcação de contas de teste: a lista mostra todos os cadastros, sem separar os de teste.';
      else if (filtros.teste === 'nao-teste' && nTestes) {
        var escondidos = list.filter(function (p) { return p._teste && passa(p, false); }).length;
        aviso = q || extras
          ? (escondidos ? escondidos + (escondidos === 1 ? ' conta marcada como teste também atende' : ' contas marcadas como teste também atendem') + ' a esta busca e não aparece' + (escondidos === 1 ? '' : 'm') + '.' : '')
          : nTestes + (nTestes === 1 ? ' conta marcada como teste não aparece' : ' contas marcadas como teste não aparecem') + ' nesta lista.';
      } else if (filtros.teste === 'testes') aviso = 'Mostrando só as contas marcadas como teste.';
      var avisoEl = document.getElementById('cadAvisoTeste');
      document.getElementById('cadAvisoTesteTexto').textContent = aviso;
      avisoEl.hidden = !aviso;
      document.getElementById('cadMostrarTodas').hidden = !marcasOk || filtros.teste === 'todas';
      document.getElementById('cadFiltrosAtivos').textContent = extras ? '(' + extras + ' ativo' + (extras === 1 ? '' : 's') + ')' : '';
      var mudou = Object.keys(PADRAO).some(function (k) { return filtros[k] !== PADRAO[k]; });
      document.getElementById('cadLimparFiltros').hidden = !mudou;
      vazio.hidden = n > 0;
      filtered.forEach(function (p) {
        var bloqueado = p._sit.bloqueado;
        var emailBadge = p._sit.pendente
          ? '<span class="admin-badge" style="background:rgba(245,197,66,.18);color:var(--accent)" title="Cadastro próprio — sem confirmação do e-mail registrada e sem liberação do admin">Pendente</span>'
          : '';
        var statusBadge = '<span class="admin-badge" style="background:' + (bloqueado ? 'rgba(255,59,48,.18)' : 'rgba(26,178,174,.18)') + ';color:' + (bloqueado ? 'var(--red)' : 'var(--cyan)') + '">' + (bloqueado ? 'Bloqueado' : 'Ativo') + '</span>';
        /* "Confirmação do e-mail": a categoria e, embaixo, o que o banco comprova sobre ela */
        var celConfirmou = '<span class="cad-valor">' + esc(ROTULO_CONFIRMACAO[p._conf]) + '</span>';
        if (p._conf === 'confirmado') {
          celConfirmou += '<span class="cad-sub">' + (p.emailConfirmadoEm ? 'registrada em ' + dataHoraCadHtml(p.emailConfirmadoEm) : 'data exata não registrada') + '</span>';
        } else if (p._conf === 'nao-exigida') {
          celConfirmou += '<span class="cad-sub">' + (p.createdByAdmin ? 'conta criada pelo admin' : 'cadastro anterior à exigência') + '</span>';
        }
        var titConf = p._conf === 'sem-registro'
          ? 'O cadastro não tem a confirmação registrada: a pessoa ainda não confirmou, ou confirmou e ainda não entrou no site depois disso.'
          : p._conf === 'confirmado' && !p.emailConfirmadoEm ? 'Confirmação anterior ao registro automático (anotação única feita a partir do Firebase Auth); a data do clique não existe.' : '';
        /* "Liberação administrativa": data (ou a categoria, quando não há data) e quem — registra a AÇÃO do admin, não a
           causa do acesso (a pessoa pode ter confirmado o e-mail também) */
        var lib = p._lib, celLiberado;
        if (lib.tipo === 'liberado')     celLiberado = '<span class="cad-valor">' + dataHoraCadHtml(lib.quandoIso) + '</span>';
        else if (lib.tipo === 'criado')  celLiberado = '<span class="cad-valor">Conta criada pelo admin</span><span class="cad-sub">' + dataHoraCadHtml(lib.quandoIso) + '</span>';
        else if (lib.tipo === 'antiga')  celLiberado = '<span class="cad-valor">Liberação antiga</span><span class="cad-sub">sem data nem autor registrados</span>';
        else                             celLiberado = '<span class="cad-valor cad-nada">Nenhuma</span>';
        if (lib.porNome) {
          var quem = quemLiberou(p);
          celLiberado += '<span class="cad-sub cad-por">por ' + (quem.indexOf('@') > 0 ? emailCadHtml(quem) : esc(quem)) + '</span>';
        }
        var nomeP = p.name || p.email || '—';
        var tr = document.createElement('tr');
        if (bloqueado) tr.classList.add('cad-linha-bloqueada');
        /* data-label é o que vira o rótulo de cada campo quando a tabela
           deixa de ser tabela e vira cartão, no celular (ver pages.css). */
        tr.innerHTML =
          '<td data-label="Nome" class="cad-col-nome">' + esc(p.name || '—') +
            (p._teste ? ' <span class="admin-badge cad-teste-badge" title="Marcada como conta de teste pelo administrador geral (só identificação: não muda acesso)">Teste</span>' : '') + '</td>' +
          '<td data-label="E-mail" class="cad-col-email"><span class="cad-celula">' + emailCadHtml(p.email) + '</span></td>' +
          '<td data-label="Área">' + esc(p.area || '—') + '</td>' +
          '<td data-label="Cadastro e canal"><span class="cad-celula"><span class="cad-valor">' + dataHoraCadHtml(p.createdAt) + '</span>' +
            '<span class="cad-sub cad-origem"' + (p._orig.historica ? ' title="Sem marca individual: até 14/08/2026, o formulário de cadastro era o único jeito de criar uma conta."' : '') + '>' +
            esc(textoOrigem(p._orig)) + '</span></span></td>' +
          '<td data-label="Confirmação do e-mail" class="cad-col-conf"' + (titConf ? ' title="' + esc(titConf) + '"' : '') + '><span class="cad-celula">' + celConfirmou + '</span></td>' +
          '<td data-label="Liberação administrativa" class="cad-col-lib"><span class="cad-celula">' + celLiberado + '</span></td>' +
          '<td data-label="Situação"><span class="cad-situacao">' + statusBadge + emailBadge + '</span></td>' +
          '<td data-label="Ações"><span class="cad-acoes">' +
            '<button class="admin-row-btn admin-edit-cad-btn" data-key="' + esc(p._key) + '" title="Editar nome, área e e-mail">&#x270E; Editar</button>' +
            '<button class="admin-row-btn cad-mais-btn" data-key="' + esc(p._key) + '" title="Mais ações para ' + esc(nomeP) + '" aria-label="Mais ações para ' + esc(nomeP) + '">&#x22EF;</button>' +
          '</span></td>';
        tbody.appendChild(tr);
      });
    }
    tbl.appendChild(tbody);
    var tblWrap = document.createElement('div');
    tblWrap.className = 'table-scroll-wrap';
    tblWrap.appendChild(tbl);
    c.appendChild(tblWrap);
    c.appendChild(vazio);
    applyFilters();

    /* Filtro por situação */
    function marcarStatus() {
      controlsWrap.querySelectorAll('.admin-status-btn').forEach(function (b) {
        var ativo = b.dataset.status === filtros.status;
        b.classList.toggle('active', ativo);
        b.setAttribute('aria-pressed', ativo ? 'true' : 'false');
      });
    }
    marcarStatus();
    controlsWrap.querySelectorAll('.admin-status-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { filtros.status = btn.dataset.status; marcarStatus(); applyFilters(); });
    });

    /* Busca, filtros adicionais e ordem */
    var CAMPOS = { cadastradosFiltro: 'q', cadFiltroArea: 'area', cadFiltroConf: 'conf', cadFiltroLib: 'lib', cadFiltroPor: 'por',
                   cadFiltroTeste: 'teste', cadFiltroOrigem: 'origem', cadFiltroData: 'data', cadFiltroDe: 'de', cadFiltroAte: 'ate', cadOrdem: 'ordem' };
    function mostrarIntervalo() {
      var intervalo = filtros.data === 'intervalo';
      document.getElementById('cadFiltroDeRotulo').hidden = !intervalo;
      document.getElementById('cadFiltroAteRotulo').hidden = !intervalo;
    }
    Object.keys(CAMPOS).forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        filtros[CAMPOS[id]] = el.value || '';
        if (id === 'cadFiltroData') mostrarIntervalo();
        applyFilters();
      });
    });
    document.getElementById('cadLimparFiltros').addEventListener('click', function () {
      filtros = Object.assign({}, PADRAO);
      Object.keys(CAMPOS).forEach(function (id) { document.getElementById(id).value = filtros[CAMPOS[id]]; });
      mostrarIntervalo(); marcarStatus(); applyFilters();
      document.getElementById('cadastradosFiltro').focus();
    });
    /* "Mostrar todas": o caminho curto para a lista completa (o mesmo que escolher "Todas" em Contas de teste) */
    document.getElementById('cadMostrarTodas').addEventListener('click', function () {
      filtros.teste = 'todas';
      document.getElementById('cadFiltroTeste').value = 'todas';
      applyFilters();
    });
    /* EXPORTAR EM EXCEL — exatamente a lista na tela (filtros + busca, na ordem escolhida), com as colunas da tabela.
       Usa a mesma biblioteca das outras exportações (forca-agil/xlsx.mini.min.js), carregada só na hora. O arquivo tem
       dados pessoais: avisa. */
    document.getElementById('cadastradosExportarBtn').addEventListener('click', function () {
      var btn = this;
      if (btn.disabled) return;
      var pessoas = listaNaTela.slice();
      function aviso(texto, erro) { exportMsg.textContent = texto; exportMsg.style.color = erro ? 'var(--danger, #f87171)' : 'var(--accent)'; exportMsg.hidden = false; }
      if (!pessoas.length) { aviso('Nada a exportar: a lista na tela está vazia.', true); return; }
      btn.disabled = true; btn.textContent = 'Gerando…';
      carregarXlsxAdmin(function (erro) {
        btn.disabled = false; btn.innerHTML = '&#x1F4CA; Exportar Excel';
        if (erro || !window.XLSX) { aviso('Não foi possível gerar o arquivo agora. Tente de novo.', true); return; }
        /* Mesmas categorias e textos da tabela: o Excel nunca classifica diferente da tela. */
        var linhas = [['Nome', 'E-mail', 'Área', 'Cadastro em', 'Canal de criação', 'Confirmação do e-mail', 'Confirmação registrada em',
          'Liberação administrativa', 'Liberado por', 'Situação', 'Conta de teste']].concat(pessoas.map(function (p) {
          var lib = p._lib;
          var libEm = lib.tipo === 'liberado' ? dataHoraCad(lib.quandoIso)
            : lib.tipo === 'criado' ? 'Conta criada pelo admin em ' + dataHoraCad(lib.quandoIso) : ROTULO_LIBERACAO[lib.tipo];
          return [p.name || '', p.email || '', p.area || '', dataHoraCad(p.createdAt), textoOrigem(p._orig), textoConfirmouEmail(p), textoConfirmacaoEm(p),
            libEm, lib.porNome ? quemLiberou(p) : '', rotuloSituacaoCadastro(p._sit), p._teste ? 'Sim' : 'Não'];
        }));
        var ws = window.XLSX.utils.aoa_to_sheet(linhas);
        ws['!cols'] = [{ wch: 40 }, { wch: 36 }, { wch: 10 }, { wch: 17 }, { wch: 40 }, { wch: 14 }, { wch: 22 }, { wch: 36 }, { wch: 32 }, { wch: 11 }, { wch: 14 }];
        var wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, 'Cadastrados');
        var hoje = new Date();
        window.XLSX.writeFile(wb, 'forca-agil-cadastrados-' + hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0') + '.xlsx');
        aviso('Arquivo gerado com ' + pessoas.length + ' pessoa' + (pessoas.length === 1 ? '' : 's') + '. Ele contém dados pessoais — uso interno.');
      });
    });

    /* Delegação de eventos. A linha tem duas portas: a edição, que é o do
       dia a dia, e o "⋯", que abre o resto num modal com o nome da pessoa
       no topo. */
    tbody.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var pessoa = list.filter(function (x) { return x._key === btn.dataset.key; })[0];
      if (!pessoa) return;

      if (btn.classList.contains('admin-edit-cad-btn')) { openCadastroEditModal(pessoa); return; }
      if (btn.classList.contains('cad-mais-btn'))       { openCadastroAcoesModal(pessoa); return; }
    });
  }

  /* ---- Administradores ---- */
  function loadAdmins() {
    const c = document.getElementById('adminAdmins');
    if (!c) return;

    const sess = window.faAuth && window.faAuth.getSession();
    const souSuperAdmin = !!(sess && SUPER_ADMINS.indexOf((sess.email || '').toLowerCase()) !== -1);

    function render() {
      firebase.database().ref('fa-admins').once('value', function (snap) {
        const data = snap.val() || {};
        const dbList = Object.values(data).sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); });
        c.innerHTML = '';

        /* Aviso sobre super-admins fixos */
        const info = document.createElement('p');
        info.className = 'admin-empty';
        info.style.marginBottom = '20px';
        info.innerHTML = '<b>Super-admins fixos</b> (não removíveis via painel): ' +
          SUPER_ADMINS.map(function (e) { return esc(e); }).join(', ');
        c.appendChild(info);

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Administradores adicionais <span class="admin-badge">' + dbList.length + '</span>';
        c.appendChild(hdr);

        if (!dbList.length) {
          const empty = document.createElement('p');
          empty.className = 'admin-empty';
          empty.textContent = 'Nenhum administrador adicional cadastrado.';
          c.appendChild(empty);
        } else {
          const tbl = document.createElement('table');
          tbl.className = 'admin-table';
          tbl.innerHTML = '<thead><tr><th>Nome</th><th>E-mail</th><th>Desde</th>' + (souSuperAdmin ? '<th></th>' : '') + '</tr></thead>';
          const tbody = document.createElement('tbody');
          dbList.forEach(function (p) {
            const tr = document.createElement('tr');
            tr.innerHTML =
              '<td>' + esc(p.name || '—') + '</td>' +
              '<td>' + esc(p.email || '—') + '</td>' +
              '<td>' + fmtDate(p.addedAt) + '</td>' +
              (souSuperAdmin ? '<td><button class="admin-del-btn" data-key="' + esc(emailKey(p.email)) + '" data-name="' + esc(p.name || p.email) + '">Remover</button></td>' : '');
            tbody.appendChild(tr);
          });
          tbl.appendChild(tbody);
          const admTblWrap = document.createElement('div');
          admTblWrap.className = 'table-scroll-wrap';
          admTblWrap.appendChild(tbl);
          c.appendChild(admTblWrap);

          if (souSuperAdmin) {
            tbody.addEventListener('click', function (e) {
              const btn = e.target.closest('.admin-del-btn');
              if (!btn) return;
              adminConfirm('Remover ' + btn.dataset.name + ' dos administradores?', function () {
                firebase.database().ref('fa-admins/' + btn.dataset.key).remove(function () { render(); });
              });
            });
          }
        }

        if (!souSuperAdmin) {
          const aviso = document.createElement('p');
          aviso.className = 'admin-empty';
          aviso.style.marginTop = '20px';
          aviso.textContent = 'Só tatianefdirene e danielfrazao podem adicionar ou remover administradores.';
          c.appendChild(aviso);
          return;
        }

        /* Formulário de adição — só para super-admins */
        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Adicionar administrador</h4>' +
          '<div class="admin-colab-row">' +
            '<input id="adminName"  type="text"  placeholder="Nome completo" autocomplete="off" />' +
            '<input id="adminEmail" type="email" placeholder="e-mail" autocomplete="off" />' +
            '<button class="btn btn--primary" id="adminAddBtn">Adicionar</button>' +
          '</div>' +
          '<ul id="adminSugestoes" class="admin-sugestoes" style="display:none"></ul>' +
          '<p id="adminMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan)"></p>';
        c.appendChild(form);

        if (window.faAuth && window.faAuth.autoPreviDominio) {
          window.faAuth.autoPreviDominio(document.getElementById('adminEmail'));
        }

        /* Sugestões a partir de Cadastrados (fa-users) conforme se digita no
           nome ou no e-mail: escolher uma preenche os dois campos. Quem não
           tem cadastro continua podendo ser digitado à mão. Enquanto a
           leitura não chega, a lista diz "Carregando" — nunca "nenhum". */
        (function () {
          const inpNome  = document.getElementById('adminName');
          const inpEmail = document.getElementById('adminEmail');
          const lista    = document.getElementById('adminSugestoes');
          const jaAdmin  = {};
          SUPER_ADMINS.forEach(function (e) { jaAdmin[e.toLowerCase()] = true; });
          dbList.forEach(function (p) { if (p.email) jaAdmin[p.email.toLowerCase()] = true; });
          let usuarios = [], carregado = false, falhou = false, origem = inpNome;

          function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

          firebase.database().ref('fa-users').once('value', function (snap) {
            usuarios = Object.values(snap.val() || {})
              .filter(function (u) { return u && u.email && u.name; })
              .map(function (u) { return { name: u.name, email: String(u.email).toLowerCase(), area: u.area || '', _n: norm(u.name) + ' ' + norm(u.email) }; })
              .sort(function (a, b) { return a.name.localeCompare(b.name, 'pt'); });
            carregado = true;
            if (document.activeElement === inpNome || document.activeElement === inpEmail) desenhar();
          }, function () { falhou = true; desenhar(); });

          /* No e-mail, o "@previ.com.br" já vem escrito ao focar (autoPreviDominio) e o cursor
             pode cair antes, depois ou no meio dele (no celular, onde o dedo tocou). O que a
             pessoa digitou é o trecho inserido num ponto só do domínio: acha esse ponto. */
          function digitadoNoEmail(v) {
            const D = '@previ.com.br', s = String(v || '');
            if (s.length >= D.length) {
              for (let k = 0; k <= D.length; k++) {
                if (s.slice(0, k).toLowerCase() === D.slice(0, k) && s.slice(s.length - (D.length - k)).toLowerCase() === D.slice(k)) {
                  return s.slice(k, s.length - (D.length - k));
                }
              }
            }
            return s.split('@')[0];
          }

          function fechar() { lista.style.display = 'none'; lista.innerHTML = ''; }

          function desenhar() {
            const q = norm(origem === inpEmail ? digitadoNoEmail(origem.value) : origem.value).trim();
            if (q.length < 2) { fechar(); return; }
            lista.innerHTML = '';
            const achados = usuarios.filter(function (u) { return u._n.indexOf(q) !== -1; }).slice(0, 8);
            if (!achados.length) {
              const li = document.createElement('li');
              li.className = 'admin-sugestao-vazia';
              li.textContent = falhou ? 'Não consegui ler os cadastros — digite nome e e-mail à mão.'
                : !carregado ? 'Carregando cadastros…'
                : 'Nenhum cadastro encontrado — digite nome e e-mail à mão.';
              lista.appendChild(li);
            } else {
              achados.forEach(function (u) {
                const li = document.createElement('li');
                const admin = !!jaAdmin[u.email];
                li.innerHTML = '<span class="admin-sugestao-nome">' + esc(u.name) + (admin ? ' <em>(já é admin)</em>' : '') + '</span>' +
                  '<span class="admin-sugestao-info">' + esc(u.email) + (u.area ? ' · ' + esc(u.area) : '') + '</span>';
                if (admin) { li.className = 'admin-sugestao-desativada'; }
                else {
                  li.tabIndex = 0;
                  li.setAttribute('role', 'option');
                  const escolher = function () {
                    inpNome.value  = u.name;
                    inpEmail.value = u.email;
                    fechar();
                    document.getElementById('adminAddBtn').focus();
                  };
                  /* mousedown: escolhe antes de o campo perder o foco e fechar a lista */
                  li.addEventListener('mousedown', function (e) { e.preventDefault(); escolher(); });
                  li.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); escolher(); } });
                }
                lista.appendChild(li);
              });
            }
            lista.style.display = '';
          }

          [inpNome, inpEmail].forEach(function (inp) {
            inp.addEventListener('input', function () { origem = inp; desenhar(); });
            inp.addEventListener('keydown', function (e) {
              if (e.key === 'Escape') fechar();
              if (e.key === 'ArrowDown') { const p = lista.querySelector('li[tabindex]'); if (p) { e.preventDefault(); p.focus(); } }
            });
          });
          form.addEventListener('focusout', function () {
            setTimeout(function () { if (!form.contains(document.activeElement)) fechar(); }, 0);
          });
        })();

        document.getElementById('adminAddBtn').addEventListener('click', function () {
          const name  = window.faTurmasUtil.nomePessoa(document.getElementById('adminName').value);
          const email = (document.getElementById('adminEmail').value || '').trim().toLowerCase();
          const msg   = document.getElementById('adminMsg');
          if (!name || !email) { msg.style.color = 'var(--accent)'; msg.textContent = 'Preencha nome e e-mail.'; return; }
          if (!/^[^\s@]+@previ\.com\.br$/i.test(email)) { msg.style.color = 'var(--accent)'; msg.textContent = 'Use um e-mail @previ.com.br.'; return; }
          firebase.database().ref('fa-admins/' + emailKey(email)).set(
            { email: email, name: name, addedAt: new Date().toISOString() },
            function (err) {
              if (err) { msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar.'; return; }
              document.getElementById('adminName').value  = '';
              document.getElementById('adminEmail').value = '';
              msg.style.color = 'var(--cyan)'; msg.textContent = name + ' adicionado(a) como administrador(a).';
              render();
            }
          );
        });
      }, function (err) {
        console.error('[admin] erro ao carregar fa-admins', err);
        c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao carregar administradores. Recarregue a página ou verifique sua conexão.</p>';
      });
    }

    render();
  }

  /* ---- Tipos de atividade ----
     Lista administrável do campo "Tipo de atividade" do formulário de
     atividade do Roteiro (ver TIPOS/TIPOS_PADRAO em roteiro.js) — dado
     próprio em roteiro-tipos-atividade/<chave> = { nome, createdAt },
     sempre exibido/gravado em ordem alfabética. Qualquer admin gerencia
     (mesma regra de fa-diretores/fa-facilitadores) — não é dado
     sensível o bastante pra restringir aos dois super-admins. Na
     primeira vez que a aba é aberta com o nó ainda vazio (banco de
     produção nunca teve essa lista, só o array fixo que existia antes
     desta funcionalidade), semeia o nó com TIPOS_ATIVIDADE_PADRAO
     exposto por window.faRoteiro — dali em diante o banco manda. */
  function loadTiposAtividade() {
    const c = document.getElementById('adminTiposAtividade');
    if (!c) return;

    function render() {
      firebase.database().ref('roteiro-tipos-atividade').once('value', function (snap) {
        const data = snap.val();
        if (!data) {
          const padrao = (window.faRoteiro && window.faRoteiro.TIPOS_ATIVIDADE_PADRAO) || [];
          const writes = {};
          padrao.forEach(function (nome) {
            const key = firebase.database().ref('roteiro-tipos-atividade').push().key;
            writes[key] = { nome: nome, createdAt: new Date().toISOString() };
          });
          firebase.database().ref('roteiro-tipos-atividade').set(writes, function (err) {
            if (err) { c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao inicializar a lista de tipos.</p>'; return; }
            render();
          }).catch(function () {});
          return;
        }

        const lista = Object.keys(data).map(function (k) { return { key: k, nome: (data[k] && data[k].nome) || '' }; })
          .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt'); });
        c.innerHTML = '';

        const info = document.createElement('p');
        info.className = 'admin-empty';
        info.style.marginBottom = '20px';
        info.innerHTML = 'Lista usada no campo "Tipo de atividade" do formulário de atividade do Roteiro — sempre em ordem alfabética. Renomear ou remover um tipo não altera nenhuma atividade já cadastrada com o valor antigo: ela continua guardando o texto de antes, só deixa de aparecer pré-selecionada no formulário até alguém escolher um tipo novo e salvar. <b>"Intervalo"</b> tem efeito especial no roteiro (conta como pausa no cálculo do dia e ganha destaque visual na lista) — removê-lo ou renomeá-lo só afeta a possibilidade de escolher esse tipo em atividades novas.';
        c.appendChild(info);

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Tipos de atividade <span class="admin-badge">' + lista.length + '</span>';
        c.appendChild(hdr);

        if (!lista.length) {
          const empty = document.createElement('p');
          empty.className = 'admin-empty';
          empty.textContent = 'Nenhum tipo cadastrado.';
          c.appendChild(empty);
        } else {
          const tbl = document.createElement('table');
          tbl.className = 'admin-table';
          tbl.innerHTML = '<thead><tr><th>Nome</th><th></th></tr></thead>';
          const tbody = document.createElement('tbody');
          lista.forEach(function (t) {
            const tr = document.createElement('tr');
            tr.dataset.key = t.key;
            tr.innerHTML =
              '<td class="tipoAtv-nome">' + esc(t.nome) + '</td>' +
              '<td style="white-space:nowrap"><button class="btn btn--sm tipoAtv-edit-btn">Editar</button> <button class="admin-del-btn tipoAtv-del-btn">Remover</button></td>';
            tbody.appendChild(tr);
          });
          tbl.appendChild(tbody);
          const wrap = document.createElement('div');
          wrap.className = 'table-scroll-wrap';
          wrap.appendChild(tbl);
          c.appendChild(wrap);

          tbody.addEventListener('click', function (e) {
            const tr = e.target.closest('tr');
            if (!tr) return;
            const key = tr.dataset.key;

            if (e.target.closest('.tipoAtv-del-btn')) {
              const nomeAtual = tr.querySelector('.tipoAtv-nome').textContent;
              adminConfirm('Remover o tipo "' + nomeAtual + '"? Atividades que já usam esse tipo continuam com o valor gravado, só deixam de aparecer pré-selecionadas no formulário.', function () {
                firebase.database().ref('roteiro-tipos-atividade/' + key).remove(function () { render(); }).catch(function () {});
              });
              return;
            }
            if (e.target.closest('.tipoAtv-edit-btn')) {
              const nomeAtual = tr.querySelector('.tipoAtv-nome').textContent;
              const td = tr.children[0];
              td.innerHTML = '<input type="text" class="tipoAtv-edit-input" value="' + esc(nomeAtual) + '" style="width:100%;padding:4px 6px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:4px;color:var(--ink)">';
              const btnsTd = tr.children[1];
              btnsTd.innerHTML = '<button class="btn btn--sm btn--primary tipoAtv-save-btn">Salvar</button> <button class="btn btn--sm tipoAtv-cancel-btn">Cancelar</button>';
              td.querySelector('input').focus();
              return;
            }
            if (e.target.closest('.tipoAtv-cancel-btn')) { render(); return; }
            if (e.target.closest('.tipoAtv-save-btn')) {
              const novoNome = (tr.querySelector('.tipoAtv-edit-input').value || '').trim();
              if (!novoNome) return;
              const duplicado = lista.some(function (t) { return t.key !== key && t.nome.toLowerCase() === novoNome.toLowerCase(); });
              if (duplicado) { adminAlert('Já existe um tipo com esse nome.'); return; }
              firebase.database().ref('roteiro-tipos-atividade/' + key + '/nome').set(novoNome, function (err) {
                if (err) { adminAlert('Erro ao salvar. Tente novamente.'); return; }
                render();
              }).catch(function () {});
            }
          });
        }

        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Adicionar tipo de atividade</h4>' +
          '<div class="admin-colab-row">' +
            '<input id="tipoAtvNovoNome" type="text" placeholder="Nome do tipo (ex: Quebra-gelo)" />' +
            '<button class="btn btn--primary" id="tipoAtvAddBtn">Adicionar</button>' +
          '</div>' +
          '<p id="tipoAtvMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan)"></p>';
        c.appendChild(form);

        document.getElementById('tipoAtvAddBtn').addEventListener('click', function () {
          const nome = (document.getElementById('tipoAtvNovoNome').value || '').trim();
          const msg = document.getElementById('tipoAtvMsg');
          if (!nome) { msg.style.color = 'var(--accent)'; msg.textContent = 'Digite um nome.'; return; }
          const duplicado = lista.some(function (t) { return t.nome.toLowerCase() === nome.toLowerCase(); });
          if (duplicado) { msg.style.color = 'var(--accent)'; msg.textContent = 'Já existe um tipo com esse nome.'; return; }
          const key = firebase.database().ref('roteiro-tipos-atividade').push().key;
          firebase.database().ref('roteiro-tipos-atividade/' + key).set({ nome: nome, createdAt: new Date().toISOString() }, function (err) {
            if (err) { msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar.'; return; }
            document.getElementById('tipoAtvNovoNome').value = '';
            msg.style.color = 'var(--cyan)'; msg.textContent = '"' + nome + '" adicionado.';
            render();
          }).catch(function () {});
        });
      }, function (err) {
        console.error('[admin] erro ao carregar roteiro-tipos-atividade', err);
        c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao carregar tipos de atividade. Recarregue a página ou verifique sua conexão.</p>';
      }).catch(function () {});
    }

    render();
  }

  /* ---- Diretores ----
     Lista separada de fa-admins: marca quem enxerga um evento marcado
     "Visível só para diretores e administradores" (ver openEventoFormModal
     e eventoNaVitrine em app.js). Não dá acesso de admin nenhum — só essa
     visibilidade. Qualquer admin pode gerenciar (regra em fa-diretores),
     ao contrário de Administradores, que só os dois super-admins editam. */
  function loadDiretores() {
    const c = document.getElementById('adminDiretores');
    if (!c) return;

    function render() {
      firebase.database().ref('fa-diretores').once('value', function (snap) {
        const data = snap.val() || {};
        const dbList = Object.values(data).sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); });
        c.innerHTML = '';

        const info = document.createElement('p');
        info.className = 'admin-empty';
        info.style.marginBottom = '20px';
        info.textContent = 'Quem estiver aqui enxerga na página Turmas qualquer evento marcado "Visível só para diretores e administradores" — sem isso, ele some da vitrine dela como se estivesse fora da página. Não muda mais nada: continua sem acesso ao painel admin.';
        c.appendChild(info);

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Diretores <span class="admin-badge">' + dbList.length + '</span>';
        c.appendChild(hdr);

        if (!dbList.length) {
          const empty = document.createElement('p');
          empty.className = 'admin-empty';
          empty.textContent = 'Nenhum diretor cadastrado.';
          c.appendChild(empty);
        } else {
          const tbl = document.createElement('table');
          tbl.className = 'admin-table';
          tbl.innerHTML = '<thead><tr><th>Nome</th><th>E-mail</th><th>Desde</th><th></th></tr></thead>';
          const tbody = document.createElement('tbody');
          dbList.forEach(function (p) {
            const tr = document.createElement('tr');
            tr.innerHTML =
              '<td>' + esc(p.name || '—') + '</td>' +
              '<td>' + esc(p.email || '—') + '</td>' +
              '<td>' + fmtDate(p.addedAt) + '</td>' +
              '<td><button class="admin-del-btn" data-key="' + esc(emailKey(p.email)) + '" data-name="' + esc(p.name || p.email) + '">Remover</button></td>';
            tbody.appendChild(tr);
          });
          tbl.appendChild(tbody);
          const dirTblWrap = document.createElement('div');
          dirTblWrap.className = 'table-scroll-wrap';
          dirTblWrap.appendChild(tbl);
          c.appendChild(dirTblWrap);

          tbody.addEventListener('click', function (e) {
            const btn = e.target.closest('.admin-del-btn');
            if (!btn) return;
            adminConfirm('Remover ' + btn.dataset.name + ' dos diretores?', function () {
              firebase.database().ref('fa-diretores/' + btn.dataset.key).remove(function () { render(); });
            });
          });
        }

        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Adicionar diretor</h4>' +
          '<div class="admin-colab-row">' +
            '<input id="diretorName"  type="text"  placeholder="Nome completo" />' +
            '<input id="diretorEmail" type="email" placeholder="e-mail" />' +
            '<button class="btn btn--primary" id="diretorAddBtn">Adicionar</button>' +
          '</div>' +
          '<p id="diretorMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan)"></p>';
        c.appendChild(form);

        if (window.faAuth && window.faAuth.autoPreviDominio) {
          window.faAuth.autoPreviDominio(document.getElementById('diretorEmail'));
        }

        document.getElementById('diretorAddBtn').addEventListener('click', function () {
          const name  = window.faTurmasUtil.nomePessoa(document.getElementById('diretorName').value);
          const email = (document.getElementById('diretorEmail').value || '').trim().toLowerCase();
          const msg   = document.getElementById('diretorMsg');
          if (!name || !email) { msg.style.color = 'var(--accent)'; msg.textContent = 'Preencha nome e e-mail.'; return; }
          if (!/^[^\s@]+@previ\.com\.br$/i.test(email)) { msg.style.color = 'var(--accent)'; msg.textContent = 'Use um e-mail @previ.com.br.'; return; }
          firebase.database().ref('fa-diretores/' + emailKey(email)).set(
            { email: email, name: name, addedAt: new Date().toISOString() },
            function (err) {
              if (err) { msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar.'; return; }
              document.getElementById('diretorName').value  = '';
              document.getElementById('diretorEmail').value = '';
              msg.style.color = 'var(--cyan)'; msg.textContent = name + ' adicionado(a) como diretor(a).';
              render();
            }
          );
        });
      }, function (err) {
        console.error('[admin] erro ao carregar fa-diretores', err);
        c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao carregar diretores. Recarregue a página ou verifique sua conexão.</p>';
      });
    }

    render();
  }

  /* ---- Gerentes ----
     Lista por E-MAIL de quem é gerente: fa-gerentes/<chave do e-mail> = { email, name, addedAt, addedBy, nivel?, nivelEm?,
     nivelPor?, nivelPorNome? }. É a fonte do público "Gerentes" (todos os níveis), "Gerentes executivos" e "Gerentes de
     núcleo" (o campo nivel: 'executivo' | 'nucleo'; ausente = Não informado) e "Técnicos" (só quem NÃO está aqui) — ver
     regrasDeEntrada em turmas-util.js e publicos-nucleo.js. Uma lista só, um nível por pessoa (um campo só). O nível é
     sempre o que a admin escolheu, nunca deduzido. Não precisa de cadastro no site: a chave é a do e-mail, e quando a
     pessoa se cadastrar com ele já é reconhecida. Só admin grava (database.rules.json, que também confere o nível).
     Mudar o nível não tira ninguém de turma nem cancela inscrição: só muda em quais turmas de um nível ela entra daqui
     em diante (quem já está e deixou de atender aparece com o selo "Fora do público atual"). */
  function loadGerentes() {
    const c = document.getElementById('adminGerentes');
    if (!c) return;
    const P = window.faPublicosNucleo;
    /* o filtro sobrevive às recargas da aba: 'todos' | 'executivo' | 'nucleo' | '' (Não informado) */
    let filtro = 'todos';
    const opcoesNivel = function (atual) {
      return P.NIVEIS_GERENTE.map(function (n) { return '<option value="' + n.valor + '"' + (n.valor === (atual || '') ? ' selected' : '') + '>' + esc(n.rotulo) + '</option>'; }).join('');
    };
    const lerEmails = function (txt) {
      const brutos = (txt || '').split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
      const unicos = brutos.filter(function (e, i) { return brutos.indexOf(e) === i; });
      return { emails: unicos, invalidos: unicos.filter(function (e) { return !/^[^\s@]+@previ\.com\.br$/.test(e); }) };
    };
    const quemGrava = function (sess) { return { nivelEm: new Date().toISOString(), nivelPor: (sess && sess.email) || '', nivelPorNome: (sess && (sess.name || sess.email)) || '' }; };

    function render() {
      Promise.all([firebase.database().ref('fa-gerentes').once('value'), firebase.database().ref('fa-users').once('value')]).then(function (snaps) {
        const data = snaps[0].val() || {}, users = snaps[1].val() || {};
        const lista = Object.keys(data).map(function (k) {
          const u = users[k] || null, r = data[k] || {};
          return { key: k, email: r.email || '', name: (u && u.name) || r.name || '', cadastrada: !!u, addedAt: r.addedAt,
            nivel: P.nivelGerente(r), nivelEm: r.nivelEm || '', nivelPorNome: r.nivelPorNome || r.nivelPor || '' };
        }).sort(function (a, b) { return (a.name || a.email).localeCompare(b.name || b.email, 'pt'); });
        const conta = { executivo: 0, nucleo: 0, '': 0 };
        lista.forEach(function (p) { conta[p.nivel]++; });
        c.innerHTML = '';

        const info = document.createElement('p');
        info.className = 'admin-empty';
        info.style.marginBottom = '20px';
        info.textContent = 'Quem está aqui é gerente para as turmas "Só gerentes" (todos os níveis entram) e "Só técnicos" (ninguém daqui entra). ' +
          'O Nível decide os públicos "Gerentes executivos" e "Gerentes de núcleo": "Não informado" continua sendo gerente, mas não entra num público de nível. ' +
          'A lista é por e-mail: vale mesmo para quem ainda não tem cadastro no site — quando se cadastrar com esse e-mail, já é reconhecida. Não dá acesso ao painel nem muda mais nada.';
        c.appendChild(info);

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Gerentes <span class="admin-badge">' + lista.length + '</span>';
        c.appendChild(hdr);

        if (!lista.length) {
          const empty = document.createElement('p');
          empty.className = 'admin-empty';
          empty.textContent = 'Nenhum gerente cadastrado.';
          c.appendChild(empty);
        } else {
          const resumo = document.createElement('p');
          resumo.className = 'gerentes-resumo';
          resumo.setAttribute('data-gerentes-resumo', '');
          resumo.innerHTML = '<span>' + esc(P.rotuloNivel('executivo')) + ': <strong data-conta="executivo">' + conta.executivo + '</strong></span>' +
            '<span>' + esc(P.rotuloNivel('nucleo')) + ': <strong data-conta="nucleo">' + conta.nucleo + '</strong></span>' +
            '<span class="' + (conta[''] ? 'gerentes-sem-nivel' : '') + '">Sem classificação (Não informado): <strong data-conta="sem">' + conta[''] + '</strong></span>';
          c.appendChild(resumo);

          const barra = document.createElement('div');
          barra.className = 'gerentes-barra';
          barra.innerHTML = '<label class="gerentes-filtro">Mostrar <select id="gerentesFiltro" class="admin-motivo-select">' +
            '<option value="todos">Todos os níveis</option>' + P.NIVEIS_GERENTE.map(function (n) { return '<option value="' + n.valor + '">' + esc(n.rotulo) + '</option>'; }).join('') +
            '</select></label><button type="button" class="btn btn--sm" id="gerentesExportBtn">↓ Exportar lista</button>';
          c.appendChild(barra);
          const selFiltro = barra.querySelector('#gerentesFiltro');
          selFiltro.value = filtro;
          const visiveis = lista.filter(function (p) { return filtro === 'todos' || p.nivel === filtro; });

          if (!visiveis.length) {
            const vazio = document.createElement('p');
            vazio.className = 'admin-empty';
            vazio.textContent = 'Nenhum gerente com o nível "' + P.rotuloNivel(filtro) + '".';
            c.appendChild(vazio);
          } else {
            const tbl = document.createElement('table');
            tbl.className = 'admin-table';
            tbl.innerHTML = '<thead><tr><th>Nome</th><th>E-mail</th><th>Nível</th><th>Cadastro no site</th><th>Desde</th><th></th></tr></thead>';
            const tbody = document.createElement('tbody');
            visiveis.forEach(function (p) {
              const tr = document.createElement('tr');
              tr.innerHTML =
                '<td>' + esc(p.name || '—') + '</td>' +
                '<td>' + esc(p.email || '—') + '</td>' +
                '<td><select class="admin-motivo-select gerentes-nivel-sel" data-key="' + esc(p.key) + '" data-name="' + esc(p.name || p.email) + '" data-atual="' + p.nivel + '" aria-label="Nível de ' + esc(p.name || p.email) + '">' + opcoesNivel(p.nivel) + '</select>' +
                  (p.nivelEm ? '<span class="gerentes-nivel-quando">' + esc(fmtDate(p.nivelEm)) + (p.nivelPorNome ? ' · ' + esc(p.nivelPorNome) : '') + '</span>' : '') + '</td>' +
                '<td>' + (p.cadastrada ? 'Sim' : '<span style="color:var(--ink-3)">Ainda sem cadastro</span>') + '</td>' +
                '<td>' + fmtDate(p.addedAt) + '</td>' +
                '<td><button class="admin-del-btn" data-key="' + esc(p.key) + '" data-name="' + esc(p.name || p.email) + '">Remover</button></td>';
              tbody.appendChild(tr);
            });
            tbl.appendChild(tbody);
            const wrap = document.createElement('div');
            wrap.className = 'table-scroll-wrap';
            wrap.appendChild(tbl);
            c.appendChild(wrap);
            tbody.addEventListener('click', function (e) {
              const btn = e.target.closest('.admin-del-btn');
              if (!btn) return;
              adminConfirm('Remover ' + btn.dataset.name + ' da lista de Gerentes?\n\nNão tira a pessoa de nenhuma turma: só muda em quais turmas ela pode entrar daqui em diante.', function () {
                firebase.database().ref('fa-gerentes/' + btn.dataset.key).remove(function (err) {
                  if (err) { adminAlert('Erro ao remover. Nada foi alterado — tente novamente.'); return; }
                  render();
                });
              });
            });
            /* nível individual: confirma, grava só o nível (com quando e quem); cancelar ou erro voltam o seletor */
            tbody.addEventListener('change', function (e) {
              const sel = e.target.closest('.gerentes-nivel-sel');
              if (!sel) return;
              const antes = sel.dataset.atual, novo = sel.value;
              const voltar = function () { sel.value = antes; };
              const sess = window.faAuth && window.faAuth.getSession();
              if (!sess) { voltar(); adminAlert('Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo. Nada foi gravado.'); return; }
              adminConfirm('Mudar o nível de ' + sel.dataset.name + ' de "' + P.rotuloNivel(antes) + '" para "' + P.rotuloNivel(novo) + '"?\n\n' +
                'Não tira a pessoa de nenhuma turma nem cancela inscrição: muda só em quais turmas de um nível ela pode entrar daqui em diante.', function () {
                const updates = {}, b = 'fa-gerentes/' + sel.dataset.key + '/', q = quemGrava(sess);
                updates[b + 'nivel'] = novo || null;
                updates[b + 'nivelEm'] = q.nivelEm; updates[b + 'nivelPor'] = q.nivelPor; updates[b + 'nivelPorNome'] = q.nivelPorNome;
                firebase.database().ref().update(updates, function (err) {
                  if (err) { voltar(); adminAlert('Erro ao gravar o nível. Nada foi alterado — tente novamente.'); return; }
                  render();
                });
              }, voltar);
            });
          }
          selFiltro.addEventListener('change', function () { filtro = selFiltro.value; render(); });
          /* exporta o que o filtro mostra, com o nível e quem o definiu */
          barra.querySelector('#gerentesExportBtn').addEventListener('click', function () {
            toXls(['Nome', 'E-mail', 'Nível', 'Cadastro no site', 'Na lista desde', 'Nível definido em', 'Nível definido por'],
              visiveis.map(function (p) { return [p.name || '', p.email, P.rotuloNivel(p.nivel), p.cadastrada ? 'Sim' : 'Não', fmtDate(p.addedAt), p.nivelEm ? fmtDate(p.nivelEm) : '', p.nivelPorNome]; }),
              'gerentes-' + new Date().toISOString().slice(0, 10) + '.csv');
          });
        }

        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Adicionar gerentes</h4>' +
          '<p style="font-size:.8rem;color:var(--ink-2);margin:0 0 8px">Cole um ou vários e-mails @previ.com.br — um por linha, ou separados por vírgula, ponto e vírgula ou espaço.</p>' +
          '<textarea id="gerentesEmails" rows="5" placeholder="fulana@previ.com.br&#10;ciclano@previ.com.br" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea>' +
          '<label class="gerentes-filtro" style="margin-top:8px">Nível de quem entra <select id="gerentesNovoNivel" class="admin-motivo-select">' + opcoesNivel('') + '</select></label>' +
          '<div style="margin-top:8px"><button class="btn btn--primary" id="gerentesAddBtn">Adicionar</button></div>' +
          '<p id="gerentesMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan);white-space:pre-line"></p>' +
          /* classificação em lote: confere, mostra o resumo, e só grava depois */
          '<h4 style="margin-top:32px">Classificar o nível em lote</h4>' +
          '<p style="font-size:.8rem;color:var(--ink-2);margin:0 0 8px">Cole os e-mails de quem já está na lista e escolha o nível. Nada é gravado antes de você conferir o resumo. Quem não está na lista de Gerentes não é incluído por aqui.</p>' +
          '<textarea id="gerentesLoteEmails" rows="5" placeholder="fulana@previ.com.br&#10;ciclano@previ.com.br" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea>' +
          '<label class="gerentes-filtro" style="margin-top:8px">Nível <select id="gerentesLoteNivel" class="admin-motivo-select"><option value="-">— escolha o nível —</option>' + opcoesNivel('-') + '</select></label>' +
          '<div style="margin-top:8px"><button class="btn" id="gerentesLoteConferirBtn">Conferir</button></div>' +
          '<div id="gerentesLoteResumo" class="gerentes-lote-resumo" hidden></div>';
        c.appendChild(form);

        document.getElementById('gerentesAddBtn').addEventListener('click', function () {
          const msg = document.getElementById('gerentesMsg');
          const sess = window.faAuth && window.faAuth.getSession();
          const lidos = lerEmails(document.getElementById('gerentesEmails').value);
          const nivelNovo = document.getElementById('gerentesNovoNivel').value;
          if (!lidos.emails.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Cole pelo menos um e-mail.'; return; }
          if (lidos.invalidos.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Só e-mails @previ.com.br. Corrija e tente de novo (nada foi gravado):\n' + lidos.invalidos.join('\n'); return; }
          const updates = {}, novos = [], ja = [];
          lidos.emails.forEach(function (e) {
            const k = emailKey(e);
            if (data[k] || updates['fa-gerentes/' + k]) { if (ja.indexOf(e) === -1) ja.push(e); return; }
            const u = users[k];
            const reg = { email: e, name: u ? window.faTurmasUtil.nomePessoa(u.name) : '', addedAt: new Date().toISOString(), addedBy: (sess && sess.email) || '' };
            if (nivelNovo) Object.assign(reg, { nivel: nivelNovo }, quemGrava(sess));
            updates['fa-gerentes/' + k] = reg;
            novos.push(e);
          });
          if (!novos.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Todos esses e-mails já estão na lista. Para mudar o nível deles, use a classificação em lote.'; return; }
          firebase.database().ref().update(updates, function (err) {
            if (err) { msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar. Nada foi gravado — tente novamente.'; return; }
            document.getElementById('gerentesEmails').value = '';
            render();
            /* render() reconstrói a aba; a mensagem vai depois, no elemento novo */
            setTimeout(function () {
              const m = document.getElementById('gerentesMsg');
              if (m) { m.style.color = 'var(--cyan)'; m.textContent = novos.length + ' adicionado(s) como "' + P.rotuloNivel(nivelNovo) + '".' + (ja.length ? ' Já estavam na lista: ' + ja.length + ' (o nível delas não mudou).' : ''); }
            }, 400);
          });
        });

        /* LOTE — conferir: quem muda (vem de Não informado), quem já tem OUTRO nível (só muda se marcar), quem já está com
           esse nível, quem não está na lista (nada é gravado para eles) e e-mails inválidos (nada é conferido) */
        document.getElementById('gerentesLoteConferirBtn').addEventListener('click', function () {
          const out = document.getElementById('gerentesLoteResumo');
          const lidos = lerEmails(document.getElementById('gerentesLoteEmails').value);
          const alvo = document.getElementById('gerentesLoteNivel').value;
          out.hidden = false;
          const aviso = function (t) { out.innerHTML = '<p class="gerentes-lote-erro">' + esc(t) + '</p>'; };
          if (alvo === '-') { aviso('Escolha o nível.'); return; }
          if (!lidos.emails.length) { aviso('Cole pelo menos um e-mail.'); return; }
          if (lidos.invalidos.length) { aviso('Só e-mails @previ.com.br. Corrija e confira de novo (nada foi gravado): ' + lidos.invalidos.join(', ')); return; }
          const muda = [], outro = [], igual = [], fora = [];
          lidos.emails.forEach(function (e) {
            const k = emailKey(e), reg = data[k];
            if (!reg) { fora.push(e); return; }
            const atual = P.nivelGerente(reg), item = { k: k, email: e, nome: (users[k] && users[k].name) || reg.name || e, atual: atual };
            if (atual === alvo) igual.push(item); else if (atual === '') muda.push(item); else outro.push(item);
          });
          const li = function (x, comAtual) { return '<li>' + esc(x.nome) + ' <span class="mov-nota">' + esc(x.email) + (comAtual ? ' · hoje: ' + esc(P.rotuloNivel(x.atual)) : '') + '</span></li>'; };
          const bloco = function (attr, titulo, itens, html) { return itens.length ? '<div ' + attr + '><p class="gerentes-lote-titulo">' + titulo + ' (' + itens.length + ')</p><ul>' + html + '</ul></div>' : ''; };
          out.innerHTML = '<p class="gerentes-lote-titulo">Resumo — nível "' + esc(P.rotuloNivel(alvo)) + '"</p>' +
            bloco('data-lote="muda"', 'Passam para "' + esc(P.rotuloNivel(alvo)) + '"', muda, muda.map(function (x) { return li(x, true); }).join('')) +
            bloco('data-lote="outro"', 'Já têm outro nível', outro, outro.map(function (x) { return li(x, true); }).join('')) +
            (outro.length ? '<label class="mov-op"><input type="checkbox" id="gerentesLoteTrocar"> Trocar também o nível ' + (outro.length === 1 ? 'desta pessoa' : 'destas ' + outro.length + ' pessoas') + '</label>' : '') +
            bloco('data-lote="igual"', 'Já estão com este nível (nada muda)', igual, igual.map(function (x) { return li(x, false); }).join('')) +
            bloco('data-lote="fora"', 'Não estão na lista de Gerentes (nada é gravado — se forem gerentes, adicione primeiro)', fora, fora.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('')) +
            '<p class="gerentes-lote-erro" id="gerentesLoteErro" hidden></p>' +
            '<div class="gerentes-lote-acoes"><button type="button" class="btn" id="gerentesLoteCancelar">Cancelar</button>' +
            '<button type="button" class="btn btn--primary" id="gerentesLoteGravar"' + (muda.length || outro.length ? '' : ' disabled') + '>Gravar classificação</button></div>';
          out.querySelector('#gerentesLoteCancelar').addEventListener('click', function () { out.hidden = true; out.innerHTML = ''; });
          out.querySelector('#gerentesLoteGravar').addEventListener('click', function () {
            const erro = out.querySelector('#gerentesLoteErro');
            const sess = window.faAuth && window.faAuth.getSession();
            const trocar = !!(out.querySelector('#gerentesLoteTrocar') || {}).checked;
            const vao = muda.concat(trocar ? outro : []);
            if (!vao.length) { erro.hidden = false; erro.textContent = 'Ninguém para gravar: marque "Trocar também" ou cancele.'; return; }
            if (!sess) { erro.hidden = false; erro.textContent = 'Sua sessão de admin não está ativa neste momento — recarregue a página e tente de novo. Nada foi gravado.'; return; }
            /* a lista pode ter mudado noutra aba desde a conferência: relê e só grava se cada pessoa ainda está como conferida */
            firebase.database().ref('fa-gerentes').once('value').then(function (snap) {
              const agora = snap.val() || {};
              const mudou = vao.filter(function (x) { return !agora[x.k] || P.nivelGerente(agora[x.k]) !== x.atual; });
              if (mudou.length) { erro.hidden = false; erro.textContent = 'A lista mudou desde a conferência (' + mudou.map(function (x) { return x.email; }).join(', ') + '). Confira de novo. Nada foi gravado.'; return; }
              const updates = {}, q = quemGrava(sess);
              vao.forEach(function (x) {
                const b = 'fa-gerentes/' + x.k + '/';
                updates[b + 'nivel'] = alvo || null;
                updates[b + 'nivelEm'] = q.nivelEm; updates[b + 'nivelPor'] = q.nivelPor; updates[b + 'nivelPorNome'] = q.nivelPorNome;
              });
              firebase.database().ref().update(updates, function (err) {
                if (err) { erro.hidden = false; erro.textContent = 'Erro ao gravar. Nada foi alterado — tente novamente.'; return; }
                render();
                setTimeout(function () {
                  const m = document.getElementById('gerentesMsg');
                  if (m) { m.style.color = 'var(--cyan)'; m.textContent = vao.length + ' classificado(s) como "' + P.rotuloNivel(alvo) + '".'; }
                }, 400);
              });
            }, function () { erro.hidden = false; erro.textContent = 'Não consegui ler a lista agora. Nada foi gravado — tente novamente.'; });
          });
        });
      }).catch(function (err) {
        console.error('[admin] erro ao carregar fa-gerentes', err);
        c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao carregar gerentes. Recarregue a página ou verifique sua conexão.</p>';
      });
    }

    render();
  }

  /* ---- Outros públicos ----
     Um cadastro único das categorias especiais: fa-outros-publicos/<chave do e-mail> = { email, name, categorias,
     addedAt, addedBy, updatedAt, updatedBy }, com categorias = { estagiario, menorAprendiz, coaud, conselhoDeliberativo,
     conselhoFiscal, conselhoConsultivo } — uma pessoa, um registro, várias categorias. Gerentes e Diretores continuam
     nas abas deles; aqui só se SINALIZA quem também está lá (sem precedência, nada é mudado sozinho).
     A lista só decide participação com a ATIVAÇÃO DOS PÚBLICOS ligada (publicos-config/ativo; bloco no topo desta aba, só
     super-admins): Técnicos deixa de ser "quem não é gerente" (fica fora de Gerentes, Diretores e das sete categorias), e
     Diretores, as sete categorias e os dois agrupados passam a restringir no "Público-alvo" do evento (publicos-nucleo.js).
     Desligada (o padrão), tudo é como antes.
     Só os dois super-admins leem a lista inteira e gravam (database.rules.json, montar-regras-outros-publicos.js) — há
     menores de idade nela; os outros admins veem só o aviso. A lista é por e-mail: vale mesmo para quem ainda não tem
     cadastro no site. */
  var CATEGORIAS_OUTROS = [
    { k: 'estagiario', rotulo: 'Estagiários' },
    { k: 'menorAprendiz', rotulo: 'Menores aprendizes' },
    { k: 'coaud', rotulo: 'Membros do COAUD' },
    { k: 'conselhoDeliberativo', rotulo: 'Conselho Deliberativo' },
    { k: 'conselhoFiscal', rotulo: 'Conselho Fiscal' },
    { k: 'conselhoConsultivo', rotulo: 'Conselho Consultivo' },
    { k: 'assessor', rotulo: 'Assessores' }
  ];
  /* ATIVAÇÃO DOS PÚBLICOS (publicos-config = { ativo, em, por, porNome }; só super-admins gravam — montar-regras-outros-publicos.js).
     Antes de ligar, a PRÉVIA do impacto, calculada dos dados (só contagens, com a mesma regra do site — publicos-nucleo.js e
     faTurmasUtil.foraDoPublicoAtual): quem deixa de ser técnico e por quê; vínculos ativos em turmas por vir que passariam a
     estar fora do público (ninguém é removido: só ganham o selo e as entradas novas passam a seguir a regra); eventos cujo
     público passa a restringir. Leitura que falha = sem prévia e sem botão. Desligar volta tudo a como era. */
  function montarAtivacaoPublicos(el, base, depois) {
    const db = firebase.database();
    const le = function (no) { return db.ref(no).once('value').then(function (s) { return s.val() || {}; }, function () { return null; }); };
    el.innerHTML = '<p class="loading-msg">Conferindo a ativação dos públicos…</p>';
    Promise.all([le('publicos-config'), le('eventos'), le('turmas'), le('turmas-config'), le('turmas-interesse')]).then(function (r) {
      const cfg = r[0], eventos = r[1], turmas = r[2], tcfg = r[3], ti = r[4];
      const ativo = !!(cfg && cfg.ativo === true);
      const titulo = cfg === null ? 'Ativação dos públicos — não foi possível ler agora' : 'Ativação dos públicos — ' + (ativo ? 'Ligada' : 'Desligada');
      const situacao = cfg === null ? 'Recarregue a página para tentar de novo.'
        : ativo ? 'Os públicos novos e a classificação de Técnicos estão valendo' + (cfg.em ? ' desde ' + fmtDate(cfg.em) : '') + (cfg.porNome || cfg.por ? ' (ligada por ' + (cfg.porNome || cfg.por) + ')' : '') + '.'
        : 'Os públicos novos e a classificação de Técnicos ainda não valem — tudo funciona como antes.';
      let prev = null;
      if (cfg !== null && base.ger && base.dir && eventos && turmas && tcfg && ti) {
        const P = window.faPublicosNucleo, U = window.faTurmasUtil;
        const perfil = function (k, at) { return { ativo: at, gerente: !!base.ger[k], gerenteNivel: P.nivelGerente(base.ger[k]), diretor: !!base.dir[k], categorias: (base.outros[k] && base.outros[k].categorias) || {} }; };
        let tecHoje = 0, tecDepois = 0, porDir = 0, porOutros = 0;
        Object.keys(base.users || {}).forEach(function (k) {
          if (P.ehTecnico(perfil(k, false)) === true) tecHoje++;
          if (P.ehTecnico(perfil(k, true)) === true) tecDepois++;
          else if (P.ehTecnico(perfil(k, false)) === true) { if (base.dir[k]) porDir++; else porOutros++; }
        });
        const agora = new Date();
        const hoje = agora.getFullYear() + '-' + String(agora.getMonth() + 1).padStart(2, '0') + '-' + String(agora.getDate()).padStart(2, '0');
        let vinculos = 0;
        const eventosAfetados = {};
        Object.keys(turmas).forEach(function (tk) {
          const t = Object.assign({ key: tk }, turmas[tk]), ev = eventos[t.eventoKey] || null;
          if (U.turmaCancelada(tcfg[tk]) || U.turmaJaRealizada(t.dias, (tcfg[tk] || {}).encerrada, hoje)) return;
          if (ev && P.dependeDaAtivacao(ev.publicoDesc)) eventosAfetados[t.eventoKey] = (eventosAfetados[t.eventoKey] || 0) + 1;
          Object.keys(ti[tk] || {}).forEach(function (k) {
            const reg = ti[tk][k];
            if (!reg || reg.removed || reg.status === 'removido') return;
            const p = function (at) { const x = perfil(k, at); return { gerente: x.gerente, gerenteNivel: x.gerenteNivel, ativo: at, diretorCadastro: x.diretor, categorias: x.categorias, diretor: true, naListaEvento: true, naListaTurma: true }; };
            const antes = U.foraDoPublicoAtual(t, ev, p(false)).estado, apos = U.foraDoPublicoAtual(t, ev, p(true)).estado;
            if (apos === 'incompativel' && antes !== 'incompativel' && !(reg.excecaoAdmin && reg.excecaoAdmin.regras && reg.excecaoAdmin.regras.cargo)) vinculos++;
          });
        });
        prev = { tecHoje: tecHoje, tecDepois: tecDepois, porDir: porDir, porOutros: porOutros, vinculos: vinculos, cadastros: Object.keys(base.outros || {}).length,
          eventos: Object.keys(eventosAfetados).map(function (ek) { return (eventos[ek] || {}).nome || ek; }) };
      }
      el.innerHTML = '<h4 class="outros-ativacao-titulo">' + esc(titulo) + '</h4>' +
        '<p class="outros-ativacao-frase" data-ativacao-situacao="' + (cfg === null ? 'falha' : ativo ? 'ligada' : 'desligada') + '">' + esc(situacao) + '</p>' +
        (prev ? '<details class="outros-ativacao-detalhes" data-ativacao-detalhes><summary>Ver impacto da ativação</summary><ul class="outros-ativacao-previa" data-ativacao-previa="1">' +
          '<li>Cadastros em Outros públicos: <b>' + prev.cadastros + '</b>.</li>' +
          '<li>Técnicos (contas do site): <b>' + prev.tecHoje + '</b> pela regra de antes; <b>' + prev.tecDepois + '</b> com a ativação — deixam de ser técnicos ' +
            prev.porDir + ' de Diretores e ' + prev.porOutros + ' de Outros públicos.</li>' +
          '<li>Vínculos ativos em turmas por vir que passariam a ficar fora do público: <b data-ativacao-vinculos="' + prev.vinculos + '">' + prev.vinculos + '</b> (ninguém é removido; ganham o selo, e o admin decide).</li>' +
          '<li>Eventos com turma por vir cujo público passa a restringir: ' + (prev.eventos.length ? esc(prev.eventos.join(', ')) : 'nenhum') + '.</li>' +
          '<li>Pessoas sem cadastro em Outros públicos continuam sendo técnicas: confira se a lista está completa antes de ligar.</li></ul></details>'
          : (cfg === null ? '' : '<p class="admin-empty">Não foi possível calcular o impacto agora (alguma leitura falhou). Recarregue para tentar de novo.</p>')) +
        (cfg !== null && (prev || ativo) ? '<button type="button" class="btn' + (ativo ? '' : ' btn--primary') + '" data-ativacao-botao="' + (ativo ? 'desligar' : 'ligar') + '">' +
          (ativo ? 'Desligar a ativação' : 'Ligar a ativação dos públicos') + '</button>' : '') +
        '<p class="outros-ativacao-msg" data-ativacao-msg role="status"></p>';
      const btn = el.querySelector('[data-ativacao-botao]');
      if (!btn) return;
      btn.addEventListener('click', function () {
        const sess = window.faAuth && window.faAuth.getSession();
        if (!sess || !sess.email) { el.querySelector('[data-ativacao-msg]').textContent = 'Sessão não encontrada. Nada foi gravado.'; return; }
        const texto = ativo
          ? 'Desligar a ativação dos públicos?\n\nTécnicos volta a ser "quem não é gerente", e Diretores, as sete categorias e os agrupados voltam a ser só descrição. Ninguém é removido de turma; acessos não mudam.'
          : 'Ligar a ativação dos públicos?\n\nTécnicos passa a excluir Diretores e Outros públicos (' + prev.porDir + ' + ' + prev.porOutros + ' contas deixam de ser técnicas), e Diretores, as sete categorias e os agrupados passam a restringir. ' +
            prev.vinculos + ' vínculo(s) ativo(s) em turma por vir ficariam fora do público — ninguém é removido. Acessos ao site não mudam. Dá para desligar depois.';
        adminConfirm(texto, function () {
          db.ref('publicos-config').set({ ativo: !ativo, em: new Date().toISOString(), por: sess.email, porNome: sess.name || sess.email }).then(function () {
            _publicosAtivo = !ativo;
            /* a aba Eventos relê os cadastros e a ativação: selos e portas passam a seguir a regra nova sem recarregar a página */
            loadInterests();
            depois();
          }, function () {
            el.querySelector('[data-ativacao-msg]').textContent = 'O banco recusou a gravação: nada foi mudado. Só os super-admins ligam ou desligam a ativação.';
          });
        });
      });
    });
  }
  function loadOutrosPublicos() {
    const c = document.getElementById('adminOutrosPublicos');
    if (!c) return;
    const sess0 = window.faAuth && window.faAuth.getSession();
    const souSuper = !!(sess0 && SUPER_ADMINS.indexOf((sess0.email || '').toLowerCase()) !== -1);
    const INFO = 'Estagiários, menores aprendizes, membros do COAUD, dos conselhos Deliberativo, Fiscal e Consultivo, e assessores — um cadastro por pessoa, com uma ou mais categorias. ' +
      'Enquanto a ativação dos públicos estiver desligada, esta lista não muda quem pode participar de nenhum evento ou turma. Ligada, ela decide os públicos novos e a classificação de Técnicos. A lista é por e-mail: vale mesmo para quem ainda não tem cadastro no site. Não dá acesso ao painel nem muda acesso ao site.';
    const rotuloDe = function (k) { return (CATEGORIAS_OUTROS.filter(function (x) { return x.k === k; })[0] || { rotulo: k }).rotulo; };
    const marcadas = function (cats) { return CATEGORIAS_OUTROS.filter(function (x) { return cats && cats[x.k] === true; }).map(function (x) { return x.k; }); };
    const caixas = function (prefixo, cats) {
      return CATEGORIAS_OUTROS.map(function (x) {
        return '<label style="display:inline-flex;align-items:center;gap:6px;margin:0 14px 6px 0;font-size:.85rem;color:var(--ink-2)">' +
          '<input type="checkbox" data-' + prefixo + '-cat="' + x.k + '"' + (cats && cats[x.k] ? ' checked' : '') + '> ' + esc(x.rotulo) + '</label>';
      }).join('');
    };

    if (!souSuper) {
      c.innerHTML = '<p class="admin-empty" style="margin-bottom:20px">' + esc(INFO) + '</p>' +
        '<p class="admin-empty" data-outros-so-super="1">Só os super-admins consultam e mantêm esta lista — ela inclui menores de idade.</p>';
      return;
    }

    const estado = { busca: '', filtro: '', editando: '' };
    function render(aviso) {
      /* depois de gravar, a lista volta inteira: quem acabou de ser incluído ou mudado aparece (um filtro esquecido fazia a
         pessoa "sumir", com o contador dizendo outra coisa) */
      if (aviso) { estado.busca = ''; estado.filtro = ''; }
      /* Gerentes e Diretores só para a sobreposição: se falharem, a linha diz que não deu para conferir */
      const le = function (no) { return firebase.database().ref(no).once('value').then(function (s) { return s.val() || {}; }, function () { return null; }); };
      Promise.all([firebase.database().ref('fa-outros-publicos').once('value'), firebase.database().ref('fa-users').once('value'), le('fa-gerentes'), le('fa-diretores')]).then(function (snaps) {
        const data = snaps[0].val() || {}, users = snaps[1].val() || {}, ger = snaps[2], dir = snaps[3];
        const lista = Object.keys(data).map(function (k) {
          const r = data[k] || {}, u = users[k] || null;
          /* sobreposição: as categorias desta lista + os cadastros de Gerentes e Diretores (abas próprias) */
          const naoConferido = ger === null || dir === null;
          const cadastros = [];
          if (ger && ger[k]) cadastros.push('Gerentes');
          if (dir && dir[k]) cadastros.push('Diretores');
          const cats = marcadas(r.categorias);
          const sobre = cats.map(rotuloDe).concat(cadastros);
          return { key: k, email: r.email || '', name: (u && u.name) || r.name || '', cadastrada: !!u, addedAt: r.addedAt, cats: cats, naoConferido: naoConferido,
            sobreposta: sobre.length > 1, sobreposicao: sobre };
        }).sort(function (a, b) { return (a.name || a.email).localeCompare(b.name || b.email, 'pt'); });
        const porCat = {}; CATEGORIAS_OUTROS.forEach(function (x) { porCat[x.k] = lista.filter(function (p) { return p.cats.indexOf(x.k) !== -1; }).length; });
        const sobrepostas = lista.filter(function (p) { return p.sobreposta; }).length;
        c.innerHTML = '';

        const info = document.createElement('details');
        info.className = 'outros-sobre';
        info.innerHTML = '<summary>Sobre esta lista</summary><p></p>';
        info.querySelector('p').textContent = INFO;
        c.appendChild(info);

        const atv = document.createElement('div');
        atv.className = 'outros-ativacao';
        atv.setAttribute('data-ativacao-publicos', '');
        c.appendChild(atv);
        montarAtivacaoPublicos(atv, { outros: data, users: users, ger: ger, dir: dir }, function () { render(); });

        if (sobrepostas) {
          const av = document.createElement('p');
          av.className = 'admin-empty';
          av.setAttribute('data-sobreposicao-outros', String(sobrepostas));
          av.style.cssText = 'margin-bottom:16px;color:var(--accent)';
          av.textContent = '⚠ ' + sobrepostas + (sobrepostas === 1 ? ' pessoa está' : ' pessoas estão') +
            ' em mais de um cadastro — várias categorias, ou também na aba Gerentes ou Diretores. O selo de cada linha diz quais. Nada foi mudado: cada cadastro continua valendo — confira se está certo.';
          c.appendChild(av);
        }

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Outros públicos <span class="admin-badge">' + lista.length + '</span> <span class="outros-mostrando" style="font-size:.78rem;color:var(--ink-3);text-transform:none;letter-spacing:0"></span>';
        c.appendChild(hdr);

        const filtros = document.createElement('div');
        filtros.className = 'cad-filtros-linha';
        filtros.innerHTML =
          '<input id="outrosBusca" type="search" placeholder="Buscar por nome ou e-mail…" aria-label="Buscar por nome ou e-mail" value="' + esc(estado.busca) + '" />' +
          '<label class="cad-filtro">Categoria<select id="outrosFiltro"><option value="">Todas (' + lista.length + ')</option>' +
            CATEGORIAS_OUTROS.map(function (x) { return '<option value="' + x.k + '">' + esc(x.rotulo) + ' (' + porCat[x.k] + ')</option>'; }).join('') +
            '<option value="__sobreposicao">Com sobreposição (' + sobrepostas + ')</option></select></label>';
        c.appendChild(filtros);
        filtros.querySelector('#outrosFiltro').value = estado.filtro; /* o que a tela mostra = o filtro que vale */

        const corpo = document.createElement('div');
        c.appendChild(corpo);
        function desenharTabela() {
          const q = estado.busca.trim().toLowerCase();
          const vis = lista.filter(function (p) {
            if (q && (p.name + ' ' + p.email).toLowerCase().indexOf(q) === -1) return false;
            if (estado.filtro === '__sobreposicao') return p.sobreposta;
            return !estado.filtro || p.cats.indexOf(estado.filtro) !== -1;
          });
          const mostrando = c.querySelector('.outros-mostrando');
          if (mostrando) mostrando.textContent = (estado.busca.trim() || estado.filtro) && lista.length ? '· mostrando ' + vis.length + ' de ' + lista.length : '';
          if (!lista.length) { corpo.innerHTML = '<p class="admin-empty">Ninguém cadastrado ainda.</p>'; return; }
          if (!vis.length) { corpo.innerHTML = '<p class="admin-empty">Ninguém com esse filtro.</p>'; return; }
          corpo.innerHTML =
            '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>E-mail</th><th>Categorias</th><th>Cadastro no site</th><th>Desde</th><th></th></tr></thead><tbody>' +
            vis.map(function (p) {
              const linha = '<tr data-outros-key="' + esc(p.key) + '"' + (p.sobreposta ? ' data-sobreposicao="1"' : '') + '>' +
                '<td>' + esc(p.name || '—') + '</td>' +
                '<td>' + esc(p.email || '—') + '</td>' +
                '<td data-categorias="' + esc(p.cats.join(' ')) + '">' + p.cats.map(function (k) { return '<span class="admin-badge" style="display:inline-block;margin:0 4px 4px 0">' + esc(rotuloDe(k)) + '</span>'; }).join('') +
                  (p.sobreposta ? '<span class="motivo-badge motivo-fora-publico" data-sobreposicao-de="' + esc(p.sobreposicao.join(' + ')) + '">Sobreposição: ' + esc(p.sobreposicao.join(' + ')) + '</span>' : '') +
                  (p.naoConferido ? '<span class="fora-publico-motivos">Não foi possível conferir Gerentes/Diretores agora.</span>' : '') + '</td>' +
                '<td>' + (p.cadastrada ? 'Sim' : '<span style="color:var(--ink-3)">Ainda sem cadastro</span>') + '</td>' +
                '<td>' + fmtDate(p.addedAt) + '</td>' +
                '<td style="white-space:nowrap"><button class="btn" data-outros-editar="' + esc(p.key) + '">Editar</button> ' +
                  '<button class="admin-del-btn" data-outros-remover="' + esc(p.key) + '" data-name="' + esc(p.name || p.email) + '">Remover</button></td>' +
              '</tr>';
              if (estado.editando !== p.key) return linha;
              return linha + '<tr data-outros-edicao="' + esc(p.key) + '"><td colspan="6">' + caixas('ed', data[p.key].categorias) +
                '<div style="margin-top:6px"><button class="btn btn--primary" data-outros-salvar="' + esc(p.key) + '">Salvar categorias</button> ' +
                '<button class="btn" data-outros-cancelar="1">Cancelar</button></div>' +
                '<p data-outros-edicao-msg="1" style="margin-top:6px;font-size:.8rem;color:var(--accent)"></p></td></tr>';
            }).join('') + '</tbody></table></div>';
        }
        desenharTabela();
        filtros.querySelector('#outrosBusca').addEventListener('input', function (e) { estado.busca = e.target.value || ''; desenharTabela(); });
        filtros.querySelector('#outrosFiltro').addEventListener('change', function (e) { estado.filtro = e.target.value || ''; desenharTabela(); });

        corpo.addEventListener('click', function (e) {
          const sess = window.faAuth && window.faAuth.getSession();
          const quem = (sess && sess.email) || '';
          const ed = e.target.closest('[data-outros-editar]');
          if (ed) { estado.editando = ed.getAttribute('data-outros-editar'); desenharTabela(); return; }
          if (e.target.closest('[data-outros-cancelar]')) { estado.editando = ''; desenharTabela(); return; }
          const sv = e.target.closest('[data-outros-salvar]');
          if (sv) {
            const k = sv.getAttribute('data-outros-salvar');
            const box = corpo.querySelector('[data-outros-edicao="' + k + '"]');
            const msg = box.querySelector('[data-outros-edicao-msg]');
            const novas = {};
            box.querySelectorAll('[data-ed-cat]').forEach(function (cb) { if (cb.checked) novas[cb.getAttribute('data-ed-cat')] = true; });
            if (!Object.keys(novas).length) { msg.textContent = 'Marque ao menos uma categoria. Para tirar a pessoa desta lista, use "Remover".'; return; }
            sv.disabled = true;
            const up = {};
            up['fa-outros-publicos/' + k + '/categorias'] = novas;
            up['fa-outros-publicos/' + k + '/updatedAt'] = new Date().toISOString();
            up['fa-outros-publicos/' + k + '/updatedBy'] = quem;
            firebase.database().ref().update(up, function (err) {
              if (err) { sv.disabled = false; msg.textContent = 'Erro ao salvar. Nada foi alterado — tente novamente.'; return; }
              estado.editando = '';
              render('Categorias atualizadas.');
            });
            return;
          }
          const rm = e.target.closest('[data-outros-remover]');
          if (rm) {
            const k = rm.getAttribute('data-outros-remover');
            adminConfirm('Remover ' + rm.dataset.name + ' de Outros públicos (todas as categorias)?\n\nNão tira a pessoa de nenhuma turma nem muda nada do que ela já fez no site.', function () {
              firebase.database().ref('fa-outros-publicos/' + k).remove(function (err) {
                if (err) { adminAlert('Erro ao remover. Nada foi alterado — tente novamente.'); return; }
                render('Removida da lista.');
              });
            });
          }
        });

        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Incluir pessoas</h4>' +
          '<p style="font-size:.8rem;color:var(--ink-2);margin:0 0 8px">Um ou vários e-mails @previ.com.br — um por linha, ou separados por vírgula, ponto e vírgula ou espaço — e as categorias de todos eles. Quem já está na lista ganha as categorias marcadas, sem perder as que já tinha.</p>' +
          '<textarea id="outrosEmails" rows="5" placeholder="fulana@previ.com.br&#10;ciclano@previ.com.br" style="width:100%;padding:8px 10px;background:var(--panel-2);border:1px solid var(--line-strong);border-radius:6px;color:var(--ink);font-family:var(--font-body);resize:vertical"></textarea>' +
          '<div style="margin-top:8px">' + caixas('novo', null) + '</div>' +
          '<div style="margin-top:8px"><button class="btn btn--primary" id="outrosAddBtn">Incluir</button></div>' +
          '<p id="outrosMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan);white-space:pre-line"></p>';
        c.appendChild(form);
        if (aviso) { const m0 = document.getElementById('outrosMsg'); m0.style.color = 'var(--cyan)'; m0.textContent = aviso; }

        document.getElementById('outrosAddBtn').addEventListener('click', function () {
          const btn = this, msg = document.getElementById('outrosMsg');
          const sess = window.faAuth && window.faAuth.getSession();
          const quem = (sess && sess.email) || '';
          const brutos = (document.getElementById('outrosEmails').value || '').split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
          const cats = []; form.querySelectorAll('[data-novo-cat]').forEach(function (cb) { if (cb.checked) cats.push(cb.getAttribute('data-novo-cat')); });
          if (!brutos.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Cole pelo menos um e-mail.'; return; }
          if (!cats.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Marque ao menos uma categoria.'; return; }
          const invalidos = brutos.filter(function (e) { return !/^[^\s@]+@previ\.com\.br$/.test(e); });
          if (invalidos.length) { msg.style.color = 'var(--accent)'; msg.textContent = 'Só e-mails @previ.com.br. Corrija e tente de novo (nada foi gravado):\n' + invalidos.join('\n'); return; }
          const agora = new Date().toISOString(), up = {}, vistos = {};
          let novos = 0, acrescidos = 0, iguais = 0;
          brutos.forEach(function (e) {
            const k = emailKey(e);
            if (vistos[k]) return; vistos[k] = true;
            const ja = data[k];
            if (!ja) {
              const u = users[k], cs = {}; cats.forEach(function (x) { cs[x] = true; });
              up['fa-outros-publicos/' + k] = { email: e, name: u ? window.faTurmasUtil.nomePessoa(u.name) : '', categorias: cs, addedAt: agora, addedBy: quem };
              novos++; return;
            }
            const faltam = cats.filter(function (x) { return !(ja.categorias && ja.categorias[x] === true); });
            if (!faltam.length) { iguais++; return; }
            faltam.forEach(function (x) { up['fa-outros-publicos/' + k + '/categorias/' + x] = true; });
            up['fa-outros-publicos/' + k + '/updatedAt'] = agora;
            up['fa-outros-publicos/' + k + '/updatedBy'] = quem;
            acrescidos++;
          });
          if (!novos && !acrescidos) { msg.style.color = 'var(--cyan)'; msg.textContent = 'Nada a fazer: todos esses e-mails já estão na lista com essas categorias.'; return; }
          btn.disabled = true;
          firebase.database().ref().update(up, function (err) {
            if (err) { btn.disabled = false; msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar. Nada foi gravado — tente novamente.'; return; }
            render(novos + ' incluída(s)' + (acrescidos ? '; ' + acrescidos + ' já na lista, com categoria(s) acrescentada(s)' : '') +
              (iguais ? '; ' + iguais + ' já tinha(m) essas categorias' : '') + '.');
          });
        });
      }).catch(function (err) {
        console.error('[admin] erro ao carregar fa-outros-publicos', err);
        c.innerHTML = '<p class="loading-msg" data-outros-erro="1" style="color:var(--red)">Erro ao carregar Outros públicos. Nada foi alterado — recarregue a página ou verifique sua conexão.</p>';
      });
    }

    render();
  }

  /* Fase de uma turma pro facilitador — mesmo critério de aluno.js
     (Minha Área): concluída quando o admin encerrou, programada quando o
     primeiro encontro ainda não chegou, andamento no resto. Reaproveitado
     tanto na ficha do facilitador quanto (via faRoteiro) na Área do
     Facilitador, pra "próximas turmas" significar a mesma coisa nos dois
     lugares. */
  function faseTurmaFacilitacao(turma, cfg) {
    var diasOrd = (turma.dias || []).slice().sort();
    var primeiro = diasOrd[0] || '';
    if (window.faTurmasUtil.turmaCancelada(cfg)) return 'cancelada';
    if (cfg && cfg.encerrada) return 'concluida';
    if (primeiro && primeiro > todayISO()) return 'programada';
    return 'andamento';
  }

  /* Equipe de facilitação por turma (pedido da dona, 03/12/2026): todas as turmas, com quem é responsável e quem
     facilita, filtradas por evento, situação e equipe ("sem equipe", "sem responsável"), e o Excel do que está filtrado.
     Só leitura: monta com os mesmos dados que a lista de facilitadores já leu (turmas-equipe, turmas, turmas-config,
     eventos); para mudar a equipe, continua sendo o botão Equipe da turma. */
  var SIT_EQT = { programada: 'Programada', andamento: 'Em andamento ou sem conclusão', concluida: 'Concluída', cancelada: 'Cancelada' };
  function linhasEquipePorTurma(equipe, turmas, config, eventos) {
    return Object.keys(turmas).map(function (k) {
      var t = turmas[k] || {}, dias = (t.dias || []).slice().sort(), membros = equipe[k] || {};
      var lista = Object.keys(membros).map(function (m) { var x = membros[m] || {}; return { nome: x.name || x.email || m, email: x.email || '', papel: x.papel }; })
        .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
      var resp = lista.filter(function (x) { return x.papel === 'responsavel'; }), apoio = lista.filter(function (x) { return x.papel !== 'responsavel'; });
      return { key: k, eventoKey: t.eventoKey || '', evento: (eventos[t.eventoKey] || {}).nome || '—', turma: t.label || k, primeiro: dias[0] || '',
        datas: dias.map(function (d) { return d.split('-').reverse().join('/'); }).join(', '), fase: faseTurmaFacilitacao(t, config[k]),
        resp: resp, apoio: apoio, total: lista.length };
    }).sort(function (a, b) { return a.primeiro < b.primeiro ? -1 : a.primeiro > b.primeiro ? 1 : a.turma.localeCompare(b.turma, 'pt-BR', { numeric: true }); });
  }
  function montarEquipePorTurma(c, equipe, turmas, config, eventos) {
    var todas = linhasEquipePorTurma(equipe, turmas, config, eventos);
    var evs = {}; todas.forEach(function (l) { if (l.eventoKey) evs[l.eventoKey] = l.evento; });
    var sec = document.createElement('section');
    sec.setAttribute('data-eqt', 'secao');
    sec.innerHTML = '<h4 style="margin-top:32px">Equipe de facilitação por turma</h4>' +
      '<p class="admin-empty" style="margin-bottom:12px">Quem é responsável e quem facilita em cada turma. Use os filtros para achar as turmas sem equipe ou sem responsável; o Excel leva só o que está filtrado. Para mudar a equipe, use o botão Equipe da turma em Eventos.</p>' +
      '<div class="sorteios-filtros">' +
        '<label class="sorteios-filtro">Evento <select data-eqt-filtro="evento"><option value="">Todos</option>' +
          Object.keys(evs).sort(function (a, b) { return evs[a].localeCompare(evs[b], 'pt-BR'); }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(evs[k]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="sorteios-filtro">Situação da turma <select data-eqt-filtro="situacao"><option value="ativas">Todas, menos as canceladas</option><option value="">Todas</option>' +
          Object.keys(SIT_EQT).map(function (k) { return '<option value="' + k + '">' + SIT_EQT[k] + '</option>'; }).join('') + '</select></label>' +
        '<label class="sorteios-filtro">Equipe <select data-eqt-filtro="equipe"><option value="">Todas</option><option value="sem-equipe">Sem ninguém na equipe</option><option value="sem-responsavel">Sem responsável</option><option value="com-equipe">Com equipe</option></select></label>' +
        '<button type="button" class="btn btn--sm" data-eqt="exportar">&#x1F4CA; Excel</button>' +
      '</div>' +
      '<p class="admin-empty" data-eqt="contagem" role="status"></p><div data-eqt="lista"></div>';
    c.appendChild(sec);
    var f = function (n) { return sec.querySelector('[data-eqt-filtro="' + n + '"]').value; };
    function filtradas() {
      var ev = f('evento'), sit = f('situacao'), eq = f('equipe');
      return todas.filter(function (l) {
        if (ev && l.eventoKey !== ev) return false;
        if (sit === 'ativas' ? l.fase === 'cancelada' : sit && l.fase !== sit) return false;
        if (eq === 'sem-equipe') return l.total === 0;
        if (eq === 'sem-responsavel') return !l.resp.length;
        if (eq === 'com-equipe') return l.total > 0;
        return true;
      });
    }
    var nomes = function (xs) { return xs.map(function (x) { return x.nome; }).join(', '); };
    function desenhar() {
      var ls = filtradas();
      sec.querySelector('[data-eqt="contagem"]').textContent = ls.length + (ls.length === 1 ? ' turma' : ' turmas') +
        ' · ' + ls.filter(function (l) { return !l.total; }).length + ' sem ninguém na equipe · ' + ls.filter(function (l) { return !l.resp.length; }).length + ' sem responsável';
      sec.querySelector('[data-eqt="lista"]').innerHTML = ls.length ? '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Evento</th><th>Turma</th><th>Data</th><th>Situação</th><th>Responsável</th><th>Facilitadores</th></tr></thead><tbody>' +
        ls.map(function (l) {
          return '<tr data-eqt-turma="' + esc(l.key) + '"><td>' + esc(l.evento) + '</td><td>' + esc(l.turma) + '</td><td>' + esc(l.datas || '—') + '</td><td>' + esc(SIT_EQT[l.fase] || l.fase) + '</td>' +
            '<td>' + (l.resp.length ? esc(nomes(l.resp)) : '<span style="color:var(--accent)">' + (l.total ? 'sem responsável' : 'sem equipe') + '</span>') + '</td>' +
            '<td>' + (l.apoio.length ? esc(nomes(l.apoio)) : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Nenhuma turma com esses filtros.</p>';
    }
    sec.addEventListener('change', function (e) { if (e.target.closest('[data-eqt-filtro]')) desenhar(); });
    sec.querySelector('[data-eqt="exportar"]').addEventListener('click', function () {
      var mail = function (xs) { return xs.map(function (x) { return x.email; }).join(', '); };
      toXls(['Evento', 'Turma', 'Data', 'Situação', 'Responsável', 'E-mail do responsável', 'Facilitadores', 'E-mails dos facilitadores', 'Pessoas na equipe'],
        filtradas().map(function (l) { return [l.evento, l.turma, l.datas, SIT_EQT[l.fase] || l.fase, nomes(l.resp), mail(l.resp), nomes(l.apoio), mail(l.apoio), l.total]; }),
        'equipe-por-turma-' + todayISO() + '.csv');
    });
    desenhar();
  }

  /* ---- Facilitadores ----
     "Pessoas autorizadas a atuar como facilitadores" — um cadastro
     global e de baixo custo (mesmo padrão de Diretores): quem estiver
     aqui, ativo, pode ser colocado na EQUIPE DE FACILITAÇÃO de qualquer
     turma (ver openEquipeModal). Continua dando acesso à página
     Facilitador (menu, ao lado de Ajuda), junto com os admins — isso não
     mudou. O papel dentro de cada turma (responsável ou facilitador de
     apoio) mora em turmas-equipe, não aqui: ver CLAUDE.md/roteiro.js. */
  function loadFacilitadores() {
    const c = document.getElementById('adminFacilitadores');
    if (!c) return;

    function render() {
      var db = firebase.database();
      Promise.all([
        db.ref('fa-facilitadores').once('value'),
        db.ref('turmas-equipe').once('value'),
        db.ref('turmas').once('value'),
        db.ref('turmas-config').once('value'),
        db.ref('eventos').once('value')
      ]).then(function (snaps) {
        const data     = snaps[0].val() || {};
        const equipe   = snaps[1].val() || {};
        const turmas   = snaps[2].val() || {};
        const config   = snaps[3].val() || {};
        const eventos  = snaps[4].val() || {};
        const dbList = Object.keys(data).map(function (k) { return Object.assign({ key: k }, data[k]); })
          .sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt'); });

        /* Todas as facilitações de uma pessoa (chave de e-mail), juntando
           turmas-equipe com os dados de turma/evento — usado no "Ver" e
           na contagem de "Próximas turmas". */
        function facilitacoesDe(facKey) {
          var out = [];
          Object.keys(equipe).forEach(function (turmaKey) {
            var membro = (equipe[turmaKey] || {})[facKey];
            if (!membro) return;
            var t = turmas[turmaKey];
            if (!t) return;
            var ev = t.eventoKey ? (eventos[t.eventoKey] || {}) : {};
            out.push({
              turmaKey: turmaKey, turmaLabel: (t.label || turmaKey) + (window.faTurmasUtil.turmaCancelada(config[turmaKey]) ? ' (cancelada)' : ''), eventoNome: ev.nome || '—',
              papel: membro.papel, periodo: (t.dias || []).slice().sort(),
              fase: faseTurmaFacilitacao(t, config[turmaKey])
            });
          });
          return out;
        }

        c.innerHTML = '';

        const info = document.createElement('p');
        info.className = 'admin-empty';
        info.style.marginBottom = '20px';
        info.textContent = 'Pessoas autorizadas a atuar como facilitadoras. Estar aqui dá acesso à página Facilitador (menu, ao lado de Ajuda) e permite ser colocada na equipe de uma turma — a associação a cada turma (e o papel nela) é feita dentro da turma, na aba Eventos.';
        c.appendChild(info);

        const hdr = document.createElement('h4');
        hdr.innerHTML = 'Facilitadores <span class="admin-badge">' + dbList.length + '</span>';
        c.appendChild(hdr);

        if (!dbList.length) {
          const empty = document.createElement('p');
          empty.className = 'admin-empty';
          empty.textContent = 'Nenhum facilitador cadastrado.';
          c.appendChild(empty);
        } else {
          const tbl = document.createElement('table');
          tbl.className = 'admin-table';
          tbl.innerHTML = '<thead><tr><th>Nome</th><th>E-mail</th><th>Situação</th><th>Próximas turmas</th><th>Desde</th><th></th></tr></thead>';
          const tbody = document.createElement('tbody');
          dbList.forEach(function (p) {
            const ativo = p.ativo !== false;
            const proximas = facilitacoesDe(p.key).filter(function (f) { return f.fase !== 'concluida' && f.fase !== 'cancelada'; }).length;
            const tr = document.createElement('tr');
            tr.innerHTML =
              '<td>' + esc(p.name || '—') + '</td>' +
              '<td>' + esc(p.email || '—') + '</td>' +
              '<td><button class="turma-status-badge ' + (ativo ? 'badge-aberta' : 'badge-finalizada') + '" data-toggle-ativo="' + esc(p.key) + '" style="cursor:pointer;border:none" title="Clique para ' + (ativo ? 'inativar' : 'reativar') + '">' + (ativo ? 'ATIVO' : 'INATIVO') + '</button></td>' +
              '<td>' + proximas + '</td>' +
              '<td>' + fmtDate(p.addedAt) + '</td>' +
              '<td style="display:flex;gap:6px">' +
                '<button class="btn btn--sm" data-ver="' + esc(p.key) + '" style="padding:4px 10px;font-size:.72rem">Ver</button>' +
                '<button class="admin-del-btn" data-key="' + esc(p.key) + '" data-name="' + esc(p.name || p.email) + '">Remover</button>' +
              '</td>';
            tbody.appendChild(tr);
          });
          tbl.appendChild(tbody);
          const facTblWrap = document.createElement('div');
          facTblWrap.className = 'table-scroll-wrap';
          facTblWrap.appendChild(tbl);
          c.appendChild(facTblWrap);

          tbody.addEventListener('click', function (e) {
            const delBtn = e.target.closest('.admin-del-btn');
            if (delBtn) {
              adminConfirm('Remover ' + delBtn.dataset.name + ' dos facilitadores? Isso não a remove das equipes de turma em que já está — se for o caso, remova-a também em cada turma.', function () {
                firebase.database().ref('fa-facilitadores/' + delBtn.dataset.key).remove(function () { render(); });
              });
              return;
            }
            const toggleBtn = e.target.closest('[data-toggle-ativo]');
            if (toggleBtn) {
              const key = toggleBtn.dataset.toggleAtivo;
              const atual = dbList.filter(function (x) { return x.key === key; })[0];
              const estavaAtivo = !atual || atual.ativo !== false;
              firebase.database().ref('fa-facilitadores/' + key + '/ativo').set(!estavaAtivo, function () { render(); });
              return;
            }
            const verBtn = e.target.closest('[data-ver]');
            if (verBtn) { abrirFichaFacilitador(dbList.filter(function (x) { return x.key === verBtn.dataset.ver; })[0], facilitacoesDe(verBtn.dataset.ver)); }
          });
        }

        montarEquipePorTurma(c, equipe, turmas, config, eventos);

        const form = document.createElement('div');
        form.className = 'admin-colab-form';
        form.innerHTML =
          '<h4 style="margin-top:32px">Adicionar facilitador</h4>' +
          '<div class="admin-colab-row">' +
            '<input id="facilitadorName"  type="text"  placeholder="Nome completo" />' +
            '<input id="facilitadorEmail" type="email" placeholder="e-mail" />' +
            '<button class="btn btn--primary" id="facilitadorAddBtn">Adicionar</button>' +
          '</div>' +
          '<p id="facilitadorMsg" style="margin-top:8px;font-size:.8rem;color:var(--cyan)"></p>';
        c.appendChild(form);

        if (window.faAuth && window.faAuth.autoPreviDominio) {
          window.faAuth.autoPreviDominio(document.getElementById('facilitadorEmail'));
        }

        document.getElementById('facilitadorAddBtn').addEventListener('click', function () {
          const name  = window.faTurmasUtil.nomePessoa(document.getElementById('facilitadorName').value);
          const email = (document.getElementById('facilitadorEmail').value || '').trim().toLowerCase();
          const msg   = document.getElementById('facilitadorMsg');
          if (!name || !email) { msg.style.color = 'var(--accent)'; msg.textContent = 'Preencha nome e e-mail.'; return; }
          if (!/^[^\s@]+@previ\.com\.br$/i.test(email)) { msg.style.color = 'var(--accent)'; msg.textContent = 'Use um e-mail @previ.com.br.'; return; }
          firebase.database().ref('fa-facilitadores/' + emailKey(email)).set(
            { email: email, name: name, addedAt: new Date().toISOString(), ativo: true },
            function (err) {
              if (err) { msg.style.color = 'var(--accent)'; msg.textContent = 'Erro ao salvar.'; return; }
              document.getElementById('facilitadorName').value  = '';
              document.getElementById('facilitadorEmail').value = '';
              msg.style.color = 'var(--cyan)'; msg.textContent = name + ' adicionado(a) como facilitador(a).';
              render();
            }
          );
        });
      }, function (err) {
        console.error('[admin] erro ao carregar fa-facilitadores', err);
        c.innerHTML = '<p class="loading-msg" style="color:var(--red)">Erro ao carregar facilitadores. Recarregue a página ou verifique sua conexão.</p>';
      });
    }

    /* Ficha da pessoa: facilitações futuras (inclui em andamento) e
       anteriores (concluídas), separadas — Cenário do pedido original:
       "MARIA SILVA / Próximas facilitações / Evento · Turma · Período · Papel". */
    function abrirFichaFacilitador(p, facilitacoes) {
      if (!p) return;
      var overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
      var box = document.createElement('div');
      box.className = 'modal-box';
      box.style.cssText = 'max-width:640px;width:92%;padding:28px;display:flex;flex-direction:column;gap:16px;max-height:85vh;overflow:auto';

      function tabela(lista) {
        if (!lista.length) return '<p class="admin-empty">Nenhuma.</p>';
        return '<table class="admin-table"><thead><tr><th>Evento</th><th>Turma</th><th>Período</th><th>Papel</th></tr></thead><tbody>' +
          lista.map(function (f) {
            var periodoTxt = window.faTurmasUtil ? (function () { var d = window.faTurmasUtil.formatDias(f.periodo); return d.dates ? d.dates + ' de ' + d.mes : '—'; })() : '—';
            return '<tr><td>' + esc(f.eventoNome) + '</td><td>' + esc(f.turmaLabel) + '</td><td>' + esc(periodoTxt) + '</td>' +
              '<td>' + (f.papel === 'responsavel' ? '⭐ Responsável' : 'Facilitador') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }

      var futuras = facilitacoes.filter(function (f) { return f.fase !== 'concluida' && f.fase !== 'cancelada'; });
      var anteriores = facilitacoes.filter(function (f) { return f.fase === 'concluida' || f.fase === 'cancelada'; });

      box.innerHTML =
        '<h3 style="font-size:1.1rem;font-family:var(--font-head);letter-spacing:.05em;color:var(--ink)">' + esc(p.name || p.email) + '</h3>' +
        '<h4 style="margin:0">Próximas facilitações</h4><div class="table-scroll-wrap">' + tabela(futuras) + '</div>' +
        '<h4 style="margin:0">Facilitações anteriores</h4><div class="table-scroll-wrap">' + tabela(anteriores) + '</div>' +
        '<div style="display:flex;justify-content:flex-end"><button class="btn admin-modal-cancel-btn">Fechar</button></div>';
      overlay.appendChild(box);
      document.body.appendChild(overlay);
      function closeModal() { document.body.removeChild(overlay); }
      box.querySelector('.admin-modal-cancel-btn').addEventListener('click', closeModal);
      var overlayMousedownFora = false;
      overlay.addEventListener('mousedown', function (e) { overlayMousedownFora = !box.contains(e.target); });
      overlay.addEventListener('click', function (e) { if (overlayMousedownFora && !box.contains(e.target)) closeModal(); });
      overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });
    }

    render();
  }

  /* ---- Helpers ---- */
  /* biblioteca do Excel (vendorizada), carregada só quando alguém exporta */
  function carregarXlsxAdmin(cb) {
    if (window.XLSX) { cb(); return; }
    var src = 'forca-agil/xlsx.mini.min.js', existente = document.querySelector('script[data-avp-lib="' + src + '"]');
    if (existente) { existente.addEventListener('load', function () { cb(); }); existente.addEventListener('error', function () { cb(new Error('falha')); }); return; }
    var sc = document.createElement('script');
    sc.src = src; sc.setAttribute('data-avp-lib', src);
    sc.onload = function () { cb(); };
    sc.onerror = function () { cb(new Error('falha')); };
    document.head.appendChild(sc);
  }
  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fmtDate(d) {
    if (!d) return '—';
    try {
      /* Data sem hora ("2026-08-10") é lida pelo navegador como meia-noite
         em UTC e, no nosso fuso, volta como as 21h do DIA ANTERIOR. Nesse
         caso monta a data na mão e não inventa hora nenhuma. */
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) {
        var p = String(d).split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
      }
      var dt = new Date(d);
      if (isNaN(dt)) return '—';
      return dt.toLocaleDateString('pt-BR') + ' ' + dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch(e) { return '—'; }
  }

  /* ── Certificados ────────────────────────────────────────────────────── */

  /* 21/12/2026: initAdmin roda de novo a cada volta ao ADMIN vindo de outra página. Antes, cada volta ligava OUTRA vez
     os botões e seletores desta aba — "Baixar todos (PDF)" passava a gerar dois zips (três na terceira volta…), e cada
     cópia com o próprio estado. Agora a aba se liga uma vez só; nas voltas seguintes só recomeça a seleção. */
  var _certRecomecar = null;
  function initCertificados() {
    if (!window.faCertif) return;
    if (_certRecomecar) { _certRecomecar(); return; }

    var certif     = window.faCertif;
    var selEv      = document.getElementById('certEventoSelect');
    var sel        = document.getElementById('certTurmaSelect');
    var infoEl     = document.getElementById('certInfoDisplay');
    var wrap       = document.getElementById('certParticipantesWrap');
    var listEl     = document.getElementById('certParticipantesList');
    var hint       = document.getElementById('certPreviewHint');
    var dlTodos    = document.getElementById('certBaixarTodos');
    var dlTodosPDF = document.getElementById('certBaixarTodosPDF');

    if (!sel) return;

    /* estado carregado do Firebase para a turma selecionada */
    var _evento          = null;  /* { key, nome, cargaHoraria, percentualMinimo } */
    var _dataConclusao   = null;  /* 'YYYY-MM-DD' ou null */
    var _encerrada       = false; /* turma concluída → emissão habilitada */
    var _cancelada       = false; /* turma cancelada → nunca há certificado */
    var _checkinTurma    = {};    /* { [dia]: { [emailKey]: true } } */
    var _diasTurma       = [];    /* array de ISO dates da turma */
    /* SELEÇÃO ATUAL. Cada escolha de evento ou turma abre uma seleção nova (_selecao + 1); as leituras de uma seleção
       antiga que chegam depois são DESCARTADAS — nunca mudam o estado acima nem a tela. Antes, trocar de turma antes de a
       anterior responder misturava as duas: o seletor dizia turma B e a lista, a data de conclusão e o "Baixar todos"
       eram da turma A (02/11/2026). _pronto = os dados da seleção atual chegaram TODOS (evento, configuração, presenças e
       inscritos); só então há prévia e downloads. Leitura que falha não usa dado antigo: a tela diz que falhou. */
    var _selecao         = 0;
    var _pronto          = false;
    var _previaSeq       = 0;

    var MESES = ['janeiro','fevereiro','março','abril','maio','junho',
                 'julho','agosto','setembro','outubro','novembro','dezembro'];

    function fmtData(iso) {
      if (!iso) return '';
      var d = new Date(iso + 'T12:00:00');
      return isNaN(d) ? iso : d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
    }

    var TOOLTIP_BLOQUEADO = 'Disponível após a conclusão da turma.';

    function updatePreviaBanner(turmaKey) {
      var banner = document.getElementById('certPreviaBanner');
      if (!banner) return;
      if (!turmaKey) { banner.style.display = 'none'; return; }
      if (_encerrada) { banner.style.display = 'none'; return; }
      banner.style.cssText = 'background:rgba(255,165,0,.1);border:1px solid rgba(255,165,0,.45);border-radius:6px;padding:12px 16px;margin-bottom:14px;text-align:center;display:block';
      banner.innerHTML =
        '<div style="font-family:var(--font-head);letter-spacing:.08em;font-size:.8rem;color:#ffb347;margin-bottom:6px">PRÉVIA DO CERTIFICADO — TURMA AINDA NÃO CONCLUÍDA</div>' +
        '<div style="font-size:.78rem;color:var(--ink-2)">Visualização administrativa para conferência. O certificado só poderá ser emitido após a conclusão da turma.</div>';
    }

    function updateLoteButtons() {
      var ok = _pronto && _encerrada, dica = !_pronto ? 'Aguarde os dados da turma.' : TOOLTIP_BLOQUEADO;
      if (dlTodos)    { dlTodos.disabled    = !ok; dlTodos.title    = ok ? '' : dica; }
      if (dlTodosPDF) { dlTodosPDF.disabled = !ok; dlTodosPDF.title = ok ? '' : dica; }
    }
    /* nova seleção: invalida a anterior e apaga da tela tudo o que era dela (lista, prévia, lote) */
    function novaSelecao() {
      _selecao++;
      _pronto = false;
      _previaSeq++;
      _evento = null; _dataConclusao = null; _encerrada = false; _cancelada = false; _checkinTurma = {}; _diasTurma = [];
      if (listEl) listEl.innerHTML = '';
      if (wrap) wrap.style.display = 'none';
      var cv = document.getElementById('certPreviewCanvas');
      if (cv) { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.width = 0; cv.height = 0; }
      if (hint) { hint.textContent = 'Selecione um participante para visualizar a prévia do certificado.'; hint.style.display = ''; }
      updateLoteButtons();
      return _selecao;
    }
    function selecaoAtual(minha) { return minha === _selecao; }

    function updateInfoDisplay(turmaKey) {
      if (!infoEl) return;
      if (!turmaKey) { infoEl.style.display = 'none'; return; }
      var parts = [];
      if (_evento && _evento.nome) {
        parts.push('<strong>' + esc(_evento.nome) + '</strong>');
        parts.push(_evento.cargaHoraria + 'h');
      } else {
        parts.push('<span style="color:var(--amber,#ffb347)">⚠ Turma sem evento vinculado — vincule um evento na aba Turmas</span>');
      }
      if (_cancelada) {
        parts.push('<span style="color:var(--amber,#ffb347)">⚠ Turma cancelada: não há certificado</span>');
      } else if (_dataConclusao) {
        parts.push('Concluída em ' + fmtData(_dataConclusao));
      } else {
        parts.push('<span style="color:var(--amber,#ffb347)">⚠ Turma ainda não encerrada — data de emissão não definida</span>');
      }
      infoEl.style.cssText = 'padding:10px 14px;background:var(--panel-2);border-radius:6px;font-size:.88rem;color:var(--ink-2);margin-bottom:16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center';
      infoEl.innerHTML = parts.join('<span style="opacity:.4">·</span>');
    }

    /* popular seletor de eventos */
    function populateEventoSelect() {
      if (!selEv) return;
      selEv.innerHTML = '<option value="">— selecionar evento —</option>';
      EVENTOS_LIST.forEach(function (ev) {
        var opt = document.createElement('option');
        opt.value = ev.key;
        opt.textContent = ev.nome || ev.key;
        selEv.appendChild(opt);
      });
    }

    /* popular seletor de turmas filtrado pelo evento */
    function populateTurmaSelect(eventoKey) {
      sel.innerHTML = '';
      var turmasFiltradas = eventoKey
        ? TURMAS_LIST.filter(function (t) { return t.eventoKey === eventoKey; })
        : [];
      if (!turmasFiltradas.length) {
        var ph = document.createElement('option');
        ph.value = '';
        ph.textContent = eventoKey ? '— nenhuma turma neste evento —' : '— selecione um evento primeiro —';
        sel.appendChild(ph);
        sel.disabled = true;
        return;
      }
      var ph = document.createElement('option');
      ph.value = '';
      ph.textContent = '— selecionar turma —';
      sel.appendChild(ph);
      turmasFiltradas.forEach(function (t) {
        var opt = document.createElement('option');
        opt.value = t.key;
        opt.textContent = t.label + (t.dates ? '  (' + t.dates + ')' : '');
        sel.appendChild(opt);
      });
      sel.disabled = false;
    }

    function initSelects() {
      populateEventoSelect();
      populateTurmaSelect('');
    }

    /* nas voltas ao ADMIN: o mesmo recomeço de antes (seletores do zero), sem ligar nada de novo */
    _certRecomecar = function () {
      novaSelecao();
      if (infoEl) infoEl.style.display = 'none';
      updatePreviaBanner('');
      if (EVENTOS_LIST.length && TURMAS_LIST.length) initSelects();
      else loadTurmasList(function () { loadEventosList(initSelects); });
    };

    if (EVENTOS_LIST.length && TURMAS_LIST.length) {
      initSelects();
    } else if (TURMAS_LIST.length) {
      loadEventosList(initSelects);
    } else {
      loadTurmasList(function () {
        loadEventosList(initSelects);
      });
    }

    if (selEv) {
      selEv.addEventListener('change', function () {
        /* resetar estado da turma ao trocar evento — e invalidar o que a turma anterior ainda estiver carregando */
        novaSelecao();
        sel.value      = '';
        if (infoEl) infoEl.style.display = 'none';
        updatePreviaBanner('');
        populateTurmaSelect(selEv.value);
      });
    }

    function buildData(participant, turma) {
      return {
        nomeParticipante:   participant.name || '',
        nomeEvento:         _evento ? (_evento.nome || '') : '',
        identificacaoTurma: turma.label,
        /* Por extenso, não o texto do site: ver periodoCertificado. */
        periodoTurma:       (window.faTurmasUtil && window.faTurmasUtil.periodoCertificado
                              ? window.faTurmasUtil.periodoCertificado(turma.dias) : '') || turma.dates || '',
        cargaHoraria:       _evento ? (_evento.cargaHoraria || '20') : '20',
        dataEmissao:        fmtData(_dataConclusao)
      };
    }

    /* mesma composição do download (buildData + certif.draw, o que certif.preview faz); desenha fora da tela e só copia
       para a prévia se a seleção e o participante ainda forem os mesmos — um desenho atrasado nunca aparece */
    function renderPreview(participant, turma, minha) {
      if (!selecaoAtual(minha) || !_pronto) return;
      var seq = ++_previaSeq, data = buildData(participant, turma), fora = document.createElement('canvas');
      Promise.resolve(certif.draw(fora, data, 1)).then(function () {
        if (seq !== _previaSeq || !selecaoAtual(minha)) return;
        var cv = document.getElementById('certPreviewCanvas');
        if (!cv) return;
        cv.width = fora.width; cv.height = fora.height;
        cv.getContext('2d').drawImage(fora, 0, 0);
        if (hint) hint.style.display = 'none';
      });
    }

    function renderLista(turma, inscritos, minha) {
      if (!wrap || !listEl || !selecaoAtual(minha)) return;
      wrap.style.display = '';
      var title = document.getElementById('certListTitle');
      if (title) title.textContent = 'Participantes inscritos — ' + turma.label + ' (' + inscritos.length + ')';

      /* garantir que hint esteja visível até alguém ser selecionado */
      if (hint) {
        hint.textContent = 'Selecione um participante para visualizar a prévia do certificado.';
        hint.style.display = '';
      }

      listEl.innerHTML = '';
      if (!inscritos.length) {
        listEl.innerHTML = '<p class="cert-empty">Nenhum participante inscrito nesta turma.</p>';
        return;
      }

      var minPct = _evento ? (_evento.percentualMinimo || 75) : 75;

      inscritos.forEach(function (p) {
        var freq      = calcFreq(p.email);              /* null se sem dias cadastrados */
        var atingiu   = freq === null || !_encerrada || freq >= minPct;
        var tooltipBloq = !_encerrada
          ? TOOLTIP_BLOQUEADO
          : 'Frequência insuficiente (' + freq + '% < ' + minPct + '% exigido).';

        var row = document.createElement('div');
        row.className = 'cert-participant-row';

        var nameSpan = document.createElement('span');
        nameSpan.className = 'cert-p-name';
        nameSpan.textContent = p.name || p.email;

        /* badge de frequência (só quando encerrada e há dias cadastrados) */
        if (_encerrada && freq !== null) {
          var freqBadge = document.createElement('span');
          freqBadge.style.cssText = 'font-size:.72rem;font-family:var(--font-mono);padding:2px 7px;border-radius:4px;white-space:nowrap;' +
            (atingiu
              ? 'background:rgba(80,200,100,.15);color:#6dbd7a;border:1px solid rgba(80,200,100,.3)'
              : 'background:rgba(255,80,80,.13);color:#e05c5c;border:1px solid rgba(255,80,80,.28)');
          freqBadge.textContent = freq + '%';
          freqBadge.title = (atingiu ? 'Frequência suficiente' : 'Frequência abaixo do mínimo') + ' (' + minPct + '% exigido)';
          row.appendChild(nameSpan);
          row.appendChild(freqBadge);
        } else {
          row.appendChild(nameSpan);
        }

        var btnPrev = document.createElement('button');
        btnPrev.className = 'btn btn--sm cert-btn-prev';
        btnPrev.textContent = '👁 Prévia';
        btnPrev.addEventListener('click', function () {
          if (!selecaoAtual(minha)) return;
          document.querySelectorAll('.cert-participant-row').forEach(function (r) { r.classList.remove('cert-active'); });
          row.classList.add('cert-active');
          renderPreview(p, turma, minha);
        });

        var btnDl = document.createElement('button');
        btnDl.className = 'btn btn--sm cert-btn-dl';
        btnDl.textContent = '⬇ PNG';
        if (_encerrada && atingiu) {
          btnDl.addEventListener('click', function () {
            if (!selecaoAtual(minha) || !_pronto) return;
            certif.download(buildData(p, turma), 'certificado_' + (p.name || p.email).replace(/\s+/g, '_').toLowerCase());
          });
        } else {
          btnDl.disabled = true;
          btnDl.title = tooltipBloq;
        }

        var btnPdf = document.createElement('button');
        btnPdf.className = 'btn btn--sm cert-btn-dl';
        btnPdf.textContent = '⬇ PDF';
        if (_encerrada && atingiu) {
          btnPdf.addEventListener('click', function () {
            if (!selecaoAtual(minha) || !_pronto) return;
            certif.downloadPDF(buildData(p, turma), 'certificado_' + (p.name || p.email).replace(/\s+/g, '_').toLowerCase());
          });
        } else {
          btnPdf.disabled = true;
          btnPdf.title = tooltipBloq;
        }

        row.appendChild(btnPrev);
        row.appendChild(btnDl);
        row.appendChild(btnPdf);
        listEl.appendChild(row);
      });
      /* sem auto-seleção — usuário escolhe o participante */
    }

    /* calcula frequência de um participante (0–100)

       A chave TEM de ser a mesma que o check-in grava — emailKey(), com
       "@" e "." virando "_". Aqui havia um formato próprio, trocando "."
       por ",", que não existe em lugar nenhum do resto do sistema: nunca
       encontrava ninguém e por isso todo mundo aparecia com 0%, com os
       botões de emissão bloqueados mesmo para quem tinha 100%. */
    function calcFreq(email) {
      if (!_diasTurma.length) return null;
      var eKey = emailKey(email);
      var presentes = _diasTurma.filter(function (d) {
        return _checkinTurma[d] && _checkinTurma[d][eKey];
      }).length;
      return Math.round((presentes / _diasTurma.length) * 100);
    }

    /* falha(): a leitura não respondeu — quem chama não usa dado nenhum no lugar */
    function loadInscritos(turmaKey, cb, falha) {
      firebase.database().ref('turmas-interesse/' + turmaKey).once('value', function (snap) {
        var val = snap.val() || {};
        var inscritos = Object.values(val).filter(function (r) {
          return r && !r.removed && r.status === 'inscrito';
        }).sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt-BR'); });
        cb(inscritos);
      }, function () { if (falha) falha(); });
    }

    /* o evento da turma — só vira _evento se a seleção ainda for a mesma */
    function loadEventoParaTurma(turma, minha, cb, falha) {
      if (!turma.eventoKey) { cb(); return; }
      var ev = EVENTOS_LIST.filter(function (e) { return e.key === turma.eventoKey; })[0];
      if (ev) { if (selecaoAtual(minha)) { _evento = ev; cb(); } return; }
      firebase.database().ref('eventos/' + turma.eventoKey).once('value', function (snap) {
        if (!selecaoAtual(minha)) return;
        var v = snap.val();
        _evento = v ? { key: turma.eventoKey, nome: v.nome || '', cargaHoraria: v.cargaHoraria || '20' } : null;
        cb();
      }, falha);
    }
    function falhaLeituraTurma(minha) {
      if (!selecaoAtual(minha)) return;
      _selecao++;  /* o que ainda estiver chegando desta seleção também não vale mais */
      _pronto = false;
      updateLoteButtons();
      if (wrap) wrap.style.display = 'none';
      if (infoEl) {
        infoEl.style.cssText = 'padding:10px 14px;background:var(--panel-2);border-radius:6px;font-size:.88rem;color:var(--amber,#ffb347);margin-bottom:16px;display:block';
        infoEl.textContent = '⚠ Não foi possível carregar os dados desta turma agora. Recarregue a página e selecione a turma de novo — nenhuma prévia nem download foi liberado.';
      }
    }

    sel.addEventListener('change', function () {
      var key = sel.value;
      var minha = novaSelecao();
      updateInfoDisplay(key);
      updatePreviaBanner(key);

      if (!key) return;

      var turma = TURMAS_LIST.filter(function (t) { return t.key === key; })[0];
      if (!turma) return;

      _diasTurma = turma.dias || [];

      /* as três leituras da turma e depois os inscritos: cada resposta só vale para a seleção que a pediu */
      var pending = 3;
      function done() {
        if (!selecaoAtual(minha)) return;
        pending--;
        if (pending > 0) return;
        updateInfoDisplay(key);
        updatePreviaBanner(key);
        loadInscritos(key, function (inscritos) {
          if (!selecaoAtual(minha)) return;
          _pronto = true;
          updateLoteButtons();
          renderLista(turma, inscritos, minha);
        }, function () { falhaLeituraTurma(minha); });
      }
      var falhou = function () { falhaLeituraTurma(minha); };

      loadEventoParaTurma(turma, minha, done, falhou);
      firebase.database().ref('turmas-config/' + key).once('value', function (snap) {
        if (!selecaoAtual(minha)) return;
        var cfg = snap.val() || {};
        _dataConclusao = cfg.dataConclusao || null;
        _encerrada     = !!cfg.encerrada;
        _cancelada     = window.faTurmasUtil.turmaCancelada(cfg);
        done();
      }, falhou);
      firebase.database().ref('turmas-checkin/' + key).once('value', function (snap) {
        if (!selecaoAtual(minha)) return;
        _checkinTurma = snap.val() || {};
        done();
      }, falhou);
    });

    /* baixar todos — apenas participantes que atingiram o percentual mínimo */
    function baixarTodos(usePDF) {
      if (!_pronto || !_encerrada) return;
      var key = sel.value, minha = _selecao;
      if (!key) { alert('Selecione uma turma primeiro.'); return; }
      var turma = TURMAS_LIST.filter(function (t) { return t.key === key; })[0];
      if (!turma) return;
      var minPct = _evento ? (_evento.percentualMinimo || 75) : 75;
      loadInscritos(key, function (inscritos) {
        if (!selecaoAtual(minha) || !_pronto) return;
        var elegiveis = inscritos.filter(function (p) {
          var freq = calcFreq(p.email);
          return freq === null || freq >= minPct;
        });
        if (!elegiveis.length) { adminAlert('Nenhum participante atingiu o percentual mínimo de ' + minPct + '% de presença.'); return; }
        /* 16/12/2026 (pedido da dona): PDF em lote sai num .zip com uma pasta e todos os certificados dentro (ver
           faCertif.downloadPasta); o botão mostra o andamento e fica desligado até terminar. Trocar a turma no meio cancela. */
        if (usePDF && certif.downloadPasta) {
          var rotulo = dlTodosPDF.textContent;
          var pasta = 'Certificados - ' + (_evento && _evento.nome ? _evento.nome + ' - ' : '') + turma.label;
          var itens = elegiveis.map(function (p) { return { data: buildData(p, turma), nome: 'certificado_' + (p.name || p.email).replace(/\s+/g, '_').toLowerCase() }; });
          var fim = function () { dlTodosPDF.textContent = rotulo; updateLoteButtons(); };
          dlTodosPDF.disabled = true; if (dlTodos) dlTodos.disabled = true;
          certif.downloadPasta(pasta, itens, function (feitos, total) {
            if (!selecaoAtual(minha) || !_pronto) return false;
            dlTodosPDF.textContent = feitos < total ? '⏳ Gerando ' + (feitos + 1) + ' de ' + total + '…' : '⬇ Baixando a pasta…';
          }).then(fim, function () { fim(); adminAlert('Não foi possível gerar os certificados agora. Tente de novo; nada foi baixado.'); });
          return;
        }
        var i = 0;
        function next() {
          if (i >= elegiveis.length || !selecaoAtual(minha)) return;  /* trocou a turma no meio: para */
          var p = elegiveis[i++];
          var slug = (p.name || p.email).replace(/\s+/g, '_').toLowerCase();
          if (usePDF) certif.downloadPDF(buildData(p, turma), 'certificado_' + slug);
          else certif.download(buildData(p, turma), 'certificado_' + slug);
          setTimeout(next, 800);
        }
        next();
      }, function () { adminAlert('Não foi possível ler os inscritos da turma agora. Recarregue a página e tente de novo. Nada foi baixado.'); });
    }

    if (dlTodos)    dlTodos.addEventListener('click',    function () { baixarTodos(false); });
    if (dlTodosPDF) dlTodosPDF.addEventListener('click', function () { baixarTodos(true); });
  }

})();
