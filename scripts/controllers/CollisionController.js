export class CollisionController {
  hasCircleCollision(first, second) {
    const distance = Math.hypot(first.x - second.x, first.y - second.y);
    return distance <= first.collisionRadius + second.collisionRadius;
  }

  hasSweptCircleCollision(moving, stationary) {
    const startX = (moving.previousX ?? moving.x) -
      (stationary.previousX ?? stationary.x);
    const startY = (moving.previousY ?? moving.y) -
      (stationary.previousY ?? stationary.y);
    const endX = moving.x - stationary.x;
    const endY = moving.y - stationary.y;
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY;
    const progress = segmentLengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1,
        (-startX * deltaX - startY * deltaY) /
        segmentLengthSquared));
    const distance = Math.hypot(startX + deltaX * progress, startY + deltaY * progress);
    return distance <= moving.collisionRadius + stationary.collisionRadius;
  }

  playerHit(player, ghosts, bullets) {
    if (player.isInvulnerable) {
      return false;
    }

    if (ghosts.some((ghost) => ghost.active && !ghost.isChainPulled &&
      this.hasCircleCollision(player, ghost))) {
      return true;
    }

    return bullets.some((bullet) => bullet.active && !bullet.isReflected &&
      this.hasSweptCircleCollision(bullet, player));
  }

  resolveEnemyCollisions(ghosts, bounds) {
    const activeGhosts = ghosts.filter((ghost) =>
      ghost.active && ghost.isSpawned &&
      !ghost.isApproachingSpawnTarget && !ghost.isChainPulled
    );
    if (activeGhosts.length < 2) {
      return;
    }

    let cellSize = 0;
    for (const ghost of activeGhosts) {
      cellSize = Math.max(cellSize, ghost.collisionRadius * 2);
    }
    const getCellKey = (x, y) => `${x},${y}`;

    for (let pass = 0; pass < 8; pass += 1) {
      const spatialGrid = new Map();
      for (let index = 0; index < activeGhosts.length; index += 1) {
        const ghost = activeGhosts[index];
        const cellX = Math.floor(ghost.x / cellSize);
        const cellY = Math.floor(ghost.y / cellSize);
        const key = getCellKey(cellX, cellY);
        let cell = spatialGrid.get(key);
        if (!cell) {
          cell = [];
          spatialGrid.set(key, cell);
        }
        cell.push(index);
      }

      let collisionResolved = false;
      for (let firstIndex = 0; firstIndex < activeGhosts.length; firstIndex += 1) {
        const first = activeGhosts[firstIndex];
        const firstCellX = Math.floor(first.x / cellSize);
        const firstCellY = Math.floor(first.y / cellSize);
        for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
          for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
            const cell = spatialGrid.get(
              getCellKey(firstCellX + offsetX, firstCellY + offsetY)
            );
            if (!cell) {
              continue;
            }

            for (const secondIndex of cell) {
              if (secondIndex <= firstIndex) {
                continue;
              }

              const second = activeGhosts[secondIndex];
              let deltaX = second.x - first.x;
              let deltaY = second.y - first.y;
              const distanceSquared = deltaX * deltaX + deltaY * deltaY;
              const minimumDistance = first.collisionRadius + second.collisionRadius;
              if (distanceSquared >= minimumDistance * minimumDistance) {
                continue;
              }

              const distance = Math.sqrt(distanceSquared);
              if (distance === 0) {
                const angle = (firstIndex + secondIndex + 1) * Math.PI /
                  activeGhosts.length;
                deltaX = Math.cos(angle);
                deltaY = Math.sin(angle);
              }

              const directionLength = distance || 1;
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
