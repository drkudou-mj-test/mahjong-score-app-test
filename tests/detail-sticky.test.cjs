const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const script = html.match(/<script id="v119-detail-sticky-player-header-script">([\s\S]*?)<\/script>/)[1];

test('detail header follows the bar, clears the safe area and hides on exit', () => {
  let active = true, top = 119, barBottom = 119, bottom = 900, inset = '59px', update;
  const probe = {style: {}, setAttribute() {}};
  const classes = new Set();
  const clone = {style: {}, classList: {add() {}}, removeAttribute() {}, querySelectorAll: () => []};
  const shell = {
    style: {}, classList: {add: c => classes.add(c), remove: c => classes.delete(c)},
    querySelector: () => clone, replaceChildren() {}
  };
  const parts = {
    '.topbar': {getBoundingClientRect: () => ({bottom: barBottom})},
    '.round-table': {getBoundingClientRect: () => ({left: 6, width: 378}), scrollLeft: 0, scrollWidth: 378},
    '#scoreHead': {getBoundingClientRect: () => ({top, height: 54, width: 378}), scrollWidth: 378, cloneNode: () => clone},
    '#roundGrid': {getBoundingClientRect: () => ({bottom})}
  };
  const view = {classList: {contains: () => active}, querySelector: s => parts[s], appendChild(el) { assert.equal(el, probe); }};
  vm.runInNewContext(script, {
    document: {createElement: () => probe, getElementById: id => id === 'detailView' ? view : shell, querySelector: () => null, addEventListener() {}},
    window: {addEventListener() {}}, MutationObserver: class {observe() {}},
    getComputedStyle: el => ({
      getPropertyValue: () => 'env(safe-area-inset-top, 0px)',
      paddingTop: el === probe && String(el.style.cssText).includes('padding-top:var(--v85-safe-top)') ? inset : '0px'
    }),
    setTimeout: fn => fn(), requestAnimationFrame: fn => { update = fn; return 1; }
  });
  function check(expected) {
    update();
    assert.equal(classes.has('v119-show'), expected !== null);
    if (expected !== null) assert.equal(shell.style.top, expected);
  }
  check(null);
  top = -281;
  check('119px');
  barBottom = -20;
  check('59px');
  top = 58;
  check('59px');
  top = -100;
  bottom = 110;
  check(null);
  bottom = 900;
  inset = '0px';
  check('0px');
  active = false;
  check(null);
});
