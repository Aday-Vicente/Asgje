import { Entity } from "./Entity.js";

export class Character extends Entity {
  constructor(x, y, width, height, collisionRadius) {
    super(x, y, width, height, collisionRadius);
    this.facingLeft = false;
  }

  moveToward(targetX, targetY, speed, deltaSeconds) {
    const deltaX = targetX - this.x;
    const deltaY = targetY - this.y;
    const distance = Math.hypot(deltaX, deltaY);

    if (distance === 0) {
      return;
    }

    const travel = Math.min(distance, speed * deltaSeconds);
    this.x += (deltaX / distance) * travel;
    this.y += (deltaY / distance) * travel;
    this.facingLeft = deltaX < 0;
  }
}
