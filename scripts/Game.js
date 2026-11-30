import { CollisionController } from "./controllers/CollisionController.js";
import { BackgroundController } from "./controllers/BackgroundController.js";
import { DialogueController } from "./controllers/DialogueController.js";
import { EnemyController } from "./controllers/EnemyController.js";
import { InputController } from "./controllers/InputController.js";
import { PhaseController } from "./controllers/PhaseController.js";
import { ResourceController } from "./controllers/ResourceController.js";
import { SpawnController } from "./controllers/SpawnController.js";
import { LightOrb } from "./types/LightOrb.js";
import { Player } from "./types/Player.js";
import { Shield } from "./types/Shield.js";

const UPGRADES = [
  { id: "speed", title: "Shpejtësia", description: "+30 a la velocidad del jugador" },
  { id: "agility", title: "Shkathtësia", description: "+0,5 al multiplicador de velocidad del dash" },
  { id: "stamina", title: "Qëndrueshmëria", description: "+0,05 segundos a la duración del dash" },
  { id: "lungs", title: "Mushkëritë", description: "-0,15 segundos al tiempo de recarga del dash" },
  { id: "armor", title: "Armatura", description: "+1 segundo de invulnerabilidad del escudo" }
];

export class Game {
  constructor() {
    this.canvas = document.querySelector("#game-canvas");
    this.context = this.canvas.getContext("2d");
    this.orbCanvas = document.querySelector("#orb-canvas");
    this.orbContext = this.orbCanvas.getContext("2d");
    this.phaseElement = document.querySelector("#phase-indicator");
    this.upgradeSelectionElement = document.querySelector("#upgrade-selection");
    this.upgradeCardsElement = document.querySelector("#upgrade-cards");
    this.gameOverElement = document.querySelector("#game-over");
    this.finalPhaseElement = document.querySelector("#final-phase");
    this.restartButton = document.querySelector("#restart-button");
    this.resources = new ResourceController();
    this.input = new InputController();
    this.collisionController = new CollisionController();
    this.shield = null;
    this.isRunning = false;
    this.isPaused = false;
    this.upgradeOptions = [];
    this.previousFrameTime = 0;
    this.animationFrameId = null;
    this.handleResize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
  }

