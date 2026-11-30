export class Entity {
  constructor(x, y, width, height, collisionRadius) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.collisionRadius = collisionRadius;
    this.active = true;
  }

  drawSprite(context, image, options = {}) {
    if (!image || !this.active) {
      return;
    }

    const {
      flipHorizontal = false,
      rotation = 0,
      alpha = 1,
      scale = 1
    } = options;

    context.save();
    context.globalAlpha = alpha;
    context.translate(this.x, this.y);
    context.rotate(rotation);
    context.scale(flipHorizontal ? -scale : scale, scale);
    context.drawImage(image, -this.width / 2, -this.height / 2, this.width, this.height);
    context.restore();
  }

  isOutside(width, height, padding = 0) {
    return this.x < -padding || this.x > width + padding ||
      this.y < -padding || this.y > height + padding;
  }
}
