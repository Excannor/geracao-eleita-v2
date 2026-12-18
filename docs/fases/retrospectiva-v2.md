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
