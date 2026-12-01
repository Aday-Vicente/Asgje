export class BossLaserController {
  constructor(config, random = Math.random) {
    this.config = config;
    this.random = random;
    this.lasers = [];
    this.spawnRemaining = 0;
    this.isSpawning = false;
    this.renderCanvas = null;
    this.renderContext = null;
    this.renderScaleX = 1;
    this.renderScaleY = 1;
    this.renderDirty = true;
  }

  start() {
    this.clear();
    this.isSpawning = true;
    this.spawnRemaining = this.config.laserSpawnIntervalSeconds;
  }

  stopSpawning() {
    this.isSpawning = false;
  }

  clear() {
    this.lasers = [];
    this.spawnRemaining = 0;
    this.isSpawning = false;
    this.renderDirty = true;
  }

  update(deltaSeconds, bounds, player) {
    for (const laser of this.lasers) {
      if (laser.age < this.config.laserWarningSeconds) {
        this.renderDirty = true;
      }
      laser.age += deltaSeconds;
    }

    if (!this.isSpawning) {
      return;
    }

    this.spawnRemaining -= deltaSeconds;
    while (this.spawnRemaining <= 0) {
      this.spawnLaser(bounds, player);
      this.spawnRemaining += this.config.laserSpawnIntervalSeconds;
    }
  }

  spawnLaser(bounds, player) {
    let laser = {
      angle: this.random() * Math.PI,
      x: this.random(),
      y: this.random(),
      age: 0,
      playerContact: false
    };

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const { start, end } = this.getEndpoints(laser, bounds);
      if (this.distanceToSegment(player.x, player.y, start, end) >
        player.collisionRadius + this.config.laserWidth) {
        break;
      }
      laser = {
        ...laser,
        angle: this.random() * Math.PI,
        x: this.random(),
        y: this.random()
      };
    }

    this.lasers.push(laser);
    this.renderDirty = true;
  }

  hasNewPlayerCollision(player, bounds) {
    let hasCollision = false;
    for (const laser of this.lasers) {
      const { start, end } = this.getEndpoints(laser, bounds);
      const distance = this.distanceToSegment(player.x, player.y, start, end);
      const isTouching = distance <= player.collisionRadius + this.config.laserWidth / 2;

      if (!isTouching) {
        laser.playerContact = false;
      } else if (!laser.playerContact) {
        laser.playerContact = true;
        if (laser.age >= this.config.laserWarningSeconds) {
          hasCollision = true;
        }
      }
    }

    return hasCollision;
  }

  draw(context, bounds) {
    if (this.lasers.length === 0) {
      return;
    }

    const scaleX = bounds.width > 0 ? context.canvas.width / bounds.width : 1;
    const scaleY = bounds.height > 0 ? context.canvas.height / bounds.height : 1;
    const canvasWidth = Math.max(1, Math.round(bounds.width * scaleX));
    const canvasHeight = Math.max(1, Math.round(bounds.height * scaleY));

    if (!this.renderCanvas) {
      this.renderCanvas = document.createElement("canvas");
      this.renderContext = this.renderCanvas.getContext("2d");
    }
    if (this.renderCanvas.width !== canvasWidth ||
      this.renderCanvas.height !== canvasHeight) {
      this.renderCanvas.width = canvasWidth;
      this.renderCanvas.height = canvasHeight;
      this.renderContext = this.renderCanvas.getContext("2d");
      this.renderScaleX = bounds.width > 0 ? canvasWidth / bounds.width : 1;
      this.renderScaleY = bounds.height > 0 ? canvasHeight / bounds.height : 1;
      this.renderDirty = true;
    }

    if (this.renderDirty) {
      this.renderContext.setTransform(
        this.renderScaleX,
        0,
        0,
        this.renderScaleY,
        0,
        0
      );
      this.renderContext.clearRect(0, 0, bounds.width, bounds.height);
      this.renderContext.globalCompositeOperation = "lighter";
      this.renderContext.lineCap = "round";

      for (const laser of this.lasers) {
        const alpha = Math.min(1, laser.age / this.config.laserWarningSeconds);
        if (alpha <= 0) {
          continue;
        }

        const { start, end } = this.getEndpoints(laser, bounds);
        this.renderContext.beginPath();
        this.renderContext.moveTo(start.x, start.y);
        this.renderContext.lineTo(end.x, end.y);
        this.renderContext.strokeStyle = "#fff";
        this.renderContext.globalAlpha = alpha * 0.2;
        this.renderContext.lineWidth = this.config.laserWidth * 4;
        this.renderContext.stroke();
        this.renderContext.globalAlpha = alpha * 0.45;
        this.renderContext.lineWidth = this.config.laserWidth * 2;
        this.renderContext.stroke();
        this.renderContext.globalAlpha = alpha;
        this.renderContext.lineWidth = this.config.laserWidth;
        this.renderContext.stroke();
      }

      this.renderContext.globalAlpha = 1;
      this.renderContext.globalCompositeOperation = "source-over";
      this.renderDirty = false;
    }

    context.drawImage(this.renderCanvas, 0, 0, bounds.width, bounds.height);
  }

  getEndpoints(laser, bounds) {
    const centerX = laser.x * bounds.width;
    const centerY = laser.y * bounds.height;
    const directionX = Math.cos(laser.angle);
    const directionY = Math.sin(laser.angle);
    const negativeX = directionX > 0
      ? -centerX / directionX
      : directionX < 0
        ? (bounds.width - centerX) / directionX
        : -Infinity;
    const positiveX = directionX > 0
      ? (bounds.width - centerX) / directionX
      : directionX < 0
        ? -centerX / directionX
        : Infinity;
    const negativeY = directionY > 0
      ? -centerY / directionY
      : directionY < 0
        ? (bounds.height - centerY) / directionY
        : -Infinity;
    const positiveY = directionY > 0
      ? (bounds.height - centerY) / directionY
      : directionY < 0
        ? -centerY / directionY
        : Infinity;
    const startDistance = Math.max(negativeX, negativeY);
    const endDistance = Math.min(positiveX, positiveY);

    return {
      start: {
        x: centerX + startDistance * directionX,
        y: centerY + startDistance * directionY
      },
      end: {
        x: centerX + endDistance * directionX,
        y: centerY + endDistance * directionY
      }
    };
  }

  distanceToSegment(x, y, start, end) {
    const deltaX = end.x - start.x;
    const deltaY = end.y - start.y;
    const lengthSquared = deltaX * deltaX + deltaY * deltaY;
    const progress = lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1,
        ((x - start.x) * deltaX + (y - start.y) * deltaY) / lengthSquared));
    return Math.hypot(
      x - (start.x + deltaX * progress),
      y - (start.y + deltaY * progress)
    );
  }
}
