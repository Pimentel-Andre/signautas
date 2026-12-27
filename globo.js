// Globo em projeção ortográfica, desenhado em canvas sobre a imagem estática.
// Entra girando até o Brasil, pode ser arrastado e volta sozinho para o Brasil.
import { feature, geoGraticule10, geoOrthographic, geoPath, mesh } from './vendor/geo.min.js';

const BRASIL = [55, 13]; // rotação [longitude, latitude] igual à da imagem estática
const RAIO = 0.441; // raio da esfera em relação à largura da imagem
const GIRO_INICIAL = 200; // graus percorridos na entrada
const DURACAO_ENTRADA = 2600; // ms
const ESPERA_PARA_VOLTAR = 1800; // ms parado antes de voltar ao Brasil

const suavizar = (t) => 1 - (1 - t) ** 4;
const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

// Menor diferença entre dois ângulos, de -180 a 180
const diferencaAngular = (de, para) => ((((para - de) % 360) + 540) % 360) - 180;

export async function iniciarGlobo(palco, { menosMovimento }) {
  const resposta = await fetch('assets/dados/globo.json?v=2');
  if (!resposta.ok) throw new Error(`dados do globo: ${resposta.status}`);
  const { terra, brasil } = await resposta.json();

  const continentes = feature(terra, terra.objects.land);
  const estados = feature(brasil, brasil.objects.estados);
  const divisas = mesh(brasil, brasil.objects.estados);
  const grade = geoGraticule10();
  const esfera = { type: 'Sphere' };

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); // a imagem estática já traz o texto alternativo
  const tela = canvas.getContext('2d');
  const projecao = geoOrthographic().clipAngle(90).precision(0.4);
  const caminho = geoPath(projecao, tela);

  let lado = 0;
  let rotacao = [...BRASIL];
  let oceano;
  let sombra;

  function medir() {
    lado = palco.clientWidth;
    const densidade = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(lado * densidade);
    tela.setTransform(densidade, 0, 0, densidade, 0, 0);
    const raio = lado * RAIO;
    const meio = lado / 2;
    projecao.scale(raio).translate([meio, meio]);

    oceano = tela.createLinearGradient(meio + raio * 0.5, meio - raio, meio - raio * 0.6, meio + raio);
    oceano.addColorStop(0, '#0c47bd');
    oceano.addColorStop(0.55, '#0a3596');
    oceano.addColorStop(1, '#06205f');

    sombra = tela.createRadialGradient(meio + raio * 0.35, meio - raio * 0.35, raio * 0.3, meio, meio, raio);
    sombra.addColorStop(0, 'rgb(3 10 36 / 0)');
    sombra.addColorStop(0.7, 'rgb(3 10 36 / 0.12)');
    sombra.addColorStop(1, 'rgb(3 10 36 / 0.62)');
  }

  function preencher(forma, cor) {
    tela.beginPath();
    caminho(forma);
    tela.fillStyle = cor;
    tela.fill();
  }

  function contornar(forma, cor, espessura) {
    tela.beginPath();
    caminho(forma);
    tela.strokeStyle = cor;
    tela.lineWidth = espessura;
    tela.stroke();
  }

  function desenhar() {
    projecao.rotate(rotacao);
    tela.clearRect(0, 0, lado, lado);

    tela.save();
    tela.shadowColor = '#5cd6f2';
    tela.shadowBlur = lado * 0.05;
    preencher(esfera, '#0a3596');
    tela.restore();

    preencher(esfera, oceano);
    preencher(continentes, '#2b7ba6');
    preencher(estados, '#74cc4c');
    contornar(divisas, 'rgb(214 245 178 / 0.75)', 0.8);
    contornar(grade, 'rgb(255 255 255 / 0.2)', 0.7);
    preencher(esfera, sombra);
    contornar(esfera, '#7fd8f5', 1.6);
  }

  /* ---------- Movimento ---------- */

  let quadro = 0;
  let visivel = false;
  let arrasto = null; // posição do ponteiro enquanto arrasta
  let velocidade = [0, 0];
  let entrada = null; // instante em que a entrada começou
  let entrou = menosMovimento.matches;
  let soltouEm = 0;

  if (!entrou) rotacao = [BRASIL[0] - GIRO_INICIAL, BRASIL[1]];

  function animar(agora) {
    quadro = 0;
    let continuar = false;

    if (!entrou) {
      entrada ??= agora;
      const progresso = limitar((agora - entrada) / DURACAO_ENTRADA, 0, 1);
      rotacao[0] = BRASIL[0] - GIRO_INICIAL * (1 - suavizar(progresso));
      entrou = progresso === 1;
      continuar = true;
    } else if (!arrasto) {
      const comInercia = Math.hypot(...velocidade) > 0.02;
      const faltaLon = diferencaAngular(rotacao[0], BRASIL[0]);
      const faltaLat = BRASIL[1] - rotacao[1];
      const longe = Math.hypot(faltaLon, faltaLat) > 0.05;

      if (comInercia) {
        rotacao = [rotacao[0] + velocidade[0], limitar(rotacao[1] + velocidade[1], -70, 70)];
        velocidade = velocidade.map((v) => v * 0.95);
      } else if (longe && agora - soltouEm > ESPERA_PARA_VOLTAR) {
        if (menosMovimento.matches) rotacao = [...BRASIL];
        else rotacao = [rotacao[0] + faltaLon * 0.05, rotacao[1] + faltaLat * 0.05];
      }
      continuar = comInercia || longe;
    }

    desenhar();
    if (continuar) pedirQuadro();
  }

  function pedirQuadro() {
    if (!quadro && visivel) quadro = requestAnimationFrame(animar);
  }

  /* ---------- Arrastar com mouse, caneta ou toque ---------- */

  canvas.addEventListener('pointerdown', (evento) => {
    canvas.setPointerCapture(evento.pointerId);
    arrasto = [evento.clientX, evento.clientY];
    velocidade = [0, 0];
    entrou = true;
  });

  canvas.addEventListener('pointermove', (evento) => {
    if (!arrasto) return;
    const grausPorPixel = 57.3 / projecao.scale();
    velocidade = [
      (evento.clientX - arrasto[0]) * grausPorPixel,
      (arrasto[1] - evento.clientY) * grausPorPixel,
    ];
    rotacao = [rotacao[0] + velocidade[0], limitar(rotacao[1] + velocidade[1], -70, 70)];
    arrasto = [evento.clientX, evento.clientY];
    pedirQuadro();
  });

  function soltar() {
    if (!arrasto) return;
    arrasto = null;
    soltouEm = performance.now();
    if (menosMovimento.matches) velocidade = [0, 0];
    pedirQuadro();
  }
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  /* ---------- Início ---------- */

  medir();
  desenhar();
  palco.append(canvas);
  palco.classList.add('interativo');

  new ResizeObserver(() => {
    if (palco.clientWidth === lado) return;
    medir();
    desenhar();
  }).observe(palco);

  // Fora da tela, nenhum quadro é desenhado
  new IntersectionObserver(
    ([item]) => {
      visivel = item.isIntersecting;
      if (visivel) pedirQuadro();
    },
    { threshold: 0.25 },
  ).observe(palco);
}
