import { Bullet } from "../types/Bullet.js";
import { Ghost } from "../types/Ghost.js";

export class EnemyController {
  constructor(config, random = Math.random) {
    this.config = config;
    this.random = random;
    this.ghosts = [];
    this.bullets = [];
    this.phaseStats = null;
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

    const bulletSpeed = this.phaseStats.bulletSpeed *
      this.config.bullet.speedPixelsPerSecond;

    for (const ghost of this.ghosts) {
      const ghostDeltaSeconds = ghost.updateSpawn(deltaSeconds, player);
      if (!ghost.isSpawned) {
        continue;
      }

      ghost.updateMovement(
        player,
        this.phaseStats.followSpeed * ghost.config.speedPixelsPerSecond,
        ghostDeltaSeconds
      );
      if (ghost.stunRemaining <= 0) {
        this.updateShooting(ghost, player, ghostDeltaSeconds, bulletSpeed);
      }
    }

    for (const bullet of this.bullets) {
      bullet.update(deltaSeconds);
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
      this.config.bullet
    ));
  }

  createGhost(player, bounds) {
    const ghostConfig = this.phaseStats.isBoss
      ? {
        ...this.config.ghost,
        width: this.config.ghost.width * this.config.boss.sizeMultiplier,
        height: this.config.ghost.height * this.config.boss.sizeMultiplier,
        collisionRadius: this.config.ghost.collisionRadius *
          this.config.boss.sizeMultiplier,
        speedPixelsPerSecond: this.config.ghost.speedPixelsPerSecond *
          (this.phaseStats.bossSpeedMultiplier ?? 1)
      }
      : this.config.ghost;
    const side = Math.floor(this.random() * 4);
    const inset = this.phaseStats.isBoss
      ? Math.max(this.config.ghost.spawnInset, ghostConfig.collisionRadius)
      : this.config.ghost.spawnInset;
    const randomHorizontalPosition = () => this.phaseStats.isBoss
      ? inset + this.random() * Math.max(0, bounds.width - inset * 2)
      : this.random() * bounds.width;
    const randomVerticalPosition = () => this.phaseStats.isBoss
      ? inset + this.random() * Math.max(0, bounds.height - inset * 2)
      : this.random() * bounds.height;
    let x;
    let y;

    if (side === 0) {
      x = randomHorizontalPosition();
      y = inset;
    } else if (side === 1) {
      x = randomHorizontalPosition();
      y = bounds.height - inset;
    } else if (side === 2) {
      x = inset;
      y = randomVerticalPosition();
    } else {
      x = bounds.width - inset;
      y = randomVerticalPosition();
    }

    const spawnDelay = this.phaseStats.isBoss
      ? 0
      : this.random() * this.config.ghost.maxSpawnDelaySeconds;
    const ghost = new Ghost(x, y, ghostConfig, spawnDelay);
    ghost.facingLeft = player.x < ghost.x;
    return ghost;
  }
}
