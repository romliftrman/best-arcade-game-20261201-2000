// input.js — keyboard + mouse state, converted into game coordinates.
// The canvas is letterboxed, so pointer pixels are mapped through the same
// scale the renderer uses; the sim never sees raw screen pixels.

import { VIEW_W, VIEW_H } from './config.js';

const keys = new Set();
const pressed = new Set(); // edge-triggered: cleared once per frame by the loop
let mouseX = VIEW_W / 2;
let mouseY = VIEW_H / 2 - 120;
let mouseDown = false;
let scale = 1;
let offsetX = 0;
let offsetY = 0;

export function attachInput(canvas) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left - offsetX) / scale;
    mouseY = (e.clientY - r.top - offsetY) / scale;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouseDown = true;
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left - offsetX) / scale;
    mouseY = (e.clientY - r.top - offsetY) / scale;
    if (e.button === 2) pressed.add('MouseRight');
  });
  addEventListener('pointerup', () => { mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function setViewport(s, ox, oy) {
  scale = s;
  offsetX = ox;
  offsetY = oy;
}

export function isDown(code) {
  return keys.has(code);
}

export function wasPressed(code) {
  return pressed.has(code);
}

export function clearPressed() {
  pressed.clear();
}

export function moveAxis() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function firing() {
  return mouseDown || keys.has('Space');
}

export function dashPressed() {
  return wasPressed('ShiftLeft') || wasPressed('ShiftRight') || wasPressed('MouseRight');
}

export function mouse() {
  return { x: mouseX, y: mouseY };
}
