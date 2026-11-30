export class DialogueController {
  constructor(element, dialogues) {
    this.element = element;
    this.messages = dialogues.messages;
    this.nextMessageIndex = 0;

    if (!Array.isArray(this.messages)) {
      throw new Error("The dialogue data must contain a message array.");
    }
  }

  showNext() {
    if (this.nextMessageIndex >= this.messages.length) {
      this.element.textContent = "";
      this.element.hidden = true;
      return;
    }

    this.element.textContent = this.messages[this.nextMessageIndex];
    this.element.hidden = false;
    this.nextMessageIndex += 1;
  }
}
