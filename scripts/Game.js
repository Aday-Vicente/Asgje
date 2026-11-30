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

export class Game {
  constructor() {
    this.canvas = document.querySelector("#game-canvas");
    this.context = this.canvas.getContext("2d");
    this.phaseElement = document.querySelector("#phase-indicator");
    this.gameOverElement = document.querySelector("#game-over");
    this.finalPhaseElement = document.querySelector("#final-phase");
    this.restartButton = document.querySelector("#restart-button");
    this.resources = new ResourceController();
    this.input = new InputController();
    this.collisionController = new CollisionController();
    this.shield = null;
    this.isRunning = false;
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
  }

  loop(timestamp) {
    if (!this.isRunning) {
      return;
    }

    const deltaSeconds = this.previousFrameTime === 0
      ? 0
      : Math.min((timestamp - this.previousFrameTime) / 1000, 0.05);
    this.previousFrameTime = timestamp;
    this.update(deltaSeconds);
    this.draw(timestamp / 1000);

    if (this.isRunning) {
      this.animationFrameId = window.requestAnimationFrame(this.loop);
    }
  }

  update(deltaSeconds) {
    const bounds = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    this.backgroundController.update(deltaSeconds);
    this.player.update(deltaSeconds, this.input, bounds);
    this.enemyController.update(deltaSeconds, this.player, bounds);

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
      const phaseStats = this.phaseController.advance();
      this.enemyController.startPhase(phaseStats, this.player, bounds);
      this.spawnShieldForPhase(phaseStats, bounds);
      this.dialogueController.showNext();
      this.updatePhaseLabel();
    }
  }

  draw(timeSeconds) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.drawBackground(width, height);
    this.enemyController.draw(this.context, this.resources);
    this.lightOrb.draw(this.context, this.resources);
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
    this.enemyController.drawTargetMarkers(this.context);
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
