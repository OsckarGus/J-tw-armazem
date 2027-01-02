# CLAUDE.md — Jarvis Tower

Instruções para agentes de código (Claude Code, Kiro e afins). Leia tudo antes de editar.

## O que é
Jogo single-player PWA (React 19 + TypeScript + Tailwind v4 + Vite 8). O jogador cumpre missões reais
no "Jarvis", ganha Ouro/Gemas, invoca heróis (1★–7★) que vivem numa ilha em pixel art e sobem uma Torre de
100 andares, mais a Torre Infinita, com morte permanente. Toda a arte é procedural em Canvas 2D: não há imagens no projeto.
Publicado em https://osckargus.github.io/J-tw-armazem/ a cada push na `main`.

## Comandos
```bash
npm install
npm run dev        # desenvolvimento
npm test           # Vitest: TODOS devem passar antes de qualquer PR
npm run build      # tsc -b (inclui os testes) + vite build: deve terminar sem erro
```

## Regras de trabalho (obrigatórias)
1. **Nunca faça commit nem push na `main`.** Todo push na `main` publica o jogo no ar automaticamente
   (`.github/workflows/deploy.yml`). Trabalhe num branch novo e abra um Pull Request para a `main`.
2. **Não toque** nos branches `backup-v3` … `backup-v9` nem nas tags `v3.0.0` … `v9.0.0` (backups congelados).
3. **Não edite** `.github/workflows/` sem pedido explícito do dono do repositório.
4. Antes de abrir o PR: `npm test` e `npm run build` limpos. Não desative nem apague testes para passar.
   Se uma mudança intencional alterar um resultado esperado, atualize o teste e explique no PR.
5. Mudanças pequenas e modulares. Não reescreva arquivos inteiros se puder alterar um trecho.
6. Textos de interface e comentários em **português do Brasil**.
7. Suba `version` no `package.json` a cada versão (aparece no terminal do Jarvis via `src/version.ts`).

## Regras da V9.0 (obrigatórias a partir desta versão)
1. **Versão e save:** `package.json` 9.0.0 e `SAVE_VERSION = 10`. Migração em `normalizeState` 100% determinística; nenhum
   save antigo (v1–v9) pode deixar de abrir nem perder herói, nível, item ou memória.
2. **Migração não mexe dentro dos objetos antigos.** Os testes da V6–V8 comparam com `toEqual`: `currency`, `inventory`,
   `tower`, `memorial`, `bonds`, `missions`, `gacha`, `powers`, `settings`, `relics`, `items`, `forge`, `personalMissions`,
   `dungeons`, `operations`, `island`, `codex`, `discipline`, `master`. Campo novo vai numa chave nova no topo, nos heróis
   ou no `lobby`.
3. **Testes:** `v60.regression.test.ts` é intocável. Testes antigos (`core`, `v21` … `v80`, `doctrineBench`, visuais) não
   podem ser apagados nem afrouxados; a única exceção é trocar o número literal da versão do save por `SAVE_VERSION`.
   `npm test` e `npm run build` verdes antes de qualquer PR.
4. **Tolerância zero com invenções fora de *Pick Me Up, Infinite Gacha*:**
   - **morto é morto:** nenhuma ação, item, prédio, ritual, missão ou evento devolve à vida ou reinvoca um herói morto;
   - sem "negociar", loja ou mercador dentro dos andares da Torre;
   - na Torre, quem cai morre para sempre. Única exceção: a primeira subida do tutorial ao Andar 1 (`Expedition.guided`).
     Masmorras Diárias, Portal Vermelho e Operações seguem suas regras porque não são a Torre;
   - heróis chegam como a invocação os trouxe: não tire nem troque o equipamento inicial.
   - a Rivalidade entre heróis (V9) é a única invenção aprovada além das que a spec da V9 descreve;
   - **a partir da V10** o lugar dos heróis se chama **Lobby** na interface (prédio de pedra em andares, como no manhwa);
     nunca "Ilha" nem "Base". Código continua `island.*`/`lobby.*`.
   - **Gemas só vêm do mundo real** (missões do Jarvis, hábitos, mês de Disciplina, diagnóstico). Torre, Masmorras, Apostas
     e Operações pagam Ouro, materiais e itens. O corte é em `towerPayout`; `floorRewards`/`betRewards` não mudam.
5. **7★ não Desperto trava no Nv.80.** Só a História Pessoal (Despertar) leva o teto a 100.
6. Aparência nova sai de `hashString(hero.id)`. Nunca mude `generateHero` nem acrescente `TraitId`.

