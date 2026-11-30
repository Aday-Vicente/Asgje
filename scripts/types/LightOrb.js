import { Entity } from "./Entity.js";
import { SpawnController } from "../controllers/SpawnController.js";

export class LightOrb extends Entity {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
    this.destination = null;
    this.moveStart = null;
    this.moveElapsed = 0;
  }

  get isMoving() {
    return this.destination !== null;
  }

  relocate(player, ghosts, bounds) {
    const destination = this.findDestination(player, ghosts, bounds);
    this.moveStart = { x: this.x, y: this.y };
    this.destination = destination;
    this.moveElapsed = 0;
  }

  update(deltaSeconds) {
    if (!this.destination) {
      return false;
    }

    this.moveElapsed += deltaSeconds;
    const progress = Math.min(1, this.moveElapsed / this.config.moveDurationSeconds);
    const easedProgress = 1 - (1 - progress) ** 3;
    this.x = this.moveStart.x + (this.destination.x - this.moveStart.x) * easedProgress;
    this.y = this.moveStart.y + (this.destination.y - this.moveStart.y) * easedProgress;

    if (progress < 1) {
      return false;
    }

    this.x = this.destination.x;
    this.y = this.destination.y;
    this.destination = null;
    this.moveStart = null;
    return true;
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
