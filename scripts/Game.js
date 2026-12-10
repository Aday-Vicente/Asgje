import { CollisionController } from "./controllers/CollisionController.js";
import { BackgroundController } from "./controllers/BackgroundController.js";
import { BossLaserController } from "./controllers/BossLaserController.js";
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
  { id: "stamina", title: "Qëndrueshmëria", description: [
    "+0,15 al multiplicador de velocidad del dash",
    "+0,05 segundos a la duración del dash"
  ], special: true },
  { id: "lungs", title: "Mushkëritë", description: "-0,2 segundos al tiempo de recarga del dash" },
  { id: "armor", title: "Armatura", description: "+0,25 segundos de duración del escudo" },
  { id: "acrobat", title: "Akrobati", description: [
    "+0,2 segundos a la duración del parry",
    "Reflecta automáticamente +1 proyectil sin penalización"
  ] },
  { id: "punishment", title: "Ndëshkimi", description: [
    "+2 de empuje a los enemigos",
    "+0,75 al multiplicador de colisión de la voltereta"
  ] },
  { id: "recovery", title: "Rimëkëmbja", description: "-1 segundo al tiempo de espera para volver a hacer parry" },
  { id: "satisfaction", title: "Kënaqësia", description: "+0,2 al escudo por cada enemigo aturdido con el parry" },
  { id: "sacrifice", title: "Mbreti Barkëmadh", description: "-30% de velocidad del jefe", special: true },
  { id: "ninja", title: "Ninja", description: [
    "+0,4 segundos de escudo al terminar de dashear",
    "+1 segundos al tiempo de recarga del dash",
    "Aturde a cada enemigo atravesado durante 0,5 segundos"
  ], special: true },
  { id: "range", title: "Shtrirja", description: [
    "+10 al radio de colisión del orbe de luz y del escudo",
    "La onda de llegada te empuja con la mitad de fuerza y te aturde durante 0,5 segundos"
  ] },
  { id: "mushroom", title: "Kërpudha", description: [
    "Duplica el tamaño del jugador",
    "Al recibir un golpe, se encoge y activa un parry automático sin penalización"
  ] },
  { id: "phantom", title: "Fantazma", description: [
    "Al empezar cada fase, entras en modo fantasmal durante +2 segundos",
    "Empuja y aturde a los enemigos que toca"
  ] },
  { id: "chain", title: "I Zinxhiruar", description: [
    "En cada fase, pulsa E para encadenar a cada enemigo",
    "Después de 0,5 segundos, todos los enemigos son atraídos rápidamente hacia ti",
    "-0,2 segundos de escudo por cada enemigo aturdido con la voltereta"
  ], special: true }
];

export class Game {
  constructor() {
    this.canvas = document.querySelector("#game-canvas");
    this.context = this.canvas.getContext("2d");
    this.orbCanvas = document.querySelector("#orb-canvas");
    this.orbContext = this.orbCanvas.getContext("2d");
    this.darknessTexture = null;
    this.glowTexture = null;
    this.phaseElement = document.querySelector("#phase-indicator");
    this.bossTimerElement = document.querySelector("#boss-timer");
    this.upgradeSelectionElement = document.querySelector("#upgrade-selection");
    this.upgradeCardsElement = document.querySelector("#upgrade-cards");
    this.gameOverElement = document.querySelector("#game-over");
    this.finalPhaseElement = document.querySelector("#final-phase");
    this.restartButton = document.querySelector("#restart-button");
    this.resources = new ResourceController();
    this.input = new InputController();
    this.collisionController = new CollisionController();
    this.shield = null;
    this.bossSpeedMultiplier = 1;
    this.bossChallengeActive = false;
    this.bossWaitRemaining = 0;
    this.hitPauseRemaining = 0;
    this.isRunning = false;
    this.isPaused = false;
    this.upgradeOptions = [];
    this.chainUsesRemaining = 0;
    this.chainLineRemaining = 0;
    this.chainLineGhosts = [];
    this.ghostModeExplosion = null;
    this.previousFrameTime = 0;
    this.animationFrameId = null;
    this.handleResize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
  }

