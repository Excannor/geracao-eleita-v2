# Retrospectiva v2: Seu ano na Palavra

Pedido do dono: deixar a retrospectiva de dezembro (R3.4, `docs/fases/r3-temporadas.md`) com mais
informação e um visual mais bonito, no espírito das retrospectivas de fim de ano dos apps de
música, sem copiar nenhuma (nem nome, nem cores, nem telas, nem frases).

As regras da R3.4 continuam:
- **Seu ano** é contado só no aparelho e visto só pela pessoa. Nada novo vai ao servidor;
- **O ano da célula** continua só com números somados, sem nomes, e com 3 pessoas ou mais;
- **o tom:** frases curtas, factuais e calmas. Sem "jornada", "mergulhe", "poderoso", "incrível",
  "épico", exclamação, travessão ou tríade retórica;
- **sem culpa nem comparação:** nada do que faltou, nenhuma comparação com outras pessoas, nenhum
  ranking. O plano aparece como trecho percorrido, nunca como o que falta.

Feita em fases, uma de cada vez, cada uma com o seu commit: 1 mais informação, 2 design (cartões em
tela cheia), 3 imagem de story.

## Fase 1 · Mais informação

**O que o estado do aparelho sustenta.** Tudo sai de `meuAno(ano, estado, hoje)` em
`src/sob-demanda/retrospectiva.js`. Só conta o que tem data guardada, e só até hoje (em janeiro,
até 31 de dezembro):

| Número | De onde vem |
| --- | --- |
| dias com a Palavra (já havia) | as datas da chama (`CC.datasFeitas`) e as de antes de um "Zerar" (`diasComPalavra`) |
| dias do plano, capítulos, livros, temporadas, semanas (já havia) | `lidos` e `marcadoEm` |
| os dias de cada mês e as datas do ano | as mesmas datas dos dias com a Palavra (para o gráfico e o mapa da fase 2) |
| o primeiro dia do ano | a primeira dessas datas |
| o dia da semana em que mais leu | as mesmas datas; só com 7 datas ou mais e sem empate |
| o livro mais lido | os capítulos de cada livro nos dias do plano lidos no ano; no empate, nenhum |
| a maior sequência do ano | `CC.simularOfensiva`, a conta da chama, com escudos, escudo do iniciante e reacender |
| minutos de leitura, estimados | `CC.minutosDoDia` de cada dia do plano lido no ano, a estimativa que a Trilha mostra |
| trecho do plano percorrido | dias do plano lidos no ano sobre os dias do plano, em % (arredondado para baixo) |
| dias com "Li na minha Bíblia" | `origens[n] === 'papel'` dos dias do plano lidos no ano |
| cartas do ano | `cartas.eventos` com data no ano: as cópias, as novas (a primeira cópia daquela carta é do ano) e a versão mais alta |
| versículos marcados | `marcas` com cor e data no ano; o primeiro deles |
| anotações escritas | `notas` criadas no ano e não apagadas (só a conta, nunca o texto) |

**A maior sequência.** É o maior número que a chama mostrou num dia do ano. Uma sequência que vem
de dezembro do ano anterior entra com os dias de antes, como a chama mostrava. A conta de um dia
não depende do que vem depois dele, então a simulação roda só até o fim de cada trecho de datas
seguidas (o pico de cada trecho). O teste confere contra a força bruta (simular em cada dia do ano)
num estado com reacender e escudos. Uma sequência de 1 dia não aparece.

**O que ficou de fora, por falta de dado:**
- a hora do dia: o app não guarda a hora da leitura (`marcadoEm` é só a data);
- "versículo guardado": não há esse registro com data, além da marca e da nota;
- a data da primeira marca de um versículo: a marca guarda só a data da última mudança, então trocar
  a cor de uma marca antiga a conta de novo no ano em que a cor mudou;
