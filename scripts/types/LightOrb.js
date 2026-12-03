import { Entity } from "./Entity.js";
import { SpawnController } from "../controllers/SpawnController.js";

export class LightOrb extends Entity {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
    this.destination = null;
    this.moveStart = null;
    this.moveElapsed = 0;
    this.moveDurationSeconds = config.moveDurationSeconds;
    this.movementRings = [];
    this.ringEmissionRemaining = 0;
    this.emitMovementEffects = true;
    this.arrivalWave = null;
    this.arrivalWaveOnLanding = false;
  }

  get isMoving() {
    return this.destination !== null;
  }

  get isExploding() {
    return this.arrivalWave !== null;
  }

  relocate(
    player,
    ghosts,
    bounds,
    moveDurationSeconds = this.config.moveDurationSeconds,
    emitMovementEffects = true,
    arrivalWaveOnLanding = false
  ) {
    const destination = this.findDestination(player, ghosts, bounds);
    this.moveStart = { x: this.x, y: this.y };
    this.destination = destination;
    this.moveElapsed = 0;
    this.moveDurationSeconds = moveDurationSeconds;
    this.emitMovementEffects = emitMovementEffects;
    this.arrivalWaveOnLanding = arrivalWaveOnLanding;
    if (emitMovementEffects) {
      this.emitMovementRing();
      this.ringEmissionRemaining = 0.16;
    }
  }

  update(deltaSeconds) {
    if (!this.destination) {
      this.updateMovementRings(deltaSeconds);
      return false;
    }

    this.moveElapsed += deltaSeconds;
    const progress = Math.min(1, this.moveElapsed / this.moveDurationSeconds);
    this.x = this.moveStart.x + (this.destination.x - this.moveStart.x) * progress;
    this.y = this.moveStart.y + (this.destination.y - this.moveStart.y) * progress;
    this.updateMovementRings(deltaSeconds);

    if (progress < 1) {
      return false;
    }

    this.x = this.destination.x;
    this.y = this.destination.y;
    this.destination = null;
    this.moveStart = null;
    if (this.arrivalWaveOnLanding) {
      this.arrivalWave = {
        x: this.x,
        y: this.y,
        age: 0,
        previousRadius: 0,
        radius: 0,
        hasHitPlayer: false
      };
    }
    this.arrivalWaveOnLanding = false;
    return true;
  }

  updateMovementRings(deltaSeconds) {
    this.movementRings = this.movementRings.filter((ring) => {
      ring.age += deltaSeconds;
      return ring.age < ring.lifetime;
    });

    if (!this.destination || !this.emitMovementEffects) {
      return;
    }

    this.ringEmissionRemaining -= deltaSeconds;
    if (this.ringEmissionRemaining > 0) {
      return;
    }

    this.ringEmissionRemaining = 0.16;
    this.emitMovementRing();
  }

  emitMovementRing() {
    this.movementRings.push({
      x: this.x,
      y: this.y,
      age: 0,
      lifetime: 0.6
    });
  }

  hasArrivalWaveHit(player) {
    if (!this.arrivalWave || this.arrivalWave.hasHitPlayer) {
      return false;
    }

    const distance = Math.hypot(
      player.x - this.arrivalWave.x,
      player.y - this.arrivalWave.y
    );
    const playerRadius = player.collisionRadius;
    if (this.arrivalWave.previousRadius > distance + playerRadius ||
      this.arrivalWave.radius < distance - playerRadius) {
      return false;
    }

    this.arrivalWave.hasHitPlayer = true;
    return true;
  }

  updateArrivalWave(deltaSeconds) {
    if (!this.arrivalWave) {
      return;
    }

    const waveConfig = this.config.arrivalWave;
    this.arrivalWave.age += deltaSeconds;
    this.arrivalWave.previousRadius = this.arrivalWave.radius;
    this.arrivalWave.radius = Math.min(
      waveConfig.radius,
      waveConfig.radius * this.arrivalWave.age / waveConfig.durationSeconds
    );
  }

  finishArrivalWaveUpdate() {
    if (this.arrivalWave &&
      this.arrivalWave.age >= this.config.arrivalWave.durationSeconds) {
      this.arrivalWave = null;
    }
  }

  drawMovementEffects(context) {
    for (const ring of this.movementRings) {
      const progress = ring.age / ring.lifetime;
      context.save();
      context.globalAlpha = (1 - progress) * 0.55;
      context.strokeStyle = "#d5faff";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ring.x, ring.y, 8 + progress * 56, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    if (this.arrivalWave) {
      const progress = this.arrivalWave.radius / this.config.arrivalWave.radius;
      context.save();
      context.globalAlpha = (1 - progress) * 0.8;
      context.strokeStyle = "#e7fcff";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(
        this.arrivalWave.x,
        this.arrivalWave.y,
        this.arrivalWave.radius,
        0,
        Math.PI * 2
      );
      context.stroke();
      context.restore();
    }
  }

  cancelMovement() {
    this.destination = null;
    this.moveStart = null;
    this.moveElapsed = 0;
    this.movementRings = [];
    this.ringEmissionRemaining = 0;
    this.emitMovementEffects = true;
    this.arrivalWave = null;
    this.arrivalWaveOnLanding = false;
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("lightOrb"));
  }

  keepInBounds(bounds) {
    const margin = Math.min(this.config.margin, bounds.width / 3, bounds.height / 3);
    const minX = Math.min(margin, bounds.width / 2);
    const minY = Math.min(margin, bounds.height / 2);
    const maxX = Math.max(minX, bounds.width - margin);
    const maxY = Math.max(minY, bounds.height - margin);
    const constrain = (point) => {
      if (point) {
        point.x = Math.min(maxX, Math.max(minX, point.x));
        point.y = Math.min(maxY, Math.max(minY, point.y));
      }
    };

    constrain(this);
    constrain(this.destination);
    constrain(this.moveStart);
  }

  findDestination(player, ghosts, bounds) {
    return SpawnController.findSafePosition(
      this,
      player,
      ghosts,
      bounds,
      this.config,
      this.config.minPlayerDistance
    );
  }
}