  async start() {
    await this.resources.load();
    this.config = this.resources.getData("gameConfig");
    this.bossLaserController = new BossLaserController(this.config.boss);
    this.createLightingTextures();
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
      this.config.shield,
      this.config.boss
    );
    this.lightOrb = new LightOrb(0, 0, this.config.lightOrb);
    const initialPhaseStats = this.phaseController.getStats();
    const bounds = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    this.lightOrb.x = this.player.x;
    this.lightOrb.y = this.player.y;
    this.lightOrb.relocate(this.player, [], bounds, this.getLightOrbMoveDuration(1), false);
    this.enemyController = new EnemyController(this.config);
    this.beginPhase(initialPhaseStats, bounds);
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
    const pixelRatio = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const orbWidth = this.config?.lightOrb.width ?? 65;
    const orbHeight = this.config?.lightOrb.height ?? 65;
    this.orbCanvas.width = Math.round(orbWidth * pixelRatio);
    this.orbCanvas.height = Math.round(orbHeight * pixelRatio);
    this.orbCanvas.style.width = `${orbWidth}px`;
    this.orbCanvas.style.height = `${orbHeight}px`;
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
      this.drawOrbOverlay();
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
    if (this.hitPauseRemaining > 0) {
      const pauseDeltaSeconds = Math.min(deltaSeconds, this.hitPauseRemaining);
      this.hitPauseRemaining = Math.max(0, this.hitPauseRemaining - deltaSeconds);
      this.player.updateMushroomAnimation(pauseDeltaSeconds);
      return;
    }

    const bounds = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    this.backgroundController.update(deltaSeconds);
    this.updateGhostModeExplosion(deltaSeconds);
    this.updateBossChallenge(deltaSeconds, bounds);
    this.player.update(deltaSeconds, this.input, bounds);
    this.enemyController.update(deltaSeconds, this.player, bounds);
    if (this.player.ghostModeEndedThisUpdate) {
      this.createGhostModeExplosion();
    }
    this.updateChainAbility(deltaSeconds);
    this.shield?.update(deltaSeconds);
    this.collisionController.resolveEnemyCollisions(this.enemyController.ghosts, bounds);
    this.reflectBulletsDuringBackflip();
    this.hitEnemiesDuringBackflip();
    this.hitEnemiesDuringGhostMode();
    this.updateNinjaDashEffects();

    if (this.bossChallengeActive &&
      this.bossLaserController.hasNewPlayerCollision(this.player, bounds) &&
      !this.player.isInvulnerable &&
      this.player.stunRemaining <= 0) {
      this.player.stun(this.config.boss.laserStunSeconds);
    }

    if (this.shield &&
      this.collisionController.hasCircleCollision(this.player, this.shield)) {
      this.player.grantShieldProtection(this.config.shield.invulnerabilitySeconds);
      this.shield = null;
    }

    if (this.lightOrb.active && !this.lightOrb.isMoving &&
      !this.lightOrb.isExploding &&
      this.collisionController.hasCircleCollision(this.player, this.lightOrb)) {
      const completedPhase = this.phaseController.currentPhase;
      if (this.bossChallengeActive) {
        this.bossChallengeActive = false;
        this.bossLaserController.clear();
        this.bossTimerElement.hidden = true;
      }
      this.player.clearBackflipPenalty();
      this.player.grantInvulnerability(this.config.lightOrb.touchInvulnerabilitySeconds);
      this.advancePhase(bounds);
      if (this.lightOrb.active) {
        const blockers = this.shield
          ? [...this.enemyController.ghosts, this.shield]
          : this.enemyController.ghosts;
        this.lightOrb.relocate(
          this.player,
          blockers,
          bounds,
          this.getLightOrbMoveDuration(this.phaseController.currentPhase),
          true,
          this.phaseController.currentPhase >=
            this.config.lightOrb.arrivalWave.startPhase
        );
      }
      if (completedPhase % 5 === 0) {
        this.showUpgradeSelection();
        return;
      }
    }