## Mapa do código
```
src/
  types.ts            Tipos do domínio. GameState é o save inteiro.
  data/               Conteúdo estático: perguntas, missões, heróis, itens, masmorras, traços, habilidades, monstros, receitas, dificuldade,
                      potencial, mundos natais (memories), monumentos e patentes, alquimia, míticos, títulos, penalidade, tipos de andar (floorModes),
                      Apostas, tutorial, techniques, personalSkills, decor, quotes
  game/               REGRAS PURAS (sem React, sem DOM). Tudo testado com Vitest.
    state.ts          SAVE_VERSION, createInitialState, validateSave, normalizeState (migração de saves)
    boot.ts           Ao abrir: normaliza, progresso offline, batalha interrompida, worldTick
    worldTick.ts      Rotinas do relógio: missões do dia, Disciplina, operações
    simulation.ts     Tempo da ilha (tarefas, energia, fome, refeições, Forja, Laços), online e offline
    battle/engine.ts  Motor de combate determinístico (seed). bossAi.ts = chefes
    availability.ts   Quem está fora da ilha: na Torre ou em Operação (`awayReason`, `isAway`, `onIsland`)
    death.ts          Morte permanente (Memorial, Relíquia, luto), para a Torre e as Operações
    feats.ts          Feitos e cicatrizes dos heróis
    operations/       Operações longas: linha do tempo pura por blocos de 15 min, presentes e desfecho
    tactics/          Preparação antes do chefe: stealth (Reconhecimento), siege (Cerco), tactics (regra de uso)
    islandMap.ts      Posições da ilha (fonte única, em coordenadas de mundo): prédios, rio, pontes, setores murados
    powers.ts         Poderes da Mão do Mestre (Bênção, Chuva)
    forgeQuality.ts   Qualidade dos itens a partir das marteladas do minigame
    inventory.ts      Itens da mochila (`addItems`, `canSpend`, `spend`)
    dungeons.ts       Masmorras Diárias: níveis, entradas por dia, prêmios, Portal Vermelho e fim de batalha
    promotion.ts      Câmara de Promoção (Pedras + Ouro); synthesis.ts = Transferir e Infundir
    promotionTrial.ts Prova Solitária (mortal) que a promoção exige
    potential.ts      Rank oculto, mundo natal e fragmentos de memória
    sanity.ts         Sanidade, crises, Despertar e hesitação
    lobby.ts          Patente, Fé, Capitão, monumentos e Ração diária; plaza.ts (duelos), requests.ts, fairy.ts, merchant.ts
    formation.ts      Grade 3×3, doutrinas e regras; limitBreak.ts = Quebra de Limite; battleOptions.ts junta tudo para o motor
    minigames/        Regras puras dos ofícios: temper (forja), align (construção), rhythm (alquimia e cozinha)
    buildings.ts      Nível, qualidade e produção dos prédios (`buildingLevel`); alchemy.ts = Laboratório
    penalty.ts        Zona de Penalidade
    tutorial.ts       Tutorial da Isel (passos e condições)
    tactics/investigation.ts  Andar de Investigação: Alerta, Dossiê e Emboscada
    bets.ts           Apostas dos Administradores (51+); infinite.ts = placar da Torre Infinita; chronicle.ts = Crônicas
    carpentry.ts, squad.ts, perception.ts  Marcenaria, Mansão (titulares) e Labirinto; bestiary.ts = Manuais Táticos
    loyalty.ts        Lealdade; judgment.ts = espiões e Julgamento; departure.ts = quem sai da ilha
    soulStones.ts     Decompor, Pedra de Promoção por Almas e Ritual; homecoming.ts = Mundo Natal e Despertar Definitivo
    panic.ts          Pânico: novato, grupo fraco e Sanidade; Capitão e treino acalmam. forced.ts = Missão Forçada (Fendas)
    islandLayout.ts   Ilha personalizável: lotes, enfeites, tema (`buildingRect`)
    squads.ts         Três esquadrões; flank.ts = Operação Dividida (segundo grupo fora da tela)
    technique.ts      Técnicas e Luta Desarmada; personalSkill.ts = Habilidades Pessoais F → EX por marcas de provação
    craft.ts          Proficiência de Ofício do Mestre
    durability.ts     Desgaste, quebra, conserto e Tônico; battle/arms.ts = armas, saque e rivais dentro da luta
    rivalry.ts        Rivalidade e reconciliação; aftermath.ts = o que a luta deixou (marcas, rivais, crimes)
    gemShop.ts        Onde as Gemas valem: cura na hora e Bênção do Mestre
    mythic.ts         Itens Míticos (batismo, passivas por vitória); titles.ts = títulos do Mestre e dos heróis
    tower.ts (1–100 + Infinita), towerLore.ts, codex.ts, gacha.ts, heroes.ts, forge.ts, bonds.ts,
    personal.ts, discipline.ts, mastery.ts, missions.ts, master.ts, jarvis.ts (log), rng.ts
  store/              reducer.ts (ações → funções de game/), GameProvider (IndexedDB, autosave, tick 2 s), db.ts
  render/             Desenho em Canvas 2D: heroSprite, monsterSprite, dungeon (arena), biomes, particles,
                      projection (profundidade), elements, weather (clima do dia), operationScene, tacticScene,
                      aura, ritualScene, lighting (LightLayer), forgeMinigame, craftMinigames, floorModeProps,
                      sprites/ (heroGrid, heroicGrid, portraitGrid, monsterGrid: grades puras),
                      island/ (layout, terrain = água, nature = céu, props, agents, IslandScene),
                      hd2d/ (cena da Torre em perspectiva, qualidade, invocação), face/ (rostos e expressões),
                      iso/ (themes, isoDecor, projection, isoGrid = elevação, isoTerrain, isoNature, isoBuildings, isoPlaza, fairy, model, pix, shadow)
  components/         UI React por área (missions, master, heroes, summon, island, tower, dungeons, inventory, chambers,
                      operations, tactics, codex, forge, minigames, save, ui)
```

