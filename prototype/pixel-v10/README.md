# Protótipo da V10 em pixel art (referência para a V10 refeita)

Feito antes da V10 refeita para validar o estilo com o dono do jogo. **Não é código do jogo**: é uma página solta.
A V10 anterior (PR #13, arte vetorial) foi rejeitada e fechada; o jogo volta para pixel art.

Abrir: `cd prototype/pixel-v10 && python3 -m http.server 8765` e acessar `index.html` (sala) ou `lineup.html` (heróis).

## O que vale reaproveitar
- `engine.js`: cada pixel guarda **(rampa, índice)**. Rampas com mudança de tom (sombra puxa para roxo/azul, luz para
  amarelo). A luz **desloca o índice dentro da rampa em degraus**, então tudo fica na paleta, como pixel art feita à mão.
  Formas com normal (`ball`, `limb`, `box`) + `bake()` que quantiza, faz contorno colorido (selective outline) e linhas
  entre materiais. Pixels emissivos (fogo, lua, vela) não escurecem.
- `chibi.js`: boneco mini 30×38 por camadas (cabelo de trás, pernas, tronco, cabeça, rosto, cabelo da frente, braço,
  objeto). Corpo masculino (ombros largos, pescoço grosso, queixo quadrado, barba possível) e feminino (cintura, quadril,
  cílios, boca, bochecha; **nunca** pelo facial). Poses: em pé, andar, sentar, comer, mexer panela, dormir deitado.
- `scene.js`: Restaurante do Lobby à noite, com lareira animada, vapor, prateleiras, ervas, janela com lua, tochas,
  estandarte, mesa, bancos, sombras de contato e balões de humor desenhados em pixel (Zzz, gota, nota, coração).

- `portrait.js`: retrato 64×64 com 8 formatos de rosto (masculinos: quadrado, largo, angular, marcado; femininos: oval,
  coração, fino, redondo), olhos (normal, grande, estreito, cansado), sobrancelha (fina, grossa, franzida), nariz (curto,
  longo), barba cheia, cavanhaque e **barba por fazer como sombra contínua** (sem xadrez), cicatriz, pescoço/pomo de adão
  no masculino, cílios, boca e bochecha no feminino. Abrir `gallery.html`.
- `normal.js`: herói em tamanho normal (48×68): ombros, cintura e quadril diferentes por sexo, mulheres um pouco mais
  baixas, portes (esguio, normal, pesado), armadura com placas e reflexo, capa, espada, cajado, escudo.

## O que o dono aprovou / pediu
- Gostou do estilo do Restaurante e dos mini. Pediu mais dimorfismo e variação de queixo/rosto (feito) e **romance só
  entre homem e mulher** (já na spec da V11).
Referências dele (pixel art detalhada): chibis em fileira por estrela, cavaleiros com armadura sombreada à mão, retrato
64×64 estilo "Snake", personagens de corpo inteiro ~64–96 px e cenários ricos com luz e névoa.

## Defeitos conhecidos do protótipo (corrigir)
- Herói dormindo ainda parece um borrão. Cavanhaque grisalho vira um bloco cinza.
- Rosto do herói normal ainda é pequeno demais para expressão; usar o retrato 64×64 nas fichas.
- Sombreamento automático demais: peças importantes (armadura, rosto, cabelo) precisam de pixels definidos à mão
  (grades/moldes) por cima da forma gerada.
- Mini de 30×38 é pequeno para o nível das referências; o herói normal (missões/ficha) deve ter ~64 px de altura.

## Alturas por classe (aprovadas como direção da V10)
- `heights.js`: altura fixa por id + classe + sexo; grande sobreposição entre sexos.
- Escudeiro/tanque: 188–208 cm; Guerreiro/cavaleiro: 164–199; Arqueiro: 150–175; Mago/curandeiro: 157–186;
  Assassino: 160–186. Mago com habilidade de Cura é rotulado visualmente como Curandeiro/a, sem criar classe nova.
- `normal.js` desenha 56–70 px de altura mudando os ossos (não estica a imagem pronta).
- `scale.js` representa no Lobby em mini com 35–43 px: a diferença é menor para preservar o chibi.
- `heights-gallery.html` / `alturas.png`: prancha de referência das alturas mini e normal.

**Regra para o Claude:** estes personagens foram criados pelo GPT 5.6. Não redesenhe nem invente outro estilo. Porte o
motor para TypeScript e use estas proporções. Se precisar de peça visual que ainda não existe, pare no portão de aprovação
e peça que o GPT 5.6 gere a peça; não improvise arte final.