    if (this.collisionController.playerHit(
      this.player,
      this.enemyController.ghosts,
      this.enemyController.bullets
    )) {
      if (this.player.takeMushroomDamage()) {
        this.hitPauseRemaining = this.config.player.mushroom.hitPauseSeconds;
        return;
      }
      this.endGame();
      return;
    }

    if (this.lightOrb.active) {
      this.lightOrb.update(deltaSeconds);
      this.lightOrb.updateArrivalWave(deltaSeconds);
      if (this.lightOrb.hasArrivalWaveHit(this.player)) {
        const waveConfig = this.config.lightOrb.arrivalWave;
        const rangeUpgrade = waveConfig.rangeUpgrade;
        const knockbackMultiplier = this.player.hasRangeUpgrade
          ? rangeUpgrade.knockbackMultiplier
          : 1;
        const stunSeconds = this.player.hasRangeUpgrade
          ? rangeUpgrade.stunSeconds
          : waveConfig.stunSeconds;
        this.player.applyKnockbackFrom(
          this.lightOrb.arrivalWave.x,
          this.lightOrb.arrivalWave.y,
          waveConfig.knockbackSpeedPixelsPerSecond * knockbackMultiplier,
          waveConfig.knockbackDurationSeconds
        );
        this.player.stun(stunSeconds);
      }
      this.lightOrb.finishArrivalWaveUpdate();
    }
  }

  draw(timeSeconds) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.drawBackground(width, height);
    if (this.bossChallengeActive) {
      this.bossLaserController.draw(this.context, { width, height });
    }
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
    this.player.drawShieldTimer(this.context);
    this.player.drawDashCooldownBar(this.context);
    this.enemyController.drawBullets(this.context, this.resources);
    this.enemyController.drawGhosts(this.context, this.resources);
    this.enemyController.drawTargetMarkers(this.context);
    this.drawChainLines();
    this.drawGhostModeExplosion();
    if (this.lightOrb.active) {
      this.lightOrb.drawMovementEffects(this.context);
    }
    this.drawOrbOverlay();
  }

  drawOrbOverlay() {
    const { width, height, x, y } = this.lightOrb;
    const left = x - width / 2;
    const top = y - height / 2;
    this.orbContext.clearRect(0, 0, width, height);
    this.orbCanvas.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    this.orbContext.save();
    this.orbContext.translate(-left, -top);
    this.lightOrb.draw(this.orbContext, this.resources);
    this.orbContext.restore();
  }

  updateGhostModeExplosion(deltaSeconds) {
    if (!this.ghostModeExplosion) {
      return;
    }

    this.ghostModeExplosion.age += deltaSeconds;
    if (this.ghostModeExplosion.age >=
      this.config.ghost.modeEndExplosion.durationSeconds) {
      this.ghostModeExplosion = null;
    }
  }

  createGhostModeExplosion() {
    const explosionConfig = this.config.ghost.modeEndExplosion;
    const knockbackPower = this.player.config.backflip.knockbackPower *
      this.config.ghost.knockbackSpeedPixelsPerSecond;
    this.ghostModeExplosion = {
      x: this.player.x,
      y: this.player.y,
      age: 0
    };
    this.player.grantInvulnerability(explosionConfig.invulnerabilitySeconds);

    for (const ghost of this.enemyController.ghosts) {
      if (!ghost.active || !ghost.isSpawned) {
        continue;
      }

      let directionX = ghost.x - this.player.x;
      let directionY = ghost.y - this.player.y;
      const distance = Math.hypot(directionX, directionY);
      if (distance > explosionConfig.radius + ghost.collisionRadius) {
        continue;
      }
      if (distance === 0) {
        directionX = this.player.facingLeft ? -1 : 1;
        directionY = 0;
      } else {
        directionX /= distance;
        directionY /= distance;
      }

      const minimumDistance = this.player.collisionRadius + ghost.collisionRadius;
      if (distance < minimumDistance) {
        const separationDistance = minimumDistance - distance;
        ghost.x += directionX * separationDistance;
        ghost.y += directionY * separationDistance;
      }

      ghost.applyKnockback(
        directionX,
        directionY,
        this.player.config.backflip.knockbackPower,
        this.config.ghost.knockbackSpeedPixelsPerSecond,
        0
      );
    }

    for (const bullet of this.enemyController.bullets) {
      if (!bullet.active) {
        continue;
      }

      let directionX = bullet.x - this.player.x;
      let directionY = bullet.y - this.player.y;
      const distance = Math.hypot(directionX, directionY);
      if (distance > explosionConfig.radius + bullet.collisionRadius) {
        continue;
      }
      if (distance === 0) {
        directionX = this.player.facingLeft ? -1 : 1;
        directionY = 0;
      } else {
        directionX /= distance;
        directionY /= distance;
      }

      bullet.applyKnockback(directionX, directionY, knockbackPower);
    }
  }

  drawGhostModeExplosion() {
    if (!this.ghostModeExplosion) {
      return;
    }

    const { radius, durationSeconds } = this.config.ghost.modeEndExplosion;
    const progress = this.ghostModeExplosion.age / durationSeconds;
    const currentRadius = Math.max(1, radius * progress);
    const context = this.context;
    context.save();
    context.globalAlpha = 1 - progress;
    const glow = context.createRadialGradient(
      this.ghostModeExplosion.x,
      this.ghostModeExplosion.y,
      0,
      this.ghostModeExplosion.x,
      this.ghostModeExplosion.y,
      currentRadius
    );
    glow.addColorStop(0, "rgba(255, 255, 255, 0.3)");
    glow.addColorStop(0.7, "rgba(255, 255, 255, 0.16)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(
      this.ghostModeExplosion.x,
      this.ghostModeExplosion.y,
      currentRadius,
      0,
      Math.PI * 2
    );
    context.fill();
    context.strokeStyle = "#ffffff";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(
      this.ghostModeExplosion.x,
      this.ghostModeExplosion.y,
      currentRadius,
      0,
      Math.PI * 2
    );
    context.stroke();
    context.restore();
  }

  reflectBulletsDuringBackflip() {
    for (const bullet of this.enemyController.bullets) {
      if (!bullet.active || bullet.isReflected ||
        !this.collisionController.hasSweptCircleCollision(bullet, this.player)) {
        continue;
      }

      if (!this.player.isBackflipping && !this.player.isInvulnerable &&
        this.player.autoReflectCharges > 0) {
        this.player.autoReflectCharges -= 1;
        this.player.startBackflip(false);
      }

      if (this.player.isBackflipping) {
        bullet.reflect(this.player);
      }
    }
  }

  hitEnemiesDuringGhostMode() {
    if (!this.player.isGhostMode) {
      return;
    }

    for (const ghost of this.enemyController.ghosts) {
      if (!ghost.active || !ghost.isSpawned ||
        (this.player.ghostPushCooldowns.get(ghost) ?? 0) > 0 ||
        !this.collisionController.hasCircleCollision(this.player, ghost)) {
        continue;
      }

      let directionX = ghost.x - this.player.x;
      let directionY = ghost.y - this.player.y;
      const distance = Math.hypot(directionX, directionY);
      if (distance === 0) {
        directionX = this.player.facingLeft ? -1 : 1;
        directionY = 0;
      } else {
        directionX /= distance;
        directionY /= distance;
      }

      ghost.applyKnockback(
        directionX,
        directionY,
        this.player.config.backflip.knockbackPower,
        this.config.ghost.knockbackSpeedPixelsPerSecond,
        0.5
      );
      this.player.ghostPushCooldowns.set(ghost, 0.1);
    }
  }

  hitEnemiesDuringBackflip() {
    if (!this.player.isBackflipping) {
      return;
    }

    for (const ghost of this.enemyController.ghosts) {
      if (!ghost.active || !ghost.isSpawned ||
        this.player.backflipHitEnemies.has(ghost) ||
        !this.collisionController.hasCircleCollision(this.player, ghost)) {
        continue;
      }

      let directionX = ghost.x - this.player.x;
      let directionY = ghost.y - this.player.y;
      const distance = Math.hypot(directionX, directionY);
      if (distance === 0) {
        directionX = this.player.facingLeft ? -1 : 1;
        directionY = 0;
      } else {
        directionX /= distance;
        directionY /= distance;
      }

      ghost.applyKnockback(
        directionX,
        directionY,
        this.player.config.backflip.knockbackPower,
        this.config.ghost.knockbackSpeedPixelsPerSecond
      );
      this.player.registerBackflipStun(ghost);
      this.player.backflipHitEnemies.add(ghost);
    }
  }

  updateNinjaDashEffects() {
    if (this.player.hasNinjaUpgrade && this.player.isDashing) {
      for (const ghost of this.enemyController.ghosts) {
        if (ghost.active && ghost.isSpawned &&
          this.collisionController.hasSweptCircleCollision(this.player, ghost)) {
          if (!this.player.dashHitEnemies.has(ghost)) {
            ghost.extendStunDuration(0.25);
            this.player.dashHitEnemies.add(ghost);
            this.player.dashRemaining +=
              this.player.config.dash.ninjaDurationPerEnemySeconds;
            this.player.dashEndedThisUpdate = false;
          }
        }
      }
    }

    if (!this.player.dashEndedThisUpdate) {
      return;
    }

    const shieldDurationSeconds = this.player.config.dash.shieldDurationSeconds;
    if (shieldDurationSeconds > 0) {
      this.player.extendShieldProtection(shieldDurationSeconds);
    }
  }

  updateChainAbility(deltaSeconds) {
    if (this.player.hasChainUpgrade &&
      (this.player.isGhostMode || this.chainUsesRemaining > 0) &&
      this.input.consumeChainRequest()) {
      if (!this.player.isGhostMode) {
        this.chainUsesRemaining -= 1;
      }
      for (const ghost of this.enemyController.ghosts) {
        ghost.releaseChainAttraction();
      }
      this.chainLineGhosts = this.enemyController.ghosts.filter((ghost) =>
        ghost.active && ghost.isSpawned
      );
      for (const ghost of this.chainLineGhosts) {
        ghost.isChainCanceled = false;
      }
      this.chainLineRemaining = this.config.chain.lineDelaySeconds;
    } else if (this.player.hasChainUpgrade) {
      this.input.consumeChainRequest();
    }

    if (this.chainLineRemaining > 0) {
      this.chainLineRemaining = Math.max(0,
        this.chainLineRemaining - deltaSeconds);
      if (this.chainLineRemaining === 0) {
        let hasChainTarget = false;
        for (const ghost of this.chainLineGhosts) {
          ghost.isApproachingSpawnTarget = false;
          if (!ghost.isChainCanceled && ghost.active && ghost.isSpawned) {
            hasChainTarget = true;
            ghost.isChainPulled = true;
            ghost.chainStartX = ghost.x;
            ghost.chainStartY = ghost.y;
            ghost.chainElapsedSeconds = 0;
            ghost.chainContactRemainingSeconds = 0;
          }
        }
        if (hasChainTarget) {
          const shieldSeconds = this.config.chain.shieldSecondsPerStack *
            this.player.chainCards;
          this.player.extendShieldProtection(shieldSeconds);
        }
      }
    }

    if (this.chainLineGhosts.length > 0 &&
      this.chainLineRemaining === 0) {
      const pullDuration = this.config.chain.pullDurationSeconds;
      for (const ghost of this.chainLineGhosts) {
        if (!ghost.active || !ghost.isSpawned || !ghost.isChainPulled) {
          continue;
        }

        ghost.previousX = ghost.x;
        ghost.previousY = ghost.y;
        if (ghost.chainContactRemainingSeconds > 0) {
          ghost.x = this.player.x;
          ghost.y = this.player.y;
          ghost.chainContactRemainingSeconds = Math.max(
            0,
            ghost.chainContactRemainingSeconds - deltaSeconds
          );
          if (ghost.chainContactRemainingSeconds === 0) {
            ghost.releaseChainAttraction();
          }
          continue;
        }

        ghost.chainElapsedSeconds = Math.min(
          pullDuration,
          ghost.chainElapsedSeconds + deltaSeconds
        );
        const progress = pullDuration > 0
          ? Math.min(1, ghost.chainElapsedSeconds / pullDuration)
          : 1;
        const easeProgress = progress * progress * (3 - 2 * progress);
        ghost.x = ghost.chainStartX +
          (this.player.x - ghost.chainStartX) * easeProgress;
        ghost.y = ghost.chainStartY +
          (this.player.y - ghost.chainStartY) * easeProgress;

        if (progress >= 1) {
          ghost.x = this.player.x;
          ghost.y = this.player.y;
          ghost.chainContactRemainingSeconds = 0.25;
        }
      }

      if (this.chainLineGhosts.every((ghost) =>
        !ghost.isChainPulled || !ghost.active || !ghost.isSpawned)) {
        this.chainLineGhosts = [];
      }
    }
  }

  drawChainLines() {
    if (this.chainLineRemaining <= 0) {
      return;
    }

    this.context.save();
    this.context.strokeStyle = "#fff";
    this.context.lineWidth = 2;
    this.context.shadowBlur = 8;
    this.context.shadowColor = "#fff";
    for (const ghost of this.chainLineGhosts) {
      if (!ghost.active || !ghost.isSpawned) {
        continue;
      }
      this.context.beginPath();
      this.context.moveTo(this.player.x, this.player.y);
      this.context.lineTo(ghost.x, ghost.y);
      this.context.stroke();
    }
    this.context.restore();
  }

  advancePhase(bounds) {
    const phaseStats = this.phaseController.advance();
    this.beginPhase(phaseStats, bounds);
    this.spawnShieldForPhase(phaseStats, bounds);
    this.dialogueController.showNext();
    this.updatePhaseLabel();
  }

  getLightOrbMoveDuration(phase) {
    return this.config.lightOrb.moveDurationSeconds +
      Math.max(0, phase - 2) *
        this.config.lightOrb.moveDurationIncreasePerPhaseSeconds;
  }

  beginPhase(phaseStats, bounds) {
    this.player.autoReflectCharges = this.player.autoReflectCards;
    this.chainUsesRemaining = this.player.chainCards;
    this.chainLineRemaining = 0;
    this.chainLineGhosts = [];
    this.player.activateGhostMode(this.player.ghostModeDurationSeconds);
    let adjustedStats = { ...phaseStats };
    if (phaseStats.isBoss) {
      adjustedStats.bossSpeedMultiplier = this.bossSpeedMultiplier;
    }
    this.enemyController.startPhase(adjustedStats, this.player, bounds);
    this.bossLaserController.clear();
    this.bossChallengeActive = phaseStats.isBoss;
    const bossNumber = phaseStats.phase / this.config.boss.phaseInterval;
    this.bossWaitRemaining = phaseStats.isBoss
      ? this.config.boss.lightOrbDelaySeconds +
        (bossNumber - 1) * this.config.boss.lightOrbDelayIncreasePerBossSeconds
      : 0;

    if (phaseStats.isBoss) {
      this.lightOrb.active = false;
      this.lightOrb.cancelMovement();
      this.bossLaserController.start();
      this.bossTimerElement.hidden = false;
      this.updateBossTimer();
      return;
    }

    this.lightOrb.active = true;
    this.bossTimerElement.hidden = true;
  }

  updateBossChallenge(deltaSeconds, bounds) {
    if (!this.bossChallengeActive) {
      return;
    }

    this.bossLaserController.update(deltaSeconds, bounds, this.player);
    if (this.bossWaitRemaining <= 0) {
      return;
    }

    if (this.bossWaitRemaining <= deltaSeconds + Number.EPSILON) {
      this.bossWaitRemaining = 0;
    } else {
      this.bossWaitRemaining -= deltaSeconds;
    }

    if (this.bossWaitRemaining > 0) {
      this.updateBossTimer();
      return;
    }

    const position = this.lightOrb.findDestination(
      this.player,
      this.enemyController.ghosts,
      bounds
    );
    this.lightOrb.x = position.x;
    this.lightOrb.y = position.y;
    this.lightOrb.active = true;
    this.bossLaserController.stopSpawning();
    this.bossTimerElement.hidden = true;
  }

  updateBossTimer() {
    this.bossTimerElement.textContent =
      `Llamba shfaqet pas: ${Math.ceil(this.bossWaitRemaining)}s`;
  }

  showUpgradeSelection() {
    this.isPaused = true;
    const availableUpgrades = UPGRADES.filter((upgrade) =>
      (upgrade.id !== "mushroom" || !this.player.mushroomAvailable) &&
      (upgrade.id !== "lungs" || !this.player.hasNinjaUpgrade)
    );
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
      if (upgrade.special) {
        button.classList.add("is-special");
      }
      button.dataset.upgrade = upgrade.id;
      const title = document.createElement("h2");
      title.textContent = upgrade.title;
      const descriptions = Array.isArray(upgrade.description)
        ? upgrade.description
        : [upgrade.description];
      button.append(title);
      for (const descriptionText of descriptions) {
        const description = document.createElement("p");
        description.textContent = descriptionText;
        button.append(description);
      }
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
      case "stamina":
        this.player.config.dash.speedMultiplier += 0.15;
        this.player.config.dash.durationSeconds += 0.05;
        break;
      case "lungs":
        this.player.config.dash.cooldownSeconds =
          Math.max(0, this.player.config.dash.cooldownSeconds - 0.2);
        break;
      case "armor":
        this.config.shield.invulnerabilitySeconds += 0.25;
        break;
      case "acrobat":
        this.player.config.backflip.durationSeconds += 0.2;
        this.player.autoReflectCards += 1;
        this.player.autoReflectCharges = this.player.autoReflectCards;
        break;
      case "punishment":
        this.player.config.backflip.knockbackPower += 2;
        this.player.config.backflip.collisionMultiplier += 0.75;
        break;
      case "recovery":
        this.player.config.backflip.dashLockoutSeconds =
          Math.max(0, this.player.config.backflip.dashLockoutSeconds - 1);
        this.player.dashLockoutRemaining =
          Math.max(0, this.player.dashLockoutRemaining - 1);
        this.player.dashCooldownRemaining =
          Math.max(0, this.player.dashCooldownRemaining - 1);
        break;
      case "satisfaction":
        this.player.config.backflip.stunShieldSeconds += 0.2;
        break;
      case "sacrifice":
        this.bossSpeedMultiplier *= 0.7;
        break;
      case "mushroom":
        this.player.activateMushroom();
        break;
      case "phantom":
        this.player.ghostModeDurationSeconds += 2;
        this.player.activateGhostMode(this.player.ghostModeDurationSeconds);
        break;
      case "ninja":
        this.player.hasNinjaUpgrade = true;
        this.player.config.dash.cooldownSeconds += 1;
        this.player.config.dash.shieldDurationSeconds += 0.4;
        break;
      case "chain":
        this.player.hasChainUpgrade = true;
        this.player.chainCards += 1;
        this.chainUsesRemaining = this.player.chainCards;
        this.player.config.backflip.stunShieldSeconds = Math.max(
          0,
          this.player.config.backflip.stunShieldSeconds - 0.2
        );
        break;
      case "range":
        this.player.hasRangeUpgrade = true;
        this.config.lightOrb.collisionRadius += 10;
        this.lightOrb.collisionRadius += 10;
        this.config.shield.collisionRadius += 10;
        if (this.shield) {
          this.shield.collisionRadius += 10;
        }
        break;
      default:
        throw new Error(`No effect is defined for upgrade "${upgrade.id}".`);
    }

    this.upgradeSelectionElement.classList.remove("is-visible");
    this.upgradeSelectionElement.hidden = true;
    this.upgradeOptions = [];
    this.isPaused = false;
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
    context.fillStyle = this.config.canvas.backgroundColor;
    context.fillRect(0, 0, width, height);
    context.fillStyle =
      `rgba(0, 0, 0, ${this.config.canvas.darknessEdgeAlpha})`;
    context.fillRect(0, 0, width, height);
    if (this.lightOrb.active) {
      context.save();
      context.globalCompositeOperation = "lighter";
      context.drawImage(
        this.darknessTexture,
        this.lightOrb.x - radius,
        this.lightOrb.y - radius,
        radius * 2,
        radius * 2
      );
      context.restore();
    }
    this.backgroundController.draw(context, width, height);

    if (this.lightOrb.active) {
      context.save();
      context.globalCompositeOperation = "screen";
      context.drawImage(
        this.glowTexture,
        this.lightOrb.x - radius,
        this.lightOrb.y - radius,
        radius * 2,
        radius * 2
      );
      context.restore();
    }
  }

  createLightingTextures() {
    const textureSize = 512;
    const radius = textureSize / 2;
    const createTexture = (stops) => {
      const canvas = document.createElement("canvas");
      canvas.width = textureSize;
      canvas.height = textureSize;
      const context = canvas.getContext("2d");
      const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
      for (const [position, color] of stops) {
        gradient.addColorStop(position, color);
      }
      context.fillStyle = gradient;
      context.fillRect(0, 0, textureSize, textureSize);
      return canvas;
    };

    this.darknessTexture = document.createElement("canvas");
    this.darknessTexture.width = textureSize;
    this.darknessTexture.height = textureSize;
    const darknessContext = this.darknessTexture.getContext("2d");
    darknessContext.fillStyle = this.config.canvas.backgroundColor;
    darknessContext.fillRect(0, 0, textureSize, textureSize);
    const darknessCutout = darknessContext.createRadialGradient(
      radius, radius, 0, radius, radius, radius
    );
    const darknessDifference = this.config.canvas.darknessEdgeAlpha -
      this.config.canvas.darknessCenterAlpha;
    darknessCutout.addColorStop(0, `rgba(0, 0, 0, ${darknessDifference})`);
    darknessCutout.addColorStop(1, "rgba(0, 0, 0, 0)");
    darknessContext.globalCompositeOperation = "destination-in";
    darknessContext.fillStyle = darknessCutout;
    darknessContext.fillRect(0, 0, textureSize, textureSize);
    this.glowTexture = createTexture([
      [0, "rgba(255, 255, 255, 0.08)"],
      [0.38, "rgba(255, 255, 255, 0.03)"],
      [1, "rgba(255, 255, 255, 0)"]
    ]);
  }

  updatePhaseLabel() {
    const phase = this.phaseController.currentPhase;
    const isBoss = phase % this.config.boss.phaseInterval === 0;
    this.phaseElement.textContent = `Faza ${phase}${isBoss ? " · BOSI" : ""}`;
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
