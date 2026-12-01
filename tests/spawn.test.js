'use strict';

// Automated tests for the apple-spawning logic. These import the exact module
// (spawn.js) that the game ships, so passing here proves the shipped behaviour.
// Run with: npm test  (uses Node's built-in test runner, no dependencies).

const test = require('node:test');
const assert = require('node:assert/strict');
const { getFreeCells, pickApple, cellKey } = require('../spawn.js');

const GRID = 16;
const COLS = 25;
const ROWS = 25;

// Small deterministic RNG (mulberry32) so tests are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build a snake of `length` distinct cells using a seeded RNG.
function randomSnake(length, rng) {
  const seen = Object.create(null);
  const cells = [];
  while (cells.length < length) {
    const x = Math.floor(rng() * COLS) * GRID;
    const y = Math.floor(rng() * ROWS) * GRID;
    const key = cellKey(x, y);
    if (!seen[key]) {
      seen[key] = true;
      cells.push({ x, y });
    }
  }
  return cells;
}

function occupiedSet(cells) {
  const set = Object.create(null);
  for (const c of cells) set[cellKey(c.x, c.y)] = true;
  return set;
}

test('apple never spawns on the snake across many random states', () => {
  const rng = mulberry32(12345);
  for (let iter = 0; iter < 5000; iter++) {
    const length = 1 + Math.floor(rng() * (COLS * ROWS - 2));
    const snake = randomSnake(length, rng);
    const occupied = occupiedSet(snake);

    const apple = pickApple(COLS, ROWS, GRID, snake, rng);
    assert.ok(apple, 'expected an apple when free cells exist');
    assert.ok(!occupied[cellKey(apple.x, apple.y)],
      'apple landed on a snake segment');
    assert.ok(apple.x >= 0 && apple.x < COLS * GRID, 'apple x in bounds');
    assert.ok(apple.y >= 0 && apple.y < ROWS * GRID, 'apple y in bounds');
    assert.equal(apple.x % GRID, 0, 'apple x aligned to grid');
    assert.equal(apple.y % GRID, 0, 'apple y aligned to grid');
  }
});

test('apple never equals the head (initial-spawn scenario)', () => {
  const rng = mulberry32(999);
  for (let iter = 0; iter < 2000; iter++) {
    const head = {
      x: Math.floor(rng() * COLS) * GRID,
      y: Math.floor(rng() * ROWS) * GRID,
    };
    const apple = pickApple(COLS, ROWS, GRID, [head], rng);
    assert.ok(apple);
    assert.ok(!(apple.x === head.x && apple.y === head.y),
      'apple spawned on the head');
  }
});

test('getFreeCells count = total cells minus unique occupied cells', () => {
  const rng = mulberry32(42);
  for (let iter = 0; iter < 500; iter++) {
    const length = Math.floor(rng() * (COLS * ROWS));
    const snake = randomSnake(length, rng);
    const unique = Object.keys(occupiedSet(snake)).length;
    const free = getFreeCells(COLS, ROWS, GRID, snake);
    assert.equal(free.length, COLS * ROWS - unique);
  }
});

test('nearly full board: only the single free cell is ever chosen', () => {
  // Occupy every cell except (10*GRID, 7*GRID).
  const freeCell = { x: 10 * GRID, y: 7 * GRID };
  const snake = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * GRID;
      const y = row * GRID;
      if (!(x === freeCell.x && y === freeCell.y)) snake.push({ x, y });
    }
  }
  assert.equal(snake.length, COLS * ROWS - 1);

  const rng = mulberry32(7);
  for (let iter = 0; iter < 1000; iter++) {
    const apple = pickApple(COLS, ROWS, GRID, snake, rng);
    assert.deepEqual(apple, freeCell);
  }
});

test('full board returns null (no free cells -> win/end state, no infinite loop)', () => {
  const snake = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      snake.push({ x: col * GRID, y: row * GRID });
    }
  }
  assert.equal(snake.length, COLS * ROWS);
  assert.equal(pickApple(COLS, ROWS, GRID, snake), null);
});

test('deterministic: same seed + same state yields the same apple', () => {
  const snake = randomSnake(100, mulberry32(3));
  const a = pickApple(COLS, ROWS, GRID, snake, mulberry32(2024));
  const b = pickApple(COLS, ROWS, GRID, snake, mulberry32(2024));
  assert.deepEqual(a, b);
});

test('performance: 625-cell board stays fast even for a very long snake', () => {
  // Long snake (half the board). 10k spawns should complete well under a second;
  // this guards against regressions back into an unbounded retry loop.
  const snake = randomSnake(Math.floor((COLS * ROWS) / 2), mulberry32(55));
  const rng = mulberry32(88);
  const start = Date.now();
  for (let i = 0; i < 10000; i++) {
    const apple = pickApple(COLS, ROWS, GRID, snake, rng);
    assert.ok(apple);
  }
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 2000, 'spawning 10k times took ' + elapsed + 'ms');
});
