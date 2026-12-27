// Céu da capa: poucos pontos que piscam devagar e, de vez em quando, uma estrela cadente.
// A aparência fica em animacoes.css; aqui só se sorteiam posições e horários.

const sortear = (minimo, maximo) => minimo + Math.random() * (maximo - minimo);

export function animarCeu(capa) {
  const ceu = document.createElement('div');
  ceu.className = 'estrelas';
  ceu.setAttribute('aria-hidden', 'true');

  /* ---------- Pontos que piscam ---------- */

  // Um ponto por faixa vertical, para ficarem espaçados. À esquerda, onde está o
  // texto, eles ficam só no alto; no celular, em toda a largura.
  const largura = capa.clientWidth;
  const inicioDoCeuLivre = largura > 820 ? 0.58 : 1;
  const quantidade = Math.round(Math.min(8, Math.max(4, largura / 190)));

  for (let faixa = 0; faixa < quantidade; faixa++) {
    const x = (faixa + sortear(0.15, 0.85)) / quantidade;
    const ponto = document.createElement('i');
    ponto.style.left = `${x * 100}%`;
    ponto.style.top = `${sortear(10, x < inicioDoCeuLivre ? 30 : 50)}%`;
    ponto.style.scale = sortear(0.7, 1.1);
    ponto.style.animationDuration = `${sortear(8, 14)}s`;
    ponto.style.animationDelay = `${sortear(-14, 0)}s`;
    ceu.append(ponto);
  }

  /* ---------- Estrela cadente ---------- */

  const cadente = document.createElement('b');
  ceu.append(cadente);

  // Sempre no alto e à direita, longe do texto
  function passar() {
    const { clientWidth, clientHeight } = capa;
    const paraDireita = Math.random() < 0.6;
    const x = clientWidth * (paraDireita ? sortear(0.45, 0.72) : sortear(0.86, 1));
    const y = clientHeight * sortear(0.1, 0.24);
    const angulo = paraDireita ? sortear(14, 26) : sortear(154, 166);
    const distancia = Math.min(clientWidth * 0.34, 440) * sortear(0.7, 1);
    const partida = `translate(${x}px, ${y}px) rotate(${angulo}deg)`;

    cadente.animate(
      [
        { transform: `${partida} translateX(0) scaleX(0.2)`, opacity: 0 },
        { opacity: 0.75, offset: 0.25 },
        { opacity: 0.6, offset: 0.6 },
        { transform: `${partida} translateX(${distancia}px) scaleX(1)`, opacity: 0 },
      ],
      { duration: sortear(900, 1300), easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
    );
  }

  let espera = 0;
  function agendar(minimo, maximo) {
    const segundos = sortear(minimo, maximo);
    espera = setTimeout(() => {
      if (!document.hidden) passar();
      agendar(12, 24);
    }, segundos * 1000);
  }

  capa.querySelector('.ceu').after(ceu);

  // Com a capa fora da tela, nenhuma estrela é agendada
  new IntersectionObserver(([{ isIntersecting }]) => {
    clearTimeout(espera);
    if (isIntersecting) agendar(3, 6);
  }).observe(capa);
}
