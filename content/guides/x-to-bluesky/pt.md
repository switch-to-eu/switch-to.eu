---
title: Migrar do X (Twitter) para o Bluesky
description: Guia passo a passo para trocar o X (Twitter) pelo Bluesky
missingFeatures:
- 'Mensagens directas: o Bluesky ainda não permite mensagens privadas'
- 'Sondagens: ainda não é possível criar sondagens no Bluesky'
- 'Pesquisa avançada: a pesquisa do Bluesky é mais limitada do que a do X'
metaTitle: 'Do X para o Bluesky: encontra seguidores e importa tweets'
metaDescription: Muda do X (Twitter) para o Bluesky. Encontra quem segues com o Sky Follower Bridge, importa o arquivo de tweets com o Porto e vê o que fica para trás.
draft: true
---

<!-- section:intro -->

## Porquê mudar para o Bluesky?

Se estás a pensar numa alternativa ao X (antigo Twitter), o Bluesky tem boas razões para a mudança:

- **Plataforma descentralizada**: o Bluesky assenta no AT Protocol, que te dá mais controlo e pode vir a permitir a ligação entre plataformas
- **Cronologia por ordem**: vês as publicações por ordem, sem um algoritmo a interferir
- **Feeds personalizados**: cria ou segue feeds escolhidos à volta de interesses concretos
- **Sem publicidade**: por agora não tem anúncios nem recolha de dados para publicidade dirigida
- **Comunidade a crescer**: o número de utilizadores está a crescer depressa e há muitas comunidades a formar-se
- **Código aberto**: o código é público e qualquer pessoa o pode verificar

<!-- end-section -->

<!-- section:beforeYouStart -->

## O que precisas

- Um endereço de email válido
- Um smartphone ou computador com acesso à Internet
- Cerca de 45 minutos (se quiseres transferir os teus tweets e seguidores)
- Paciência durante o período de transição

<!-- end-section -->

<!-- section:steps -->

<!-- step-start -->
<!-- step-meta
title: Cria conta no Bluesky
complete: true
-->

