import assert from 'node:assert/strict';
import { createPointerLock } from '../Games/Capital Drive/pointer-lock.js';

// Minimal DOM stub: canvas owns a fake document so no jsdom is needed.
function makeDom({ focused = true } = {}) {
  const docListeners = new Map(), canvasListeners = new Map();
  const calls = { request: 0, exit: 0 };
  const doc = {
    pointerLockElement: null,
    hasFocus: () => focused,
    addEventListener: (type, fn) => docListeners.set(type, [...(docListeners.get(type) || []), fn]),
    removeEventListener: (type, fn) => docListeners.set(type, (docListeners.get(type) || []).filter(f => f !== fn)),
    exitPointerLock() { calls.exit++; doc.pointerLockElement = null; doc.emit('pointerlockchange'); },
    emit: (type, event) => { for (const fn of docListeners.get(type) || []) fn(event); },
  };
  const canvas = {
    ownerDocument: doc,
    requestPointerLock() { calls.request++; doc.pointerLockElement = canvas; doc.emit('pointerlockchange'); },
    addEventListener: (type, fn) => canvasListeners.set(type, [...(canvasListeners.get(type) || []), fn]),
    removeEventListener: (type, fn) => canvasListeners.set(type, (canvasListeners.get(type) || []).filter(f => f !== fn)),
    emit: (type, event) => { for (const fn of canvasListeners.get(type) || []) fn(event); },
  };
  return { doc, canvas, calls };
}

// (a) lock requested only when enabled, no menu open and the page has focus.
{
  const foot = [], orbit = [];
  const state = { enabled: true, menu: false, mode: 'foot' };
  const { canvas, calls } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => state.enabled, isMenuOpen: () => state.menu, mode: () => state.mode, onFootLook: (x, y) => foot.push([x, y]), onOrbitLook: (x, y) => orbit.push([x, y]) });
  assert.equal(lock.lock(), true);
  assert.equal(calls.request, 1);
  // Second lock while already locked is a no-op.
  assert.equal(lock.lock(), false);
  assert.equal(calls.request, 1);
}
{
  const { canvas, calls } = makeDom({ focused: false });
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, onLook: () => {} });
  assert.equal(lock.lock(), false, 'blur blocks the request');
  assert.equal(calls.request, 0);
}
{
  const { canvas, calls } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => true, onLook: () => {} });
  assert.equal(lock.lock(), false, 'menus never take the pointer');
  assert.equal(calls.request, 0);
}

// (b) a menu opening releases the pointer through the per-frame update poll.
{
  const { canvas, calls, doc } = makeDom();
  const state = { menu: false };
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => state.menu, onLook: () => {} });
  assert.equal(lock.lock(), true);
  state.menu = true;
  lock.update();
  assert.equal(calls.exit, 1, 'pause dialog forces exitPointerLock');
  assert.equal(lock.snapshot().locked, false);
  assert.equal(lock.snapshot().menuOpen, true);
}

// (c) movement deltas route to the foot or orbit callback by mode.
{
  const foot = [], orbit = [];
  const { canvas } = makeDom();
  const state = { mode: 'foot' };
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, mode: () => state.mode, onFootLook: (x, y) => foot.push([x, y]), onOrbitLook: (x, y) => orbit.push([x, y]) });
  lock.lock();
  canvas.emit('mousemove', { movementX: 12, movementY: -4 });
  state.mode = 'orbit';
  canvas.emit('mousemove', { movementX: 6, movementY: 2 });
  assert.deepEqual(foot, [[12, -4]]);
  assert.deepEqual(orbit, [[6, 2]]);
  // Deltas are ignored once a menu is open, even if the lock lingers.
  const menuLock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => true, onLook: () => assert.fail('no look while a menu is open') });
  menuLock.lock?.();
  canvas.emit('mousemove', { movementX: 5, movementY: 5 });
}

// (d) the setting turned OFF never requests the lock; drag-look is untouched.
{
  const { canvas, calls } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => false, isMenuOpen: () => false, onLook: () => {} });
  assert.equal(lock.lock(), false);
  assert.equal(calls.request, 0);
  assert.equal(lock.snapshot().enabled, false);
}

// (e) pointerlockerror disables the lock for the whole session.
{
  const { canvas, calls, doc } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, onLook: () => {} });
  assert.equal(lock.lock(), true);
  doc.emit('pointerlockerror');
  assert.equal(lock.snapshot().sessionDisabled, true);
  assert.equal(lock.lock(), false, 'no further requests after the error');
  assert.equal(calls.request, 1);
}

// (f) ESC exit without a menu: no auto re-lock, the next gesture re-locks.
{
  const { canvas, calls, doc } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, onLook: () => {} });
  lock.lock();
  doc.pointerLockElement = null; // ESC released the pointer.
  doc.emit('pointerlockchange');
  assert.equal(lock.snapshot().locked, false);
  lock.update();
  assert.equal(calls.request, 1, 'update never re-locks on its own');
  assert.equal(lock.lock(), true, 'the next canvas click re-locks from a gesture');
  assert.equal(calls.request, 2);
}

// (g) snapshot is exact and dispose removes listeners and releases the pointer.
{
  const foot = [];
  const { canvas, doc } = makeDom();
  let aimed = null;
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, mode: () => 'foot', onFootLook: (x, y) => foot.push([x, y]), onAim: value => { aimed = value; } });
  lock.lock();
  canvas.emit('mousedown', { button: 2 });
  assert.equal(aimed, true, 'right-button aim still fires on a locked canvas');
  const snap = lock.snapshot();
  assert.deepEqual(Object.keys(snap).sort(), ['aiming', 'enabled', 'locked', 'menuOpen', 'sessionDisabled', 'supported']);
  assert.ok(Object.isFrozen(snap));
  assert.deepEqual({ supported: snap.supported, locked: snap.locked, sessionDisabled: snap.sessionDisabled, aiming: snap.aiming, menuOpen: snap.menuOpen, enabled: snap.enabled },
    { supported: true, locked: true, sessionDisabled: false, aiming: true, menuOpen: false, enabled: true });
  lock.dispose();
  assert.equal(doc.pointerLockElement, null, 'dispose releases the pointer');
  canvas.emit('mousemove', { movementX: 9, movementY: 9 });
  canvas.emit('mouseup', { button: 2 });
  assert.deepEqual(foot, [], 'no callbacks after dispose');
  assert.equal(aimed, false, 'releasing the pointer clears the aim state');
  // Missing requestPointerLock never throws: drag-look stays the fallback.
  const bare = createPointerLock({ canvas: { ownerDocument: doc }, enabled: () => true, isMenuOpen: () => false, onLook: () => {} });
  assert.equal(bare.lock(), false);
  bare.update(); bare.unlock(); bare.dispose();
}

// The generic onLook fashion routes every delta when no mode split is given.
{
  const deltas = [];
  const { canvas } = makeDom();
  const lock = createPointerLock({ canvas, enabled: () => true, isMenuOpen: () => false, onLook: (x, y) => deltas.push([x, y]) });
  lock.lock();
  canvas.emit('mousemove', { movementX: 3, movementY: 7 });
  assert.deepEqual(deltas, [[3, 7]]);
}

console.log('Capital pointer lock: gesture gating, menu release, foot/orbit routing, session error fallback, ESC relock rules and dispose passed');
