export class PhaseController {
  constructor(stats, shieldConfig, bossConfig) {
    this.stats = stats;
    this.shieldConfig = shieldConfig;
    this.bossConfig = bossConfig;
    this.currentPhase = 1;
  }

  advance() {
    this.currentPhase += 1;
    return this.getStats();
  }

  getStats() {
    const isBoss = this.currentPhase % this.bossConfig.phaseInterval === 0;
    return {
      phase: this.currentPhase,
      spawn: isBoss
        ? this.currentPhase / this.bossConfig.phaseInterval
        : this.calculate("spawn"),
      isBoss,
      followSpeed: this.calculate("followSpeed"),
      burstShot: this.calculate("burstShot"),
      bulletSpeed: this.calculate("bulletSpeed"),
      bulletPrecision: this.calculate("bulletPrecision"),
      shieldDistance: this.getShieldDistance()
    };
  }

  getShieldDistance(phase = this.currentPhase) {
    const config = this.shieldConfig.shieldDistance;
    if (phase < this.shieldConfig.spawnPhase) {
      return null;
    }

    return Math.max(
      config.minimum,
      config.initial - (phase - this.shieldConfig.spawnPhase) * config.decreasePerPhase
    );
  }

  calculate(statName) {
    const rule = this.stats.difficulty[statName];
    if (!rule) {
      throw new Error(`Missing difficulty configuration for "${statName}".`);
    }

    if (this.currentPhase < rule.startPhase) {
      return rule.inactiveValue ?? rule.initial;
    }

    const increases = this.currentPhase < rule.firstIncreasePhase
      ? 0
      : Math.floor((this.currentPhase - rule.firstIncreasePhase) / rule.interval) + 1;
    const value = rule.initial + increases * rule.increment;
    return rule.maximum === undefined ? value : Math.min(rule.maximum, value);
  }
}
