/* core/settings.js — what the app keeps in the browser: a localStorage wrapper that never throws
   (private mode, a full disk, no storage at all), and the settings store both tools build
   on: validated values, subscribers told what changed, saved shortly after each change. */
(function (root) {
  const MN = (root.MN = root.MN || {});

  class Storage {
    constructor(backend) { this.backend = backend || Storage.local(); }
    static memory() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }
    static local() { try { return root.localStorage || Storage.memory(); } catch (e) { return Storage.memory(); } }
    get(key, fallback = null) { try { const v = this.backend.getItem(key); return v === null || v === undefined ? fallback : v; } catch (e) { return fallback; } }
    set(key, value) { try { this.backend.setItem(key, String(value)); return true; } catch (e) { return false; } }
    read(key, fallback) { try { return JSON.parse(this.get(key)) ?? fallback; } catch (e) { return fallback; } }
    write(key, value) { return this.set(key, JSON.stringify(value)); }
  }

  /* `clean(next, prev)` validates: on load prev is null, on a change it is the current state. */
  class SettingsStore {
    constructor({ key, clean, storage, delay = 150 }) {
      this.key = key; this.clean = clean; this.delay = delay; this.subs = new Set();
      this.storage = storage instanceof Storage ? storage : new Storage(storage);
      this.state = clean(this.storage.read(key, {}), null);
    }
    get() { return this.state; }
    subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
    /* subscribers get (state, changed, source, prev); a patch that changes nothing is dropped */
    set(patch, source = 'ui') {
      const prev = this.state;
      this.state = this.clean(Object.assign({}, prev, patch), prev);
      const changed = {};
      for (const k of Object.keys(patch)) if (prev[k] !== this.state[k]) changed[k] = this.state[k];
      if (!Object.keys(changed).length) return;
      for (const fn of this.subs) { try { fn(this.state, changed, source, prev); } catch (e) { console.error(e); } }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), this.delay);
    }
    flush() { clearTimeout(this.timer); this.storage.write(this.key, this.state); }
  }

  MN.Storage = Storage;
  MN.storage = new Storage();
  MN.SettingsStore = SettingsStore;
})(typeof window !== 'undefined' ? window : globalThis);
