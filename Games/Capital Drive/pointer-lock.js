// Optional pointer-lock mouse look. Menus always release the pointer; the
// existing drag-to-look path stays as the fallback whenever the browser denies
// the lock, the player turns it off, or ESC frees the mouse. Lock is only ever
// requested from a user gesture (the canvas pointerdown handler in script.js).
export function createPointerLock({ canvas, isMenuOpen, enabled, mode, onLook, onFootLook, onOrbitLook, onAim } = {}) {
  const doc = canvas?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
  const supported = !!doc && !!canvas && typeof canvas.requestPointerLock === 'function';
  const menuOpen = () => (isMenuOpen ? !!isMenuOpen() : false);
  const enabledNow = () => (enabled ? !!enabled() : true);
  let locked = false, sessionDisabled = false, aiming = false;

  function exitLock() {
    if (!doc) return;
    try { if (doc.pointerLockElement === canvas && typeof doc.exitPointerLock === 'function') doc.exitPointerLock(); } catch { /* drag-look stays the fallback */ }
  }
  function lock() {
    if (!supported || sessionDisabled || locked || !enabledNow() || menuOpen()) return false;
    if (typeof doc.hasFocus === 'function' && !doc.hasFocus()) return false;
    try { canvas.requestPointerLock(); } catch { sessionDisabled = true; return false; }
    return true;
  }
  function unlock() { exitLock(); }
  // Per-frame menu check: opening a pause dialog or hiding the tab releases the pointer.
  function update() { if (locked && menuOpen()) exitLock(); }
  function snapshot() { return Object.freeze({ supported, locked, sessionDisabled, aiming, menuOpen: menuOpen(), enabled: enabledNow() }); }

  function onLockChange() {
    locked = !!doc && doc.pointerLockElement === canvas;
    if (!locked && aiming) { aiming = false; onAim?.(false); }
  }
  function onLockError() { sessionDisabled = true; locked = false; }
  function onMouseMove(event) {
    if (!locked || menuOpen()) return;
    const dx = Number.isFinite(event?.movementX) ? event.movementX : 0;
    const dy = Number.isFinite(event?.movementY) ? event.movementY : 0;
    if (!dx && !dy) return;
    if (onFootLook && mode?.() === 'foot') onFootLook(dx, dy);
    else if (onOrbitLook && mode?.() === 'orbit') onOrbitLook(dx, dy);
    else onLook?.(dx, dy);
  }
  function onAimDown(event) { if (locked && event?.button === 2 && onAim) { aiming = true; onAim(true); } }
  function onAimUp(event) { if (aiming && event?.button === 2) { aiming = false; onAim(false); } }

  if (supported && doc) {
    doc.addEventListener('pointerlockchange', onLockChange);
    doc.addEventListener('pointerlockerror', onLockError);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onAimDown);
    canvas.addEventListener('mouseup', onAimUp);
  }
  function dispose() {
    exitLock();
    if (!supported || !doc) return;
    doc.removeEventListener('pointerlockchange', onLockChange);
    doc.removeEventListener('pointerlockerror', onLockError);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onAimDown);
    canvas.removeEventListener('mouseup', onAimUp);
  }
  return { lock, unlock, update, snapshot, dispose };
}
