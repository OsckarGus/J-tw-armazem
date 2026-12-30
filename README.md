# Jarvis Tower

Jogo single-player (PWA) inspirado em *Pick Me Up, Infinite Gacha* + estética WorldBox: missões reais do Jarvis geram Ouro e Gemas, que invocam heróis únicos que vivem numa ilha em pixel art e sobem uma Torre com morte permanente.

## Rodar

```bash
npm install
npm run dev        # desenvolvimento
npm run build      # typecheck + build de produção (com service worker)
npm run preview    # serve o build
npm test           # testes das regras (Vitest)
```

## Estrutura

- `docs/spec/` — requisitos, design técnico e tarefas (Etapas 1.1 a 1.4)
- `src/game/` — regras puras e testáveis (diagnóstico, missões, gacha, simulação de tempo, torre, motor de combate)
- `src/render/` — arte procedural em Canvas 2D (sprites 32x48, ilha isométrica, masmorra, roleta)
- `src/store/` — reducer, IndexedDB e autosave
- `src/components/` — UI React por área

Todo o estado fica no IndexedDB do navegador. Use a aba **Save** para exportar/importar JSON.

## Versão

A versão exibida no terminal do Jarvis vem do campo `version` do `package.json`, junto com a data do build. Suba esse número a cada atualização (ex.: `2.1.1` → `2.2.0`).
