// Apoiar o app: link para a loja do Geração Eleita, a partir do Mais. Sem meta, sem lista de
// quem comprou, sem selo e sem lembrete: apoiar não pode virar cobrança nem comparação.
// Peça sob demanda (pouca gente abre, e o index.html tem piso de folga): a casca mora em
// src/app/09d-apoiar.js e pede esta peça na primeira vez; o service worker a guarda.
(function () {
  const LOJA = 'https://store.geracaoeleita.app';

  CC.apoiarTela = function (raiz) {
    // .folha-perfil: só apresentação, a folha do alto (25-perfil.css); o título longo desce
    // para baixo do voltar (.titulo-frase).
    raiz.innerHTML = '<div class="folha-perfil titulo-frase">' + CC.botaoVoltar('Voltar')
      + '<h1>Ajude a manter o app</h1>'
      + '<p>O Geração Eleita é gratuito, sem anúncios, e não vende seus dados. Quem mantém são voluntários da igreja.</p></div>'
      + CC.tituloSecao('Nossa loja')
      + '<div class="apoiar-pix apoiar-loja">'
      + '<p>Na loja do Geração Eleita você encontra os produtos do ministério. Cada compra ajuda a manter o app no ar.</p>'
      + '<div class="acoes"><a class="botao" data-loja href="' + LOJA + '" target="_blank" rel="noopener">Abrir a loja</a></div>'
      + '<p class="passo-dica pequena">A loja abre fora do app, em store.geracaoeleita.app.</p>'
      + '</div>'
      + '<p class="aviso-apoiar">Se você tem menos de 18 anos, converse com seus pais ou responsáveis antes de comprar.</p>'
      + CC.tituloSecao('Para onde vai')
      + '<div class="caixa-lista apoiar-lista">'
      + ['Domínio, servidor e energia', 'Cópia de segurança dos dados', 'Estudo bíblico para escrever os textos',
        'Revisão de cada texto na Bíblia', 'Melhorias e funções novas'].map((t) => '<div class="apoiar-item">' + CC.esc(t) + '</div>').join('')
      + '</div>'
      + '<p class="passo-dica">Por trás de cada lição há horas de estudo, revisão e programação. O que você compra na loja ajuda a manter esse tempo.</p>';
  };
})();
