import './ui/styles.css';
import {
  attackEnemy,
  createGame,
  endTurn,
  movePlayer,
  parseSeed,
  posEquals,
  restartGame,
  selectUpgrade,
  setActiveSkill,
  undoMove,
  type ActionErrorCode,
  type GameState,
  type GridPos,
  type PlayerSkill,
  type TurnEvent,
  type UpgradeId
} from './engine/index.ts';
import { createAudioSynth } from './ui/audio.ts';
import { extractEventPopups, shouldShakeBoard, type CombatPopup } from './ui/fx.ts';
import { getMessages, parseLocale, type Locale } from './ui/i18n.ts';
import { renderGame } from './ui/render.ts';

const LANG_STORAGE_KEY = 'neon-protocol-lang';
const MUTE_STORAGE_KEY = 'neon-protocol-muted';

function resolveInitialLocale(params: URLSearchParams): Locale {
  const urlLang = params.get('lang');
  if (urlLang) {
    return parseLocale(urlLang);
  }
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved) {
      return parseLocale(saved);
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  return parseLocale(null);
}

function resolveInitialMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

const app = document.querySelector<HTMLElement>('#app');

if (app) {
  const params = new URLSearchParams(window.location.search);
  const seed = parseSeed(params.get('seed'));
  let locale: Locale = resolveInitialLocale(params);
  const audio = createAudioSynth({ initialMuted: resolveInitialMuted() });
  let state: GameState = createGame(seed);
  let feedbackError: ActionErrorCode | undefined;
  let fxPopups: CombatPopup[] = [];
  let shakeBoard = false;
  let fxTimer: number | undefined;

  const syncDocumentMeta = () => {
    const messages = getMessages(locale);
    document.title = messages.docTitle;
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  };

  const triggerEventsFx = (events: readonly TurnEvent[]) => {
    if (fxTimer !== undefined) {
      window.clearTimeout(fxTimer);
      fxTimer = undefined;
    }
    audio.playEvents(events);
    fxPopups = extractEventPopups(events, locale);
    shakeBoard = shouldShakeBoard(events);
    if (fxPopups.length > 0 || shakeBoard) {
      fxTimer = window.setTimeout(() => {
        fxPopups = [];
        shakeBoard = false;
        rerender();
      }, 650);
    }
  };

  const rerender = () => {
    syncDocumentMeta();
    renderGame(app, state, {
      locale,
      muted: audio.isMuted(),
      feedbackError,
      fxPopups,
      shakeBoard,
      onCellClick: handleCellClick,
      onUndoMove: handleUndoMove,
      onEndTurn: handleEndTurn,
      onSelectUpgrade: handleSelectUpgrade,
      onSelectSkill: handleSelectSkill,
      onToggleAudio: handleToggleAudio,
      onRestart: handleRestart,
      onToggleLocale: handleToggleLocale
    });
  };

  const handleCellClick = (pos: GridPos) => {
    if (state.phase !== 'player_turn') {
      return;
    }

    const clickedEnemy = state.enemies.find((e) => e.hp > 0 && posEquals(e.pos, pos));
    const result = clickedEnemy ? attackEnemy(state, pos) : movePlayer(state, pos);

    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
      triggerEventsFx(result.events);
    } else {
      feedbackError = result.error;
      audio.playError();
    }

    rerender();
  };

  const handleUndoMove = () => {
    const result = undoMove(state);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
      triggerEventsFx(result.events);
    } else {
      feedbackError = result.error;
      audio.playError();
    }
    rerender();
  };

  const handleEndTurn = () => {
    const result = endTurn(state);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
      triggerEventsFx(result.events);
    } else {
      feedbackError = result.error;
      audio.playError();
    }
    rerender();
  };

  const handleSelectUpgrade = (id: UpgradeId) => {
    const result = selectUpgrade(state, id);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
      triggerEventsFx(result.events);
    } else {
      feedbackError = result.error;
      audio.playError();
    }
    rerender();
  };

  const handleSelectSkill = (skill: PlayerSkill) => {
    const result = setActiveSkill(state, skill);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
      audio.playClick();
    } else {
      feedbackError = result.error;
      audio.playError();
    }
    rerender();
  };

  const handleToggleAudio = () => {
    const nextMuted = audio.toggleMuted();
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
    } catch {
      // Ignore storage errors.
    }
    if (!nextMuted) {
      audio.playClick();
    }
    rerender();
  };

  const handleRestart = () => {
    state = restartGame(seed);
    feedbackError = undefined;
    fxPopups = [];
    shakeBoard = false;
    audio.playClick();
    rerender();
  };

  const handleToggleLocale = () => {
    locale = locale === 'zh' ? 'en' : 'zh';
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    audio.playClick();
    rerender();
  };

  rerender();
}