- **o ano da célula** não mudou: o servidor já manda só `{ ano, pessoas, diasLidos, capitulos,
  temporadas, encontros, metas, momentos }`, e nenhum número novo foi pedido a ele.

**Na tela (por enquanto, no desenho da R3.4).** Dois números novos entre os quadros: os minutos
("minutos de leitura, estimados") e a maior sequência ("dias seguidos, a maior sequência do ano").
Embaixo, uma lista de frases, só com o que existe:
- "O primeiro dia com a Palavra em 2026 foi 4 de janeiro."
- "O mês com mais dias com a Palavra foi março, com 10 dias." (já havia)
- "O dia da semana em que você mais leu foi a quarta-feira, com 12 dias."
- "O livro que você mais leu foi Gênesis, com 50 capítulos."
- "Neste ano você percorreu 10% do plano."
- "2 desses dias foram lidos na sua própria Bíblia."
- "Entraram 14 cartas no seu álbum, 9 delas novas."
- "Você marcou 8 versículos. O primeiro foi Salmos 23.1."
- "Você escreveu 5 anotações."

A imagem para story continua com os 4 primeiros números (agora com os minutos no lugar dos livros);
ela é refeita na fase 3.

**Testes.**
- `teste.mjs` (10 checagens novas, 1703 no total): as datas, os meses e o primeiro dia; os minutos
  (a estimativa da própria Trilha, lida do `03-trilha.js`) e os dias no papel; o livro mais lido;
  o dia da semana empatado que não aparece e a sequência com o fim de semana coberto pelo escudo;
  cartas, versículos e anotações do ano; a sequência que vem de dezembro do ano anterior (e o corte
  em "hoje"); a força bruta com reacender; o ano vazio sem número nem frase; o texto das frases; o
  tom (sem exagero, sem o que faltou, sem comparação).
- `ferramentas/teste-retrospectiva.mjs` (+1 por tema): a Ana vê os minutos, o primeiro dia, 10% do
  plano e o livro mais lido, sem sequência de 1 dia e sem dia da semana. A checagem "fora de
  dezembro, a entrada some" passou a fixar 15 de novembro: com o relógio de verdade em dezembro,
  ela falhava.

## Fase 2 · Design: cartões em tela cheia

**A tela.** `#/perfil/retrospectiva` virou uma sequência de cartões em tela cheia, por cima da barra
de abas (`.retro`, fixa, z-index 158: abaixo das folhas e do aviso flutuante). Cada cartão tem um
assunto, um número grande, uma legenda, um desenho próprio e uma ou duas frases curtas.
`CC.retrospectiva.cartoes(m, celulas, ano, ate)` monta a lista, e só entram os cartões que têm o
que mostrar:

| Cartão | Fundo | Número e desenho |
| --- | --- | --- |
| abertura | grafite | o ano em sálvia; "Até hoje. Contado no seu aparelho. Só você vê." |
| dias | sálvia | dias com a Palavra; o mapa do ano (uma linha por mês, um quadrado por dia; só com 7 dias ou mais) |
| mês | oliva | dias no mês com mais leitura; barras dos 12 meses (só com dias em 2 meses ou mais) |
| semana | sálvia pálida | dias no dia da semana com mais leitura; 7 barras (só com 7 datas ou mais, sem empate) |
| sequência | chama | a maior sequência; a chama (só com 2 dias ou mais) |
| plano | grafite | dias do plano; o plano em 36 blocos, um por temporada, cheios na medida dos dias lidos no ano |
| capítulos | sálvia | capítulos; um livro aberto; o tempo de leitura estimado |
| livros | oliva | livros terminados; as lombadas, com o mais lido em destaque |
| temporadas | grafite | temporadas concluídas; os selos (`CC.arte.trofeu`, os mesmos da Trilha) |
| cartas | sálvia pálida | cartas do ano; três cartas em leque, a da frente na cor da versão mais alta |
| versículos | sálvia | versículos marcados; a referência do primeiro em Literata, com marca-texto |
| célula | oliva | o ano da célula, somado e sem nomes (ou o aviso de menos de 3 pessoas), com a imagem dela |
| resumo | grafite | até 6 números, "Imagem para o story" e "Ver de novo" |

