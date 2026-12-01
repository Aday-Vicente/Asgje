export function updateStunParticles(character, deltaSeconds, isStunned) {
  character.stunStarParticles = character.stunStarParticles.filter((particle) => {
    particle.age += deltaSeconds;
    particle.x += particle.velocityX * deltaSeconds;
    particle.y += particle.velocityY * deltaSeconds;
    particle.rotation += particle.rotationSpeed * deltaSeconds;
    return particle.age < particle.lifetime;
  });

  if (!isStunned) {
    character.stunStarEmissionRemaining = 0;
    return;
  }

  character.stunStarEmissionRemaining -= deltaSeconds;
  if (character.stunStarEmissionRemaining > 0) {
    return;
  }

  character.stunStarEmissionRemaining = 0.14;
  character.stunStarParticles.push({
    x: character.x + (Math.random() - 0.5) * character.width * 0.6,
    y: character.y - character.height / 2 - 8,
    age: 0,
    lifetime: 0.65,
    velocityX: (Math.random() - 0.5) * 24,
    velocityY: -28 - Math.random() * 22,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 5,
    size: 5 + Math.random() * 4
  });

  if (character.stunStarParticles.length > 12) {
    character.stunStarParticles.shift();
  }
}

export function drawStunParticles(context, particles) {
  for (const particle of particles) {
    const progress = particle.age / particle.lifetime;
    const radius = particle.size * (1 - progress * 0.3);
    context.save();
    context.globalAlpha = 1 - progress;
    context.translate(particle.x, particle.y);
    context.rotate(particle.rotation);
    context.beginPath();
    for (let point = 0; point < 10; point += 1) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const pointRadius = point % 2 === 0 ? radius : radius * 0.45;
      const pointX = Math.cos(angle) * pointRadius;
      const pointY = Math.sin(angle) * pointRadius;
      if (point === 0) {
        context.moveTo(pointX, pointY);
      } else {
        context.lineTo(pointX, pointY);
      }
    }
    context.closePath();
    context.lineWidth = 2;
    context.lineJoin = "round";
    context.strokeStyle = "#000";
    context.fillStyle = "#fff";
    context.stroke();
    context.fill();
    context.restore();
  }
}
