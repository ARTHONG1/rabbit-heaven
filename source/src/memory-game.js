export const animals = ['토끼','여우','판다','개구리','병아리','고양이','코알라','사자'];

export const MEMORY_MS = 300_000;
export function memoryTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
}

export class MemoryGame {
  constructor(random = Math.random) {
    this.deck = [...animals, ...animals];
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
    this.open = [];
    this.matched = new Set();
    this.turns = 0;
  }
  get complete() { return this.matched.size === animals.length; }
  flip(i) {
    const animal = this.deck[i];
    if (!Number.isInteger(i) || !animal || this.matched.has(animal) || this.open.includes(i) || this.open.length === 2) return;
    this.open.push(i);
    if (this.open.length === 1) return 'first';
    this.turns++;
    if (this.deck[this.open[0]] !== animal) return 'miss';
    this.matched.add(animal);
    this.open = [];
    return this.complete ? 'complete' : 'match';
  }
  hideMiss() {
    if (this.open.length === 2) this.open = [];
  }
}
