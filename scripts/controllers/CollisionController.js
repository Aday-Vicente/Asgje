export class CollisionController {
  hasCircleCollision(first, second) {
    const distance = Math.hypot(first.x - second.x, first.y - second.y);
    return distance <= first.collisionRadius + second.collisionRadius;
  }

  playerHit(player, ghosts, bullets) {
    if (player.isInvulnerable) {
      return false;
    }

    if (ghosts.some((ghost) => ghost.active && this.hasCircleCollision(player, ghost))) {
      return true;
    }

    return bullets.some((bullet) => bullet.active && this.hasCircleCollision(player, bullet));
  }
}
