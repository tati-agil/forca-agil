/* ============================================================
   Força Ágil — Avaliação de Adequação à Gestão por Squad (S1-S8)

   Eixo TOTALMENTE INDEPENDENTE da classificação arquitetural
   (avaliacao-produto.js):
     P1-P16 respondem O QUE o item É arquiteturalmente.
     S1-S8  respondem se FAZ SENTIDO organizar uma squad dedicada
            para cuidar desse item.
   Nunca existe regra "Produto/Serviço principal = squad" nem
   "Unidade de Valor = não squad" — a decisão sobre squad vem só das
   respostas S1-S8, interpretadas por window.faMotorSquad (ver
   motor-squad.js) — um motor SEPARADO, sem nenhuma regra compartilhada
   com identificarCamada, e com seu próprio eixo de versionamento
   (motorSquadVersion, nunca motorVersion).

   A interpretação (ver motor-squad.js) nunca é um placar: não soma SIM,
   não calcula score/percentual, não classifica Alta/Média/Baixa adequação
   nem decide sozinha "criar/não criar squad" — produz uma INDICAÇÃO
   ORGANIZACIONAL de apoio à decisão, sempre a partir de condições lógicas
   com precedência explícita sobre dois eixos preservados separadamente
   (necessidade de capacidade dedicada / condições para a squad funcionar).
   A ferramenta apoia a decisão; quem decide continua sendo a organização.

   Reutiliza inteiramente a fundação de parametrização de questionários
   (window.faQuestionarios, ver questionarios-config.js e a PR que a
   introduziu): as 8 perguntas (código estável S1-S8, título, texto,
   ajuda, exemplo) vêm de window.faQuestionarios.conteudoPergunta('ADEQUACAO_SQUAD', ...),
   nunca hardcoded aqui — só o texto de fábrica dentro do próprio módulo
   de configuração serve de fallback. A tela "⚙ Configuração dos
   Questionários" (avaliacao-produto.js) já administra os dois
   questionários (CLASSIFICACAO_ARQUITETURAL e ADEQUACAO_SQUAD) sem
   nenhuma tela nova — nada aqui duplica essa administração.

   Node do Firebase: avaliacoes-squad/<key> = {
     itemId: agrupa avaliações de squad do MESMO item (quando vinda de um
       item arquitetural, é o itemId daquele item — estável mesmo que o
       item seja reavaliado depois; sem vínculo, é a própria chave),
     itemNome, avaliacaoArquiteturalId: chave da avaliação arquitetural
       específica que estava aberta quando esta avaliação começou (só
       contexto/referência, nunca usada para decidir nada aqui),
     questionarioCodigo: sempre 'ADEQUACAO_SQUAD',
     questionnaireContentVersion: fixada ao iniciar, nunca trocada sozinha
       enquanto a avaliação está em andamento (mesmo princípio de
       avaliacao-produto.js),
     status: 'rascunho' | 'concluido' — MESMO padrão já usado em
       avaliacoes-produto, nunca EM_ANDAMENTO/CONCLUIDA (não inventar
       nomenclatura nova onde já existe uma),
     criadoEm, atualizadoEm, dataConclusao,
     criadoPor, atualizadoPor: {name, email},
     respostas: { <codigoEstavel>: { codigoPergunta, tituloNaEpoca,
       textoPerguntaNaEpoca, resposta: 'sim'|'nao', justificativaUsuario,
       questionnaireContentVersion, dataResposta } } — snapshot completo
       gravado no momento de CADA resposta, pelo mesmo motivo de P1-P16:
       se S5 mudar de redação amanhã, esta avaliação continua mostrando a
       redação de quando foi respondida,
     excluido/excluidoEm/excluidoPor/justificativaExclusao: soft-delete,
       mesmo padrão de avaliacoes-produto,
     motorSquadVersion: versão das REGRAS do motor de squad (ver
       motor-squad.js) vigente quando esta avaliação foi CONCLUÍDA/
       reprocessada — eixo TOTALMENTE independente de
       questionnaireContentVersion (texto das perguntas) e de motorVersion
       (motor arquitetural); gravada só ao concluir/reprocessar, nunca ao
       salvar rascunho,
     necessidadeCapacidadeDedicada: 'DEMONSTRADA' | 'PARCIALMENTE_DEMONSTRADA'
       | 'NAO_DEMONSTRADA' — Eixo A do motor (S1/S2/S4/S5),
     condicoesParaSquad: 'PRESENTES' | 'PARCIAIS' | 'LIMITADAS_PELA_AUTONOMIA'
       — Eixo B do motor (S3/S6/S7/S8; S7 tem precedência estrutural),
     indicacaoOrganizacional: um dos 5 códigos que combinam os dois eixos
       acima (ver motor-squad.js) — nunca lê S1-S8 diretamente,
     evidenciasFavoraveis, pontosADesenvolver: arrays de códigos S1-S8
       (nunca texto), derivados diretamente das respostas SIM/NÃO,
     historicoMotorSquad: [{ motorSquadVersion, necessidadeCapacidadeDedicada,
       condicoesParaSquad, indicacaoOrganizacional, evidenciasFavoraveis,
       pontosADesenvolver, processadoEm }] — a interpretação anterior migra
       pra cá (mais antiga primeiro) sempre que REPROCESSAR COM MOTOR DE
       SQUAD ATUAL substitui o resultado; nunca reescrita nem apagada,
     resultadoAutomatico, justificativaResultado, decisaoFinal,
       formaDecisao: reservados para uma FUTURA decisão organizacional
       explícita (registrar concordância/divergência com a indicação, como
       "Decisão arquitetural" faz para P1-P16) — sempre null nesta versão,
       nunca calculados: esta PR entrega a INDICAÇÃO, não a decisão.

   A interpretação (necessidadeCapacidadeDedicada/condicoesParaSquad/
   indicacaoOrganizacional) NUNCA recalcula sozinha quando uma nova versão
   do motor é publicada — uma avaliação concluída continua mostrando,
   para sempre, o resultado que o motor produziu na sua própria
   motorSquadVersion, exatamente como o histórico de P1-P16 preserva
   motorVersion; só "REPROCESSAR COM MOTOR DE SQUAD ATUAL" (ação explícita)
   atualiza. */
