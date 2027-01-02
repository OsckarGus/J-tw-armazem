import { buildFloor, confirmHall, toggleBath, type HallStep } from '../game/lobbyHall';
import { gemCure, type GemCure } from '../game/gemShop';
import { repairItem, type GearRef } from '../game/durability';
import { reconcile } from '../game/rivalry';
import { setSpare } from '../game/forge';
import type { BattleReport } from '../types';
import { gainCraft } from '../game/craft';
import { startSplit } from '../game/flank';
import { moveToSquad, type SquadNumber } from '../game/squads';
import { confirmStyle, type StyleStep } from '../game/islandLayout';
import type { Verdict } from '../types';
import { judge } from '../game/judgment';
import { craftPromotionStone, decompose, recall } from '../game/soulStones';
import { advanceTutorial, gridSeen, replayTutorial, skipTutorial, tutorialTick } from '../game/tutorial';
import type { HeroTitleId, MasterTitleId } from '../data/titles';
import { checkTitles, equipHeroTitle, equipMasterTitle } from '../game/titles';
import { stepPenalty, type PenaltyStep } from '../game/penalty';
import type { BuildingId, ExpeditionResult, GameState, GiftItem, Hero, BattlePlan, ItemQuality, LimitBreak, MonumentId, Pillar, PowerId, SectorChoice, SummonSource, TacticResult } from '../types';
import { cancelCarpentry, startCarpentry } from '../game/carpentry';
import { cancelManual, startManual } from '../game/bestiary';
import { startSession } from '../game/maze';
import { toggleSquad } from '../game/squad';
import type { ChapterBossKind } from '../game/towerLore';
import { cancelBrew, startBrew } from '../game/alchemy';
import { evolveBuilding, prepareBanquet, serveBanquet } from '../game/buildings';
import type { ItemId } from '../data/items';
import { startTrial } from '../game/promotionTrial';
import { synthesize, type SynthOp } from '../game/synthesis';
import { resolveBattle, startDungeon } from '../game/dungeons';
import type { DungeonId } from '../data/dungeons';
import type { Difficulty } from '../data/difficulty';
import { investMastery, respecMastery, type MasteryId } from '../game/mastery';
import { worldTick } from '../game/worldTick';
import { cancelForgeJob, equipItem, equipRelic, startForgeJob, unequipRelic, upgradeItem } from '../game/forge';
import { addPersonalMission, completePersonalMission, removePersonalMission, spendMasterEnergy } from '../game/personal';
import { applyDiagnosis, type Answers } from '../game/master';
import { completeMission, ensureDailyMissions, pauseTimer, resetTimer, startTimer } from '../game/missions';
import { applySummon } from '../game/gacha';
import { LOBBY_TIME_SCALE, advanceTime, assignTask, orderError, cancelTask, feedHero, readTome } from '../game/simulation';
import { endInvestigation, enterFloor, investigateSector, startExpedition } from '../game/tower';
import { addLog } from '../game/jarvis';
import { markReportSeen, sendGift, startOperation } from '../game/operations/operations';
import { beginTactic, finishTactic, tacticFor } from '../game/tactics/tactics';
import { buildMonument, setCaptain } from '../game/lobby';
import { duel } from '../game/plaza';
import { deliverRequest } from '../game/requests';
import { bribeFairy } from '../game/fairy';
import { buyOffer } from '../game/merchant';
import { useElixir, type ElixirId } from '../game/sanity';
import { announcePanic, calmText } from '../game/panic';
import { usePower } from '../game/powers';
import type { StrikeResult } from '../game/forgeQuality';
import { createInitialState } from '../game/state';

