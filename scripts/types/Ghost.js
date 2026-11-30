import { Character } from "./Character.js";

export class Ghost extends Character {
  constructor(x, y, config, spawnDelaySeconds = 0) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
    this.shotTimer = 0;
    this.spawnDelayRemaining = spawnDelaySeconds;
    this.isSpawned = false;
    this.active = false;
    this.spawnTargetX = null;
    this.spawnTargetY = null;
    this.isApproachingSpawnTarget = false;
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
        return;
      }
    }

    this.moveToward(player.x, player.y, followSpeed, deltaSeconds);
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("ghost"), {
      flipHorizontal: this.facingLeft
    });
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
