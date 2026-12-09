import { Character } from "./Character.js";
import {
  drawStunParticles,
  emitStunBurst,
  updateStunParticles
} from "./StunParticles.js";

export class Ghost extends Character {
  constructor(x, y, config, spawnDelaySeconds = 0) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.previousX = x;
    this.previousY = y;
    this.config = config;
    this.shotTimer = 0;
    this.spawnDelayRemaining = spawnDelaySeconds;
    this.isSpawned = false;
    this.active = false;
    this.spawnTargetX = null;
    this.spawnTargetY = null;
    this.isApproachingSpawnTarget = false;
    this.knockbackVelocityX = 0;
    this.knockbackVelocityY = 0;
    this.stunRemaining = 0;
    this.stunStarEmissionRemaining = 0;
    this.stunStarParticles = [];
    this.isChainPulled = false;
    this.isChainCanceled = false;
    this.chainStartX = 0;
    this.chainStartY = 0;
    this.chainElapsedSeconds = 0;
    this.chainContactRemainingSeconds = 0;
  }

  updateSpawn(deltaSeconds, player) {
    if (this.isSpawned) {
      return deltaSeconds;
    }

    if (this.spawnDelayRemaining > deltaSeconds + Number.EPSILON) {
      this.spawnDelayRemaining -= deltaSeconds;
      return 0;
    }

    const activeDelta = Math.max(0, deltaSeconds - this.spawnDelayRemaining);
    this.spawnDelayRemaining = 0;
    this.isSpawned = true;
    this.active = true;
    this.setSpawnTarget(player.x, player.y);
    return activeDelta;
  }

  setSpawnTarget(x, y) {
    this.spawnTargetX = x;
    this.spawnTargetY = y;
    this.isApproachingSpawnTarget = true;
  }

  updateMovement(player, followSpeed, deltaSeconds) {
    this.previousX = this.x;
    this.previousY = this.y;
    this.updateStunStarParticles(deltaSeconds);
    if (this.isChainPulled) {
      return;
    }
    if (this.stunRemaining > 0) {
      this.stunRemaining = Math.max(0, this.stunRemaining - deltaSeconds);
      this.x += this.knockbackVelocityX * deltaSeconds;
      this.y += this.knockbackVelocityY * deltaSeconds;
      const damping = Math.max(0, 1 - deltaSeconds / this.config.knockbackDurationSeconds);
      this.knockbackVelocityX *= damping;
      this.knockbackVelocityY *= damping;
      return;
    }

    if (this.isApproachingSpawnTarget) {
      const targetDistance = Math.hypot(
        this.spawnTargetX - this.x,
        this.spawnTargetY - this.y
      );

      if (targetDistance <= this.config.spawnTargetArrivalRadius) {
        this.isApproachingSpawnTarget = false;
      } else {
        this.moveToward(
          this.spawnTargetX,
          this.spawnTargetY,
          followSpeed * this.config.spawnTargetSpeedMultiplier,
          deltaSeconds
        );
        if (Math.hypot(this.spawnTargetX - this.x, this.spawnTargetY - this.y) <=
          this.config.spawnTargetArrivalRadius) {
          this.isApproachingSpawnTarget = false;
        }
      }
    } else {
      this.moveToward(player.x, player.y, followSpeed, deltaSeconds);
    }

    this.x += this.knockbackVelocityX * deltaSeconds;
    this.y += this.knockbackVelocityY * deltaSeconds;
    const damping = Math.max(0, 1 - deltaSeconds / this.config.knockbackDurationSeconds);
    this.knockbackVelocityX *= damping;
    this.knockbackVelocityY *= damping;
  }

  cancelChainAttraction() {
    this.isChainPulled = false;
    this.isChainCanceled = true;
    this.chainContactRemainingSeconds = 0;
  }

  releaseChainAttraction() {
    this.isChainPulled = false;
    this.chainElapsedSeconds = 0;
    this.chainContactRemainingSeconds = 0;
  }

  applyKnockback(directionX, directionY, power, speedPixelsPerSecond,
    stunDurationSeconds = this.config.stunDurationSeconds) {
    this.cancelChainAttraction();
    this.knockbackVelocityX += directionX * power * speedPixelsPerSecond;
    this.knockbackVelocityY += directionY * power * speedPixelsPerSecond;
    this.extendStunDuration(stunDurationSeconds);
  }

  extendStunDuration(durationSeconds) {
    if (durationSeconds > 0) {
      this.cancelChainAttraction();
    }
    if (durationSeconds > 0 && this.stunRemaining <= 0) {
      emitStunBurst(this);
    }
    this.stunRemaining = Math.max(this.stunRemaining, durationSeconds);
  }

  updateStunStarParticles(deltaSeconds) {
    updateStunParticles(this, deltaSeconds, this.stunRemaining > 0);
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("ghost"), {
      flipHorizontal: this.facingLeft
    });
    this.drawStunStarParticles(context);
  }

  drawStunStarParticles(context) {
    drawStunParticles(context, this.stunStarParticles);
  }

  drawTargetMarker(context) {
    if (!this.isSpawned || !this.isApproachingSpawnTarget) {
      return;
    }

    const halfSize = this.config.targetMarkerSize / 2;
    const drawCross = () => {
      context.beginPath();
      context.moveTo(this.spawnTargetX - halfSize, this.spawnTargetY - halfSize);
      context.lineTo(this.spawnTargetX + halfSize, this.spawnTargetY + halfSize);
      context.moveTo(this.spawnTargetX + halfSize, this.spawnTargetY - halfSize);
      context.lineTo(this.spawnTargetX - halfSize, this.spawnTargetY + halfSize);
      context.stroke();
    };

    context.save();
    context.lineCap = "round";
    context.shadowBlur = 0;
    context.shadowColor = "transparent";
    context.strokeStyle = "#000";
    context.lineWidth = this.config.targetMarkerLineWidth +
      this.config.targetMarkerOutlineWidth * 2;
    drawCross();
    context.strokeStyle = "#fff";
    context.lineWidth = this.config.targetMarkerLineWidth;
    drawCross();
    context.restore();
  }
}