export type Action =
  | { type: 'LOAD'; state: GameState }
  | { type: 'TICK'; now: number }
  | { type: 'DIAGNOSE'; answers: Answers }
  | { type: 'RENAME'; name: string }
  | { type: 'TIMER_START' | 'TIMER_PAUSE' | 'TIMER_RESET' | 'MISSION_COMPLETE'; id: string }
  | { type: 'MASTER_TITLE'; id: MasterTitleId | null }
  | { type: 'HERO_TITLE'; heroId: string; id: HeroTitleId | null }
  | { type: 'PENALTY'; step: PenaltyStep }
  | { type: 'SUMMON'; source: SummonSource; hero: Hero }
  /** `ms` em tempo de Lobby. */
  | { type: 'ASSIGN'; heroId: string; building: BuildingId; ms: number }
  | { type: 'CANCEL_TASK' | 'USE_TOME' | 'FEED'; heroId: string }
  | { type: 'USE_ELIXIR'; heroId: string; item?: ElixirId }
  | { type: 'START_EXPEDITION'; floor: number; heroIds: string[]; plan?: BattlePlan; flankIds?: string[] }
  | { type: 'START_DUNGEON'; id: DungeonId; tier: number; heroIds: string[]; plan?: BattlePlan }
  | { type: 'TACTIC_BEGIN'; floor: number; heroIds: string[]; result: TacticResult | null }
  | { type: 'TACTIC_FINISH'; result: TacticResult }
  | { type: 'OPERATION_START'; templateId: string; heroIds: string[] }
  | { type: 'OPERATION_GIFT'; id: string; item: GiftItem; targetId: string | null }
  | { type: 'OPERATION_SEEN'; id: string }
  | { type: 'EXPEDITION_BATTLE' }
  /** Sem `choice`: encerra o mapa (ou abandona, o que conta como descoberto). */
  | { type: 'INVESTIGATE'; choice: SectorChoice | null }
  | { type: 'RESOLVE_EXPEDITION'; outcome: ExpeditionResult['outcome']; deadIds: string[]; lowHpIds: string[]; limitBreaks?: LimitBreak[]; clutchIds?: string[]; report?: BattleReport }
  | { type: 'REPAIR_ITEM'; piece: GearRef; tonic?: boolean }
  | { type: 'SET_SPARE'; heroId: string; itemId: string | null }
  | { type: 'RECONCILE'; a: string; b: string }
  | { type: 'CLEAR_RESULT' }
  | { type: 'START_TRIAL'; heroId: string }
  | { type: 'SYNTHESIZE'; mainId: string; fodderIds: string[]; op: SynthOp; roll: number }
  | { type: 'FORGE_START'; recipeId: string; forHeroId: string | null; quality: ItemQuality; mythicName?: string; strikes?: StrikeResult[] }
  | { type: 'FORGE_UPGRADE'; itemId: string; strikes: StrikeResult[] }
  | { type: 'FORGE_CANCEL' }
  | { type: 'EQUIP_ITEM'; heroId: string; itemId: string }
  | { type: 'EQUIP_RELIC'; heroId: string; relicId: string }
  | { type: 'UNEQUIP_RELIC'; heroId: string }
  | { type: 'PERSONAL_ADD'; title: string; description: string; pillar: Pillar; difficulty: 1 | 2 | 3 }
  | { type: 'PERSONAL_REMOVE' | 'PERSONAL_COMPLETE'; id: string }
  /** `calmed`: quem saiu do Pânico com esta Ordem, para o registro. */
  | { type: 'SPEND_MASTER_ENERGY'; calmed?: string[] }
  | { type: 'USE_POWER'; id: PowerId; targetId: string | null }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'SET_GRAPHICS'; graphics: GameState['settings']['graphics'] }
  | { type: 'MASTERY_INVEST'; id: MasteryId }
  | { type: 'MASTERY_RESPEC' }
  | { type: 'SET_CAPTAIN'; heroId: string | null }
  | { type: 'BUILD_MONUMENT'; id: MonumentId; quality?: ItemQuality }
  | { type: 'ISLAND_STYLE'; steps: StyleStep[] }
  | { type: 'LOBBY_STYLE'; steps: HallStep[] }
  | { type: 'LOBBY_FLOOR' }
  | { type: 'BATH'; heroId: string }
  | { type: 'EVOLVE_BUILDING'; building: BuildingId; strikes: StrikeResult[] }
  | { type: 'BREW'; id: ItemId; strikes: StrikeResult[] }
  | { type: 'CANCEL_BREW' | 'SERVE_BANQUET' }
  | { type: 'PREPARE_BANQUET'; strikes: StrikeResult[]; master?: boolean }
  | { type: 'CARPENTRY_START'; recipeId: string; forHeroId: string | null; strikes: StrikeResult[] }
  | { type: 'CARPENTRY_CANCEL' | 'MANUAL_CANCEL' }
  | { type: 'MANUAL_START'; boss: ChapterBossKind }
  | { type: 'MAZE_SESSION'; strikes: StrikeResult[] }
  | { type: 'DECOMPOSE'; heroId: string }
  | { type: 'CRAFT_PROMOTION_STONE' }
  | { type: 'RECALL'; heroId: string }
  | { type: 'JUDGE'; verdict: Verdict }
  | { type: 'TOGGLE_SQUAD'; heroId: string }
  | { type: 'MOVE_SQUAD'; heroId: string; to: SquadNumber | null }
  | { type: 'DUEL'; a: string; b: string }
  | { type: 'DELIVER_REQUEST' | 'BUY_OFFER'; id: string }
  | { type: 'GEM_CURE'; heroId: string; cure: GemCure }
  | { type: 'BRIBE_FAIRY'; revealId: string | null }
  | { type: 'TUTORIAL'; step: 'next' | 'skip' | 'replay' | 'grid' }
  | { type: 'RESET' };

