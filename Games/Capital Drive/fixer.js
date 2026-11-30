// Street-mode guide contact. Dee texts one short line per state transition or
// first approach; reuses the toast, adds no UI. Campaign radio owns campaign talk.
const PREFIX = 'Dee ·';
const GAP_SECONDS = 8;
const APPROACH_METRES = 120;
const CLOSE_METRES = 30;
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createFixer({ notify, activeJob, carjacking, heist, burglary, stealth, now = () => 0 } = {}) {
  const fired = new Set(); // step keys: once per job instance, gap-dropped lines count as fired
  let disposed = false, lastAt = -Infinity;
  let carjackInstance = 0, carjackPhase = null, burglaryInstance = 0, burglaryPhase = 'idle', armedHeistSite = null;

  function say(key, line) {
    if (disposed || typeof notify !== 'function' || fired.has(key)) return false;
    fired.add(key); // a line dropped by the gap is dropped, never queued
    const at = now();
    if (at - lastAt < GAP_SECONDS) return false;
    lastAt = at;
    notify(`${PREFIX} ${line}`);
    return true;
  }

  function stepCarjack(context) {
    const jack = typeof carjacking === 'function' ? carjacking() : null;
    if (jack && carjackPhase === null) {
      carjackInstance++;
      carjackPhase = jack.phase;
      say(`carjack:${carjackInstance}:start`, 'See that car? Walk to the driver door and hold E.');
    } else if (jack && jack.phase !== carjackPhase) {
      carjackPhase = jack.phase;
      if (jack.phase === 'challenge') say(`carjack:${carjackInstance}:challenge`, "Keep it steady. Don't bump the parked ones.");
    } else if (!jack && carjackPhase !== null) {
      if (context.driving) say(`carjack:${carjackInstance}:done`, "Plate swap done. It's yours now.");
      carjackPhase = null;
    }
  }

  function stepHeist(context) {
    const live = typeof heist === 'function' ? heist() : null;
    const sites = live?.sites || [];
    const site = live?.active ? live.site :
      context.destination ? sites.find(item => item.id === context.destination.id) : null;
    if (!point(site)) { armedHeistSite = null; return; }
    if (live?.active) armedHeistSite = site.id;
    else if (armedHeistSite === site.id && !live?.active) {
      // A finished heist is a new instance: the site can be cased again later.
      for (const step of ['case', 'door', 'inside']) fired.delete(`heist:${site.id}:${step}`);
      armedHeistSite = null;
    }
    const metres = point(context.pose) ? distance(context.pose, site) : Infinity;
    if (metres <= APPROACH_METRES) say(`heist:${site.id}:case`, 'Slow down. Case the entry, watch for the camera.');
    if (metres <= CLOSE_METRES) say(`heist:${site.id}:door`, 'Side door. Camera blind spot is left of the frame.');
    if (live?.active) say(`heist:${site.id}:inside`, 'Grab the stash and exit before the timer runs.');
  }

  function stepJob(context) {
    const job = typeof activeJob === 'function' ? activeJob() : null;
    if (!job || (job.type !== 'theft' && job.type !== 'delivery')) return;
    say(`job:${job.id}:start`, job.type === 'theft' ?
      "New order, mate. The wagon's marked; bring it back clean." :
      "Parcel run's live. Beat the clock to the drop.");
    if (!point(job.target) || !point(context.pose)) return;
    if (distance(context.pose, job.target) <= APPROACH_METRES) say(`job:${job.id}:${job.stage}:approach`, job.type === 'theft' ?
      'There it is. Pull up alongside and hold E at the door.' :
      "Drop's just ahead. Stop at the marker and hold E.");
  }

  function stepBurglary() {
    const snapshot = typeof burglary === 'function' ? burglary() : null;
    const phase = snapshot?.sessionPhase ?? 'idle';
    if (phase === 'casing' && burglaryPhase === 'idle') burglaryInstance++;
    if (phase !== burglaryPhase) {
      burglaryPhase = phase;
      if (phase === 'searching') say(`burglary:${burglaryInstance}:inside`, "You're in. Check the valuables, keep the noise down.");
    }
    if (phase === 'casing') say(`burglary:${burglaryInstance}:start`, 'Nice pick. Work the lock steady; slips make noise.');
    if (snapshot?.alarmed) say(`burglary:${burglaryInstance}:alarm`, "Alarm's up. Grab what's left and walk out calm.");
  }

  function update(_dt, context = {}) {
    if (disposed || context.paused || context.campaign) return;
    stepCarjack(context);
    stepHeist(context);
    stepJob(context);
    stepBurglary();
    // Street mode has no live stealth contracts today; campaign radio owns those.
    void stealth;
  }

  return { update,
    snapshot: () => Object.freeze({ fired: fired.size, lastAt }),
    dispose() { disposed = true; fired.clear(); } };
}