## Princípios da arquitetura (não quebre)
- **`src/game/` é puro e determinístico.** Nada de `Math.random()` dentro de regras: use `mulberry32(seed)`
  de `rng.ts`. Aleatoriedade da UI entra pela ação (ex.: `SYNTHESIZE` recebe `roll`).
- O motor de combate roda **sem tela** (`simulateBattle`) para a previsão da Torre e para resolver batalhas
  interrompidas ao reabrir. Batalha ao vivo, previsão e offline usam `battleOptionsFor(state, ids)`.
- O reducer só chama funções de `game/`. Funções retornam um **novo** estado (imutável).
- Canvas lê o estado por `stateRef` (sem re-render do React a cada quadro). Sprites são desenhados uma
  vez e guardados em cache: **a chave de cache precisa incluir tudo que muda o visual**.
- V10 em andamento: preserve os personagens mini/normal, sexo, poses, monstros e balões já feitos na branch
  `v10.0-lobby-de-verdade`, mas **restaure integralmente a Ilha isométrica da V9** (temas, lotes, enfeites, prédios,
  clima e funções). Remova só o prédio em corte/andares do Lobby. Efeitos, HUD, luz, partículas, shake e mecânicas ficam.
  Pixel art: `imageSmoothingEnabled = false`, classe `pixel`, escalas inteiras.
- Ícones: use `components/ui/Icon.tsx` (SVG pixel). Emojis/símbolos Unicode não renderizam em todo aparelho.

## Como mudar o formato do save (passo a passo)
1. Adicione os campos novos em `src/types.ts`.
2. Em `src/game/state.ts`: suba `SAVE_VERSION` em +1 e atualize o comentário com o que a versão adicionou.
3. Preencha os padrões em `createInitialState` **e** em `normalizeState` (o save antigo não tem os campos;
   use `raw.campo ?? padrão` e espalhe objetos aninhados com `{ ...base.x, ...raw.x }`).
4. Nunca remova nem renomeie campos existentes sem migração. Heróis antigos nunca perdem nível/teto.
5. Se a versão nova muda a experiência, registre um aviso no Jarvis em `boot.ts` (veja o aviso da 3.0).
6. Escreva um teste de migração (save da versão anterior → atual) como os de `v30.test.ts`.

## Armadilhas conhecidas
- Posições da ilha ficam só em `src/game/islandMap.ts`; `layout.ts` e `render/iso/` leem dali.
- A ilha é desenhada em iso, mas a lógica é em coordenadas de mundo: nunca use coordenada de tela em `src/game/`. No desenho, passe
  todo ponto por `worldToIso`; no ponteiro, por `isoToWorld`.
