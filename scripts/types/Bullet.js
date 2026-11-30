import { Entity } from "./Entity.js";

export class Bullet extends Entity {
  constructor(x, y, velocityX, velocityY, config, owner = null) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.velocityX = velocityX;
    this.velocityY = velocityY;
    this.rotation = Math.atan2(velocityY, velocityX);
    this.remainingLife = config.lifespanSeconds;
    this.previousX = x;
    this.previousY = y;
    this.owner = owner;
    this.isReflected = false;
    this.target = null;
    this.knockbackPower = 0;
    this.backflipPlayer = null;
    this.backflipStunCombo = null;
  }

  reflect(target, knockbackPower, backflipPlayer = null) {
    if (!this.active || this.isReflected || !target?.active) {
      return false;
    }

    this.isReflected = true;
    this.target = target;
    this.knockbackPower = knockbackPower;
    this.backflipPlayer = backflipPlayer;
    this.backflipStunCombo = backflipPlayer?.backflipStunCombo ?? null;
    return true;
  }

  update(deltaSeconds) {
    this.previousX = this.x;
    this.previousY = this.y;
    if (this.isReflected) {
      if (!this.target?.active) {
        this.active = false;
        return;
      }

      const deltaX = this.target.x - this.x;
      const deltaY = this.target.y - this.y;
      const distance = Math.hypot(deltaX, deltaY);
      const speed = Math.hypot(this.velocityX, this.velocityY);
      if (distance > 0) {
        this.velocityX = (deltaX / distance) * speed;
        this.velocityY = (deltaY / distance) * speed;
        this.rotation = Math.atan2(this.velocityY, this.velocityX);
      }
    }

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