  async start() {
    await this.resources.load();
    this.config = this.resources.getData("gameConfig");
    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.restartButton.addEventListener("click", () => window.location.reload());
    this.upgradeCardsElement.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-upgrade]");
      if (button && this.isPaused) {
        this.selectUpgrade(button.dataset.upgrade);
      }
    });

    this.player = new Player(this.canvas.clientWidth / 2, this.canvas.clientHeight / 2,
      this.config.player);
    this.backgroundController = new BackgroundController(this.config.canvas.noise);
    this.phaseController = new PhaseController(
      this.resources.getData("ghostStats"),
      this.config.shield
    );
    this.lightOrb = new LightOrb(0, 0, this.config.lightOrb);
    const initialPhaseStats = this.phaseController.getStats();
    const initialOrbPosition = this.lightOrb.findDestination(
      this.player,
      [],
      { width: this.canvas.clientWidth, height: this.canvas.clientHeight }
    );
    this.lightOrb.x = initialOrbPosition.x;
    this.lightOrb.y = initialOrbPosition.y;
    this.enemyController = new EnemyController(this.config);
    this.enemyController.startPhase(initialPhaseStats, this.player, {
      width: this.canvas.clientWidth,
      height: this.canvas.clientHeight
    });
    this.dialogueController = new DialogueController(
      document.querySelector("#dialogue"),
      this.resources.getData("dialogues")
    );
    this.dialogueController.showNext();
    this.updatePhaseLabel();

    this.isRunning = true;
    this.animationFrameId = window.requestAnimationFrame(this.loop);
  }

  resize() {
    const pixelRatio = Math.max(1, window.devicePixelRatio || 1);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.orbCanvas.width = Math.round(width * pixelRatio);
    this.orbCanvas.height = Math.round(height * pixelRatio);
    this.orbContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (this.player) {
      this.player.x = Math.min(width - this.player.width / 2,
        Math.max(this.player.width / 2, this.player.x));
      const cooldownBar = this.player.config.dash.cooldownBar;
      const maxY = Math.max(
        this.player.height / 2,
        height - this.player.height / 2 - cooldownBar.offsetY - cooldownBar.height
      );
      this.player.y = Math.min(maxY,
        Math.max(this.player.height / 2, this.player.y));
    }
    if (this.lightOrb) {
      this.lightOrb.keepInBounds({ width, height });
    }
    if (this.shield) {
      this.shield.keepInBounds({ width, height });
    }
    if (this.lightOrb) {
      this.drawOrbOverlay(width, height);
    }
  }

  loop(timestamp) {
    if (!this.isRunning || this.isPaused) {
      return;
    }

    const deltaSeconds = this.previousFrameTime === 0
      ? 0
      : Math.min((timestamp - this.previousFrameTime) / 1000, 0.05);
    this.previousFrameTime = timestamp;
    this.update(deltaSeconds);
    this.draw(timestamp / 1000);

    if (this.isRunning && !this.isPaused) {
      this.animationFrameId = window.requestAnimationFrame(this.loop);
    }
  }

  update(deltaSeconds) {
    const bounds = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    this.backgroundController.update(deltaSeconds);
    this.player.update(deltaSeconds, this.input, bounds);
    this.enemyController.update(deltaSeconds, this.player, bounds);
    this.collisionController.resolveEnemyCollisions(this.enemyController.ghosts, bounds);

    if (this.shield &&
      this.collisionController.hasCircleCollision(this.player, this.shield)) {
      this.player.grantShieldProtection(this.config.shield.invulnerabilitySeconds);
      this.shield = null;
    }

    if (!this.lightOrb.isMoving &&
      this.collisionController.hasCircleCollision(this.player, this.lightOrb)) {
      this.player.refillDash();
      this.player.grantInvulnerability(this.config.lightOrb.touchInvulnerabilitySeconds);
      this.lightOrb.relocate(this.player, this.enemyController.ghosts, bounds);
    }

    if (this.collisionController.playerHit(
      this.player,
      this.enemyController.ghosts,
      this.enemyController.bullets
    )) {
      this.endGame();
      return;
    }

    if (this.lightOrb.update(deltaSeconds)) {
      if (this.phaseController.currentPhase % 10 === 0) {
        this.showUpgradeSelection();
        return;
      }
      this.advancePhase(bounds);
    }
  }

  draw(timeSeconds) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.drawBackground(width, height);
    if (this.shield) {
      this.shield.draw(this.context, this.resources);
    }
    this.player.drawDust(this.context);
    this.player.drawDashTrail(this.context, this.resources);
    this.player.draw(this.context, this.resources, timeSeconds);
    this.player.drawShieldEffect(
      this.context,
      this.resources.getImage("shield"),
      this.config.shield
    );
    this.player.drawDashCooldownBar(this.context);
    this.enemyController.drawBullets(this.context, this.resources);
    this.enemyController.drawGhosts(this.context, this.resources);
    this.enemyController.drawTargetMarkers(this.context);
    this.drawOrbOverlay(width, height);
  }

  drawOrbOverlay(width = this.orbCanvas.clientWidth, height = this.orbCanvas.clientHeight) {
    this.orbContext.clearRect(0, 0, width, height);
    this.lightOrb.draw(this.orbContext, this.resources);
  }

  advancePhase(bounds) {
    const phaseStats = this.phaseController.advance();
    this.enemyController.startPhase(phaseStats, this.player, bounds);
    this.spawnShieldForPhase(phaseStats, bounds);
    this.dialogueController.showNext();
    this.updatePhaseLabel();
  }

  showUpgradeSelection() {
    this.isPaused = true;
    const availableUpgrades = [...UPGRADES];
    for (let index = availableUpgrades.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [availableUpgrades[index], availableUpgrades[swapIndex]] =
        [availableUpgrades[swapIndex], availableUpgrades[index]];
    }
    this.upgradeOptions = availableUpgrades.slice(0, 3);
    this.upgradeCardsElement.textContent = "";

    for (const upgrade of this.upgradeOptions) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "upgrade-card";
      button.dataset.upgrade = upgrade.id;
      const title = document.createElement("h2");
      title.textContent = upgrade.title;
      const description = document.createElement("p");
      description.textContent = upgrade.description;
      button.append(title, description);
      this.upgradeCardsElement.append(button);
    }

    this.upgradeSelectionElement.hidden = false;
    this.upgradeSelectionElement.classList.add("is-visible");
    this.upgradeCardsElement.querySelector("button").focus();
  }

  selectUpgrade(upgradeId) {
    const upgrade = this.upgradeOptions.find((option) => option.id === upgradeId);
    if (!upgrade) {
      throw new Error(`Unknown upgrade selected: "${upgradeId}".`);
    }

    switch (upgrade.id) {
      case "speed":
        this.player.config.speed += 30;
        break;
      case "agility":
        this.player.config.dash.speedMultiplier += 0.5;
        break;
      case "stamina":
        this.player.config.dash.durationSeconds += 0.05;
        break;
      case "lungs":
        this.player.config.dash.cooldownSeconds =
          Math.max(0, this.player.config.dash.cooldownSeconds - 0.15);
        break;
      case "armor":
        this.config.shield.invulnerabilitySeconds += 1;
        break;
      default:
        throw new Error(`No effect is defined for upgrade "${upgrade.id}".`);
    }

    this.upgradeSelectionElement.classList.remove("is-visible");
    this.upgradeSelectionElement.hidden = true;
    this.upgradeOptions = [];
    this.isPaused = false;
    this.advancePhase({
      width: this.canvas.clientWidth,
      height: this.canvas.clientHeight
    });
    this.previousFrameTime = 0;
    this.animationFrameId = window.requestAnimationFrame(this.loop);
  }

  spawnShieldForPhase(phaseStats, bounds) {
    this.shield = null;
    if (phaseStats.phase < this.config.shield.spawnPhase) {
      return;
    }

    const shield = new Shield(0, 0, this.config.shield);
    const position = SpawnController.findSafePosition(
      shield,
      this.player,
      [...this.enemyController.ghosts, this.lightOrb],
      bounds,
      this.config.shield,
      phaseStats.shieldDistance
    );
    shield.x = position.x;
    shield.y = position.y;
    this.shield = shield;
  }

  drawBackground(width, height) {
    const context = this.context;
    const radius = this.config.lightOrb.illuminationRadius;
    const gradient = context.createRadialGradient(
      this.lightOrb.x,
      this.lightOrb.y,
      0,
      this.lightOrb.x,
      this.lightOrb.y,
      radius
    );

    gradient.addColorStop(0, `rgba(0, 0, 0, ${this.config.canvas.darknessCenterAlpha})`);
    gradient.addColorStop(1, `rgba(0, 0, 0, ${this.config.canvas.darknessEdgeAlpha})`);
    context.fillStyle = this.config.canvas.backgroundColor;
    context.fillRect(0, 0, width, height);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    this.backgroundController.draw(context, width, height);

    const glow = context.createRadialGradient(
      this.lightOrb.x,
      this.lightOrb.y,
      0,
      this.lightOrb.x,
      this.lightOrb.y,
      radius
    );
    glow.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    glow.addColorStop(0.38, "rgba(255, 255, 255, 0.03)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.save();
    context.globalCompositeOperation = "screen";
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    context.restore();
  }

  updatePhaseLabel() {
    this.phaseElement.textContent = `Faza ${this.phaseController.currentPhase}`;
  }

  endGame() {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
    }
    this.finalPhaseElement.textContent =
      `Arrite në fazën ${this.phaseController.currentPhase}.`;
    this.gameOverElement.classList.add("is-visible");
    this.gameOverElement.setAttribute("aria-hidden", "false");
  }
}
