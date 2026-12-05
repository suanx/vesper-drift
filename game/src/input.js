// Keyboard + mouse: WASD/arrows thrust, Shift boosts, X brakes, Space scans,
// E docks. Clicking a world selects it; holding the mouse thrusts toward it.
export function createInput(canvas, handlers) {
  const keys = new Set();
  const input = { ax: 0, ay: 0, boost: false, brake: false, mouseDown: false, mouseX: 0, mouseY: 0 };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ') handlers.onScan();
    if (key === 'e' || key === 'enter') handlers.onDock();
    if (key === 'r') handlers.onRestart();
    if (key === 'p' || key === 'escape') handlers.onPause();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

  canvas.addEventListener('pointerdown', (event) => {
    const point = toCanvas(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    if (handlers.onPointer(point)) return; // a button or a world took the click
    input.mouseDown = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toCanvas(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });

  // Fold the held keys (and mouse thrust) into one thrust vector per frame.
  input.poll = (ship) => {
    let ax = 0;
    let ay = 0;
    if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
    if (keys.has('d') || keys.has('arrowright')) ax += 1;
    if (keys.has('w') || keys.has('arrowup')) ay -= 1;
    if (keys.has('s') || keys.has('arrowdown')) ay += 1;
    if (input.mouseDown) {
      const dx = input.mouseX - ship.x;
      const dy = input.mouseY - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 24) { ax = dx / dist; ay = dy / dist; }
    }
    input.ax = ax;
    input.ay = ay;
    input.boost = keys.has('shift');
    input.brake = keys.has('x') || keys.has('control');
    return input;
  };
  return input;
}
