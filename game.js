(function () {
  "use strict";

  const { table, maxPull, createGame } = globalThis.SnookerEngine;
  const canvas = document.getElementById("table");
  const status = document.getElementById("status");
  const readyMessage = status.textContent;
  const meter = document.getElementById("power");
  const pottedCount = document.getElementById("potted");
  const game = createGame();
  const draw = globalThis.SnookerArt.createRenderer(canvas);
  const timeStep = 1 / 300;
  let drag = null;
  let previousTime = 0;
  let accumulator = 0;

  function update() {
    const message = game.shot ? "Waiting for the balls to stop…" : readyMessage;
    if (status.textContent !== message) status.textContent = message;
    meter.style.width = 100 * game.pullDistance(drag) / maxPull + "%";
    pottedCount.textContent = game.potted;
    canvas.style.cursor = game.shot ? "default" : drag ? "grabbing" : "crosshair";
  }

  function reset() {
    game.reset();
    drag = null;
    accumulator = 0;
    update();
    draw(game, drag);
  }

  function coords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * table.width / rect.width,
      y: (event.clientY - rect.top) * table.height / rect.height,
    };
  }

  canvas.addEventListener("pointerdown", event => {
    if (game.shot || drag || !game.cueBall()) return;
    event.preventDefault();
    drag = coords(event);
    canvas.setPointerCapture(event.pointerId);
    update();
  });
  canvas.addEventListener("pointermove", event => {
    if (!drag) return;
    drag = coords(event);
    update();
  });
  canvas.addEventListener("pointerup", event => {
    if (!drag) return;
    game.shoot(coords(event));
    drag = null;
    update();
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
    update();
  });
  document.getElementById("reset").addEventListener("click", reset);

  function tick(time) {
    if (previousTime) {
      accumulator += Math.min(.1, (time - previousTime) / 1000);
      while (accumulator >= timeStep) {
        if (game.shot && game.step(timeStep)) update();
        accumulator -= timeStep;
      }
    }
    previousTime = time;
    draw(game, drag);
    requestAnimationFrame(tick);
  }

  reset();
  requestAnimationFrame(tick);
}());