Sem leitura no ano, fica só a abertura com o aviso de antes (e os cartões da célula, se houver).

**Os fundos.** Só cores do app: grafite `#1b1c1a`, sálvia `#c8da8c`, oliva `#3f4c18` (um tom abaixo
do `--barra-ativa`), sálvia pálida `#dfe8c1` (a `--folha`) e, só no cartão da sequência, a cor da chama
`#b3321a` (`--chama-texto`), como pede o guia ("chama só na ofensiva"). No tema escuro a sálvia
pálida vira `#2c3324` com texto claro, e a chama `#8f2814`. Contraste do texto (normal / legenda):

| Fundo | Claro | Escuro |
| --- | --- | --- |
| grafite | 14,9 / 8,5 | igual |
| sálvia | 12,0 / 6,3 | 10,9 / 5,7 |
| oliva | 8,4 / 6,3 | igual |
| sálvia pálida | 14,2 / 5,8 | 11,4 / 7,0 |
| chama | 5,9 / 4,7 | 8,0 / 6,5 |

**Como se usa.**
- toque à direita (70% da tela) avança, à esquerda (30%) volta; setas do teclado também; nada
  avança sozinho, cada um lê no seu tempo;
- a barra de progresso no alto tem um traço por cartão;
- o X fecha (volta para a tela de antes, ou o Perfil); Esc também. Como a tela é uma rota, o voltar
  do aparelho (o gesto de voltar) fecha a retrospectiva;
- um redesenho (o progresso chegando do servidor) mantém o cartão em que a pessoa está.

**Acessível.** As áreas de toque são botões com rótulo ("Cartão anterior", "Próximo cartão", "Fechar").
Cada cartão é um grupo com nome (o número e a legenda), e o foco vai para ele ao trocar. Uma região
`aria-live` diz "Cartão 3 de 9". Os desenhos são `aria-hidden`: o que eles mostram está escrito na
legenda ou na frase. A referência do versículo é texto de verdade.

**Movimento.** Cada parte do cartão sobe e aparece, uma depois da outra (80 ms entre elas); as
barras crescem; a chama respira devagar. Com `prefers-reduced-motion`, nada anima.

**Sem rede.** Nada novo é buscado: a peça (agora 32 KB) é guardada pelo service worker na primeira
abertura, como antes, e os desenhos são CSS e SVG dentro dela.

**Textos.** "O primeiro foi 5 de janeiro.", "20 semanas tiveram 5 dias ou mais.", "Foi o dia da
semana em que você mais leu.", "Contada como a chama conta, com os escudos.", "Você percorreu 41% do
plano.", "Cerca de 32 horas de leitura, pela estimativa de cada dia.", "O que você mais leu foi
Gênesis, com 50 capítulos.", "A última foi 1 Crônicas, com o selo Árvore de família.", "3 delas eram
novas para você.", "A versão mais alta foi Ouro.", "Foi o primeiro que você marcou no ano.". A lista de
frases da fase 1 (`frasesMinhas`) saiu: as frases agora moram nos cartões.

**Testes.**
- `teste.mjs`: a peça agora é conferida pela frase "Contado no seu aparelho. Só você vê."; as
  checagens da fase 1 que liam a lista de frases passaram a ler os cartões, e entraram a lista de
  cartões de cada caso e o ano vazio com um cartão só (1705 no total).
- `ferramentas/teste-retrospectiva.mjs` (42 por tema): os cartões da Ana; toque real à direita e à
  esquerda; a seta do teclado; a barra de progresso; o foco no cartão novo; os rótulos para o leitor
  de tela; o contraste de todo texto de todo cartão (4,5 ou mais, medido na tela); o resumo com a
  imagem e o "Ver de novo"; movimento reduzido; um ano cheio montado no aparelho com os 13 cartões e
  todos os desenhos; nenhum cartão maior que 390x844; o X e o voltar do aparelho fecham; e a
  retrospectiva abrindo sem rede, recarregada, depois da primeira abertura.

