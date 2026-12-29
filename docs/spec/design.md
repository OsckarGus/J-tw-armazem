# Jarvis Tower — Design Técnico

## Arquitetura

```
src/
  types.ts              Tipos do domínio (GameState, Hero, Mission...)
  data/                 Conteúdo estático: perguntas, missões, nomes, traços, habilidades, monstros
  game/                 Regras puras (sem React/DOM), testáveis com Vitest
    rng.ts              mulberry32 + helpers (pick, range, hash de string)
    state.ts            Estado inicial, normalização e validação de saves
    master.ts           Diagnóstico, XP/nível do Mestre
    missions.ts         Geração diária e conclusão de missões
    jarvis.ts           Frases do Jarvis e helper de log
    heroes.ts           Geração de heróis, XP, stats efetivos, traços
    gacha.ts            Taxas, pity e invocação
    simulation.ts       Avanço de tempo (tarefas, energia, fome, refeições), online e offline
    tower.ts            Configuração de andares, recompensas e resolução de expedição
    battle/engine.ts    Motor de combate determinístico (update(dt), eventos)
  store/
    db.ts               IndexedDB via `idb` (load/save/clear)
    reducer.ts          Todas as ações do jogo → funções de game/
    GameProvider.tsx    Contexto, autosave com throttle, tick de 2 s
  render/               Desenho procedural em Canvas 2D
    palette.ts, pixel.ts
    heroSprite.ts       Sprites 16x16 e 12x12 com cache por aparência/frame
    monsterSprite.ts
    island/             mapa, terreno, prédios, agentes (IA visual), renderer
    dungeon.ts          Renderer da arena
    particles.ts
  components/           UI React pequena e modular (layout, master, missions, summon, heroes, island, tower, save, ui)
```

Decisão: estado em `useReducer` + Context (sem lib extra). Regras ficam em `game/` como funções puras
`(state, ...) => state`, então o reducer é fino e as regras têm testes. Canvas lê o estado por `ref` para não
re-renderizar React a cada frame.

## Modelo de dados (resumo)

- `GameState.version = 1`, `lastTick` (ms), `master`, `currency {gold, gems, tomes, ingredients}`,
  `missions {day, list}`, `log[]`, `heroes[]`, `memorial[]`, `island {buildings, mealProgress, mealsServed}`,
  `tower {unlocked, bestCleared, clears}`, `gacha {pulls, pityGem}`, `expedition | null`, `lastResult | null`.
- `Hero`: id, nome, raridade, classe, nível, xp, `stats` (float), `appearance`, `traits[2]`, `alive`,
  `energy`, `satiety`, `skills[]`, `studyPoints`, `equipment`, `floorsSurvived[]`, `task | null`.
- `HeroTask`: `building`, `startedAt`, `endsAt`, `processedUntil`.

## Simulação de tempo (R9.5/R9.6)

`advanceTime(state, now)` divide `[lastTick, now]` em passos de ≤ 5 min (máx. 7 dias). Em cada passo, por herói vivo:

| Situação | Energia/min | Ganhos/min (× traços × nível do prédio × fome) |
|---|---|---|
| Treino | −0,5 | XP 1,5 · ATQ 0,05 · AGI 0,04 |
| Biblioteca | −0,4 | XP 1,0 · INT 0,06 · estudo 1,0 (Mago ×1,5) |
| Cozinha | −0,4 | progresso de refeição 1,0 |
| Livre | +0,8 | — |

Saciedade cai 0,1/min (Glutão ×2). Abaixo de 20, ganhos ×0,5. A cada 15 pontos de progresso de cozinha
sai uma refeição: +12 saciedade e +6 energia para todos os vivos (+50% gastando 1 Ingrediente).
Tarefa termina em `endsAt` ou com energia 0. Mesma função roda no tick online (2 s) e ao abrir o jogo.

## Invocação

`rollRarity(source, pity, rng)`; com gema, se `pityGem ≥ 9` a raridade mínima é 4★. A animação é só visual:
o resultado é decidido antes (ação `SUMMON`), e a roleta é montada para parar no item sorteado.
Fase de suspense: o brilho passa pelas cores das raridades até a real.

## Sprites

Templates de caracteres (`.`, `O` contorno, `S` pele, `H` cabelo, `C` roupa, `D` roupa escura, `A` detalhe, `B` bota)
+ overlays de cabelo (6 estilos) e arma por classe. Cada combinação `(aparência, classe, tamanho, frame, cinza)`
é desenhada uma vez em um canvas e guardada em cache.

## Ilha

Mapa 40x30 tiles de 8 px. Forma = elipse + ruído determinístico. Terreno pré-renderizado. Por frame: mar
(ondas com seno), espuma, fogueira, portal, prédios animados, agentes ordenados por Y, balões e partículas.
Agentes (`IslandAgents`) mantêm estado visual: `wander | chat | rest | work | march`. Pointer events
distinguem clique (< 5 px) de arraste. Soltar sobre um prédio dispara `ASSIGN_TASK`.

## Torre

`floorConfig(n)`: 2 + ⌊n/3⌋ ondas (máx. 4) de monstros do tier `⌈n/5⌉` + chefe. Fator de força `1,17^(n−1)`.
`BattleEngine(seed, heroes, floor)`: `update(dt)` com fases `advance | fight | victory | defeat | fled`.
Dano = `atk × 50/(50+def) × variação(0,9–1,1)`; crítico 5% + AGI×0,4% (×1,8). Cooldown = `1,4 × 12/(12+AGI)` s.
Magias usam INT. Resultado → `RESOLVE_EXPEDITION` (morte, memorial, recompensas, upgrade de prédio).
Ao carregar com `expedition.phase === 'battle'`, `simulateBattle` roda o motor em passos de 1/30 s até terminar.

## Testes

Vitest: pontuação do diagnóstico, geração determinística de missões, taxas/pity da gacha, simulação offline,
motor de combate (termina, é determinístico, andar 1 é vencível), validação de import.
