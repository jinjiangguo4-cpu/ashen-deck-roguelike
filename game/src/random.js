// random.js — deterministic seeded randomness for Ashen Deck.
// Every run, map, shuffle and enemy intent flows from one seed, so a seed
// string fully reproduces a run (the title screen shows and accepts seeds).

/** Hash any seed text into a 32-bit integer (xmur3-style finalizer). */
export function hashSeed(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

/** A small fast PRNG (mulberry32) with the helpers the game needs. */
export class Rng {
  constructor(seedText) {
    this.state = hashSeed(String(seedText)) || 1;
    this.seedText = String(seedText);
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [min, max], both ends included. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  chance(p) {
    return this.next() < p;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  /** Weighted pick: entries are [value, weight] pairs. */
  weighted(pairs) {
    let total = 0;
    for (const [, w] of pairs) total += w;
    let roll = this.next() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll <= 0) return value;
    }
    return pairs[pairs.length - 1][0];
  }

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /** n distinct items sampled without replacement. */
  sample(list, n) {
    return this.shuffle([...list]).slice(0, n);
  }

  /** A child stream for a named purpose, derived from the current state. */
  fork(label) {
    return new Rng(`${this.seedText}:${label}:${this.state}`);
  }
}
