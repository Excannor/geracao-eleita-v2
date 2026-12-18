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
