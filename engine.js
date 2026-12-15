(function () {
  "use strict";

  const width = 1100;
  const height = 600;
  const left = 50;
  const top = 50;
  const right = width - left;
  const bottom = height - top;
  const centerX = width / 2;
  const centerY = height / 2;
  const ballRadius = 8;
  const maxPull = 165;
  const playingWidth = right - left;
  const baulk = left + playingWidth * 29 / 140;
  const dRadius = playingWidth * 11.5 / 140;
  const pinkSpot = left + 750;
  const blackSpot = right - playingWidth * 12.75 / 140;
  const pockets = [
    { x: left, y: top, r: 19 }, { x: centerX, y: top, r: 18 }, { x: right, y: top, r: 19 },
    { x: left, y: bottom, r: 19 }, { x: centerX, y: bottom, r: 18 }, { x: right, y: bottom, r: 19 },
  ];
  const table = {
    width, height, left, top, right, bottom, centerX, centerY,
    ballRadius, baulk, dRadius, pinkSpot, blackSpot, pockets,
  };

  const makeBall = (x, y, kind) => ({ x, y, vx: 0, vy: 0, kind });

  function createGame() {
    let balls = [];
    let shot = false;
    let potted = 0;

    function reset() {
      balls = [
        makeBall(baulk - 45, centerY + 35, "white"),
        makeBall(baulk, centerY - dRadius, "green"),
        makeBall(baulk, centerY, "brown"),
        makeBall(baulk, centerY + dRadius, "yellow"),
        makeBall(centerX, centerY, "blue"),
        makeBall(pinkSpot, centerY, "pink"),
        makeBall(blackSpot, centerY, "black"),
      ];
      // Five rows of reds, with the apex immediately behind the pink.
      const spacing = 2 * ballRadius + .18;
      const apex = pinkSpot + spacing + .6;
      for (let row = 0; row < 5; row++) {
        for (let column = 0; column <= row; column++) {
          const x = apex + row * spacing * Math.sqrt(3) / 2;
          const y = centerY + (column - row / 2) * spacing;
          balls.push(makeBall(x, y, "red"));
        }
      }
      shot = false;
      potted = 0;
    }

    function cueBall() {
      return balls.find(ball => ball.kind === "white");
    }

    function pullDistance(drag) {
      const ball = cueBall();
      return drag && ball ? Math.min(maxPull, Math.hypot(drag.x - ball.x, drag.y - ball.y)) : 0;
    }

    function shoot(drag) {
      const ball = cueBall();
      if (shot || !ball) return;
      const dx = ball.x - drag.x;
      const dy = ball.y - drag.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= 5) return;
      const speed = 95 + Math.min(maxPull, distance) * 5.5;
      ball.vx = dx / distance * speed;
      ball.vy = dy / distance * speed;
      shot = true;
    }

    function step(dt) {
      for (const ball of balls) {
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
      }

      const previousPotted = potted;
      balls = balls.filter(ball => {
        const inPocket = pockets.some(({ x, y, r }) => Math.hypot(ball.x - x, ball.y - y) < r - 1);
        if (inPocket && ball.kind !== "white") potted++;
        return !inPocket;
      });

      for (const ball of balls) {
        if (ball.x < left + ballRadius) {
          ball.x = left + ballRadius;
          ball.vx = Math.abs(ball.vx);
        }
        if (ball.x > right - ballRadius) {
          ball.x = right - ballRadius;
          ball.vx = -Math.abs(ball.vx);
        }
        if (ball.y < top + ballRadius) {
          ball.y = top + ballRadius;
          ball.vy = Math.abs(ball.vy);
        }
        if (ball.y > bottom - ballRadius) {
          ball.y = bottom - ballRadius;
          ball.vy = -Math.abs(ball.vy);
        }
      }

      // Equal-mass elastic impacts, with no rolling resistance.
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          if (distance >= 2 * ballRadius || distance === 0) continue;
          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = 2 * ballRadius - distance;
          a.x -= nx * overlap / 2;
          a.y -= ny * overlap / 2;
          b.x += nx * overlap / 2;
          b.y += ny * overlap / 2;
          const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (approach > 0) {
            a.vx -= approach * nx;
            a.vy -= approach * ny;
            b.vx += approach * nx;
            b.vy += approach * ny;
          }
        }
      }

      const moving = balls.some(ball => Math.hypot(ball.vx, ball.vy) > 1e-7);
      if (shot && !moving) {
        shot = false;
        if (!cueBall()) {
          const x = baulk - 45;
          let y = centerY + 35;
          while (balls.some(ball => Math.hypot(ball.x - x, ball.y - y) < 2 * ballRadius) && y < bottom - ballRadius) {
            y += 2 * ballRadius + .1;
          }
          balls.unshift(makeBall(x, y, "white"));
        }
      }
      return !shot || previousPotted !== potted;
    }

    return {
      get balls() { return balls; },
      get shot() { return shot; },
      get potted() { return potted; },
      reset, cueBall, pullDistance, shoot, step,
    };
  }

  globalThis.SnookerEngine = { table, maxPull, createGame };
}());
