/* ============================================================
   Força Ágil — Auth Module
   Firebase Authentication (Email/Password) · @previ.com.br only
   ============================================================ */
(function () {
  'use strict';

  const ADMIN     = ['tatianefdirene@previ.com.br', 'danielfrazao@previ.com.br'];
  let _dbAdmins = [];
  let _dbDiretores = [];
  let _dbFacilitadores = [];
  let _session  = null;  // cache em memória — fonte de verdade: Firebase Auth
  /* Limpa os formulários de entrar e de cadastro (definida quando o modal é montado). No computador compartilhado da
     oficina, a página não recarrega entre uma pessoa e outra: sem limpar, o cadastro seguinte abria com o nome, o
     e-mail, a senha e a área de quem se cadastrou antes. */
  let _limparFormsAuth = null;
  let _authReady = false;
  let _accessLevel = 'member'; // 'member' | 'enrolled' (guest removido — login obrigatório)
  /* criarContaPorAdmin faz login como a conta nova (efeito colateral do
     createUserWithEmailAndPassword) e depois desloga e loga de volta como
     admin — três trocas de usuário do Firebase Auth em sequência, nenhuma
     delas uma sessão real. Sem essa trava, os dois onAuthStateChanged
     abaixo processavam cada uma como se fosse de verdade: a troca para
     null no meio disparava fa-auth-change com detail null, e o listener
     do router (fa-auth-change → forcarLogin) abria o modal de login por
     cima do painel admin, fechando sozinho segundos depois quando o login
     de volta como admin terminava — a sessão de admin nunca mudou de
     verdade, só um efeito colateral visível de implementação. */
  let _criandoConta = false;

  /* ---- Helpers ---- */
  function emailKey(e) {
    return (e || '').toLowerCase().replace(/[@.]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 64);
  }
  function isPrevi(e) { return /^[^\s@]+@previ\.com\.br$/i.test(e || ''); }

  /* Todo login é @previ.com.br — preenche o domínio ao focar um campo
     vazio, com o cursor antes do @, pra só faltar digitar o nome. Não
     mexe se o campo já tiver valor (autopreenchimento do navegador
     continua funcionando normal) e limpa antes de colar, pra
     "@previ.com.br" não virar prefixo de um e-mail colado de outro
     domínio. Volta a ficar vazio no blur se ninguém digitou nada.
     Exposta em window.faAuth pra outros módulos (ex: admin.js, no
     campo de e-mail de "+ Criar conta para colaboradora", criado
     dinamicamente depois deste arquivo já ter carregado) aplicarem o
     mesmo comportamento nos próprios campos de e-mail @previ.com.br. */
  function autoPreviDominio(input) {
    if (!input) return;
    input.addEventListener('focus', function () {
      if (input.value === '') {
        input.value = '@previ.com.br';
        /* input[type=email] não suporta setSelectionRange (lança
           InvalidStateError em todo navegador) — sem o try/catch o
           cursor fica parado no fim do texto em vez de antes do @. */
        try { input.setSelectionRange(0, 0); } catch (e) { /* sem suporte neste tipo de input */ }
      }
    });
    input.addEventListener('paste', function () {
      if (input.value === '@previ.com.br') input.value = '';
    });
    input.addEventListener('blur', function () {
      if (input.value === '@previ.com.br') input.value = '';
    });
  }
  function isAdmin(e) {
    const em = (e || '').toLowerCase();
    return ADMIN.indexOf(em) !== -1 || _dbAdmins.indexOf(em) !== -1;
  }
  /* Diretor é um perfil de baixo custo, gerenciado no painel (aba Diretores) —
     não altera nível de acesso (member/enrolled) nem passa pelas regras de
     conteúdos/treinamento. Serve só para decidir se a pessoa enxerga um
     evento marcado "restritoADiretores" na página Turmas. */
  function isDiretor(e) {
    return _dbDiretores.indexOf((e || '').toLowerCase()) !== -1;
  }
  /* Facilitador é o mesmo tipo de perfil que diretor — baixo custo,
     gerenciado no painel (aba Facilitadores), não altera nível de acesso
     nem regras de conteúdos/treinamento. Dá acesso à página #facilitador
     (ver router.js), junto com admin. */
  function isFacilitador(e) {
    return _dbFacilitadores.indexOf((e || '').toLowerCase()) !== -1;
  }
  /* Super-admin = os dois fixos no código: os únicos que as regras do banco
     deixam mexer em fa-admins (adicionar/remover administradores). */
  function isSuperAdmin(e) { return ADMIN.indexOf((e || '').toLowerCase()) !== -1; }
  function getSession() { return _session; }
  /* Admin tem acesso a tudo, mesmo sem estar pessoalmente inscrito numa turma —
     _accessLevel continua rastreando a inscrição real da pessoa por baixo */
  function getAccessLevel() {
    if (_session && isAdmin(_session.email)) return 'enrolled';
    return _accessLevel;
  }

  var _enrolledRefs = [];
  /* Mesmo papel do _adminsResolvidos: distinguir "não está inscrita" de
     "ainda não sei se está". Enquanto for false, nenhum portão de rota
     pode expulsar ninguém por nível de acesso — foi assim que gente
     inscrita levou "não disponível para o seu nível de acesso" na cara
     no meio da oficina. Só vira true com resposta de verdade do banco;
     resposta por tempo esgotado não conta. */
  var _inscricaoResolvida = false;
  function isEnrolledReady() { return _inscricaoResolvida; }
  function marcarInscricaoResolvida() {
    if (_inscricaoResolvida) return;
    _inscricaoResolvida = true;
    window.dispatchEvent(new CustomEvent('fa-enrolled-ready'));
  }

  /* Enrolled só para quem foi confirmado pelo admin (status='inscrito' + confirmedByAdmin preenchido).
     Manifestar interesse (status='interessado') não concede acesso. */
  function isInscrito(val) { return !!(val && !val.removed && val.status === 'inscrito' && val.confirmedByAdmin); }

  /* Turmas não são mais fixas (t1/t2/t3) — a lista de chaves vem de turmas/ no Firebase,
     editável pelo admin (criar/excluir turma).

     NENHUMA leitura aqui pode deixar de responder: o fa-auth-ready só
     dispara dentro do callback desta função, e sem ele o body inteiro
     continua escondido pela classe "aguardando-auth" — ou seja, tela
     preta depois de logar. Eram N+1 leituras sem tratamento de erro
     nenhum: em rede móvel instável bastava UMA delas não voltar para a
     pessoa ficar olhando preto até o socorro de 10s do router derrubar
     a sessão dela. Agora toda leitura tem saída pelo erro, e um limite
     de tempo garante resposta mesmo quando o banco não responde nem
     com erro. Responder 'não inscrita' por tempo esgotado é seguro: o
     watchEnrolledStatus logo abaixo corrige assim que os dados chegam. */
  function checkEnrolledStatus(email, cb) {
    const key = emailKey(email);
    var respondeu = false;
    function responder(v) {
      if (respondeu) return;
      respondeu = true;
      clearTimeout(socorro);
      cb(v);
    }
    var socorro = setTimeout(function () { responder(false); }, 8000);

    firebase.database().ref('turmas').once('value', function (turmasSnap) {
      var turmaKeys = Object.keys(turmasSnap.val() || {});
      if (!turmaKeys.length) { marcarInscricaoResolvida(); responder(false); return; }
      var found = false;
      var checked = 0;
      function contabilizar() {
        if (++checked !== turmaKeys.length) return;
        marcarInscricaoResolvida();
        responder(found);
      }
      turmaKeys.forEach(function (t) {
        firebase.database().ref('turmas-interesse/' + t + '/' + key)
          .once('value', function (snap) {
            if (isInscrito(snap.val())) found = true;
            contabilizar();
          }, function () { contabilizar(); })
          .catch(function () {});
      });
    }, function () { responder(false); })
      .catch(function () {});
  }

  /* Observa em tempo real (finalizar/reabrir/remover turma) — evita exigir logout/login
     para o nível de acesso (Conteúdos/Treinamento Jedi) refletir a mudança */
  /* Um listener POR TURMA, e cada um chega no seu tempo. O callback só
     pode ser chamado quando TODOS já responderam pelo menos uma vez —
     antes disso o mapa `vals` está incompleto e o "está inscrita em
     alguma?" responde não por desconhecimento, não por resposta.

     Era exatamente esse o bug que tirava do ar quem ESTAVA inscrita:
     inscrita na turma de setembro, com o listener de agosto chegando
     primeiro, o some() rodava sobre um mapa vazio, devolvia false, e o
     nível caía para 'member' — escondendo os links do menu e expulsando
     a pessoa de #treinamento com "não disponível para o seu nível de
     acesso". No desktop os listeners chegam todos no mesmo instante e
     a janela é invisível; no 4G ela fica aberta segundos, que é quando
     a pessoa clica. Depois da primeira rodada completa, cada mudança
     volta a valer na hora (finalizar/reabrir/remover turma). */
  function watchEnrolledStatus(email, cb) {
    stopWatchingEnrolledStatus();
    const key = emailKey(email);
    firebase.database().ref('turmas').once('value', function (turmasSnap) {
      var turmaKeys = Object.keys(turmasSnap.val() || {});
      const vals = {};
      const responderam = {};
      var primeiraRodadaCompleta = false;
      turmaKeys.forEach(function (t) {
        const ref = firebase.database().ref('turmas-interesse/' + t + '/' + key);
        const handler = function (snap) {
          vals[t] = snap.val();
          responderam[t] = true;
          if (!primeiraRodadaCompleta) {
            if (Object.keys(responderam).length < turmaKeys.length) return;
            primeiraRodadaCompleta = true;
            marcarInscricaoResolvida();
          }
          cb(turmaKeys.some(function (tt) { return isInscrito(vals[tt]); }));
        };
        ref.on('value', handler);
        _enrolledRefs.push({ ref: ref, handler: handler });
      });
    }, function () { /* sem a lista de turmas não há o que observar */ })
      .catch(function () {});
  }

  function stopWatchingEnrolledStatus() {
    _enrolledRefs.forEach(function (r) { r.ref.off('value', r.handler); });
    _enrolledRefs = [];
  }

  /* Se o nível de acesso não bater com o exigido pela página atual, tira a pessoa
     de lá na hora — cobre tanto mudança em tempo real (removida de uma turma
     enquanto navegava em Conteúdos) quanto a checagem inicial, já que a página
     pode ter sido aberta direto por link/hash (#conteudos, #repositorio etc.)
     antes da sessão terminar de carregar. */
  function enforceCurrentRouteAccess() {
    if (!window.faRouter) return;
    /* Avaliação de Produto/Serviço: só quem se SABE sem acesso sai da rota.
       Esta checagem não depende de inscrição em turma nem de nível. */
    if (_session && isAvaliacaoReady() && window.faRouter.current() === 'avaliacoes' && !podeAvaliacao()) {
      location.hash = '#home';
      if (window.faRouter.showAccessMsg) window.faRouter.showAccessMsg('Você não tem acesso à Avaliação de Produto/Serviço.');
      return;
    }
    /* getAccessLevel() devolve 'enrolled' pra admin — mas isAdmin() só
       responde a verdade depois que a leitura de fa-admins volta. Antes
       disso, um admin que não está inscrito em turma nenhuma parece
       'member' e seria expulso de Conteúdos/Treinamento com um aviso
       que nem é verdade. Espera a lista antes de decidir; quando ela
       chega, esta função roda de novo. */
    if (!_adminsResolvidos) return;
    /* E a sessão também: a lista de admins costuma chegar antes dela, e
       sem sessão o getAccessLevel() responde 'member' pra qualquer um. */
    if (!_session) return;
    /* E a própria inscrição: sem ela resolvida, _accessLevel é 'member'
       por desconhecimento — expulsar aqui é justamente o que derrubava
       quem estava inscrita. Quando resolver, esta função roda de novo. */
    if (!_inscricaoResolvida && !isAdmin(_session.email)) return;
    const page = window.faRouter.current();
    const level = getAccessLevel();
    if (page === 'repositorio' && !level) {
      location.hash = '#home';
      if (window.faRouter.showAccessMsg) {
        window.faRouter.showAccessMsg('Faça login para acessar o Repositório.');
      }
      return;
    }
    if ((page === 'conteudos' || page === 'treinamento') && level !== 'enrolled') {
      location.hash = '#home';
      if (window.faRouter.showAccessMsg) {
        window.faRouter.showAccessMsg('Esta área não está disponível para o seu nível de acesso.');
      }
    }
  }

  /* ---- Verifica se o usuário logado é admin (lê só o próprio registro) ----
     Esta leitura corre em PARALELO à resolução da sessão, e quem não está na
     lista fixa de super-admins só vira admin quando ela termina. Enquanto
     isso, isAdmin() responde false — e isso não pode ser confundido com "não
     é admin": o router usa essa resposta para decidir se expulsa alguém de
     #admin, e chegou a jogar admin de verdade pra #home num F5, reescrevendo
     a URL. Por isso existe isAdminReady(): "já dá pra confiar no false".
     Ao resolver, dispara fa-admin-ready pra quem já decidiu antes poder
     decidir de novo (mesmo padrão de fa-diretor-ready/fa-facilitador-ready). */
  var _adminsResolvidos = false;
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    if (!user) {
      _dbAdmins = [];
      _adminsResolvidos = true;
      return;
    }
    _adminsResolvidos = false;
    firebase.database().ref('fa-admins/' + emailKey(user.email)).once('value', function (snap) {
      const data = snap.val();
      _dbAdmins = data ? [(data.email || user.email).toLowerCase()] : [];
      _adminsResolvidos = true;
      window.dispatchEvent(new CustomEvent('fa-admin-ready'));
      avisarAvaliacaoPronta();
      updateNavState();
      /* Agora que dá pra confiar no isAdmin(), refaz a checagem de rota
         que foi adiada acima: quem é admin fica onde estava, quem não é
         (e não está inscrito) sai daqui. */
      enforceCurrentRouteAccess();
    });
  });
  function isAdminReady() { return _adminsResolvidos; }

  /* ---- Verifica se o usuário logado é diretor (lê só o próprio registro) ----
     Roda em paralelo à checagem de admin, e não bloqueia nada: enquanto não
     resolve, isDiretor() responde false (evento restrito fica invisível até
     confirmar o contrário). Ao resolver, dispara fa-diretor-ready para quem
     já tiver renderizado a página Turmas antes disso re-render. */
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    if (!user) { _dbDiretores = []; return; }
    firebase.database().ref('fa-diretores/' + emailKey(user.email)).once('value', function (snap) {
      const data = snap.val();
      _dbDiretores = data ? [(data.email || user.email).toLowerCase()] : [];
      window.dispatchEvent(new CustomEvent('fa-diretor-ready'));
    });
  });

  /* ---- Verifica se o usuário logado é facilitador (lê só o próprio registro) ----
     Mesmo padrão do diretor acima, e mesma corrida em aberto que já existe
     pro admin: se a pessoa abrir #facilitador direto (F5, link salvo) antes
     desta leitura terminar, router.js não sabe ainda que ela tem acesso e
     manda pra #home — igual já acontecia pra admin cadastrado via painel
     (não os dois fixos), então não é regressão, só o mesmo limite herdado.
     Chama updateNavState() ao resolver, pra revelar o link do menu assim
     que souber que a pessoa é facilitadora, e dispara fa-facilitador-ready
     caso outro código queira reagir no futuro (mesmo padrão de
     fa-diretor-ready, hoje sem nenhum listener próprio). */
  var _facilitadoresResolvidos = false;
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    if (!user) { _dbFacilitadores = []; _facilitadoresResolvidos = true; return; }
    _facilitadoresResolvidos = false;
    firebase.database().ref('fa-facilitadores/' + emailKey(user.email)).once('value', function (snap) {
      const data = snap.val();
      _dbFacilitadores = data ? [(data.email || user.email).toLowerCase()] : [];
      _facilitadoresResolvidos = true;
      window.dispatchEvent(new CustomEvent('fa-facilitador-ready'));
      updateNavState();
    });
  });
  /* Mesmo motivo do isAdminReady: o router precisa distinguir "não é
     facilitador" de "ainda não sei se é". */
  function isFacilitadorReady() { return _facilitadoresResolvidos; }

  /* ---- PAINEL DO PROGRAMA (fa-painel-convidados) ----
     Quem vê #painel: o admin geral e os convidados que o admin inclui na aba "Painel do Programa" do ADMIN. Convidado só
     consulta: não ganha ADMIN nem grava nada (as regras do banco garantem). Lê SÓ o próprio registro — as regras deixam a
     pessoa ler a própria chave, nunca a lista. Três estados, como nos outros perfis: "ainda não sei" (a leitura não voltou)
     nunca expulsa; "não consegui saber" (a leitura falhou) mostra o aviso na página, não vira "sem acesso". */
  /* 20/12/2026 — VÁRIOS PROGRAMAS: convidado do programa principal (fa-painel-convidados) ou de qualquer programa do
     cadastro (programas-dados/<id>/convidados/<eu>, ver programas.js). _programasConvidado guarda DE QUAIS — o Painel só
     mostra esses. Uma leitura que falha só vira "não consegui saber" se nenhuma outra disse que é convidado. */
  var _painelConvidado = false, _painelResolvido = false, _painelFalhou = false, _programasConvidado = [];
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    if (!user) { _painelConvidado = false; _painelFalhou = false; _painelResolvido = true; _programasConvidado = []; return; }
    _painelResolvido = false; _painelFalhou = false;
    var k = emailKey(user.email), db = firebase.database(), falhou = false;
    var le = function (p) { return db.ref(p).once('value').then(function (s) { return !!s.val(); }, function () { falhou = true; return false; }); };
    var principal = le('fa-painel-convidados/' + k).then(function (sim) { return sim ? ['principal'] : []; });
    var outros = db.ref('programas').once('value').then(function (s) {
      var ids = Object.keys(s.val() || {}).filter(function (id) { return id !== 'principal' && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(id); });
      return Promise.all(ids.map(function (id) { return le('programas-dados/' + id + '/convidados/' + k).then(function (sim) { return sim ? [id] : []; }); }));
    }, function () { falhou = true; return []; });
    Promise.all([principal, outros]).then(function (r) {
      _programasConvidado = r[0].concat.apply(r[0], r[1] || []);
      _painelConvidado = _programasConvidado.length > 0;
      _painelFalhou = falhou && !_painelConvidado;
      _painelResolvido = true;
      window.dispatchEvent(new CustomEvent('fa-painel-ready'));
      updateNavState();
    });
  });
  function isPainelReady() { return _painelResolvido; }
  function painelLeituraFalhou() { return _painelFalhou; }
  function programasConvidado() { return _programasConvidado.slice(); }
  function podePainel() { var s = _session; return !!(s && (isAdmin(s.email) || _painelConvidado)); }

  /* ---- ACESSO À AVALIAÇÃO (fa-avaliacao-autorizados) ----
     Lista própria de quem usa a aba AVALIAÇÃO e, opcionalmente, o ADMIN >
     ARQUITETURA. Dois tipos, independentes de qualquer outro acesso do site:
       'avaliacao'             — aba AVALIAÇÃO, nada de ADMIN;
       'avaliacao-arquitetura' — aba AVALIAÇÃO + SOMENTE ADMIN > AVALIAÇÃO E MAPA.
     Quem não está na lista não ganha nada daqui. Admin geral entra em tudo por
     ser admin — não precisa estar na lista. O perfil antigo
     (fa-avaliacao-acessos: consulta/avaliador/gestor) não vale mais para nada
     e nem é lido. Quem manda de verdade são as regras do banco
     (database.rules.json); isto só decide o que mostrar e a rota.

     Mesmo cuidado do isAdmin(): enquanto a leitura do próprio registro não
     volta, podeAvaliacao() responde false por NÃO SABER, e isso nunca pode
     virar expulsão da rota — por isso existe isAvaliacaoReady(). */
  const TIPOS_AVALIACAO = ['avaliacao', 'avaliacao-arquitetura'];
  let _dbAvaliacaoTipo = null;
  let _avaliacaoResolvida = false;
  /* E-mail do LOGIN (Firebase Auth), não de _session: a sessão só é montada
     depois da leitura de fa-users e pode chegar DEPOIS do registro de acesso —
     usar _session aqui fazia o acesso valer "nenhum" nesse intervalo, e a lista
     desistia de carregar para sempre. */
  let _avaliacaoEmail = null;
  /* "Pronto" depende de DUAS leituras (o próprio registro e a lista de admins,
     porque admin geral entra por ser admin) que voltam em ordem qualquer — em
     rede lenta, a segunda chega segundos depois da primeira. Por isso o aviso
     sai de quem terminar por último (aqui e em fa-admin-ready); avisar só numa
     das duas deixava a lista vazia para sempre quando a outra demorava mais. */
  function avisarAvaliacaoPronta() {
    if (_avaliacaoResolvida && _adminsResolvidos) window.dispatchEvent(new CustomEvent('fa-avaliacao-ready'));
  }
  /* Ouvinte AO VIVO do próprio registro (antes era uma leitura única): quando a
     administradora concede, troca ou remove o acesso, a tela da pessoa muda na
     hora — sem recarregar —, igual às regras do banco, que já valiam na hora.
     Cada mudança refaz o menu, reconfere a rota atual e avisa de novo
     'fa-avaliacao-ready' (quem escuta redesenha com o acesso novo). Na troca de
     pessoa, o ouvinte da anterior é desligado antes de ligar o da nova. */
  let _refAvaliacao = null, _cbAvaliacao = null;
  function desligarOuvinteAvaliacao() {
    if (_refAvaliacao && _cbAvaliacao) { try { _refAvaliacao.off('value', _cbAvaliacao); } catch (e) { /* já cancelado pelo banco */ } }
    _refAvaliacao = null; _cbAvaliacao = null;
  }
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    desligarOuvinteAvaliacao();
    if (!user) {
      _avaliacaoEmail = null;
      _dbAvaliacaoTipo = null; _avaliacaoResolvida = true;
      updateNavState();
      avisarAvaliacaoPronta();
      return;
    }
    _avaliacaoResolvida = false;
    _avaliacaoEmail = user.email;
    const ref = firebase.database().ref('fa-avaliacao-autorizados/' + emailKey(user.email));
    const emailDoOuvinte = user.email;
    _refAvaliacao = ref;
    _cbAvaliacao = ref.on('value', function (snap) {
      if (_avaliacaoEmail !== emailDoOuvinte) return; /* resposta atrasada de quem já saiu */
      const data = snap.val();
      _dbAvaliacaoTipo = data && TIPOS_AVALIACAO.indexOf(data.tipo) !== -1 ? data.tipo : null;
      _avaliacaoResolvida = true;
      avisarAvaliacaoPronta();
      updateNavState();
      enforceCurrentRouteAccess();
    }, function () {
      /* Sem resposta do banco, "não sei" continua sendo "não sei": não marca
         como resolvido, para nunca expulsar quem pode ter acesso. */
    });
  });
  /* Tipo registrado na lista nova ('avaliacao' | 'avaliacao-arquitetura') ou null.
     Não inclui o admin geral — ele entra por ser admin (ver podeAvaliacao). */
  function getAvaliacaoTipo() { return _avaliacaoEmail ? _dbAvaliacaoTipo : null; }
  /* Aba AVALIAÇÃO: admin geral ou qualquer autorizado. */
  function podeAvaliacao() {
    if (!_avaliacaoEmail) return false;
    return isAdmin(_avaliacaoEmail) || getAvaliacaoTipo() !== null;
  }
  /* ADMIN > AVALIAÇÃO E MAPA: admin geral ou 'avaliacao-arquitetura'. */
  function podeArquitetura() {
    if (!_avaliacaoEmail) return false;
    return isAdmin(_avaliacaoEmail) || getAvaliacaoTipo() === 'avaliacao-arquitetura';
  }
  /* Entra no #admin SÓ para a Arquitetura: tem o tipo, mas não é admin geral. */
  function isAdminRestrito() {
    return !!_avaliacaoEmail && !isAdmin(_avaliacaoEmail) && getAvaliacaoTipo() === 'avaliacao-arquitetura';
  }
  /* "Já dá pra confiar no 'não'?" — precisa do próprio registro E da lista de
     admins (admin geral entra por ser admin). */
  function isAvaliacaoReady() { return _avaliacaoResolvida && _adminsResolvidos; }

  /* ---- Login aceito, perfil que não chega ----
     A senha é conferida pelo Firebase Auth; o perfil (fa-users) e as inscrições vêm do BANCO, outra conexão. Quando o
     banco não responde (rede da sala/proxy cortando a conexão contínua, 4G ruim), o login "dá certo" e a página continua
     em "Entrar", sem o ADMIN, sem dizer nada — aconteceu em 23/10/2026. Passado o prazo, aparece um aviso visível; ele
     some sozinho quando o perfil chega. NÃO decide acesso nenhum ("ainda não sei" ≠ "não tem acesso", PR #111): só fala.
     Na carga da página quem fala é o #bootStatus (o aviso fica escondido junto com o resto pela "aguardando-auth"). */
  var PRAZO_PERFIL_MS = 12000, _avisoPerfilTimer = null;
  function avisoPerfil(mostrar) {
    var el = document.getElementById('avisoConexaoPerfil');
    if (!mostrar) { if (el) el.remove(); return; }
    if (el) return;
    el = document.createElement('div');
    el.id = 'avisoConexaoPerfil';
    el.setAttribute('role', 'alert');
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));z-index:10050;max-width:560px;margin:0 auto;' +
      'padding:14px 16px;border-radius:10px;background:var(--panel-2,#111c33);border:1px solid var(--accent,#f5c518);color:var(--ink,#e8eefc);font-size:.9rem;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.45)';
    el.innerHTML = '<strong style="display:block;color:var(--accent,#f5c518);margin-bottom:4px">Login feito, mas seu perfil ainda não carregou</strong>' +
      'A conexão com o banco de dados não está respondendo. Aguarde mais um pouco; se não mudar, recarregue a página — e, se continuar, tente outra rede (por exemplo, o 4G do celular).';
    document.body.appendChild(el);
  }
  function esperarPerfil() { clearTimeout(_avisoPerfilTimer); _avisoPerfilTimer = setTimeout(function () { avisoPerfil(true); }, PRAZO_PERFIL_MS); }
  /* geração do login: a resposta atrasada de um login ANTERIOR (sair e entrar de novo antes de ela chegar) não pode
     apagar o aviso do login atual — só a resposta da geração corrente encerra a espera */
  var _geracaoPerfil = 0;
  function perfilResolvido(geracao) {
    if (geracao !== undefined && geracao !== _geracaoPerfil) return;
    clearTimeout(_avisoPerfilTimer); _avisoPerfilTimer = null; avisoPerfil(false);
  }

  /* ---- E-mail confirmado: anotação no cadastro ----
     Quem confirma o e-mail é o Firebase Auth (user.emailVerified + o token); o painel do admin não lê o Auth de outras
     pessoas no plano gratuito, então o site ANOTA no próprio cadastro, uma vez: emailConfirmado + emailConfirmadoEm
     (horário do servidor = quando o SITE registrou, não o clique no link). As regras do banco só aceitam a anotação com o
     token dizendo email_verified, no cadastro do próprio e-mail, e não deixam apagar nem mudar depois. É só informação:
     não muda acesso nenhum (o login continua decidindo pelo Auth e por adminApproved). Não bloqueia a entrada; se falhar,
     tenta de novo no próximo acesso. Sem cadastro no banco, não cria um. Bloqueada: não anota. */
  function anotarEmailConfirmado(user, profile, existe) {
    if (!existe || !user.emailVerified || profile.emailConfirmado === true || profile.blocked) return;
    if (String(profile.email || '').toLowerCase() !== String(user.email || '').toLowerCase()) return;
    /* Token novo: quem acabou de clicar no link pode ter um token antigo ainda sem email_verified. */
    Promise.resolve(typeof user.getIdToken === 'function' ? user.getIdToken(true) : null)
      .then(function () {
        return firebase.database().ref('fa-users/' + emailKey(user.email)).update({
          emailConfirmado: true,
          emailConfirmadoEm: firebase.database.ServerValue.TIMESTAMP
        });
      })
      .catch(function (err) { console.warn('[auth] confirmação do e-mail não anotada:', (err && (err.code || err.message)) || err); });
  }

  /* ---- Firebase Auth — fonte de verdade de sessão ----
     aplicarAcesso decide o que a pessoa conectada vê. Roda a cada troca de usuário do Auth e de novo quando o estado
     muda sem troca de usuário: depois de "Completar cadastro" (a pessoa passa pelas MESMAS verificações de sempre) e
     depois de uma criação de conta pelo admin que perdeu a sessão no meio. */
  function aplicarAcesso(user) {
    if (user) {
      var geracao = ++_geracaoPerfil;
      esperarPerfil();
      /* Esta leitura não tinha tratamento de erro: se o banco não responde
         (rede bloqueando o domínio, proxy, 4G ruim), o callback nunca é
         chamado, fa-auth-ready nunca dispara e a pessoa fica presa numa
         tela preta. Sem o perfil não dá para revelar o site com segurança,
         mas dá para dizer o que aconteceu em vez de não dizer nada. */
      firebase.database().ref('fa-users/' + emailKey(user.email)).once('value', function (snap) {
        const profile = snap.val() || {};

        /* Conta bloqueada pelo admin → desloga e avisa */
        if (profile.blocked) {
          perfilResolvido(geracao);
          _session = null;
          _accessLevel = 'member';
          stopWatchingEnrolledStatus();
          updateNavState();
          firebase.auth().signOut().catch(function () {});
          window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: { blocked: true } }));
          _authReady = true;
          window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: null }));
          return;
        }

        /* Login sem cadastro — só quando a leitura RESPONDEU que o cadastro não existe (demora e erro de leitura
           seguem pelos caminhos de sempre: "ainda não sei" nunca vira "não tem cadastro"). Antes, sem cadastro não
           havia bloqueio nem exigência de confirmação, e a pessoa entrava no site sem aparecer no painel. Agora:
           - e-mail fora da Previ: sai;
           - e-mail não confirmado no Auth: painel de verificação (reenviar o link), fora dos módulos;
           - e-mail @previ.com.br confirmado: só "Completar cadastro" (completarCadastro), que grava os campos do
             cadastro público e passa de novo por aqui, pelas verificações normais. */
        if (!snap.exists()) {
          perfilResolvido(geracao);
          _session = null;
          _accessLevel = 'member';
          stopWatchingEnrolledStatus();
          updateNavState();
          if (!isPrevi(user.email)) { firebase.auth().signOut().catch(function () {}); return; }
          window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: user.emailVerified
            ? { semCadastro: true, email: user.email } : { unverified: true, email: user.email } }));
          _authReady = true;
          window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: null }));
          return;
        }

        anotarEmailConfirmado(user, profile, snap.exists());

        /* Só exige verificação de e-mail em contas novas que têm a flag emailVerificationRequired
           (contas antigas não têm essa flag e entram normalmente; adminApproved também isenta) */
        if (!user.emailVerified && profile.emailVerificationRequired && !profile.adminApproved) {
          perfilResolvido(geracao);
          _session = null;
          _accessLevel = 'member';
          stopWatchingEnrolledStatus();
          updateNavState();
          window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: { unverified: true, email: user.email } }));
          _authReady = true;
          window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: null }));
          return;
        }

        _session = { email: user.email, name: profile.name || user.email, area: profile.area || '' };
        try { localStorage.setItem('fa-player', JSON.stringify({ name: _session.name, area: _session.area, turma: '' })); } catch (e) {}
        _accessLevel = 'member';
        checkEnrolledStatus(user.email, function (enrolled) {
          perfilResolvido(geracao);
          if (enrolled) _accessLevel = 'enrolled';
          updateNavState();
          enforceCurrentRouteAccess();
          /* fa-auth-ready só dispara depois que a sessão e o nível de acesso já estão
             definidos — evita o modal de login piscando para usuários já logados */
          _authReady = true;
          window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: _session }));
          if (window.faLoadProgress) {
            window.faLoadProgress(_session.email, function () {
              window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: _session }));
            });
          } else {
            window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: _session }));
          }
          watchEnrolledStatus(user.email, function (enrolledNow) {
            const newLevel = enrolledNow ? 'enrolled' : 'member';
            if (newLevel === _accessLevel) return;
            _accessLevel = newLevel;
            updateNavState();
            enforceCurrentRouteAccess();
          });
        });
      }, function (err) {
        /* Falha ao ler o perfil: libera a espera avisando, em vez de
           deixar a tela preta para sempre. */
        console.error('[auth] falha ao ler perfil', err);
        perfilResolvido(geracao);
        _session = null;
        _accessLevel = 'member';
        _authReady = true;
        window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: null }));
      });
    } else {
      _geracaoPerfil++;
      perfilResolvido();
      _session = null;
      _accessLevel = 'member';
      stopWatchingEnrolledStatus();
      try { localStorage.removeItem('fa-player'); } catch (e) {}
      updateNavState();
      enforceCurrentRouteAccess();
      if (_authReady) {
        window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: null }));
      }
      _authReady = true;
      window.dispatchEvent(new CustomEvent('fa-auth-ready', { detail: null }));
    }
  }
  firebase.auth().onAuthStateChanged(function (user) {
    if (_criandoConta) return;
    aplicarAcesso(user);
  });

  /* ---- Store com escopo por usuário ---- */
  function _storePrefix() {
    return _session && _session.email ? 'fa-u-' + emailKey(_session.email) + '-' : '';
  }
  const _GAME_KEYS = ['fa-game-v2', 'fa-missions-xp', 'fa-kyber-done', 'fa-kyber-xp',
                    'fa-patente-revealed', 'fa-patente-publicada', 'fa-content-read', 'fa-content-xp', 'fa-repo-xp',
                    'kyber-game-v1', 'kyber-ranking-v1'];
  window.faStore = {
    getItem: function (k) {
      try {
        const pre = _storePrefix();
        if (!pre) return localStorage.getItem(k);
        let val = localStorage.getItem(pre + k);
        if (val === null && _GAME_KEYS.indexOf(k) !== -1) {
          const old = localStorage.getItem(k);
          if (old !== null) { localStorage.setItem(pre + k, old); return old; }
        }
        return val;
      } catch (e) { return null; }
    },
    setItem:    function (k, v) { try { localStorage.setItem(_storePrefix() + k, v); } catch (e) {} },
    removeItem: function (k)    { try { localStorage.removeItem(_storePrefix() + k); } catch (e) {} }
  };

  /* ---- Cadastro ---- */
  function register(data, cb) {
    const email = (data.email || '').trim().toLowerCase();
    const pwd   = (data.password || '');
    const name  = window.faTurmasUtil.nomePessoa(data.name);
    const area  = (data.area || '').trim();

    if (!isPrevi(email)) return cb({ error: 'Use seu e-mail @previ.com.br.' });
    if (!/^\d{8,}$/.test(pwd)) return cb({ error: 'Senha deve conter apenas números e ter mínimo 8 dígitos.' });
    if (!name)           return cb({ error: 'Nome completo obrigatório.' });
    if (!area)           return cb({ error: 'Área/Setor obrigatório.' });

    firebase.auth().createUserWithEmailAndPassword(email, pwd)
      .then(function () {
        return firebase.database().ref('fa-users/' + emailKey(email)).set({
          email: email, name: name, area: area,
          optinTurmas: !!data.optinTurmas,
          emailVerificationRequired: true,
          createdAt: new Date().toISOString()
        });
      })
      .then(function () {
        /* Envia e-mail de verificação e desloga — acesso só após confirmar. A conta já existe mesmo se o envio
           falhar: o resultado do envio vai para a tela (emailEnviado), que nunca diz "enviamos" sem ter enviado. */
        const u = firebase.auth().currentUser;
        let envio = { ok: false, code: 'sem-usuario' };
        return (u ? enviarVerificacao(u) : Promise.reject({ code: 'sem-usuario' }))
          .then(function () { envio = { ok: true, code: '' }; },
                function (err) { envio = { ok: false, code: (err && err.code) || '' }; avisoEnvioVerificacao(envio.code); })
          .then(function () { return firebase.auth().signOut(); })
          .then(function () { cb({ success: true, needsVerification: true, emailEnviado: envio.ok, code: envio.code }); });
      })
      .catch(function (err) {
        let msg = 'Erro ao cadastrar. Tente novamente.';
        if (err.code === 'auth/email-already-in-use') msg = 'E-mail já cadastrado. Faça login.';
        if (err.code === 'auth/weak-password')        msg = 'Senha deve ter mínimo 6 caracteres.';
        if (err.code === 'auth/invalid-email')        msg = 'E-mail inválido.';
        cb({ error: msg });
      });
  }

  /* ---- Criar conta pelo admin (sem verificação de e-mail) ---- */
  /* Corrige o e-mail de LOGIN de uma conta criada pelo painel.
     Só é possível porque o painel conhece a senha dessas contas: ele mesmo as
     criou com a padrão 12345678. Conta feita pela própria pessoa tem senha que
     só ela sabe, e por isso admin.js nem oferece a opção (podeCorrigirEmail).
     Se a pessoa JÁ entrou e trocou a senha, o login abaixo falha — e falhar
     aqui é o certo: significa que a conta é dela agora, não do painel.

     Mesmo mecanismo do criarContaPorAdmin: entra na conta alvo, faz a troca,
     sai e volta para a sessão da admin. _criandoConta faz os onAuthStateChanged
     ignorarem esse vai-e-vem, senão o painel pisca pro login no meio. */
  function corrigirEmailPorAdmin(data, adminPwd, cb) {
    const emailAntigo = (data.emailAntigo || '').trim().toLowerCase();
    const emailNovo   = (data.emailNovo   || '').trim().toLowerCase();
    const adminSess   = _session;

    if (!isPrevi(emailNovo))            return cb({ error: 'Use e-mail @previ.com.br.' });
    if (emailNovo === emailAntigo)      return cb({ error: 'O e-mail novo é igual ao atual.' });
    if (!adminPwd)                      return cb({ error: 'Confirme sua senha de admin.' });
    if (!adminSess)                     return cb({ error: 'Sessão admin não encontrada.' });
    if (emailAntigo === adminSess.email) {
      return cb({ error: 'Não dá para corrigir o seu próprio e-mail por aqui — você perderia a sessão no meio da troca.' });
    }

    /* Volta para a sessão da admin aconteça o que acontecer. Sem isto, uma
       falha no meio deixaria o painel logado como OUTRA pessoa. */
    function voltarParaAdmin() {
      return firebase.auth().signOut()
        .then(function () { return firebase.auth().signInWithEmailAndPassword(adminSess.email, adminPwd); });
    }

    _criandoConta = true;
    firebase.auth().signInWithEmailAndPassword(emailAntigo, '12345678')
      .then(function (cred) { return cred.user.updateEmail(emailNovo); })
      .then(function () {
        return voltarParaAdmin().then(function () { _criandoConta = false; cb({ success: true }); });
      })
      .catch(function (err) {
        let msg = 'Não consegui corrigir o e-mail. Nada foi alterado.';
        if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
          msg = 'A senha desta conta não é mais a padrão (12345678) — a pessoa já entrou e trocou.\n\n' +
                'Por isso o e-mail não pode ser corrigido por aqui. Crie a conta com o e-mail certo em ' +
                '"+ Criar conta para colaboradora" e bloqueie esta.';
        }
        if (err.code === 'auth/email-already-in-use') msg = 'Já existe uma conta com esse e-mail.';
        if (err.code === 'auth/user-not-found')       msg = 'Não existe conta de login com o e-mail antigo.';
        if (err.code === 'auth/requires-recent-login') msg = 'O Firebase pediu login recente. Tente de novo.';
        /* A sessão da admin precisa voltar mesmo no erro. */
        return voltarParaAdmin()
          .catch(function () {})
          .then(function () { _criandoConta = false; cb({ error: msg }); });
      });
  }

  /* Grava um cadastro NOVO em fa-users — nunca sobrescreve: se a chave já existe, nada muda e a promessa recusa com
     'fa/cadastro-ja-existe'. Transação para valer também quando duas gravações correm ao mesmo tempo. */
  function gravarCadastroNovo(email, cadastro) {
    return new Promise(function (ok, falha) {
      firebase.database().ref('fa-users/' + emailKey(email)).transaction(function (atual) {
        return atual === null ? cadastro : undefined;
      }, function (err, gravou) {
        if (err) falha(err);
        else if (!gravou) falha({ code: 'fa/cadastro-ja-existe' });
        else ok();
      });
    });
  }

  /* ---- Conta criada pelo admin ----
     Ordem (segurança de fa-users): os campos administrativos (adminApproved, createdByAdmin) só são gravados com a
     sessão do ADMIN. Antes, o cadastro era gravado logo depois de criar o login, ainda conectado como a conta nova —
     ou seja, a própria conta nova se dava adminApproved, exatamente a gravação que as regras endurecidas recusam.
       1. reautentica o admin ANTES de criar qualquer coisa (senha errada → nada é criado);
       2. cria o login da conta nova (o Auth passa a ela);
       3. sai e volta para o admin, e confere que a sessão restaurada é mesmo a dele;
       4. grava o cadastro como admin, só se ainda não existir.
     Nenhuma etapa é repetida sozinha. Se o login foi criado e o cadastro não (criação parcial), a mensagem diz isso; a
     conta incompleta não é liberada por aqui (o login pode não ter sido feito pelo painel): a pessoa entra, confirma o
     e-mail e completa o cadastro. */
  var MSG_CRIACAO_INCOMPLETA = ' A conta ficou INCOMPLETA: existe o login, mas não o cadastro. Não tente criá-la de ' +
    'novo: a pessoa entra com o e-mail e a senha padrão (12345678), confirma o e-mail pelo link e completa o cadastro.';
  function criarContaPorAdmin(data, adminPwd, cb) {
    const email     = (data.email || '').trim().toLowerCase();
    const name      = window.faTurmasUtil.nomePessoa(data.name);
    const area      = (data.area  || '').trim();
    const adminSess = _session;

    if (!isPrevi(email)) return cb({ error: 'Use e-mail @previ.com.br.' });
    if (!name)           return cb({ error: 'Nome completo obrigatório.' });
    if (!area)           return cb({ error: 'Área/Setor obrigatório.' });
    if (!adminPwd)       return cb({ error: 'Confirme sua senha de admin.' });
    if (!adminSess)      return cb({ error: 'Sessão admin não encontrada.' });
    const adminEmail = String(adminSess.email || '').toLowerCase();
    const adminUser  = firebase.auth().currentUser;
    if (!adminUser || String(adminUser.email || '').toLowerCase() !== adminEmail) {
      return cb({ error: 'Sua sessão de admin não está ativa. Recarregue a página e entre de novo. Nada foi criado.' });
    }
    if (!firebase.auth.EmailAuthProvider || typeof adminUser.reauthenticateWithCredential !== 'function') {
      return cb({ error: 'Não foi possível confirmar sua senha agora. Nada foi criado.' });
    }

    var etapa = 'reautenticar';
    adminUser.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(adminEmail, adminPwd))
      .then(function () {
        etapa = 'criar';
        _criandoConta = true;
        return firebase.auth().createUserWithEmailAndPassword(email, '12345678');
      })
      .then(function () {
        etapa = 'voltar';
        return firebase.auth().signOut();
      })
      .then(function () { return firebase.auth().signInWithEmailAndPassword(adminEmail, adminPwd); })
      .then(function () {
        const atual = firebase.auth().currentUser;
        if (!atual || String(atual.email || '').toLowerCase() !== adminEmail) throw { code: 'fa/sessao-nao-restaurada' };
        etapa = 'gravar';
        return gravarCadastroNovo(email, {
          email: email, name: name, area: area,
          adminApproved: true,
          createdByAdmin: adminSess.email,
          createdAt: new Date().toISOString()
        });
      })
      .then(function () { _criandoConta = false; cb({ success: true }); })
      .catch(function (err) {
        const code = (err && err.code) || '';
        if (etapa === 'reautenticar') {
          cb({ error: (code === 'auth/too-many-requests' ? 'Muitas tentativas. Aguarde e tente de novo.'
            : /wrong-password|invalid-credential|invalid-login-credentials|user-mismatch/.test(code) ? 'Senha de admin incorreta.'
            : 'Não foi possível confirmar sua senha agora.') + ' Nada foi criado.' });
          return;
        }
        if (etapa === 'criar') {
          _criandoConta = false;
          if (code !== 'auth/email-already-in-use') { cb({ error: 'Erro ao criar a conta. Nada foi criado.' }); return; }
          /* O login já existe. Com cadastro, é o caso de sempre; sem cadastro, é uma criação incompleta (ou um login
             feito fora do site) — não se libera por aqui. */
          firebase.database().ref('fa-users/' + emailKey(email)).once('value', function (snap) {
            cb({ error: snap.exists() ? 'E-mail já cadastrado.'
              : 'Já existe um login com este e-mail, mas sem cadastro no site. Por segurança, ele não é liberado por ' +
                'aqui: a pessoa entra com o e-mail e a senha dela, confirma o e-mail pelo link e completa o cadastro.' });
          }, function () { cb({ error: 'E-mail já tem login. Não consegui conferir o cadastro agora. Nada foi criado.' }); });
          return;
        }
        if (etapa === 'gravar') {
          _criandoConta = false;
          cb({ error: (code === 'fa/cadastro-ja-existe'
            ? 'O login foi criado, mas já existia um cadastro com este e-mail: nada foi sobrescrito.'
            : 'O login foi criado, mas o cadastro NÃO foi gravado (' + (code || 'falha na gravação') + ').') +
            (code === 'fa/cadastro-ja-existe' ? '' : MSG_CRIACAO_INCOMPLETA) });
          return;
        }
        /* etapa 'voltar': o login novo existe, o cadastro não, e a sessão do admin não voltou. Encerra o que estiver
           conectado (pode ser a conta nova) e devolve o site ao estado real — tela de login —, com o aviso nela. */
        _criandoConta = false;
        const texto = 'O login de ' + email + ' foi criado, mas não consegui voltar à sua sessão de admin e o cadastro ' +
          'NÃO foi gravado.' + MSG_CRIACAO_INCOMPLETA + ' Entre de novo no site.';
        firebase.auth().signOut().catch(function () {}).then(function () {
          avisoNoLogin('authCriacaoIncompleta', 'Criação de conta incompleta', texto);
          aplicarAcesso(firebase.auth().currentUser);
          cb({ error: texto, sessaoEncerrada: true });
        });
      });
  }

  /* Aviso no topo do modal de login (mesmo estilo do "Entre novamente" do router) — para o que precisa ser lido
     depois que a sessão terminou. */
  function avisoNoLogin(id, titulo, texto) {
    const modal = document.getElementById('authModal');
    if (!modal || document.getElementById(id)) return;
    const nota = document.createElement('div');
    nota.id = id;
    nota.className = 'auth-sem-conexao';
    nota.setAttribute('role', 'alert');
    const forte = document.createElement('strong');
    forte.textContent = titulo;
    nota.appendChild(forte);
    nota.appendChild(document.createTextNode(texto));
    const caixa = modal.querySelector('.modal-box') || modal;
    caixa.insertBefore(nota, caixa.firstChild);
  }

  /* ---- Completar cadastro ----
     Para quem tem login (@previ.com.br, e-mail CONFIRMADO no Auth) e não tem cadastro: grava só os campos do cadastro
     público — os mesmos de register(), com emailVerificationRequired — na chave do próprio e-mail, sem sobrescrever
     nada. Depois passa por aplicarAcesso, as verificações normais. */
  function completarCadastro(data, cb) {
    const user = firebase.auth().currentUser;
    if (!user) return cb({ error: 'Sua sessão terminou. Entre de novo.' });
    const email = String(user.email || '').toLowerCase();
    const name  = window.faTurmasUtil.nomePessoa(data.name);
    const area  = (data.area || '').trim();
    if (!isPrevi(email)) return cb({ error: 'Use seu e-mail corporativo @previ.com.br.' });
    if (!name)           return cb({ error: 'Nome completo obrigatório.' });
    if (!area)           return cb({ error: 'Área/Setor obrigatório.' });

    /* emailVerified atualizado (quem acabou de clicar no link pode estar com o estado antigo) */
    Promise.resolve(typeof user.reload === 'function' ? user.reload() : null)
      .then(function () {
        const u = firebase.auth().currentUser;
        if (!u || String(u.email || '').toLowerCase() !== email) throw { code: 'fa/sessao-trocou' };
        if (!u.emailVerified) throw { code: 'fa/nao-verificado' };
        return gravarCadastroNovo(email, {
          email: email, name: name, area: area,
          optinTurmas: !!data.optinTurmas,
          emailVerificationRequired: true,
          createdAt: new Date().toISOString()
        });
      })
      .then(function () { cb({ success: true }); aplicarAcesso(firebase.auth().currentUser); })
      .catch(function (err) {
        const code = (err && err.code) || '';
        /* o cadastro apareceu nesse meio-tempo: valem as verificações normais, sem gravar nada */
        if (code === 'fa/cadastro-ja-existe' || code === 'fa/nao-verificado' || code === 'fa/sessao-trocou') {
          cb(code === 'fa/nao-verificado' ? { error: 'Seu e-mail ainda não está confirmado.' } : { success: true });
          aplicarAcesso(firebase.auth().currentUser);
          return;
        }
        cb({ error: 'Não foi possível salvar agora. Verifique a conexão e tente de novo.' });
      });
  }
  function prepararPainelCompletar(email) {
    const dest = document.getElementById('completarEmail');
    if (dest) dest.textContent = email || '';
    const err = document.getElementById('completarErr');
    if (err) { err.textContent = ''; err.hidden = true; }
  }

  /* ---- E-mail de verificação (cadastro e reenvio) ----
     Mesmo idioma e mesmo endereço de volta da redefinição (pt-BR, VOLTA_SITE — o institucional, de onde quer que o
     pedido parta). Se o Firebase recusar o endereço de volta, o envio FALHA com o código (nunca sai sem ele em
     silêncio). Sem resposta em PRAZO_RESET_MS → falha (a tela nunca fica em "Aguarde…"). */
  function enviarVerificacao(u) {
    try { firebase.auth().languageCode = IDIOMA_EMAIL_SENHA; } catch (e) { /* idioma é só preferência do e-mail */ }
    var envio;
    try { envio = Promise.resolve(u.sendEmailVerification({ url: VOLTA_SITE })); } catch (e) { envio = Promise.reject(e); }
    return new Promise(function (ok, falha) {
      var prazo = setTimeout(function () { falha({ code: 'sem-resposta' }); }, PRAZO_RESET_MS);
      envio.then(function () { clearTimeout(prazo); ok(); }, function (err) { clearTimeout(prazo); falha(err); });
    });
  }
  function avisoEnvioVerificacao(code) {
    try { console.warn('[faAuth] e-mail de verificação não enviado:', code || 'sem código'); } catch (e) { /* sem console */ }
  }
  function mensagemErroVerificacao(code) {
    if (code === 'sem-resposta') return 'O servidor não respondeu a tempo. Verifique a rede e tente de novo.';
    return mensagemErroReset(code);
  }

  /* ---- Reenviar e-mail de verificação ---- */
  function resendVerification(cb) {
    const u = firebase.auth().currentUser;
    if (!u) return cb({ error: 'Para reenviar, volte para o login e entre com seu e-mail e senha.', code: 'sem-usuario' });
    enviarVerificacao(u).then(function () { cb({ success: true }); }, function (err) {
      const code = (err && err.code) || '';
      avisoEnvioVerificacao(code);
      cb({ error: mensagemErroVerificacao(code), code: code });
    });
  }

  /* ---- Painel "Confirme seu e-mail" ----
     Três situações, e o painel diz a verdade sobre cada uma (situacao):
       'enviado'  — acabou de se cadastrar e o e-mail saiu; a pessoa NÃO está conectada (o cadastro desloga),
                    então não há botão de reenviar: o caminho é entrar de novo;
       'falhou'   — conta criada, mas o envio falhou; mesma orientação, sem dizer "enviamos";
       'pendente' — entrou com conta ainda não confirmada; está conectada, então o botão de reenviar funciona.
                    Texto neutro: não sabemos se o envio anterior deu certo (pode ter falhado no cadastro).
     O router chama este mesmo painel no login (mostrarVerificacaoEmail). */
  function prepararPainelVerificacao(email, situacao, code) {
    var vp = document.getElementById('auth-verificacao');
    if (!vp) return;
    var conectado = situacao === 'pendente' && !!firebase.auth().currentUser;
    function txt(id, t) { var el = document.getElementById(id); if (el) el.textContent = t; }
    /* no botão, style.display também: o display do .btn venceria o atributo hidden e ele ficaria à vista */
    function mostra(id, sim) {
      var el = document.getElementById(id); if (!el) return;
      el.hidden = !sim;
      if (el.tagName === 'BUTTON') el.style.display = sim ? '' : 'none';
    }
    var dest = vp.querySelector('.verificacao-email-destino');
    if (dest) dest.textContent = email || '';
    var pendente = situacao === 'pendente';
    txt('verificacaoSituacao', situacao === 'falhou' ? 'Sua conta foi criada para:'
      : pendente ? 'Seu endereço de e-mail ainda não foi confirmado:'
      : 'Enviamos um link de confirmação para:');
    txt('verificacaoPendente', 'Para concluir o cadastro, utilize o link de verificação recebido por e-mail' +
      (conectado ? ' ou clique em “Reenviar e-mail”.' : '.') +
      ' Os e-mails vêm de ' + REMETENTE_RESET + '; confira também a quarentena e o lixo eletrônico do Outlook.');
    mostra('verificacaoPendente', pendente);
    mostra('verificacaoInstrucao', situacao === 'enviado');
    mostra('verificacaoQuarentena', situacao === 'enviado');
    mostra('verificacaoComoReenviar', !conectado);
    mostra('reenviarVerificacao', conectado);
    ['verificacaoErr', 'verificacaoOk'].forEach(function (id) { txt(id, ''); mostra(id, false); });
    if (situacao === 'falhou') {
      txt('verificacaoErr', 'Não conseguimos enviar o e-mail de confirmação agora' + (code ? ' (código: ' + code + ')' : '') + '.' +
        (MSG_ERRO_RESET[code] === MSG_RETORNO_RECUSADO ? ' É um problema de configuração do site: avise a coordenação do Força Ágil.' : ''));
      mostra('verificacaoErr', true);
    }
  }

  /* ---- Login ---- */
  function login(email, pwd, cb) {
    email = (email || '').trim().toLowerCase();
    if (!isPrevi(email)) return cb({ error: 'Use seu e-mail @previ.com.br.' });

    firebase.auth().signInWithEmailAndPassword(email, pwd)
      .then(function () { cb({ success: true }); })
      .catch(function (err) {
        let msg = 'E-mail ou senha inválidos.';
        if (err.code === 'auth/too-many-requests') msg = 'Muitas tentativas. Tente novamente mais tarde.';
        cb({ error: msg });
      });
  }

  /* ---- Logout ---- */
  function logout() {
    _session = null;
    if (_limparFormsAuth) _limparFormsAuth('tudo');
    updateNavState();
    firebase.auth().signOut().then(function () {
      window.dispatchEvent(new CustomEvent('fa-auth-change', { detail: null }));
      if (window.faRouter) window.faRouter.navigate('home');
    });
  }

  /* ---- Redefinição de senha ----
     O Firebase envia um LINK para a própria pessoa criar a senha nova (nunca senha temporária). A proteção contra
     enumeração do projeto está ligada: a resposta é a mesma para conta existente e inexistente, e a tela também nunca
     distingue — "ok" quer dizer "pedido aceito", não "e-mail entregue". Falhas mostram a causa (rede, excesso de
     tentativas, e-mail inválido) e o código; no console vai só o código, nunca o e-mail. Usada pelo login
     ("Esqueci minha senha") e pelo ADMIN ("Enviar link de nova senha"). */
  /* VOLTA_SITE: para onde o botão "Continuar" da página do Firebase leva depois de confirmar o e-mail ou criar a
     senha — o endereço institucional, autorizado no Authentication (homologado em 27/10/2026), de onde quer que o
     pedido parta (institucional, kyber-agil.web.app, prévia ou teste local). Só o retorno muda: o link do e-mail
     continua sendo processado pelo Firebase (kyber-agil.firebaseapp.com), e os endereços técnicos seguem autorizados
     — links já enviados com o retorno antigo continuam valendo. */
  var IDIOMA_EMAIL_SENHA = 'pt-BR', PRAZO_RESET_MS = 20000, VOLTA_SITE = 'https://forca-agil.previ.com.br/';
  var REMETENTE_RESET = 'noreply@kyber-agil.firebaseapp.com';
  /* endereço de volta recusado pelo Firebase = configuração, não algo que a pessoa resolva tentando de novo */
  var MSG_RETORNO_RECUSADO = 'Não foi possível enviar o e-mail por um problema de configuração do site. Avise a coordenação do Força Ágil.';
  var MSG_ERRO_RESET = {
    'auth/network-request-failed': 'Sem conexão com o servidor. Verifique a rede e tente de novo.',
    'auth/too-many-requests': 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/missing-email': 'E-mail inválido.',
    'auth/unauthorized-continue-uri': MSG_RETORNO_RECUSADO,
    'auth/invalid-continue-uri': MSG_RETORNO_RECUSADO,
    'auth/missing-continue-uri': MSG_RETORNO_RECUSADO
  };
  function mensagemErroReset(code) {
    if (MSG_ERRO_RESET[code] === MSG_RETORNO_RECUSADO) return MSG_RETORNO_RECUSADO + ' (código: ' + code + ')';
    return MSG_ERRO_RESET[code] || ('Não foi possível enviar agora. Tente de novo.' + (code ? ' (código: ' + code + ')' : ''));
  }
  function sendPasswordReset(email, cb) {
    email = (email || '').trim().toLowerCase();
    if (!isPrevi(email)) return cb({ error: 'Use seu e-mail @previ.com.br.' });
    var auth = firebase.auth(), terminou = false;
    try { auth.languageCode = IDIOMA_EMAIL_SENHA; } catch (e) { /* idioma é só preferência do e-mail */ }
    function fim(r) { if (terminou) return; terminou = true; clearTimeout(prazo); cb(r); }
    var prazo = setTimeout(function () { fim({ error: 'O servidor não respondeu a tempo. Verifique a rede e tente de novo.', code: 'sem-resposta' }); }, PRAZO_RESET_MS);
    var p;
    try { p = auth.sendPasswordResetEmail(email, { url: VOLTA_SITE }); }
    catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () { fim({ success: true }); }, function (err) {
      var code = (err && err.code) || '';
      try { console.warn('[faAuth] redefinição de senha não enviada:', code || 'sem código'); } catch (e) { /* sem console */ }
      fim({ error: mensagemErroReset(code), code: code });
    });
  }

  /* ---- Nav state ---- */
  function updateNavState() {
    const sess      = _session;
    const level     = getAccessLevel();
    const ctaEl     = document.getElementById('navCta');
    const heroJoin  = document.getElementById('heroJoin');
    const profileEl = document.getElementById('navProfile');
    const adminLink = document.getElementById('navAdmin');
    const guestEl   = document.getElementById('navGuest');
    if (guestEl)   guestEl.hidden   = !!sess;
    if (ctaEl)     ctaEl.hidden     = !!sess;
    if (heroJoin) {
      if (sess) {
        heroJoin.textContent = 'Ver turmas →';
        heroJoin.dataset.loggedIn = '1';
      } else {
        heroJoin.textContent = 'Juntar-se à Força →';
        delete heroJoin.dataset.loggedIn;
      }
    }
    if (profileEl) {
      profileEl.hidden = !sess;
      if (sess) {
        const nameEl   = profileEl.querySelector('.nav-profile-name');
        const avatarEl = profileEl.querySelector('.nav-profile-avatar');
        if (nameEl)   nameEl.textContent   = sess.name.split(' ')[0];
        if (avatarEl) avatarEl.textContent = sess.name.charAt(0).toUpperCase();
      }
    }
    /* ADMIN é do admin geral; "Avaliação + Configuração" faz a gestão dentro de A FLORESTA (Gestão da Floresta) */
    if (adminLink) adminLink.hidden = !sess || !isAdmin((sess || {}).email);

    /* Nav links visibility by access level */
    document.querySelectorAll('.nav-link-member').forEach(function (el) {
      el.hidden = false;
    });
    document.querySelectorAll('.nav-link-enrolled').forEach(function (el) {
      el.hidden = (level !== 'enrolled');
    });
    document.querySelectorAll('.nav-link-facilitador').forEach(function (el) {
      el.hidden = !sess || !(isAdmin(sess.email) || isFacilitador(sess.email));
    });
    /* Menu "Painel" (Painel do Programa): admin geral e convidados; escondido enquanto não se sabe */
    document.querySelectorAll('.nav-link-painel').forEach(function (el) {
      el.hidden = !sess || !podePainel();
    });
    /* Menu "Avaliação" (Produto/Serviço): só para admin geral ou quem está na
       lista de autorizados. Enquanto não se sabe, fica escondido — aparece
       assim que a leitura do acesso volta. */
    document.querySelectorAll('.nav-link-avaliacoes').forEach(function (el) {
      el.hidden = !sess || !podeAvaliacao();
    });
  }

  if (document.readyState !== 'loading') updateNavState();

  /* ---- Modal UI ---- */
  document.addEventListener('DOMContentLoaded', function () {
    updateNavState();
    window.addEventListener('fa-auth-change', updateNavState);
    window.addEventListener('fa-progress-change', updateNavState);

    const modal    = document.getElementById('authModal');
    const closeBtn = document.getElementById('authClose');
    const tabs     = document.querySelectorAll('.auth-tab');
    const loginErr = document.getElementById('loginErr');
    const regErr   = document.getElementById('registerErr');

    ['loginEmail', 'regEmail', 'forgotEmail'].forEach(function (id) {
      autoPreviDominio(document.getElementById(id));
    });

    function openModal(tab) {
      if (!modal) return;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (tab) switchTab(tab);
      const first = modal.querySelector('.auth-panel:not([hidden]) input');
      if (first) setTimeout(function () { first.focus(); }, 60);
    }
    function closeModal() {
      if (modal) modal.hidden = true;
      document.body.style.overflow = '';
      clearErrs();
    }
    function clearErrs() {
      [loginErr, regErr].forEach(function (el) { if (el) { el.hidden = true; el.textContent = ''; } });
      ['forgotErr', 'forgotOk'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) { el.hidden = true; el.textContent = ''; }
      });
    }
    function switchTab(name) {
      tabs.forEach(function (t) { t.classList.toggle('active', t.dataset.tab === name); });
      document.querySelectorAll('.auth-panel').forEach(function (p) { p.hidden = p.id !== 'auth-' + name; });
      clearErrs();
    }

    tabs.forEach(function (t) { t.addEventListener('click', function () { switchTab(t.dataset.tab); }); });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !modal || modal.hidden) return;
      /* Modal forçado (login obrigatório, sem sessão) não pode fechar de
         jeito nenhum — o CSS esconde tudo, exceto #authModal, enquanto
         "aguardando-auth" está na página, então fechar aqui deixava a
         visitante numa tela preta sem nada pra clicar. */
      if (modal.classList.contains('modal-overlay--forced')) return;
      const inputs = modal.querySelectorAll('input');
      const hasContent = Array.prototype.some.call(inputs, function (i) { return i.value.length > 0; });
      if (!hasContent) closeModal();
    });

    /* Botão Entrar → abre modal */
    const navLoginBtn = document.getElementById('navLogin');
    if (navLoginBtn) navLoginBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (_session) { if (window.faRouter) window.faRouter.navigate('treinamento'); }
      else openModal('login');
    });

    /* CTA buttons */
    ['navCta', 'heroRegister', 'openRegister'].forEach(function (id) {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (_session) { if (window.faRouter) window.faRouter.navigate('treinamento'); }
        else openModal('register');
      });
    });

    /* heroJoin: "Juntar-se à Força" (deslogado) ou "Ver turmas" (logado) */
    const heroJoinBtn = document.getElementById('heroJoin');
    if (heroJoinBtn) {
      heroJoinBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (_session) { if (window.faRouter) window.faRouter.navigate('turmas'); }
        else openModal('register');
      });
    }

    const ctaLoginBtn = document.getElementById('ctaLogin');
    if (ctaLoginBtn) {
      ctaLoginBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (_session) { if (window.faRouter) window.faRouter.navigate('treinamento'); }
        else openModal('login');
      });
    }

    /* Login form */
    const lf = document.getElementById('loginForm');
    if (lf) lf.addEventListener('submit', function (e) {
      e.preventDefault(); clearErrs();
      const btn = lf.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'Aguarde…';
      login(
        document.getElementById('loginEmail').value,
        document.getElementById('loginPassword').value,
        function (r) {
          btn.disabled = false; btn.textContent = 'Entrar →';
          if (r.error) { if (loginErr) { loginErr.textContent = r.error; loginErr.hidden = false; } }
          else {
            /* O fa-auth-change cuida do painel de verificação se necessário */
            limparForms('login');
            closeModal();
          }
        }
      );
    });

    /* Limpar: 'cadastro', 'login' ou 'tudo'. Volta a área para "Selecione sua área…" e as senhas para ocultas. */
    function limparForms(qual) {
      const forms = qual === 'cadastro' ? ['registerForm'] : qual === 'login' ? ['loginForm'] : ['registerForm', 'loginForm', 'forgotForm'];
      forms.forEach(function (id) {
        const f = document.getElementById(id); if (!f) return;
        if (typeof f.reset === 'function') f.reset();
        f.querySelectorAll('input').forEach(function (i) { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
        f.querySelectorAll('.pwd-eye').forEach(function (b) { const inp = document.getElementById(b.dataset.target); if (inp) inp.type = 'password'; b.textContent = '👁'; });
      });
      if (forms.indexOf('registerForm') !== -1) {
        const area = document.getElementById('regArea'); if (area) area.value = '';
        const trig = document.querySelector('#regAreaSelect .cs-trigger'); if (trig) { trig.textContent = 'Selecione sua área…'; trig.classList.remove('selected'); }
      }
    }
    _limparFormsAuth = limparForms;

    /* Register form */
    const rf = document.getElementById('registerForm');
    if (rf) rf.addEventListener('submit', function (e) {
      e.preventDefault(); clearErrs();
      const terms = document.getElementById('regTerms');
      if (terms && !terms.checked) {
        if (regErr) { regErr.textContent = 'Aceite os termos para continuar.'; regErr.hidden = false; }
        return;
      }
      const pwd    = document.getElementById('regPassword').value;
      const pwdCfm = document.getElementById('regPasswordConfirm');
      if (pwdCfm && pwdCfm.value !== pwd) {
        if (regErr) { regErr.textContent = 'As senhas não coincidem.'; regErr.hidden = false; }
        return;
      }
      const emailVal = (document.getElementById('regEmail').value || '').trim().toLowerCase();
      if (!isPrevi(emailVal)) {
        if (regErr) { regErr.textContent = 'Use seu e-mail corporativo @previ.com.br.'; regErr.hidden = false; }
        return;
      }
      const btn = rf.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'Aguarde…';
      register({
        name:        document.getElementById('regName').value,
        email:       emailVal,
        password:    pwd,
        area:        document.getElementById('regArea').value,
        optinTurmas: !!(document.getElementById('regOptin') && document.getElementById('regOptin').checked)
      }, function (r) {
        btn.disabled = false; btn.textContent = 'Ativar a Força →';
        if (r.error) { if (regErr) { regErr.textContent = r.error; regErr.hidden = false; } return; }
        /* Cadastro feito: a próxima pessoa começa do zero (os dados já foram enviados). Com erro, nada é apagado. */
        limparForms('cadastro');
        if (r.needsVerification) {
          /* Exibe painel de verificação de e-mail — "enviado" só quando o envio deu certo */
          document.querySelectorAll('.auth-panel').forEach(function (p) { p.hidden = true; });
          var vp = document.getElementById('auth-verificacao');
          if (vp) {
            vp.hidden = false;
            prepararPainelVerificacao(emailVal, r.emailEnviado ? 'enviado' : 'falhou', r.code);
          }
        } else { closeModal(); }
      });
    });

    /* Logout */
    const lo = document.getElementById('navLogout');
    if (lo) lo.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      logout();
    });

    /* Profile → treinamento */
    const np = document.getElementById('navProfile');
    if (np) np.addEventListener('click', function (e) {
      if (e.target.closest('#navLogout')) return;
      e.preventDefault();
      if (window.faRouter) window.faRouter.navigate('treinamento');
    });

    /* Esqueci minha senha — abre painel inline */
    const fp = document.getElementById('forgotPassword');
    if (fp) fp.addEventListener('click', function (e) {
      e.preventDefault();
      const lp  = document.getElementById('auth-login');
      const fgp = document.getElementById('auth-forgot');
      if (lp && fgp) { lp.hidden = true; fgp.hidden = false; clearErrs(); }
    });

    /* Painel esqueci — envia e-mail via Firebase Auth */
    const forgotForm = document.getElementById('forgotForm');
    if (forgotForm) forgotForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = (document.getElementById('forgotEmail').value || '').trim().toLowerCase();
      const err = document.getElementById('forgotErr');
      const ok  = document.getElementById('forgotOk');
      err.hidden = true; ok.hidden = true;
      if (!isPrevi(email)) { err.textContent = 'Use seu e-mail @previ.com.br.'; err.hidden = false; return; }
      const btn = forgotForm.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'Aguarde…';
      sendPasswordReset(email, function (r) {
        btn.disabled = false; btn.textContent = 'Enviar link →';
        if (r.error) { err.textContent = r.error; err.hidden = false; }
        else { ok.textContent = 'Pedido enviado. Se houver uma conta com este e-mail, o link chega em alguns minutos, enviado por ' + REMETENTE_RESET + '. Não chegou? Verifique a quarentena e o lixo eletrônico, ou fale com a coordenação.'; ok.hidden = false; forgotForm.reset(); }
      });
    });

    /* Voltar ao login */
    const backToLogin = document.getElementById('backToLogin');
    if (backToLogin) backToLogin.addEventListener('click', function (e) {
      e.preventDefault();
      document.getElementById('auth-forgot').hidden = true;
      document.getElementById('auth-login').hidden  = false;
    });

    /* Painel de verificação de e-mail */
    const reenviarBtn = document.getElementById('reenviarVerificacao');
    if (reenviarBtn) reenviarBtn.addEventListener('click', function () {
      const errEl = document.getElementById('verificacaoErr');
      const okEl  = document.getElementById('verificacaoOk');
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      if (okEl)  { okEl.hidden  = true; okEl.textContent  = ''; }
      reenviarBtn.disabled = true; reenviarBtn.textContent = 'Aguarde…';
      resendVerification(function (r) {
        reenviarBtn.disabled = false; reenviarBtn.textContent = 'Reenviar e-mail →';
        if (r.error) { if (errEl) { errEl.textContent = r.error; errEl.hidden = false; } }
        else { if (okEl) { okEl.textContent = 'E-mail reenviado por ' + REMETENTE_RESET + '. Verifique a caixa de entrada e também a quarentena e o lixo eletrônico.'; okEl.hidden = false; } }
      });
    });

    const verificacaoVoltar = document.getElementById('verificacaoVoltar');
    if (verificacaoVoltar) verificacaoVoltar.addEventListener('click', function (e) {
      e.preventDefault();
      firebase.auth().signOut().catch(function () {});
      document.querySelectorAll('.auth-panel').forEach(function (p) { p.hidden = true; });
      document.getElementById('auth-login').hidden = false;
      var loginTab = document.querySelector('.auth-tab[data-tab="login"]');
      if (loginTab) { document.querySelectorAll('.auth-tab').forEach(function (t) { t.classList.remove('active'); }); loginTab.classList.add('active'); }
    });

    /* Completar cadastro — mesma lista de áreas do cadastro público (uma fonte só: #regAreaSelect) */
    const cf = document.getElementById('completarForm');
    const cArea = document.getElementById('completarArea');
    if (cArea) {
      document.querySelectorAll('#regAreaSelect li[data-val]').forEach(function (li) {
        const o = document.createElement('option'); o.value = li.dataset.val; o.textContent = li.dataset.val; cArea.appendChild(o);
      });
    }
    if (cf) cf.addEventListener('submit', function (e) {
      e.preventDefault();
      const err = document.getElementById('completarErr');
      const erro = function (t) { if (err) { err.textContent = t; err.hidden = !t; } };
      erro('');
      const terms = document.getElementById('completarTerms');
      if (terms && !terms.checked) { erro('Aceite os termos para continuar.'); return; }
      const btn = cf.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'Aguarde…';
      completarCadastro({
        name: document.getElementById('completarNome').value,
        area: cArea ? cArea.value : '',
        optinTurmas: !!(document.getElementById('completarOptin') && document.getElementById('completarOptin').checked)
      }, function (r) {
        btn.disabled = false; btn.textContent = 'Concluir cadastro →';
        if (r.error) erro(r.error);
      });
    });
    const completarSair = document.getElementById('completarSair');
    if (completarSair) completarSair.addEventListener('click', function (e) {
      e.preventDefault();
      firebase.auth().signOut().catch(function () {});
      document.querySelectorAll('.auth-panel').forEach(function (p) { p.hidden = true; });
      document.getElementById('auth-login').hidden = false;
      var loginTab = document.querySelector('.auth-tab[data-tab="login"]');
      if (loginTab) { document.querySelectorAll('.auth-tab').forEach(function (t) { t.classList.remove('active'); }); loginTab.classList.add('active'); }
    });

    /* Olhinho — mostrar/ocultar senha */
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('.pwd-eye');
      if (!btn) return;
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });

    /* Switch links */
    const toLogin = document.getElementById('authToLogin');
    const toReg   = document.getElementById('authToRegister');
    if (toLogin) toLogin.addEventListener('click', function (e) { e.preventDefault(); switchTab('login'); });
    if (toReg)   toReg.addEventListener('click',   function (e) { e.preventDefault(); switchTab('register'); });

    /* Custom select — área */
    const cs = document.getElementById('regAreaSelect');
    if (cs) {
      const trigger   = cs.querySelector('.cs-trigger');
      const list      = cs.querySelector('.cs-list');
      const hidden    = document.getElementById('regArea');
      const searchInput = cs.querySelector('.cs-search');

      function openList() { list.classList.add('open'); trigger.classList.add('open'); if (searchInput) { searchInput.value = ''; filterItems(''); searchInput.focus(); } }
      function closeList() { list.classList.remove('open'); trigger.classList.remove('open'); }

      function filterItems(q) {
        const term = q.toLowerCase();
        list.querySelectorAll('li[data-val]').forEach(function (li) {
          if (!li.dataset.val) return; /* linha de busca */
          li.style.display = li.dataset.val.toLowerCase().includes(term) ? '' : 'none';
        });
      }

      trigger.addEventListener('click', function (e) { e.stopPropagation(); list.classList.contains('open') ? closeList() : openList(); });

      const searchWrap = cs.querySelector('.cs-search-wrap');
      if (searchWrap) searchWrap.addEventListener('click', function (e) { e.stopPropagation(); });

      if (searchInput) {
        searchInput.addEventListener('input', function () { filterItems(searchInput.value); });
        searchInput.addEventListener('click', function (e) { e.stopPropagation(); });
      }

      list.querySelectorAll('li[data-val]').forEach(function (li) {
        if (!li.dataset.val) return;
        li.addEventListener('click', function () {
          hidden.value = li.dataset.val;
          trigger.textContent = li.dataset.val;
          trigger.classList.add('selected'); closeList();
        });
      });

      document.addEventListener('click', function () { closeList(); });
    }

    window.faOpenAuthModal  = openModal;
    window.faCloseAuthModal = closeModal;
  });

  window.faAuth = {
    corrigirEmailPorAdmin: corrigirEmailPorAdmin,
    getSession: getSession, isAdmin: isAdmin, isSuperAdmin: isSuperAdmin, isDiretor: isDiretor, isFacilitador: isFacilitador, isPrevi: isPrevi,
    register: register, login: login,
    logout: logout, sendPasswordReset: sendPasswordReset, REMETENTE_RESET: REMETENTE_RESET,
    prepararPainelVerificacao: prepararPainelVerificacao,
    completarCadastro: completarCadastro, prepararPainelCompletar: prepararPainelCompletar,
    getAccessLevel: getAccessLevel,
    criarContaPorAdmin: criarContaPorAdmin,
    resendVerification: resendVerification,
    isAuthReady: function () { return _authReady; },
    isAdminReady: isAdminReady,
    getAvaliacaoTipo: getAvaliacaoTipo,
    podeAvaliacao: podeAvaliacao,
    podeArquitetura: podeArquitetura,
    isAdminRestrito: isAdminRestrito,
    isAvaliacaoReady: isAvaliacaoReady,
    programasConvidado: programasConvidado,
    isEnrolledReady: isEnrolledReady,
    isFacilitadorReady: isFacilitadorReady,
    podePainel: podePainel, isPainelReady: isPainelReady, painelLeituraFalhou: painelLeituraFalhou,
    autoPreviDominio: autoPreviDominio
  };
})();
