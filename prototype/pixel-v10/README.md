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

## O que o dono aprovou / pediu
Referências dele (pixel art detalhada): chibis em fileira por estrela, cavaleiros com armadura sombreada à mão, retrato
64×64 estilo "Snake", personagens de corpo inteiro ~64–96 px e cenários ricos com luz e névoa.

## Defeitos conhecidos do protótipo (corrigir)
- Barba por fazer vira xadrez no rosto; o herói dormindo parece um borrão.
- Sombreamento automático demais: peças importantes (armadura, rosto, cabelo) precisam de pixels definidos à mão
  (grades/moldes) por cima da forma gerada.
- Mini de 30×38 é pequeno para o nível das referências; o herói normal (missões/ficha) deve ter ~64 px de altura.
