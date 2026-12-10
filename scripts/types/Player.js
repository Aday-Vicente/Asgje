import { Character } from "./Character.js";
import {
  drawStunParticles,
  emitStunBurst,
  updateStunParticles
} from "./StunParticles.js";

export class Player extends Character {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.previousX = x;
    this.previousY = y;
    this.config = config;
    this.baseWidth = config.width;
    this.baseHeight = config.height;
    this.originalCollisionRadius = config.collisionRadius;
    this.mushroomScale = 1;
    this.mushroomAvailable = false;
    this.autoReflectCards = 0;
    this.autoReflectCharges = 0;
    this.ghostModeDurationSeconds = 0;
    this.ghostModeRemaining = 0;
    this.ghostModeEndedThisUpdate = false;
    this.ghostPushCooldowns = new Map();
    this.hasNinjaUpgrade = false;
    this.hasChainUpgrade = false;
    this.hasRangeUpgrade = false;
    this.chainCards = 0;
    this.mushroomAnimationElapsed = null;
    this.animationTime = 0;
    this.isWalking = false;
    this.isDashing = false;
    this.dustEmissionTime = 0;
    this.dustParticles = [];
    this.invulnerabilityRemaining = 0;
    this.shieldEffectRemaining = 0;
    this.stunRemaining = 0;
    this.knockbackRemaining = 0;
    this.knockbackVelocityX = 0;
    this.knockbackVelocityY = 0;
    this.stunStarEmissionRemaining = 0;
    this.stunStarParticles = [];
    this.dashRemaining = 0;
    this.dashEndedThisUpdate = false;
    this.dashCooldownRemaining = 0;
    this.dashLockoutRemaining = 0;
    this.dashHitEnemies = new Set();
    this.backflipRemaining = 0;
    this.backflipDuration = config.backflip.durationSeconds;
    this.backflipAnimationElapsed = 0;
    this.backflipAnimationDuration = 0;
    this.isBackflipping = false;
    this.backflipHitEnemies = new Set();
    this.backflipStunCombo = { hitCount: 0, enemies: new Set() };
    this.dashTrail = [];
    this.lastDirectionX = 1;
    this.lastDirectionY = 0;
  }

  get collisionRadius() {
    return this.isBackflipping
      ? this.baseCollisionRadius * this.config.backflip.collisionMultiplier
      : this.baseCollisionRadius;
  }

  set collisionRadius(value) {
    this.baseCollisionRadius = value;
  }

  update(deltaSeconds, input, bounds) {
    this.previousX = this.x;
    this.previousY = this.y;
    this.dashEndedThisUpdate = false;
    this.ghostModeEndedThisUpdate = false;
    this.updateMushroomAnimation(deltaSeconds);
    const ghostModeActive = this.isGhostMode;
    this.ghostModeRemaining = Math.max(0, this.ghostModeRemaining - deltaSeconds);
    for (const [ghost, cooldown] of this.ghostPushCooldowns) {
      const remaining = Math.max(0, cooldown - deltaSeconds);
      if (remaining === 0) {
        this.ghostPushCooldowns.delete(ghost);
      } else {
        this.ghostPushCooldowns.set(ghost, remaining);
      }
    }
    if (ghostModeActive && !this.isGhostMode) {
      this.ghostModeEndedThisUpdate = true;
      this.applySizeScale();
      this.ghostPushCooldowns.clear();
    }
    updateStunParticles(this, deltaSeconds, this.stunRemaining > 0);
    this.stunRemaining = Math.max(0, this.stunRemaining - deltaSeconds);
    this.dashCooldownRemaining = Math.max(0, this.dashCooldownRemaining - deltaSeconds);
    this.dashLockoutRemaining = Math.max(0, this.dashLockoutRemaining - deltaSeconds);
    this.backflipRemaining = Math.max(0, this.backflipRemaining - deltaSeconds);
    if (this.backflipAnimationElapsed < this.backflipAnimationDuration) {
      this.backflipAnimationElapsed = Math.min(
        this.backflipAnimationDuration,
        this.backflipAnimationElapsed + deltaSeconds
      );
    }
    this.isBackflipping = this.backflipRemaining > 0;
    this.invulnerabilityRemaining = Math.max(
      0,
      this.invulnerabilityRemaining - deltaSeconds
    );
    this.updateKnockback(deltaSeconds, bounds);
    this.shieldEffectRemaining = Math.max(
      0,
      this.shieldEffectRemaining - deltaSeconds
    );
    this.dashTrail = this.dashTrail.filter((trail) => {
      trail.remaining = Math.max(0, trail.remaining - deltaSeconds);
      return trail.remaining > 0;
    });
    this.dustParticles = this.dustParticles.filter((particle) => {
      particle.remaining = Math.max(0, particle.remaining - deltaSeconds);
      particle.x += particle.velocityX * deltaSeconds;
      particle.y += particle.velocityY * deltaSeconds;
      return particle.remaining > 0;
    });

    if (this.stunRemaining > 0) {
      input.consumeBackflipRequest();
      input.consumeDashRequest();
      this.isWalking = false;
      this.isDashing = false;
      this.animationTime = 0;
      this.dustEmissionTime = 0;
      return;
    }

    const direction = input.getMovementVector();
    this.isWalking = direction.x !== 0 || direction.y !== 0;

    if (input.consumeBackflipRequest() && this.backflipRemaining === 0 &&
      this.dashLockoutRemaining === 0) {
      this.startBackflip();
    }

    if (this.isWalking) {
      const length = Math.hypot(direction.x, direction.y);
      direction.x /= length;
      direction.y /= length;
      this.lastDirectionX = direction.x;
      this.lastDirectionY = direction.y;
      this.facingLeft = direction.x < 0;
    }

    if (input.consumeDashRequest() && this.dashCooldownRemaining === 0 &&
      this.dashLockoutRemaining === 0 && !this.isBackflipping) {
      this.dashRemaining = this.config.dash.durationSeconds;
      this.dashCooldownRemaining = this.config.dash.cooldownSeconds;
      this.dashHitEnemies.clear();
      if (!this.isWalking) {
        direction.x = this.lastDirectionX;
        direction.y = this.lastDirectionY;
      }
    }

    const isDashing = this.dashRemaining > 0;
    this.isDashing = isDashing;
    const previousX = this.x;
    const previousY = this.y;
    if (isDashing) {
      this.dashRemaining = Math.max(0, this.dashRemaining - deltaSeconds);
      this.dashEndedThisUpdate = this.dashRemaining === 0;
    }

    if (this.isWalking || isDashing) {
      if (!this.isWalking) {
        direction.x = this.lastDirectionX;
        direction.y = this.lastDirectionY;
      }
      const length = Math.hypot(direction.x, direction.y) || 1;
      const speed = this.config.speed * (ghostModeActive ? 2 : 1) *
        (isDashing
          ? this.config.dash.speedMultiplier
          : this.dashLockoutRemaining > 0
            ? this.config.backflip.speedMultiplier
            : 1);
      this.x += (direction.x / length) * speed * deltaSeconds;
      this.y += (direction.y / length) * speed * deltaSeconds;
      this.facingLeft = direction.x < 0;
    }

    this.x = Math.min(bounds.width - this.width / 2, Math.max(this.width / 2, this.x));
    const cooldownBar = this.config.dash.cooldownBar;
    const maxY = Math.max(
      this.height / 2,
      bounds.height - this.height / 2 - cooldownBar.offsetY - cooldownBar.height
    );
    this.y = Math.min(maxY, Math.max(this.height / 2, this.y));

    if (isDashing && (this.x !== previousX || this.y !== previousY)) {
      const { durationSeconds, maxSamples } = this.config.dash.trail;
      const walkingFrame =
        Math.floor(this.animationTime / this.config.animationFrameSeconds) % 2 === 1;
      this.dashTrail.unshift({
        x: previousX,
        y: previousY,
        remaining: durationSeconds,
        facingLeft: this.facingLeft,
        imageKey: this.isWalking && walkingFrame ? "playerWalk" : "playerIdle"
      });
      this.dashTrail.length = Math.min(this.dashTrail.length, maxSamples);
    }

    if (this.isWalking) {
      this.animationTime += deltaSeconds;
    } else {
      this.animationTime = 0;
    }

    if (this.isWalking && !isDashing) {
      this.emitWalkDust(deltaSeconds);
    } else {
      this.dustEmissionTime = 0;
    }
  }

  get isInvulnerable() {
    return this.isGhostMode || this.isDashing || this.isBackflipping ||
      this.invulnerabilityRemaining > 0;
  }

  get isGhostMode() {
    return this.ghostModeRemaining > 0;
  }

  activateGhostMode(durationSeconds) {
    this.ghostModeRemaining = durationSeconds;
    this.ghostPushCooldowns.clear();
    this.applySizeScale();
  }

  activateMushroom() {
    this.mushroomAvailable = true;
    this.mushroomAnimationElapsed = null;
    this.setMushroomScale(2);
  }

  takeMushroomDamage() {
    if (!this.mushroomAvailable) {
      return false;
    }

    this.mushroomAvailable = false;
    this.mushroomAnimationElapsed = 0;
    this.grantInvulnerability(this.config.mushroom.invulnerabilitySeconds);
    this.startBackflip(false);
    return true;
  }

  startBackflip(applyPenalty = true) {
    this.backflipDuration = this.config.backflip.durationSeconds;
    this.backflipRemaining = this.backflipDuration;
    this.backflipAnimationElapsed = 0;
    const animationTurnSeconds = this.config.backflip.animationTurnSeconds;
    this.backflipAnimationDuration =
      Math.ceil(this.backflipDuration / animationTurnSeconds) *
      animationTurnSeconds;
    this.isBackflipping = true;
    this.backflipHitEnemies.clear();
    this.backflipStunCombo = { hitCount: 0, enemies: new Set() };
    this.dashRemaining = 0;

    if (applyPenalty) {
      this.dashLockoutRemaining = this.config.backflip.dashLockoutSeconds;
      this.dashCooldownRemaining = Math.max(
        this.dashCooldownRemaining,
        this.dashLockoutRemaining
      );
    }
  }

  updateMushroomAnimation(deltaSeconds) {
    if (this.mushroomAnimationElapsed === null) {
      return;
    }

    this.mushroomAnimationElapsed = Math.min(
      this.config.mushroom.shrinkDurationSeconds,
      this.mushroomAnimationElapsed + deltaSeconds
    );
    const progress = this.mushroomAnimationElapsed /
      this.config.mushroom.shrinkDurationSeconds;
    this.setMushroomScale(1.5 + 0.5 * Math.cos(Math.PI * 3 * progress));
    if (progress >= 1) {
      this.mushroomAnimationElapsed = null;
    }
  }

  setMushroomScale(scale) {
    this.mushroomScale = scale;
    this.applySizeScale();
  }

  applySizeScale() {
    const scale = this.mushroomScale * (this.isGhostMode ? 3 : 1);
    this.width = this.baseWidth * scale;
    this.height = this.baseHeight * scale;
    this.baseCollisionRadius = this.originalCollisionRadius * scale;
  }

  grantInvulnerability(durationSeconds) {
    this.invulnerabilityRemaining = Math.max(
      this.invulnerabilityRemaining,
      durationSeconds
    );
  }

  grantShieldProtection(durationSeconds) {
    this.grantInvulnerability(durationSeconds);
    this.shieldEffectRemaining = Math.max(this.shieldEffectRemaining, durationSeconds);
  }

  stun(durationSeconds) {
    if (durationSeconds > 0 && this.stunRemaining <= 0) {
      emitStunBurst(this);
    }
    this.stunRemaining = Math.max(this.stunRemaining, durationSeconds);
  }

  applyKnockbackFrom(originX, originY, speedPixelsPerSecond, durationSeconds) {
    let directionX = this.x - originX;
    let directionY = this.y - originY;
    const distance = Math.hypot(directionX, directionY);
    if (distance === 0) {
      directionX = this.facingLeft ? -1 : 1;
      directionY = 0;
    } else {
      directionX /= distance;
      directionY /= distance;
    }

    this.knockbackVelocityX = directionX * speedPixelsPerSecond;
    this.knockbackVelocityY = directionY * speedPixelsPerSecond;
    this.knockbackRemaining = durationSeconds;
  }

  updateKnockback(deltaSeconds, bounds) {
    if (this.knockbackRemaining <= 0) {
      return;
    }

    const travelSeconds = Math.min(deltaSeconds, this.knockbackRemaining);
    this.x += this.knockbackVelocityX * travelSeconds;
    this.y += this.knockbackVelocityY * travelSeconds;
    this.x = Math.min(bounds.width - this.width / 2,
      Math.max(this.width / 2, this.x));
    const cooldownBar = this.config.dash.cooldownBar;
    const maxY = Math.max(
      this.height / 2,
      bounds.height - this.height / 2 - cooldownBar.offsetY - cooldownBar.height
    );
    this.y = Math.min(maxY, Math.max(this.height / 2, this.y));
    this.knockbackRemaining -= travelSeconds;
    if (this.knockbackRemaining === 0) {
      this.knockbackVelocityX = 0;
      this.knockbackVelocityY = 0;
    }
  }

  extendShieldProtection(durationSeconds) {
    this.invulnerabilityRemaining += durationSeconds;
    this.shieldEffectRemaining += durationSeconds;
  }

  registerBackflipStun(ghost, combo = this.backflipStunCombo) {
    if (!ghost.active || combo.enemies.has(ghost)) {
      return;
    }

    combo.hitCount += 1;
    combo.enemies.add(ghost);
    this.extendShieldProtection(this.config.backflip.stunShieldSeconds);
    const stunDuration = combo.hitCount * ghost.config.stunDurationSeconds;
    for (const stunnedGhost of combo.enemies) {
      stunnedGhost.extendStunDuration(stunDuration);
    }
  }

  refillDash() {
    this.dashCooldownRemaining = 0;
  }

  clearBackflipPenalty() {
    this.dashLockoutRemaining = 0;
    this.dashCooldownRemaining = 0;
  }

  draw(context, resources, timeSeconds) {
    const walkingFrame = Math.floor(this.animationTime / this.config.animationFrameSeconds) % 2 === 1;
    const image = this.isWalking && walkingFrame
      ? resources.getImage("playerWalk")
      : resources.getImage("playerIdle");
    const blinkOn = !this.isDashing ||
      Math.floor(timeSeconds / this.config.dash.blinkIntervalSeconds) % 2 === 0;
    this.drawSprite(context, image, {
      flipHorizontal: this.facingLeft,
      alpha: this.isGhostMode ? 0.4 : blinkOn ? 1 : 0,
      scale: this.config.spriteScale,
      rotation: this.backflipAnimationElapsed < this.backflipAnimationDuration
        ? (this.facingLeft ? 1 : -1) * Math.PI * 2 *
          this.backflipAnimationElapsed / this.config.backflip.animationTurnSeconds
        : 0
    });
    if (this.isGhostMode) {
      const remainingSeconds = (Math.ceil(this.ghostModeRemaining * 10) / 10)
        .toFixed(1);
      context.save();
      context.font = "bold 18px sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.lineWidth = 4;
      context.strokeStyle = "#111";
      context.fillStyle = "#fff";
      context.strokeText(`${remainingSeconds}s`, this.x, this.y);
      context.fillText(`${remainingSeconds}s`, this.x, this.y);
      context.restore();
    }
    drawStunParticles(context, this.stunStarParticles);
  }

  drawDashTrail(context, resources) {
    const { durationSeconds, opacity, scale } = this.config.dash.trail;
    if (durationSeconds <= 0) {
      return;
    }

    for (let index = this.dashTrail.length - 1; index >= 0; index -= 1) {
      const trail = this.dashTrail[index];
      context.save();
      context.globalAlpha = opacity * (trail.remaining / durationSeconds);
      context.translate(trail.x, trail.y);
      const spriteScale = scale * this.config.spriteScale;
      context.scale(trail.facingLeft ? -spriteScale : spriteScale, spriteScale);
      context.drawImage(
        resources.getImage(trail.imageKey),
        -this.width / 2,
        -this.height / 2,
        this.width,
        this.height
      );
      context.restore();
    }
  }

  drawDust(context) {
    const { durationSeconds, opacity } = this.config.walkDust;
    for (const particle of this.dustParticles) {
      const progress = particle.remaining / durationSeconds;
      const radius = particle.size * (0.6 + (1 - progress) * 1.3);
      const gradient = context.createRadialGradient(
        particle.x,
        particle.y,
        0,
        particle.x,
        particle.y,
        radius
      );
      gradient.addColorStop(0, `rgba(165, 175, 195, ${opacity * progress})`);
      gradient.addColorStop(1, "rgba(165, 175, 195, 0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  emitWalkDust(deltaSeconds) {
    const config = this.config.walkDust;
    this.dustEmissionTime += deltaSeconds;

    while (this.dustEmissionTime >= config.spawnIntervalSeconds) {
      this.dustEmissionTime -= config.spawnIntervalSeconds;
      if (this.dustParticles.length >= config.maxParticles) {
        continue;
      }

      const sideX = -this.lastDirectionY;
      const sideY = this.lastDirectionX;
      const spread = (Math.random() - 0.5) * config.size;
      const drift = (Math.random() - 0.5) * config.driftSpeed * 1.4;
      this.dustParticles.push({
        x: this.x - this.lastDirectionX * this.width * 0.25 + sideX * spread,
        y: this.y + this.height * 0.36 -
          this.lastDirectionY * this.height * 0.18 + sideY * spread,
        velocityX: -this.lastDirectionX * config.driftSpeed + sideX * drift,
        velocityY: -this.lastDirectionY * config.driftSpeed +
          sideY * drift - config.riseSpeed,
        remaining: config.durationSeconds * (0.75 + Math.random() * 0.25),
        size: config.size * (0.65 + Math.random() * 0.7)
      });
    }
  }

  drawDashCooldownBar(context) {
    const { cooldownBar, cooldownSeconds } = this.config.dash;
    const isLockedOut = this.dashLockoutRemaining > 0;
    const cooldownRemaining = isLockedOut
      ? this.dashLockoutRemaining
      : this.dashCooldownRemaining;
    const cooldownDuration = isLockedOut
      ? this.config.backflip.dashLockoutSeconds
      : cooldownSeconds;
    if (cooldownRemaining <= 0 || cooldownDuration <= 0) {
      return;
    }

    const progress = Math.max(
      0,
      Math.min(1, 1 - cooldownRemaining / cooldownDuration)
    );
    const x = this.x - cooldownBar.width / 2;
    const y = this.y + this.height / 2 + cooldownBar.offsetY;

    context.save();
    context.fillStyle = "#333";
    context.fillRect(x, y, cooldownBar.width, cooldownBar.height);
    context.fillStyle = "#fff";
    context.fillRect(x, y, cooldownBar.width * progress, cooldownBar.height);
    context.strokeStyle = "#000";
    context.lineWidth = 2;
    context.strokeRect(x, y, cooldownBar.width, cooldownBar.height);
    context.restore();
  }

  drawShieldEffect(context, image, config) {
    if (this.shieldEffectRemaining <= 0) {
      return;
    }

    this.drawSprite(context, image, {
      alpha: config.effectOpacity,
      scale: config.effectScale
    });
  }

  drawShieldTimer(context) {
    if (this.shieldEffectRemaining <= 0) {
      return;
    }

    const label = `${this.shieldEffectRemaining.toFixed(1)}s`;
    const x = this.x;
    const y = Math.max(14, this.y - this.height / 2 - 8);

    context.save();
    context.font = "bold 14px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "bottom";
    context.lineWidth = 3;
    context.strokeStyle = "#111";
    context.fillStyle = "#fff";
    context.strokeText(label, x, y);
    context.fillText(label, x, y);
    context.restore();
  }
}
