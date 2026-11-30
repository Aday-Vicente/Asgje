import { Character } from "./Character.js";

export class Player extends Character {
  constructor(x, y, config) {
    super(x, y, config.width, config.height, config.collisionRadius);
    this.config = config;
    this.animationTime = 0;
    this.isWalking = false;
    this.isDashing = false;
    this.invulnerabilityRemaining = 0;
    this.shieldEffectRemaining = 0;
    this.dashRemaining = 0;
    this.dashCooldownRemaining = 0;
    this.lastDirectionX = 1;
    this.lastDirectionY = 0;
  }

  update(deltaSeconds, input, bounds) {
    this.dashCooldownRemaining = Math.max(0, this.dashCooldownRemaining - deltaSeconds);
    this.invulnerabilityRemaining = Math.max(
      0,
      this.invulnerabilityRemaining - deltaSeconds
    );
    this.shieldEffectRemaining = Math.max(
      0,
      this.shieldEffectRemaining - deltaSeconds
    );

    const direction = input.getMovementVector();
    this.isWalking = direction.x !== 0 || direction.y !== 0;

    if (this.isWalking) {
      const length = Math.hypot(direction.x, direction.y);
      direction.x /= length;
      direction.y /= length;
      this.lastDirectionX = direction.x;
      this.lastDirectionY = direction.y;
      this.facingLeft = direction.x < 0;
    }

    if (input.consumeDashRequest() && this.dashCooldownRemaining === 0) {
      this.dashRemaining = this.config.dash.durationSeconds;
      this.dashCooldownRemaining = this.config.dash.cooldownSeconds;
      if (!this.isWalking) {
        direction.x = this.lastDirectionX;
        direction.y = this.lastDirectionY;
      }
    }

    const isDashing = this.dashRemaining > 0;
    this.isDashing = isDashing;
    if (isDashing) {
      this.dashRemaining = Math.max(0, this.dashRemaining - deltaSeconds);
    }

    if (this.isWalking || isDashing) {
      if (!this.isWalking) {
        direction.x = this.lastDirectionX;
        direction.y = this.lastDirectionY;
      }
      const length = Math.hypot(direction.x, direction.y) || 1;
      const speed = this.config.speed * (isDashing ? this.config.dash.speedMultiplier : 1);
      this.x += (direction.x / length) * speed * deltaSeconds;
      this.y += (direction.y / length) * speed * deltaSeconds;
      this.facingLeft = direction.x < 0;
    }

    this.x = Math.min(bounds.width - this.width / 2, Math.max(this.width / 2, this.x));
    const cooldownBar = this.config.dash.cooldownBar;
    const maxY = Math.max(
      this.height / 2,
      bounds.height - this.height / 2 - cooldownBar.offsetY - cooldownBar.height
    );
    this.y = Math.min(maxY, Math.max(this.height / 2, this.y));

    if (this.isWalking) {
      this.animationTime += deltaSeconds;
    } else {
      this.animationTime = 0;
    }
  }

  get isInvulnerable() {
    return this.isDashing || this.invulnerabilityRemaining > 0;
  }

  grantInvulnerability(durationSeconds) {
    this.invulnerabilityRemaining = Math.max(
      this.invulnerabilityRemaining,
      durationSeconds
    );
  }

  grantShieldProtection(durationSeconds) {
    this.grantInvulnerability(durationSeconds);
    this.shieldEffectRemaining = Math.max(this.shieldEffectRemaining, durationSeconds);
  }

  refillDash() {
    this.dashCooldownRemaining = 0;
  }

  draw(context, resources, timeSeconds) {
    const walkingFrame = Math.floor(this.animationTime / this.config.animationFrameSeconds) % 2 === 1;
    const image = this.isWalking && walkingFrame
      ? resources.getImage("playerWalk")
      : resources.getImage("playerIdle");
    const blinkOn = !this.isDashing ||
      Math.floor(timeSeconds / this.config.dash.blinkIntervalSeconds) % 2 === 0;
    this.drawSprite(context, image, {
      flipHorizontal: this.facingLeft,
      alpha: blinkOn ? 1 : 0,
      scale: this.config.spriteScale
    });
  }

  drawDashCooldownBar(context) {
    const { cooldownBar, cooldownSeconds } = this.config.dash;
    if (this.dashCooldownRemaining <= 0 || cooldownSeconds <= 0) {
      return;
    }

    const progress = Math.max(
      0,
      Math.min(1, 1 - this.dashCooldownRemaining / cooldownSeconds)
    );
    const x = this.x - cooldownBar.width / 2;
    const y = this.y + this.height / 2 + cooldownBar.offsetY;

    context.save();
    context.fillStyle = "#333";
    context.fillRect(x, y, cooldownBar.width, cooldownBar.height);
    context.fillStyle = "#fff";
    context.fillRect(x, y, cooldownBar.width * progress, cooldownBar.height);
    context.strokeStyle = "#000";
    context.lineWidth = 2;
    context.strokeRect(x, y, cooldownBar.width, cooldownBar.height);
    context.restore();
  }

  drawShieldEffect(context, image, config) {
    if (this.shieldEffectRemaining <= 0) {
      return;
    }

    this.drawSprite(context, image, {
      alpha: config.effectOpacity,
      scale: config.effectScale
    });
  }
}
