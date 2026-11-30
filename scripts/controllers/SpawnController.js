export class SpawnController {
  static findSafePosition(entity, player, blockers, bounds, config, requestedDistance) {
    const margin = Math.min(config.margin, bounds.width / 3, bounds.height / 3);
    const minX = margin;
    const maxX = Math.max(margin, bounds.width - margin);
    const minY = margin;
    const maxY = Math.max(margin, bounds.height - margin);
    const availableDistance = Math.max(
      Math.hypot(player.x - minX, player.y - minY),
      Math.hypot(player.x - minX, player.y - maxY),
      Math.hypot(player.x - maxX, player.y - minY),
      Math.hypot(player.x - maxX, player.y - maxY)
    );
    const playerClearance = entity.collisionRadius + player.collisionRadius;
    const minPlayerDistance = Math.max(
      playerClearance,
      Math.min(requestedDistance, availableDistance * 0.85)
    );
    const maxPlayerDistance = Math.min(
      Math.max(config.maxPlayerDistance, minPlayerDistance),
      availableDistance
    );
    const candidates = this.samplePositions(
      entity,
      player,
      blockers,
      bounds,
      config,
      minPlayerDistance,
      maxPlayerDistance,
      true
    );

    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    const safeCandidates = this.samplePositions(
      entity,
      player,
      blockers,
      bounds,
      config,
      minPlayerDistance,
      maxPlayerDistance,
      false
    );
    if (safeCandidates.length === 0) {
      throw new Error("No safe location is available for this object.");
    }

    const preferredDistance = (minPlayerDistance + maxPlayerDistance) / 2;
    return safeCandidates.reduce((best, candidate) => {
      const candidateDistance = Math.hypot(candidate.x - player.x, candidate.y - player.y);
      const bestDistance = Math.hypot(best.x - player.x, best.y - player.y);
      return Math.abs(candidateDistance - preferredDistance) <
        Math.abs(bestDistance - preferredDistance)
        ? candidate
        : best;
    });
  }

  static samplePositions(
    entity,
    player,
    blockers,
    bounds,
    config,
    minPlayerDistance,
    maxPlayerDistance,
    enforceSpacing
  ) {
    const margin = Math.min(config.margin, bounds.width / 3, bounds.height / 3);
    const minX = margin;
    const maxX = Math.max(margin, bounds.width - margin);
    const minY = margin;
    const maxY = Math.max(margin, bounds.height - margin);
    const candidates = [];

    for (let attempt = 0; attempt < 160; attempt += 1) {
      const candidate = {
        x: minX + Math.random() * (maxX - minX),
        y: minY + Math.random() * (maxY - minY)
      };
      const distanceFromPlayer = Math.hypot(candidate.x - player.x, candidate.y - player.y);
      const playerClearance = entity.collisionRadius + player.collisionRadius;
      const minimum = enforceSpacing ? minPlayerDistance : playerClearance;

      if (distanceFromPlayer < minimum ||
        (enforceSpacing && distanceFromPlayer > maxPlayerDistance)) {
        continue;
      }

      const overlapsBlocker = blockers.some((blocker) => {
        const distance = Math.hypot(candidate.x - blocker.x, candidate.y - blocker.y);
        const clearance = entity.collisionRadius + blocker.collisionRadius;
        const minimumBlockerDistance = enforceSpacing
          ? Math.max(config.minEnemyDistance, clearance)
          : clearance;
        return distance < minimumBlockerDistance;
      });

      if (!overlapsBlocker) {
        candidates.push(candidate);
      }
    }

    return candidates;
  }
}
