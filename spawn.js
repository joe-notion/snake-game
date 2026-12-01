// spawn.js — pure, dependency-free helpers for choosing a safe apple position.
//
// Extracted from index.html so the exact spawning logic that ships in the game
// is also exercised by the automated tests (see tests/spawn.test.js). All
// coordinates are in pixels and are multiples of the grid size, matching the
// rest of the game.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api; // Node (tests)
  } else {
    root.SnakeSpawn = api; // Browser (game)
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function cellKey(x, y) {
    return x + ',' + y;
  }

  // Return every grid cell (in pixel coordinates) NOT occupied by the snake.
  // occupiedCells: array of {x, y} pixel coordinates (snake segments). O(cols*rows).
  function getFreeCells(cols, rows, grid, occupiedCells) {
    var occupied = Object.create(null);
    for (var i = 0; i < occupiedCells.length; i++) {
      occupied[cellKey(occupiedCells[i].x, occupiedCells[i].y)] = true;
    }

    var free = [];
    for (var row = 0; row < rows; row++) {
      for (var col = 0; col < cols; col++) {
        var x = col * grid;
        var y = row * grid;
        if (!occupied[cellKey(x, y)]) {
          free.push({ x: x, y: y });
        }
      }
    }
    return free;
  }

  // Pick a uniformly random free cell for the apple, or null when the board is
  // completely full. This enumerates the free cells once (O(cols*rows)) and
  // selects by index, so it never degrades into an unbounded "retry until valid"
  // loop no matter how long the snake is.
  //
  // rng defaults to Math.random and can be injected for deterministic tests.
  function pickApple(cols, rows, grid, occupiedCells, rng) {
    rng = rng || Math.random;
    var free = getFreeCells(cols, rows, grid, occupiedCells);
    if (free.length === 0) {
      return null;
    }
    var index = Math.floor(rng() * free.length);
    if (index >= free.length) {
      index = free.length - 1; // guard against rng() returning exactly 1
    }
    return free[index];
  }

  return {
    cellKey: cellKey,
    getFreeCells: getFreeCells,
    pickApple: pickApple
  };
});
