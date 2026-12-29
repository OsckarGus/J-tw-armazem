# Jarvis Tower — Requisitos (Versão 1, Etapas 1.1 a 1.4)

Jogo single-player PWA inspirado em *Pick Me Up, Infinite Gacha*, com estética WorldBox e um "Mestre" que
evolui com missões da vida real guiadas pelo assistente Jarvis.

Stack obrigatória: React + TypeScript + Tailwind CSS + Vite, PWA offline, salvamento local em IndexedDB,
exportar/importar JSON, arte 100% procedural em Canvas 2D (pixel art 12x12 e 16x16), sem assets externos pesados.

---

## Etapa 1.1 — Fundação e Sistema do Mestre

### R1. Banco de dados local
- R1.1 Todo o estado do jogo vive em um único objeto `GameState` versionado.
- R1.2 O estado é salvo automaticamente no IndexedDB (throttle de ~2 s e também em `pagehide`/`visibilitychange`).
- R1.3 Ao abrir o app, o save é carregado e normalizado (campos ausentes recebem valores padrão).
- R1.4 Botão **Exportar Save** baixa um arquivo `.json` com o estado completo.
- R1.5 Botão **Importar Save** lê um `.json`, valida a estrutura, pede confirmação e substitui o estado. Arquivos inválidos são rejeitados com mensagem clara, sem alterar o save atual.
- R1.6 Botão **Apagar Save** (com confirmação dupla) reinicia o jogo.

### R2. Diagnóstico inicial
- R2.1 60 afirmações, 10 por pilar: Comunicação, Disciplina, Foco, Vitalidade, Coragem, Intelecto.
- R2.2 Escala Likert 1 a 5 (1 = nada a ver comigo, 5 = totalmente eu). Algumas afirmações são invertidas.
- R2.3 O questionário é paginado por pilar, com barra de progresso; não avança com perguntas em branco.
- R2.4 Atributo do pilar = `(soma − 10) / 40 × 100`, arredondado (0–100).
- R2.5 Os 2 pilares com menor nota são marcados como **Fraquezas Críticas** (empate: ordem fixa dos pilares).
- R2.6 Tela de resultado com gráfico radar, barras e as fraquezas destacadas. O diagnóstico pode ser refeito.
- R2.7 Ao concluir o primeiro diagnóstico, o Mestre recebe um bônus inicial (300 Ouro, 30 Gemas).

### R3. Quadro de Missões (Jarvis)
- R3.1 A cada dia local (AAAA-MM-DD) são geradas 4 missões reais: 2 da 1ª fraqueza, 1 da 2ª fraqueza e 1 de outro pilar.
- R3.2 Geração determinística pela data (recarregar não troca as missões do dia).
- R3.3 Cada missão tem título, descrição, pilar, duração sugerida e recompensa (Ouro, Gemas, XP de Mestre). Missões de fraqueza dão +50%.
- R3.4 Cronômetro opcional: iniciar/pausar/cancelar. Ele sobrevive a recarregar a página (baseado em `Date.now()`). Concluir com o cronômetro completo dá +20%.
- R3.5 Botão **Concluir** credita as recompensas, sobe +1 no atributo do pilar (máx. 100) e registra no log.
- R3.6 XP de Mestre sobe nível (`100 × nível^1.4` por nível). Sequência de dias com missão concluída (streak) é contada.
- R3.7 Log estilo terminal do Jarvis, com timestamp, cores por tom e efeito de digitação na última linha. Guarda as últimas 200 entradas.

## Etapa 1.2 — Invocação e Cartão de Personagem

### R4. Altar de Invocação
- R4.1 Invocação com Ouro (300) ou Gemas (30). Gemas têm taxas melhores e pity (4★+ garantido a cada 10 invocações com gema).
- R4.2 Taxas Ouro: 1★ 50%, 2★ 30%, 3★ 15%, 4★ 4,5%, 5★ 0,5%. Gemas: 20/35/30/12/3%.
- R4.3 Modal com roleta horizontal animada (~4–6 s, desaceleração com easing), suspense de cor (o brilho "sobe" de raridade antes de revelar), partículas pixel art e shake em 4★/5★.
- R4.4 Cores: 1★ cinza, 2★ verde, 3★ azul, 4★ roxo, 5★ dourado.
- R4.5 Revelação mostra o herói (sprite, nome, classe, raridade, traços) e permite abrir o cartão.

