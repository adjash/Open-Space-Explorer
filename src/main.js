// Starts the game. Everything else is in the folders next to this file.
import "./style.css";
import { Game } from "./game/game.js";

const game = new Game();
game.keyHelp();
if (import.meta.env.DEV) window.game = game; // to try things in the browser's console
game.load();
