# Site do SIGnautas

Página do SIGnautas, projeto de ensino em geotecnologias: https://pimentel-andre.github.io/signautas/

HTML, CSS e JavaScript puros, sem etapa de build. Um push na branch `main` atualiza o site.

| Arquivo | O que tem |
| --- | --- |
| `index.html` | Todos os textos, preços e contatos |
| `estilo.css` | Cores, fontes e layout |
| `animacoes.css` | Movimento, carregado só para quem não pediu menos animações |
| `script.js` | Menu, entradas ao rolar e mensagem pronta do WhatsApp |
| `globo.js` | Globo que gira conforme a rolagem da página |
| `ceu.js` | Pontos que piscam e estrelas cadentes da capa |
| `404.html` | Página de endereço não encontrado |

Ao mudar um arquivo `.css`, `.js` ou `globo.json`, aumente o número depois de `?v=` onde ele é citado, para o navegador buscar a versão nova.

Dados do globo, em `assets/dados/globo.json`: Natural Earth (continentes) e IBGE (unidades da federação, malha 2025), simplificados. As coordenadas estão em centésimos de grau: longitude, latitude, longitude, latitude…
Ícones do WhatsApp, do Instagram e do LinkedIn: Simple Icons, licença CC0.
