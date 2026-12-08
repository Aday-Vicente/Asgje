export class InputController {
  constructor(target = window) {
    this.target = target;
    this.keysDown = new Set();
    this.dashRequested = false;
    this.backflipRequested = false;
    this.chainRequested = false;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.target.addEventListener("keydown", this.handleKeyDown);
    this.target.addEventListener("keyup", this.handleKeyUp);
    this.target.addEventListener("blur", () => this.keysDown.clear());
  }

  getMovementVector() {
    return {
      x: Number(this.keysDown.has("KeyD")) - Number(this.keysDown.has("KeyA")),
      y: Number(this.keysDown.has("KeyS")) - Number(this.keysDown.has("KeyW"))
    };
  }

  consumeDashRequest() {
    const requested = this.dashRequested;
    this.dashRequested = false;
    return requested;
  }

  consumeBackflipRequest() {
    const requested = this.backflipRequested;
    this.backflipRequested = false;
    return requested;
  }

  consumeChainRequest() {
    const requested = this.chainRequested;
    this.chainRequested = false;
    return requested;
  }

  handleKeyDown(event) {
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "Space", "KeyE"].includes(event.code)) {
      event.preventDefault();
    }

    this.keysDown.add(event.code);
    if (event.code === "ShiftLeft" && !event.repeat) {
      this.dashRequested = true;
    }
    if (event.code === "Space" && !event.repeat) {
      this.backflipRequested = true;
    }
    if (event.code === "KeyE" && !event.repeat) {
      this.chainRequested = true;
    }
  }

  handleKeyUp(event) {
    this.keysDown.delete(event.code);
  }
}
