export class ResourceController {
  constructor() {
    this.data = new Map();
    this.images = new Map();
  }

  async load() {
    const dataFiles = {
      gameConfig: "data/gameConfig.json",
      ghostStats: "data/ghostStats.json",
      dialogues: "data/dialogues.json"
    };
    const imageFiles = {
      playerIdle: "resources/characters/vetem1.png",
      playerWalk: "resources/characters/vetem2.png",
      ghost: "resources/enemies/ghost.png",
      lightOrb: "resources/objects/light.png",
      shield: "resources/objects/shield.png",
      bullet: "resources/objects/bullet.png"
    };

    await Promise.all([
      ...Object.entries(dataFiles).map(async ([key, path]) => {
        const response = await fetch(path);
        if (!response.ok) {
          throw new Error(`Could not load ${path} (${response.status}).`);
        }
        this.data.set(key, await response.json());
      }),
      ...Object.entries(imageFiles).map(async ([key, path]) => {
        this.images.set(key, await this.loadImage(path));
      })
    ]);
  }

  getData(key) {
    if (!this.data.has(key)) {
      throw new Error(`Game data "${key}" has not been loaded.`);
    }
    return this.data.get(key);
  }

  getImage(key) {
    if (!this.images.has(key)) {
      throw new Error(`Game image "${key}" has not been loaded.`);
    }
    return this.images.get(key);
  }

  loadImage(path) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => resolve(image), { once: true });
      image.addEventListener("error", () => reject(new Error(`Could not load image ${path}.`)), {
        once: true
      });
      image.src = path;
    });
  }
}
