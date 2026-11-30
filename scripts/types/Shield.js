import { Entity } from "./Entity.js";

export class Shield extends Entity {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("shield"));
  }

  keepInBounds(bounds) {
    const margin = Math.min(this.config.margin, bounds.width / 3, bounds.height / 3);
    this.x = Math.min(bounds.width - margin, Math.max(margin, this.x));
    this.y = Math.min(bounds.height - margin, Math.max(margin, this.y));
  }
}
