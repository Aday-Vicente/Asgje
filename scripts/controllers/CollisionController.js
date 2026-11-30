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

  resolveEnemyCollisions(ghosts, bounds) {
    const activeGhosts = ghosts.filter((ghost) => ghost.active && ghost.isSpawned);

    for (let pass = 0; pass < 8; pass += 1) {
      let collisionResolved = false;
      for (let firstIndex = 0; firstIndex < activeGhosts.length; firstIndex += 1) {
        const first = activeGhosts[firstIndex];
        for (let secondIndex = firstIndex + 1; secondIndex < activeGhosts.length;
          secondIndex += 1) {
          const second = activeGhosts[secondIndex];
          let deltaX = second.x - first.x;
          let deltaY = second.y - first.y;
          let distance = Math.hypot(deltaX, deltaY);
          const minimumDistance = first.collisionRadius + second.collisionRadius;

          if (distance >= minimumDistance) {
            continue;
          }

          if (distance === 0) {
            const angle = (firstIndex + secondIndex + 1) * Math.PI / activeGhosts.length;
            deltaX = Math.cos(angle);
            deltaY = Math.sin(angle);
          }

          const directionLength = Math.hypot(deltaX, deltaY);
          const separation = (minimumDistance - distance + 0.01) / 2;
          const offsetX = (deltaX / directionLength) * separation;
          const offsetY = (deltaY / directionLength) * separation;
          collisionResolved = true;
          first.x -= offsetX;
          first.y -= offsetY;
          second.x += offsetX;
          second.y += offsetY;
          this.keepWithinBounds(first, bounds);
          this.keepWithinBounds(second, bounds);
        }
      }
      if (!collisionResolved) {
        break;
      }
    }
  }

  keepWithinBounds(ghost, bounds) {
    const radius = ghost.collisionRadius;
    ghost.x = Math.min(bounds.width - radius, Math.max(radius, ghost.x));
    ghost.y = Math.min(bounds.height - radius, Math.max(radius, ghost.y));
  }
}
