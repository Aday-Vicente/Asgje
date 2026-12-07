import { Entity } from "./Entity.js";

export class Shield extends Entity {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
    this.appearanceRemainingSeconds = config.appearanceDurationSeconds;
  }

  update(deltaSeconds) {
    this.appearanceRemainingSeconds = Math.max(
      0,
      this.appearanceRemainingSeconds - deltaSeconds
    );
  }

  draw(context, resources) {
    const appearanceDurationSeconds = this.config.appearanceDurationSeconds;
    const alpha = appearanceDurationSeconds > 0
      ? 1 - this.appearanceRemainingSeconds / appearanceDurationSeconds
      : 1;
    this.drawSprite(context, resources.getImage("shield"), { alpha });
  }

  keepInBounds(bounds) {
    const margin = Math.min(this.config.margin, bounds.width / 3, bounds.height / 3);
    this.x = Math.min(bounds.width - margin, Math.max(margin, this.x));
    this.y = Math.min(bounds.height - margin, Math.max(margin, this.y));
  }
}
