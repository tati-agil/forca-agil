/* Força Ágil — Manual (ADMIN › Manual)
 *
 * Documentação para PESSOAS: o que cada área faz, quem pode usar, por que as principais regras
 * existem, onde está a fonte oficial e qual teste prova o comportamento quando existe um.
 *
 * Este arquivo NÃO é fonte de regra nenhuma: nada aqui é lido por outro módulo, nem decide
 * acesso ou comportamento. Quem decide é o código (auth.js, router.js…), as regras do banco
 * (database.rules.json) e, para conceitos, ADMIN › Taxonomia. Quando o Manual e essas fontes
 * divergirem, as fontes estão certas e o Manual precisa ser corrigido.
 *
 * Carregado sob demanda por admin.js na primeira vez que a aba Manual é aberta (quem nunca abre
 * a aba não baixa este arquivo). Referência técnica (banco, módulos, deploy) fica fora do site,
 * em docs/referencia-tecnica.md. */
(function () {
  'use strict';

  /* As quatro dimensões de acesso. Não formam uma escada: cada pessoa tem um valor em cada uma. */
  var DIMENSOES = [
    { id: 'autenticacao', nome: 'Autenticação', valores: 'sem sessão · com sessão',
      texto: 'Todo o site exige entrar com e-mail @previ.com.br. Sem sessão a pessoa só vê a tela de entrar, cadastrar e recuperar senha.' },
    { id: 'participacao', nome: 'Participação no programa', valores: 'cadastrada · inscrita confirmada',
      texto: 'Com sessão, a pessoa é só cadastrada até o admin confirmar a inscrição dela numa turma. Manifestar interesse não muda o acesso; a confirmação é que libera Conteúdos, Treinamento e "Avaliar oficina". Admin conta como inscrita.' },
    { id: 'perfil', nome: 'Perfil funcional', valores: 'Facilitador · Diretor · Avaliação · Avaliação + Configuração · equipe de turma · convidado do Painel do Programa',
      texto: 'Listas próprias, independentes da participação e entre si. Cada uma libera só a sua área: Facilitador abre "Minhas Facilitações"; Diretor vê eventos reservados a diretores; Avaliação e Avaliação + Configuração abrem a Avaliação de Produto/Serviço; a equipe de uma turma (responsável ou facilitador) conduz aquela turma; o convidado do Painel do Programa só consulta o painel.' },
    { id: 'admin', nome: 'Privilégio administrativo', valores: 'Admin · super-admin',
      texto: 'Admin entra no painel ADMIN completo. Super-admin é admin que também gerencia a lista de administradores.' },
  ];

  /* Estados de uma pessoa numa turma e as ações que mudam o estado (conferido em app.js e admin.js). */
  var ESTADOS = [
    { id: 'sem', nome: 'Sem registro', texto: 'Ainda não se manifestou nesta turma.' },
    { id: 'interessada', nome: 'Interessada', texto: 'Clicou em "Tenho interesse" ou foi adicionada assim pelo admin. Não muda o acesso.' },
    { id: 'inscrita', nome: 'Inscrita', texto: 'Confirmada pelo admin. É o que libera Conteúdos, Treinamento e "Avaliar oficina". Só pode estar inscrita em uma turma por vez.' },
    { id: 'removida', nome: 'Removida', texto: 'Saiu da turma. O registro fica, com motivo, data e destino (lista de espera, outra turma, substituída ou saiu).' },
  ];
  var TRANSICOES = [
    { de: 'Sem registro', para: 'Interessada', acao: '"Tenho interesse" (a pessoa) ou "＋ Participante" (admin)' },
    { de: 'Sem registro', para: 'Inscrita', acao: '"＋ Participante" como Inscrita (admin)' },
    { de: 'Interessada', para: 'Inscrita', acao: '"Confirmar" (admin)' },
    { de: 'Inscrita', para: 'Interessada', acao: '"Desconfirmar" (admin)' },
    { de: 'Interessada', para: 'Removida', acao: '"Remover interesse" (a pessoa) ou "Remover" (admin)' },
    { de: 'Inscrita', para: 'Removida', acao: '"Remover" (admin), ou automático ao ser confirmada em outra turma' },
    { de: 'Removida', para: 'Interessada ou Inscrita', acao: 'Readicionada pela pessoa (turma aberta) ou pelo admin' },
  ];

  /* Cada área responde: o que é, quem usa, o que importa saber, onde está a fonte, que teste prova. */
  var AREAS = [
    { id: 'acesso', titulo: 'Entrar, sessão e acesso',
      oque: 'Cadastro, login, recuperação de senha e a decisão de quem vê cada página.',
      quem: 'Todo mundo (autenticação).',
      importante: [
        'Cadastro só com e-mail @previ.com.br. Quem se cadastra recebe um e-mail de verificação e só entra depois de confirmar; conta criada pelo admin já entra liberada.',
        'Criar conta para colaboradora (Cadastrados) pede a sua senha de admin antes de começar: com a senha errada, nada é criado. O cadastro só é gravado depois que o site volta para a sua sessão. Se algo falhar no meio, a mensagem diz que a conta ficou incompleta (existe o login, não o cadastro): não crie de novo — a pessoa entra com a senha padrão, confirma o e-mail e completa o cadastro.',
        'Quem tem login mas não tem cadastro no site não entra nos módulos: com o e-mail ainda não confirmado, vê o pedido de confirmação; com o e-mail confirmado, vê só "Complete seu cadastro" (nome e área) e depois passa pelas verificações de sempre.',
        'Cadastros (fa-users) são protegidos pelo banco: só a administração geral muda ou apaga um cadastro (bloquear, liberar, editar, corrigir e-mail). Cada pessoa só cria o próprio cadastro e não consegue se liberar, se desbloquear nem apagar o próprio registro. E-mail com acento é cadastrado pela administração (Criar conta).',
        '"Ainda não sei" não é "não tem acesso": enquanto a inscrição, a lista de admins ou o acesso à Avaliação ainda estão chegando (rede lenta da sala), o site espera em vez de expulsar a pessoa.',
        'O site nunca fica com a tela preta: enquanto espera mostra "Carregando…", e se a sessão travar recarrega uma vez e pede para entrar de novo.',
      ],
      fonte: ['auth.js e router.js (quem acessa cada página)', 'database.rules.json (quem lê e grava cada dado)'],
      prova: ['teste-tela-preta.js', 'teste-rolagem-decisao-tardia.js', 'teste-checagens-interface.js', 'teste-seguranca-fa-users-1a.js', 'teste-rules-fa-users.js'] },

    { id: 'turmas', titulo: 'Turmas, interesse e lista de espera',
      oque: 'A vitrine de eventos e turmas, o interesse da pessoa, a lista de espera e a inscrição confirmada.',
      quem: 'Quem tem sessão vê a vitrine e manifesta interesse; o admin confirma e remove.',
      importante: [
        'Interesse não dá acesso a nada; só a confirmação do admin torna a pessoa inscrita. "Vagas por turma" no evento vale para todas as turmas dele, e a turma pode ter o próprio número em "Vagas" (vale por cima). Com vagas: interesse + inscrição ocupam vaga; lotada, o card não aceita interesse novo (quem está dentro pode remover) e incluir alguém a mais pelo painel pede motivo, que aparece no selo "Acima das vagas".',
        'Evento que não exige o CMFlex ("Não exige inscrição no CMFlex"): o card não manda ninguém para lá e o Confirmar confirma a vaga direto. Nos que exigem, a inscrição oficial é no CMFlex e o admin confirma quem se inscreveu.',
        'Inscrita não consegue se remover pelo site: o botão fica travado em "✓ Inscrita". Só o admin desconfirma, porque é ele quem sabe se ela continua na turma (no CMFlex, quando o evento o usa).',
        'Formulário Novo/Editar evento: as explicações de cada parâmetro ficam atrás do ⓘ ao lado dele — abre uma por vez, fecha no "Fechar explicação" ou no Esc, sem perder o que foi preenchido. "Público-alvo (Quem participa)" separa as opções que restringem das que só descrevem; "Visível só para diretores e administradores" sai do formulário depois da ativação dos públicos (é o mesmo que Público-alvo = Diretores), a não ser num evento que já a tenha marcada.',
        'Público da turma: a turma segue o público-alvo do evento (o formulário de turma não tem mais o seletor "Só gerentes/Só técnicos" — nenhuma turma o usava; numa turma que tenha um valor antigo gravado, ele continua aparecendo e valendo). Para restringir uma turma a convidados, use a lista de e-mails dela ("Lista de convidados da turma": Sem lista específica, o padrão, ou Restringir a uma lista específica de e-mails); para incluir alguém fora do público, a exceção do ADMIN. O formulário de turma usa as mesmas ajudas ⓘ do de evento (Vagas e Lista de convidados).',
        'Regras de entrada (as mesmas para a pessoa e para ＋ Participante, Confirmar e Mover da fila): público (o "Quem participa" do evento = Gerentes ou Técnicos vale para todas as turmas dele — e, com a ativação dos públicos, também Diretores, as sete categorias de Outros públicos e os dois agrupados; e a turma pode ter o próprio, que se SOMA ao do evento — restringe mais, nunca amplia: "Só gerentes" = quem está na aba Gerentes, de qualquer nível; "Só gerentes executivos" / "Só gerentes de núcleo" = quem está lá com esse nível; "Só técnicos" = quem não está; turma e evento contraditórios = ninguém entra, com aviso no formulário e no card da turma), não aceitar quem já participou de eventos marcados e "Só uma turma por pessoa". O Sorteio tem regras próprias. Em "Editar turma", "Público desta turma": "Seguir as regras do evento" (padrão) ou "Restringir a uma lista específica de e-mails" — a lista da turma se soma às regras do evento (estar nela não libera quem o evento não admite, nem em "Adicionar à turma" em massa — a não ser como exceção, abaixo), e mudar a opção não remove ninguém da turma.',
        'Incluir como exceção (＋ Participante, Confirmar, Mover da fila e "Adicionar à turma" em massa): quando alguém não atende a uma regra do evento ou da turma — cargo (ex.: um assessor num evento de Gerentes, um técnico substituindo um gerente), lista do evento ou da turma, só diretores (ex.: substituto de diretor), participação anterior ou uma turma por pessoa —, o painel não grava calado: mostra cada regra que barra, por extenso, e oferece "Incluir como exceção", com motivo obrigatório. A exceção fica gravada no próprio registro da turma (regras dispensadas, motivo, quem autorizou, quando e qual turma) e aparece na linha como "Exceção autorizada". No lote, "Incluir só quem pode" deixa de fora quem as regras barram. A exceção vale só para aquela turma: não muda o cargo nem a classificação da pessoa, não autoriza outro evento e não dá nem tira acesso ao site (login, liberação e perfis não mudam). A pessoa não consegue criar, mudar nem apagar a exceção; se ela sair da turma, a exceção fica registrada e voltar àquela turma passa de novo pelo admin. O banco recusa a entrada sem exceção de quem está fora do público que ele mesmo confere (cargo, listas, só diretores); participação anterior, uma turma por pessoa e vagas são conferidas pelo painel. Lotada continua pedindo o motivo de "Acima das vagas".',
        'Fora das regras do evento (ADMIN › Eventos, na linha da pessoa): interesse ou inscrição (numa turma por vir) que esbarra em participação anterior ou em "uma turma por pessoa" (por exemplo, registrado antes de a regra existir) ganha o selo, com o motivo. Como o "Fora do público atual", é só um aviso: nada é gravado nem removido, e confirmar quem ainda é interesse pede a exceção. Participantes de turmas já realizadas não ganham selo e não mudam.',
        'No formulário do evento são só duas regras de participação: "Só uma turma por pessoa" (vale para as turmas deste evento) e "Impedir nova participação" (quem tem interesse ou inscrição, não removidos, em turma de um evento marcado — inclusive já realizada — não entra neste evento nem na lista de espera dele; vale também em ＋ Participante, Confirmar e Mover da fila). Para dois eventos se excluírem, marque um no outro. O antigo "Contar turmas de outros eventos" saiu do formulário: bloqueava as mesmas pessoas; onde ainda estiver guardado, o formulário mostra um aviso, ele continua valendo e passa para "Impedir nova participação" na conversão. O bloco "Impedir nova participação" diz no título quantos eventos estão marcados e, aberto, mostra todos os outros eventos do banco, na ordem do painel, com os não publicados no fim (ainda selecionáveis) e as etiquetas "Não publicado" e "Já realizado". Cada lista tem a sua busca; "Marcar todos" e "Desmarcar todos" só mexem no que está à vista, e esconder pela busca não desmarca nada. A seleção é gravada pela chave do evento (renomear não perde nada); um evento que deixou de existir continua na lista, marcado, como "Evento não encontrado", com a etiqueta "Referência antiga" — só sai se você desmarcar.',
        'Confirmar alguém que já é inscrita em outra turma remove a outra inscrição, com aviso antes.',
        'Como a página Turmas explica as regras de entrada (só comunicação; as regras são as mesmas): o público decide quem VÊ; participação anterior, uma turma por pessoa, vagas e inscrições encerradas nunca escondem nada — o botão some e o motivo aparece. Quando o mesmo motivo vale para várias turmas do evento (participação anterior, uma turma por pessoa), ele aparece uma vez no cabeçalho do evento e os cards dizem "Indisponível para você — veja o aviso do evento"; motivos de uma turma só (lotada, a própria turma) ficam no card. A participação anterior cita todos os eventos bloqueadores em que a pessoa tem registro (inscrição confirmada ou interesse registrado) — pelo nome só os que ela pode ver na página; os outros aparecem como "outro evento anterior".',
        'Fora do público atual (ADMIN › Eventos, na linha da pessoa): quem tem interesse ou inscrição numa turma por vir ou em andamento e deixou de atender ao público de hoje — o cargo mudou, o público do evento ou da turma mudou, saiu de uma lista, não é mais diretor — ganha o selo "Fora do público atual" com o motivo por extenso; o card resume os motivos de cargo e de diretores (os de lista continuam no aviso de lista, com "Incluir na lista"). É só um aviso: nada é gravado, ninguém é removido, e manter ou não é decisão sua, com as ações de sempre. Turma já realizada não gera o aviso. Se a lista de gerentes ou de diretores não puder ser lida, o card diz que não dá para verificar, em vez de acusar alguém.',
        'Lista de espera é por evento. Evento ou turma podem ser restritos: a diretores, ou a um público listado pelo admin.',
        'Lista de espera no ADMIN › Eventos: em ordem alfabética pelo nome (quem espera há mais tempo aparece na coluna "Data interesse"). Acima dela, escolha o evento inteiro ou só quem veio de uma turma: "Excel" baixa a planilha, e "Imprimir / PDF" abre a folha para imprimir ou salvar em PDF. A exportação traz quem está esperando agora, não quem já saiu, e não grava nada.',
        '"📊 Excel completo" (ADMIN › Eventos): um arquivo com quatro abas, de todos os eventos. Visão por pessoa: uma linha por pessoa com onde ela está inscrita, onde tem interesse e em que filas espera, e a coluna "Interessada/Inscrita e na lista de espera?": "Sim, inscrita", "Sim, interessada" ou "Não". Para ver os dois grupos juntos, desmarque "Não" no filtro dessa coluna. Quem é inscrita e interessada ao mesmo tempo aparece como "Sim, inscrita". Vínculo com turma cancelada aparece nas colunas, mas não conta nessa classificação. Estado atual: interessadas e inscritas. Lista de espera: quem aguarda agora. Histórico: as movimentações, com a coluna "Fonte do dado". O histórico não guarda toda a trajetória: "Linha do histórico" é o que foi gravado na hora; "Registro da turma" e "Registro da fila" vêm do registro atual da pessoa, que guarda só o último estado. Uma remoção desfeita por nova inscrição na mesma turma, a entrada anterior na mesma fila e o que foi apagado por "excluir registro" ou "excluir turma" não aparecem.',
        'Encerrar ou cancelar uma turma (menu ⋯ da turma) são coisas diferentes. "Encerrar como concluída": a turma foi realizada; o card mostra "Turma realizada" e os certificados são liberados. "Cancelar turma" (também com o interesse aberto): não será realizada; pede o motivo (falta de quórum, decisão da organização, imprevisto operacional ou outro, com justificativa) e registra a data e quem cancelou. Quem vê: quem tem inscrição ou interesse ativo nela vê "Turma cancelada" na página Turmas (na posição normal, se o evento tem outra turma à vista; senão, na seção final "Turmas canceladas") e na Minha Área (inscrição no grupo "Canceladas"; interesse no mesmo lugar, com o aviso); a equipe dela vê em "Canceladas" na área do facilitador, sem o roteiro. Quem não tinha vínculo, quem saiu ou foi transferida e quem só está na lista de espera não veem a turma; o ADMIN e o Excel continuam com tudo. O motivo e a justificativa não aparecem para os participantes. Com evento despublicado, a turma fica fora da página Turmas, mas continua na Minha Área de quem tem vínculo ativo. Ninguém novo entra, não há certificado, e quem estava nela não conta como participante nem fica impedida de entrar em outra turma ou evento. As pessoas continuam registradas e ninguém vai para a lista de espera: para levar alguém a outra turma, use "Remover". O acesso a Conteúdos e Treinamento não muda. O cancelamento não se desfaz pelo painel. Turmas encerradas antes disso continuam como concluídas.',
        'Quem sai de uma turma fica registrado com motivo e destino; nada é apagado sem querer.',
        'Remover com destino (ADMIN › Eventos, "Remover" na linha da pessoa, e "Tirar da lista" na lista de espera): a caixa pergunta "Para onde ela vai?" — Nenhum lugar (só sai), Lista de espera do evento (só ao sair de uma turma, e só quando o evento aceita fila; senão aparece desligada, com o motivo) ou Outra turma, como Interessada ou Inscrita. A lista de turmas de destino é agrupada por evento — há "Turma 1" em vários — e cada opção traz as datas dos encontros, a situação (aberta ou interesse encerrado) e as vagas; turma já realizada não aparece. Pode ser turma de outro evento: valem as regras do evento de destino (público, participação anterior, uma turma por pessoa, vagas), pela mesma porta do ＋ Participante — exceção e lotação pedem motivo. A turma de onde ela está saindo não conta contra ela. O destino é conferido ANTES de tirar a pessoa da origem: se algo barrar, se ela já estiver no destino ou se a gravação falhar, nada muda e ela continua onde estava. Como Inscrita, a inscrição em outra turma sai com aviso (ninguém fica inscrita em duas); inscrita que vai como Interessada é avisada de que perde o acesso até ser confirmada. A data do interesse original vai junto (a ordem de chegada não se perde); a da movimentação, de onde veio, a situação, o motivo e quem fez ficam registrados à parte, e o "↓ Histórico" mostra a saída e a entrada. Na lista de espera há um botão só por pessoa, "Tirar da lista": o motivo "Vai para uma turma" já marca Outra turma, e "Nenhum lugar" é a saída de sempre.',
        'Ao pôr alguém numa turma (＋ Participante como Interessada ou Inscrita, Confirmar, ou o lote do Público restrito), o painel avisa se a pessoa está numa lista de espera e oferece tirá-la de lá na mesma gravação: vem marcada a fila do mesmo evento da turma, desmarcada a de outro evento (esperar por outro evento é outra coisa). A saída da fila registra para qual turma ela foi, como Interessada ou Inscrita, e quem fez. Se a lista de espera não puder ser lida na hora, a caixa avisa e a pessoa entra assim mesmo, sem mexer na fila.',
        'Cabeçalhos sem abrir nada: o evento fechado mostra o período (do primeiro ao último encontro de todas as turmas dele, "10/11/2026 a 03/12/2026"), e a turma fechada, as datas dos encontros com mês e ano. A Lista de presença traz o nome completo do evento, a turma, cada encontro (dia da semana e dd/mm/aaaa), horário, sala e carga horária.',
        '"↓ Histórico" inclui também as saídas da lista de espera: quem saiu, quando, por quem, o motivo e o destino (a turma, ou "Saiu da fila"). Registro apagado por "excluir registro" não aparece.',
        'Visibilidade do evento (ADMIN › Eventos › Editar evento) decide só quem VÊ o evento na página Turmas, nunca quem participa. "Somente para o público elegível" (padrão, e o de todo evento sem a opção gravada): o evento e a turma aparecem só para quem atende às restrições — só diretores, lista de e-mails, Gerentes/Técnicos em "Quem participa" e o público próprio de cada turma. "Mostrar para todos os usuários cadastrados": qualquer pessoa logada vê o evento e as informações dele, com o público permitido no título; quem não é elegível vê o motivo no lugar do botão e não consegue manifestar interesse, entrar na lista de espera nem se inscrever. Turma com lista própria nunca aparece para quem está fora; se todas as turmas do evento forem assim, a pessoa vê a apresentação do evento com o aviso "Não há turma deste evento disponível para você". Enquanto o cargo da pessoa ainda não foi lido (rede lenta), o que é de um cargo espera escondido e a página diz "Verificando o seu cargo…"; se a leitura falhar, continua escondido e a página pede para recarregar — nunca aparece como se ela fosse elegível. Quem tem vínculo com uma turma sempre a vê, mesmo fora do público de hoje (mudou de cargo, saiu da lista): numa turma por vir, interesse ou inscrição não removidos; numa turma já realizada, a participação comprovada — inscrição não removida ou presença no check-in. Interesse que nunca foi confirmado numa turma que já aconteceu e inscrição cancelada não contam. Admin vê tudo; use "Ver esta tela como" para conferir o que uma pessoa vê: é a própria página Turmas desenhada com os dados daquela pessoa — os mesmos eventos, cards, mensagens, botões e lista de espera que ela vê no próprio login. É só pré-visualização: os botões aparecem no estado dela, mas ficam inativos, e nada é gravado; "— eu mesma —" volta ao normal. A opção só é gravada quando você escolhe "Mostrar para todos" (ou muda uma escolha já gravada): salvar o evento por outro motivo não a grava.',
        'Ordem na página Turmas (só exibição, nada é gravado nem escondido): os eventos ficam em três partes, cada uma na ordem manual do painel. Em cima, os com inscrições abertas (pelo menos uma turma que a pessoa vê aceita interesse novo — ainda não começou e sem "Encerrar interesse" —, ou a fila de espera ligada com turma ainda por acontecer; evento só com fila, sem turma, também fica aqui); depois, sob "Próximas turmas — inscrições encerradas", os que não aceitam interesse novo mas têm turma por acontecer ou em andamento; por último, sob "Eventos já realizados", os que já aconteceram inteiros (todas as turmas que a pessoa vê estão realizadas — encerradas ou com o último dia passado), mesmo com a fila ligada. A parte depende só das turmas e das datas, nunca de a pessoa poder participar; turma lotada continua aberta (a lotação é dita no card). Quem já tem inscrição confirmada ou interesse numa turma de inscrições encerradas vê isso no próprio card. As informações de cada evento nascem abertas, com "Ocultar informações". Dentro de cada evento, as turmas aparecem pela data do primeiro encontro (as de lista restrita da pessoa vêm antes); a ordem manual só desempata turmas do mesmo dia, e turma sem data fica no fim.',
      ],
      estados: true,
      fonte: ['app.js (vitrine e interesse) e admin.js (confirmar, remover)', 'Nós turmas-interesse, fa-espera, turmas-publico e eventos-publico (database.rules.json)'],
      prova: ['teste-ordem-vitrine.js', 'teste-turmas-ordem-exibicao.js', 'teste-visibilidade-evento.js', 'teste-publico-restrito-evento.js', 'teste-admin-abrir-lista-restrita.js', 'teste-admin-fora-do-publico.js', 'teste-turmas-restricoes-participacao.js', 'teste-minha-area-fila.js', 'teste-admin-excecao-portas.js', 'teste-rules-excecao-admin.js', 'teste-publicos-nucleo.js', 'teste-publicos-ativacao.js', 'teste-rules-publicos-ativacao.js'] },

    { id: 'conteudos', titulo: 'Conteúdos e Treinamento',
      oque: 'Conteúdos de agilidade e o Treinamento (autodiagnóstico com patente).',
      quem: 'Inscrita confirmada numa turma, e admin.',
      importante: [
        'O Treinamento pertence a eventos: a pessoa vê os treinamentos dos eventos em que está confirmada.',
        'O jogo "A Última Transmissão" é um treinamento do tipo jogo: o admin o cria em ADMIN › Treinamentos, escolhendo esse conteúdo e os eventos. Ele abre em tela cheia e não grava respostas nem dá patente.',
        'A apresentação "Guardiões da Força: Missão Porto Lume" (Episódio IV) é do mesmo jeito, mas SÓ os admins a veem, mesmo com o evento marcado: é para quem conduz a turma projetar. Dentro dela, F = tela cheia, seta/espaço/passador = avançar, S ou Esc = parar a fala; para sair, "← Voltar".',
        'Refazer o autodiagnóstico não apaga o resultado anterior: cada patente revelada fica no histórico.',
        'Quando a turma tem a Construção da Aposta liberada, o convite para a dinâmica aparece dentro do Treinamento.',
      ],
      fonte: ['game.js e ADMIN › Treinamentos', 'router.js (acesso a Conteúdos e Treinamento)'],
      prova: ['teste-treinamento-conteudo.js', 'teste-treinamento-cartao.js', 'teste-autodiagnostico-refazer.js', 'teste-aposta.js'] },

    { id: 'avaliar-oficina', titulo: 'Avaliar oficina',
      oque: 'O formulário de avaliação da oficina, respondido por turma (menu "Avaliar oficina", endereço #avaliacao). Não confundir com a Avaliação de Produto/Serviço.',
      quem: 'Inscrita confirmada numa turma em que o admin liberou a avaliação; o admin revisa o formulário de qualquer turma.',
      importante: [
        'O admin libera e encerra a avaliação de cada turma ("Liberar avaliação" / "Encerrar avaliação").',
        'Uma resposta por pessoa e por turma, com rascunho guardado e identificação opcional (anônima por padrão).',
        'As respostas alimentam o ADMIN › Dashboard.',
      ],
      fonte: ['avaliacao.js', 'Nó avaliacoes (database.rules.json: cada pessoa lê e grava só a própria resposta)'],
      prova: ['teste-dashboard-escopo.js', 'Smoke com o Firebase real (smoke-site-real.js)'] },

    { id: 'avaliacao-produto', titulo: 'Avaliação de Produto/Serviço',
      oque: 'Avaliação arquitetural de produtos e serviços e a Adequação à Squad (menu "Avaliação", endereço #arquitetura).',
      quem: 'Admin geral e quem está em "Usuários autorizados" (perfil funcional): "Avaliação" avalia; "Avaliação + Configuração" também faz a curadoria e a decisão arquitetural final.',
      importante: [
        'O acesso vem só da lista de Usuários autorizados (Gestão da Floresta, gerida pelo admin geral) e vale na hora, sem recarregar.',
        'O nome e a definição de cada classificação vêm da Taxonomia Arquitetural; o Manual não repete esses conceitos.',
        'As regras do banco aplicam o perfil: esconder botão não é a barreira.',
        'Texto novo de questionário não reescreve o passado: cada avaliação mostra a pergunta que foi respondida. Ao reavaliar, a pergunta cujo texto mudou pede SIM ou NÃO de novo.',
        'Caminho 1 — avaliar um objeto, de ponta a ponta, sem sair da avaliação: Objeto → Perguntas P1–P16 → Classificação → Natureza → Próximo passo. As perguntas são GUIADAS (versão 22): uma por vez, em linguagem simples, com exemplos, "por que perguntamos" e perguntas de confirmação que só aparecem quando a resposta pede; dá para voltar, salvar o rascunho e continuar depois de onde parou. Na revisão, as respostas aparecem por critério P1–P16 (com "Alterar") e a "Prévia do resultado" mostra o que o motor oficial vai concluir (sem gravar). "Não sei" nunca vira NÃO: num critério decisivo, a avaliação fica em "Evidências ainda insuficientes" até a informação chegar; em P6 (jornada) e P7 (medição), que a regra em vigor não usa, ela conclui e o critério fica "não confirmado". Cada avaliação guarda o texto exato das perguntas, das alternativas e da resposta escolhida — ficha, PDF e Excel (aba "Respostas guiadas") mostram esse texto, mesmo que a redação mude depois. Avaliações feitas antes continuam como estão; reavaliá-las começa a avaliação guiada em branco. Em Configuração › Questionário de P1–P16 fica o texto TÉCNICO dos critérios (ficha, PDF, justificativas automáticas): alterá-lo não muda as perguntas guiadas que o avaliador lê. Na ficha, a seção "Natureza do objeto" mostra a natureza quando a classificação já é uma, ou conduz a identificação quando ela agrupa naturezas (com as definições oficiais e a justificativa); sem evidência suficiente, fica pendente — nada é forçado. No fim, a pessoa escolhe: "Concluir por aqui" (o resultado fica nos Trabalhos) ou "Continuar a jornada organizacional", só quando há uma responsabilidade organizacional própria (leva ao O1–O9, com volta para a ficha). Se o registro da natureza estiver suspenso, a ficha diz isso e a avaliação P1–P16 continua salva.',
        'Posicionamento Organizacional (O1–O9), no botão de mesmo nome da lista: para um item com Avaliação de Produto/Serviço concluída, recomenda que TIPO de estrutura deve sustentar a responsabilidade associada a ele — nunca diz que o objeto "é" uma Linha e não escolhe estrutura concreta. Os três perfis consultam; só "Avaliação + Configuração" e o admin geral iniciam, respondem, concluem ou descartam. Um rascunho aberto e um Posicionamento vigente por item; concluído e descartado são finais.',
        'Para iniciar ou reavaliar um Posicionamento, a Avaliação de Produto/Serviço do item precisa ser a versão que vale (a mais recente da cadeia, concluída e fora da Lixeira) e estar com "Motor atual". Se o motor estiver desatualizado, atualize P1–P16 em Produto/Serviço; se a versão for equivalente, reconcilie-a lá; se houver uma reavaliação de P1–P16 em andamento, conclua ou resolva essa versão antes. Enquanto o motor ainda está sendo verificado, a tela espera — não libera nem bloqueia por engano. Um Posicionamento já iniciado ou concluído continua podendo ser aberto. Se a Avaliação de Produto/Serviço mudar depois que o rascunho foi aberto, ele continua salvo, mas só pode ser concluído quando aquela mesma avaliação voltar a estar válida e com "Motor atual"; se a versão que vale passou a ser outra, descarte o rascunho e inicie um novo.',
        'Na ficha do Posicionamento, a Recomendação automática (do motor, nunca alterada) fica separada da Decisão final: "Avaliação + Configuração" e o admin geral registram uma decisão por versão, só entre os 8 posicionamentos firmes (confirmação, divergência ou resolução do "A validar" — fora da confirmação, a justificativa é obrigatória). A decisão não muda nem se apaga: para corrigir, Reavaliar (com motivo) cria a versão seguinte, com as respostas pré-preenchidas; a anterior continua vigente até a nova ser concluída. Enquanto houver reavaliação em andamento, a versão vigente não recebe decisão. Avaliações sem decisão mostram "Sem decisão registrada".',
        'As três perguntas, sempre separadas: o QUE É o objeto (Produto/Serviço, P1–P16), ONDE DEVERIA ESTAR a responsabilidade (Posicionamento, O1–O9: recomendação e decisão final) e ONDE DE FATO FICOU (Estrutura responsável, na ficha do Posicionamento). A natureza não determina a estrutura; o posicionamento recomendado não obriga a criar uma estrutura exclusiva — uma Linha existente pode assumir várias responsabilidades, de Produtos/Serviços e Capacidades diferentes. A alocação pode ser numa estrutura de outro tipo, por decisão organizacional: exige motivo (pessoas, escala, custo, afinidade, prioridade, viabilidade ou outro) e justificativa; quem decidiu e a referência da decisão são opcionais, e quem registra não aparece como quem decidiu. Isso aparece como "Divergência deliberada", não como erro, e nunca muda a recomendação nem a decisão. Se uma reavaliação passar a coincidir com a estrutura, o vínculo fica "Válido" e a divergência original continua registrada; se passar a outro tipo, fica "Precisa de revisão" (reconfirmar = substituir pela mesma estrutura, com justificativa nova). Estruturas colaboradoras participam sem responder pela responsabilidade: precisam de responsável principal ativo e de justificativa, e nunca viram principais sozinhas. Quem executa hoje no organograma é informado na Análise Organizacional e não se confunde com a alocação. O Squad não recebe alocação: ele compõe uma Linha.',
        'Baixar o Posicionamento em PDF ou Excel (os três perfis): "📄 GERAR PDF" na ficha de uma avaliação concluída, vigente ou histórica, e o menu de exportação da lista, com o Excel da lista atual (respeita o filtro) ou de todas as avaliações (abas Resumo, Respostas O1–O9, Histórico e Trilha). O arquivo mostra o que foi gravado na época — recomendação, decisão e efeito sobre a Squad não são recalculados — e a situação Vigente/Histórica é a do momento da exportação. Enquanto as decisões ainda estão carregando, a exportação fica desabilitada.',
        'Liberar a Adequação à Squad, no resultado do Posicionamento, só quer dizer que as perguntas S1–S8 podem ser respondidas para o item: não cria nem associa Squad. É uma regra fixa, que não se configura: Linhas são formadas por Squads, Áreas Especializadas e CoEs não — por isso só os posicionamentos do ramo Linha liberam a Adequação à Squad.',
        'Na Adequação à Squad aparece o Posicionamento vigente do item: vale a decisão final, quando existe; senão, a recomendação automática. A ficha de um Posicionamento que libera tem o botão "Avaliar Adequação à Squad", que abre a Squad do item (ou o rascunho que já existir). Enquanto o Posicionamento não foi lido, a tela diz "Verificando…" — nunca libera nem bloqueia por suposição.',
        'Catálogo do Mapa da Floresta, no botão de mesmo nome da lista (os três perfis, só consulta): mostra as três categorias do Mapa — Linha com as suas especializações, Área Especializada e CoE — e cada objeto avaliado com o que falta para ele chegar ao Mapa: Avaliação de Produto/Serviço válida, Posicionamento concluído ou decisão final de um "A validar" (que não é exclusão). Vale a decisão final; sem ela, a recomendação automática firme. Os registros dos itens avaliados aparecem como "Itens avaliados (P1–P16)" — o grupo inclui todas as classificações, não só Produto/Serviço.',
        'Mapa da Floresta (só consulta): as estruturas cadastradas por categoria, cada caixa com os vínculos confirmados; no topo, uma linha de cobertura com a mesma régua da jornada (no Mapa, recomendações sem estrutura compatível, sem posicionamento registrado — opcional para itens avaliados, nunca pendência); no detalhe, a definição oficial e cada responsabilidade com origem, classificação P1–P16, natureza e posicionamento (recomendação sem decisão final × decisão confirmada). Recomendação sem estrutura do tipo aparece numa seção própria e nunca como vínculo. Ida e volta: Abrir registro, Abrir Posicionamento e Abrir a ficha no cadastro voltam ao Mapa, na estrutura de origem.',
        'O Posicionamento vigente do item aparece na Adequação à Squad só como informação: nenhum item é bloqueado por ele (a antiga Exigência de Posicionamento foi retirada). Cada avaliação S guarda, ao ser criada, de onde veio a liberação naquele momento.',
      ],
      links: [{ texto: 'Abrir a Avaliação de Produto/Serviço', href: '#arquitetura?av=lista' }, { texto: 'Ver os conceitos na Taxonomia (Gestão da Floresta)', href: '#arquitetura?arq=taxonomia' }],
      fonte: ['auth.js (getAvaliacaoTipo) e nó fa-avaliacao-autorizados', 'database.rules.json', 'Conceitos: Gestão da Floresta › Taxonomia'],
      prova: ['teste-rules-perfis-avaliacao.js', 'teste-avaliacoes-acessos.js', 'teste-classificacoes-fonte-unica.js', 'teste-squad-endereco.js', 'teste-avaliacao-posicionamento.js', 'teste-rules-posicionamento.js', 'teste-regras-posicionamento-tabela.js', 'teste-posicionamento-decisao.js', 'teste-rules-posicionamento-decisao.js', 'teste-posicionamento-exportacoes.js', 'teste-posicionamento-exportacao-nucleo.js', 'teste-squad-liberacao.js', 'teste-rules-squad-liberacao.js', 'teste-mapa-floresta-catalogo.js'] },

    { id: 'arquitetura', titulo: 'Gestão da Floresta (antes ADMIN › Avaliações e Mapa)',
      oque: 'Configuração da Avaliação de Produto/Serviço: questionários, motores, Motor de Squad, a seção do Mapa da Floresta (com a definição oficial), Documentos de referência e Usuários autorizados. As Naturezas Complementares foram retiradas em 17/10/2026: registros antigos aparecem só como histórico na ficha, no PDF e no Excel.',
      quem: 'Admin geral e "Avaliação + Configuração", dentro de A FLORESTA (#arquitetura?arq=inicio; o antigo #admin?arq= continua levando para lá). Usuários autorizados e Taxonomia são só do admin geral.',
      importante: [
        'Mudança de regra do motor só vale depois de simulada e publicada; cada publicação cria uma versão nova.',
        'A definição do Mapa da Floresta é mantida na seção do Mapa e os documentos em Configurações complementares; o Manual não copia o conteúdo.',
        'Tudo o que muda fica no histórico de auditoria; nada é apagado (documentos são arquivados).',
        'Correção editorial de questionário vinda do código só vale quando alguém clica em Aplicar: cria uma versão nova e nunca sobrescreve um texto editado à mão (aparece como divergente, para conferir caso a caso).',
        'Configuração das Avaliações tem um grupo por avaliação — Produto/Serviço (P1–P16), Posicionamento Organizacional (O1–O9 e o diagnóstico conflito × recorte) e Adequação à Gestão por Squad (S1–S8) —, cada um com o seu Questionário (perguntas, ajudas, textos, versões e correções editoriais) e o seu Motor (regras que interpretam as respostas). Os três questionários continuam no mesmo cadastro; o grupo só abre direto o da avaliação escolhida. O texto do Posicionamento é mantido aqui; ele é respondido na área Avaliação (botão "Posicionamento Organizacional").',
        'Código, tipo da pergunta (SIM/NÃO ou "mesma"/"distintas") e os códigos das respostas são estrutura, não texto: não aparecem para edição e nenhuma publicação os muda.',
        'Motores › Motor de Posicionamento: a entrada em vigor de uma versão nova começa por uma proposta (com redação publicada, simulação e impacto calculados) e precisa de duas aprovações de pessoas diferentes de quem propôs, ao menos uma de admin geral; quem aprova reconhece o impacto calculado na hora. Se o impacto ou a redação mudarem, a proposta aparece desatualizada. Aprovar não põe nada em vigor.',
        'Fronteira confiável (servidor): "Validar redação no servidor" confere a redação publicada e registra a validação; "Conferir entrada em vigor no servidor" (só admin geral) recalcula tudo e mostra se a proposta aprovada está apta, sem mudar nada. Com uma proposta aprovada e apta, o botão "Ativar" só aparece quando o servidor informa que a ativação está habilitada (hoje está desligada no servidor); ativar põe a versão em vigor numa única gravação registrada e auditada, e voltar à v1 exige o mesmo rito (proposta e aprovação dupla). As avaliações existentes não mudam: só nascem na versão nova as avaliações novas, e uma antiga muda só por "Atualizar com motor atual". Se aparecer "Fronteira confiável indisponível", as funções ainda não foram implantadas: nada foi validado.',
      ],
      links: [{ texto: 'Abrir a Gestão da Floresta', href: '#arquitetura?arq=inicio' }],
      fonte: ['Gestão da Floresta (a própria tela)', 'database.rules.json'],
      prova: ['teste-mapa-floresta.js', 'teste-arquitetura-documentacao.js', 'teste-motor-adicionar-condicao.js', 'teste-rules-perfis-avaliacao.js', 'teste-correcao-editorial-29-textos.js', 'teste-questionario-posicionamento.js', 'teste-rules-governanca-motor.js', 'teste-fronteira-posicionamento.js'] },

    { id: 'taxonomia', titulo: 'Taxonomia',
      oque: 'O dicionário de conceitos em dois domínios: arquitetural ("o que é o item?") e organizacional ("que tipo de estrutura é esta?").',
      quem: 'Só admin geral. A Avaliação de Produto/Serviço lê dali apenas o nome e a definição vigente das classificações e, no organizacional, só dos 10 posicionamentos do motor de Posicionamento.',
      importante: [
        'A Taxonomia define, a Avaliação aplica: é a fonte única dos conceitos.',
        'A tela tem três espaços: o Catálogo (busca, lista e uma ficha curta: nome, "O que é?", hierarquia e comparar dois conceitos), a Administração de cada conceito ("Administrar conceito": Conteúdo, Perfil, Relações, Histórico e governança) e "Verificações do sistema" (pela Administração: conexões com a Avaliação e o Posicionamento e, à parte, "Dados e histórico" com exportação e histórico global). Aberta por "Abrir a aba Taxonomia" em Avaliações e Mapa, mostra "← Voltar para Avaliações e Mapa".',
        'Cada conceito tem uma única definição oficial vigente. Mudar é "Atualizar definição" → conferir a atual ao lado da proposta → "Publicar nova definição": nasce a versão seguinte, a anterior fica no histórico, com data e responsável. Nada é editado no lugar. Nome, pergunta e critérios mudam em "Editar informações"; o perfil, em "Gerenciar perfil"; as relações, em Administração › Relações (substituir = encerrar a atual e criar a nova).',
        'Nada se apaga: conceito é inativado com motivo, relação é encerrada, e conceito ligado a uma classificação da Avaliação não pode ser inativado.',
        'Em "Verificações do sistema", "Conexão com o Posicionamento" mostra se os 10 conceitos usados pelo motor de Posicionamento estão conectados, e "Conexão com a Avaliação", as 11 classificações; sem pendência, só "Nenhuma pendência" e os detalhes técnicos recolhidos. A área não mostra o andamento das avaliações nem do Mapa. Registrar o vínculo (prévia, depois confirmação; uma vez só) protege o conceito: vinculado, ele não pode ser inativado nem trocar entre "Tipo organizacional" e "Organização do trabalho". Enquanto faltar vínculo aparece um aviso destacado, e o acesso "Verificações do sistema e dados" (na Administração de um conceito) diz "requer atenção".',
        'No domínio organizacional, Linha, Área Especializada e CoE são as estruturas de posicionamento; Squad e Capítulo ficam em "Organização do trabalho", e Disciplina é conceito auxiliar. Trocar entre "Tipo organizacional" e "Organização do trabalho" pede motivo, fica no histórico e só vale para conceito sem pai e sem filho ativo (o banco confere por um índice de filhos ativos, construído uma única vez); filho inativo não impede.',
      ],
      links: [{ texto: 'Abrir a Taxonomia (Gestão da Floresta)', href: '#arquitetura?arq=taxonomia' }],
      fonte: ['Gestão da Floresta › Taxonomia (a própria tela)', 'database.rules.json'],
      prova: ['teste-rules-taxonomia.js', 'teste-rules-taxonomia-governanca.js', 'teste-taxonomia.js', 'teste-taxonomia-governanca.js', 'teste-taxonomia-camada-trabalho.js', 'teste-taxonomia-definicao.js', 'teste-rules-taxonomia-definicoes.js', 'teste-taxonomia-posicionamento-ligacoes.js', 'teste-posicionamentos-fonte-unica.js'] },

    { id: 'papeis', titulo: 'Facilitação, diretores e Minha Área',
      oque: '"Minhas Facilitações" (#facilitador), eventos reservados a diretores e a Minha Área de cada pessoa.',
      quem: 'Facilitador e Diretor são perfis funcionais dados pelo admin; Minha Área é de todo mundo com sessão.',
      importante: [
        'Estar na lista de Facilitadores só abre a página; quem conduz uma turma é a equipe daquela turma (um responsável e facilitadores), definida no ADMIN.',
        'Diretor vê eventos marcados como reservados a diretores e administradores; não ganha acesso ao ADMIN.',
        'A Minha Área sempre mostra um estado (inscrita, em análise, na lista de espera ou nenhuma turma) e nunca mostra QR de check-in.',
      ],
      fonte: ['facilitador.js, roteiro.js e aluno.js', 'Nós fa-facilitadores, fa-diretores e turmas-equipe (database.rules.json)'],
      prova: ['teste-minha-area-fila.js', 'teste-minha-area-dia-rotulo.js', 'teste-ver-como-turmas.js'] },

    { id: 'admin', titulo: 'Administração',
      oque: 'O painel ADMIN: eventos e turmas, participantes, check-in, certificados, sorteios, roteiro de facilitação, cadastros, administradores, diretores, facilitadores, tipos de atividade, treinamentos, repositório, pedidos e dashboard.',
      quem: 'Admin. Só super-admin muda a lista de administradores.',
      importante: [
        'Ações que mudam a situação de alguém pedem confirmação e ficam registradas (quem fez e quando).',
        'Check-in é aberto pelo admin para um dia; a presença registrada alimenta a frequência e o certificado.',
        'Adicionar administrador (aba Administradores, só super-admin): ao digitar parte do nome ou do e-mail aparecem os Cadastrados que combinam (sem diferença de acento); escolher um preenche nome e e-mail. Quem já é admin aparece marcado e não pode ser escolhido. Quem não tem cadastro continua podendo ser digitado à mão.',
        'Canal de criação (Cadastrados, coluna "Cadastro e canal", filtro em Mais filtros e Excel): por onde a conta foi criada — "Painel do administrador" ou "Formulário de cadastro" (cadastros anteriores a 14/08/2026 aparecem como formulário pelo fluxo da época, sem marca individual); um caso sem evidência aparece como "Não comprovado", nunca presumido. O canal não comprova quem preencheu o formulário (ele não registra quem digitou); pelo painel, fica registrado o administrador que criou. É diferente da liberação administrativa (quem autorizou o acesso). Calculado na hora, sem gravar nada.',
        'Conta de teste (Cadastrados, menu ⋯, só administração geral): é só uma identificação na lista — selo "Teste", filtro "Contas de teste" e coluna no Excel. A lista começa sem as contas marcadas e avisa quantas não aparecem, com "Mostrar todas". Marcar ou desmarcar não muda login, senha, acesso, permissões, situação, inscrições nem históricos, e fica registrado quem fez e quando. Na correção de e-mail, a marca vai junto depois de os dados mudarem; se não der, o painel avisa para marcar de novo — a marca nunca impede a correção.',
        'Ativação dos públicos (ADMIN › Outros públicos, só super-admins): no topo da aba, "Ativação dos públicos — Ligada/Desligada" e uma frase; os números ficam em "Ver impacto da ativação" (abre e fecha) e a explicação da lista em "Sobre esta lista". Desligada, tudo funciona como antes. Ligada, Técnicos passa a ser quem não está em Gerentes, Diretores nem em Outros públicos (antes: quem não está em Gerentes), e Diretores, as sete categorias e os agrupados "Estagiários e menores aprendizes" e "Conselheiros" (Deliberativo, Fiscal e Consultivo, sem o COAUD) passam a restringir no "Público-alvo" do evento. Antes de ligar, a aba mostra a prévia do impacto em números (quem deixa de ser técnico e por quê, vínculos em turmas por vir que ficariam fora do público, eventos afetados) e pede confirmação; fica registrado quem ligou e quando, e dá para desligar. Ninguém é removido de turma e nenhum acesso ao site muda. Quem não está cadastrado em Outros públicos continua técnico: confira se a lista está completa antes de ligar. Se a leitura de um cadastro falhar, a pessoa nunca é tratada como técnica — o site pede para recarregar.',
        'Níveis de Gerentes (ADMIN › Gerentes): cada gerente tem um nível — Gerente executivo, Gerente de núcleo ou Não informado (o de quem já estava na lista). Uma lista só e um nível por pessoa; o nível é sempre o que você escolhe, nunca deduzido por área, nome ou cargo. A aba mostra quantos estão em cada nível e quantos estão sem classificação, filtra por nível e exporta a lista com o nível e quem o definiu. Para mudar um, use o seletor da linha (pede confirmação). Para vários, "Classificar o nível em lote": cole os e-mails, escolha o nível e confira o resumo antes de gravar — quem passa para o nível, quem já tem OUTRO nível (só muda se você marcar "Trocar também"), quem já está nele e quem não está na lista de Gerentes (nada é gravado para eles). No "Quem participa" do evento, "Gerentes" continua valendo para todos os níveis, e os públicos "Gerentes executivos" e "Gerentes de núcleo" admitem só o próprio nível (Não informado fica fora; exceção do ADMIN, como nos outros públicos). "Técnicos" e "Executivos" (só descrição) não mudaram. Mudar o nível não tira ninguém de turma nem cancela inscrição: quem deixou de atender aparece com o selo "Fora do público atual".',
        'Interno e Externo ("Quem participa" do evento): são só descrição, como Empregados, Executivos, Cedidos e Quadro próprio — o texto do evento diz o público, mas não há lista que diga quem é quem, então ninguém é barrado por eles. Para restringir de verdade, use a lista de e-mails do evento. O site continua aceitando cadastro só com e-mail @previ.com.br.',
        'Participações (ADMIN › Cadastrados, menu ⋯): a seção "Participações", com o total ao lado, mostra as turmas em que ela é interessada ou inscrita — evento, turma, datas e situação, com "turma realizada" quando for o caso — e as listas de espera, com a data de entrada. É só consulta: registro removido não aparece, e se a rede não responder a caixa diz que não conseguiu ler (nunca "não está em nenhuma"). Com muitas participações a lista rola por dentro, sem esconder nenhuma, e a seção "Ações administrativas" continua logo abaixo.',
        'Outros públicos (aba própria, só super-admin consulta e mantém): estagiários, menores aprendizes, membros do COAUD, dos conselhos Deliberativo, Fiscal e Consultivo, e assessores — um cadastro por pessoa, com uma ou mais categorias; inclusão por e-mail (um ou vários), edição das categorias e remoção com confirmação; busca e filtro por categoria, com "mostrando X de Y" (depois de gravar, a lista volta inteira, para quem acabou de ser incluído aparecer); selo "Sobreposição: A + B" dizendo quais cadastros se sobrepõem — várias categorias, ou também a aba Gerentes ou Diretores (nada é mudado sozinho). Com a ativação desligada, a lista não muda quem pode participar de nenhum evento ou turma. Com ela ligada ou não, um assessor entra num evento de Gerentes como exceção do admin — não vira gerente. Leitura: a lista inteira só os super-admins; o admin comum e a própria pessoa leem só um registro.',
        'Público restrito (evento ou turma): cada linha mostra o nome, o e-mail e o "Remover" juntos, e a confirmação repete o nome e o e-mail — para não remover a pessoa errada no celular.',
        'Se a tela deixa editar, ela também salva: uma gravação recusada aparece como erro, nunca em silêncio.',
        'O que só uma pessoa consegue conferir depois de publicar está no checklist pós-deploy do repositório (docs/checklist-pos-deploy.md).',
      ],
      fonte: ['admin.js e os módulos de cada aba', 'database.rules.json'],
      prova: ['teste-checagens-interface.js', 'teste-acoes-cadastrado.js', 'teste-editar-cadastro.js', 'teste-roteiro-texto-rico.js', 'teste-contas-teste.js', 'teste-rules-contas-teste.js', 'teste-admin-outros-publicos.js', 'teste-rules-outros-publicos.js'] },
    { id: 'painel-programa', titulo: 'Painel do Programa',
      oque: 'A visão executiva do programa (menu "Painel", endereço #painel): quanto do público-alvo já realizou, se as turmas e o calendário permitem chegar a 100% até a data-limite, o que impede e quais decisões tomar. Consultas por diretoria, mobilização, ausências, capacidade e evolução.',
      quem: 'Admin geral e os convidados incluídos em ADMIN › Painel do Programa. Convidado só consulta: não vê o ADMIN e não grava nada. Precisa de conta no site (@previ.com.br).',
      importante: [
        'Os números são calculados na hora a partir das turmas, inscrições e presenças do site; "Atualizar dados" lê tudo de novo e mostra o horário da leitura. Se a leitura falhar, os números anteriores ficam, com o horário deles.',
        'Público = a base oficial importada (versão vigente), menos os facilitadores configurados. Técnico, gestor, diretor ou assessor vem da coluna nível da planilha; sem ela, gestor = está na lista de Gerentes e o resto conta como técnico. Diretores e assessores só ocupam vaga em turma sem público de cargo e não geram turma extra de técnicos.',
        'Base oficial (no cartão Cobertura) = fez + não fez + não vai fazer + facilitadores: cada pessoa da planilha em uma categoria só, nesta ordem — facilitador, fez (aprovado com a frequência mínima; só inscrito não basta), não vai fazer (indicada com motivo e sem ter feito) e não fez (o resto). A soma é o total da planilha.',
        'Pessoas treinadas (no cartão Cobertura e na aba Facilitadores do Excel do painel) = alunos que realizaram + facilitadores da lista. Estar na lista de facilitadores basta, com ou sem presença em turma, e cada pessoa conta uma vez. A cobertura e a meta continuam só com os alunos.',
        'Realizou = inscrição confirmada numa turma encerrada com a frequência mínima do evento (a mesma regra do certificado). Dia de check-in sem nenhum registro não vira falta: a pessoa fica como "realização não verificável". Os certificados não mudam.',
        'A ausência fica na turma; a pendência é da pessoa. Quem faltou e depois realizou conta uma vez e a falta continua no histórico.',
        'Meta e margem: a margem é quantas pessoas do público podem não realizar sem comprometer a meta (meta = público − margem). A composição confere a conta do público: total de pessoas = situação não ativa + cargo não compatível + base importada (os facilitadores que estão na base contam aqui, mesmo saindo do público); se não fechar, o painel avisa com a diferença.',
        'Não vão fazer (ADMIN › Painel do Programa): o admin indica quem está na base e não vai fazer o programa, com o motivo (férias, licença ou outro) e, se quiser, a data de volta. O painel mantém as contas e mostra também a cobertura e os gaps sem essas pessoas (Gap possível), na visão executiva e em Diretorias e áreas. Quem já realizou continua contando. O motivo só o admin geral vê; nenhuma inscrição muda.',
        'Diretorias e áreas mostra dois gaps: Gap (realizado) = público − quem realizou; Gap (projetado) = público − realizados − inscritos e interessados com vaga.',
        'Projeção (Projetada e Gap (projetado), ranking de gaps e Evolução) =realizados + inscritos e interessados com vaga numa turma que termina até o prazo: nos dois casos a pessoa ainda precisa comparecer.',
        'Bloco 3 · Gaps por diretoria, dois modos no botão "Mostrar" (o filtro de público vale para os dois): "Pessoas a alcançar" mostra o Falta alcançar (público − realizado − participação potencial) de cada diretoria numa barra, todas na mesma escala de pessoas (de 0 a um número redondo acima do maior), maior primeiro, com realizado, participação potencial e público embaixo; "Cobertura (%)" mostra cada diretoria de 0 a 100%, com o realizado em verde e a participação potencial em azul-petróleo até a projetada, menor cobertura primeiro, e um divisor dourado na cobertura do público escolhido. Participação potencial = inscrição ou interesse com vaga numa turma até o prazo (não garante a participação). Tocar na sigla abre as gerências.',
        'Planilha Excel com os nomes (botão no fim de Mobilização e de Ausências): só o admin geral vê o botão; convidados ficam com os números. O arquivo traz uma aba com todas as pessoas e uma por categoria do painel, com os dados da última leitura.',
        'Relatório de pessoas (consulta "Relatório de pessoas", #painel?v=relatorio; só o admin geral vê o link e os nomes): marque os eventos do programa e as situações (Todas, Realizou, Inscrita, Interessada, Cadastrada sem engajamento, Sem cadastro); cada situação mostra quantas pessoas há nos eventos marcados. A situação considera SÓ os eventos marcados, na mesma ordem do painel: quem realizou outro evento aparece pela situação que tem nestes. Com todos os eventos marcados, é a situação do painel. A lista sai por diretoria, com a gerência e a turma, e o botão do Excel desse relatório baixa as mesmas pessoas (aba Relatório) e os filtros usados (aba Filtros). A escolha continua depois de "Atualizar dados".',
        'Nomes na tela, em Mobilização: cada cartão (Sem cadastro, Cadastradas sem engajamento, Interessadas sem inscrição, Inscritas, ainda não realizaram e Faltaram e seguem pendentes) tem "Ver as N pessoas", que abre abaixo dos cartões a lista daquela situação, agrupada por diretoria e em ordem alfabética dentro de cada uma, com gerência e turma, e um filtro Diretoria para ver uma só; uma situação por vez, a mesma lista da aba do Excel. Só o admin geral vê; convidados ficam com os números.',
        'Facilitação compartilhada (opcional, em ADMIN › Painel do Programa): quantos facilitadores há ao mesmo tempo e quantos cada turma usa (técnicos, gestores, sem público de cargo). Preenchida, o calendário só encaixa turmas novas onde sobram facilitadores — primeiro as extras de gestores, depois as de técnicos — e avisa quando o já planejado passa do disponível. Há um período de oficina por dia: turmas no mesmo dia são simultâneas, em qualquer horário. Sem facilitação preenchida vale a regra padrão: até o limite de técnicos por dia, e turma de gestores ou sem público de cargo (ex.: Despertar) ocupa o dia inteiro.',
        'Cenário realista (opcional, ocupação esperada em ADMIN › Painel do Programa): o máximo supõe que todas as turmas lotam e todos comparecem; o realista supõe que só essa % de quem tem lugar realiza (nas turmas já feitas: realizados ÷ vagas) e mostra quanto faltaria e quantas turmas extras seriam precisas.',
        'Vagas livres = vagas − interesses e inscrições ativos (inclusive de quem está fora da base): nenhuma vaga ocupada no site é liberada pelo cálculo. Na tabela Turmas do programa, "Realizaram" (só nas encerradas) = pessoas da base que atingiram a frequência mínima naquela turma, pela mesma regra do realizado.',
        'Turmas extras: o painel separa as necessárias, as que cabem no calendário (dias úteis, dias sem expediente, antecedência e limite de turmas simultâneas) e as já criadas. O que cabe é um cenário, nunca capacidade autorizada.',
        'Calendário (Capacidade e calendário): começa na semana da primeira turma do programa e mostra também as turmas já realizadas (esmaecidas, "encerrada" na dica); semanas passadas sem nenhuma turma são omitidas.',
        'Tabela "Do déficit de vagas ao déficit de calendário" (Capacidade e calendário): cada linha tem um ⓘ que abre, logo abaixo, a explicação de como o número é calculado — uma por vez, fecha no "Fechar explicação" ou no Esc; fechadas de início, para não poluir a tela.',
        'Em ADMIN › Painel do Programa: data-limite, eventos do programa, facilitadores, antecedência, limites e formato de turma nova (cada alteração fica no histórico), dias sem expediente e a importação da base — sempre com prévia e confirmação; cada importação vira uma versão nova, e a anterior fica guardada.',
      ],
      fonte: ['programa-cobertura-nucleo.js (todos os números)', 'painel-programa.js e painel-programa-admin.js', 'Nós fa-painel-convidados, programa-config, programa-calendario, programa-publico-alvo, programa-config-auditoria (database.rules.json)'],
      prova: ['teste-programa-cobertura-nucleo.js', 'teste-painel-programa.js', 'teste-painel-relatorio.js', 'teste-rules-programa-painel.js'] },
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function lista(itens, cls) {
    return '<ul class="' + cls + '">' + itens.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
  }

  function htmlEstados() {
    var h = '<div class="man-estados" id="manualEstadosTurma">';
    h += '<p class="man-rotulo">Estados de uma pessoa numa turma</p>';
    h += '<ol class="man-estados-lista">' + ESTADOS.map(function (e) {
      return '<li class="man-estado man-estado--' + e.id + '"><strong>' + esc(e.nome) + '</strong><span>' + esc(e.texto) + '</span></li>';
    }).join('') + '</ol>';
    h += '<p class="man-rotulo">O que muda o estado</p>';
    h += '<ul class="man-transicoes">' + TRANSICOES.map(function (t) {
      return '<li><span class="man-trans-de">' + esc(t.de) + '</span><span class="man-trans-seta" aria-hidden="true">→</span><span class="man-trans-para">' + esc(t.para) + '</span><span class="man-trans-acao">' + esc(t.acao) + '</span></li>';
    }).join('') + '</ul></div>';
    return h;
  }

  function htmlArea(a) {
    var h = '<details class="man-area" id="manual-' + a.id + '" data-area="' + a.id + '">';
    h += '<summary class="man-area-cab"><span class="man-area-titulo">' + esc(a.titulo) + '</span></summary>';
    h += '<div class="man-area-corpo">';
    h += '<p class="man-oque">' + esc(a.oque) + '</p>';
    h += '<p class="man-quem"><span class="man-rotulo-inline">Quem usa</span> ' + esc(a.quem) + '</p>';
    h += '<p class="man-rotulo">O que é importante saber</p>' + lista(a.importante, 'man-importante');
    if (a.estados) h += htmlEstados();
    if (a.links && a.links.length) {
      h += '<p class="man-links">' + a.links.map(function (l) {
        return l.aba
          ? '<button type="button" class="btn btn--sm btn--ghost man-ir-aba" data-aba="' + esc(l.aba) + '">' + esc(l.texto) + ' →</button>'
          : '<a class="btn btn--sm btn--ghost man-link" href="' + esc(l.href) + '">' + esc(l.texto) + ' →</a>';
      }).join('') + '</p>';
    }
    h += '<div class="man-ref"><div><p class="man-rotulo">Fonte oficial</p>' + lista(a.fonte, 'man-fonte') + '</div>';
    h += '<div><p class="man-rotulo">Prova automatizada</p>' + lista(a.prova, 'man-prova') + '</div></div>';
    h += '</div></details>';
    return h;
  }

  function render() {
    var container = document.getElementById('adminManual');
    if (!container) return;
    var h = '<div class="man-wrap">';
    h += '<h3 class="man-titulo">Manual da Força Ágil</h3>';
    h += '<p class="man-intro">O que cada área faz, quem pode usar e por que as principais regras existem. O Manual explica e aponta a fonte oficial; ele não decide nada: quem decide é o sistema (código e regras do banco) e, para conceitos, a Taxonomia.</p>';

    h += '<section class="man-dimensoes" id="manualDimensoes" aria-labelledby="manualDimensoesTitulo">';
    h += '<h4 class="man-subtitulo" id="manualDimensoesTitulo">Como entender os acessos</h4>';
    h += '<p class="man-intro">O acesso não é uma escada. Cada pessoa tem um valor em cada uma destas quatro dimensões, e elas se combinam.</p>';
    h += '<div class="man-dim-grade">' + DIMENSOES.map(function (d) {
      return '<div class="man-dim" data-dimensao="' + d.id + '"><p class="man-dim-nome">' + esc(d.nome) + '</p><p class="man-dim-valores">' + esc(d.valores) + '</p><p class="man-dim-texto">' + esc(d.texto) + '</p></div>';
    }).join('') + '</div></section>';

    h += '<nav class="man-indice" id="manualIndice" aria-label="Áreas do Manual">';
    h += AREAS.map(function (a) { return '<button type="button" class="man-indice-item" data-alvo="' + a.id + '">' + esc(a.titulo) + '</button>'; }).join('');
    h += '</nav>';

    h += '<div class="man-areas" id="manualAreas">' + AREAS.map(htmlArea).join('') + '</div>';
    h += '<p class="man-rodape">Referência técnica (banco, módulos, deploy), checklist pós-deploy e backlog de testes ficam no repositório, na pasta docs/.</p>';
    h += '</div>';
    container.innerHTML = h;

    container.querySelectorAll('.man-indice-item').forEach(function (b) {
      b.addEventListener('click', function () {
        var alvo = document.getElementById('manual-' + b.dataset.alvo);
        if (!alvo) return;
        alvo.open = true;
        alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    container.querySelectorAll('.man-ir-aba').forEach(function (b) {
      b.addEventListener('click', function () {
        /* Mesmo caminho do clique na aba (inclui o endereço próprio da Arquitetura). */
        var aba = document.querySelector('.admin-tab-btn[data-panel="' + b.dataset.aba + '"]');
        if (aba && !aba.hidden) aba.click();
        else if (window.faAdminAbrirAba) window.faAdminAbrirAba(b.dataset.aba);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  window.faInitManual = render;
})();
