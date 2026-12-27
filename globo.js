// Globo em projeção ortográfica, desenhado em canvas no lugar da imagem estática.
// Gira de acordo com a rolagem da página: o Brasil fica de frente no meio da tela.

const BRASIL = -55; // longitude no centro do globo, igual à da imagem estática
const INCLINACAO = (-13 * Math.PI) / 180; // latitude no centro do globo, fixa
const RAIO = 0.441; // raio da esfera em relação à largura da imagem
const GIRO = 320; // graus percorridos entre o globo entrar por baixo e sair por cima da tela
const SUAVIZACAO = 110; // ms que o giro leva para alcançar a rolagem, sem saltos na roda do mouse
const ALTURA_DO_TOPO = 64; // px cobertos pelo cabeçalho fixo

const { sin, cos, atan2, PI } = Math;
const SENO = sin(INCLINACAO);
const COSSENO = cos(INCLINACAO);
const POLO_NORTE = -COSSENO; // posição do polo norte no eixo y da tela, sempre atrás do globo

const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

// [lon, lat, lon, lat, …] em centésimos de grau → vetores unitários [x, y, z, x, y, z, …].
// Com vetores, girar o globo é só somar e multiplicar, sem refazer senos e cossenos.
function paraVetores(coordenadas) {
  const vetores = new Float32Array((coordenadas.length / 2) * 3);
  for (let i = 0, j = 0; i < coordenadas.length; i += 2) {
    const longitude = (coordenadas[i] * PI) / 18000;
    const latitude = (coordenadas[i + 1] * PI) / 18000;
    vetores[j++] = cos(latitude) * sin(longitude);
    vetores[j++] = sin(latitude);
    vetores[j++] = cos(latitude) * cos(longitude);
  }
  return vetores;
}

// Grade: uma linha a cada 10°, com um ponto a cada 5°
const sequencia = (inicio, fim, passo) =>
  Array.from({ length: (fim - inicio) / passo + 1 }, (_, i) => (inicio + i * passo) * 100);
const MERIDIANOS = sequencia(-180, 170, 10).map((lon) => sequencia(-80, 80, 5).flatMap((lat) => [lon, lat]));
const PARALELOS = sequencia(-80, 80, 10).map((lat) => sequencia(-180, 180, 5).flatMap((lon) => [lon, lat]));

