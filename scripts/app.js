import { Game } from "./Game.js";

const game = new Game();

game.start().catch((error) => {
  console.error("Unable to start Asgje:", error);
  const errorElement = document.querySelector("#loading-error");
  errorElement.textContent = `Loja nuk u ngarkua. ${error.message}`;
  errorElement.hidden = false;
});
