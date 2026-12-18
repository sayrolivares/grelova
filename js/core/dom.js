/* core/dom.js — the page helpers both tools share, and two small controls: a segmented control
   (Seg) and an on/off switch (Toggle). Bound to a settings store, a control sets its value
   when pressed and shows the store's value whenever it changes. */
(function (root) {
  const MN = (root.MN = root.MN || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (s, c = document) => (typeof s === 'string' ? c.querySelector(s) : s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const svg = (tag, attrs = {}) => { const e = document.createElementNS(SVG_NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'help') e.setAttribute('data-help', v);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids) if (c != null) e.append(c);
    return e;
  }
  const isTyping = (t) => !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type)));
  const reducedMotion = () => !!root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  class Control {
    constructor(target) { this.node = $(target); }
    /* keep the control and store[key] in step; `parse` turns a pressed value into the stored one */
    bind(store, key, parse = (v) => v) {
      this.onPick = (v) => store.set({ [key]: parse(v) });
      store.subscribe((s, changed) => { if (key in changed) this.show(s[key]); });
      return this.show(store.get()[key]);
    }
  }
  /* buttons with data-v (or another data attribute); the one matching the value is on */
  class Seg extends Control {
    constructor(target, onPick, attr = 'v') {
      super(target); this.attr = attr; this.onPick = onPick;
      this.node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset[attr] !== undefined && this.onPick) this.onPick(b.dataset[attr]); });
    }
    show(value) {
      for (const b of this.node.querySelectorAll('button')) { const on = b.dataset[this.attr] === String(value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
      return this;
    }
  }
  class Toggle extends Control {
    constructor(target, onPick) { super(target); this.onPick = onPick; this.node.addEventListener('click', () => this.onPick && this.onPick(!this.on)); }
    show(on) { this.on = !!on; this.node.classList.toggle('on', this.on); this.node.setAttribute('aria-pressed', String(this.on)); return this; }
  }

  MN.dom = { $, $$, svg, el, isTyping, reducedMotion, Seg, Toggle };
})(window);