export async function iniciarGlobo(palco) {
  const resposta = await fetch('assets/dados/globo.json?v=3');
  if (!resposta.ok) throw new Error(`dados do globo: ${resposta.status}`);
  const dados = await resposta.json();

  const terra = dados.terra.map(paraVetores);
  const brasil = dados.brasil.map(paraVetores);
  const fronteiras = [...brasil, ...dados.divisas.map(paraVetores)];
  const meridianos = MERIDIANOS.map(paraVetores);
  const paralelos = PARALELOS.map(paraVetores);

  const novaTela = () => document.createElement('canvas').getContext('2d');
  const tela = novaTela();
  const fundo = novaTela(); // brilho e oceano, iguais em todos os quadros
  const frente = novaTela(); // paralelos, sombra e contorno, também fixos
  tela.canvas.setAttribute('aria-hidden', 'true'); // a imagem estática já traz o texto alternativo

  let lado = 0;
  let meio = 0;
  let raio = 0;

  /* ---------- Projeção ---------- */

  // Pontos da linha atual já girados, com o raio valendo 1. O eixo z aponta para quem olha:
  // z > 0 está na face visível.
  const linhas = [terra, fronteiras, meridianos, paralelos].flat();
  const maiorLinha = Math.max(...linhas.map((vetores) => vetores.length / 3));
  const x = new Float32Array(maiorLinha);
  const y = new Float32Array(maiorLinha);
  const z = new Float32Array(maiorLinha);

  let senoDoGiro = 0;
  let cossenoDoGiro = 1;

  function girar(vetores) {
    const quantidade = vetores.length / 3;
    for (let i = 0, j = 0; i < quantidade; i++) {
      const vx = vetores[j++];
      const vy = vetores[j++];
      const vz = vetores[j++];
      const profundidade = vz * cossenoDoGiro + vx * senoDoGiro;
      x[i] = vx * cossenoDoGiro - vz * senoDoGiro;
      y[i] = profundidade * SENO - vy * COSSENO; // na tela, y cresce para baixo
      z[i] = profundidade * COSSENO + vy * SENO;
    }
    return quantidade;
  }

  // Onde o trecho entre os pontos a e b cruza o horizonte, como ângulo na borda do globo
  function cruzamento(a, b) {
    const parte = z[a] / (z[a] - z[b]);
    return atan2(y[a] + (y[b] - y[a]) * parte, x[a] + (x[b] - x[a]) * parte);
  }

  function tracarLinha(contexto, vetores) {
    const quantidade = girar(vetores);
    for (let b = 1; b < quantidade; b++) {
      const a = b - 1;
      if (z[a] <= 0 && z[b] <= 0) continue;
      const borda = z[a] > 0 && z[b] > 0 ? 0 : cruzamento(a, b);

      if (z[a] <= 0) contexto.moveTo(meio + raio * cos(borda), meio + raio * sin(borda));
      else if (a === 0) contexto.moveTo(meio + raio * x[a], meio + raio * y[a]);

      if (z[b] <= 0) contexto.lineTo(meio + raio * cos(borda), meio + raio * sin(borda));
      else contexto.lineTo(meio + raio * x[b], meio + raio * y[b]);
    }
  }

  // Contorno fechado de uma área. O trecho que passa por trás do globo vira um arco no
  // horizonte, no mesmo sentido em que ele contorna o polo norte. O polo é mar e por isso
  // nunca fica dentro de uma área: serve de referência para qualquer giro.
  function tracarArea(contexto, vetores) {
    const quantidade = girar(vetores) - 1; // o último ponto repete o primeiro
    let inicio = 0;
    while (inicio < quantidade && z[inicio] <= 0) inicio++;
    if (inicio === quantidade) return; // toda atrás do globo

    let saida = 0;
    let rumo = 0;
    let volta = 0;
    const rumoNaBorda = (borda) => atan2(sin(borda) - POLO_NORTE, cos(borda));
    function contornarPolo(novoRumo) {
      let passo = novoRumo - rumo;
      if (passo > PI) passo -= 2 * PI;
      if (passo < -PI) passo += 2 * PI;
      volta += passo;
      rumo = novoRumo;
    }

    contexto.moveTo(meio + raio * x[inicio], meio + raio * y[inicio]);
    for (let i = 1; i <= quantidade; i++) {
      const a = (inicio + i - 1) % quantidade;
      const b = (inicio + i) % quantidade;

      if (z[b] <= 0) {
        if (z[a] > 0) {
          saida = cruzamento(a, b);
          rumo = rumoNaBorda(saida);
          volta = 0;
        }
        contornarPolo(atan2(y[b] - POLO_NORTE, x[b]));
        continue;
      }
      if (z[a] <= 0) {
        const entrada = cruzamento(a, b);
        contornarPolo(rumoNaBorda(entrada));
        contexto.arc(meio, meio, raio, saida, entrada, volta < 0);
      }
      contexto.lineTo(meio + raio * x[b], meio + raio * y[b]);
    }
  }

  /* ---------- Desenho ---------- */

  function preencher(areas, cor) {
    tela.beginPath();
    for (const area of areas) tracarArea(tela, area);
    tela.fillStyle = cor;
    tela.fill();
  }

  function contornar(contexto, linhas, cor, espessura) {
    contexto.beginPath();
    for (const linha of linhas) tracarLinha(contexto, linha);
    contexto.strokeStyle = cor;
    contexto.lineWidth = espessura;
    contexto.stroke();
  }

  function prepararCamadas() {
    const densidade = Math.min(devicePixelRatio || 1, 2);
    lado = palco.clientWidth;
    meio = lado / 2;
    raio = lado * RAIO;

    for (const camada of [tela, fundo, frente]) {
      camada.canvas.width = camada.canvas.height = Math.round(lado * densidade);
      camada.setTransform(densidade, 0, 0, densidade, 0, 0);
    }

    const oceano = fundo.createLinearGradient(meio + raio * 0.5, meio - raio, meio - raio * 0.6, meio + raio);
    oceano.addColorStop(0, '#0c47bd');
    oceano.addColorStop(0.55, '#0a3596');
    oceano.addColorStop(1, '#06205f');
    fundo.fillStyle = oceano;
    fundo.shadowColor = '#5cd6f2';
    fundo.shadowBlur = lado * 0.05 * densidade;
    fundo.beginPath();
    fundo.arc(meio, meio, raio, 0, 2 * PI);
    fundo.fill();

    contornar(frente, paralelos, 'rgb(255 255 255 / 0.2)', 0.7);
    const sombra = frente.createRadialGradient(
      meio + raio * 0.35,
      meio - raio * 0.35,
      raio * 0.3,
      meio,
      meio,
      raio,
    );
    sombra.addColorStop(0, 'rgb(3 10 36 / 0)');
    sombra.addColorStop(0.7, 'rgb(3 10 36 / 0.12)');
    sombra.addColorStop(1, 'rgb(3 10 36 / 0.62)');
    frente.fillStyle = sombra;
    frente.strokeStyle = '#7fd8f5';
    frente.lineWidth = 1.6;
    frente.beginPath();
    frente.arc(meio, meio, raio, 0, 2 * PI);
    frente.fill();
    frente.stroke();
  }

  function desenhar(longitude) {
    senoDoGiro = sin((longitude * PI) / 180);
    cossenoDoGiro = cos((longitude * PI) / 180);

    tela.clearRect(0, 0, lado, lado);
    tela.drawImage(fundo.canvas, 0, 0, lado, lado);
    preencher(terra, '#2b7ba6');
    preencher(brasil, '#74cc4c');
    contornar(tela, fronteiras, 'rgb(214 245 178 / 0.75)', 0.8);
    contornar(tela, meridianos, 'rgb(255 255 255 / 0.2)', 0.7);
    tela.drawImage(frente.canvas, 0, 0, lado, lado);
  }

  /* ---------- Giro conforme a rolagem ---------- */

  // -1 quando o globo entra por baixo da tela, 0 no meio dela, 1 quando sai por cima
  function posicaoNaTela() {
    const { top, height } = palco.getBoundingClientRect();
    const meioDaTela = (innerHeight + ALTURA_DO_TOPO) / 2;
    const distancia = meioDaTela - (top + height / 2);
    return limitar(distancia / ((innerHeight + height) / 2), -1, 1);
  }

  // Gira mais devagar perto do meio, para o Brasil ficar mais tempo de frente
  function longitudeAlvo() {
    const posicao = posicaoNaTela();
    return BRASIL - (GIRO / 2) * posicao * (0.55 + 0.45 * posicao ** 2);
  }

  let longitude = BRASIL;
  let quadro = 0;
  let instanteAnterior = 0;

  function animar(agora) {
    const alvo = longitudeAlvo();
    longitude += (alvo - longitude) * (1 - Math.exp((instanteAnterior - agora) / SUAVIZACAO));
    instanteAnterior = agora;

    const chegou = Math.abs(alvo - longitude) < 0.05;
    if (chegou) longitude = alvo;
    desenhar(longitude);
    quadro = chegou ? 0 : requestAnimationFrame(animar);
  }

  function acompanharRolagem() {
    if (quadro) return;
    quadro = requestAnimationFrame((agora) => {
      instanteAnterior = agora - 16;
      animar(agora);
    });
  }

  /* ---------- Início ---------- */

  prepararCamadas();
  longitude = longitudeAlvo();
  desenhar(longitude);
  palco.append(tela.canvas);
  palco.classList.add('girando');

  new ResizeObserver(() => {
    if (!palco.clientWidth || palco.clientWidth === lado) return;
    prepararCamadas();
    desenhar(longitude);
  }).observe(palco);

  // Fora da tela, o globo não acompanha a rolagem nem desenha
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (isIntersecting) {
      longitude = longitudeAlvo();
      desenhar(longitude);
      addEventListener('scroll', acompanharRolagem, { passive: true });
    } else {
      removeEventListener('scroll', acompanharRolagem);
    }
  }).observe(palco);
}