### R5. Geração de heróis
- R5.1 Nome procedural único (sem repetir com heróis vivos).
- R5.2 Aparência procedural (pele, estilo/cor de cabelo, cor da roupa, detalhe, arma por classe) desenhada em 16x16 (retrato) e 12x12 (ilha).
- R5.3 Raridade 1★–5★, classe (Guerreiro, Arqueiro, Mago, Escudeiro, Assassino), atributos base (HP, ATQ, DEF, AGI, INT) escalados pela raridade com variação.
- R5.4 2 traços de personalidade distintos com efeito mecânico real (ex.: Esforçado, Medroso, Glutão).
- R5.5 Estado vital Vivo/Morto, energia e saciedade (0–100), equipamento inicial e habilidade de classe.

### R6. Cartão de Personagem
- R6.1 Abre ao clicar no herói (lista, revelação, ilha, memorial).
- R6.2 Mostra avatar ampliado e animado (respira, pisca), raridade, classe, nível, barra de XP, energia, saciedade, atributos, traços, habilidades, equipamento, tarefa atual e histórico de andares sobrevividos.
- R6.3 Ações: designar tarefa, usar Tomo de Estudo, alimentar com Ingrediente.

## Etapa 1.3 — Ilha Viva

### R7. Mapa
- R7.1 Ilha top-down 320x240 px lógicos, escalada sem suavização: grama com variações, areia, mar animado com espuma, caminhos de terra, fogueira central animada, Portal da Torre ao norte e 3 prédios: Campo de Treino, Biblioteca, Cozinha.
- R7.2 O terreno estático é pré-renderizado uma vez; apenas elementos animados são redesenhados por frame.
- R7.3 Prédios mudam visualmente com o nível (1–5).

### R8. Rotina autônoma
- R8.1 Heróis vivos aparecem como bonecos 12x12 com animação de caminhada.
- R8.2 Livres: passeiam, conversam em pares (balões de emote pixel art) e descansam na fogueira (Zzz).
- R8.3 Posições são visuais (não salvas); o estado lógico é a tarefa do herói.

### R9. Alocação com timer
- R9.1 Arrastar o boneco até um prédio, ou usar o painel/cartão, designa a tarefa com duração (5 min, 30 min, 2 h, 8 h).
- R9.2 Treino: o boneco golpeia um boneco de madeira; ganha XP, ATQ e AGI.
- R9.3 Biblioteca: o boneco senta com livro aberto acima da cabeça; ganha INT, XP e pontos de estudo que desbloqueiam magias.
- R9.4 Cozinha: o boneco mexe a panela (fumaça); a cada ciclo serve uma refeição que recupera saciedade e energia de todos os heróis vivos (Ingredientes aumentam o efeito).
- R9.5 Trabalhar gasta energia; sem energia a tarefa termina. Livres recuperam energia. A saciedade cai com o tempo; com fome os ganhos caem pela metade.
- R9.6 Progresso calculado pelo relógio real em passos de até 5 min, inclusive enquanto o jogo esteve fechado (limite de 7 dias). O Jarvis resume o que aconteceu offline.

### R10. Interação
- R10.1 Clique (sem arrastar) em um boneco abre o Cartão de Personagem.
- R10.2 Clicar em prédio mostra quem está nele e o nível.

## Etapa 1.4 — Torre e Morte Permanente

### R11. Entrada na Torre
- R11.1 Escolher andar (até o maior desbloqueado) e até 5 heróis vivos, livres e com energia ≥ 25.
- R11.2 Ao iniciar, a tela vai para a Ilha e os bonecos caminham em fila até o Portal, sumindo nele com flash.

### R12. Arena em tempo real
- R12.1 Cenário de masmorra pixel art com parallax; heróis avançam automaticamente entre ondas.
- R12.2 Combate em tempo real: alvo mais próximo, alcance por classe, cooldown por agilidade, crítico, habilidades de classe e magias aprendidas na Biblioteca.
- R12.3 Números de dano flutuantes, barras de vida, projéteis/efeitos de magia, chefe no final com barra própria.
- R12.4 Velocidade 1x/2x e botão Recuar (sai sem recompensa; mortos continuam mortos).
- R12.5 O motor de combate é determinístico por semente e pode rodar sem tela. Se a página for fechada durante a batalha, ela é resolvida automaticamente ao reabrir (sem trapaça por recarregar).

### R13. Morte permanente e Memorial
- R13.1 HP 0 = morte permanente com animação dramática (flash, queda, alma subindo, lápide).
- R13.2 O herói vira `alive = false`, sai da ilha e entra no Memorial com nome, nível, retrato, classe, raridade, andar e data.
- R13.3 Memorial com lápides e retratos em escala de cinza.

### R14. Progressão
- R14.1 Vitória: Ouro, Tomos, Ingredientes e XP; primeira vitória no andar dá Gemas, desbloqueia o próximo andar e sobe o nível de um prédio (rotação Treino → Biblioteca → Cozinha).
- R14.2 Sobreviventes registram o andar no histórico e perdem energia/saciedade.
- R14.3 Tela de resultado com recompensas, mortos e sobreviventes.
