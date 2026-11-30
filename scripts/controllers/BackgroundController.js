export class BackgroundController {
  constructor(config) {
    this.config = config;
    this.elapsed = 0;
    this.renderElapsed = 0;
    this.renderIntervalSeconds = 1 / 15;
    this.canvas = document.createElement("canvas");
    this.canvas.width = config.width;
    this.canvas.height = config.height;
    this.context = this.canvas.getContext("2d");
    this.imageData = this.context.createImageData(config.width, config.height);
    this.gradients = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [Math.SQRT1_2, Math.SQRT1_2],
      [-Math.SQRT1_2, Math.SQRT1_2],
      [Math.SQRT1_2, -Math.SQRT1_2],
      [-Math.SQRT1_2, -Math.SQRT1_2]
    ];
    this.renderNoise();
  }

  update(deltaSeconds) {
    this.elapsed += deltaSeconds;
    this.renderElapsed += deltaSeconds;
    if (this.renderElapsed >= this.renderIntervalSeconds) {
      this.renderElapsed %= this.renderIntervalSeconds;
      this.renderNoise();
    }
  }

  draw(context, width, height) {
    context.save();
    context.globalCompositeOperation = "screen";
    context.globalAlpha = this.config.opacity;
    context.imageSmoothingEnabled = true;
    context.drawImage(this.canvas, 0, 0, width, height);
    context.restore();
  }

  renderNoise() {
    const { width, height, scale, driftX, driftY, detailStrength } = this.config;
    const { lowIntensity, highIntensity } = this.config;
    const pixels = this.imageData.data;
    const offsetX = this.elapsed * driftX;
    const offsetY = this.elapsed * driftY;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const noiseX = (x / width) * scale + offsetX;
        const noiseY = (y / height) * scale + offsetY;
        const baseNoise = this.perlin(noiseX, noiseY);
        const detailNoise = this.perlin(noiseX * 2 + 19.7, noiseY * 2 - 8.3);
        const combinedNoise = (baseNoise + detailNoise * detailStrength) /
          (1 + detailStrength);
        const intensity = Math.max(0, Math.min(1, (combinedNoise + 1) / 2));
        const colorMix = intensity * intensity * (3 - 2 * intensity);
        const pixelIndex = (y * width + x) * 4;
        const shade = Math.round(lowIntensity + (highIntensity - lowIntensity) * colorMix);
        pixels[pixelIndex] = shade;
        pixels[pixelIndex + 1] = shade;
        pixels[pixelIndex + 2] = shade;
        pixels[pixelIndex + 3] = 255;
      }
    }

    this.context.putImageData(this.imageData, 0, 0);
  }

  perlin(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const localX = x - x0;
    const localY = y - y0;
    const fadeX = this.fade(localX);
    const fadeY = this.fade(localY);

    const topLeft = this.gradientDot(x0, y0, localX, localY);
    const topRight = this.gradientDot(x0 + 1, y0, localX - 1, localY);
    const bottomLeft = this.gradientDot(x0, y0 + 1, localX, localY - 1);
    const bottomRight = this.gradientDot(x0 + 1, y0 + 1, localX - 1, localY - 1);

    const top = this.interpolate(topLeft, topRight, fadeX);
    const bottom = this.interpolate(bottomLeft, bottomRight, fadeX);
    return this.interpolate(top, bottom, fadeY) * 1.4;
  }

  gradientDot(x, y, offsetX, offsetY) {
    const gradient = this.gradients[this.hash(x, y) % this.gradients.length];
    return gradient[0] * offsetX + gradient[1] * offsetY;
  }

  hash(x, y) {
    let value = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return (value ^ (value >>> 16)) >>> 0;
  }

  fade(value) {
    return value * value * value * (value * (value * 6 - 15) + 10);
  }

  interpolate(start, end, amount) {
    return start + (end - start) * amount;
  }
}