## Fase 3 · A imagem para story

**O desenho** (`desenharAno`, 1080x1920, no aparelho, com as peças de `01d-story.js`). É o visual dos
cartões, alinhado à esquerda:
- o fundo grafite `#1b1c1a` (o mesmo das outras imagens do app), sem o brilho de antes;
- o rótulo pequeno em maiúsculas ("MEU ANO NA PALAVRA" ou "O ANO DA CÉLULA" e o nome dela);
- o ano grande em sálvia;
- só na imagem da pessoa, e só com 7 dias com a Palavra ou mais: o mapa do ano, como no cartão
  (os dias lidos em sálvia; os dias depois de hoje não aparecem);
- até 5 números: o primeiro num bloco largo em sálvia, os outros em blocos grafite, dois a dois.
  O rótulo quebra em até 2 linhas e encolhe se precisar;
- a marca no pé, logo acima da faixa de baixo, como antes.

O conjunto fica centrado entre as faixas de 250px do Instagram, e nada além do fundo entra nelas (o
teste confere pixel a pixel).

**Os números** (`numerosDoStory`). Da pessoa: dias com a Palavra, capítulos, a maior sequência,
livros terminados e temporadas concluídas. Faltando algum (zero, ou sequência de 1 dia), entram os
dias do plano, o tempo de leitura (em horas a partir de 2 horas: "horas de leitura, estimadas") e as
semanas completas, nessa ordem. Da célula: os mesmos números somados do cartão (dias do plano, capítulos,
temporadas, encontros e metas do calendário, sem zeros). O cartão de resumo continua com os seus 6.

**Ficou de fora:** uma imagem por cartão (opcional no pedido). A imagem única já leva o mapa e os 5
números; imagens por cartão pediriam um desenho em canvas para cada desenho de CSS.

**Testes.**
- `teste.mjs` (+1, 1706): os 5 números e a ordem; a reserva quando faltam (com as horas); o mapa só
  com 7 dias ou mais; ano vazio sem números.
- `ferramentas/teste-retrospectiva.mjs` (45 por tema): as imagens da Ana, da célula e do ano cheio
  saem do aparelho; os 5 números da Ana, sem mapa; o ano cheio com mapa e 5 números; 1080x1920 e as
  faixas de 250px só com o fundo nas três.

## Fase 4 · Dados novos: gêneros, lugares, personagens, livros e autor do ano

Pedido depois de duas referências de retrospectivas literárias (só como ideia, nada copiado). Tudo
continua contado no aparelho, a partir dos capítulos dos dias do plano lidos no ano (os trechos de
`plano[].trechos`, capítulo a capítulo). Nada vai ao servidor; o ano da célula não muda.

**As tabelas** ficam em `src/sob-demanda/retrospectiva-dados.js`, que entra na peça antes da tela
(`PARTES_PECA` no build.mjs). São dados fixos da Bíblia, no formato "Livro 1-5, 9; Outro livro":
- **gêneros** (8): Lei, Históricos, Poéticos e de sabedoria, Profetas, Evangelhos, Atos, Cartas e
  Apocalipse, por faixa de livros na ordem do cânon;
- **regiões**: onde se passa a maior parte de cada livro, com divisão por capítulo onde o livro muda
  de lugar (Gênesis 1-11 Mesopotâmia, 12-38 Canaã, 39-50 Egito; Êxodo 1-12 Egito; Atos 1-12 e 21-26
  Galileia e Judeia, 13-20 Ásia Menor e Grécia, 27-28 Roma). Nas cartas, onde estavam os que
  receberam. **Uma região a mais do que a lista pedida:** "Sinai e deserto", para Êxodo 13-40,
  Levítico, Números e Deuteronômio; pôr esses livros em Canaã seria falso. Sem região: Jó, Hebreus,
  Tiago, as cartas de João e Judas. `conteudo/atlas` e `conteudo/mapas` não trazem essa tabela (o
  atlas tem mapas de viagens; os mapas dos livros têm grupo, autoria e estrutura, não lugar);