(function () {
  var NODE = 'avaliacoes-squad';
  var NODE_ARQUITETURA = 'avaliacoes-produto';
  var CODIGO_QUESTIONARIO = 'ADEQUACAO_SQUAD';
  var ORDEM_CODIGOS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

  function db() { return firebase.database(); }
  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fmtData(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function sessaoAtual() {
    var sess = window.faAuth && window.faAuth.getSession();
    return sess ? { name: sess.name || sess.email, email: sess.email } : null;
  }
  function conteudoDe(codigoEstavel, versao) {
    return window.faQuestionarios.conteudoPergunta(CODIGO_QUESTIONARIO, codigoEstavel, versao);
  }
  function perguntasOrdenadas(versao) {
    var lista = window.faQuestionarios.perguntasDaVersao(CODIGO_QUESTIONARIO, versao);
    var porCodigo = {};
    lista.forEach(function (p) { porCodigo[p.codigoEstavel] = p; });
    return ORDEM_CODIGOS.map(function (c) { return porCodigo[c] || conteudoDe(c, versao); });
  }

  /* ---- modais próprios (mesmo padrão visual do resto do admin, sem
     depender de outro módulo) ---- */
  function sqAlert(mensagem, callbackOk) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:420px;width:90%;padding:28px;display:flex;flex-direction:column;gap:18px';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(mensagem) + '</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn btn--primary sq-modal-ok-btn">OK</button></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function fechar() { document.body.removeChild(overlay); if (callbackOk) callbackOk(); }
    box.querySelector('.sq-modal-ok-btn').addEventListener('click', fechar);
  }
  function sqConfirm(mensagem, callbackSim) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'display:flex;align-items:center;justify-content:center;z-index:9999';
    var box = document.createElement('div');
    box.className = 'modal-box';
    box.style.cssText = 'max-width:460px;width:90%;padding:28px;display:flex;flex-direction:column;gap:18px';
    box.innerHTML =
      '<p style="font-size:.95rem;line-height:1.6;color:var(--ink);white-space:pre-line">' + esc(mensagem) + '</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px">' +
      '<button class="btn sq-modal-cancelar-btn">Cancelar</button>' +
      '<button class="btn btn--primary sq-modal-confirm-btn">Sim</button></div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    function fechar() { document.body.removeChild(overlay); }
    box.querySelector('.sq-modal-cancelar-btn').addEventListener('click', fechar);
    box.querySelector('.sq-modal-confirm-btn').addEventListener('click', function () { fechar(); callbackSim(); });
  }

  /* Navegação hierárquica: toda subtela abre com "← Voltar para <tela pai>"
     explícito. Sair de uma tela de EDIÇÃO com alteração não salva avisa antes
     (c.sujo é ligado pelo campo editado e desligado ao salvar). */
  function sqLinkVoltar(id, destino) {
    return '<button type="button" class="avp-voltar-link" id="' + id + '">← Voltar para ' + esc(destino) + '</button>';
  }
  function sqSairComAviso(c, acao) {
    if (c && c.sujo) {
      sqConfirm('Há alterações que ainda não foram salvas. Se sair agora, elas não serão salvas como rascunho nem publicadas.\n\nSair mesmo assim?', acao);
    } else {
      acao();
    }
  }

  function carregarScript(src, jaDisponivel, cb) {
    if (jaDisponivel()) { cb(null); return; }
    var el = document.querySelector('script[data-sq-lib="' + src + '"]');
    if (el) { el.addEventListener('load', function () { cb(null); }); el.addEventListener('error', function () { cb(new Error('falha ao carregar ' + src)); }); return; }
    var script = document.createElement('script');
    script.src = src;
    script.setAttribute('data-sq-lib', src);
    script.onload = function () { cb(null); };
    script.onerror = function () { cb(new Error('falha ao carregar ' + src)); };
    document.body.appendChild(script);
  }

  /* Duas instâncias, uma por lugar (mesmo princípio dos dois modos de avaliacao-produto.js):
       'operacional' — #arquitetura (aba AVALIAÇÃO): lista, nova avaliação, checklist, resultado e
         exportações. É onde quem tem acesso à Avaliação avalia Squad, sem precisar do ADMIN.
       'admin' — ADMIN › Avaliações e Mapa: SÓ a Configuração do Motor de Squad (governança), aberta
         pela tela inicial da Arquitetura ou por Configuração dos Motores, voltando para a origem.
     Cada instância tem o seu wrap, o seu estado e procura os próprios elementos SÓ dentro do
     wrap (byId) — os ids das telas se repetem entre as duas e nunca podem se cruzar. */
  function montarSquad(cfg) {
    var wrap = document.getElementById(cfg.wrapId);
    if (!wrap || wrap._sqBound) return null;
    wrap._sqBound = true;
    var modo = cfg.modo;
    function byId(id) { return wrap.querySelector('#' + id); }
    function vizinho() { return document.getElementById(cfg.vizinhoId); }
    var origemMotor = null; /* modo admin: { rotulo, voltar() } de quem abriu o motor */

    /* Fábrica de estado: a tela mora na página inteira e outra pessoa pode entrar sem recarregar.
       Na troca de pessoa o estado volta ao zero (resetarPorSessao), sem herdar tela, avaliações
       já lidas nem rascunho de quem estava antes. */
    function novoEstado() { return {
      tela: 'lista', /* 'lista' | 'form-inicial' | 'checklist' | 'resultado' | 'carregando' | 'nao-encontrada' */
      itens: [],
      itensCarregados: false,
      atual: null,
      contextoArquitetural: null, /* { camada (camadaSugerida gravada), resultado } | null | 'carregando' — só leitura, ver renderContextoArquitetural */
      erroForm: null,
      selecionados: {}, /* _key → true: linhas marcadas na lista, para exportar só elas */
      menuExportarAberto: false,
      modoInicio: null, /* null = ainda não escolheu | 'existente' | 'novo' (tela de início) */
      salvando: null,      /* null | 'rascunho' | 'concluido' */
      reprocessando: false,
      flashLista: null,
      flashResultado: null,
      exportando: false,
      flashExportacao: null,
      filtroTexto: '',
      motorConfig: null, /* null fora da tela de configuração do motor; ver abrirMotorConfig */
      itensArquitetura: [],
      itensArquiteturaCarregados: false,
      /* I2: o Posicionamento Organizacional gravado (undefined = ainda não lido) — só informação, nunca bloqueia */
      posic: { vig: undefined, av: undefined, dec: undefined, erro: false },
      pendenteItem: null /* iniciarOuAbrirParaItem antes de as avaliações de squad chegarem (proteção contra duplicar) */
    }; }
    var state = novoEstado();

    function buscarItem(key) { return state.itens.filter(function (it) { return it._key === key; })[0]; }
    function clonarItem(it) { return JSON.parse(JSON.stringify(it)); }

    /* ===================== I2: LIBERAÇÃO PELO POSICIONAMENTO ORGANIZACIONAL =====================
       Só lê o que o Posicionamento GRAVOU (faAvaliacaoPosicionamentoNucleo.liberacaoSquad): a decisão final da avaliação
       vigente do item, senão a recomendação automática. Nunca lê respostas O1–O9 nem recalcula nada. Leitura pendente
       é "verificando"; recusada é "não foi possível verificar" — nunca uma liberação fictícia. */
    function liberacaoDoItem(itemId) {
      if (!itemId) return { situacao: 'sem-posicionamento', liberaSquad: false }; /* item novo, digitado à mão: não tem Posicionamento */
      var N = window.faAvaliacaoPosicionamentoNucleo;
      if (!N || typeof N.liberacaoSquad !== 'function') return { situacao: 'erro', liberaSquad: false };
      return N.liberacaoSquad(itemId, { vigentes: state.posic.vig, registros: state.posic.av, decisoes: state.posic.dec, erro: state.posic.erro });
    }
    var ROTULO_SITUACAO_POSIC = { verificando: 'Posicionamento: verificando…', erro: 'Posicionamento: não verificado', 'sem-posicionamento': 'Sem Posicionamento concluído',
      liberado: 'Squad liberada pelo Posicionamento', 'nao-liberado': 'Squad não liberada pelo Posicionamento' };
    function nomePosic(codigo) {
      if (codigo === 'A_VALIDAR') return 'A validar';
      return window.faPosicionamentos ? window.faPosicionamentos.spanNome(codigo) : esc(codigo);
    }
    function textoLiberacao(lib) {
      if (lib.situacao === 'verificando') return 'Verificando o Posicionamento Organizacional…';
      if (lib.situacao === 'erro') return 'Não foi possível verificar o Posicionamento Organizacional agora.';
      if (lib.situacao === 'sem-posicionamento') return 'Este item não tem Posicionamento Organizacional concluído.';
      var base = 'Posicionamento organizacional vigente: ' + nomePosic(lib.codigo) + ' (' + (lib.origem === 'decisao' ? 'decisão final' : 'recomendação automática') + '). ';
      if (lib.situacao === 'liberado') return base + 'A Adequação à Squad está liberada para este item.';
      if (lib.motivo === 'a-validar') return base + 'Sem decisão final que a libere, a Adequação à Squad não está liberada para este item.';
      return base + 'Área Especializada e CoE não são formadas por Squads: a Adequação à Squad não está liberada para este item.';
    }
    /* o aviso no formulário e na ficha: o Posicionamento vigente do item, só como informação (nunca bloqueia a avaliação) */
    function avisoPosicionamentoHtml(a) {
      if (modo !== 'operacional') return '';
      var lib = liberacaoDoItem(a.itemId || null);
      return '<p class="sq-posic' + (lib.situacao === 'liberado' ? ' sq-posic--liberado' : '') + '" id="sqPosicionamento" data-situacao="' + esc(lib.situacao) + '" role="status">' + textoLiberacao(lib) + '</p>';
    }
    /* Mesmo critério de "versão superada" de avaliacao-produto.js
       (temVersaoMaisNova): uma versão arquitetural só entra na busca de
       item quando nenhuma reavaliação mais nova aponta pra ela via
       versaoAnteriorKey — a busca sempre mostra a classificação ATUAL do
       item, nunca uma versão antiga dele. */
    function temVersaoMaisNovaArquitetura(key) {
      return state.itensArquitetura.some(function (o) { return o.versaoAnteriorKey === key; });
    }
    /* Combina os itens "buscáveis" pra Parte A (seleção de item já
       cadastrado, em vez de digitar o nome de novo): itens arquiteturais
       (avaliacoes-produto, só a versão mais nova de cada itemId, com a
       classificação atual pra mostrar como contexto) + itens "só de squad"
       (avaliacoes-squad sem avaliacaoArquiteturalId — nunca passaram por
       classificação arquitetural). Nunca cria um cadastro de item paralelo:
       lê os dois nodes que já existem. */
    function itensDisponiveisParaBusca() {
      var porItemId = {};
      state.itensArquitetura.forEach(function (it) {
        if (it.excluido) return;
        if (temVersaoMaisNovaArquitetura(it._key)) return;
        var id = it.itemId || it._key;
        porItemId[id] = {
          itemId: id,
          itemNome: it.nome,
          avaliacaoArquiteturalId: it._key,
          /* a classificação GRAVADA (código + nome da conclusão); o nome exibido é o atual da Taxonomia */
          classificacao: (it.status === 'concluido' && it.camadaSugerida) || null
        };
      });
      state.itens.forEach(function (it) {
        if (it.excluido || it.avaliacaoArquiteturalId) return;
        var id = it.itemId || it._key;
        if (porItemId[id]) return;
        porItemId[id] = { itemId: id, itemNome: it.itemNome, avaliacaoArquiteturalId: null, classificacao: null };
      });
      return Object.keys(porItemId).map(function (id) { return porItemId[id]; });
    }
    /* Dedup por itemId (item 8/12 do pedido original + Parte A): nunca cria
       uma segunda avaliação de squad EM ANDAMENTO para o mesmo item, venha
       a seleção de onde vier (busca aqui ou botão "AVALIAR ADEQUAÇÃO À
       SQUAD" em avaliacao-produto.js). */
    function buscarEmAndamentoPorItemId(itemId) {
      return state.itens.filter(function (it) { return !it.excluido && it.status === 'rascunho' && it.itemId === itemId; })[0];
    }
    function selecionarItemParaAvaliacao(item) {
      if (item.itemId) {
        var emAndamento = buscarEmAndamentoPorItemId(item.itemId);
        if (emAndamento) { abrirExistente(emAndamento._key); return; }
      }
      state.atual.itemId = item.itemId || null;
      state.atual.itemNome = item.itemNome;
      state.atual.avaliacaoArquiteturalId = item.avaliacaoArquiteturalId || null;
      state.erroForm = null;
      state.tela = 'checklist';
      render();
      carregarContextoArquitetural();
    }

    function mostrarPainel() {
      var arqWrap = vizinho();
      if (arqWrap) arqWrap.hidden = true;
      wrap.hidden = false;
      /* outra tela pode ter escondido a Squad sem passar por voltarParaArquitetura: ao mostrar, a marca recomeça do endereço de agora */
      noProprioEndereco = sqDoEndereco() !== null;
      trocarIdentidade(true);
    }
    function voltarParaArquitetura() {
      state.origemExterna = null;
      wrap.hidden = true;
      noProprioEndereco = false;
      var arqWrap = vizinho();
      if (arqWrap) arqWrap.hidden = false;
      trocarIdentidade(false);
    }
    /* Operacional: a Squad mora dentro de #arquitetura, mas não é Produto/Serviço — enquanto
       ela está na tela, o cabeçalho da página diz "Adequação à Squad"; ao sair, volta o original. */
    var identidadeOriginal = null;
    function trocarIdentidade(squad) {
      if (modo !== 'operacional') return;
      var secao = wrap.closest('.page-section');
      var hero = secao && secao.querySelector('.page-hero');
      if (!hero) return;
      var eyebrow = hero.querySelector('.eyebrow'), h1 = hero.querySelector('h1'), p = hero.querySelector('p');
      if (!identidadeOriginal) identidadeOriginal = { eyebrow: eyebrow ? eyebrow.textContent : '', h1: h1 ? h1.textContent : '', p: p ? p.textContent : '' };
      var t = squad ? { eyebrow: 'Squad', h1: 'Adequação à Squad', p: 'Evidências S1 a S8 de adequação à gestão por squad de cada item.' } : identidadeOriginal;
      if (eyebrow) eyebrow.textContent = t.eyebrow;
      if (h1) h1.textContent = t.h1;
      if (p) p.textContent = t.p;
      hero.classList.toggle('page-hero--squad', !!squad);
    }

    /* ===================== ENDEREÇO (só operacional) =====================
       #arquitetura?sq=lista   lista de squad
       #arquitetura?sq=<chave> uma avaliação de squad (resultado ou rascunho salvo)
       F5 e link direto reabrem a mesma tela; o Voltar/Avançar do navegador anda entre elas. Uma
       avaliação nova ainda não salva não tem endereço próprio (fica em ?sq=lista: o F5 recomeça
       da lista, como na avaliação de Produto/Serviço). Cada entrada guarda de onde veio
       (sqAnterior): o "← Voltar" para esse destino é o Voltar do navegador — nunca empilha. */
    function sqDoEndereco() {
      var h = location.hash || '';
      if (h.split('?')[0] !== '#arquitetura') return null;
      var m = /[?&]sq=([^&]*)/.exec(h);
      return m ? decodeURIComponent(m[1]) : null;
    }
    function enderecoDesejado() {
      if (wrap.hidden || state.tela === 'nao-encontrada') return null; /* não encontrada: o endereço continua o pedido */
      if ((state.tela === 'resultado' || state.tela === 'checklist') && state.atual && state.atual._key) return '#arquitetura?sq=' + encodeURIComponent(state.atual._key);
      if (state.tela === 'carregando' && state.pendente) return '#arquitetura?sq=' + encodeURIComponent(state.pendente);
      return '#arquitetura?sq=lista';
    }
    var aplicandoEndereco = false;
    /* true depois que a Squad já está no próprio endereço: um redesenho assíncrono (dados ou motor chegando) que cai
       entre o Voltar do navegador e o hashchange não pode empilhar a Squad de novo por cima de para onde a pessoa voltou */
    var noProprioEndereco = false;
    function sincronizarEndereco() {
      if (modo !== 'operacional' || aplicandoEndereco) return;
      if (noProprioEndereco && sqDoEndereco() === null) return;
      var desejado = enderecoDesejado();
      if (desejado && location.hash === desejado) noProprioEndereco = true;
      if (!desejado || location.hash === desejado) return;
      if ((location.hash || '').split('?')[0] !== '#arquitetura') return;
      var st = history.state;
      if (st && st.sqAnterior === desejado) { history.back(); return; }
      /* avp:1 — a entrada é reconhecida por avaliacao-produto.js (que não a reescreve) */
      var est = { avp: 1, seq: Date.now(), origem: null, sqAnterior: location.hash || '#arquitetura' };
      var oe = origemSquad(); if (oe) est.navOrigem = oe; /* a origem externa acompanha as telas da Squad (F5 incluído) */
      history.pushState(est, '', desejado);
      noProprioEndereco = true;
    }
    /* ORIGEM EXTERNA — a Squad aberta a partir de outra tela (ficha do Posicionamento, Jornada do Mapa, ADMIN): o retorno
       das telas da Squad (lista, checklist, resultado) leva de volta a essa tela, não à lista da Squad nem ao Início. Guardada
       ao abrir (iniciarOuAbrirParaItem) e também na entrada do histórico (navOrigem), para valer depois de um F5. Aberta pelo
       Início ou pela própria lista, não há origem externa e tudo continua como antes. */
    function origemSquad() {
      /* avaliação aberta pela própria lista: o retorno da ficha/checklist é a lista (que continua com a origem dela) */
      if (state.abertaDaLista && state.tela !== 'lista') return null;
      if (state.origemExterna) return state.origemExterna;
      var o = window.faNav && window.faNav.origem();
      return o && !/[?&]sq=/.test(o.hash) ? o : null;
    }
    function rotuloSquad(padrao) { var o = origemSquad(); return o ? o.rotulo : padrao; }
    function voltarParaOrigemExterna() {
      var o = origemSquad();
      if (!o) return false;
      state.origemExterna = null; state.atual = null; state.flashResultado = null; state.tela = 'lista';
      if (window.faVoltarParaOrigem) window.faVoltarParaOrigem(o.hash, o.aba); else location.hash = o.hash;
      return true;
    }
    /* "← Voltar para Avaliações": com a lista de avaliações logo atrás no histórico, é o Voltar do
       navegador; sem ela (F5, link direto), substitui a entrada por #arquitetura e fecha a Squad. */
    function sairParaAvaliacoes() {
      if (voltarParaOrigemExterna()) return;
      var st = history.state;
      if (st && st.sqAnterior && st.sqAnterior.split('?')[0] === '#arquitetura' && !/[?&]sq=/.test(st.sqAnterior)) { history.back(); return; }
      history.replaceState({ avp: 1, seq: Date.now(), origem: null }, '', '#arquitetura');
      voltarParaArquitetura();
    }
    function aplicarEndereco(sq) {
      if (modo !== 'operacional' || !sq) return;
      aplicandoEndereco = true;
      try {
        mostrarPainel();
        if (sq === 'lista') {
          if (state.tela !== 'lista') { state.atual = null; state.pendente = null; state.flashResultado = null; state.tela = 'lista'; }
          render();
        } else if (state.atual && state.atual._key === sq && (state.tela === 'resultado' || state.tela === 'checklist')) {
          /* já é esta */
        } else if (!state.itensCarregados) {
          state.pendente = sq; state.tela = 'carregando'; render();
        } else {
          state.pendente = null; abrirExistente(sq);
        }
      } finally { aplicandoEndereco = false; }
    }
    function abrirOuIniciarParaItem(opts) {
      var emAndamento = buscarEmAndamentoPorItemId(opts.itemId);
      if (emAndamento) { abrirExistente(emAndamento._key); return; }
      iniciarNovaAvaliacao(opts);
    }
    function resolverPendenteItem() {
      var o = state.pendenteItem; state.pendenteItem = null;
      /* a pessoa pode ter saído (Voltar) enquanto as avaliações chegavam: só retoma se o endereço ainda é da Squad */
      if (o && !wrap.hidden && sqDoEndereco() !== null) abrirOuIniciarParaItem(o);
    }
    function resolverPendente() {
      if (!state.pendente || state.tela !== 'carregando') return;
      var k = state.pendente; state.pendente = null;
      aplicandoEndereco = true;
      try { abrirExistente(k); } finally { aplicandoEndereco = false; }
    }

    function render() {
      if (modo === 'admin' && state.tela !== 'motor-config') { state.tela = 'motor-config'; if (!state.motorConfig) state.motorConfig = { sub: 'painel', flash: null }; }
      if (modo !== 'admin' && state.tela === 'motor-config') state.tela = 'lista';
      if (state.tela === 'lista') renderLista();
      else if (state.tela === 'form-inicial') renderFormInicial();
      else if (state.tela === 'checklist') renderChecklist();
      else if (state.tela === 'resultado') renderResultadoSquad();
      else if (state.tela === 'motor-config') renderMotorConfig();
      else if (state.tela === 'carregando') { wrap.innerHTML = '<p class="loading-msg">Carregando…</p>'; }
      else if (state.tela === 'nao-encontrada') {
        wrap.innerHTML = '<p class="admin-empty">Avaliação de squad não encontrada.</p>' +
          '<button class="avp-voltar-link" id="sqVoltarNaoEncontrada">← Voltar para Adequação à Squad</button>';
        byId('sqVoltarNaoEncontrada').addEventListener('click', function () { state.tela = 'lista'; render(); });
      }
      sincronizarEndereco();
    }

    /* ===================== LISTA ===================== */
    /* EXCLUSÃO LÓGICA e RESTAURAÇÃO (gerenciamento separado de Visualizar/Continuar): justificativa obrigatória, autoria do
       token, horário do servidor e auditoria só de acréscimo (avaliacoes-squad-auditoria) na mesma gravação — as regras do
       banco conferem tudo. Nada se apaga; respostas, snapshots, resultado e versões ficam intactos. Não mexe em P1–P16,
       O1–O9 nem em vínculos. */
    function htmlGestao() {
      var g = state.gerindo; if (!g) return '';
      var it = buscarItem(g.key); if (!it) return '';
      var exc = g.acao === 'excluir';
      return '<div class="avp-form-card sq-gestao" id="sqGestao" role="group" aria-labelledby="sqGestaoTitulo"><h4 id="sqGestaoTitulo">' + (exc ? 'Excluir esta avaliação de squad?' : 'Restaurar esta avaliação de squad?') + '</h4>' +
        '<p class="po-item-nome">' + esc(it.itemNome) + '</p>' +
        '<p class="avp-ficha-meta">' + (exc ? 'Ela sai da lista e vai para a Lixeira: nada é apagado (respostas, resultado e versões ficam guardados) e pode ser restaurada. A Avaliação de Produto/Serviço, o Posicionamento e os vínculos não mudam.'
          : 'Ela volta para a lista, como estava. A exclusão anterior continua registrada na auditoria.') + '</p>' +
        '<div class="avp-field"><label for="sqJustGestao">Justificativa <span class="est-obrig">(obrigatório)</span></label><textarea id="sqJustGestao" rows="3" maxlength="500">' + esc(g.justificativa || '') + '</textarea></div>' +
        (g.erro ? '<p class="avp-error-msg" role="alert" id="sqGestaoErro">' + esc(g.erro) + '</p>' : '') +
        '<div class="avp-actions-bar"><button type="button" class="btn ' + (exc ? 'btn--danger' : 'btn--primary') + '" id="sqConfirmarGestao"' + (g.salvando ? ' disabled' : '') + '>' + (g.salvando ? 'Gravando…' : (exc ? 'Excluir' : 'Restaurar')) + '</button>' +
        '<button type="button" class="btn" id="sqCancelarGestao"' + (g.salvando ? ' disabled' : '') + '>Cancelar</button></div></div>';
    }
    function confirmarGestao() {
      var g = state.gerindo; if (!g || g.salvando) return;
      var just = String(g.justificativa || '').trim(), u = window.firebase && window.firebase.auth && window.firebase.auth().currentUser, ses = sessaoAtual();
      if (!just) { g.erro = 'Escreva a justificativa.'; render(); return; }
      if (!u) { g.erro = 'Sessão não identificada. Entre de novo.'; render(); return; }
      var exc = g.acao === 'excluir', TS = { '.sv': 'timestamp' }, por = { email: u.email, name: (ses && ses.name) || u.email };
      var audId = db().ref('avaliacoes-squad-auditoria/' + g.key).push().key, base = NODE + '/' + g.key + '/', up = {};
      up[base + 'excluido'] = exc; up[base + 'auditoriaExclusaoId'] = audId;
      if (exc) { up[base + 'excluidoEm'] = TS; up[base + 'excluidoPor'] = por; up[base + 'justificativaExclusao'] = just; }
      else { up[base + 'restauradoEm'] = TS; up[base + 'restauradoPor'] = por; up[base + 'justificativaRestauracao'] = just; }
      up['avaliacoes-squad-auditoria/' + g.key + '/' + audId] = { tipo: exc ? 'exclusao' : 'restauracao', justificativa: just, em: TS, por: por };
      g.salvando = true; g.erro = null; render();
      db().ref().update(up, function (err) {
        if (err) { g.salvando = false; g.erro = 'O banco recusou a gravação. Confira se a situação mudou e tente de novo.'; render(); return; }
        state.gerindo = null; state.flashLista = exc ? 'Avaliação de squad enviada para a Lixeira.' : 'Avaliação de squad restaurada.'; render();
      });
    }
    function menuGestao(it, rotulo, classe) {
      return '<details class="sq-menu"><summary class="btn btn--sm sq-menu-btn" aria-label="Gerenciar a avaliação de ' + esc(it.itemNome) + '">⋯</summary>' +
        '<div class="sq-menu-itens"><button type="button" class="btn btn--sm ' + classe + '" data-key="' + it._key + '">' + rotulo + '</button></div></details>';
    }
    function renderLixeira() {
      var excluidas = state.itens.filter(function (it) { return it.excluido; }).sort(function (a, b) { return String(b.excluidoEm || '').localeCompare(String(a.excluidoEm || '')); });
      var html = '<p class="avp-lixeira-aviso" id="sqLixeiraAviso">🗑 Avaliações de squad excluídas. Elas não são apagadas do banco — use "Restaurar" no menu ⋯ para trazê-las de volta.</p>';
      if (!excluidas.length) return html + '<p class="admin-empty" id="sqLixeiraVazia">A Lixeira está vazia.</p>';
      html += '<div class="table-scroll-wrap"><table class="admin-table avp-table" id="sqLixeiraTabela"><thead><tr><th>Item</th><th>Status</th><th>Excluída em</th><th>Excluída por</th><th>Justificativa</th><th>Ações</th></tr></thead><tbody>';
      excluidas.forEach(function (it) {
        html += '<tr class="sq-linha-excluida" data-key="' + it._key + '"><td data-label="Item">' + esc(it.itemNome) + '</td><td data-label="Status">' + (it.status === 'concluido' ? 'Concluída' : 'Rascunho') + '</td>' +
          '<td data-label="Excluída em">' + fmtData(it.excluidoEm) + '</td><td data-label="Excluída por">' + esc((it.excluidoPor && (it.excluidoPor.name || it.excluidoPor.email)) || '—') + '</td>' +
          '<td data-label="Justificativa">' + esc(it.justificativaExclusao || '—') + '</td>' +
          '<td data-label="Ações" class="sq-acoes"><button class="btn btn--sm sq-act-abrir" data-key="' + it._key + '">Visualizar</button>' + menuGestao(it, 'Restaurar', 'sq-act-restaurar') + '</td></tr>';
      });
      return html + '</tbody></table></div>';
    }
    function renderLista() {
      var ativos = state.itens.filter(function (it) { return !it.excluido; });
      var nExcluidas = state.itens.length - ativos.length;
      var filtro = (state.filtroTexto || '').trim().toLowerCase();
      var filtrados = filtro ? ativos.filter(function (it) { return (it.itemNome || '').toLowerCase().indexOf(filtro) !== -1; }) : ativos;

      /* Mesma ordem da tela (mais recente primeiro) — é a ordem em que os
         arquivos exportados trazem as avaliações. */
      var ordenados = filtrados.slice().sort(function (a, b) { return (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''); });
      var chavesSel = Object.keys(state.selecionados).filter(function (k) { return state.selecionados[k] && buscarItem(k) && !buscarItem(k).excluido; });
      var html = sqLinkVoltar('sqVoltarArquitetura', rotuloSquad('A Floresta'));
      html += '<div class="avp-intro"><p><strong>Adequação à gestão por Squad:</strong> registra evidências (S1 a S8) sobre demanda, evolução, ' +
        'autonomia, complexidade e ownership de um item — completamente independente da classificação arquitetural (P1-P16) do mesmo item. ' +
        'Nenhuma das duas decide a outra.</p></div>';
      if (state.flashLista) {
        html += '<div class="avp-flash-success" id="sqFlashLista">' + esc(state.flashLista) +
          ' <button type="button" class="avp-flash-close" id="sqFlashListaClose" aria-label="Fechar">×</button></div>';
      }
      html += '<div class="avp-actions-bar">';
      html += '<span class="avp-total">' + ativos.length + ' avaliaç' + (ativos.length === 1 ? 'ão' : 'ões') + ' de squad registrada' + (ativos.length === 1 ? '' : 's') + '</span>';
      html += '<button class="btn btn--primary" id="sqNovaBtn">+ Nova avaliação de squad</button>';
      if (nExcluidas || state.lixeira) html += '<button type="button" class="btn btn--sm" id="sqLixeiraBtn" aria-pressed="' + (state.lixeira ? 'true' : 'false') + '">' + (state.lixeira ? '← Voltar à lista' : '🗑 Lixeira (' + nExcluidas + ')') + '</button>';
      html += '<div class="avp-exportar-wrap">';
      html += '<button class="btn btn--sm" id="sqExportarBtn"' + (state.exportando ? ' disabled' : '') + '>' + (state.exportando ? 'Gerando arquivo…' : 'Exportar ▾') + '</button>';
      if (state.menuExportarAberto) {
        var concluidasFiltradas = ordenados.filter(function (it) { return it.status === 'concluido'; });
        var concluidasSel = chavesSel.map(buscarItem).filter(function (it) { return it.status === 'concluido'; });
        html += '<div class="avp-exportar-menu" id="sqExportarMenu">';
        html += '<p class="avp-exportar-escopo">Consulta atual: <strong>' + ordenados.length + '</strong> avaliaç' + (ordenados.length === 1 ? 'ão' : 'ões') + (filtro ? ' (com o filtro aplicado)' : ' (sem filtro)') + '</p>';
        html += '<button type="button" class="btn" id="sqExportarExcelFiltradas">📊 Excel — resultados filtrados (' + ordenados.length + ')</button>';
        html += '<button type="button" class="btn" id="sqExportarExcelTodas">📊 Excel — todas as avaliações (' + ativos.length + ')</button>';
        if (chavesSel.length) html += '<button type="button" class="btn" id="sqExportarExcelSelecionadas">📊 Excel — só as selecionadas (' + chavesSel.length + ')</button>';
        if (concluidasFiltradas.length) html += '<button type="button" class="btn" id="sqExportarPdfFiltradas">📄 PDF — resultados filtrados (' + concluidasFiltradas.length + ' concluída' + (concluidasFiltradas.length === 1 ? '' : 's') + ')</button>';
        if (concluidasSel.length) html += '<button type="button" class="btn" id="sqExportarPdfSelecionadas">📄 PDF — só as selecionadas (' + concluidasSel.length + ')</button>';
        html += '<p class="avp-exportar-nota">O PDF sai num único arquivo, uma avaliação após a outra, no formato do PDF individual. Rascunhos não entram no PDF (ainda não têm resultado).</p>';
        html += '</div>';
      }
      html += '</div>';
      html += '</div>';
      if (state.flashExportacao) {
        html += '<p class="avp-export-status' + (state.flashExportacao.erro ? ' avp-export-status--erro' : '') + '" id="sqExportStatus">' + esc(state.flashExportacao.texto) + '</p>';
      }
      html += '<div class="avp-filters"><input type="search" class="avp-busca" id="sqFiltroTexto" autocomplete="off" aria-label="Filtrar por nome do item" placeholder="Filtrar por nome do item…" value="' + esc(state.filtroTexto) + '"></div>';

      html += htmlGestao();
      if (state.lixeira) {
        html += renderLixeira();
      } else if (!filtrados.length) {
        html += '<p class="admin-empty">' + (ativos.length ? 'Nenhuma avaliação de squad para esse filtro.' : 'Nenhuma avaliação de squad registrada ainda.') + '</p>';
      } else {
        html += '<div class="table-scroll-wrap"><table class="admin-table avp-table"><thead><tr>' +
          '<th class="sq-col-sel"><span class="sr-only">Selecionar</span></th><th>Item</th><th>Status</th><th>Versão do questionário</th><th>Responsável</th><th>Data</th><th>Ações</th></tr></thead><tbody>';
        ordenados.forEach(function (it) {
          html += '<tr>';
          html += '<td data-label="Selecionar" class="sq-col-sel"><input type="checkbox" class="sq-sel" data-key="' + it._key + '"' + (state.selecionados[it._key] ? ' checked' : '') + ' aria-label="Selecionar ' + esc(it.itemNome) + '"></td>';
          html += '<td data-label="Item">' + esc(it.itemNome) + '</td>';
          html += '<td data-label="Status">' + (it.status === 'concluido' ? 'Concluída' : 'Rascunho') + '</td>';
          html += '<td data-label="Versão do questionário">' + esc(it.questionnaireContentVersion || 1) + '</td>';
          html += '<td data-label="Responsável">' + esc((it.criadoPor && it.criadoPor.name) || '—') + '</td>';
          html += '<td data-label="Data">' + fmtData(it.criadoEm) + '</td>';
          html += '<td data-label="Ações" class="sq-acoes"><button class="btn btn--sm sq-act-abrir" data-key="' + it._key + '">' +
            (it.status === 'concluido' ? 'Visualizar' : 'Continuar') + '</button>' + menuGestao(it, 'Excluir', 'sq-act-excluir') + '</td>';
          html += '</tr>';
        });
        html += '</tbody></table></div>';
      }
      html += '<div class="avp-actions-footer avp-voltar-rodape"><button type="button" class="avp-voltar-link" id="sqVoltarArquiteturaRodape">← Voltar para ' + esc(rotuloSquad('A Floresta')) + '</button></div>';
      wrap.innerHTML = html;

      byId('sqVoltarArquitetura').addEventListener('click', sairParaAvaliacoes);
      byId('sqVoltarArquiteturaRodape').addEventListener('click', sairParaAvaliacoes);
      var flashClose = byId('sqFlashListaClose');
      if (flashClose) flashClose.addEventListener('click', function () { state.flashLista = null; render(); });
      byId('sqFiltroTexto').addEventListener('input', function (e) { state.filtroTexto = e.target.value; render(); });
      byId('sqNovaBtn').addEventListener('click', function () {
        iniciarNovaAvaliacao({ itemId: null, itemNome: '', avaliacaoArquiteturalId: null });
      });
      var lix = byId('sqLixeiraBtn'); if (lix) lix.addEventListener('click', function () { state.lixeira = !state.lixeira; state.gerindo = null; render(); });
      wrap.querySelectorAll('.sq-act-excluir, .sq-act-restaurar').forEach(function (btn) {
        btn.addEventListener('click', function () { state.gerindo = { key: btn.dataset.key, acao: btn.classList.contains('sq-act-excluir') ? 'excluir' : 'restaurar' }; render(); var t = byId('sqJustGestao'); if (t) t.focus(); });
      });
      var jg = byId('sqJustGestao'); if (jg) jg.addEventListener('input', function () { if (state.gerindo) state.gerindo.justificativa = jg.value; });
      var cg = byId('sqConfirmarGestao'); if (cg) cg.addEventListener('click', confirmarGestao);
      var xg = byId('sqCancelarGestao'); if (xg) xg.addEventListener('click', function () { state.gerindo = null; render(); });
      wrap.querySelectorAll('.sq-act-abrir').forEach(function (btn) {
        btn.addEventListener('click', function () { state.abertaDaLista = true; abrirExistente(btn.dataset.key); });
      });
      wrap.querySelectorAll('.sq-sel').forEach(function (cb) {
        cb.addEventListener('change', function () { state.selecionados[cb.dataset.key] = cb.checked; render(); });
      });
      byId('sqExportarBtn').addEventListener('click', function () { state.menuExportarAberto = !state.menuExportarAberto; render(); });
      function ligar(id, itens, tipo, escopo) {
        var el = byId(id);
        if (el) el.addEventListener('click', function () { executarExportacaoSquad(itens, tipo, escopo); });
      }
      var todasConcl = function (lista) { return lista.filter(function (it) { return it.status === 'concluido'; }); };
      ligar('sqExportarExcelFiltradas', ordenados, 'excel', 'Filtradas');
      ligar('sqExportarExcelTodas', ativos.slice().sort(function (a, b) { return (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''); }), 'excel', 'Todas');
      ligar('sqExportarExcelSelecionadas', ordenados.filter(function (it) { return state.selecionados[it._key]; }), 'excel', 'Selecionadas');
      ligar('sqExportarPdfFiltradas', todasConcl(ordenados), 'pdf', 'Filtradas');
      ligar('sqExportarPdfSelecionadas', todasConcl(ordenados.filter(function (it) { return state.selecionados[it._key]; })), 'pdf', 'Selecionadas');
    }
    function executarExportacaoSquad(itens, tipo, escopo) {
      if (state.exportando || !itens.length) return;
      state.exportando = tipo;
      state.menuExportarAberto = false;
      state.flashExportacao = null;
      render();
      var nome = 'Avaliacoes_Adequacao_Squad_' + escopo + '_' + nomeDataArquivo() + (tipo === 'excel' ? '.xlsx' : '.pdf');
      (tipo === 'excel' ? gerarExcelSquad : gerarPdfSquadLote)(itens, nome, function (erro) {
        state.exportando = null;
        state.flashExportacao = erro ? { erro: true, texto: 'Não foi possível gerar o arquivo. Tente novamente.' } : { erro: false, texto: 'Arquivo gerado com sucesso.' };
        if (erro) console.error('[avaliacao-squad] erro ao exportar:', erro);
        if (state.tela === 'lista') render();
      });
    }

    /* ===================== INÍCIO / RETOMADA (dedup por itemId) ===================== */
    function iniciarNovaAvaliacao(opts) {
      state.atual = {
        itemId: opts.itemId || null, itemNome: opts.itemNome || '',
        avaliacaoArquiteturalId: opts.avaliacaoArquiteturalId || null,
        respostas: {}, questionnaireContentVersion: window.faQuestionarios.versaoAtual(CODIGO_QUESTIONARIO)
      };
      state.erroForm = null;
      state.modoInicio = null;
      state.contextoArquitetural = null;
      /* Item já identificado (ex.: veio do botão "AVALIAR ADEQUAÇÃO À SQUAD"
         de um item arquitetural aberto) — nunca pergunta o nome de novo
         (Parte A do pedido): pula direto pro checklist. */
      if (opts.itemId && opts.itemNome) {
        state.tela = 'checklist';
        render();
        carregarContextoArquitetural();
        return;
      }
      state.tela = 'form-inicial';
      render();
    }
    function abrirExistente(key) {
      var it = buscarItem(key);
      if (!it) { state.tela = 'nao-encontrada'; render(); return; }
      state.atual = clonarItem(it);
      state.contextoArquitetural = null;
      state.tela = it.status === 'concluido' ? 'resultado' : 'checklist';
      render();
      carregarContextoArquitetural();
    }
    /* Ponto de entrada chamado por avaliacao-produto.js (botão "AVALIAR
       ADEQUAÇÃO À SQUAD" no resultado de um item arquitetural) — nunca cria
       uma segunda avaliação de squad em andamento para o MESMO itemId
       (item 8/12 do pedido: retomar nunca duplica). */
    var api = modo === 'admin' ? {
      /* origem: { rotulo: 'Avaliações e Mapa' | 'Configuração dos Motores', voltar: fn } — o "← Voltar"
         do painel do motor leva de volta para quem abriu, nunca para uma lista que nem existe aqui. */
      abrirMotorConfig: function (origem) { origemMotor = origem || null; mostrarPainel(); abrirMotorConfig(); },
      fechar: function () { if (!wrap.hidden) { state.motorConfig = null; voltarParaArquitetura(); } },
      temAlteracaoNaoSalva: function () { return !wrap.hidden && !!(state.motorConfig && state.motorConfig.sujo); }
    } : {
      abrirLista: function () { mostrarPainel(); state.tela = 'lista'; render(); },
      iniciarOuAbrirParaItem: function (opts) {
        /* a tela de onde veio (Posicionamento, Jornada…) é a origem: o retorno da Squad volta para ela */
        state.origemExterna = window.faNav && /^#(?:arquitetura|avaliacoes)\?/.test(location.hash || '') && !/[?&]sq=/.test(location.hash) ? { hash: location.hash, rotulo: window.faNav.rotuloOrigem(location.hash) } : null;
        mostrarPainel();
        /* proteção contra duplicar: sem as avaliações de squad lidas não dá para saber se já há uma em andamento */
        if (!state.itensCarregados) { state.pendenteItem = opts; state.tela = 'carregando'; render(); return; }
        abrirOuIniciarParaItem(opts);
      },
      fechar: function () { if (!wrap.hidden) voltarParaArquitetura(); },
      aplicarEndereco: aplicarEndereco
    };

    /* Contexto arquitetural (item 11) — SOMENTE LEITURA, nunca usado para
       decidir nada aqui; uma leitura avulsa (não reativa) da avaliação
       arquitetural referenciada, só para mostrar "Classificação
       arquitetural atual" ao lado das perguntas de squad. */
    function carregarContextoArquitetural() {
      var id = state.atual && state.atual.avaliacaoArquiteturalId;
      if (!id) { state.contextoArquitetural = null; return; }
      state.contextoArquitetural = 'carregando';
      db().ref(NODE_ARQUITETURA + '/' + id).once('value', function (snap) {
        var v = snap.val();
        state.contextoArquitetural = v ? {
          camada: v.camadaSugerida || null,
          resultado: v.resultadoAutomatico
        } : null;
        render();
      }, function () { state.contextoArquitetural = null; render(); });
    }
    function renderContextoArquitetural() {
      var c = state.contextoArquitetural;
      if (!c || c === 'carregando') return '';
      /* Nome ATUAL da Taxonomia Arquitetural pelo código (se atualiza sozinho, sem redesenhar o
         checklist); aviso discreto quando é o rótulo de contingência. */
      var C = window.faClassificacoes;
      var nomeHtml = !c.camada ? '—' : C ? C.spanNome(c.camada, 'fa-classif', 'sqContextoClassificacao') : esc(c.camada.label || '—');
      return '<div class="avp-form-card sq-contexto-arquitetural">' +
        '<p>Classificação arquitetural: <strong>' + nomeHtml + '</strong></p>' +
        (C && c.camada && c.camada.id ? C.avisoHtml([c.camada.id], 'sqContextoContingencia') : '') +
        '<p class="avp-decisao-aviso">A classificação arquitetural e a avaliação de adequação à gestão por Squad são análises independentes. ' +
        'Esta informação é só contexto de leitura e nunca entra no cálculo desta avaliação.</p></div>';
    }

    /* ===================== FORM INICIAL (busca de item já cadastrado) =====================
       Parte A do pedido: nunca mais um campo de texto livre como única
       identificação do item — busca/seleciona um item JÁ cadastrado
       (arquitetural ou só de squad, ver itensDisponiveisParaBusca) pra
       nunca duplicar o mesmo item por variação de grafia do nome
       ("Regularização de Dívida Previdenciária" vs "Regularização Dívida
       Previdenciária"). Um item genuinamente novo (nunca avaliado, nem
       arquiteturalmente nem por squad) continua podendo ser cadastrado —
       o problema que esta tela resolve é o de RETIPAR um item que já
       existe, não o de impedir cadastro de item novo. A busca manipula só
       a lista de resultados diretamente no DOM (nunca o render() inteiro do
       módulo a cada tecla) pra nunca perder o foco do campo — mesmo padrão
       já usado em admin.js (＋ Participante / Incluir pessoa). */
    function semAcentoSq(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
    function renderFormInicial() {
      var modo = state.modoInicio; /* null (escolha) | 'existente' | 'novo' */
      var html = sqLinkVoltar('sqVoltarListaInicial', 'Adequação à Squad');
      html += '<div class="avp-form-card">';
      html += '<h3>Avaliação de Adequação à Gestão por Squad</h3>';
      html += '<p class="avp-decisao-aviso">Esta avaliação não altera a classificação arquitetural do item. Seu objetivo é registrar evidências ' +
        'sobre demanda, evolução, autonomia, complexidade e ownership para apoiar a decisão organizacional sobre gestão por squad.</p>';
      html += '<p class="sq-inicio-pergunta"><strong>O que você quer avaliar?</strong></p>';
      html += '<div class="sq-inicio-escolha" role="group" aria-label="O que você quer avaliar?">';
      html += '<button type="button" class="sq-inicio-opcao' + (modo === 'existente' ? ' sq-inicio-opcao--ativa' : '') + '" id="sqfEscolhaExistente" aria-pressed="' + (modo === 'existente') + '">' +
        '<strong>Avaliar item já cadastrado</strong><span>O item já foi avaliado antes (arquitetura ou squad). Evita duplicar o mesmo item com outro nome.</span></button>';
      html += '<button type="button" class="sq-inicio-opcao' + (modo === 'novo' ? ' sq-inicio-opcao--ativa' : '') + '" id="sqfEscolhaNovo" aria-pressed="' + (modo === 'novo') + '">' +
        '<strong>Avaliar novo item</strong><span>Um item que nunca foi avaliado, nem por arquitetura nem por squad.</span></button>';
      html += '</div>';
      if (modo === 'existente') {
        html += '<div class="avp-field' + (state.erroForm ? ' avp-field--invalid' : '') + '">';
        html += '<label for="sqfBusca">Buscar item já cadastrado *</label>';
        html += '<input type="text" id="sqfBusca" placeholder="Digite o nome do item…" autocomplete="off">';
        html += '<ul class="sq-busca-resultados" id="sqfBuscaResultados" hidden></ul>';
        if (state.erroForm) html += '<p class="avp-field-invalid-msg">' + esc(state.erroForm) + '</p>';
        html += '</div>';
      } else if (modo === 'novo') {
        html += '<div class="avp-field' + (state.erroForm ? ' avp-field--invalid' : '') + '" id="sqfNovoItemWrap">';
        html += '<label for="sqfNovoItemNome">Nome do novo item *</label>';
        html += '<input type="text" id="sqfNovoItemNome" autocomplete="off">';
        if (state.erroForm) html += '<p class="avp-field-invalid-msg" id="sqfNovoItemErro">' + esc(state.erroForm) + '</p>';
        html += '<button type="button" class="btn btn--sm" id="sqfNovoItemConfirmar">Usar este nome e continuar</button>';
        html += '</div>';
      }
      html += '</div>';
      html += '<div class="avp-actions-footer">';
      html += '<button class="btn" id="sqCancelarInicialBtn">CANCELAR</button>';
      html += '</div>';
      wrap.innerHTML = html;

      byId('sqVoltarListaInicial').addEventListener('click', function () { state.tela = 'lista'; state.atual = null; render(); });
      byId('sqCancelarInicialBtn').addEventListener('click', function () { state.tela = 'lista'; state.atual = null; render(); });
      byId('sqfEscolhaExistente').addEventListener('click', function () { state.modoInicio = 'existente'; state.erroForm = null; render(); byId('sqfBusca').focus(); });
      byId('sqfEscolhaNovo').addEventListener('click', function () { state.modoInicio = 'novo'; state.erroForm = null; render(); if (byId('sqfNovoItemNome')) byId('sqfNovoItemNome').focus(); });

      var itensDisponiveis = itensDisponiveisParaBusca();
      var buscaInput = byId('sqfBusca');
      if (buscaInput) {
        var resultsList = byId('sqfBuscaResultados');
        /* A busca manipula só a lista de resultados no DOM — nunca o render()
           inteiro a cada tecla — para não perder o foco do campo. */
        var renderResultados = function (query) {
          var q = semAcentoSq(query);
          var matches = itensDisponiveis.filter(function (it) { return !q || semAcentoSq(it.itemNome).indexOf(q) !== -1; })
            .sort(function (x, y) { return semAcentoSq(x.itemNome) < semAcentoSq(y.itemNome) ? -1 : 1; }).slice(0, 8);
          resultsList.innerHTML = '';
          if (!matches.length) {
            var li0 = document.createElement('li');
            li0.className = 'sq-busca-item sq-busca-item--vazio';
            li0.textContent = itensDisponiveis.length
              ? 'Nenhum item cadastrado encontrado para esse termo. Se ele nunca foi avaliado, escolha "Avaliar novo item".'
              : 'Ainda não há itens cadastrados. Escolha "Avaliar novo item".';
            resultsList.appendChild(li0);
          } else {
            matches.forEach(function (it) {
              var li = document.createElement('li');
              li.className = 'sq-busca-item';
              li.innerHTML = '<span class="sq-busca-item-nome">' + esc(it.itemNome) + '</span>' +
                '<span class="sq-busca-item-classif">' + (it.classificacao ? (window.faClassificacoes ? window.faClassificacoes.spanNome(it.classificacao) : esc(it.classificacao.label || '—')) : 'Sem avaliação arquitetural') + '</span>' +
                '<span class="sq-busca-item-posic" data-situacao="' + esc(liberacaoDoItem(it.itemId).situacao) + '">' + esc(ROTULO_SITUACAO_POSIC[liberacaoDoItem(it.itemId).situacao] || '') + '</span>';
              li.addEventListener('click', function () { selecionarItemParaAvaliacao(it); });
              resultsList.appendChild(li);
            });
          }
          resultsList.hidden = false;
        };
        buscaInput.addEventListener('input', function () { renderResultados(buscaInput.value); });
        buscaInput.addEventListener('focus', function () { renderResultados(buscaInput.value); });
        renderResultados('');
      }

      var confirmar = byId('sqfNovoItemConfirmar');
      if (confirmar) confirmar.addEventListener('click', function () {
        var nome = byId('sqfNovoItemNome').value.trim();
        if (!nome) { state.erroForm = 'Informe o nome do novo item.'; render(); return; }
        /* Nunca cria uma segunda ficha para um item que já existe só porque
           o nome foi digitado de novo: o que é igual (sem acento, caixa ou
           espaço a mais) manda a pessoa para "item já cadastrado". */
        var igual = itensDisponiveis.filter(function (it) { return semAcentoSq(it.itemNome) === semAcentoSq(nome); })[0];
        if (igual) {
          state.erroForm = 'Já existe um item cadastrado com este nome ("' + igual.itemNome + '"). Use "Avaliar item já cadastrado" para não duplicar.';
          render();
          return;
        }
        selecionarItemParaAvaliacao({ itemId: null, itemNome: nome, avaliacaoArquiteturalId: null });
      });
    }

    /* ===================== CHECKLIST S1-S8 ===================== */
    function renderChecklist() {
      var a = state.atual;
      var perguntas = perguntasOrdenadas(a.questionnaireContentVersion);
      var html = sqLinkVoltar('sqVoltarListaChecklist', rotuloSquad('Adequação à Squad'));
      html += '<div class="avp-form-card"><h3>' + esc(a.itemNome) + '</h3>';
      html += '<p class="avp-decisao-aviso">Esta avaliação não altera a classificação arquitetural do item. Seu objetivo é registrar evidências ' +
        'sobre demanda, evolução, autonomia, complexidade e ownership para apoiar a decisão organizacional sobre gestão por squad.</p>';
      html += renderContextoArquitetural();
      html += avisoPosicionamentoHtml(a);
      html += '</div>';

      if (state.erroForm) html += '<p class="avp-error-msg">' + esc(state.erroForm) + '</p>';

      var respondidas = ORDEM_CODIGOS.filter(function (c) { return a.respostas[c] && a.respostas[c].resposta; }).length;
      html += '<p class="avp-progresso-perguntas">' + respondidas + ' de ' + ORDEM_CODIGOS.length + ' perguntas respondidas</p>';

      html += '<div class="avp-criterios">';
      perguntas.forEach(function (p) { html += renderPerguntaSquad(p, a.respostas[p.codigoEstavel]); });
      html += '</div>';

      /* Concluir roda o motor — só com as regras já LIDAS do banco (ver
         estadoCarga em motor-squad.js): "ainda não sei qual versão vale"
         nunca vira "vale a versão 1". Salvar e sair continua livre. */
      var cargaMotor = window.faMotorSquad.estadoCarga();
      var motorPronto = cargaMotor === 'carregado';
      if (!motorPronto) html += renderAvisoCargaMotor(cargaMotor);

      html += '<div class="avp-actions-footer">';
      html += '<button class="btn" id="sqSalvarRascunhoBtn"' + (state.salvando ? ' disabled' : '') + '>' +
        (state.salvando === 'rascunho' ? 'SALVANDO…' : 'SALVAR E SAIR') + '</button>';
      html += '<button class="btn btn--primary" id="sqConcluirBtn"' + (state.salvando || !motorPronto ? ' disabled' : '') + '>' +
        (state.salvando === 'concluido' ? 'SALVANDO…' : (cargaMotor === 'carregando' ? 'CARREGANDO REGRAS…' : 'CONCLUIR AVALIAÇÃO')) + '</button>';
      html += '<button class="btn" id="sqCancelarChecklistBtn"' + (state.salvando ? ' disabled' : '') + '>CANCELAR</button>';
      html += '</div>';
      wrap.innerHTML = html;

      byId('sqVoltarListaChecklist').addEventListener('click', function () { cancelarChecklist(); });
      wrap.querySelectorAll('.sq-help-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var box = byId('sqHelp-' + btn.dataset.id);
          if (box) box.hidden = !box.hidden;
        });
      });
      wrap.querySelectorAll('.sq-choice-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var codigo = btn.closest('.sq-choice-group').dataset.codigo;
          var valor = btn.dataset.valor;
          var def = perguntas.filter(function (p) { return p.codigoEstavel === codigo; })[0];
          var justAnterior = (a.respostas[codigo] && a.respostas[codigo].justificativaUsuario) || '';
          /* Snapshot gravado NO MOMENTO da resposta (item 5 do pedido) —
             preserva a redação exata que a pessoa viu, mesmo que a pergunta
             seja republicada depois. */
          a.respostas[codigo] = {
            codigoPergunta: codigo,
            tituloNaEpoca: def.titulo || null,
            textoPerguntaNaEpoca: def.texto,
            resposta: valor,
            justificativaUsuario: justAnterior,
            questionnaireContentVersion: a.questionnaireContentVersion,
            dataResposta: new Date().toISOString()
          };
          state.erroForm = null;
          render();
        });
      });
      wrap.querySelectorAll('.sq-justificativa').forEach(function (ta) {
        ta.addEventListener('input', function () {
          var codigo = ta.dataset.codigo;
          if (a.respostas[codigo]) a.respostas[codigo].justificativaUsuario = ta.value;
        });
      });

      byId('sqSalvarRascunhoBtn').addEventListener('click', function () {
        if (state.salvando) return;
        if (!a.itemNome || !a.itemNome.trim()) { state.erroForm = 'Informe o nome do item.'; render(); return; }
        state.salvando = 'rascunho';
        render();
        salvarRegistro('rascunho', function () {
          state.salvando = null;
          state.tela = 'lista';
          state.flashLista = '✓ Rascunho salvo — "Continuar" na lista para retomar de onde parou.';
          render();
        }, function (tipo) {
          state.salvando = null;
          render();
          sqAlert(tipo === 'timeout'
            ? 'A conexão está demorando e não deu para confirmar o salvamento. Toque em "SALVAR E SAIR" de novo.'
            : 'Não foi possível salvar. Tente novamente.');
        });
      });
      var recarregarBtn = byId('sqMotorRecarregarBtn');
      if (recarregarBtn) recarregarBtn.addEventListener('click', function () { window.faMotorSquad.recarregar(); });
      if (cargaMotor === 'carregando') agendarAvisoDemora();
      byId('sqConcluirBtn').addEventListener('click', function () {
        if (state.salvando) return;
        if (window.faMotorSquad.estadoCarga() !== 'carregado') return;
        var faltando = ORDEM_CODIGOS.filter(function (c) { return !a.respostas[c] || !a.respostas[c].resposta; });
        if (faltando.length) { state.erroForm = 'Responda todas as 8 perguntas antes de concluir.'; render(); return; }
        state.salvando = 'concluido';
        render();
        salvarRegistro('concluido', function (key) {
          state.salvando = null;
          state.atual._key = key;
          state.tela = 'resultado';
          state.flashResultado = '✓ Avaliação de squad concluída com sucesso.';
          render();
        }, function (tipo) {
          state.salvando = null;
          render();
          sqAlert(tipo === 'timeout'
            ? 'A conexão está demorando e não deu para confirmar a conclusão. Toque em "CONCLUIR AVALIAÇÃO" de novo.'
            : 'Não foi possível concluir. Tente novamente.');
        });
      });
      byId('sqCancelarChecklistBtn').addEventListener('click', function () { cancelarChecklist(); });
    }
    function cancelarChecklist() {
      if (state.salvando) return;
      sqConfirm('Sair sem salvar as alterações desta visita?', function () {
        if (voltarParaOrigemExterna()) return; /* aberta de outra tela: volta para ela */
        state.abertaDaLista = false;
        state.atual = null;
        state.tela = 'lista';
        render();
      });
    }
    function renderPerguntaSquad(def, resposta) {
      var html = '<div class="avp-question" id="sqQuestion-' + def.codigoEstavel + '">';
      html += '<div class="avp-question-head">';
      html += '<span class="avp-question-num">' + def.codigoEstavel + '.</span>';
      html += '<p class="avp-question-text">' + esc(def.texto) + '</p>';
      html += '<button type="button" class="avp-help-btn sq-help-btn" data-id="' + def.codigoEstavel + '" aria-label="Ajuda sobre esta pergunta">?</button>';
      html += '</div>';
      html += '<div class="avp-help-box" id="sqHelp-' + def.codigoEstavel + '" hidden>';
      if (def.textoAjuda && def.textoAjuda.significado) html += '<p><strong>O que significa:</strong> ' + esc(def.textoAjuda.significado) + '</p>';
      if (def.exemplo) html += '<p><strong>Exemplo:</strong> ' + esc(def.exemplo) + '</p>';
      if (!def.textoAjuda && !def.exemplo) html += '<p><em>Sem ajuda adicional cadastrada para esta pergunta.</em></p>';
      html += '</div>';
      html += '<div class="avp-choice-group sq-choice-group" data-codigo="' + def.codigoEstavel + '">';
      html += '<button type="button" class="avp-choice-btn sq-choice-btn avp-choice-btn--sim' + (resposta && resposta.resposta === 'sim' ? ' active' : '') + '" data-valor="sim">SIM</button>';
      html += '<button type="button" class="avp-choice-btn sq-choice-btn avp-choice-btn--nao' + (resposta && resposta.resposta === 'nao' ? ' active' : '') + '" data-valor="nao">NÃO</button>';
      html += '</div>';
      if (resposta && resposta.resposta) {
        html += '<textarea class="avp-observacao sq-justificativa" data-codigo="' + def.codigoEstavel + '" placeholder="Justificativa (opcional)">' + esc(resposta.justificativaUsuario) + '</textarea>';
      }
      html += '</div>';
      return html;
    }

    /* Aviso no lugar de "Concluir" enquanto as regras do motor não chegaram
       (ou a leitura falhou). Depois de 12 s carregando — o mesmo limite das
       gravações desta tela — passa a dizer que está demorando e oferece
       tentar de novo, em vez de esperar calado. */
    var LIMITE_CARGA_MOTOR_MS = 12000;
    var relogioCargaMotor = null;
    function renderAvisoCargaMotor(carga) {
      var html = '<div class="avp-form-card sq-motor-carga" id="sqMotorCarga" data-estado="' + carga + '">';
      if (carga === 'erro') {
        html += '<p class="avp-error-msg">Não foi possível carregar as regras do motor de squad. Sem elas não dá para concluir a avaliação — suas respostas continuam aqui.</p>';
        html += '<button type="button" class="btn" id="sqMotorRecarregarBtn">TENTAR NOVAMENTE</button>';
      } else if (window.faMotorSquad.msCarregando() >= LIMITE_CARGA_MOTOR_MS) {
        html += '<p class="avp-error-msg">As regras do motor de squad estão demorando para carregar. A conclusão fica disponível assim que elas chegarem — suas respostas continuam aqui.</p>';
        html += '<button type="button" class="btn" id="sqMotorRecarregarBtn">TENTAR NOVAMENTE</button>';
      } else {
        html += '<p class="avp-decisao-aviso">Carregando as regras do motor de squad… A conclusão fica disponível assim que elas chegarem.</p>';
      }
      html += '</div>';
      return html;
    }
    function agendarAvisoDemora() {
      if (relogioCargaMotor || window.faMotorSquad.msCarregando() >= LIMITE_CARGA_MOTOR_MS) return;
      relogioCargaMotor = setTimeout(function () {
        relogioCargaMotor = null;
        if (!wrap.hidden && state.tela === 'checklist' && window.faMotorSquad.estadoCarga() === 'carregando') render();
      }, LIMITE_CARGA_MOTOR_MS - window.faMotorSquad.msCarregando() + 50);
    }

    /* ===================== SALVAR ===================== */
    /* Roda o motor de squad (window.faMotorSquad, ver motor-squad.js) só ao
       CONCLUIR — nunca sobre um rascunho parcialmente respondido — usando
       sempre a versão de regras PUBLICADA no momento (nunca um rascunho de
       regras ainda não publicado). O resultado gravado é definitivo até uma
       ação explícita de reprocessamento (ver reprocessarMotorSquad); nunca
       recalculado sozinho depois. */
    function interpretarComMotorAtual(respostas) {
      var versao = window.faMotorSquad.versaoAtual();
      var regras = window.faMotorSquad.regrasDaVersao(versao);
      var resultado = window.faMotorSquad.identificarAdequacaoSquad(respostas, regras);
      resultado.motorSquadVersion = versao;
      return resultado;
    }
    function salvarRegistro(status, cb, onErro) {
      var a = state.atual;
      var agora = new Date().toISOString();
      /* I2: a CRIAÇÃO (registro ainda não gravado) passa pela liberação e grava, uma vez, de onde ela veio */
      var criando = !a._key || !buscarItem(a._key);
      if (criando && !a.origemLiberacao && modo === 'operacional') a.origemLiberacao = window.faAvaliacaoPosicionamentoNucleo.origemLiberacaoSquad(liberacaoDoItem(a.itemId || null), agora);
      var key = a._key || db().ref(NODE).push().key;
      if (!a._key) a._key = key;
      var interpretacao = status === 'concluido'
        ? interpretarComMotorAtual(a.respostas)
        : { motorSquadVersion: null, necessidadeCapacidadeDedicada: null, condicoesParaSquad: null, indicacaoOrganizacional: null, evidenciasFavoraveis: null, pontosADesenvolver: null };
      var payload = {
        itemId: a.itemId || key, /* sem vínculo arquitetural, a própria chave agrupa (mesmo padrão de avaliacoes-produto) */
        itemNome: a.itemNome.trim(),
        avaliacaoArquiteturalId: a.avaliacaoArquiteturalId || null,
        questionarioCodigo: CODIGO_QUESTIONARIO,
        questionnaireContentVersion: a.questionnaireContentVersion || window.faQuestionarios.versaoAtual(CODIGO_QUESTIONARIO),
        status: status,
        criadoEm: a.criadoEm || agora,
        atualizadoEm: agora,
        dataConclusao: status === 'concluido' ? (a.dataConclusao || agora) : null,
        criadoPor: a.criadoPor || sessaoAtual(),
        atualizadoPor: sessaoAtual(),
        respostas: a.respostas || {},
        excluido: false, excluidoEm: null, excluidoPor: null, justificativaExclusao: null,
        motorSquadVersion: interpretacao.motorSquadVersion,
        necessidadeCapacidadeDedicada: interpretacao.necessidadeCapacidadeDedicada,
        condicoesParaSquad: interpretacao.condicoesParaSquad,
        indicacaoOrganizacional: interpretacao.indicacaoOrganizacional,
        evidenciasFavoraveis: interpretacao.evidenciasFavoraveis,
        pontosADesenvolver: interpretacao.pontosADesenvolver,
        historicoMotorSquad: a.historicoMotorSquad || [],
        /* Reservados para uma FUTURA decisão organizacional explícita —
           nunca calculados nesta versão: esta PR entrega a INDICAÇÃO, não
           uma decisão automática de criar/manter/extinguir squad. */
        resultadoAutomatico: null, justificativaResultado: null,
        decisaoFinal: null, formaDecisao: null
      };
      if (a.origemLiberacao) payload.origemLiberacao = a.origemLiberacao;
      var ref = db().ref(NODE + '/' + key);
      var respondido = false;
      var relogio = setTimeout(function () {
        if (respondido) return;
        respondido = true;
        if (onErro) onErro('timeout');
      }, 12000);
      ref.set(payload, function (err) {
        if (respondido) return;
        respondido = true;
        clearTimeout(relogio);
        if (err) {
          console.error('[avaliacao-squad] erro ao salvar avaliação (' + status + '):', err);
          if (onErro) onErro('erro', err);
          return;
        }
        Object.assign(a, payload);
        if (cb) cb(key);
      });
    }

    /* ===================== REPROCESSAMENTO (motor de squad) =====================
       Ação EXPLÍCITA, nunca automática — publicar uma motorSquadVersion nova
       nunca recalcula avaliações já concluídas sozinho (item 16 do pedido).
       Estruturalmente idêntico ao reprocessarMotor de avaliacao-produto.js:
       preserva respostas/justificativas/snapshot e migra o resultado
       ANTERIOR para historicoMotorSquad antes de gravar o novo. */
    function precisaReprocessarMotorSquad(it) {
      /* Só depois de as regras carregarem: antes disso versaoAtual() ainda é o
         palpite de fábrica e mandaria reprocessar (ou não) pela versão errada. */
      return !!it && it.status === 'concluido' && window.faMotorSquad.estadoCarga() === 'carregado' &&
        it.motorSquadVersion !== window.faMotorSquad.versaoAtual();
    }
    function construirAtualizacaoReprocessamentoSquad(a) {
      var nova = interpretarComMotorAtual(a.respostas);
      var entradaHistorico = {
        motorSquadVersion: a.motorSquadVersion || null,
        necessidadeCapacidadeDedicada: a.necessidadeCapacidadeDedicada || null,
        condicoesParaSquad: a.condicoesParaSquad || null,
        indicacaoOrganizacional: a.indicacaoOrganizacional || null,
        evidenciasFavoraveis: a.evidenciasFavoraveis || null,
        pontosADesenvolver: a.pontosADesenvolver || null,
        processadoEm: a.atualizadoEm || a.criadoEm
      };
      var agora = new Date().toISOString();
      return {
        motorSquadVersion: nova.motorSquadVersion,
        necessidadeCapacidadeDedicada: nova.necessidadeCapacidadeDedicada,
        condicoesParaSquad: nova.condicoesParaSquad,
        indicacaoOrganizacional: nova.indicacaoOrganizacional,
        evidenciasFavoraveis: nova.evidenciasFavoraveis,
        pontosADesenvolver: nova.pontosADesenvolver,
        historicoMotorSquad: (a.historicoMotorSquad || []).concat([entradaHistorico]),
        reprocessedAt: agora,
        reprocessedFromVersion: a.motorSquadVersion || null,
        atualizadoEm: agora
      };
    }
    function reprocessarMotorSquad() {
      if (state.reprocessando) return;
      var a = state.atual;
      if (!precisaReprocessarMotorSquad(a)) return;
      var updates = construirAtualizacaoReprocessamentoSquad(a);
      state.reprocessando = true;
      render();
      var respondido = false;
      var relogio = setTimeout(function () {
        if (respondido) return;
        respondido = true;
        state.reprocessando = false;
        render();
        sqAlert('A conexão está demorando e não deu para confirmar o reprocessamento. Toque em "REPROCESSAR COM MOTOR DE SQUAD ATUAL" de novo.');
      }, 12000);
      db().ref(NODE + '/' + a._key).update(updates, function (err) {
        if (respondido) return;
        respondido = true;
        clearTimeout(relogio);
        state.reprocessando = false;
        if (err) {
          console.error('[avaliacao-squad] erro ao reprocessar motor de squad:', err);
          render();
          sqAlert('Não foi possível reprocessar. Tente novamente.');
          return;
        }
        Object.assign(a, updates);
        render();
      });
    }

    /* ===================== VEREDITO (Eixo A / Eixo B / Recomendação de gestão por Squad) =====================
       Só apresentação: nunca recalcula nada aqui, sempre lê os códigos JÁ
       gravados na avaliação (necessidadeCapacidadeDedicada/condicoesParaSquad/
       indicacaoOrganizacional) e resolve rótulo/interpretação AO VIVO pelo
       texto publicado agora (window.faMotorSquad.conteudoTexto) — mudar só a
       redação de um veredito nunca precisa reprocessar nada (item 13). */
    function rotuloPergunta(a, codigo) {
      var r = a.respostas[codigo];
      return codigo + (r && (r.tituloNaEpoca || r.textoPerguntaNaEpoca) ? ' — ' + (r.tituloNaEpoca || r.textoPerguntaNaEpoca) : '');
    }
    function renderVeredito(a) {
      if (!a.indicacaoOrganizacional) return '';
      var textoA = window.faMotorSquad.conteudoTexto(a.necessidadeCapacidadeDedicada);
      var textoB = window.faMotorSquad.conteudoTexto(a.condicoesParaSquad);
      var textoC = window.faMotorSquad.conteudoTexto(a.indicacaoOrganizacional);
      var html = '<div class="avp-form-card sq-veredito">';
      html += '<h4>Necessidade de capacidade dedicada</h4>';
      html += '<p class="avp-result-badge-grande">' + esc(textoA.rotulo) + '</p>';
      html += '<p>' + esc(textoA.interpretacao) + '</p>';
      html += '<h4>Condições para funcionar como squad</h4>';
      html += '<p class="avp-result-badge-grande">' + esc(textoB.rotulo) + '</p>';
      html += '<p>' + esc(textoB.interpretacao) + '</p>';
      html += '<h4>Recomendação de gestão por Squad</h4>';
      html += '<p class="avp-result-badge-grande">' + esc(textoC.rotulo) + '</p>';
      html += '<p>' + esc(textoC.interpretacao) + '</p>';
      html += '</div>';

      html += '<div class="avp-form-card">';
      html += '<h4>Evidências favoráveis</h4>';
      if ((a.evidenciasFavoraveis || []).length) {
        html += '<ul class="sq-lista-evidencias">' + a.evidenciasFavoraveis.map(function (c) {
          return '<li>' + esc(rotuloPergunta(a, c)) + '</li>';
        }).join('') + '</ul>';
      } else {
        html += '<p><em>Nenhuma resposta SIM registrada.</em></p>';
      }
      html += '<h4>Pontos a desenvolver</h4>';
      if ((a.pontosADesenvolver || []).length) {
        html += '<ul class="sq-lista-evidencias">' + a.pontosADesenvolver.map(function (c) {
          return '<li>' + esc(rotuloPergunta(a, c)) + '</li>';
        }).join('') + '</ul>';
      } else {
        html += '<p><em>Nenhuma resposta NÃO registrada.</em></p>';
      }
      html += '</div>';

      html += '<p class="avp-decisao-aviso">Esta avaliação fornece uma indicação para apoio à decisão organizacional. ' +
        'O resultado não determina automaticamente a criação, manutenção ou extinção de uma squad.</p>';
      return html;
    }

    /* ===================== RESULTADO (concluída) ===================== */
    function renderResultadoSquad() {
      var a = state.atual;
      var perguntas = perguntasOrdenadas(a.questionnaireContentVersion);
      var html = sqLinkVoltar('sqVoltarListaResultado', rotuloSquad('Adequação à Squad'));
      if (state.flashResultado) {
        html += '<div class="avp-flash-success" id="sqFlashResultado">' + esc(state.flashResultado) +
          ' <button type="button" class="avp-flash-close" id="sqFlashResultadoClose" aria-label="Fechar">×</button></div>';
      }
      html += '<div class="avp-form-card"><h3>' + esc(a.itemNome) + '</h3>';
      html += renderContextoArquitetural();
      html += avisoPosicionamentoHtml(a);
      html += '<p>Responsável: ' + esc((a.criadoPor && a.criadoPor.name) || '—') + ' · Concluída em: ' + fmtData(a.dataConclusao) +
        ' · Versão do questionário: ' + esc(a.questionnaireContentVersion || 1) +
        ' · Versão do motor de squad: ' + esc(a.motorSquadVersion || 1) + '</p>';
      html += '</div>';

      if (precisaReprocessarMotorSquad(a)) {
        html += '<div class="avp-form-card avp-motor-aviso">';
        html += '<p class="avp-motor-aviso-texto">⚠ Esta avaliação foi processada por uma versão anterior do motor de adequação à squad.</p>';
        html += '<button type="button" class="btn btn--sm" id="sqReprocessarBtn"' + (state.reprocessando ? ' disabled' : '') + '>' +
          (state.reprocessando ? 'REPROCESSANDO…' : 'REPROCESSAR COM MOTOR DE SQUAD ATUAL') + '</button>';
        html += '</div>';
      }

      html += renderVeredito(a);

      html += '<div class="avp-form-card"><h4>8 de 8 perguntas respondidas</h4>';
      html += '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Pergunta</th><th>Resposta</th><th>Justificativa</th></tr></thead><tbody>';
      perguntas.forEach(function (p) {
        var r = a.respostas[p.codigoEstavel] || {};
        html += '<tr><td data-label="Pergunta">' + esc(p.codigoEstavel) + '. ' + esc(r.textoPerguntaNaEpoca || p.texto) + '</td>' +
          '<td data-label="Resposta">' + (r.resposta === 'sim' ? 'SIM' : 'NÃO') + '</td>' +
          '<td data-label="Justificativa">' + (r.justificativaUsuario ? esc(r.justificativaUsuario) : '<em>Nenhuma observação registrada.</em>') + '</td></tr>';
      });
      html += '</tbody></table></div></div>';

      html += '<div class="avp-actions-footer avp-result-actions-footer">';
      html += '<button class="avp-voltar-link" id="sqVoltarListaRodape">← Voltar para ' + esc(rotuloSquad('Adequação à Squad')) + '</button>';
      html += '<button class="btn btn--sm" id="sqGerarPdfBtn"' + (state.exportando ? ' disabled' : '') + '>' +
        (state.exportando ? 'Gerando arquivo…' : '📄 GERAR PDF') + '</button>';
      html += '</div>';
      if (state.flashExportacao) {
        html += '<p class="avp-export-status' + (state.flashExportacao.erro ? ' avp-export-status--erro' : '') + '">' + esc(state.flashExportacao.texto) + '</p>';
      }
      wrap.innerHTML = html;

      function voltar() { if (voltarParaOrigemExterna()) return; state.abertaDaLista = false; state.tela = 'lista'; state.atual = null; state.flashResultado = null; render(); }
      byId('sqVoltarListaResultado').addEventListener('click', voltar);
      byId('sqVoltarListaRodape').addEventListener('click', voltar);
      var flashClose = byId('sqFlashResultadoClose');
      if (flashClose) flashClose.addEventListener('click', function () { state.flashResultado = null; render(); });
      var reprocessarBtn = byId('sqReprocessarBtn');
      if (reprocessarBtn) reprocessarBtn.addEventListener('click', reprocessarMotorSquad);
      byId('sqGerarPdfBtn').addEventListener('click', function () {
        if (state.exportando) return;
        state.exportando = true;
        state.flashExportacao = null;
        render();
        gerarPdf(a, function (erro) {
          state.exportando = false;
          state.flashExportacao = erro
            ? { erro: true, texto: 'Não foi possível gerar o arquivo. Tente novamente.' }
            : { erro: false, texto: 'Arquivo gerado com sucesso.' };
          if (erro) console.error('[avaliacao-squad] erro ao gerar PDF:', erro);
          render();
        });
      });
    }

    /* ===================== PDF ===================== */
    var CSS_PDF_SQUAD = '' +
      '.pdf-doc{font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;background:#fff;width:186mm;padding:0}' +
      '.pdf-header{border-bottom:2px solid #16306a;margin-bottom:14px;padding-bottom:8px}' +
      '.pdf-header-marca{font-size:11px;color:#666;margin:0}' +
      '.pdf-header-titulo{font-size:18px;color:#16306a;margin:2px 0}' +
      '.pdf-header-data{font-size:10px;color:#888;margin:0}' +
      '.pdf-secao-titulo{font-size:13px;color:#16306a;border-bottom:1px solid #ccc;padding-bottom:3px;margin:16px 0 8px;page-break-after:avoid}' +
      '.pdf-tabela-id{width:100%;border-collapse:collapse;margin-bottom:10px}' +
      '.pdf-tabela-id th{text-align:left;width:180px;padding:4px 8px;background:#f2f4f8;border:1px solid #ddd;vertical-align:top;font-weight:bold}' +
      '.pdf-tabela-id td{padding:4px 8px;border:1px solid #ddd;vertical-align:top}' +
      '.pdf-tabela-id tr{page-break-inside:avoid;break-inside:avoid}' +
      '.pdf-pergunta{border:1px solid #e2e2e2;border-radius:4px;padding:8px 10px;margin-bottom:6px;page-break-inside:avoid;break-inside:avoid}' +
      '.pdf-pergunta-texto{margin:0 0 4px}' +
      '.pdf-pergunta-campo{margin:0 0 2px;font-size:10px}' +
      '.pdf-aviso{color:#8a6800;font-style:italic;margin:4px 0}';

    function pdfLinhaTabela(rotulo, valor) {
      return '<tr><th>' + esc(rotulo) + '</th><td>' + esc(valor || '—') + '</td></tr>';
    }
    function cabecalhoPdfSquad(titulo) {
      return '<div class="pdf-header">' +
        '<p class="pdf-header-marca">PREVI · Força Ágil</p>' +
        '<h1 class="pdf-header-titulo">' + esc(titulo || 'Avaliação de Adequação à Gestão por Squad') + '</h1>' +
        '<p class="pdf-header-data">Documento gerado em ' + esc(fmtData(new Date().toISOString())) + '</p>' +
        '</div>';
    }
    function montarDocumentoPdfSquad(it) {
      return '<div class="pdf-doc"><style>' + CSS_PDF_SQUAD + '</style>' + cabecalhoPdfSquad() + montarCorpoPdfSquad(it) + '</div>';
    }
    /* Corpo de UMA avaliação (da Identificação ao aviso final) — o mesmo
       conteúdo do PDF individual, reaproveitado no PDF consolidado. */
    function montarCorpoPdfSquad(it) {
      var perguntas = perguntasOrdenadas(it.questionnaireContentVersion);
      var html = '';
      html += '<h2 class="pdf-secao-titulo">Identificação</h2>';
      html += '<table class="pdf-tabela-id">';
      html += pdfLinhaTabela('Nome do item', it.itemNome);
      html += pdfLinhaTabela('Data', fmtData(it.dataConclusao || it.criadoEm));
      html += pdfLinhaTabela('Responsável', it.criadoPor && it.criadoPor.name);
      html += pdfLinhaTabela('Versão do questionário', it.questionnaireContentVersion || 1);
      html += pdfLinhaTabela('Versão do motor de squad', it.motorSquadVersion || 1);
      html += '</table>';
      html += '<h2 class="pdf-secao-titulo">Respostas S1-S8</h2>';
      perguntas.forEach(function (p) {
        var r = it.respostas[p.codigoEstavel] || {};
        html += '<div class="pdf-pergunta">' +
          '<p class="pdf-pergunta-texto">' + esc(p.codigoEstavel) + '. ' + esc(r.textoPerguntaNaEpoca || p.texto) + ' — <strong>' + (r.resposta === 'sim' ? 'SIM' : 'NÃO') + '</strong></p>' +
          '<p class="pdf-pergunta-campo"><strong>Justificativa:</strong> ' + (r.justificativaUsuario ? esc(r.justificativaUsuario) : '<em>Nenhuma observação registrada.</em>') + '</p>' +
          '</div>';
      });
      if (it.indicacaoOrganizacional && window.faMotorSquad) {
        var textoA = window.faMotorSquad.conteudoTexto(it.necessidadeCapacidadeDedicada);
        var textoB = window.faMotorSquad.conteudoTexto(it.condicoesParaSquad);
        var textoC = window.faMotorSquad.conteudoTexto(it.indicacaoOrganizacional);
        html += '<h2 class="pdf-secao-titulo">Necessidade de capacidade dedicada</h2>';
        html += '<p class="pdf-pergunta-texto"><strong>' + esc(textoA.rotulo) + '</strong></p><p class="pdf-pergunta-campo">' + esc(textoA.interpretacao) + '</p>';
        html += '<h2 class="pdf-secao-titulo">Condições para funcionar como squad</h2>';
        html += '<p class="pdf-pergunta-texto"><strong>' + esc(textoB.rotulo) + '</strong></p><p class="pdf-pergunta-campo">' + esc(textoB.interpretacao) + '</p>';
        html += '<h2 class="pdf-secao-titulo">Recomendação de gestão por Squad</h2>';
        html += '<p class="pdf-pergunta-texto"><strong>' + esc(textoC.rotulo) + '</strong></p><p class="pdf-pergunta-campo">' + esc(textoC.interpretacao) + '</p>';
        var pontos = it.pontosADesenvolver || [];
        html += '<h2 class="pdf-secao-titulo">Pontos a desenvolver</h2>';
        html += pontos.length
          ? '<p class="pdf-pergunta-campo">' + pontos.map(function (c) { return esc(c); }).join(', ') + '</p>'
          : '<p class="pdf-pergunta-campo"><em>Nenhum ponto a desenvolver identificado.</em></p>';
        html += '<p class="pdf-aviso">Esta avaliação fornece uma indicação para apoio à decisão organizacional. O resultado não determina automaticamente a criação, manutenção ou extinção de uma squad.</p>';
      } else {
        html += '<h2 class="pdf-secao-titulo">Resultado</h2>';
        html += '<p class="pdf-aviso">Avaliação registrada. Regra de interpretação de adequação à squad ainda não configurada.</p>';
      }
      return html;
    }
    function nomeArquivoPdfSquad(it) {
      var nome = String(it.itemNome || 'item').trim().replace(/[^a-zA-Z0-9À-ÿ ]/g, '').replace(/\s+/g, '-');
      var data = (it.dataConclusao || it.criadoEm || new Date().toISOString()).slice(0, 10);
      return 'Avaliacao_Adequacao_Squad_' + nome + '_' + data + '.pdf';
    }
    /* Mesmo pipeline (e mesma causa raiz já corrigida) do PDF de
       avaliacao-produto.js: mede altura/largura do container SÓ depois de
       toContainer() resolver — é só nesse ponto que o plugin de pagebreak
       do html2pdf.js já cresceu o container clonado com os espaçadores que
       empurram blocos protegidos (page-break-inside:avoid) para a página
       seguinte; medir antes disso corta qualquer conteúdo empurrado para
       além do tamanho antigo (não repetir aqui o bug já resolvido lá). */
    function gerarPdf(it, cbFim) {
      carregarScript('forca-agil/html2pdf.bundle.min.js', function () { return typeof window.html2pdf === 'function'; }, function (erroCarga) {
        if (erroCarga) { cbFim(erroCarga); return; }
        var container = document.createElement('div');
        container.style.cssText = 'position:static;width:186mm;background:#fff';
        container.innerHTML = montarDocumentoPdfSquad(it);
        document.body.appendChild(container);

        function limpar() { if (container.parentNode) document.body.removeChild(container); }

        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (!container.scrollHeight) { limpar(); cbFim(new Error('container vazio')); return; }
            window.html2pdf().set({
              margin: [14, 12, 16, 12],
              filename: nomeArquivoPdfSquad(it),
              image: { type: 'jpeg', quality: 0.95 },
              html2canvas: { scale: 2, backgroundColor: '#ffffff', useCORS: false, x: 0, y: 0, scrollX: 0, scrollY: 0 },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
              pagebreak: { mode: ['css', 'avoid-all'] }
            }).from(container).toContainer().then(function () {
              var altura = this.prop.container.scrollHeight;
              var largura = this.prop.container.scrollWidth;
              this.opt.html2canvas.width = largura;
              this.opt.html2canvas.windowWidth = largura;
              this.opt.html2canvas.height = altura;
              this.opt.html2canvas.windowHeight = altura;
            }).toCanvas().toPdf().get('pdf').then(function (pdf) {
              var total = pdf.internal.getNumberOfPages();
              var larguraPag = pdf.internal.pageSize.getWidth();
              var alturaPag = pdf.internal.pageSize.getHeight();
              for (var i = 1; i <= total; i++) {
                pdf.setPage(i);
                pdf.setFontSize(8);
                pdf.setTextColor(120);
                pdf.text('Página ' + i + ' de ' + total, larguraPag / 2, alturaPag - 6, { align: 'center' });
              }
            }).save().then(function () { limpar(); cbFim(null); }, function (erroSave) { limpar(); cbFim(erroSave); });
          });
        });
      });
    }

    /* ===================== EXPORTAÇÕES (Excel e PDF) =====================
       Só leitura. O PDF consolidado usa o MESMO motor de blocos do PDF das
       avaliações arquiteturais (window.faPdfEmBlocos): cada bloco é um canvas
       de altura limitada, num único PDF — nunca um canvas gigante que sai em
       branco. O PDF individual (gerarPdf) continua exatamente como era. */
    function nomeDataArquivo() { return new Date().toISOString().slice(0, 10); }
    function semAcentoNome(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
    function planilhaSq(X, cabecalho, linhas, larguras) {
      var ws = X.utils.aoa_to_sheet([cabecalho].concat(linhas));
      ws['!cols'] = larguras.map(function (w) { return { wch: w }; });
      ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: linhas.length, c: cabecalho.length - 1 } }) };
      return ws;
    }
    function rotuloVeredito(codigo) { return codigo ? window.faMotorSquad.conteudoTexto(codigo).rotulo : ''; }
    var EXCEL_SQ_RESUMO = ['ID da avaliação', 'Nome do item', 'ID do item', 'Status', 'Responsável', 'Criada em', 'Concluída em',
      'Versão do questionário', 'Versão do motor de squad', 'Eixo A — Necessidade de capacidade dedicada',
      'Eixo B — Condições para funcionar como squad', 'Recomendação de gestão por Squad', 'Evidências favoráveis', 'Pontos a desenvolver',
      'Avaliação arquitetural vinculada'];
    var LARG_SQ_RESUMO = [26, 30, 26, 12, 22, 18, 18, 12, 12, 34, 34, 44, 22, 22, 26];
    function linhaResumoSq(it) {
      return [it._key, it.itemNome || '', it.itemId || '', it.status === 'concluido' ? 'Concluída' : 'Rascunho',
        (it.criadoPor && it.criadoPor.name) || '', it.criadoEm ? new Date(it.criadoEm) : '', it.dataConclusao ? new Date(it.dataConclusao) : '',
        it.questionnaireContentVersion || 1, it.motorSquadVersion || '',
        rotuloVeredito(it.necessidadeCapacidadeDedicada), rotuloVeredito(it.condicoesParaSquad), rotuloVeredito(it.indicacaoOrganizacional),
        (it.evidenciasFavoraveis || []).join(', '), (it.pontosADesenvolver || []).join(', '), it.avaliacaoArquiteturalId || ''];
    }
    var EXCEL_SQ_RESPOSTAS = ['ID da avaliação', 'Nome do item', 'Código', 'Pergunta (redação da época)', 'Resposta', 'Justificativa do usuário'];
    var LARG_SQ_RESPOSTAS = [26, 30, 9, 60, 10, 50];
    function linhasRespostasSq(itens) {
      var linhas = [];
      itens.forEach(function (it) {
        perguntasOrdenadas(it.questionnaireContentVersion).forEach(function (p) {
          var r = (it.respostas || {})[p.codigoEstavel];
          if (!r || !r.resposta) return;
          linhas.push([it._key, it.itemNome || '', p.codigoEstavel, r.textoPerguntaNaEpoca || p.texto || '',
            r.resposta === 'sim' ? 'SIM' : 'NÃO', r.justificativaUsuario || '']);
        });
      });
      return linhas;
    }
    function gerarExcelSquad(itens, nomeArquivo, cbFim) {
      carregarScript('forca-agil/xlsx.mini.min.js', function () { return !!window.XLSX; }, function (erroCarga) {
        if (erroCarga) { cbFim(erroCarga); return; }
        try {
          var X = window.XLSX;
          var wb = X.utils.book_new();
          X.utils.book_append_sheet(wb, planilhaSq(X, EXCEL_SQ_RESUMO, itens.map(linhaResumoSq), LARG_SQ_RESUMO), 'Resumo');
          X.utils.book_append_sheet(wb, planilhaSq(X, EXCEL_SQ_RESPOSTAS, linhasRespostasSq(itens), LARG_SQ_RESPOSTAS), 'Respostas');
          X.writeFile(wb, nomeArquivo, { cellDates: true });
          cbFim(null);
        } catch (e) { cbFim(e); }
      });
    }
    /* Átomos de uma avaliação: filhos diretos do corpo, com cada título (h2)
       colado ao elemento seguinte — nunca separar título do conteúdo na
       fronteira entre dois blocos. */
    function atomosSquad(it) {
      var tmp = document.createElement('div');
      tmp.innerHTML = '<div id="sqCorpo">' + montarCorpoPdfSquad(it) + '</div>';
      var atomos = [], titulos = '';
      Array.prototype.forEach.call(tmp.firstElementChild.children, function (el) {
        if (el.tagName === 'H2') { titulos += el.outerHTML; return; }
        atomos.push(titulos + el.outerHTML);
        titulos = '';
      });
      if (titulos) atomos.push(titulos);
      return atomos;
    }
    function envolverBlocoSquad(conteudo, comCabecalho, tituloCabecalho) {
      return '<div class="pdf-doc"><style>' + CSS_PDF_SQUAD + '</style>' + (comCabecalho ? cabecalhoPdfSquad(tituloCabecalho) : '') + conteudo + '</div>';
    }
    function gerarPdfSquadLote(itens, nomeArquivo, cbFim) {
      if (!window.faPdfEmBlocos) { cbFim(new Error('Motor de PDF indisponível.')); return; }
      window.faPdfEmBlocos.gerar({
        nomeArquivo: nomeArquivo,
        planejar: function (medidor) {
          return window.faPdfEmBlocos.planejar(itens.map(atomosSquad), medidor, function (html) { return envolverBlocoSquad(html, false); });
        },
        envolver: function (htmlBloco, indice) { return envolverBlocoSquad(htmlBloco, indice === 0, 'Avaliações de Adequação à Gestão por Squad'); }
      }, cbFim);
    }

    /* Textos dos vereditos (rótulo e interpretação de cada resultado dos
       eixos e da combinação) — exportação só leitura do que está publicado. */
    var GRUPO_TEXTO_MOTOR = function (cod) {
      var i = CODIGOS_TEXTO_MOTOR.indexOf(cod);
      return i < 3 ? 'Eixo A — Necessidade de capacidade dedicada' : i < 6 ? 'Eixo B — Condições para funcionar como squad' : 'Combinação — Recomendação de gestão por Squad';
    };
    function linhasTextosVereditos() {
      var sit = window.faMotorSquad.situacao();
      return CODIGOS_TEXTO_MOTOR.map(function (cod) {
        var t = window.faMotorSquad.conteudoTexto(cod);
        return [GRUPO_TEXTO_MOTOR(cod), cod, t.rotulo || '', t.interpretacao || '', sit.versaoPublicada];
      });
    }
    function gerarExcelVereditos(cbFim) {
      carregarScript('forca-agil/xlsx.mini.min.js', function () { return !!window.XLSX; }, function (erroCarga) {
        if (erroCarga) { cbFim(erroCarga); return; }
        try {
          var X = window.XLSX;
          var wb = X.utils.book_new();
          X.utils.book_append_sheet(wb, planilhaSq(X, ['Grupo', 'Código', 'Rótulo', 'Interpretação', 'Versão das regras publicada'], linhasTextosVereditos(), [44, 52, 56, 90, 14]), 'Textos dos vereditos');
          X.writeFile(wb, 'Textos_Vereditos_Adequacao_Squad_' + nomeDataArquivo() + '.xlsx');
          cbFim(null);
        } catch (e) { cbFim(e); }
      });
    }
    function gerarPdfVereditos(cbFim) {
      if (!window.faPdfEmBlocos) { cbFim(new Error('Motor de PDF indisponível.')); return; }
      var grupos = [];
      linhasTextosVereditos().forEach(function (l) {
        var g = grupos.filter(function (x) { return x.titulo === l[0]; })[0];
        if (!g) { g = { titulo: l[0], itens: [] }; grupos.push(g); }
        g.itens.push(l);
      });
      var atomos = [];
      grupos.forEach(function (g) {
        var h = '<h2 class="pdf-secao-titulo">' + esc(g.titulo) + '</h2>';
        g.itens.forEach(function (l, i) {
          atomos.push((i === 0 ? h : '') + '<div class="pdf-pergunta"><p class="pdf-pergunta-texto"><strong>' + esc(l[2]) + '</strong></p>' +
            '<p class="pdf-pergunta-campo">' + esc(l[3]) + '</p></div>');
        });
      });
      window.faPdfEmBlocos.gerar({
        nomeArquivo: 'Textos_Vereditos_Adequacao_Squad_' + nomeDataArquivo() + '.pdf',
        planejar: function (medidor) { return window.faPdfEmBlocos.planejar([atomos], medidor, function (html) { return envolverBlocoSquad(html, false); }); },
        envolver: function (htmlBloco, indice) { return envolverBlocoSquad(htmlBloco, indice === 0, 'Textos dos vereditos — Adequação à Gestão por Squad'); }
      }, cbFim);
    }

    /* ===================== CONFIGURAÇÃO DO MOTOR DE SQUAD =====================
       Governança RASCUNHO → SIMULAÇÃO → PUBLICAÇÃO das REGRAS (item 14/15 do
       pedido) — nunca a mesma tela de "⚙ Questionários e versões"
       (avaliacao-produto.js), que edita só a REDAÇÃO das perguntas S1-S8;
       aqui se edita a LÓGICA do motor (condições, sempre via os operadores
       seguros all/any/not/equals — nunca um campo de texto livre nem eval)
       e os TEXTOS dos vereditos (rotulo/interpretacao, publicados
       imediatamente, sem afetar motorSquadVersion). */
    var CODIGOS_TEXTO_MOTOR = [
      'DEMONSTRADA', 'PARCIALMENTE_DEMONSTRADA', 'NAO_DEMONSTRADA',
      'LIMITADAS_PELA_AUTONOMIA', 'PRESENTES', 'PARCIAIS',
      'FORTE_ADERENCIA_SQUAD_DEDICADA', 'JUSTIFICA_CAPACIDADE_COM_CONDICOES_A_DESENVOLVER',
      'JUSTIFICA_CAPACIDADE_MAS_AUTONOMIA_PRECISA_SER_TRATADA',
      'AVALIAR_MODELO_GESTAO_ANTES_DE_SQUAD_EXCLUSIVA', 'NECESSIDADE_SQUAD_DEDICADA_NAO_DEMONSTRADA'
    ];
    function abrirMotorConfig() {
      state.tela = 'motor-config';
      state.motorConfig = { sub: 'painel', flash: null };
      render();
    }
    function voltarPainelMotorConfig() {
      state.motorConfig = { sub: 'painel', flash: state.motorConfig && state.motorConfig.flash };
      render();
    }
    function voltarParaEditarRegrasSquad(c) {
      state.motorConfig = { sub: 'editar-regras', regras: c.regras, versaoBase: c.versaoBase, salvando: false, sujo: true };
      render();
    }
    function voltarParaConflitoSquad(c) {
      state.motorConfig = { sub: 'conflito-publicacao', regras: c.regras, versaoBase: c.versaoBase, versaoAtual: c.versaoAtual, salvando: false };
      render();
    }
    function renderMotorConfig() {
      var c = state.motorConfig;
      var destinoVoltar = c.sub === 'painel' ? ((origemMotor && origemMotor.rotulo) || 'a Gestão da Floresta')
        : c.sub === 'simulacao' || c.sub === 'conflito-publicacao' ? 'Editar regras'
        : c.sub === 'comparar-alteracoes' ? 'o conflito de publicação'
        : 'Adequação à Gestão por Squad (S1–S8)';
      var html = sqLinkVoltar('sqMotorVoltarLista', destinoVoltar);
      html += '<div class="sq-motor-config">';
      if (c.sub === 'painel') html += renderMotorPainel();
      else if (c.sub === 'editar-regras') html += renderMotorEditarRegras();
      else if (c.sub === 'simulacao') html += renderMotorSimulacao();
      else if (c.sub === 'conflito-publicacao') html += renderMotorConflitoPublicacao();
      else if (c.sub === 'comparar-alteracoes') html += renderMotorCompararAlteracoes();
      else if (c.sub === 'editar-textos') html += renderMotorEditarTextos();
      html += '</div>';
      wrap.innerHTML = html;
      byId('sqMotorVoltarLista').addEventListener('click', function () {
        if (c.sub === 'painel') { state.motorConfig = null; voltarParaArquitetura(); if (origemMotor && origemMotor.voltar) origemMotor.voltar(); }
        else if (c.sub === 'simulacao' || c.sub === 'conflito-publicacao') voltarParaEditarRegrasSquad(c);
        else if (c.sub === 'comparar-alteracoes') voltarParaConflitoSquad(c);
        else sqSairComAviso(c, voltarPainelMotorConfig);
      });
      if (c.sub === 'painel') bindMotorPainel();
      else if (c.sub === 'editar-regras') bindMotorEditarRegras();
      else if (c.sub === 'simulacao') bindMotorSimulacao();
      else if (c.sub === 'conflito-publicacao') bindMotorConflitoPublicacao();
      else if (c.sub === 'comparar-alteracoes') bindMotorCompararAlteracoes();
      else if (c.sub === 'editar-textos') bindMotorEditarTextos();
    }

    /* ---- PAINEL: o mesmo esqueleto dos outros motores
       (window.faMotoresUI, avaliacao-produto.js): situação → como decide (recolhido) → configurações e ações, separadas
       em regras e textos dos vereditos → versões anteriores e histórico (recolhidos) ---- */
    function renderMotorPainel() {
      var c = state.motorConfig, U = window.faMotoresUI;
      var sit = window.faMotorSquad.situacao(), ab = c.abertos || {};
      var flash = c.flash ? '<p class="avp-flash-success">' + esc(c.flash) + '</p>' : '';
      var acoes =
        '<div class="avp-motor-grupo" id="sqMotorGrupoRegras"><h6 class="avp-motor-grupo-titulo">Regras</h6>' +
          '<div class="avp-actions-footer"><button class="btn btn--sm" id="sqMotorEditarRegrasBtn">Editar regras (Eixo A / Eixo B / Combinação)</button>' +
          '<button class="btn btn--sm" id="sqMotorRegrasPdfBtn"' + (c.exportandoRegras ? ' disabled' : '') + '>' + (c.exportandoRegras ? 'Gerando PDF…' : '📄 Exportar regras (PDF)') + '</button>' +
          '<button class="btn btn--sm" id="sqMotorPortalBtn" title="Baixa as regras S1–S8 em vigor, os textos e as avaliações de Squad concluídas (squad-do-site.json) para o Portal do Mapa da Floresta">⬇ Baixar para o Portal do Mapa</button></div>' +
          (c.flashRegras ? '<p class="avp-export-status' + (c.flashRegras.erro ? ' avp-export-status--erro' : '') + '" id="sqMotorRegrasStatus" role="status">' + esc(c.flashRegras.texto) + '</p>' : '') + '</div>' +
        '<div class="avp-motor-grupo" id="sqMotorGrupoTextos"><h6 class="avp-motor-grupo-titulo">Textos dos vereditos</h6>' +
          '<p class="avp-ficha-meta">Rótulo e interpretação de cada resultado dos eixos e da combinação. Editar publica na hora, sem mudar a versão das regras; exportar é só leitura.</p>' +
          '<div class="avp-actions-footer"><button class="btn btn--sm" id="sqMotorEditarTextosBtn">Editar textos dos vereditos</button>' +
          '<button class="btn btn--sm" id="sqMotorVereditosExcelBtn"' + (c.exportando ? ' disabled' : '') + '>📊 Exportar Excel</button>' +
          '<button class="btn btn--sm" id="sqMotorVereditosPdfBtn"' + (c.exportando ? ' disabled' : '') + '>📄 Exportar PDF</button></div>' +
          (c.flashExportacao ? '<p class="avp-export-status' + (c.flashExportacao.erro ? ' avp-export-status--erro' : '') + '" id="sqMotorExportStatus">' + esc(c.flashExportacao.texto) + '</p>' : '') + '</div>';
      var bloco = {
        m: 's', id: 'sqMotorSquad', flash: flash,
        situacao: '<p>Versão vigente: <strong>' + esc(sit.versaoPublicada) + '</strong> · Situação: ' + (sit.temRascunho ? '<strong>há um rascunho de regras não publicado</strong>' : 'publicada, sem alterações pendentes') + '</p>' +
          '<p class="avp-ficha-meta">Última publicação: ' + (sit.ultimaAlteracaoEm ? esc(fmtData(sit.ultimaAlteracaoEm)) + (sit.ultimaAlteracaoPor ? ' · ' + esc(sit.ultimaAlteracaoPor) : '') : 'nunca alterado (regras de fábrica)') + '</p>',
        comoDecide: itensComoDecideSquad(), decideAberto: !!ab.sqMotorSquadDecide, acoes: acoes,
        versoes: U ? U.versoesAnteriores('sqMotorVersoes', window.faMotorSquad.listarVersoes(), window.faMotorSquad.versaoAtual(), 'sq-motor-restaurar-btn', !!ab.sqMotorVersoes) : '',
        historico: U ? U.historico('sqMotorHistorico', c.hist, !!ab.sqMotorHistorico) : ''
      };
      if (!U) return flash + '<p class="admin-empty">Configuração dos Motores indisponível.</p>';
      return U.bloco(bloco);
    }
    function exportarVereditos(gerar) {
      var c = state.motorConfig;
      if (!c || c.exportando) return;
      c.exportando = true; c.flashExportacao = null; render();
      gerar(function (erro) {
        c.exportando = false;
        c.flashExportacao = erro ? { erro: true, texto: 'Não foi possível gerar o arquivo. Tente novamente.' } : { erro: false, texto: 'Arquivo gerado com sucesso.' };
        if (erro) console.error('[avaliacao-squad] erro ao exportar vereditos:', erro);
        if (state.motorConfig === c && c.sub === 'painel') render();
      });
    }
    /* EXPORTAR AS REGRAS EM PDF (só consulta): exportacao-motores.js monta o documento com os MESMOS dados da tela — regras
       da versão vigente (Eixo A, Eixo B, Combinação), texto vigente de S1–S8, rótulos dos vereditos e os itens de lógica de
       "Como este motor decide". Nada é gravado. */
    var ROTULO_SECAO_SQUAD = { eixoA: 'Eixo A — Necessidade de capacidade dedicada', eixoB: 'Eixo B — Condições para funcionar como squad', combinacao: 'Combinação dos dois eixos (o veredito)' };
    function cfgRegrasSquad(agora) {
      var M = window.faMotorSquad, sit = M.situacao(), v = M.versaoAtual(), regras = M.regrasDaVersao(v) || {}, textos = M.textosAtuais() || {}, Q = window.faQuestionarios;
      var rot = function (cod) { return (textos[cod] && textos[cod].rotulo) || cod; };
      var porCodigo = {}; ORDEM_CODIGOS.forEach(function (cod) { porCodigo[cod] = perguntaDoMotorSquad(cod); });
      var s = sessaoAtual();
      return {
        titulo: 'Motor de Adequação à Squad (S1–S8)', subtitulo: 'Regras e lógica da versão em vigor', slug: 'Motor_Squad_v' + v,
        metadados: [['Versão das regras em vigor', 'v' + v], ['Última publicação', sit.ultimaAlteracaoEm ? fmtData(sit.ultimaAlteracaoEm) + (sit.ultimaAlteracaoPor ? ' · ' + sit.ultimaAlteracaoPor : '') : 'regras de fábrica'],
          ['Questionário (texto das perguntas)', 'versão ' + (Q && Q.versaoAtual ? Q.versaoAtual(CODIGO_QUESTIONARIO) : '—')], ['Gerado em', fmtData(agora)], ['Gerado por', s ? (s.name && s.name !== s.email ? s.name + ' (' + s.email + ')' : s.email) : '—']],
        comoDecideHtml: window.faExportacaoMotores.itensDeLogica(itensComoDecideSquad(), ['O que avalia', 'Dois eixos', 'Precedência', 'Independente', 'Resultado', 'Diferente', 'Não cria']),
        perguntas: ORDEM_CODIGOS.map(function (cod) { return { codigo: cod, titulo: porCodigo[cod].titulo, texto: porCodigo[cod].texto }; }),
        rotuloCampo: function (campo) { return ROTULO_EIXO[campo] || (campo + (porCodigo[campo] && porCodigo[campo].titulo ? ' — ' + porCodigo[campo].titulo : '')); },
        rotuloValor: function (campo, val) { return ROTULO_EIXO[campo] ? rot(val) : (val === 'NAO' ? 'NÃO' : val); },
        secoes: ['eixoA', 'eixoB', 'combinacao'].map(function (k) {
          return { titulo: ROTULO_SECAO_SQUAD[k], intro: k === 'combinacao' ? 'Lê só os resultados dos dois eixos (nunca S1–S8 diretamente). A primeira regra que se aplica define o veredito.' : 'A primeira regra cujas condições forem verdadeiras define o resultado do eixo.',
            regras: (regras[k] || []).slice().sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); }).map(function (r) {
              return { ordem: r.ordem, codigo: r.codigo, resultado: rot(r.resultado), detalhe: textos[r.resultado] && textos[r.resultado].interpretacao ? textos[r.resultado].interpretacao : '', condicao: r.condicoes };
            }) };
        }),
        notas: ['Mudar uma regra cria uma versão nova do motor (Editar regras → simular → publicar); avaliações já concluídas não são recalculadas sozinhas.',
          'Avaliar a adequação não cria, não cadastra e não associa nenhuma Squad.']
      };
    }
    function exportarRegrasSquad() {
      var c = state.motorConfig;
      if (!c || c.exportandoRegras || !window.faExportacaoMotores) return;
      var agora = new Date().toISOString(), cfg;
      try { cfg = cfgRegrasSquad(agora); } catch (e) { console.error('[avaliacao-squad] regras do motor:', e); c.flashRegras = { erro: true, texto: 'Não foi possível montar o documento agora. Tente de novo.' }; render(); return; }
      c.exportandoRegras = true; c.flashRegras = null; render();
      window.faExportacaoMotores.gerarPdf(cfg, agora, function (erro) {
        c.exportandoRegras = false;
        c.flashRegras = { erro: !!erro, texto: erro ? 'Não foi possível gerar o PDF. Tente de novo.' : 'PDF das regras gerado.' };
        if (erro) console.error('[avaliacao-squad] PDF das regras:', erro);
        if (state.motorConfig === c) render();
      });
    }
    /* PORTAL DO MAPA (pedido da dona, 08/12): um arquivo só com o que o Portal precisa para assumir a Adequação à Squad —
       regras S1–S8 em vigor, textos dos vereditos, texto vigente das 8 perguntas e as avaliações CONCLUÍDAS (não excluídas).
       De quem respondeu vai só o NOME, nunca o e-mail. Nada é gravado. */
    function nomeSemEmail(p) { var n = p && p.name ? String(p.name) : ''; return /@/.test(n) ? '' : n; }
    function baixarSquadParaPortal() {
      var c = state.motorConfig, M = window.faMotorSquad, v = M.versaoAtual(), regras = M.regrasDaVersao(v);
      if (!regras) { c.flashRegras = { erro: true, texto: 'As regras em vigor ainda estão carregando. Espere um instante e tente de novo.' }; render(); return; }
      var perguntas = ORDEM_CODIGOS.map(function (cod) {
        var q = conteudoDe(cod) || {};
        return { codigo: cod, titulo: q.titulo || '', texto: q.texto || '', ajuda: q.ajuda || '', exemplo: q.exemplo || '', justSim: q.justSim || '', justNao: q.justNao || '' };
      });
      var avaliacoes = state.itens.filter(function (it) { return !it.excluido && it.status === 'concluido'; }).map(function (it) {
        var resp = {};
        Object.keys(it.respostas || {}).forEach(function (k) { var r = it.respostas[k] || {};
          resp[k] = { resposta: r.resposta === 'sim' ? 'SIM' : r.resposta === 'nao' ? 'NAO' : null, justificativa: r.justificativaUsuario || '', pergunta: r.textoPerguntaNaEpoca || '', titulo: r.tituloNaEpoca || '' }; });
        return { chave: it._key, itemId: it.itemId || it._key, itemNome: it.itemNome || '', concluidaEm: it.dataConclusao || null, criadaEm: it.criadoEm || null,
          responsavel: nomeSemEmail(it.criadoPor), respostas: resp, motorSquadVersion: it.motorSquadVersion || null,
          necessidadeCapacidadeDedicada: it.necessidadeCapacidadeDedicada || null, condicoesParaSquad: it.condicoesParaSquad || null,
          indicacaoOrganizacional: it.indicacaoOrganizacional || null, evidenciasFavoraveis: it.evidenciasFavoraveis || [], pontosADesenvolver: it.pontosADesenvolver || [],
          historicoMotorSquad: (it.historicoMotorSquad || []).map(function (h) { return { motorSquadVersion: h.motorSquadVersion || null, necessidadeCapacidadeDedicada: h.necessidadeCapacidadeDedicada || null,
            condicoesParaSquad: h.condicoesParaSquad || null, indicacaoOrganizacional: h.indicacaoOrganizacional || null, processadoEm: h.processadoEm || null }; }) };
      });
      var dados = { origem: 'Força Ágil — Adequação à Squad (S1–S8)', exportadoEm: new Date().toISOString(), versao: Number(v), regras: regras,
        textos: M.textosAtuais() || {}, perguntas: perguntas, avaliacoes: avaliacoes };
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
      a.download = 'squad-do-site.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
      c.flashRegras = { erro: false, texto: 'Arquivo squad-do-site.json baixado (regras versão ' + v + ', ' + avaliacoes.length + ' avaliação(ões) concluída(s)). No Portal do Mapa: Produto/Serviço › ✎ Editar › Adequação à Squad › Trazer do site.' };
      render();
    }
    function bindMotorPainel() {
      var c = state.motorConfig;
      var pdfRegras = document.getElementById('sqMotorRegrasPdfBtn'); if (pdfRegras) pdfRegras.addEventListener('click', exportarRegrasSquad);
      var portal = document.getElementById('sqMotorPortalBtn'); if (portal) portal.addEventListener('click', baixarSquadParaPortal);
      c.abertos = c.abertos || {};
      Array.prototype.forEach.call(wrap.querySelectorAll('details[data-motor-det]'), function (d) {
        d.addEventListener('toggle', function () {
          var id = d.getAttribute('data-motor-det');
          c.abertos[id] = d.open;
          if (id === 'sqMotorHistorico' && d.open && !Array.isArray(c.hist) && c.hist !== 'carregando') {
            c.hist = 'carregando';
            window.faMotorSquad.auditoria(function (lista) { if (state.motorConfig === c) { c.hist = lista || []; render(); } });
          }
        });
      });
      wrap.querySelectorAll('.sq-motor-restaurar-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          sqConfirm('Restaurar a versão ' + btn.dataset.versao + ' como uma versão nova das regras?', function () {
            window.faMotorSquad.publicarVersaoAnterior(Number(btn.dataset.versao), sessaoAtual(), function (err, info) {
              if (err === 'regras-invalidas') {
                sqAlert('A versão ' + btn.dataset.versao + ' não pode ser restaurada: ' + info.invalidas.length + ' das 256 combinações de respostas S1–S8 ficariam sem resultado.');
                return;
              }
              if (err) { sqAlert('Não foi possível restaurar. Tente novamente.'); return; }
              state.motorConfig = { sub: 'painel', flash: '✓ Versão restaurada como uma versão nova.' };
              render();
            });
          });
        });
      });
      byId('sqMotorVereditosExcelBtn').addEventListener('click', function () { exportarVereditos(gerarExcelVereditos); });
      byId('sqMotorVereditosPdfBtn').addEventListener('click', function () { exportarVereditos(gerarPdfVereditos); });
      byId('sqMotorEditarRegrasBtn').addEventListener('click', function () {
        state.motorConfig = {
          sub: 'editar-regras', regras: window.faMotorSquad.iniciarOuObterRascunhoRegras(),
          versaoBase: window.faMotorSquad.versaoBaseDoRascunho(), salvando: false
        };
        render();
      });
      byId('sqMotorEditarTextosBtn').addEventListener('click', function () {
        state.motorConfig = { sub: 'editar-textos', textos: JSON.parse(JSON.stringify(window.faMotorSquad.textosAtuais())), salvando: false };
        render();
      });
    }

    /* ---- EDITAR REGRAS (rascunho → simulação → publicação) ----
       Cada condição é renderizada recursivamente; só as FOLHAS (campo/valor)
       ganham um <select> SIM/NÃO editável — a ESTRUTURA (all/any/not, quais
       perguntas/eixos cada regra usa, a ordem de precedência) não é editável
       por aqui nesta versão, só o valor esperado de cada condição. Nunca
       eval, nunca string executada: o <select> só grava 'SIM'/'NAO' de volta
       no MESMO objeto de condição (por referência, via leafRefs). */
    /* Rótulos dos dois resultados de eixo que a COMBINAÇÃO lê (nunca S1–S8
       diretamente). Só apresentação: o campo gravado na regra não muda. */
    var ROTULO_EIXO = {
      necessidadeCapacidadeDedicada: 'Eixo A — Necessidade de capacidade dedicada',
      condicoesParaSquad: 'Eixo B — Condições para funcionar como squad'
    };
    function perguntaDoMotorSquad(codigo) {
      var q = conteudoDe(codigo);
      return { titulo: q && q.titulo && q.titulo !== codigo ? q.titulo : '', texto: q && q.texto && !/conteúdo não encontrado/.test(q.texto) ? q.texto : '' };
    }
    function itensComoDecideSquad() {
      var h = '<li><strong>O que avalia:</strong> se o trabalho de um item tem necessidade de capacidade dedicada e condições para funcionar como squad — a adequação à gestão por Squad —, a partir das respostas SIM/NÃO de S1–S8.</li>';
      h += renderComoOMotorSquadDecide().replace(/^[\s\S]*?<ul class="avp-motor-explica-lista">/, '').replace(/<\/ul><\/details>$/, '');
      return h + '<li><strong>Resultado:</strong> um veredito da combinação dos dois eixos (por exemplo, forte aderência a squad dedicada ou necessidade de squad dedicada não demonstrada), com rótulo e interpretação.</li>' +
        '<li><strong>Diferente do Posicionamento Organizacional:</strong> o O1–O9 recomenda o tipo de estrutura da responsabilidade; o S1–S8 só avalia a adequação do trabalho à gestão por Squad, e cabe quando o posicionamento é do ramo Linha.</li>' +
        '<li><strong>Não cria Squad:</strong> avaliar a adequação não cadastra, não cria e não associa nenhuma Squad.</li>';
    }
    function renderComoOMotorSquadDecide(abertoPorPadrao) {
      var h = '<details class="avp-form-card avp-motor-explica"' + (abertoPorPadrao ? ' open' : '') + '><summary><strong>Como este motor decide</strong></summary>';
      h += '<ul class="avp-motor-explica-lista">';
      h += '<li><strong>Dois eixos, depois a combinação:</strong> o <em>Eixo A</em> (necessidade de capacidade dedicada) e o <em>Eixo B</em> (condições para funcionar como squad) são calculados separadamente, cada um pelas respostas de S1–S8. A <em>Combinação</em> lê só os dois resultados dos eixos — nunca S1–S8 diretamente — e produz a recomendação de gestão por Squad (Eixo A + Eixo B = recomendação).</li>';
      h += '<li><strong>Precedência:</strong> dentro de cada grupo, as regras são lidas de cima para baixo e a <em>primeira</em> cujas condições forem verdadeiras decide. Nunca é soma, pontuação ou percentual de respostas SIM. Por exemplo, S7 = NÃO tem uma regra própria no Eixo B, antes das demais.</li>';
      h += '<li><strong>Independente do motor P1–P16:</strong> este motor não lê a classificação arquitetural e a classificação não lê este resultado.</li>';
      h += '<li><strong>O que você pode mudar aqui:</strong> só a resposta esperada (SIM ou NÃO) de cada condição sobre S1–S8. As condições da Combinação, a ordem das regras e quais perguntas cada uma usa aparecem para leitura. A redação dos resultados é editada em "Editar textos dos vereditos".</li>';
      h += '<li><strong>Simular impacto:</strong> recalcula, só na tela, as avaliações de squad já concluídas com as regras que você está editando e mostra quais mudariam. Não grava nada e não altera nenhuma avaliação.</li>';
      h += '<li><strong>Rascunho × publicação:</strong> "Salvar rascunho" guarda a edição sem efeito para quem avalia. Só "Confirmar publicação" faz as regras valerem — para as próximas avaliações. As já concluídas só mudam se alguém pedir o reprocessamento.</li>';
      h += '</ul></details>';
      return h;
    }
    function renderCondicaoEditavel(cond, leafRefs, prefixo) {
      if (Array.isArray(cond.all)) {
        return '<div class="sq-cond-grupo"><p class="sq-cond-rotulo">' + prefixo + 'SE TODAS estas condições forem verdadeiras:</p>' +
          cond.all.map(function (c) { return renderCondicaoEditavel(c, leafRefs, prefixo + '　'); }).join('') + '</div>';
      }
      if (Array.isArray(cond.any)) {
        return '<div class="sq-cond-grupo"><p class="sq-cond-rotulo">' + prefixo + 'SE QUALQUER uma destas condições for verdadeira:</p>' +
          cond.any.map(function (c) { return renderCondicaoEditavel(c, leafRefs, prefixo + '　'); }).join('') + '</div>';
      }
      if (cond.not) {
        return '<div class="sq-cond-grupo"><p class="sq-cond-rotulo">' + prefixo + 'SE NÃO for verdade que:</p>' + renderCondicaoEditavel(cond.not, leafRefs, prefixo + '　') + '</div>';
      }
      var campo = cond.campo || cond.pergunta;
      /* Condição da COMBINAÇÃO: lê o resultado de um eixo (Demonstrada,
         Presentes…), não SIM/NÃO. Um seletor SIM/NÃO aqui mostrava "SIM" para
         um valor que não é SIM nem NÃO e, ao mexer, gravaria um valor inválido
         — por isso aparece só para leitura, com o rótulo do resultado. */
      if (ROTULO_EIXO[campo]) {
        var rot = window.faMotorSquad.conteudoTexto(String(cond.valor || '')).rotulo;
        return '<div class="sq-cond-folha sq-cond-folha--legivel sq-cond-folha--leitura">' +
          '<p class="sq-cond-pergunta"><strong>' + esc(ROTULO_EIXO[campo]) + '</strong></p>' +
          '<p class="sq-cond-resposta">resultado é <strong>' + esc(rot || cond.valor) + '</strong> <span class="sq-cond-somente-leitura">(somente leitura)</span></p></div>';
      }
      var id = leafRefs.length;
      leafRefs.push(cond);
      var valorAtual = (cond.valor != null ? cond.valor : cond.resposta || 'SIM').toUpperCase();
      var q = perguntaDoMotorSquad(campo);
      return '<div class="sq-cond-folha sq-cond-folha--legivel">' +
        '<p class="sq-cond-pergunta"><strong>' + esc(campo) + '</strong>' + (q.titulo ? ' — ' + esc(q.titulo) : '') + '</p>' +
        '<label class="sq-cond-resposta">a resposta é ' +
        '<select class="sq-cond-select" data-leaf-id="' + id + '" aria-label="Resposta esperada em ' + esc(campo) + (q.titulo ? ' — ' + esc(q.titulo) : '') + '">' +
        '<option value="SIM"' + (valorAtual === 'SIM' ? ' selected' : '') + '>SIM</option>' +
        '<option value="NAO"' + (valorAtual === 'NAO' ? ' selected' : '') + '>NÃO</option>' +
        '</select></label>' +
        (q.texto ? '<p class="sq-cond-texto">' + esc(q.texto) + '</p>' : '') +
        '</div>';
    }
    function renderGrupoRegras(titulo, regras, leafRefs) {
      var html = '<div class="avp-form-card"><h4>' + esc(titulo) + '</h4>';
      regras.slice().sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); }).forEach(function (regra) {
        var rotuloResultado = window.faMotorSquad.conteudoTexto(regra.resultado).rotulo;
        html += '<div class="sq-regra-card"><p class="sq-regra-codigo">' + esc(regra.codigo) + ' (ordem ' + esc(regra.ordem) + ') → resultado <strong>' + esc(rotuloResultado || regra.resultado) + '</strong></p>';
        html += renderCondicaoEditavel(regra.condicoes, leafRefs, '');
        html += '</div>';
      });
      html += '</div>';
      return html;
    }
    function renderMotorEditarRegras() {
      var c = state.motorConfig;
      c.leafRefs = []; /* recriado a cada render — os <select> abaixo indexam nele por posição */
      var html = '<div class="avp-form-card"><h3>Editar regras do motor de squad</h3>';
      html += '<p class="avp-decisao-aviso">Alterar o valor esperado (SIM/NÃO) de qualquer condição muda a LÓGICA do motor — ao publicar, isso cria uma motorSquadVersion nova ' +
        'e não afeta avaliações já concluídas. Antes de publicar, é preciso simular o impacto sobre as avaliações já concluídas.</p></div>';
      html += renderComoOMotorSquadDecide(false);
      html += renderGrupoRegras('Eixo A — Necessidade de capacidade dedicada', c.regras.eixoA, c.leafRefs);
      html += renderGrupoRegras('Eixo B — Condições para funcionar como squad', c.regras.eixoB, c.leafRefs);
      html += renderGrupoRegras('Combinação — Eixo A + Eixo B = Recomendação de gestão por Squad', c.regras.combinacao, c.leafRefs);
      if (c.erro) html += '<p class="avp-error-msg">' + esc(c.erro) + '</p>';
      html += '<div class="avp-actions-footer">';
      html += '<button class="btn" id="sqMotorSalvarRascunhoBtn"' + (c.salvando ? ' disabled' : '') + '>SALVAR RASCUNHO</button>';
      html += '<button class="btn btn--primary" id="sqMotorSimularBtn"' + (c.salvando ? ' disabled' : '') + '>SIMULAR IMPACTO</button>';
      html += '<button class="avp-voltar-link" id="sqMotorCancelarEdicaoBtn"' + (c.salvando ? ' disabled' : '') + '>← Voltar para Adequação à Gestão por Squad (S1–S8)</button>';
      html += '</div>';
      return html;
    }
    function bindMotorEditarRegras() {
      var c = state.motorConfig;
      wrap.querySelectorAll('.sq-cond-select').forEach(function (sel) {
        sel.addEventListener('change', function () {
          c.sujo = true;
          c.leafRefs[Number(sel.dataset.leafId)].valor = sel.value;
        });
      });
      byId('sqMotorCancelarEdicaoBtn').addEventListener('click', function () { sqSairComAviso(c, voltarPainelMotorConfig); });
      byId('sqMotorSalvarRascunhoBtn').addEventListener('click', function () {
        if (c.salvando) return;
        c.salvando = true;
        render();
        window.faMotorSquad.salvarRascunhoRegras(c.regras, sessaoAtual(), function (err) {
          c.salvando = false;
          if (err) { c.erro = 'Não foi possível salvar o rascunho. Tente novamente.'; render(); return; }
          state.motorConfig.flash = '✓ Rascunho de regras salvo.';
          voltarPainelMotorConfig();
        }, c.versaoBase);
      });
      byId('sqMotorSimularBtn').addEventListener('click', function () {
        var concluidas = state.itens.filter(function (it) { return !it.excluido && it.status === 'concluido'; });
        var simulacao = window.faMotorSquad.simular(c.regras, concluidas);
        var validacao = window.faMotorSquad.validarRegrasCompletas(c.regras);
        state.motorConfig = { sub: 'simulacao', regras: c.regras, versaoBase: c.versaoBase, simulacao: simulacao, validacao: validacao, salvando: false };
        render();
      });
    }

    /* ---- SIMULAÇÃO (item 15) ---- */
    function renderMotorSimulacao() {
      var c = state.motorConfig;
      var s = c.simulacao;
      var html = '<div class="avp-form-card"><h3>Simulação de impacto</h3>';
      html += '<p class="avp-decisao-aviso">Nenhuma avaliação histórica foi alterada — isto é só uma simulação sobre as avaliações já concluídas, com a regra candidata.</p>';
      html += '<p class="avp-motor-sim-explica">Estas regras ainda são um rascunho: nada do que está abaixo vale para ninguém. Se você publicar, as regras passam a valer para as próximas avaliações; as já concluídas só mudam se alguém pedir o reprocessamento.</p>';
      html += '<p>' + esc(s.totalAnalisadas) + ' avaliaç' + (s.totalAnalisadas === 1 ? 'ão analisada' : 'ões analisadas') + '</p>';
      html += '<p>' + esc(s.mantidas) + ' manteriam o mesmo resultado</p>';
      html += '<p>' + esc(s.mudariam.length) + ' mudariam de resultado</p>';
      html += '</div>';
      if (s.mudariam.length) {
        html += '<div class="avp-form-card"><h4>Avaliações que mudariam</h4>';
        html += '<div class="table-scroll-wrap"><table class="admin-table"><thead><tr><th>Item</th><th>Atual</th><th>Nova regra</th></tr></thead><tbody>';
        s.mudariam.forEach(function (m) {
          html += '<tr><td data-label="Item">' + esc(m.itemNome) + '</td>' +
            '<td data-label="Atual">' + esc(window.faMotorSquad.conteudoTexto(m.atual).rotulo) + '</td>' +
            '<td data-label="Nova regra">' + esc(window.faMotorSquad.conteudoTexto(m.nova).rotulo) + '</td></tr>';
        });
        html += '</tbody></table></div></div>';
      }
      var invalida = c.validacao && !c.validacao.valida;
      if (invalida) html += renderValidacaoInvalida(c.validacao);
      if (c.erro) html += '<p class="avp-error-msg">' + esc(c.erro) + '</p>';
      html += '<div class="avp-actions-footer">';
      html += '<button class="avp-voltar-link" id="sqMotorVoltarEdicaoBtn"' + (c.salvando ? ' disabled' : '') + '>← Voltar para Editar regras</button>';
      html += '<button class="btn btn--primary" id="sqMotorConfirmarPublicarBtn"' + (c.salvando || invalida ? ' disabled' : '') + '>' +
        (c.salvando ? 'PUBLICANDO…' : 'CONFIRMAR PUBLICAÇÃO') + '</button>';
      html += '</div>';
      return html;
    }
    /* Trava de publicação (ver validarRegrasCompletas em motor-squad.js):
       mostra quantas das 256 combinações completas de S1–S8 ficariam sem
       resultado e as primeiras delas, para quem editou achar a condição que
       abriu o buraco. O rascunho continua salvo; só não vira versão. */
    var MAX_EXEMPLOS_INVALIDOS = 8;
    function renderValidacaoInvalida(v) {
      var html = '<div class="avp-form-card sq-motor-validacao" id="sqMotorValidacao">';
      html += '<h4>Estas regras não podem ser publicadas</h4>';
      if (v.estrutura.length) {
        html += '<p class="avp-error-msg">O conjunto de regras está incompleto:</p><ul>';
        v.estrutura.forEach(function (msg) { html += '<li>' + esc(msg) + '</li>'; });
        html += '</ul>';
      } else {
        html += '<p class="avp-error-msg">' + esc(v.invalidas.length) + ' das ' + esc(v.totalCombinacoes) +
          ' combinações possíveis de respostas S1–S8 ficariam sem resultado. Toda combinação completa precisa chegar a um resultado no Eixo A, no Eixo B e na recomendação de gestão por Squad.</p>';
        html += '<p>Exemplos de respostas sem resultado:</p><ul class="sq-motor-validacao-lista">';
        v.invalidas.slice(0, MAX_EXEMPLOS_INVALIDOS).forEach(function (inv) {
          html += '<li><strong>' + esc(inv.respostas) + '</strong> — sem resultado em: ' + esc(inv.semResultadoEm.join(', ')) + '</li>';
        });
        html += '</ul>';
        if (v.invalidas.length > MAX_EXEMPLOS_INVALIDOS) html += '<p>…e mais ' + esc(v.invalidas.length - MAX_EXEMPLOS_INVALIDOS) + '.</p>';
      }
      html += '<p>Volte para "Editar regras" e ajuste as condições. O rascunho pode ser salvo assim mesmo; ele só não pode ser publicado.</p>';
      html += '</div>';
      return html;
    }
    function bindMotorSimulacao() {
      var c = state.motorConfig;
      byId('sqMotorVoltarEdicaoBtn').addEventListener('click', function () { voltarParaEditarRegrasSquad(c); });
      byId('sqMotorConfirmarPublicarBtn').addEventListener('click', function () {
        if (c.salvando) return;
        c.salvando = true;
        render();
        window.faMotorSquad.publicarRegras(c.regras, sessaoAtual(), function (err, info) {
          c.salvando = false;
          if (err === 'regras-invalidas') {
            c.validacao = info;
            render();
            return;
          }
          if (err === 'conflito') {
            state.motorConfig = {
              sub: 'conflito-publicacao', regras: c.regras,
              versaoBase: info.versaoBase, versaoAtual: info.versaoAtual, salvando: false
            };
            render();
            return;
          }
          if (err) { c.erro = 'Não foi possível publicar. Tente novamente.'; render(); return; }
          state.motorConfig = { sub: 'painel', flash: info && info.semMudanca
            ? 'As regras publicadas já são idênticas às do rascunho — nenhuma versão nova foi criada.'
            : '✓ Nova versão das regras publicada com sucesso.' };
          render();
        });
      });
    }

    /* ---- CONFLITO DE PUBLICAÇÃO (edição concorrente — mesmo mecanismo de
       avaliacao-produto.js/motor-arquitetura.js) — nunca oferece
       sobrescrever silenciosamente. */
    function renderMotorConflitoPublicacao() {
      var c = state.motorConfig;
      var html = '<div class="avp-form-card"><h3>Conflito de publicação</h3>';
      html += '<p class="avp-error-msg">Não foi possível publicar porque o motor foi alterado por outro usuário desde que você iniciou esta edição.</p>';
      html += '<p>Sua versão base: <strong>' + esc(c.versaoBase) + '</strong></p>';
      html += '<p>Versão publicada atual: <strong>' + esc(c.versaoAtual) + '</strong></p>';
      html += '</div>';
      html += '<div class="avp-actions-footer">';
      html += '<button class="btn btn--primary" id="sqMotorConflitoRecarregarBtn">RECARREGAR VERSÃO ATUAL</button>';
      html += '<button class="btn" id="sqMotorConflitoCompararBtn">COMPARAR ALTERAÇÕES</button>';
      html += '<button class="btn" id="sqMotorConflitoDescartarBtn">DESCARTAR MEU RASCUNHO</button>';
      html += '</div>';
      return html;
    }
    function bindMotorConflitoPublicacao() {
      var c = state.motorConfig;
      byId('sqMotorConflitoRecarregarBtn').addEventListener('click', function () {
        window.faMotorSquad.descartarRascunhoRegras(function () {
          state.motorConfig = {
            sub: 'editar-regras', regras: window.faMotorSquad.iniciarOuObterRascunhoRegras(),
            versaoBase: window.faMotorSquad.versaoBaseDoRascunho(), salvando: false
          };
          render();
        });
      });
      byId('sqMotorConflitoCompararBtn').addEventListener('click', function () {
        var atuais = window.faMotorSquad.regrasDaVersao(window.faMotorSquad.versaoAtual());
        var alteradas = window.faMotorSquad.diffRegras(atuais, c.regras);
        state.motorConfig = {
          sub: 'comparar-alteracoes', regras: c.regras, versaoBase: c.versaoBase,
          versaoAtual: c.versaoAtual, alteradas: alteradas
        };
        render();
      });
      byId('sqMotorConflitoDescartarBtn').addEventListener('click', function () {
        window.faMotorSquad.descartarRascunhoRegras(function (err) {
          if (err) { sqAlert('Não foi possível descartar o rascunho. Tente novamente.'); return; }
          state.motorConfig = { sub: 'painel', flash: 'Rascunho descartado.' };
          render();
        });
      });
    }

    /* ---- COMPARAR ALTERAÇÕES (rascunho vs. versão publicada agora) ---- */
    function renderMotorCompararAlteracoes() {
      var c = state.motorConfig;
      var html = '<div class="avp-form-card"><h3>Comparação: seu rascunho × versão publicada atual</h3>';
      html += '<p class="avp-decisao-aviso">Sua versão base: ' + esc(c.versaoBase) + ' · Versão publicada atual: ' + esc(c.versaoAtual) + '</p></div>';
      if (!c.alteradas.length) {
        html += '<div class="avp-form-card"><p class="admin-empty">Nenhuma diferença lógica entre seu rascunho e a versão publicada atual.</p></div>';
      } else {
        c.alteradas.forEach(function (alt) {
          html += '<div class="avp-form-card sq-regra-card"><p class="sq-regra-codigo">' + esc(alt.grupo) + ' — Regra ' + esc(alt.codigo) + '</p>';
          html += '<p><strong>Publicada agora:</strong> ' + (alt.antigo ? esc(JSON.stringify(alt.antigo)) : '<em>(regra removida no seu rascunho)</em>') + '</p>';
          html += '<p><strong>No seu rascunho:</strong> ' + (alt.novo ? esc(JSON.stringify(alt.novo)) : '<em>(regra não existe no seu rascunho)</em>') + '</p></div>';
        });
      }
      html += '<div class="avp-actions-footer">';
      html += '<button class="avp-voltar-link" id="sqMotorCompararVoltarBtn">← Voltar para o conflito de publicação</button>';
      html += '</div>';
      return html;
    }
    function bindMotorCompararAlteracoes() {
      var c = state.motorConfig;
      byId('sqMotorCompararVoltarBtn').addEventListener('click', function () { voltarParaConflitoSquad(c); });
    }

    /* ---- EDITAR TEXTOS (publicação imediata, nunca versiona o motor) ---- */
    function renderMotorEditarTextos() {
      var c = state.motorConfig;
      var html = '<div class="avp-form-card"><h3>Editar textos dos vereditos</h3>';
      html += '<p class="avp-decisao-aviso">Alterar só a redação exibida — nunca muda a lógica do motor nem a versão publicada, e é aplicado imediatamente a todas as avaliações que já tiverem esse código.</p></div>';
      CODIGOS_TEXTO_MOTOR.forEach(function (codigo) {
        var t = c.textos[codigo] || { rotulo: '', interpretacao: '' };
        html += '<div class="avp-form-card"><p class="avp-alt-label">Código: <strong>' + esc(codigo) + '</strong> <span class="avp-config-readonly-tag">(somente leitura)</span></p>';
        html += '<div class="avp-field"><label>Rótulo</label><input type="text" class="sq-texto-rotulo" data-codigo="' + codigo + '" value="' + esc(t.rotulo) + '"></div>';
        html += '<div class="avp-field"><label>Interpretação</label><textarea class="sq-texto-interpretacao" data-codigo="' + codigo + '" rows="2">' + esc(t.interpretacao) + '</textarea></div>';
        html += '</div>';
      });
      if (c.flash) html += '<p class="avp-flash-success">' + esc(c.flash) + '</p>';
      if (c.erro) html += '<p class="avp-error-msg">' + esc(c.erro) + '</p>';
      html += '<div class="avp-actions-footer">';
      html += '<button class="btn btn--primary" id="sqMotorPublicarTextosBtn"' + (c.salvando ? ' disabled' : '') + '>' +
        (c.salvando ? 'PUBLICANDO…' : 'PUBLICAR TEXTOS') + '</button>';
      html += '<button class="avp-voltar-link" id="sqMotorCancelarTextosBtn"' + (c.salvando ? ' disabled' : '') + '>← Voltar para Adequação à Gestão por Squad (S1–S8)</button>';
      html += '</div>';
      return html;
    }
    function bindMotorEditarTextos() {
      var c = state.motorConfig;
      wrap.querySelectorAll('.sq-texto-rotulo').forEach(function (input) {
        input.addEventListener('input', function () {
          c.sujo = true;
          c.textos[input.dataset.codigo] = c.textos[input.dataset.codigo] || {};
          c.textos[input.dataset.codigo].rotulo = input.value;
        });
      });
      wrap.querySelectorAll('.sq-texto-interpretacao').forEach(function (ta) {
        ta.addEventListener('input', function () {
          c.sujo = true;
          c.textos[ta.dataset.codigo] = c.textos[ta.dataset.codigo] || {};
          c.textos[ta.dataset.codigo].interpretacao = ta.value;
        });
      });
      byId('sqMotorCancelarTextosBtn').addEventListener('click', function () { sqSairComAviso(c, voltarPainelMotorConfig); });
      byId('sqMotorPublicarTextosBtn').addEventListener('click', function () {
        if (c.salvando) return;
        c.salvando = true;
        render();
        window.faMotorSquad.salvarTextos(c.textos, sessaoAtual(), function (err) {
          c.salvando = false;
          if (err) { c.erro = 'Não foi possível publicar os textos. Tente novamente.'; render(); return; }
          state.motorConfig = { sub: 'painel', flash: '✓ Textos publicados com sucesso.' };
          render();
        });
      });
    }

    /* ---- AUDITORIA ---- */
    /* Config de conteúdo — re-renderiza quando uma nova versão de S1-S8 é
       publicada (mesmo princípio de avaliacao-produto.js: eixo só de
       apresentação, nunca decide se reprocessa nada). onMudanca chama o
       callback também na primeira leitura (mesmo sem nenhuma publicação
       ainda) — sem o guard !wrap.hidden, isso preenchia a #adminAvaliacaoSquad
       inteira (inclusive .avp-total e outras classes reaproveitadas de
       avaliacao-produto.js) por trás do hidden, ambíguo pra qualquer consulta
       por essas classes fora deste módulo; as funções públicas (abrirLista/
       iniciarOuAbrirParaItem) já chamam render() de novo ao mostrar o painel,
       então pular aqui enquanto está oculto não perde nenhuma atualização. */
    window.faQuestionarios.onMudanca(CODIGO_QUESTIONARIO, function () { if (!wrap.hidden) render(); });
    /* Idem para o motor de squad — republicar regras/textos só reflete na
       tela enquanto ela está de fato visível (mesmo guard, mesmo motivo). */
    window.faMotorSquad.onMudanca(function () { if (!wrap.hidden) render(); });

    /* ===================== CARGA ===================== */
    var refItens = null, refArquitetura = null, cargaLigada = false;
    function aoChegarItens(snap) {
      var arr = [];
      snap.forEach(function (c) { arr.push(Object.assign({ _key: c.key }, c.val())); });
      state.itens = arr;
      state.itensCarregados = true;
      if (state.pendenteItem) resolverPendenteItem();
      else if (state.tela === 'carregando') resolverPendente();
      else if (state.tela === 'lista' && !wrap.hidden) render();
    }
    function aoFalharItens(err) {
      state.itensCarregados = true;
      if (state.pendenteItem) resolverPendenteItem();
      else if (state.tela === 'carregando') resolverPendente(); /* sem as avaliações: "não encontrada", nunca "Carregando…" para sempre */
      console.error('[avaliacao-squad] erro ao carregar avaliacoes-squad:', err);
    }
    /* Leitura ao vivo de avaliacoes-produto só pra alimentar a busca de item
       já cadastrado (Parte A) — nunca usada pra decidir nada de squad, só
       pra listar itens existentes e mostrar a classificação atual como
       contexto. Reagir só na tela form-inicial (mesmo guard de !wrap.hidden
       das outras leituras), pra não custar render fora dela. */
    function aoChegarArquitetura(snap) {
      var arr = [];
      snap.forEach(function (c) { arr.push(Object.assign({ _key: c.key }, c.val())); });
      state.itensArquitetura = arr;
      state.itensArquiteturaCarregados = true;
      if (state.tela === 'form-inicial' && !wrap.hidden) render();
    }
    function aoFalharArquitetura(err) {
      state.itensArquiteturaCarregados = true;
      console.error('[avaliacao-squad] erro ao carregar avaliacoes-produto (busca de item):', err);
    }
    /* I2: o interruptor (os dois modos: o ADMIN o mostra e altera) e, no operacional, o Posicionamento gravado —
       vigente por item, avaliações e decisões. Cada leitura recusada vira "não foi possível verificar". */
    var ouvintesI2 = [];
    function ouvirI2(caminho, aoChegar, aoFalhar) {
      var r = db().ref(caminho);
      var ok = function (snap) { aoChegar(snap.val()); redesenharI2(); };
      var falha = function (err) { console.error('[avaliacao-squad] não foi possível ler ' + caminho + ':', err); aoFalhar(); redesenharI2(); };
      r.on('value', ok, falha);
      ouvintesI2.push(function () { r.off('value', ok); });
    }
    /* redesenha com o que chegou, mas nunca tira o foco de quem está escrevendo uma justificativa (o próximo
       redesenho mostra o aviso atualizado) */
    function redesenharI2() {
      if (wrap.hidden || ['checklist', 'resultado', 'form-inicial', 'motor-config'].indexOf(state.tela) === -1) return; /* só as telas que mostram o Posicionamento ou o interruptor */
      var f = document.activeElement;
      if (f && wrap.contains(f) && /^(TEXTAREA|INPUT)$/.test(f.tagName)) return;
      render();
    }
    var posicOuvido = false;
    function ligarCargaI2() {
      if (modo !== 'operacional') return;
      ouvirI2('posicionamento-vigente-por-item', function (v) { state.posic.vig = v || {}; }, function () { state.posic.erro = true; });
      ouvirI2('avaliacoes-posicionamento', function (v) { state.posic.av = v || {}; }, function () { state.posic.erro = true; });
      ouvirI2('posicionamento-decisoes', function (v) { state.posic.dec = v || {}; }, function () { state.posic.erro = true; });
      if (window.faPosicionamentos) { window.faPosicionamentos.iniciar(); if (!posicOuvido) { posicOuvido = true; window.faPosicionamentos.onMudanca(redesenharI2); } }
    }
    function ligarCarga() {
      if (cargaLigada) return;
      cargaLigada = true;
      refItens = db().ref(NODE);
      refItens.on('value', aoChegarItens, aoFalharItens);
      refArquitetura = db().ref(NODE_ARQUITETURA);
      refArquitetura.on('value', aoChegarArquitetura, aoFalharArquitetura);
      ligarCargaI2();
    }
    function desligarCarga() {
      try { if (refItens) refItens.off('value', aoChegarItens); } catch (e) { /* já cancelada pelo banco */ }
      try { if (refArquitetura) refArquitetura.off('value', aoChegarArquitetura); } catch (e) { /* idem */ }
      ouvintesI2.forEach(function (f) { try { f(); } catch (e) { /* idem */ } });
      ouvintesI2 = [];
      refItens = null; refArquitetura = null; cargaLigada = false;
    }
    ligarCarga();

    /* ===================== SESSÃO =====================
       Quem sai leva junto o que era dele: a tela aberta, as avaliações já lidas e o rascunho.
       O painel volta oculto e a Arquitetura volta ao início; as leituras do banco dependem de
       quem é a pessoa, então são desligadas e só religadas quando há sessão. */
    function emailDaSessao() {
      var s = window.faAuth && window.faAuth.getSession && window.faAuth.getSession();
      return s && s.email ? String(s.email).toLowerCase() : null;
    }
    var pessoaDaTela = emailDaSessao();
    function resetarPorSessao() {
      desligarCarga();
      var novo = novoEstado();
      Object.keys(state).forEach(function (k) { delete state[k]; });
      Object.assign(state, novo);
      wrap.hidden = true;
      wrap.innerHTML = '';
      var arqWrap = vizinho();
      if (arqWrap) arqWrap.hidden = false;
      trocarIdentidade(false);
    }
    function aoMudarSessao() {
      var pessoa = emailDaSessao();
      var trocouPessoa = !!pessoaDaTela && pessoaDaTela !== pessoa;
      pessoaDaTela = pessoa;
      if (trocouPessoa) resetarPorSessao();
      if (pessoa) ligarCarga();
    }
    ['fa-auth-ready', 'fa-auth-change', 'fa-avaliacao-ready'].forEach(function (ev) {
      window.addEventListener(ev, aoMudarSessao);
    });
    /* Operacional: a navegação da aba AVALIAÇÃO é por endereço (#avaliacoes…) e a do Squad é
       interna; qualquer troca de endereço (Voltar do navegador, menu, link) é a pessoa saindo
       do Squad — devolve a área das avaliações em vez de deixar as duas telas abertas. */
    if (modo === 'operacional') {
      window.addEventListener('hashchange', function () {
        var sq = sqDoEndereco();
        if (sq === null) { if (!wrap.hidden) voltarParaArquitetura(); return; }
        aplicarEndereco(sq);
      });
      /* F5 / link direto em #arquitetura?sq=…: este módulo pode montar depois de a lista ler o endereço */
      if (sqDoEndereco()) aplicarEndereco(sqDoEndereco());
    }
    return api;
  }

  /* Idempotente: cada instância monta uma vez só (já montada → nada; montarSquad também recusa o mesmo wrap). */
  window.faInitAvaliacaoSquad = function (opcoes) {
    if (opcoes && opcoes.modo === 'operacional') {
      if (window.faAvaliacaoSquad) return;
      var op = montarSquad({ wrapId: 'avaliacoesSquad', modo: 'operacional', vizinhoId: 'avaliacoesPainel' });
      if (op) window.faAvaliacaoSquad = op;
      return;
    }
    if (window.faAvaliacaoSquadAdmin) return;
    var adm = montarSquad({ wrapId: 'adminAvaliacaoSquad', modo: 'admin', vizinhoId: 'adminAvaliacaoProduto' });
    if (adm) window.faAvaliacaoSquadAdmin = adm;
  };
  /* Carga direta em #arquitetura?sq=… (F5, link): em máquina lenta o roteador e avaliacao-produto.js abrem a página
     antes de este arquivo carregar, e aí ninguém monta a instância operacional — monta-se sozinha; quem abre a
     tela do endereço continua sendo aplicarEndereco(). */
  if (/^#(?:arquitetura|avaliacoes)\?(.*&)?sq=/.test(location.hash || '')) window.faInitAvaliacaoSquad({ modo: 'operacional' });
})();
