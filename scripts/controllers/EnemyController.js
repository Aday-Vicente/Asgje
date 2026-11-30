import { Bullet } from "../types/Bullet.js";
import { Ghost } from "../types/Ghost.js";
import { CollisionController } from "./CollisionController.js";

export class EnemyController {
  constructor(config, random = Math.random) {
    this.config = config;
    this.random = random;
    this.ghosts = [];
    this.bullets = [];
    this.phaseStats = null;
    this.collisionController = new CollisionController();
  }

  startPhase(phaseStats, player, bounds) {
    this.phaseStats = phaseStats;
    this.ghosts = [];
    this.bullets = [];

    for (let index = 0; index < phaseStats.spawn; index += 1) {
      this.ghosts.push(this.createGhost(player, bounds));
    }
  }

  update(deltaSeconds, player, bounds) {
    if (!this.phaseStats) {
      return;
    }

    const followSpeed = this.phaseStats.followSpeed *
      this.config.ghost.speedPixelsPerSecond;
    const bulletSpeed = this.phaseStats.bulletSpeed *
      this.config.bullet.speedPixelsPerSecond;

    for (const ghost of this.ghosts) {
      const ghostDeltaSeconds = ghost.updateSpawn(deltaSeconds, player);
      if (!ghost.isSpawned) {
        continue;
      }

      ghost.updateMovement(player, followSpeed, ghostDeltaSeconds);
      if (ghost.stunRemaining <= 0) {
        this.updateShooting(ghost, player, ghostDeltaSeconds, bulletSpeed);
      }
    }

    for (const bullet of this.bullets) {
      bullet.update(deltaSeconds);
      if (bullet.isReflected && bullet.active && bullet.target &&
        this.collisionController.hasSweptCircleCollision(bullet, bullet.target)) {
        const speed = Math.hypot(bullet.velocityX, bullet.velocityY) || 1;
        bullet.target.applyKnockback(
          bullet.velocityX / speed,
          bullet.velocityY / speed,
          bullet.knockbackPower,
          this.config.ghost.knockbackSpeedPixelsPerSecond
        );
        bullet.backflipPlayer?.registerBackflipStun(
          bullet.target,
          bullet.backflipStunCombo
        );
        bullet.active = false;
      }
      if (bullet.isOutside(bounds.width, bounds.height, bullet.width) ||
        bullet.remainingLife <= 0) {
        bullet.active = false;
      }
    }

    this.bullets = this.bullets.filter((bullet) => bullet.active);
  }

  drawBullets(context, resources) {
    for (const bullet of this.bullets) {
      bullet.draw(context, resources);
    }
  }

  drawGhosts(context, resources) {
    for (const ghost of this.ghosts) {
      ghost.draw(context, resources);
    }
  }

  drawTargetMarkers(context) {
    for (const ghost of this.ghosts) {
      ghost.drawTargetMarker(context);
    }
  }

  updateShooting(ghost, player, deltaSeconds, bulletSpeed) {
    const shotsPerSecond = this.phaseStats.burstShot;
    if (shotsPerSecond <= 0) {
      return;
    }

    ghost.shotTimer -= deltaSeconds;
    if (ghost.shotTimer > 0) {
      return;
    }

    ghost.shotTimer += 1 / shotsPerSecond;
    const targetAngle = Math.atan2(player.y - ghost.y, player.x - ghost.x);
    const spread = this.config.bullet.spreadAngleDegrees * Math.PI / 180;
    const precision = this.phaseStats.bulletPrecision / 100;
    const randomOffset = (this.random() * 2 - 1) * spread * (1 - precision);
    const angle = targetAngle + randomOffset;
    const speed = bulletSpeed;

    this.bullets.push(new Bullet(
      ghost.x,
      ghost.y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      this.config.bullet,
      ghost
    ));
  }

  createGhost(player, bounds) {
    const side = Math.floor(this.random() * 4);
    const inset = this.config.ghost.spawnInset;
    let x;
    let y;

    if (side === 0) {
      x = this.random() * bounds.width;
      y = inset;
    } else if (side === 1) {
      x = this.random() * bounds.width;
      y = bounds.height - inset;
    } else if (side === 2) {
      x = inset;
      y = this.random() * bounds.height;
    } else {
      x = bounds.width - inset;
      y = this.random() * bounds.height;
    }

    const spawnDelay = this.random() * this.config.ghost.maxSpawnDelaySeconds;
    const ghost = new Ghost(x, y, this.config.ghost, spawnDelay);
    ghost.facingLeft = player.x < ghost.x;
    return ghost;
  }
}