1. Vai a [bsky.app](https://bsky.app)
2. Clica em «Create a new account» ou «Sign up»
3. Introduz o teu endereço de email e cria uma palavra-passe
4. Escolhe um nome de utilizador (passa a ser o teu identificador, como @utilizador.bsky.social)

- Escolhe algo reconhecível para os teus seguidores do X te encontrarem
- Os nomes de utilizador têm de estar em minúsculas e podem ter letras, números e underscores

1. Confirma o teu email clicando na ligação que recebes no teu endereço
2. Conclui a criação da conta

> **Nota**: em períodos de grande crescimento, o Bluesky usa por vezes uma lista de espera. Se o registo estiver fechado, podes ter de pedir um convite ou obtê-lo de alguém que já use o Bluesky.

<!-- step-end -->

<!-- step-start -->
<!-- step-meta
title: Configura o teu perfil
complete: true
-->

Cria um perfil que ajude quem te seguia no X a reconhecer-te:

1. Toca no ícone do teu perfil e escolhe «Edit Profile»
2. Carrega uma fotografia de perfil (de preferência a mesma que usas no X)
3. Adiciona uma imagem de capa (opcional)
4. Introduz o teu nome de apresentação (pode ter espaços e caracteres especiais)
5. Escreve uma biografia curta que te represente

- Pensa em mencionar o teu antigo identificador do X
- Inclui os teus interesses e os temas sobre os quais publicas

1. Adiciona uma ligação para um site (por exemplo, o teu site pessoal ou outros perfis sociais)
2. Guarda as alterações

<!-- step-end -->

<!-- step-start -->
<!-- step-meta
title: Encontra e segue pessoas com o Sky Follower Bridge
complete: true
-->

Encontra os teus contactos do X que já estão no Bluesky:

1. Instala a extensão de browser [Sky Follower Bridge](https://github.com/kawamataryo/sky-follower-bridge) para Chrome ou Firefox
2. Gera uma palavra-passe de app no Bluesky:

- Abre as definições do Bluesky
- Vai a «App Passwords»
- Clica em «Create app password»
- Dá-lhe o nome «Sky Follower Bridge» e guarda

1. Abre a página de quem segues no X:

- Vai a twitter.com/oteuutilizador/following
- Confirma que tens sessão iniciada na tua conta do X

1. Corre a extensão:

- Carrega em Alt+B no Windows ou Option+B no Mac
- Aparece um painel do lado direito do ecrã

1. Inicia sessão com o Bluesky:

- Introduz o teu identificador do Bluesky (incluindo .bsky.social)
- Introduz a palavra-passe de app que criaste (não a tua palavra-passe normal)
- Clica em «Sign In»

1. Segue as pessoas encontradas:

- A extensão analisa a lista de quem segues no X
- Mostra quem também está no Bluesky
- Clica em «Follow» ao lado de cada pessoa ou em «Follow All» para seguir toda a gente de uma vez

1. Repete o processo com os teus seguidores do X:

- Vai a twitter.com/oteuutilizador/followers
- Corre a extensão outra vez para encontrar seguidores que estão no Bluesky

> **Dica**: também podes usar o Sky Follower Bridge para transferir a tua lista de bloqueios. Abre a página das contas bloqueadas no X e corre a extensão para bloquear as mesmas contas no Bluesky.

<!-- step-end -->

<!-- step-start -->
<!-- step-meta
title: Importa os teus tweets (opcional)
-->

Transfere os teus tweets para o Bluesky com a extensão Porto para Chrome:

1. Descarrega o arquivo do teu Twitter:

- Vai a X Settings > Your Account > Download an archive of your data
- Confirma a tua identidade e espera pela ligação de transferência (pode demorar 24 a 48 horas)

1. Instala a [extensão Porto para Chrome](https://chromewebstore.google.com/detail/porto/pogniaanbiifpcibfccpjpiibbcnbolc) no Chrome ou noutro browser baseado em Chromium
2. Depois de o descarregares, extrai o ficheiro ZIP do arquivo do Twitter
3. Abre a extensão Porto no teu browser:

- Clica no ícone da extensão na barra de ferramentas do browser
- Escolhe «Import from Twitter archive»

1. Carrega o arquivo do Twitter:

- Clica em «Select folder» e abre a pasta onde extraíste o arquivo do Twitter
- A extensão analisa o arquivo e mostra os tweets que podem ser importados

1. Configura a importação:

- Escolhe que tweets importar (podes filtrar por data, gostos, etc.)
- Escolhe se queres incluir as imagens
- Escolhe se queres manter as datas originais de publicação ou publicar como novos

1. Inicia sessão com o Bluesky:

- Gera uma palavra-passe de app nas definições do Bluesky (como para o Sky Follower Bridge)
- Introduz as tuas credenciais do Bluesky quando a extensão as pedir

1. Inicia a importação e espera que termine
2. Revê as publicações importadas e faz as correcções necessárias

> **Alternativa**: se preferires uma solução mais simples mas paga, o [BlueArk](https://blueark.app) tem uma interface web fácil de usar para importar o teu arquivo do Twitter para o Bluesky. É um serviço pago, mas o processo é mais directo.

> **Nota**: estas ferramentas de terceiros pedem acesso à tua conta Bluesky. Lê as políticas de privacidade delas antes de avançares.

<!-- step-end -->

<!-- step-start -->
<!-- step-meta
title: Anuncia a tua mudança para o Bluesky (opcional)
-->

Diz à tua rede no X onde te pode encontrar:

1. Publica um anúncio no X com o teu identificador do Bluesky

- Exemplo: «Agora estou no Bluesky. Segue-me em @utilizador.bsky.social #BlueskyMigration»

1. Fixa esta publicação no topo do teu perfil do X
2. Acrescenta o teu identificador do Bluesky à tua biografia no X
3. Pensa em partilhar o teu código QR do Bluesky (disponível nas definições do perfil)
4. Menciona a mudança nas respostas e conversas no X
5. Publica com regularidade nas duas plataformas durante o período de transição

<!-- step-end -->

<!-- step-start -->
<!-- step-meta
title: Conhece as funcionalidades próprias do Bluesky (opcional)
-->

Familiariza-te com as funcionalidades próprias do Bluesky:

1. **Feeds personalizados**: explora feeds escolhidos por algoritmos ou criados por outros utilizadores

- Toca em «Feeds» para descobrir outras formas de ver a rede
- Experimenta criar o teu próprio feed sobre temas concretos

1. **Etiquetas de conteúdo**: acrescenta avisos de conteúdo ou etiquetas de tema às tuas publicações

- Toca no ícone de etiqueta quando estiveres a escrever uma publicação
- Escolhe as categorias adequadas para conteúdo sensível

1. **Tamanho das publicações**: o Bluesky tem um limite de 300 caracteres (contra 280 no X)
2. **Identificadores com domínio próprio**: usa o teu próprio domínio como identificador

- Tem um domínio teu (por exemplo, oteudominio.com)
- Acrescenta um registo DNS TXT que aponte para o teu DID do Bluesky
- Actualiza o teu identificador nas definições do Bluesky

1. **Portabilidade dos dados**: a tua conta pode vir a mudar de fornecedor

- É uma vantagem futura do AT Protocol

<!-- step-end -->

<!-- end-section -->

<!-- section:troubleshooting -->

## Resolução de problemas

### Problemas comuns

- **Não encontras pessoas do X**: nem toda a gente mudou. Usa ferramentas de terceiros como o Sky Follower Bridge ou procura no X pessoas que mencionam o seu identificador do Bluesky.
- **Falta a verificação**: o Bluesky não tem o mesmo sistema de verificação do X. Procura nomes de utilizador, fotografias de perfil e sites ligados que coincidam para confirmar a identidade de alguém.
- **A cronologia parece vazia**: é normal no início. Segue mais contas, vê o separador Discover com regularidade e dá tempo à tua rede para crescer.
- **As ferramentas de importação não funcionam**: são ferramentas de terceiros e podem ter falhas. Tenta mais tarde ou usa outras ferramentas.

### Obter ajuda

Se tiveres problemas durante a mudança:

- Visita o [Centro de Ajuda do Bluesky](https://blueskyweb.zendesk.com/hc/en-us)
- Junta-te a comunidades dedicadas ao Bluesky no Discord ou no Reddit
- Procura soluções com hashtags como #BlueskyHelp ou #BlueskyTips

<!-- end-section -->

<!-- section:outro -->

## Conclusão

Parabéns. Concluíste a mudança do X para o Bluesky. A transição pode levar algum tempo, à medida que mais pessoas da tua rede chegam à plataforma, mas já fazes parte de uma rede social descentralizada e em crescimento, que dá prioridade ao controlo dos utilizadores e a um desenvolvimento transparente.

O Bluesky continua a evoluir e recebe novas funcionalidades com regularidade. Por ser descentralizado, mesmo que não gostes de uma interface ou de uma política, poderás um dia trocar de cliente e manter a tua identidade e as tuas ligações.

Tem paciência durante a transição e pensa em manter a tua conta no X até a tua rede no Bluesky estar bem estabelecida.

<!-- end-section -->
