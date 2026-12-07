const MAX_STUN_PARTICLES = 24;
const STUN_BURST_PARTICLE_COUNT = 12;

function createStunParticle(x, y, velocityX, velocityY) {
  return {
    x,
    y,
    age: 0,
    lifetime: 0.65,
    velocityX,
    velocityY,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 5,
    size: 5 + Math.random() * 4
  };
}

export function emitStunBurst(character) {
  const originY = character.y - character.height * 0.25;

  for (let index = 0; index < STUN_BURST_PARTICLE_COUNT; index += 1) {
    const angle = index * Math.PI * 2 / STUN_BURST_PARTICLE_COUNT +
      (Math.random() - 0.5) * 0.3;
    const speed = 75 + Math.random() * 55;
    const offset = (Math.random() - 0.5) * character.width * 0.2;
    character.stunStarParticles.push(createStunParticle(
      character.x + Math.cos(angle) * offset,
      originY + Math.sin(angle) * offset,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed
    ));
  }

  if (character.stunStarParticles.length > MAX_STUN_PARTICLES) {
    character.stunStarParticles =
      character.stunStarParticles.slice(-MAX_STUN_PARTICLES);
  }
}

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
  character.stunStarParticles.push(createStunParticle(
    character.x + (Math.random() - 0.5) * character.width * 0.6,
    character.y - character.height / 2 - 8,
    (Math.random() - 0.5) * 24,
    -28 - Math.random() * 22
  ));

  if (character.stunStarParticles.length > MAX_STUN_PARTICLES) {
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