- **autores pela tradição**: Moisés (Gênesis a Deuteronômio), Davi (os salmos com "de Davi" no
  título, por capítulo), Salomão (Provérbios 1-29, Eclesiastes, Cânticos), Esdras, Neemias, os
  profetas nos livros deles, Jeremias também em Lamentações, Mateus, Marcos, Lucas (e Atos), João (o
  evangelho, as cartas e o Apocalipse), Paulo (Romanos a Filemom), Tiago, Pedro e Judas. **Fora**,
  por autoria incerta: Josué, Juízes, Rute, Samuel, Reis, Crônicas, Ester, Jó, os salmos sem "de
  Davi", Provérbios 30-31 e Hebreus;
- **pessoas** (85): os capítulos onde a história de cada uma é contada, tirados do "Onde ler" das
  notas das pessoas do próprio app, sem as menções de passagem ("citado em"). `plano[].rel.pessoas`
  não serve: é a lista de links das notas dos livros do dia, cortada em 8 e em ordem alfabética
  (o dia de Gênesis 9-10 traz Raquel e Boaz, e há um link quebrado "11 - Pessoas").
  Onde a nota diz "os quatro evangelhos" (Pedro e João apóstolo), ficou só o resto, que é preciso.

**As contas** (`meuAno`, em `detalhesDosCapitulos`): os capítulos por gênero; por região; por
pessoa (até 5, do maior para o menor, e no empate a ordem da Bíblia); por autor (o do ano só sem
empate no topo, com os livros dele que a pessoa leu); e os 5 livros com mais capítulos, mais quantos
livros foram abertos no ano.

**Os cartões novos** (na tela de cartões da fase 2):

| Cartão | Fundo | Número e desenho |
| --- | --- | --- |
| gêneros | sálvia pálida | a % do gênero mais lido; uma barra dividida e a legenda com a % de cada um |
| livros do ano | grafite | livros abertos no ano; 5 capas geradas (a sigla do livro na cor do gênero), com nome e capítulos |
| lugares | sálvia | quantas regiões; a pizza com a legenda; "Pela região onde se passa a maior parte de cada livro; nas cartas, onde estavam os que receberam." |
| personagens | oliva | os capítulos com a primeira pessoa; as 5 com uma barra cada; "Pelos capítulos onde a história de cada um aparece." |
| autor | grafite | os capítulos do autor; a inicial em Literata num círculo; "Pela tradição: (livros)." e "Livros de autoria incerta ficam fora desta conta." |
| encerramento | sálvia pálida | "Qual foi o livro que mais falou com você em 2026?", sem campo de resposta, antes do resumo |

O cartão "Livros terminados" perdeu a frase do livro mais lido (agora no cartão dos livros do ano),
e o cartão "O livro mais lido" de quem não terminou nenhum livro saiu pelo mesmo motivo. As legendas
dos gráficos e a lista de pessoas são texto de verdade para o leitor de tela; só a barra e a pizza
ficam escondidas dele.

**Testes.**
- `teste.mjs` (+7, 1713): as tabelas só têm livros da Bíblia e capítulos que existem; os 8 gêneros
  cobrem os 66 livros em ordem; cada capítulo tem uma região e um autor no máximo; os livros de
  autoria incerta não têm autor; as contas conferidas à parte com os dias 1 a 20 (gêneros, regiões
  com Gênesis dividido e Êxodo 1 no Egito, personagens, autor e livros); sem leitura, nenhum cartão
  novo; o tom dos textos novos. A lista de cartões dos casos de teste ganhou os novos.