- Recursos são `inventory` (só Ouro e Gemas ficam em `currency`). Gaste com `spend`, some com `addItems`.
- Masmorras usam `expedition.dungeon` e o motor da Torre: morte, cicatriz e Memorial só valem quando `dungeon` está vazio.
- `layout.ts` usa proporções de `ISLAND_W/H`: não volte a escrever limites fixos.
- Na arena, desenhe textos e barras **depois** de `composeLights`, senão a escuridão do bioma os apaga.
- `tsc -b` compila os testes: não use `process`/APIs de Node nos testes (sem `@types/node`).
- Balanceamento: os testes de `v30.test.ts` e `v40.test.ts` garantem a curva da Torre (recém-invocados perdem o Andar 1 no
  Inferno; grupo 7★ Nv80 vence o 50). Mudanças em stats/itens podem quebrá-los: isso é informação, não ruído.
- Saves vivem no IndexedDB do navegador. Quem joga deve exportar o JSON (aba Save) antes de testar versão nova.
- Herói fora da ilha = `isAway` (Torre ou Operação). Nunca compare direto com `expedition.heroIds` em regras ou telas novas.
- `operationTimeline(op, até)` precisa continuar estável: pedir até mais tarde só acrescenta eventos. Mudar pesos ou dano
  muda operações já em andamento nos saves.
- Comportamento novo de combate sempre por `BattleOptions`, desligado sem a opção (a regressão da V6 garante).
- `generateHero` não sorteia potencial (usa `rollPotential` na invocação).
- Leia o nível de um prédio com `buildingLevel`: `island.buildings.alchemy` ausente vale 1.
- Alturas fixas da tela saem de `--header-h` (medida pelo `Header`) e `--content-top`: não escreva pixels do cabeçalho à mão.
- `advanceTime` tem `scale`: o jogo passa `LOBBY_TIME_SCALE` (3× na ilha), os testes usam 1. Operações não aceleram.
- `buildingLevel` devolve 0 para Marcenaria, Mansão e Labirinto ausentes (não construídos).
- `floorScale` até o Andar 50 é fixo: há resultados gravados que dependem dele. Mexa só em `LATE_GROWTH`.
- Heróis antigos nunca viram espiões: `hero.spy` só nasce na invocação. `hero.loyalty` ausente vale 60 (`loyaltyOf`).
- O jogo usa `ALL_CHAPTERS`, `ALL_LORE` e `ALL_CONNECTIONS`; as listas sem `ALL_` param no Andar 50 por causa dos testes antigos.
- 7★ não Desperto trava no Nv.80 (`heroLevelCap`); quem já tinha passado fica onde estava.
- Posição de prédio sai de `buildingRect` (`islandLayout.ts`), não de `BUILDINGS`: o jogador troca lotes.
- Nenhuma ação revive herói. `v90.test.ts` tem um exemplo de cada ação em `ACTIONS`: ação nova sem exemplo não compila.
- `isAway` conta o segundo grupo da Operação Dividida (`expedition.flank`).
- Durabilidade ausente = cheia. Arma quebrada não soma bônus; `applyGear` grava o desgaste depois da luta.
- Gemas da Torre são zeradas em `towerPayout`, não em `floorRewards`. Quem chamar `resolveExpedition` no jogo precisa passar `towerPayout`:
  sem ele sai a conta cheia, que um teste da V5 gravou.
- `RARE_BREWS` fica fora de `ALCHEMY_RECIPES` porque um teste da V7 percorre a lista; use `ALL_BREWS`.
- Sem `tactic`, a Torre deve dar o mesmo resultado da V4.0 (impressões digitais em `v50.test.ts`).

## Documentação
Especificações de cada versão em `docs/spec/`. **Tarefa atual: terminar a V10 existente**, seguindo o ajuste em
`docs/spec/v10.0-prompt-claude-code.md` na branch `v10.0-lobby-de-verdade`: personagens/efeitos novos, mas Ilha da V9.
Depois: V11 (`docs/spec/v11.0-prompt-claude-code.md`) polirá os personagens. A antiga V11 virou V12
(`docs/spec/v12.0-prompt-claude-code.md`): Ilha viva, interiores, sons e mecânicas da obra.
A V9.0 está em `docs/spec/v9.0.md` e a V8.0 em `docs/spec/v8.0.md`.
A V7 está em `docs/spec/v7.0.md`, a V6 em `docs/spec/v6.0.md`, a V5 em `docs/spec/v5.0.md` e a V4 em
`docs/spec/v4.0.md` (os pedidos originais são os `*-prompt-claude-code.md`, na mesma pasta).
