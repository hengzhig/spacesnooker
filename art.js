(function () {
  "use strict";

  const { table } = globalThis.SnookerEngine;
  const {
    width: worldWidth, left, right, top, bottom, centerX, centerY, ballRadius,
    baulk: baulkPosition, dRadius, pinkSpot, blackSpot, pockets,
  } = table;

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    const toPixel = value => Math.round(value * canvas.width / worldWidth);
    const tableSurface = document.createElement('canvas');
    tableSurface.width = canvas.width;
    tableSurface.height = canvas.height;

    // Every mark lands on the canvas pixel grid. The simulation keeps its original coordinates.
    function pixelLine(target, x, y, endX, endY, dash = 0, size = 1) {
      const dx = Math.abs(endX - x);
      const dy = -Math.abs(endY - y);
      const sx = x < endX ? 1 : -1;
      const sy = y < endY ? 1 : -1;
      let error = dx + dy;
      let index = 0;
      while (true) {
        if (!dash || index % (dash * 2) < dash) target.fillRect(x, y, size, size);
        if (x === endX && y === endY) break;
        const doubledError = 2 * error;
        if (doubledError >= dy) { error += dy; x += sx; }
        if (doubledError <= dx) { error += dx; y += sy; }
        index++;
      }
    }

    function pixelDisk(target, x, y, radius) {
      for (let row = -radius; row <= radius; row++) {
        const halfWidth = Math.floor(Math.sqrt(radius * radius - row * row));
        target.fillRect(x - halfWidth, y + row, 2 * halfWidth + 1, 1);
      }
    }

    function drawTable() {
      const table = tableSurface.getContext('2d');
      const width = tableSurface.width;
      const height = tableSurface.height;
      table.fillStyle = '#000';
      table.fillRect(0, 0, width, height);
      table.fillStyle = '#fff';

      for (const [inset, corner] of [[2, 9], [5, 8], [14, 7]]) {
        const right = width - 1 - inset;
        const bottom = height - 1 - inset;
        const corners = [
          [inset + corner, inset], [right - corner, inset],
          [right, inset + corner], [right, bottom - corner],
          [right - corner, bottom], [inset + corner, bottom],
          [inset, bottom - corner], [inset, inset + corner],
        ];
        for (let index = 0; index < corners.length; index++) {
          pixelLine(table, ...corners[index], ...corners[(index + 1) % corners.length]);
        }
      }

      const gap = 22;
      const rails = [
        [left + gap, centerX - gap, top, -1, false], [centerX + gap, right - gap, top, -1, false],
        [left + gap, centerX - gap, bottom, 1, false], [centerX + gap, right - gap, bottom, 1, false],
        [top + gap, bottom - gap, left, -1, true], [top + gap, bottom - gap, right, 1, true],
      ];
      for (const [start, end, edge, direction, vertical] of rails) {
        for (let row = 0; row <= 7; row++) {
          const offset = Math.round((7 - row) * 4 / 7);
          const from = toPixel(start) + offset;
          const to = toPixel(end) - offset;
          const cross = toPixel(edge) + row * direction;
          const rim = row === 0 || row === 7;
          if (rim) {
            if (vertical) table.fillRect(cross, from, 1, to - from + 1);
            else table.fillRect(from, cross, to - from + 1, 1);
          } else {
            table.fillRect(vertical ? cross : from, vertical ? from : cross, 1, 1);
            table.fillRect(vertical ? cross : to, vertical ? to : cross, 1, 1);
          }
        }
      }

      const baulk = toPixel(baulkPosition);
      pixelLine(table, baulk, toPixel(top), baulk, toPixel(bottom), 2);
      let lastX = baulk;
      let lastY = toPixel(centerY + dRadius);
      for (let index = 1; index <= 64; index++) {
        const angle = Math.PI / 2 + Math.PI * index / 64;
        const x = toPixel(baulkPosition + dRadius * Math.cos(angle));
        const y = toPixel(centerY + dRadius * Math.sin(angle));
        pixelLine(table, lastX, lastY, x, y);
        lastX = x;
        lastY = y;
      }
      for (const x of [centerX, pinkSpot, blackSpot]) table.fillRect(toPixel(x), toPixel(centerY), 1, 1);

      for (const pocket of pockets) {
        const x = toPixel(pocket.x);
        const y = toPixel(pocket.y);
        const radius = toPixel(pocket.r + 4);
        table.fillStyle = '#fff';
        pixelDisk(table, x, y, radius);
        table.fillStyle = '#000';
        pixelDisk(table, x, y, radius - 1);
      }
    }

    const ballOutline = [
      '..####..', '.######.', '########', '########',
      '########', '########', '.######.', '..####..',
    ];
    const ballMarkings = {
      white:  ['......', '......', '......', '......', '......', '......'],
      red:    ['......', '......', '....#.', '..###.', '.####.', '..##..'],
      green:  ['......', '..#...', '..#...', '..#...', '..#...', '......'],
      brown:  ['......', '......', '.####.', '.####.', '......', '......'],
      yellow: ['......', '......', '...#..', '..###.', '...#..', '......'],
      blue:   ['......', '....#.', '...#..', '..#...', '.#....', '......'],
      pink:   ['......', '.#..#.', '......', '.#..#.', '......', '......'],
      black:  ['.####.', '..####', '#.####', '######', '######', '.####.'],
    };

    function drawBall(ball) {
      const x = toPixel(ball.x) - 4;
      const y = toPixel(ball.y) - 4;
      const markings = ballMarkings[ball.kind];
      for (let row = 0; row < ballOutline.length; row++) {
        const outline = ballOutline[row];
        for (let column = 0; column < outline.length; column++) {
          if (outline[column] === '.') continue;
          ctx.fillStyle = markings[row - 1]?.[column - 1] === '#' ? '#000' : '#fff';
          ctx.fillRect(x + column, y + row, 1, 1);
        }
      }
    }

    function drawCue(ball, drag, pullDistance) {
      const dx = drag ? ball.x - drag.x : pinkSpot - ball.x;
      const dy = drag ? ball.y - drag.y : centerY - ball.y;
      const length = Math.hypot(dx, dy) || 1;
      const ux = dx / length;
      const uy = dy / length;
      const tail = ballRadius + 10 + pullDistance * .45;
      const point = distance => [toPixel(ball.x + ux * distance), toPixel(ball.y + uy * distance)];

      ctx.save();
      ctx.beginPath();
      ctx.rect(toPixel(left), toPixel(top), toPixel(right - left), toPixel(bottom - top));
      ctx.clip();
      ctx.fillStyle = '#fff';
      pixelLine(ctx, ...point(ballRadius + 6), ...point(240), 2);
      pixelLine(ctx, ...point(-tail), ...point(-tail - 143));
      pixelLine(ctx, ...point(-tail - 143), ...point(-tail - 190), 0, 2);
      ctx.restore();
    }

    function draw(game, drag) {
      ctx.drawImage(tableSurface, 0, 0);
      const ball = game.cueBall();
      if (!game.shot && ball) drawCue(ball, drag, game.pullDistance(drag));
      for (const ball of game.balls) drawBall(ball);
    }

    drawTable();
    return draw;
  }

  globalThis.SnookerArt = { createRenderer };
}());
