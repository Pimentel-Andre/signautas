// Menu no celular
const botaoMenu = document.querySelector('.menu');
const navegacao = document.querySelector('#navegacao');

function abrirMenu(aberto) {
  navegacao.classList.toggle('aberto', aberto);
  botaoMenu.setAttribute('aria-expanded', aberto);
  botaoMenu.textContent = aberto ? 'Fechar' : 'Menu';
}
botaoMenu.addEventListener('click', () => abrirMenu(!navegacao.classList.contains('aberto')));
navegacao.addEventListener('click', (e) => { if (e.target.closest('a')) abrirMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && navegacao.classList.contains('aberto')) { abrirMenu(false); botaoMenu.focus(); }
});

// Ao clicar em "Quero este curso", o WhatsApp já abre com a mensagem pronta
const canaisWhatsApp = document.querySelectorAll('[data-whatsapp]');
const aviso = document.querySelector('.aviso');

function prepararMensagem(mensagem) {
  for (const link of canaisWhatsApp) {
    const url = new URL(link.href);
    url.search = 'text=' + encodeURIComponent(mensagem);
    link.href = url;
  }
}
prepararMensagem('Olá! Vi o site do SIGnautas e quero saber mais sobre os cursos.');

for (const botao of document.querySelectorAll('[data-curso]')) {
  botao.addEventListener('click', () => {
    const curso = botao.dataset.curso;
    const personalizado = curso === 'personalizado';
    prepararMensagem(personalizado
      ? 'Olá! Vi o site do SIGnautas e quero conversar sobre um curso personalizado.'
      : `Olá! Vi o site do SIGnautas e tenho interesse no curso "${curso}".`);
    aviso.textContent = personalizado ? 'Curso de interesse: personalizado' : `Curso de interesse: ${curso}`;
  });
}