- `ferramentas/teste-retrospectiva.mjs` (46 por tema): os 15 cartões da Ana e os 19 do ano cheio;
  no ano cheio, a barra dos gêneros, a pizza, 5 personagens, 5 capas, o autor pela tradição e a
  pergunta; o contraste também da pergunta, das legendas, das pessoas e das capas.

## Fase 5 · Dois estilos à escolha da pessoa

Os estilos seguem as duas referências que o dono mandou só como ideia. Nada foi copiado: as cores,
as letras e os desenhos são do GE. O estilo da fase 2 continua como o primeiro e o padrão, então a
pessoa escolhe entre três:
- **Sálvia**: o de antes, nas cores do app;
- **Papel antigo**: café `#2f2119`, areia `#e3d2b6`, caramelo `#c58b54`, creme `#f4ebdd` e
  terracota `#96391a` (na sequência). Tem papel com grão, linhas finas e curvas no alto e no pé de cada
  cartão e o ano listrado em contorno caramelo. As letras são Manrope nos números e títulos e
  Literata nas frases;
- **Noite**: preto `#111111` com textura de papel amassado. O rótulo vai numa etiqueta branca
  levemente torta, os números e a pergunta em Oswald caixa alta, com rabiscos à mão (um laço, uma linha
  e uma estrela). O ano vai em contorno branco sobre listras, e o destaque é sálvia (e a cor da chama só
  na sequência). As letras são Oswald e Manrope.

**Feito no aparelho.** As texturas são SVG com `feTurbulence` (grão; e `feDiffuseLighting` no papel
amassado) dentro do próprio CSS. As linhas e os rabiscos são um SVG pequeno em cada cartão, e as
listras do ano são `repeating-linear-gradient`. Nada é baixado, e as letras são as que o app já leva.

**A escolha** fica no primeiro cartão, em três botões ("Sálvia", "Papel antigo", "Noite"), e vale na
hora. Embaixo vem "Mostrar meu @". Os dois ficam guardados neste aparelho (`cc.retro.estilo` e
`cc.retro.arroba` no localStorage, com o padrão quando não há armazenamento).

**O @** é o usuário da conta, pequeno, no alto e no centro. A opção vem ligada para quem tem conta.
Sem conta não há @, e a opção nem aparece.

**Pontinhos de página.** A barra do alto virou pontinhos na base, nos três estilos; o atual vira um
traço.

**Gráficos.** Cada estilo tem 8 cores bem distintas para os gráficos (`--r-c0` a `--r-c7`). A
Sálvia no tema escuro tem as suas para o fundo pálido escuro. A pizza agora é SVG, com um fio da cor do
fundo entre as fatias; antes eram tons quase iguais da mesma tinta. As capas seguem as cores do
estilo.

**"Deuteronômio".** As capas mostram só a sigla do livro. O nome inteiro e os capítulos saíram para
uma lista numerada embaixo ("1. Gênesis 50 capítulos"), que não quebra palavra.

**Contraste** (texto normal / legenda), conferido na tela em todos os cartões de cada estilo:

| Fundo | Papel antigo | Noite |
| --- | --- | --- |
| grafite | 13,1 / 9,3 | 17,3 / 9,5 |
| sálvia | 10,5 / 6,1 | 17,3 / 9,5 |
| oliva | 5,6 / 4,7 | 16,1 / 10,1 |
| pálido | 13,1 / 6,5 | 15,5 / 9,0 |
| chama | 6,7 / 5,5 | 17,3 / 9,5 |

**Testes.** `ferramentas/teste-retrospectiva.mjs` (54 por tema):
- cada estilo escolhido e marcado, com contraste de 4,5 ou mais em todo texto de todo cartão
  (agora também os botões do estilo, o @ e a lista dos livros);
- o estilo guardado e de volta depois de um redesenho;
- o @ ligado de saída, desligado e guardado; sem conta, nem a opção nem o @;
- nos estilos novos, a textura e o enfeite presentes e nenhum cartão maior que a tela;
- a pizza em fatias SVG.

