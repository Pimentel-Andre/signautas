const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Menu no celular ---------- */

const botaoMenu = document.querySelector('.menu');
const textoMenu = document.querySelector('.menu-texto');
const navegacao = document.querySelector('#navegacao');

function abrirMenu(aberto) {
  navegacao.classList.toggle('aberto', aberto);
  botaoMenu.setAttribute('aria-expanded', String(aberto));
  textoMenu.textContent = aberto ? 'Fechar' : 'Menu';
}

const menuAberto = () => navegacao.classList.contains('aberto');

botaoMenu.addEventListener('click', () => abrirMenu(!menuAberto()));

document.addEventListener('click', (evento) => {
  const clicouEmLink = evento.target.closest('#navegacao a');
  const clicouFora = !evento.target.closest('.topo');
  if (menuAberto() && (clicouEmLink || clicouFora)) abrirMenu(false);
});

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && menuAberto()) {
    abrirMenu(false);
    botaoMenu.focus();
  }
});

/* ---------- Item do menu correspondente à seção na tela ---------- */

const linksDoMenu = new Map([...navegacao.querySelectorAll('a')].map((link) => [link.hash.slice(1), link]));

// Seções sem link próprio (fundadores, cursos 1 a 4) usam o link da seção anterior
const linkDaSecao = new Map();
let ultimoLink = null;
for (const secao of document.querySelectorAll('main > section')) {
  ultimoLink = linksDoMenu.get(secao.id) ?? ultimoLink;
  linkDaSecao.set(secao, ultimoLink);
}

const observadorDoMenu = new IntersectionObserver(
  (entradas) => {
    for (const { isIntersecting, target } of entradas) {
      if (!isIntersecting) continue;
      for (const link of linksDoMenu.values()) link.removeAttribute('aria-current');
      linkDaSecao.get(target)?.setAttribute('aria-current', 'location');
    }
  },
  { rootMargin: '-45% 0px -54% 0px' },
);
for (const secao of linkDaSecao.keys()) observadorDoMenu.observe(secao);

/* ---------- Entrada dos elementos ao rolar ---------- */

const itensQueSurgem = document.querySelectorAll('[data-surge], [data-surge-itens] > *');

const observadorDeEntrada = new IntersectionObserver(
  (entradas) => {
    const ordemPorGrupo = new Map();
    for (const { isIntersecting, boundingClientRect, target } of entradas) {
      const jaPassou = boundingClientRect.bottom < 0;
      if (!isIntersecting && !jaPassou) continue;

      // Itens do mesmo grupo que aparecem juntos entram em sequência
      const grupo = target.parentElement;
      const ordem = ordemPorGrupo.get(grupo) ?? 0;
      ordemPorGrupo.set(grupo, ordem + 1);

      target.style.setProperty('--ordem', jaPassou ? 0 : ordem);
      target.classList.add('visivel');
      observadorDeEntrada.unobserve(target);
    }
  },
  { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
);
for (const item of itensQueSurgem) observadorDeEntrada.observe(item);

// O CSS só esconde os itens depois desta classe: sem JavaScript, tudo fica visível
document.documentElement.classList.add('com-animacao');

/* ---------- Céu da capa e globo que gira com a rolagem ---------- */

const globo = document.querySelector('.globo');

// O globo só é carregado quando está perto da tela
const observadorDoGlobo = new IntersectionObserver(
  async ([{ isIntersecting }]) => {
    if (!isIntersecting) return;
    observadorDoGlobo.disconnect();
    try {
      const { iniciarGlobo } = await import('./globo.js?v=3');
      await iniciarGlobo(globo);
    } catch (erro) {
      // A imagem estática continua no lugar
      console.warn('Globo giratório indisponível:', erro);
    }
  },
  { rootMargin: '400px 0px' },
);

if (!menosMovimento) {
  observadorDoGlobo.observe(globo);
  import('./ceu.js?v=3').then(({ animarCeu }) => animarCeu(document.querySelector('#inicio')));
}

/* ---------- WhatsApp com a mensagem pronta ---------- */

const linksWhatsApp = document.querySelectorAll('[data-whatsapp]');
const aviso = document.querySelector('.aviso');

function prepararMensagem(mensagem) {
  for (const link of linksWhatsApp) {
    const url = new URL(link.href);
    url.search = `text=${encodeURIComponent(mensagem)}`;
    link.href = url.href;
  }
}

prepararMensagem('Olá! Vi o site do SIGnautas e quero saber mais sobre os cursos.');

for (const botao of document.querySelectorAll('[data-curso]')) {
  botao.addEventListener('click', () => {
    const { curso } = botao.dataset;
    if (curso === 'personalizado') {
      prepararMensagem('Olá! Vi o site do SIGnautas e quero conversar sobre um curso personalizado.');
      aviso.textContent = 'Curso de interesse: personalizado';
    } else {
      prepararMensagem(`Olá! Vi o site do SIGnautas e tenho interesse no curso "${curso}".`);
      aviso.textContent = `Curso de interesse: ${curso}`;
    }
  });
}
