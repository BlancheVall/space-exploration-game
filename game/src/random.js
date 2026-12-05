// Starlight Survey — a small deterministic random source (mulberry32) so the
// same seed always builds the same star system, while every run still feels
// like a fresh survey when the seed changes.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element from `list` using the seeded random, without mutating it.
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

// A number in [min, max) from the seeded random.
export function range(random, min, max) {
  return min + random() * (max - min);
}
