/* As tabelas da retrospectiva (docs/fases/retrospectiva-v2.md, fase 4). Entram na peça
   "retrospectiva" antes da tela (build.mjs, PARTES_PECA). Só dados fixos da Bíblia, nada da pessoa:
   - GENEROS: o gênero de cada livro, pela ordem do cânon (CC.LIVROS);
   - REGIOES: onde se passa a maior parte de cada livro (nas cartas, onde estavam os que receberam),
     com divisões por capítulo onde o livro muda de lugar;
   - AUTORES: o autor de cada livro pela tradição (só os livros de atribuição tradicional firme;
     os de autoria incerta ficam fora), com Salmos e Provérbios por capítulo;
   - PESSOAS: os capítulos onde a história de cada pessoa é contada, tirados do "Onde ler" das notas
     das pessoas (conteudo.json, "11 - Pessoas"), sem as menções de passagem ("citado em").
   Formato dos trechos: "Livro 1-5, 9; Outro livro" (sem capítulos: o livro inteiro). */
(function (CC) {
  'use strict';

  // ---------- gêneros: [nome, primeiro livro, último livro] na ordem do cânon ----------
  const GENEROS = [
    ['Lei', 'Gênesis', 'Deuteronômio'],
    ['Históricos', 'Josué', 'Ester'],
    ['Poéticos e de sabedoria', 'Jó', 'Cânticos'],
    ['Profetas', 'Isaías', 'Malaquias'],
    ['Evangelhos', 'Mateus', 'João'],
    ['Atos', 'Atos', 'Atos'],
    ['Cartas', 'Romanos', 'Judas'],
    ['Apocalipse', 'Apocalipse', 'Apocalipse'],
  ];

  // ---------- regiões ----------
  const REGIOES = {
    'Mesopotâmia': 'Gênesis 1-11; Jonas',
    'Egito': 'Gênesis 39-50; Êxodo 1-12',
    'Sinai e deserto': 'Êxodo 13-40; Levítico; Números; Deuteronômio',
    'Canaã e Israel': 'Gênesis 12-38; Josué; Juízes; Rute; 1 Samuel; 2 Samuel; 1 Reis; 2 Reis; 1 Crônicas; 2 Crônicas; Esdras; Neemias; '
      + 'Salmos; Provérbios; Eclesiastes; Cânticos; Isaías; Jeremias; Lamentações; Oseias; Joel; Amós; Obadias; Miqueias; Naum; '
      + 'Habacuque; Sofonias; Ageu; Zacarias; Malaquias',
    'Babilônia e Pérsia': 'Ester; Ezequiel; Daniel',
    'Galileia e Judeia': 'Mateus; Marcos; Lucas; João; Atos 1-12, 21-26',
    'Ásia Menor e Grécia': 'Atos 13-20; 1 Coríntios; 2 Coríntios; Gálatas; Efésios; Filipenses; Colossenses; 1 Tessalonicenses; '
      + '2 Tessalonicenses; 1 Timóteo; 2 Timóteo; Tito; Filemom; 1 Pedro; 2 Pedro; Apocalipse',
    'Roma': 'Atos 27-28; Romanos',
  };
  // Sem região: Jó (a terra de Uz não tem lugar certo), Hebreus, Tiago, as cartas de João e Judas
  // (não dizem para onde foram).

  // ---------- autores pela tradição ----------
  const AUTORES = {
    'Moisés': 'Gênesis; Êxodo; Levítico; Números; Deuteronômio',
    // os salmos com "de Davi" no título
    'Davi': 'Salmos 3-9, 11-32, 34-41, 51-65, 68-70, 86, 101, 103, 108-110, 122, 124, 131, 133, 138-145',
    'Salomão': 'Provérbios 1-29; Eclesiastes; Cânticos',
    'Esdras': 'Esdras',
    'Neemias': 'Neemias',
    'Isaías': 'Isaías',
    'Jeremias': 'Jeremias; Lamentações',
    'Ezequiel': 'Ezequiel',
    'Daniel': 'Daniel',
    'Oseias': 'Oseias', 'Joel': 'Joel', 'Amós': 'Amós', 'Obadias': 'Obadias', 'Jonas': 'Jonas', 'Miqueias': 'Miqueias',
    'Naum': 'Naum', 'Habacuque': 'Habacuque', 'Sofonias': 'Sofonias', 'Ageu': 'Ageu', 'Zacarias': 'Zacarias', 'Malaquias': 'Malaquias',
    'Mateus': 'Mateus',
    'Marcos': 'Marcos',
    'Lucas': 'Lucas; Atos',
    'João': 'João; 1 João; 2 João; 3 João; Apocalipse',
    'Paulo': 'Romanos; 1 Coríntios; 2 Coríntios; Gálatas; Efésios; Filipenses; Colossenses; 1 Tessalonicenses; 2 Tessalonicenses; '
      + '1 Timóteo; 2 Timóteo; Tito; Filemom',
    'Tiago': 'Tiago',
    'Pedro': '1 Pedro; 2 Pedro',
    'Judas': 'Judas',
  };

  // ---------- pessoas (o "Onde ler" das notas, sem as citações de passagem) ----------
  const PESSOAS = {
    'Adão': 'Gênesis 1-5',
    'Abel': 'Gênesis 4',
    'Caim': 'Gênesis 4',
    'Enoque': 'Gênesis 5',
    'Noé': 'Gênesis 6-9',
    'Abraão': 'Gênesis 12-25',
    'Sara': 'Gênesis 11-23',
    'Ismael': 'Gênesis 16-17, 21, 25',
    'Melquisedeque': 'Gênesis 14; Salmos 110; Hebreus 5-7',
    'Isaque': 'Gênesis 21-28, 35',
    'Rebeca': 'Gênesis 24-27',
    'Jacó': 'Gênesis 25-49',
    'Lia': 'Gênesis 29-35, 49',
    'Raquel': 'Gênesis 29-35',
    'José do Egito': 'Gênesis 37-50',
    'Judá': 'Gênesis 37-49',
    'Moisés': 'Êxodo 2-40; Levítico; Números; Deuteronômio',
    'Arão': 'Êxodo 4-40; Levítico 8-10; Números 12, 20',
    'Miriã': 'Êxodo 2, 15; Números 12, 20',
    'Josué': 'Números 13-14, 27; Josué',
    'Calebe': 'Números 13-14; Josué 14-15',
    'Raabe': 'Josué 2, 6',
    'Débora': 'Juízes 4-5',
    'Gideão': 'Juízes 6-8',
    'Sansão': 'Juízes 13-16',
    'Rute': 'Rute',
    'Boaz': 'Rute 2-4',
    'Ana, mãe de Samuel': '1 Samuel 1-2',
    'Samuel': '1 Samuel 1-25',
    'Saul': '1 Samuel 9-31',
    'Davi': '1 Samuel 16-31; 2 Samuel; 1 Reis 1-2; 1 Crônicas 11-29',
    'Natã': '2 Samuel 7, 12; 1 Reis 1; 1 Crônicas 17',
    'Absalão': '2 Samuel 13-19',
    'Salomão': '1 Reis 1-11; 2 Crônicas 1-9',
    'Jeroboão': '1 Reis 11-14; 2 Crônicas 13',
    'Acabe': '1 Reis 16-22',
    'Jezabel': '1 Reis 16, 18-19, 21; 2 Reis 9',
    'Elias': '1 Reis 17-19, 21; 2 Reis 1-2',
    'Eliseu': '1 Reis 19; 2 Reis 2-13',
    'Ezequias': '2 Reis 18-20; 2 Crônicas 29-32; Isaías 36-39',
    'Josias': '2 Reis 22-23; 2 Crônicas 34-35',
    'Esdras': 'Esdras 7-10; Neemias 8',
    'Neemias': 'Neemias',
    'Ester': 'Ester',
    'Jó': 'Jó',
    'Isaías': 'Isaías',
    'Jeremias': 'Jeremias',
    'Ezequiel': 'Ezequiel',
    'Daniel': 'Daniel',
    'Jonas': 'Jonas',
    'Jesus': 'Mateus; Marcos; Lucas; João',
    'Maria, mãe de Jesus': 'Mateus 1-2; Lucas 1-2, 8; João 2, 19; Atos 1',
    'José, pai de Jesus': 'Mateus 1-2; Lucas 1-2',
    'Zacarias e Isabel': 'Lucas 1',
    'Simeão e Ana': 'Lucas 2',
    'João Batista': 'Mateus 3, 11, 14; Marcos 1, 6; Lucas 1, 3, 7; João 1, 3',
    'André': 'Mateus 4, 10; Marcos 1, 3, 13; Lucas 6; João 1, 6, 12; Atos 1',
    'Filipe': 'Mateus 10; Marcos 3; Lucas 6; João 1, 6, 12, 14; Atos 1',
    'Tomé': 'Mateus 10; Marcos 3; Lucas 6; João 11, 14, 20-21; Atos 1',
    'Mateus': 'Mateus 9-10; Marcos 2-3; Lucas 5-6; Atos 1',
    'Pedro': 'Atos 1-12, 15; 1 Pedro; 2 Pedro',
    'João, o apóstolo': 'Atos 3-4; 1 João; 2 João; 3 João; Apocalipse',
    'Judas Iscariotes': 'Mateus 26-27; Marcos 14; Lucas 22; João 12-13, 18; Atos 1',
    'Maria Madalena': 'Mateus 27-28; Marcos 15-16; Lucas 8, 24; João 19-20',
    'Marta': 'Lucas 10; João 11-12',
    'Maria de Betânia': 'Lucas 10; João 11-12',
    'Lázaro': 'João 11-12',
    'Nicodemos': 'João 3, 7, 19',
    'A mulher samaritana': 'João 4',
    'Zaqueu': 'Lucas 19',
    'Estêvão': 'Atos 6-7',
    'Filipe, o evangelista': 'Atos 6, 8, 21',
    'Ananias de Damasco': 'Atos 9',
    'Cornélio': 'Atos 10-11',
    'Barnabé': 'Atos 4, 9, 11-15',
    'Lídia': 'Atos 16',
    'Silas': 'Atos 15-18',
    'Priscila e Áquila': 'Atos 18',
    'Apolo': 'Atos 18',
    'Timóteo': 'Atos 16; 1 Timóteo; 2 Timóteo',
    'Tiago, irmão de Jesus': 'Atos 15, 21; Tiago',
    'Paulo': 'Atos 9-28; Romanos; 1 Coríntios; 2 Coríntios; Gálatas; Efésios; Filipenses; Colossenses; 1 Tessalonicenses; '
      + '2 Tessalonicenses; 1 Timóteo; 2 Timóteo; Tito; Filemom',
  };

  // "Gênesis 1-5, 9; Êxodo" → [['Gênesis', 1, 5], ['Gênesis', 9, 9], ['Êxodo', 1, 999]]
  const TODO = 999;
  function trechos(texto) {
    const saida = [];
    for (const parte of texto.split(';').map((p) => p.trim()).filter(Boolean)) {
      const m = parte.match(/^(.+?)(?:\s+([\d][\d,\s-]*))?$/);
      if (!m) continue;
      if (!m[2]) { saida.push([m[1], 1, TODO]); continue; }
      for (const faixa of m[2].split(',').map((f) => f.trim()).filter(Boolean)) {
        const [de, ate] = faixa.split('-').map(Number);
        saida.push([m[1], de, ate || de]);
      }
    }
    return saida;
  }
  const tabela = (obj) => Object.entries(obj).map(([nome, texto]) => ({ nome, trechos: trechos(texto) }));

  CC.RETRO_DADOS = { GENEROS, REGIOES: tabela(REGIOES), AUTORES: tabela(AUTORES), PESSOAS: tabela(PESSOAS), trechos, TODO };
})(window.CC);
