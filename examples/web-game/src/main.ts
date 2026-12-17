import './ui/styles.css';
import {
  attackEnemy,
  createGame,
  endTurn,
  movePlayer,
  parseSeed,
  posEquals,
  restartGame,
  undoMove,
  type ActionErrorCode,
  type GameState,
  type GridPos
} from './engine/index.ts';
import { getMessages, parseLocale, type Locale } from './ui/i18n.ts';
import { renderGame } from './ui/render.ts';

const LANG_STORAGE_KEY = 'neon-protocol-lang';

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

const app = document.querySelector<HTMLElement>('#app');

if (app) {
  const params = new URLSearchParams(window.location.search);
  const seed = parseSeed(params.get('seed'));
  let locale: Locale = resolveInitialLocale(params);
  let state: GameState = createGame(seed);
  let feedbackError: ActionErrorCode | undefined;

  const syncDocumentMeta = () => {
    const messages = getMessages(locale);
    document.title = messages.docTitle;
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  };

  const rerender = () => {
    syncDocumentMeta();
    renderGame(app, state, {
      locale,
      feedbackError,
      onCellClick: handleCellClick,
      onUndoMove: handleUndoMove,
      onEndTurn: handleEndTurn,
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
    } else {
      feedbackError = result.error;
    }

    rerender();
  };

  const handleUndoMove = () => {
    const result = undoMove(state);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
    } else {
      feedbackError = result.error;
    }
    rerender();
  };

  const handleEndTurn = () => {
    const result = endTurn(state);
    if (result.ok) {
      state = result.state;
      feedbackError = undefined;
    } else {
      feedbackError = result.error;
    }
    rerender();
  };

  const handleRestart = () => {
    state = restartGame(seed);
    feedbackError = undefined;
    rerender();
  };

  const handleToggleLocale = () => {
    locale = locale === 'zh' ? 'en' : 'zh';
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    rerender();
  };

  rerender();
}
