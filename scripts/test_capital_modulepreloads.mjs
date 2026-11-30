import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The preloads must stay a real subset of the entry module's static import
// graph. A stale href only costs a duplicate request, so guard it here instead
// of in a browser.
const game = new URL('../Games/Capital Drive/', import.meta.url);
const html = await readFile(new URL('index.html', game), 'utf8');
const entry = await readFile(new URL('script.js', game), 'utf8');

const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(match => match[1]);
assert.equal(preloads.filter(href => href === 'script.js').length, 1, 'the entry module itself is preloaded exactly once');
assert.equal(new Set(preloads).size, preloads.length, 'no duplicate modulepreload hrefs');

const graph = new Set();
for (const match of entry.matchAll(/^import [^;]*?from '([^']+)';$/gm)) {
  graph.add(new URL(match[1], new URL('script.js', game)).href);
}
assert(graph.size > 50, `entry import graph parsed: ${graph.size} modules`);
for (const href of preloads) {
  if (href === 'script.js') continue;
  assert(graph.has(new URL(href, game).href), `preload ${href} is a first-order import of script.js`);
}
assert(preloads.filter(href => href !== 'script.js').length >= 3, 'the heaviest entry imports are preloaded');
console.log(`PASS ${preloads.length} modulepreloads resolve into the ${graph.size}-module entry graph`);
