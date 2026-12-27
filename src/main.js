// Starts the game. Everything else is in the folders next to this file.
import "./style.css";
import { Game } from "./game/game.js";

// `pnpm test-world` starts a separate map for trying things out. It is left out of the real game.
const GameToStart =
  import.meta.env.MODE === "test-world"
    ? (await import("./test-world/test-game.js")).TestGame
    : Game;
const game = new GameToStart();
game.keyHelp();
if (import.meta.env.DEV) window.game = game; // to try things in the browser's console
game.load();
