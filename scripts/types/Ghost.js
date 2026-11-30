import { Character } from "./Character.js";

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

  applyKnockback(directionX, directionY, power, speedPixelsPerSecond) {
    this.knockbackVelocityX += directionX * power * speedPixelsPerSecond;
    this.knockbackVelocityY += directionY * power * speedPixelsPerSecond;
    this.extendStunDuration(this.config.stunDurationSeconds);
  }

  extendStunDuration(durationSeconds) {
    this.stunRemaining = Math.max(this.stunRemaining, durationSeconds);
  }

  updateStunStarParticles(deltaSeconds) {
    this.stunStarParticles = this.stunStarParticles.filter((particle) => {
      particle.age += deltaSeconds;
      particle.x += particle.velocityX * deltaSeconds;
      particle.y += particle.velocityY * deltaSeconds;
      particle.rotation += particle.rotationSpeed * deltaSeconds;
      return particle.age < particle.lifetime;
    });

    if (this.stunRemaining <= 0) {
      this.stunStarEmissionRemaining = 0;
      return;
    }

    this.stunStarEmissionRemaining -= deltaSeconds;
    if (this.stunStarEmissionRemaining > 0) {
      return;
    }

    this.stunStarEmissionRemaining = 0.14;
    this.stunStarParticles.push({
      x: this.x + (Math.random() - 0.5) * this.width * 0.6,
      y: this.y - this.height / 2 - 8,
      age: 0,
      lifetime: 0.65,
      velocityX: (Math.random() - 0.5) * 24,
      velocityY: -28 - Math.random() * 22,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 5,
      size: 5 + Math.random() * 4
    });

    if (this.stunStarParticles.length > 12) {
      this.stunStarParticles.shift();
    }
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("ghost"), {
      flipHorizontal: this.facingLeft
    });
    this.drawStunStarParticles(context);
  }

  drawStunStarParticles(context) {
    for (const particle of this.stunStarParticles) {
      const progress = particle.age / particle.lifetime;
      const radius = particle.size * (1 - progress * 0.3);
      context.save();
      context.globalAlpha = 1 - progress;
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.beginPath();
      for (let point = 0; point < 10; point += 1) {
        const angle = -Math.PI / 2 + point * Math.PI / 5;
        const pointRadius = point % 2 === 0 ? radius : radius * 0.45;
        const pointX = Math.cos(angle) * pointRadius;
        const pointY = Math.sin(angle) * pointRadius;
        if (point === 0) {
          context.moveTo(pointX, pointY);
        } else {
          context.lineTo(pointX, pointY);
        }
      }
      context.closePath();
      context.lineWidth = 2;
      context.lineJoin = "round";
      context.strokeStyle = "#000";
      context.fillStyle = "#fff";
      context.stroke();
      context.fill();
      context.restore();
    }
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