export function reducer(state: GameState | null, action: Action): GameState | null {
  if (action.type === 'LOAD') return action.state;
  if (!state) return null;
  const next = apply(state, action);
  const fights = next.expedition?.phase === 'battle' && (state.expedition?.phase !== 'battle' || state.expedition.startedAt !== next.expedition.startedAt);
  return tutorialTick(fights ? announcePanic(next, Date.now()) : next);
}

function apply(state: GameState, action: Exclude<Action, { type: 'LOAD' }>): GameState {
  const now = Date.now();
  switch (action.type) {
    case 'TICK':
      return worldTick(advanceTime(state, action.now, LOBBY_TIME_SCALE).state, action.now);
    case 'DIAGNOSE':
      return ensureDailyMissions(applyDiagnosis(state, action.answers, now), now);
    case 'RENAME':
      return { ...state, master: { ...state.master, name: action.name.trim().slice(0, 24) || 'Mestre' } };
    case 'TIMER_START':
      return startTimer(state, action.id, now);
    case 'TIMER_PAUSE':
      return pauseTimer(state, action.id, now);
    case 'TIMER_RESET':
      return resetTimer(state, action.id);
    case 'MISSION_COMPLETE':
      return completeMission(state, action.id, now);
    case 'MASTER_TITLE':
      return equipMasterTitle(state, action.id);
    case 'HERO_TITLE':
      return equipHeroTitle(state, action.heroId, action.id);
    case 'PENALTY':
      return stepPenalty(state, action.step, now);
    case 'SUMMON':
      return applySummon(state, action.source, action.hero, now);
    case 'ASSIGN':
      // só ordens novas passam pela hierarquia: quem já trabalhava num andar termina o serviço
      if (state.heroes.some((h) => h.id === action.heroId && orderError(state, h, action.building))) return state;
      return assignTask(state, action.heroId, action.building, action.ms / LOBBY_TIME_SCALE, now);
    case 'CANCEL_TASK':
      return cancelTask(state, action.heroId);
    case 'USE_TOME':
      return readTome(state, action.heroId, now);
    case 'USE_ELIXIR':
      return useElixir(state, action.heroId, now, action.item);
    case 'FEED':
      return feedHero(state, action.heroId);
    case 'START_EXPEDITION':
      if (action.flankIds?.length) return startSplit(state, action.floor, action.heroIds, action.flankIds, tacticFor(state, action.floor, action.heroIds), now, action.plan);
      return startExpedition(state, action.floor, action.heroIds, tacticFor(state, action.floor, action.heroIds), now, action.plan);
    case 'START_DUNGEON':
      return startDungeon(state, action.id, action.tier, action.heroIds, now, action.plan);
    case 'TACTIC_BEGIN':
      return beginTactic(state, action.floor, action.heroIds, action.result, now);
    case 'TACTIC_FINISH':
      return finishTactic(state, action.result, now);
    case 'OPERATION_START':
      return startOperation(state, action.templateId, action.heroIds, now);
    case 'OPERATION_GIFT':
      return sendGift(state, action.id, action.item, action.targetId, now);
    case 'OPERATION_SEEN':
      return markReportSeen(state, action.id);
    case 'EXPEDITION_BATTLE':
      return enterFloor(state);
    case 'INVESTIGATE':
      return action.choice ? investigateSector(state, action.choice) : checkTitles(endInvestigation(state, false, now), now);
    case 'RESOLVE_EXPEDITION':
      return resolveBattle(state, action.outcome, action.deadIds, false, now, action.lowHpIds, action.limitBreaks, action.clutchIds, action.report);
    case 'REPAIR_ITEM':
      return repairItem(state, action.piece, action.tonic, now);
    case 'SET_SPARE':
      return setSpare(state, action.heroId, action.itemId, now);
    case 'RECONCILE':
      return reconcile(state, action.a, action.b, now);
    case 'CLEAR_RESULT':
      return { ...state, lastResult: null };
    case 'START_TRIAL':
      return startTrial(state, action.heroId, now);
    case 'SYNTHESIZE':
      return synthesize(state, action.mainId, action.fodderIds, action.op, now, action.roll);
    case 'FORGE_START':
      return gainCraft(state, startForgeJob(state, action.recipeId, action.forHeroId, action.quality, now, action.mythicName, action.strikes), action.strikes, now);
    case 'FORGE_UPGRADE':
      return gainCraft(state, upgradeItem(state, action.itemId, action.strikes, now), action.strikes, now);
    case 'FORGE_CANCEL':
      return cancelForgeJob(state);
    case 'EQUIP_ITEM':
      return equipItem(state, action.heroId, action.itemId, now);
    case 'EQUIP_RELIC':
      return equipRelic(state, action.heroId, action.relicId, now);
    case 'UNEQUIP_RELIC':
      return unequipRelic(state, action.heroId);
    case 'PERSONAL_ADD':
      return addPersonalMission(state, action, now);
    case 'PERSONAL_REMOVE':
      return removePersonalMission(state, action.id);
    case 'PERSONAL_COMPLETE':
      return completePersonalMission(state, action.id, now);
    case 'SPEND_MASTER_ENERGY':
      return (action.calmed ?? []).reduce((s, name) => addLog(s, calmText(name), 'success', now), spendMasterEnergy(state));
    case 'USE_POWER':
      return usePower(state, action.id, action.targetId, now);
    case 'SET_DIFFICULTY':
      return state.expedition ? state : { ...state, settings: { ...state.settings, difficulty: action.difficulty } };
    case 'SET_GRAPHICS':
      return { ...state, settings: { ...state.settings, graphics: action.graphics } };
    case 'MASTERY_INVEST':
      return investMastery(state, action.id, now);
    case 'MASTERY_RESPEC':
      return respecMastery(state, now);
    case 'SET_CAPTAIN':
      return setCaptain(state, action.heroId, now);
    case 'BUILD_MONUMENT':
      return buildMonument(state, action.id, now, action.quality);
    case 'LOBBY_STYLE':
      return confirmHall(state, action.steps);
    case 'BATH':
      return toggleBath(state, action.heroId);
    case 'LOBBY_FLOOR':
      return buildFloor(state);
    case 'ISLAND_STYLE':
      return confirmStyle(state, action.steps);
    case 'EVOLVE_BUILDING':
      return gainCraft(state, evolveBuilding(state, action.building, action.strikes, now), action.strikes, now);
    case 'BREW':
      return gainCraft(state, startBrew(state, action.id, action.strikes, now), action.strikes, now);
    case 'CANCEL_BREW':
      return cancelBrew(state);
    case 'PREPARE_BANQUET':
      return gainCraft(state, prepareBanquet(state, action.strikes, now, action.master), action.strikes, now);
    case 'SERVE_BANQUET':
      return serveBanquet(state, now);
    case 'CARPENTRY_START':
      return gainCraft(state, startCarpentry(state, action.recipeId, action.forHeroId, action.strikes, now), action.strikes, now);
    case 'CARPENTRY_CANCEL':
      return cancelCarpentry(state);
    case 'MANUAL_START':
      return startManual(state, action.boss, now);
    case 'MANUAL_CANCEL':
      return cancelManual(state);
    case 'DECOMPOSE':
      return decompose(state, action.heroId, now);
    case 'CRAFT_PROMOTION_STONE':
      return craftPromotionStone(state, now);
    case 'RECALL':
      return recall(state, action.heroId, now);
    case 'JUDGE':
      return judge(state, action.verdict, now);
    case 'MAZE_SESSION':
      return gainCraft(state, startSession(state, action.strikes, now), action.strikes, now);
    case 'TOGGLE_SQUAD':
      return toggleSquad(state, action.heroId, now);
    case 'MOVE_SQUAD':
      return moveToSquad(state, action.heroId, action.to, now);
    case 'DUEL':
      return duel(state, action.a, action.b, now);
    case 'DELIVER_REQUEST':
      return deliverRequest(state, action.id, now);
    case 'BUY_OFFER':
      return buyOffer(state, action.id, now);
    case 'GEM_CURE':
      return gemCure(state, action.heroId, action.cure, now);
    case 'BRIBE_FAIRY':
      return bribeFairy(state, action.revealId, now);
    case 'TUTORIAL':
      return { next: advanceTutorial, skip: skipTutorial, replay: replayTutorial, grid: gridSeen }[action.step](state, now);
    case 'RESET':
      return addLog(createInitialState(now), 'Save apagado. Sistema reiniciado do zero.', 'system', now);
    default:
      return state;
  }
}
