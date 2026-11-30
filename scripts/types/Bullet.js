import { Entity } from "./Entity.js";

export class Bullet extends Entity {
  constructor(x, y, velocityX, velocityY, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.velocityX = velocityX;
    this.velocityY = velocityY;
    this.rotation = Math.atan2(velocityY, velocityX);
    this.remainingLife = config.lifespanSeconds;
  }

  update(deltaSeconds) {
    this.x += this.velocityX * deltaSeconds;
    this.y += this.velocityY * deltaSeconds;
    this.remainingLife -= deltaSeconds;
    if (this.remainingLife <= 0) {
      this.active = false;
    }
  }

  draw(context, resources) {
    this.drawSprite(context, resources.getImage("bullet"), {
      rotation: this.rotation
    });
  }
}
