# Referência técnica — Força Ágil

Documento para quem **desenvolve, mantém ou migra** o site. Não é para quem usa o site:
para isso existe o ADMIN › Manual.

Este documento **não é fonte de verdade de nada**. Ele descreve e aponta onde cada coisa é
decidida de fato. Quando ele e o código divergirem, o código está certo e este documento
está errado — corrija o documento.

O CI confere parte deste documento a cada PR (`.github/scripts/teste-consistencia-docs.js`):

- todo nó de `database.rules.json` está no [dicionário do banco](#3-dicionário-do-banco), com
  a contagem certa, e nó que nenhum código usa está marcado como LEGADO;
- todo arquivo `forca-agil/*.js` e `*.css` está na [tabela de módulos](#2-módulos-e-ordem-de-carga),
  e nenhum arquivo citado deixou de existir;
- todo script carregado pelo `index.html` aparece na tabela com a carga "index.html";
- as rotas do `router.js` batem com as seções do `index.html`.

O resto (finalidade, observações) é prosa e depende de quem muda o código atualizar aqui.

---

## 1. Onde mora cada decisão (fontes de verdade)

| Assunto | Fonte de verdade | Prova automatizada |
|---|---|---|
| Quem acessa cada rota e o que aparece no menu | `forca-agil/router.js` (decisão de rota) e `forca-agil/auth.js` (sessão, níveis, perfis, menu) | testes herméticos de rota/acesso (ex.: `teste-tela-preta.js`, `teste-rolagem-decisao-tardia.js`) |
| Quem lê e grava cada dado | `database.rules.json` | `teste-rules*.js` no emulador (job `testes-rules`) |
| Comportamento das telas | o próprio código + testes herméticos (`.github/scripts/suite-hermetica.json`) | os testes da suíte |
| Deploy e CI | `.github/workflows/*.yml`, `firebase.json`, `.firebaserc` | — |
| Convenções de trabalho | `CLAUDE.md` e `.claude/skills/` | — |
| O que só uma pessoa consegue conferir depois do deploy | [`docs/checklist-pos-deploy.md`](checklist-pos-deploy.md) | — |

### Modelo de acesso (quatro dimensões independentes)

O acesso **não é uma escada** "Visitante → Logado → Inscrito → Admin". O código tem quatro
dimensões que se combinam:

| Dimensão | Estados | Onde é decidido |
|---|---|---|
| A. Autenticação | sem sessão · com sessão válida (@previ.com.br, e-mail verificado ou conta criada pelo painel) | `auth.js` |
| B. Participação no programa | `member` · `enrolled` (status `inscrito` + `confirmedByAdmin` em alguma turma; admin recebe `enrolled`). Por turma: interessada, inscrita, removida, lista de espera | `auth.js` (`getAccessLevel`), `router.js`, nó `turmas-interesse` |
| C. Perfis funcionais | Facilitador (`fa-facilitadores`) · Convidado do Painel do Programa (`fa-painel-convidados`: só consulta `#painel`; não dá ADMIN nem grava nada) · Diretor (`fa-diretores`) · Avaliação / Avaliação + Configuração (`fa-avaliacao-autorizados`) · equipe de uma turma (`turmas-equipe`, papel responsável ou facilitador) | `auth.js`, `router.js`, `roteiro.js`, regras do banco |
| D. Privilégio administrativo | Admin (lista fixa em `auth.js` + `fa-admins`) · super-admin (lista fixa; é quem gerencia a lista de admins) | `auth.js`, regras do banco |

---

## 2. Módulos e ordem de carga

Não há bundler: cada arquivo é um `<script>` global que pendura funções em `window.fa*`. A
ordem do `index.html` importa. A coluna **Carga** diz como o arquivo chega ao navegador:
`index.html` (sempre, para todo mundo), `sob demanda` (injetado por outro módulo só quando
alguém precisa).

| Arquivo | Carga | O que faz |
|---|---|---|
| `forca-agil/head-init.js` | index.html | Marca `<html>` com a classe `js` antes do corpo renderizar. |
| `forca-agil/styles.css` | index.html | Estilos globais e tokens. |
| `forca-agil/pages.css` | index.html | Estilos das páginas e do ADMIN. |
| `forca-agil/firebase.js` | index.html | Configuração do Firebase; progresso do treinamento (`faLoadProgress`, `faSyncProgress`). **Ambiente de testes** (Etapa 4): só quando o servidor local declara `window.FA_AMBIENTE_TESTES` antes dele e a página está em 127.0.0.1/localhost, o site usa o Firebase Emulator (projeto `demo-forca-agil-local`; banco, login e funções no emulador, nunca a nuvem) e mostra a faixa "AMBIENTE DE TESTES"; declaração inválida = Firebase não inicia; `window.faAmbiente` diz qual é o ambiente. O site publicado nunca declara. |
| `forca-agil/programas.js` | index.html | Vários programas (`window.faProgramas`, 20/12/2026; logo depois de `firebase.js`, antes de `auth.js`): onde fica cada peça de cada programa (`caminho(programa, peça)` — o principal nos nós `programa-*` de sempre, os outros em `programas-dados/<id>/<peça>`), a lista de programas (`listar`, principal sempre primeiro), o programa escolhido neste navegador (`escolhido`/`escolher`, `localStorage`), `programasDoEvento` e `marcadoNaoVai` ("não vai fazer" só vale em programa que inclui o evento da turma). Fonte única desses caminhos: nenhum outro módulo monta `programas-dados/…` à mão. |
| `forca-agil/publicos-nucleo.js` | index.html | **Núcleo PURO dos públicos de participação** (`window.faPublicosNucleo` / `module.exports`; carregado antes de `turmas-util.js` e, em Node, por `montar-regras-inscricoes.js` e `montar-regras-outros-publicos.js`): a tabela única do "Quem participa" — Gerentes e Técnicos restringem sempre; Diretores, as sete categorias de Outros públicos e os dois agrupados (Estagiários e menores aprendizes; Conselheiros = Deliberativo, Fiscal e Consultivo, sem o COAUD) só com `publicos-config/ativo`; Empregados, Executivos, Cedidos, Quadro próprio, Interno e Externo só descrição. `ehTecnico` (antes da ativação: não gerente; depois: fora de Gerentes, Diretores e das sete categorias; falta de dado = `null`, nunca técnico) e `atende`. Usado pelo site e pelas regras do banco geradas da MESMA tabela (`teste-publicos-nucleo.js`, `teste-rules-publicos-ativacao.js`). |
| `forca-agil/turmas-util.js` | index.html | Utilitários de turma (datas, mês, pessoas por turma) usados por várias telas — inclusive `foraDoPublicoAtual` (selo "Fora do público atual" do ADMIN: compatível / incompatível com motivos / ainda não verificado / falha; só sinaliza) e `lerPerfilPublico` (a ativação e os três cadastros de uma pessoa, cada leitura que falha = `null`), que alimenta `regrasDeEntrada`, a vitrine e a Minha Área com a tabela de `publicos-nucleo.js`. |
| `forca-agil/programa-cobertura-nucleo.js` | index.html | **Painel do Programa — núcleo PURO** (`window.faProgramaCobertura` / `module.exports`; sem Firebase, DOM nem relógio): sobre os dados já lidos, a situação única de cada pessoa da base oficial (realizou > inscrita > interessada > cadastrada sem engajamento > sem cadastro), ausências por turma, qualidade do check-in por pessoa (realizou / ausente / não verificável), ocupação operacional × pessoas únicas, emparelhamento máximo pessoa × vaga com as regras de entrada de `turmas-util.js` (`foraDoPublicoAtual`, `conflitosDeParticipacao`), calendário útil com limite de turmas simultâneas por público e encaixe EXATO de turmas novas (programação dinâmica; guloso marcado "pelo menos" só quando grande demais), diagnóstico, decisões, diretorias e gerências por recorte de público (`porPublico`: `todos` e cada público, com o total e todas as diretorias) e a prévia da importação da base (`previaBase`). Para o Relatório de pessoas, cada pessoa da `lista` traz `registros` (realizou/inscrita/interessada com o evento e a turma), o resultado traz `eventosPrograma` e `situacaoNosEventos(pessoa, eventos)` devolve a situação só nos eventos escolhidos, com a mesma ordem (todos os eventos = a situação do painel). Fonte única dos números de `#painel` (`teste-programa-cobertura-nucleo.js`, `teste-painel-relatorio.js`). |
| `forca-agil/roteiro.js` | index.html | Roteiro de facilitação (base por evento + personalização por turma), sem rota própria; usado por ADMIN e `#facilitador` (`window.faRoteiro`). |
| `forca-agil/router.js` | index.html | Roteador por hash e controle de acesso às rotas (`window.faRouter`). |
| `forca-agil/auth.js` | index.html | Login, cadastro, sessão, níveis e perfis de acesso, menu (`window.faAuth`). **Recuperação de senha** (`sendPasswordReset`, usada pelo "Esqueci minha senha" e pelo "Enviar link de nova senha" do ADMIN, cuja confirmação diz que a própria pessoa cria a senha): o Firebase envia um LINK (nunca senha temporária), com `languageCode = 'pt-BR'` e endereço de volta institucional `https://forca-agil.previ.com.br/` (`VOLTA_SITE`); a proteção contra enumeração do projeto está ligada, então a mensagem é a mesma para conta existente e inexistente ("pedido enviado", não "e-mail entregue"), com o remetente `noreply@kyber-agil.firebaseapp.com` e a orientação de olhar a quarentena; falhas mostram a causa (rede, excesso de tentativas, e-mail inválido; outro código entre parênteses; sem resposta em 20 s → aviso); no console só o código, nunca o e-mail (`teste-recuperar-senha.js`). **Verificação de e-mail** (`enviarVerificacao`, no cadastro e no "Reenviar e-mail"): também `languageCode = 'pt-BR'`; o mesmo endereço de volta `VOLTA_SITE` (`https://forca-agil.previ.com.br/`, autorizado em Authentication › Domínios autorizados), de onde quer que o pedido parta; o link do e-mail continua processado pelo Firebase em `kyber-agil.firebaseapp.com`. Se o Firebase recusar o endereço de volta (`auth/*-continue-uri`), o envio falha com o código e "avise a coordenação" — nunca sai sem o retorno em silêncio; prazo de 20 s. O painel "Confirme seu e-mail" (`prepararPainelVerificacao`, também chamado pelo router no login de conta não confirmada) diz a verdade em três situações: `enviado` (o cadastro desloga a pessoa, então não há botão de reenviar — a orientação é entrar de novo), `falhou` (conta criada, falha com o código, nunca "Enviamos") e `pendente` (conectada, com o botão de reenviar; texto neutro — "ainda não foi confirmado", nunca "foi enviado", porque o envio anterior pode ter falhado); remetente e quarentena à vista (`teste-verificacao-email.js`). Contas existentes: o login não valida formato nem tamanho de senha e nada desta área grava, desconecta ou pede nova confirmação a quem já entra (`teste-login-contas-existentes.js`). O texto dos e-mails é do Firebase: nome público, remetente, assunto e o corpo da redefinição são configurados no console (o corpo da verificação não é editável). |
| `forca-agil/stars.js` | index.html | Fundo animado. |
| `forca-agil/app.js` | index.html | Início e Turmas: vitrine de eventos/turmas, interesse, lista de espera, abertura animada. |
| `forca-agil/home-nav.js` | index.html | Navegação lateral do Início. |
| `forca-agil/conteudos-nav.js` | index.html | Navegação lateral de Conteúdos. |
| `forca-agil/repo.js` | index.html | Repositório (nó `holocron`). |
| `forca-agil/game-data.js` | index.html | Catálogo de conteúdos de treinamento (blocos, níveis, patentes). |
| `forca-agil/game.js` | index.html | Treinamento: autodiagnóstico, patente, histórico; treinamento do tipo jogo (abre a página do jogo em tela cheia). |
| `forca-agil/jogo-ultima-transmissao.js` | jogo-ultima-transmissao.html | Jogo de revisão "A Última Transmissão" (página própria, com o seu CSS, aberta por `game.js` numa moldura; aberta direto, volta ao Treinamento). Não grava nada. |
| pasta `apresentacao-porto-lume/` de forca-agil | (pasta própria) | Apresentação "Missão Porto Lume" do Episódio IV (versão de oficina de 08/11: `index.html`, `js/`, `audio/`, `fontes/`), aberta por `game.js` como o jogo, só para admin (`soAdmin` em game-data.js); o script que estava dentro do HTML foi para `js/principal.js` (CSP). Aberta direto, volta ao Treinamento. Não grava nada. |
| pasta `apresentacao-rebeliao-iii/` de forca-agil | (pasta própria) | Apresentação "A Rebelião se Espalha: O Império e a Missão da Galáxia" do Episódio III (`index.html`, `js/principal.js` — o script saiu do HTML por causa da CSP —, `js/`, `audio/`, `fontes/`). Treinamento `rebeliao-iii` de `game-data.js`, só admin. Sem o vídeo do teaser (tem fotos de pessoas e não vai para o repositório público): a cena do teaser aponta para o treinamento "Teaser da Jornada". CSP própria em `firebase.json`. Prova: `teste-treinamento-ep3-teaser-bbdw.js`. |
| pasta `apresentacao-bbdw/` de forca-agil | (pasta própria) | Palestra da BB Digital Week 2026 como treinamento `bbdw-2026` (`game-data.js`): `index.html`, `js/principal.js` (seta/espaço/passador/clique, F tela cheia) e `slides/` (14 JPG exportados do PowerPoint + `slide-07.mp4`, gravação do site com dados de demonstração). CSP própria em `firebase.json`. |
| `forca-agil/jogo-ultima-transmissao.css` | jogo-ultima-transmissao.html | Estilo do jogo: tela única de projetor; no celular, letra maior e rolagem. |
| `forca-agil/qrcode.min.js` | index.html | Biblioteca de QR Code (vendorizada). |
| `forca-agil/certif.js` | index.html | Geração do certificado sobre `cert-template-v3.png`; lote em PDF num .zip com uma pasta (`downloadPasta`). |
| `forca-agil/admin.js` | index.html | Painel ADMIN (eventos, turmas, participantes, cadastros, admins, diretores, facilitadores, sorteios, roteiro); exportações CSV (`toXls`). Carrega o Manual sob demanda. |
| `forca-agil/painel-programa-admin.js` | index.html | ADMIN › Painel do Programa (`window.faInitPainelAdmin`, chamado por `admin.js` ao abrir o ADMIN): convidados, configuração do programa com auditoria, dias sem expediente e importação da base oficial (.xlsx/.csv pela `xlsx.mini.min.js` sob demanda) com prévia e confirmação; a base vigente mostra o arquivo de origem e pode ser baixada ("Baixar a base vigente (Excel)", só leitura) no mesmo formato do importador, para corrigir e importar de novo. |
| `forca-agil/avaliacao.js` | index.html | "Avaliar oficina" (`#avaliacao`): formulário da oficina por turma. |
| `forca-agil/checkin.js` | index.html | Check-in por QR Code (`#checkin`). |
| `forca-agil/pedidos.js` | index.html | "Faça um pedido" (Ajuda) e aba Pedidos do ADMIN. |
| `forca-agil/dashboard.js` | index.html | Aba Dashboard (agrega "Avaliar oficina"; "Participantes" = quem realizou a turma — inscrição confirmada e presença na frequência mínima do evento, lida de `turmas-checkin`; exporta as avaliações do escopo em planilha). |
| `forca-agil/aluno.js` | index.html | Minha Área (`#minha-area`). |
| `forca-agil/facilitador.js` | index.html | Minhas Facilitações (`#facilitador`). |
| `forca-agil/painel-programa.js` | index.html | Painel do Programa (`#painel`, `window.faPainelPrograma`): visão executiva (cobertura, viabilidade, principais gaps, decisões) e consultas (`?v=diretorias|mobilizacao|ausencias|capacidade|evolucao|relatorio`; `relatorio` = Relatório de pessoas, só admin geral: eventos do programa × situações, situação só nos eventos marcados por `situacaoNosEventos`, lista por diretoria e Excel com as abas Relatório e Filtros — `teste-painel-relatorio.js`); lê os nós uma vez ao abrir e a cada "Atualizar dados" (sem ouvintes permanentes), com o horário da leitura pelo relógio do servidor; desenha só o resultado de `programa-cobertura-nucleo.js` (`teste-painel-programa.js`). Bloco 3 · Gaps por diretoria em dois modos (botão "Mostrar", `st.modo`): Pessoas a alcançar (barra do GAP numa escala absoluta comum, limite redondo ≥ maior GAP do recorte, `escalaGap`) e Cobertura (%) (0–100%, realizado + participação potencial = projetados − realizado, divisor na cobertura do recorte); nada é recalculado na tela. Filtro de público (Todos, Técnicos, Gestores, Diretores, Assessores) no bloco Gaps por diretoria e em Diretorias e áreas, sobre `porPublico` do núcleo; só o admin geral vê cada gerência (`gerenciasTodas`), os nomes ao tocar nela e o Excel com nomes (filtrado pelo público escolhido); convidados ficam com os números e as gerências de menos de 5 pessoas agrupadas. O que parece clicável leva a algum lugar: o nome da diretoria nos Gaps abre Diretorias e áreas com ela aberta (`?v=diretorias&d=<sigla>`), cada decisão é um cartão-link para a consulta dela (`?v=…&foco=<bloco>`, mapa `DESTINO_DECISAO`; decisão sem destino fica sem link) e o "← Voltar ao painel" devolve ao bloco de origem (`&de=` → `#painel?foco=`). Na lista "Interessadas sem inscrição" da Mobilização, cada pessoa tem "Confirmar na turma" (um por turma do interesse; `turmasInteresse` e `chave` da lista do núcleo, fora do Excel), que abre `#admin?turma=<turma>&p=<pessoa>`: `admin.js` (`irParaTurmaDoEndereco`) abre a aba Eventos, o evento e a turma, mostra "Todos os interessados" e destaca a linha da pessoa (MB8–MB10 em `teste-painel-programa.js`). |
| `forca-agil/init.js` | index.html | Inicialização no `DOMContentLoaded` e guarda do painel ADMIN. |
| `forca-agil/manual.js` | sob demanda | ADMIN › Manual (documentação para pessoas). Injetado por `admin.js` na primeira vez que a aba é aberta. |
| `forca-agil/xlsx.mini.min.js` | sob demanda | Exportação Excel (ADMIN e Painel do Programa). |

Imagens e templates ficam em `forca-agil/assets/` e `forca-agil/cert-template-*.png`.

---

## 3. Dicionário do banco

Firebase Realtime Database, projeto `kyber-agil`. **52 nós** na raiz de `database.rules.json`.
"Módulos" lista os arquivos que leem ou gravam o nó (conferido por busca no código).
Para **quem pode ler e gravar**, a fonte é sempre `database.rules.json`.

### Pessoas e acessos

| Nó | Finalidade | Módulos | Observação |
|---|---|---|---|
| `fa-users` | Perfil de cada cadastro (nome, área, e-mail, situação). Quem grava: o próprio cadastro público (`register`) e o "Completar cadastro" (`completarCadastro`: login @previ.com.br com e-mail confirmado e sem cadastro; só os campos públicos, com `emailVerificationRequired`), a anotação da confirmação e, com a sessão do ADMIN, criar conta (`criarContaPorAdmin`: reautentica, cria o login, volta ao admin e só então grava, por transação que nunca sobrescreve), editar, bloquear, confirmar cadastro e corrigir e-mail (`teste-seguranca-fa-users-1a.js`, `teste-rules-fa-users-compat.js`). Login sem cadastro não entra nos módulos (verificação ou "Completar cadastro"). Endurecimento das regras em duas PRs e ordem obrigatória: `docs/seguranca-fa-users.md`. `emailConfirmado` (true) + `emailConfirmadoEm` (horário do servidor): anotação da confirmação do e-mail. | admin, auth, avaliacao-produto, pedidos | Confirmação do e-mail ≠ liberação pelo admin (`adminApproved`/`approvedAt`, `createdByAdmin`). A confirmação mora no Firebase Auth; o site a anota no cadastro no login (`auth.js` `anotarEmailConfirmado`), uma vez, só com o token dizendo `email_verified`, no cadastro do próprio e-mail; `emailConfirmadoEm` é quando o SITE registrou, não o clique no link; sem `emailConfirmadoEm` = confirmação anterior registrada pela anotação única a partir do Auth. As regras (`.validate`) não deixam criar a marca sem isso, nem apagar ou mudar marca e data depois (`teste-rules-email-confirmado.js`). Não muda acesso. ADMIN › Cadastrados: filtro "Pendentes" (cadastro próprio sem confirmação registrada, sem liberação e sem bloqueio) e colunas "Confirmação do e-mail"/"Liberação administrativa" (registros independentes; ajuda "Como ler esta lista" ao lado do contador) por um critério só (`admin.js` `situacaoCadastro`), igual na tela, nas contagens, no menu ⋯ e no Excel (`teste-cadastrados-pendentes.js`). Categorias únicas (célula, filtros e Excel): confirmação (`confirmacaoCadastro`) = Sim (com a data do registro, ou "data não registrada" na anotação única) / Não registrada (o banco não distingue "não confirmou" de "confirmou e ainda não voltou ao site") / Não exigida (conta criada pelo admin ou cadastro anterior à exigência de 14/08/2026); liberação (`liberacaoCadastro`) = pelo admin (botão: data e quem, desde 15/08/2026) / conta criada pelo admin / liberação antiga, sem data nem autor (`adminApproved` sem `approvedAt` nem `createdByAdmin`: todos cadastros anteriores à exigência; quem e quando marcou não existe) / sem liberação. Filtros combináveis (situação e busca à vista; área, confirmação, liberação, liberado por e data do cadastro em "Mais filtros"; opções só do que está gravado), ordenação por nome, cadastro e liberação; o Excel baixa o conjunto da tela, na ordem da tela. "Liberado por": a identidade é o e-mail gravado (`approvedByAdmin`/`createdByAdmin`; não há UID), com o nome ATUAL do cadastro desse e-mail na tela, no filtro e no Excel (o nome gravado na época, ex. apelido, continua no banco); liberação sem e-mail gravado fica separada pelo nome, nunca unida por semelhança. Computador (≥ 1180 px, caixa na largura máxima): cabeçalho da tabela fixo abaixo do menu (73 px), sem rolagem interna, larguras por coluna (table-layout: fixed) — nenhum conteúdo alarga a tabela; texto quebra nos espaços, antes do "@" e nos pontos, e só parte uma palavra que sozinha não caiba (nada truncado); até 1179 px, cartões (`teste-cadastrados-filtros.js`). A correção de e-mail (troca de chave) não leva a confirmação do e-mail antigo. Canal de criação (por onde a conta foi criada; ≠ liberação administrativa; NÃO comprova quem preencheu o formulário, que grava já conectado como a conta nova e não registra quem digitou), calculado na tela por `admin.js` `origemCadastro`, um critério só para a célula "Cadastro e canal", o filtro e o Excel, sem gravar nada: `createdByAdmin` → painel do administrador (o e-mail do admin fica gravado); `emailVerificationRequired` → formulário de cadastro; nenhuma das duas e `createdAt` antes de 14/08/2026 21:41 (commit 277db9b, quando as duas marcas nasceram) → formulário pelo fluxo da época (o único caminho); qualquer outro caso → "Não comprovado" (`teste-cadastrados-pendentes.js`). Regras de gravação (PR 1-B, geradas por `.github/scripts/montar-regras-fa-users.js`; leitura sem mudança): o admin geral (lista fixa + `fa-admins`) grava qualquer cadastro; a própria pessoa, só na chave do próprio e-mail (a mesma `emailKey()` do site, exata para e-mails de caracteres ASCII imprimíveis; acento ou outro alfabeto → o admin cadastra), só CRIA (chave vazia, campos públicos, `email` = o do login, `emailVerificationRequired: true`) e só ANOTA a confirmação; não apaga o cadastro nem muda nenhum outro campo (bloqueio, liberação, nome, e-mail); perfis especiais não gravam em cadastro de ninguém (`teste-rules-fa-users.js`, `teste-regras-fa-users-chave.js`). Nome/área editáveis no ADMIN › Cadastrados. O nome de pessoa é sempre gravado em maiúsculas e sem acentos (`faTurmasUtil.nomePessoa`), em toda porta que grava nome: cadastro, criar conta, editar cadastro, listas do ADMIN e inclusão em turma (`teste-editar-cadastro.js`). |
| `fa-contas-teste` | Conta de teste: identificação SÓ administrativa de ADMIN › Cadastrados, por chave do e-mail: `{ marcada, email, por, em, auditoria[, movidoPara] }`. Nenhum outro código lê este nó (login, rotas e acesso não dependem dele). Desmarcar = `marcada: false` (nada se apaga); na correção de e-mail, DEPOIS de os dados mudarem de chave e numa gravação própria (a marca nunca impede a correção; falhou, o painel avisa para marcar de novo), a chave nova nasce marcada e a antiga fica `marcada: false` com `movidoPara`. Regras geradas por `.github/scripts/montar-regras-contas-teste.js`. | admin | Só o admin geral lê e grava; `marcada: true` só com o e-mail igual ao do cadastro; autoria do token e horário do servidor; toda mudança traz o seu evento novo em `fa-contas-teste-auditoria` na mesma gravação (`teste-rules-contas-teste.js`, `teste-contas-teste.js`). |
| `fa-contas-teste-auditoria` | Histórico da conta de teste: um evento por mudança (`acao`: marcar · desmarcar · mover; `chave`, `email`, `por`, `em`; no mover, `chaveAnterior` e `emailAnterior`). | admin | Só acréscimo (nunca muda nem se apaga); só o admin geral; o evento tem que corresponder à marca gravada junto. |
| `fa-users-log` | Histórico das correções de cadastro feitas pelo ADMIN. | admin | Só admin grava. |
| `fa-admins` | Quem é admin (além da lista fixa em `auth.js`). | admin, auth, pedidos | Cada pessoa lê só o próprio registro. Incluir e remover administradores: só os dois super-admins. O `name` de quem já está na lista qualquer admin atualiza — é a cópia que ADMIN › Cadastrados › Editar cadastro grava junto, que antes fazia a edição de quem é admin falhar inteira (`teste-rules-admins-nome.js`). |
| `fa-diretores` | Quem vê eventos marcados "só para diretores e administradores". | admin, auth | Não dá acesso de admin. |
| `fa-gerentes` | Lista de gerentes por e-mail (`{ email, name, addedAt, addedBy, nivel?, nivelEm?, nivelPor?, nivelPorNome? }`, chave = chave do e-mail — vale mesmo sem cadastro no site). `nivel` = `executivo` \| `nucleo` (ausente = Não informado; um campo só = um nível por pessoa; nunca deduzido). Público "Gerentes" (todos os níveis), "Gerentes executivos" e "Gerentes de núcleo" (só o nível — `publicos-nucleo.js`) e "Técnicos" (só quem não está). Aba ADMIN › Gerentes: lista colada (com nível), nível por linha, classificação em lote com resumo antes de gravar, filtro e exportação. | admin, aluno, app, turmas-util | Só admin grava; só e-mail @previ.com.br; `nivel` só `executivo` ou `nucleo` (`teste-rules.js`, `teste-rules-inscricoes.js` seção G, `teste-gerentes-nivel.js`). Não dá acesso de admin. |
| `fa-outros-publicos` | ADMIN › Outros públicos: um registro por pessoa (`{ email, name, categorias, addedAt, addedBy, updatedAt, updatedBy }`, chave = chave do e-mail), `categorias` = `estagiario`, `menorAprendiz`, `coaud`, `conselhoDeliberativo`, `conselhoFiscal`, `conselhoConsultivo`, `assessor` (só `true`; várias por pessoa; a lista vem de `publicos-nucleo.js`). Os agrupados (Estagiários e menores aprendizes; Conselheiros = os três conselhos, sem o COAUD) não têm registro. | admin | Só os super-admins gravam e leem a lista inteira (há menores de idade); admin e a própria pessoa leem um registro (`montar-regras-outros-publicos.js`, `teste-rules-outros-publicos.js`). Decide participação **só com a ativação ligada** (`publicos-config`): os públicos novos e a classificação de Técnicos. |
| `publicos-config` | Ativação dos públicos (Entrega B): `{ ativo, em, por, porNome }`. `ativo = true` liga Diretores, as sete categorias de `fa-outros-publicos` e os dois agrupados como públicos que restringem no "Público-alvo" do evento, e a classificação nova de Técnicos (fora de Gerentes, Diretores e Outros públicos). Ausente ou `false` = tudo como antes. Ligada/desligada em ADMIN › Outros públicos, com a prévia do impacto. | admin, aluno, app, turmas-util | Qualquer conta @previ lê; só os super-admins gravam, assinando com o próprio e-mail (`montar-regras-outros-publicos.js`; `teste-rules-publicos-ativacao.js`). Não toca acesso, login nem perfis. |
| `fa-facilitadores` | Quem vê a página `#facilitador`. | admin, auth | Não põe a pessoa em nenhuma turma (isso é `turmas-equipe`). |
| `fa-painel-convidados` | Convidados do Painel do Programa: `{ email (@previ), name, addedAt, addedBy (@previ) }`, chave = chave do e-mail. Só consultam `#painel`. | auth, painel-programa-admin, admin (correção de e-mail) | Admin geral grava; admin lê a lista; a pessoa lê só o próprio registro (`teste-rules-programa-painel.js`). Entra na correção de e-mail (`CADASTRO_NOS_POR_CHAVE`). |
| `programa-config` | Parâmetros do Painel do Programa: `prazo`, `eventos` (`{ <evento>: true }`), `facilitadores` (`{ <chave>: e-mail }`, fora do público), `antecedenciaDiasUteis`, `limiteParalelo` (`tecnicos`, `gestores`), `formatos` opcionais por público (`encontros`, `horarioInicio`, `horarioFim`, `vagas`), `margem` (pessoas do público que podem não realizar: meta = público − margem; reduz o déficit das turmas extras), `facilitacao` (opcional: `disponiveis`, `tecnicos`, `gestores`, `aberta`, inteiros 1–20 — facilitadores como recurso compartilhado; preenchido, substitui `limiteParalelo` no encaixe e no alerta de simultaneidade), `ocupacaoEsperada` (opcional, inteiro 1–100: cenário realista ao lado do máximo — realizam essa % de quem cabe nas turmas e de cada turma extra; não muda os demais números), `composicao` (`total`, `situacaoInativa`, `cargoIncompativel`: conferência total = não ativa + cargo não compatível + público da base, com aviso no painel quando não fecha), `atualizadoEm` (servidor), `atualizadoPor`. | painel-programa, painel-programa-admin | Admin geral grava (validado campo a campo); admin e convidados leem. |
| `programa-config-auditoria` | Histórico das alterações do Painel do Programa (configuração, calendário, base): `{ campo, antes, depois, motivo?, em (servidor), por }`. | painel-programa-admin | Só acréscimo (não muda nem apaga); só admin lê. |
| `programa-calendario` | Dias sem expediente do Painel do Programa: `<AAAA-MM-DD>` → `{ motivo, em, por }`. Sábado e domingo nunca contam (regra do núcleo). Vale para todos os programas. | painel-programa, painel-programa-admin | Admin geral grava; qualquer conta @previ logada lê (só datas; desde 20/12/2026, para o convidado de qualquer programa). |
| `programa-nao-participa` | Pessoas da base indicadas como "não vão fazer" (`<chave>: true`, sem o motivo). Entra na segunda conta do painel; inscrever a pessoa no ADMIN retira a indicação na mesma gravação, com auditoria (02/12/2026); a página Turmas não deixa a própria pessoa registrar interesse e pede para falar com a GETHO. | painel-programa, painel-programa-admin, admin (portas de inscrição), app (Turmas) | Admin geral grava, sempre junto com o detalhe; admin e convidados leem a lista; a própria pessoa lê só a própria marca. |
| `programa-nao-participa-detalhe` | Motivo da indicação: `{ motivo (ferias, licenca, saiu — "Saiu da empresa" — ou outro), volta?, em (servidor), por }`. | painel-programa-admin | Só o admin geral lê e grava. |
| `programa-fora-publico` | Pessoas fora do público do programa, para a consulta Público: antes e agora (10/12/2026): `<id>: { nome, cargo, grupo: cargo|inativa, saiu (opcional: para onde foi) }`. Só nome e cargo, sem CPF nem matrícula. | painel-programa | Só o admin geral lê; ninguém grava pelo site (carga pelo console do Firebase). |
| `programa-conflitos` | Marcações da consulta Conflitos do Painel (02/12/2026): `<id do conflito>: { estado: tratado|aceito, nota (obrigatória em aceito), em, por, tipo, resumo }`. O id vem do núcleo (`tipo|turma|pessoa`); ausente = em aberto. | painel-programa | Só o admin geral lê e grava; cada marcação e cada reabertura vão também para `programa-config-auditoria`. |
| `programa-publico-alvo` | Base oficial do público-alvo, versionada: `versoes/<n>` = `{ importadaEm, importadaPor, total, origem, pessoas: { <chave>: { email, nome, gerencia, diretoria, nivel? } } }` (imutável depois de gravada) e `vigente` = n. `nivel` (`tecnico` | `gestor` | `diretor` | `assessor`, da coluna nível da planilha) define o público no painel; diretor e assessor só ocupam vaga em turma sem público de cargo e não geram turma extra. | painel-programa, painel-programa-admin | Admin geral grava (versão nova + vigente na mesma gravação, só depois da prévia); admin e convidados leem. Sem `nivel`, técnico/gestor vem de `fa-gerentes`. |
| `programas` | Cadastro dos programas (20/12/2026): `<id>: { nome (1–120), ordem?, em (servidor), por (quem gravou) }`; id `a-z0-9-` (3–40). `principal` guarda só o nome do programa dos nós `programa-*`; os outros ids têm os dados em `programas-dados/<id>`. | programas (lista), painel-programa, painel-programa-admin, auth, admin, app | Admin geral grava; qualquer conta @previ logada lê. |
| `programas-dados` | Dados de cada programa além do principal: `<id>/config`, `auditoria`, `publico-alvo`, `nao-participa`, `nao-participa-detalhe`, `fora-publico`, `conflitos`, `convidados` — o mesmo formato dos nós `programa-*` (e de `fa-painel-convidados`). | programas (caminhos), painel-programa, painel-programa-admin, auth (convidado), admin e app ("não vai fazer") | As mesmas regras dos nós do principal, geradas por `montar-regras-programas.js` (não editar à mão), com o convidado do próprio programa; só se grava em programa cadastrado e nunca em `programas-dados/principal`. `config/eventos` de qualquer programa (e `programa-config/eventos`) é lido por qualquer conta @previ logada, para a página Turmas. |
| `fa-avaliacao-autorizados` | Perfil funcional "Avaliação" (`avaliacao` ou `avaliacao-arquitetura`), de A FLORESTA, que saiu do site em 09/12/2026. | auth | `auth.js` ainda lê (perfil da sessão); não há mais tela que conceda; só admin geral grava. |
| `fa-avaliacao-autorizados-auditoria` | LEGADO: histórico desses acessos. | — | Só acréscimo; nenhum código usa desde a saída de A FLORESTA. |
| `fa-avaliacao-acessos` | LEGADO: perfis antigos consulta/avaliador/gestor. | — | Congelado; nenhum código lê nem grava; não concede nada. |

### Eventos, turmas e participação

| Nó | Finalidade | Módulos | Observação |
|---|---|---|---|
| `eventos` | Evento: nome, carga horária, frequência mínima, conteúdo público, publicação e restrições — inclusive `bloqueiaParticipantesDe` (`{ <outroEvento>: true }`: quem tem interesse ou inscrição não removida numa turma desses eventos não manifesta interesse nas turmas deste nem entra na fila dele; conferido na tela, no banco, na hora do clique — `teste-interesse-participacao-anterior.js`) e `umaTurmaPorPessoa` (bool): quem tem interesse ou inscrição não removida numa turma deste evento não entra em outra, nem na fila; o card diz em qual turma ela está e como trocar. `umaTurmaComEventos` (`{ <outroEvento>: true }`, "Contar turmas de outros eventos") **saiu do formulário** (bloqueava as mesmas pessoas que `bloqueiaParticipantesDe`): continua lido por `regrasDeEntrada` onde existir, não é mais gravado pelo formulário e é convertido por `converter-contar-turmas.js` (acrescenta os eventos em `bloqueiaParticipantesDe` e guarda o valor antigo em `umaTurmaComEventosHistorico`; simulação por padrão, gravação só com confirmação e assinatura; `teste-converter-contar-turmas.js` prova as mesmas decisões antes e depois). `dispensaCmflex` (bool; ausente = o evento usa o CMFlex, como sempre foi): marcado, o card não manda ninguém para o CMFlex (depois do interesse: "a organização confirma sua vaga"), o Confirmar do painel pergunta pela vaga, o Encerrar interesse não fala em CMFlex e o formulário da turma esconde "Link do CMFlex" — só textos; o fluxo interesse → confirmação do admin → inscrita é o mesmo (`teste-turma-vagas-gerentes.js`). O "Quem participa" (`publicoDesc`, no formulário "Público-alvo") segue a tabela de `publicos-nucleo.js`: o menu separa o que restringe do que só descreve. As regras de entrada são um critério só, `faTurmasUtil.regrasDeEntrada` (`turmas-util.js`), usado pela pessoa (`app.js`, e a prévia da Minha Área em `aluno.js`) e pelas portas do painel que põem alguém numa turma (`admin.js` `barradoPelasRegrasDoEvento`: ＋ Participante, Confirmar, Mover da fila — o Sorteio tem regras próprias), lido do banco na hora; falha de leitura recusa. O mesmo critério cobre as regras da turma (`vagas`, `publicoCargo`). `visibilidade` (`'elegivel'` | `'todos'`; ausente = `'elegivel'`; gravado só quando o admin escolhe "Mostrar para todos" ou troca um valor já gravado — evento antigo salvo sem mexer na opção continua sem o campo): SÓ quem vê o evento na página Turmas, nunca quem participa — no padrão, evento e turma só aparecem para quem atende às restrições (só diretores, lista do evento, Gerentes/Técnicos do evento e da turma, lista da turma); com `'todos'` o evento aparece para qualquer pessoa logada, com o público permitido no título e o motivo no lugar dos botões de interesse e de lista de espera, e turma de lista própria continua escondida; admin vê tudo e registro ativo mantém a turma visível. Critério único em `faTurmasUtil.vitrineMostraEvento`/`vitrineMostraTurma` (`turmas-util.js`); as regras do banco não leem o campo (`teste-visibilidade-evento.js`; recusa no banco: `teste-rules-inscricoes.js`, bloco V). Turmas e treinamentos pertencem a um evento. | admin, aluno, app, avaliacao, dashboard, facilitador | Escrita de admin. |
| `eventos-publico` | Público restrito de um evento fechado (quem pode vê-lo e participar). | admin, aluno, app | Só admin grava. |
| `turmas` | Turma: nome, datas, horário, sala (`sala`, texto opcional, mostrado no card público e no ADMIN), evento a que pertence, link do CMFlex, restrição, `vagas` (inteiro; ausente = "igual ao evento": vale `eventos/<ev>/vagasPorTurma`, e nenhum dos dois = sem limite — `faTurmasUtil.vagasEfetivas`; interesse + inscrição não removidos ocupam vaga — lotada, o card não aceita interesse novo e o painel pede motivo, gravado em `turmas-interesse/<t>/<pessoa>/acimaDasVagas`) e `publicoCargo` (`gerentes` / `gerentesExecutivos` / `gerentesNucleo` / `tecnicos` — Gerentes + um nível = o nível; **o formulário de turma não oferece mais o seletor** — a turma herda o público-alvo do evento; o campo continua lido e, numa turma que já o tenha, o seletor aparece só nela; nenhuma turma real o usava em 03/11/2026; ausente = "Igual ao evento": vale o `publicoDesc` do evento quando é "Gerentes" ou "Técnicos"; presente, SOMA-SE ao do evento (contraditórios = `conflito`, ninguém entra, aviso no formulário e no card) — `faTurmasUtil.cargoEfetivo`; as outras categorias do "Quem participa" são só descrição — lista `fa-gerentes`). Ordem do card: Realizada → Em andamento → Inscrições encerradas (sem botão) → registro da própria pessoa → regra que barra (público → participação anterior → uma turma por pessoa → lotada) → "Tenho interesse" (`teste-turma-vagas-gerentes.js`). | admin, aluno, app, auth, avaliacao, checkin, dashboard, facilitador, game, roteiro, turmas-util | Criada e editada no ADMIN. Só admin grava (`montar-regras-inscricoes.js`). |
| `turmas-publico` | Público restrito de uma turma fechada ("Restringir a uma lista específica de e-mails" em Editar turma; soma-se às regras do evento). | admin, aluno, app | Só admin grava; é a barreira real da restrição. |
| `turmas-interesse` | Ligação pessoa ↔ turma: interessada, inscrita (`confirmedByAdmin`), removida, com motivo e destino da saída. Transferência pelo painel (`movimentarParaTurma`, admin.js): na origem `removedParaTurma`/`removedParaTurmaLabel`/`removedParaStatus`; no destino a data original do interesse em `date`, mais `movimentadaEm` e `movimentadaDe` (de onde, situação, motivo, quem). | admin, aluno, app, auth, avaliacao, checkin, dashboard, game, turmas-util | Base do nível `enrolled`. Admin grava tudo; a pessoa só na própria chave: registrar interesse (sem campo do admin, cabendo em lista da turma e do evento, diretores, gerentes/técnicos do evento e da turma, inscrições abertas) ou remover o próprio registro sem mexer no que o admin anotou (`montar-regras-inscricoes.js`, `teste-rules-inscricoes.js`). **Exceção do admin** (`excecaoAdmin`: `{ regras: { lista-evento \| lista-turma \| diretores \| cargo \| participacao \| umaTurma: true }, motivo (5–500), por (@previ, **o e-mail de quem grava** — ninguém assina por outro admin; só a cópia da correção de e-mail leva o autor original), porNome, em, turma }`, `turma` = a própria): só o admin grava; a pessoa não cria, não muda e não apaga (ao sair, fica; e ela não regrava sozinha um registro com exceção — voltar passa pelo admin). Entrar na turma — registro novo, reativado ou interesse → inscrição — de quem está fora do público que o banco confere (cargo do evento/turma, lista do evento/turma, só diretores) exige a exceção, salvo a correção de e-mail do ADMIN (cadastro novo com `emailCorrigidoDe` na mesma gravação); manutenção de registro que já existe não pede nada (`teste-rules-excecao-admin.js`). Vagas, uma turma por pessoa e já participou: só na tela (o painel pede a exceção para as duas últimas). A exceção nunca toca acesso, login nem perfis. |
| `turmas-interesse-log` | Histórico de interesse registrado/removido; transferências do painel (`transferida_saida`/`transferida_entrada`, com `de`, `para`, motivo e, no destino, o `registroAnterior` substituído). | admin, app | Admin grava tudo; a pessoa só acrescenta itens no próprio histórico (`registrado`/`removido`, o próprio e-mail). |
| `fa-espera` | Lista de espera por evento, uma entrada por pessoa e origem (também lida pelo "Excel completo" do ADMIN › Eventos, com `turmas-interesse` e `turmas-interesse-log`, abas Visão por pessoa, Estado atual, Lista de espera e Histórico; só leitura); saída para turma grava `movedToTurma` e `movedToStatus`. No ADMIN, em ordem alfabética pelo nome, com exportação (CSV para o Excel, e folha para imprimir ou salvar em PDF) do evento inteiro ou por turma de origem, só leitura (`teste-fila-espera-exportar.js`). | admin, aluno, app | Remoção é lógica (`removed`). A pessoa grava só a própria entrada (`fa-espera/<chave>/<origem>`, chave da própria pessoa), só os campos que o site grava por ela e com o próprio e-mail, e nunca apaga; o resto é do admin (`montar-regras-fila-espera.js`, `teste-rules-fila-espera.js`). |
| `turmas-config` | Configuração da turma: finalizada, encerrada (= realizada, concluída), dia de check-in ativo, `cancelamento` (`{ motivo, justificativa?, em, por, porNome }`: turma cancelada, que não é realizada; não muda depois de gravado e não convive com `encerrada`; critério em `faTurmasUtil.turmaCancelada`). | admin, aluno, app, checkin, facilitador | Só admin grava (`montar-regras-inscricoes.js`). |
| `turmas-checkin` | Presença registrada por dia. | admin, aluno, checkin | |
| `turmas-sorteio` | Sorteios feitos na turma. | admin | |
| `turmas-equipe` | Equipe de facilitação da turma (responsável ou facilitador). | admin, facilitador, roteiro | Diferente de `fa-facilitadores`. Só admin grava (`montar-regras-inscricoes.js`). |
| `avaliacoes` | Respostas do "Avaliar oficina", por turma e pessoa. | aluno, avaliacao, dashboard | Cada pessoa lê e grava só a própria. |

### Roteiro de facilitação

| Nó | Finalidade | Módulos | Observação |
|---|---|---|---|
| `roteiros-evento` | Roteiro-base do evento (dias e atividades). | roteiro | Toda turma herda. |
| `turmas-roteiro` | Personalização do roteiro naquela turma (só as diferenças). | admin, roteiro | O roteiro efetivo é base + personalização. |
| `roteiro-tipos-atividade` | Lista editável de tipos de atividade. | admin, roteiro | Semeada na primeira abertura da aba. |

### Treinamento, conteúdo e progresso

| Nó | Finalidade | Módulos | Observação |
|---|---|---|---|
| `treinamentos` | Treinamento e a quais eventos pertence; `link` (só https), nos conteúdos que abrem um endereço (`JOGO.linkDoTreinamento`, ex.: Teaser da Jornada — o vídeo fica no Stream/OneDrive da Previ). | admin, game | `conteudoKey` vazio = conteúdo próprio em `treinamentos-conteudo`. |
| `treinamentos-conteudo` | Blocos, níveis e patentes de um treinamento criado no painel. | admin, game | |
| `fa-progress` | Progresso de cada pessoa (autodiagnóstico, conteúdos lidos). | admin, firebase | |
| `fa-progress-historico` | Uma linha por patente revelada, por treinamento. | admin, game | Refazer não apaga. |
| `fa-reset-signal` | AUXILIAR: avisa o navegador da pessoa que o admin resetou o progresso. | admin, firebase | |
| `holocron` | Conteúdos enviados no Repositório. | admin, repo | |
| `fa-holocron-hidden` | AUXILIAR: conteúdos do Repositório ocultos pela moderação. | admin, repo | |
| `fa-seeds-hidden` | AUXILIAR: conteúdos-semente ocultos pela moderação. | admin, repo | |
| `fa-seeds-deleted` | AUXILIAR: conteúdos-semente excluídos pela moderação. | admin | |
| `pedidos` | Pedidos abertos pelas pessoas ("Faça um pedido"), com status e resposta. | admin, aluno, pedidos | Exclusão é lógica (lixeira). |
| `apostas` | LEGADO: antiga Construção da Aposta (saiu do site em 19/12/2026; vive fora do repositório, como HTML independente). Os dados de teste são apagados pela conta de serviço (`apagar-apostas-teste.yml`). | — | FECHADO: ninguém lê nem grava pelo site (`teste-rules.js`). |

### Legado

| Nó | Finalidade | Módulos | Observação |
|---|---|---|---|
| `fa-ranking` | LEGADO: ranking de versões antigas. | — | Nenhum código lê nem grava. |
| `players` | LEGADO: jogadores de versões antigas. | admin | Só uma limpeza por e-mail no ADMIN ainda toca o nó. |

---

## 4. Regras de segurança (resumo)

A fonte é `database.rules.json`; aqui só os princípios, para orientar quem lê as regras:

- Nada é público: todo nó exige autenticação com e-mail `@previ.com.br`, verificado no
  servidor (`auth.token.email`), não na tela.
- A raiz do banco não é lida nem gravada diretamente.
- Admin é a lista fixa de super-admins **ou** `fa-admins`. Só super-admins mexem em `fa-admins`.
- Auditorias são só de acréscimo: as regras recusam reescrever ou apagar.
- `apostas` está fechado para todos (a Construção da Aposta saiu do site em 19/12/2026).

Provas: `teste-rules*.js` (emulador, job `testes-rules`).

> **09/12/2026 — A FLORESTA saiu do site** e vive no Portal do Mapa (pasta `mapa_1211`). Os 64 nós dela ficaram **sem
> regra** no banco: ninguém lê nem grava pelo site; os dados não foram apagados.

---

## 5. Deploy e CI

Hospedagem: Firebase Hosting, projeto `kyber-agil` (`.firebaserc`). `firebase.json` publica a
raiz do repositório, ignora `*.md`, `*.txt`, arquivos ocultos, `scraps/`, `screenshots/`,
`uploads/`, `preview-chars.html`, `node_modules`, reescreve toda rota para `/index.html` e
manda `Cache-Control: no-cache` em JS, CSS, `/index.html` e `/` (com CSP nos dois últimos).

| Workflow | Quando roda | O que faz |
|---|---|---|
| `firebase-deploy.yml` | push em `main` | Publica hosting e regras do banco em produção. As regras publicadas são `database.rules.min.json` (B2: a compactação do fonte legível `database.rules.json`, gerada por `node .github/scripts/regras-compactas.js --gravar database.rules.min.json`; `teste-regras-compactas.js` confere byte a byte que o artefato é a compactação do fonte, com as mesmas regras e expressões). |
| `firebase-preview.yml` | push em `v2` | Publica no canal de preview `v2-preview`. |
| `firebase-preview-v3.yml` | push em `v3-quiz` | Publica no canal `v3quiz` e grava a URL em `PREVIEW_URL_V3.txt`. |
| `testes-automaticos.yml` | PR para `main`, `v2`, `v3-quiz` | Suíte hermética em 4 grupos (bloqueia o merge) + Smoke com login real (não bloqueia). |
| `teste-rules.yml` | PR para `main`, `v2`, `v3-quiz` | Testes das regras do banco no emulador (bloqueia o merge). |
| `aquecer-cache-playwright.yml` | push em `main` que muda o preparo de testes, diariamente e manual | Aquece o cache do Playwright. |
| `apagar-apostas-teste.yml` | manual | Limpeza dos dados de teste da antiga Construção da Aposta: sem confirmação só mostra um resumo sem nomes; com "APAGAR APOSTAS DE TESTE" apaga `apostas/` e as marcações `apostaHabilitada` das turmas (conta de serviço). |

Não há hook de pre-commit versionado no repositório nem passo de `node --check` no CI: erro de
sintaxe é pego indiretamente pelos testes herméticos (erro de página).

### Testes

- **Suíte hermética** (`.github/scripts/suite-hermetica.json`, executor `rodar-suite.js`):
  Playwright com Firebase falso, sem rede e sem segredo, desktop e 375 px. Roda local com
  `node .github/scripts/rodar-suite.js` e a raiz servida em `http://127.0.0.1:8811`.
- **Regras do banco**: `teste-rules*.js` no emulador.
- **Smoke** (`.github/scripts/smoke-site-real.js`): o site do PR servido localmente, com o
  Firebase **real** (Auth e banco de produção), login de uma conta admin de teste. Verifica que o
  site sobe, o banco responde, as rotas principais carregam com dados reais e nenhuma página
  lança erro. Não grava dados reais.
- **Checklist pós-deploy**: [`docs/checklist-pos-deploy.md`](checklist-pos-deploy.md) — o que só
  uma pessoa consegue conferir.
- **Backlog de testes**: [`docs/backlog-testes.md`](backlog-testes.md) — roteiros que poderiam
  ser automatizados e ainda não têm prova.

---

## 6. Padrões em uso

Só o que o código atual segue de fato. Convenções de trabalho (como abrir PR, celular primeiro,
"editar sem salvar é quebrado") estão no `CLAUDE.md` e nas skills e não são repetidas aqui.

- **Módulos globais**: cada arquivo é uma IIFE (`(function(){ 'use strict'; … })()`) e expõe a
  API em `window.fa*`. A maior parte do código usa `var` e funções ES5.
- **"Ainda não sei" não é "não tem acesso"**: decisões de acesso esperam a leitura terminar
  (`isAdminReady`, `isAvaliacaoReady`, `isEnrolledReady`) e são refeitas quando ela chega.
- **Leitura que pode não responder** mostra estado ("Carregando…", erro com "Tentar novamente"),
  nunca tela vazia.
- **Bibliotecas pesadas sob demanda** (a do Excel; o Manual em `admin.js`): só são baixadas por quem usa.
- **CSV**: `toXls` (interna de `admin.js`) gera CSV com `;` e UTF-8 com BOM, que o Excel abre
  editável.
- **Tabelas do ADMIN** ficam dentro de `.table-scroll-wrap` (rolagem horizontal própria).
- **Atributo `hidden`** em itens de menu é controlado pelo JavaScript; CSS de layout não deve
  forçar `display` nesses elementos.
