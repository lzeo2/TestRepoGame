// On-screen graphics report for Capital Drive.
// Load with ?report=1 to show what the renderer actually did, without devtools.
// Runs before the game module so it can catch early errors.
(function () {
  var params = new URLSearchParams(location.search);
  if (params.get('report') !== '1' && params.get('report') !== '') return;
  if (params.get('report') === '0') return;

  var errors = [];
  var lost = [];
  window.addEventListener('error', function (e) {
    errors.push((e && e.message ? e.message : 'script error') +
      (e.target && e.target.src ? ' @ ' + String(e.target.src).split('/').pop() : ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    errors.push('rejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
  });
  document.addEventListener('webglcontextlost', function (e) {
    lost.push('context lost @' + Math.round(performance.now() / 1000) + 's');
  }, true);
  document.addEventListener('webglcontextrestored', function () {
    lost.push('context restored');
  }, true);

  var box = document.createElement('div');
  box.id = 'gl-report';
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;' +
    'max-width:min(94vw,560px);max-height:70vh;overflow:auto;padding:8px 10px;' +
    'background:rgba(6,8,11,.88);color:#e8eaed;border:1px solid #2f80ed;border-radius:8px;' +
    'font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;' +
    'pointer-events:none;text-align:left';
  var pre = document.createElement('pre');
  pre.style.cssText = 'margin:0;font:inherit;white-space:pre-wrap';
  box.appendChild(pre);

  function mount() {
    if (!document.body) return setTimeout(mount, 50);
    document.body.appendChild(box);
  }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

  var lastFrames = -1, stalledFor = 0;

  function line(label, value) {
    return label + ': ' + (value === undefined || value === null ? '-' : String(value));
  }

  function render() {
    var out = [];
    out.push('REPORT ' + new Date().toLocaleTimeString());

    var snap = null;
    try {
      if (typeof window.capitalDriveSnapshot === 'function') snap = window.capitalDriveSnapshot();
    } catch (e) {
      out.push('snapshot threw: ' + e.message);
    }

    if (!snap) {
      out.push('snapshot: not available yet (' + Math.round(performance.now() / 1000) + 's)');
    } else {
      var r = snap.rendering || {};
      out.push(line('mode', r.mode));
      out.push(line('attempt', r.attempt));
      out.push(line('probe', r.probe) + '   shader errors: ' + (r.shaderErrors || 0));
      out.push(line('quality', r.quality));
      out.push(line('frames', r.frames));
      out.push(line('triangles', r.triangles) + '   calls: ' + (r.calls === undefined ? '-' : r.calls));
      out.push(line('renderer', r.rendererName || r.hardware));
      if (typeof r.frames === 'number') {
        if (r.frames === lastFrames) stalledFor++; else stalledFor = 0;
        lastFrames = r.frames;
        if (stalledFor >= 3) out.push('!! frame counter stalled for ' + stalledFor + 's');
      }
      if (r.warnings && r.warnings.length) out.push('warnings:\n  - ' + r.warnings.slice(-4).join('\n  - '));
      if (r.attempts && r.attempts.length) {
        var failed = r.attempts.filter(function (a) { return a && a.ok === false; });
        if (failed.length) out.push('failed rungs: ' + failed.slice(-3).map(function (a) {
          return (a.label || a.name || a.kind || '?') + (a.reason ? '(' + a.reason + ')' : '');
        }).join(', '));
      }
    }

    if (lost.length) out.push('gl events: ' + lost.slice(-3).join(' | '));
    if (errors.length) out.push('errors:\n  - ' + errors.slice(-4).join('\n  - '));
    out.push('viewport: ' + innerWidth + 'x' + innerHeight + ' dpr ' + (devicePixelRatio || 1));

    pre.textContent = out.join('\n');
  }

  setInterval(render, 1000);
  render();
})();