As capturas dos 19 cartões nos três estilos e nos dois temas estão em `retro-capturas/fase5`.

## Fase 6 · Exportar o carrossel

**O que faz.** O cartão de resumo tem agora:
- a escolha do formato, "Story 9:16" (1080x1920) ou "Post 4:5" (1080x1350), guardada neste aparelho
  (`cc.retro.formato`);
- **"Compartilhar tudo"**: uma imagem por cartão, na ordem da tela, no estilo escolhido e com o @ se
  ele estiver ligado;
- "Só o resumo" (a imagem única da fase 3) e "Ver de novo".

**Como compartilha.** Onde o aparelho aceita arquivos no Web Share (`navigator.canShare({ files })`),
a folha do sistema abre com todas as imagens de uma vez. Se ela pedir um toque novo (o tempo de gerar
gasta o gesto), o aviso diz "Imagens prontas. Toque de novo para compartilhar.", e as imagens já
feitas ficam guardadas até mudar o estilo, o formato ou o @. Onde não aceita, as imagens são baixadas
uma a uma, com o aviso de que ficam nos Downloads, na ordem do carrossel. Os nomes seguem a ordem:
`geracao-eleita-2026-01-abertura.png` (e `-post` no formato post).

**Como desenha** (`src/sob-demanda/retrospectiva-exportar.js`, terceira parte da peça). Tudo num
`<canvas>`, a partir dos dados do cartão e do ano, e não de uma "foto" da tela (desenhar HTML em
canvas falha em parte dos aparelhos, sobretudo no iPhone):
- as cores saem do CSS do estilo (as fichas `--r-*` de cada cartão), então a imagem bate com a tela,
  inclusive a Sálvia no tema escuro. O cartão grafite ganhou as fichas dele no CSS, para um cartão
  escondido não herdar as do cartão que está na tela;
- as letras são as de cada estilo (Manrope; Literata nas frases do Papel antigo; Oswald na Noite);
- cada desenho tem a sua versão em canvas: o mapa do ano, as barras, o plano em 36 blocos, o livro
  aberto, a chama (o fogo do app), as lombadas, os selos, o leque de cartas, a referência marcada, os
  gêneros, a pizza, as pessoas, as capas e a inicial do autor;
- as texturas são geradas aqui, sempre iguais: o grão do Papel antigo (ruído com semente fixa) e as
  dobras da Noite (manchas claras e escuras, também com semente). As linhas curvas e os rabiscos são
  os mesmos caminhos da tela, esticados (no post, só os do alto, para não cair na marca);
- os blocos são medidos antes. O conjunto fica centrado e, se não couber, encolhe por inteiro
  (no ano cheio, no máximo para 0,70 no post e 0,85 no story);
- o @ fica no alto, a marca do GE e os pontinhos de página na base. No story, tudo fica fora das
  faixas de 250px do Instagram.

**O que muda em relação à tela.** A abertura não leva "Contado no seu aparelho. Só você vê." nem
"Toque para seguir", nem os botões; o rótulo vira "Meu ano na Palavra". O resumo não leva os botões. A
célula com menos de 3 pessoas fica fora, porque não tem números para mostrar. O resto é igual ao
cartão.

**Testes.** `ferramentas/teste-retrospectiva.mjs` (62 por tema):
- nos três estilos e nos dois formatos, 19 imagens do ano cheio, na ordem dos cartões, com a medida
  certa e nada encolhido demais;
- na Sálvia em story, as faixas de 250px de cima e de baixo só com o fundo;
- "Compartilhar tudo" com a folha do sistema recebe as 19 imagens, com o nome certo;
- sem a folha, as 19 imagens em post são baixadas uma a uma, e o formato fica guardado.

As imagens geradas estão em `retro-capturas/fase6/CARROSSEL`.
