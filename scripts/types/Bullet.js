import { Entity } from "./Entity.js";

export class Bullet extends Entity {
  constructor(x, y, velocityX, velocityY, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.velocityX = velocityX;
    this.velocityY = velocityY;
    this.rotation = Math.atan2(velocityY, velocityX);
    this.remainingLife = config.lifespanSeconds;
    this.previousX = x;
    this.previousY = y;
    this.isReflected = false;
  }

  reflect(player) {
    if (!this.active || this.isReflected) {
      return false;
    }

    const startX = (this.previousX ?? this.x) - (player.previousX ?? player.x);
    const startY = (this.previousY ?? this.y) - (player.previousY ?? player.y);
    const endX = this.x - player.x;
    const endY = this.y - player.y;
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY;
    const radius = this.collisionRadius + player.collisionRadius;
    let progress = 0;

    if (segmentLengthSquared > 0) {
      const projection = -(startX * deltaX + startY * deltaY) /
        segmentLengthSquared;
      progress = Math.max(0, Math.min(1, projection));
      const closestX = startX + deltaX * progress;
      const closestY = startY + deltaY * progress;
      const offsetX = startX - closestX;
      const offsetY = startY - closestY;
      const offsetLengthSquared = offsetX * offsetX + offsetY * offsetY;
      if (offsetLengthSquared <= radius * radius) {
        const startDistanceSquared = startX * startX + startY * startY;
        if (startDistanceSquared > radius * radius) {
          const along = -(startX * deltaX + startY * deltaY) /
            segmentLengthSquared;
          const perpendicularSquared = Math.max(0, offsetLengthSquared);
          const entryOffset = Math.sqrt(Math.max(
            0,
            (radius * radius - perpendicularSquared) / segmentLengthSquared
          ));
          progress = Math.max(0, Math.min(1, along - entryOffset));
        } else {
          progress = 0;
        }
      }
    }

    let normalX = startX + deltaX * progress;
    let normalY = startY + deltaY * progress;
    let normalLength = Math.hypot(normalX, normalY);
    if (normalLength === 0) {
      normalX = -this.velocityX;
      normalY = -this.velocityY;
      normalLength = Math.hypot(normalX, normalY) || 1;
    }
    normalX /= normalLength;
    normalY /= normalLength;
    const velocityAlongNormal =
      this.velocityX * normalX + this.velocityY * normalY;

    this.isReflected = true;
    if (velocityAlongNormal < 0) {
      this.velocityX -= 2 * velocityAlongNormal * normalX;
      this.velocityY -= 2 * velocityAlongNormal * normalY;
    }
    this.rotation = Math.atan2(this.velocityY, this.velocityX);
    return true;
  }

  applyKnockback(directionX, directionY, power) {
    this.velocityX += directionX * power;
    this.velocityY += directionY * power;
    this.rotation = Math.atan2(this.velocityY, this.velocityX);
  }

  update(deltaSeconds) {
    this.previousX = this.x;
    this.previousY = this.y;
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
