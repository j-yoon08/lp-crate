import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const STORAGE_KEY = "lp-crate.records.v1";
const STORAGE_META_KEY = "lp-crate.records.meta.v1";
const PREFS_KEY = "lp-crate.prefs.v1";
const PLACEHOLDER_COVER = "./assets/record-placeholder.svg";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function waitUntil(predicate, maxTicks = 200) {
  for (let i = 0; i < maxTicks; i += 1) {
    if (predicate()) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  throw new Error("Timed out waiting for condition");
}

class MemoryStorage {
  constructor({ maxChars = Infinity, throwOnAccess = false, onWrite = null } = {}) {
    this._map = new Map();
    this.maxChars = maxChars;
    this.throwOnAccess = throwOnAccess;
    this.onWrite = onWrite;
  }

  _checkAccess() {
    if (this.throwOnAccess) {
      const error = new Error("Storage access denied");
      error.name = "SecurityError";
      throw error;
    }
  }

  _totalChars(excludeKey = null) {
    let total = 0;
    for (const [key, value] of this._map.entries()) {
      if (key === excludeKey) continue;
      total += key.length + value.length;
    }
    return total;
  }

  get length() {
    this._checkAccess();
    return this._map.size;
  }

  key(index) {
    this._checkAccess();
    return [...this._map.keys()][index] ?? null;
  }

  getItem(key) {
    this._checkAccess();
    return this._map.has(key) ? this._map.get(key) : null;
  }

  setItem(key, value) {
    this._checkAccess();
    const strKey = String(key);
    const strVal = String(value);
    const oldValue = this._map.has(strKey) ? this._map.get(strKey) : null;
    if (this._totalChars(strKey) + strKey.length + strVal.length > this.maxChars) {
      const error = new Error("Quota exceeded");
      error.name = "QuotaExceededError";
      throw error;
    }
    this._map.set(strKey, strVal);
    if (this.onWrite) this.onWrite({ key: strKey, oldValue, newValue: strVal, storage: this });
  }

  removeItem(key) {
    this._checkAccess();
    const strKey = String(key);
    const oldValue = this._map.has(strKey) ? this._map.get(strKey) : null;
    this._map.delete(strKey);
    if (this.onWrite) this.onWrite({ key: strKey, oldValue, newValue: null, storage: this });
  }

  clear() {
    this._checkAccess();
    this._map.clear();
    if (this.onWrite) this.onWrite({ key: null, oldValue: null, newValue: null, storage: this });
  }

  keys() {
    return [...this._map.keys()];
  }
}

function createSharedStorageBus(options = {}) {
  const tabs = new Set();
  let broadcasting = true;
  let activeSourceTab = null;

  const storage = new MemoryStorage({
    ...options,
    onWrite(detail) {
      if (!broadcasting) return;
      for (const tab of tabs) {
        if (tab === activeSourceTab) continue;
        tab.dispatchWindowEvent("storage", detail);
      }
    }
  });

  function wrapForTab(tab) {
    return {
      get length() {
        return storage.length;
      },
      key(index) {
        return storage.key(index);
      },
      getItem(key) {
        return storage.getItem(key);
      },
      setItem(key, value) {
        const prev = activeSourceTab;
        activeSourceTab = tab;
        try {
          storage.setItem(key, value);
        } finally {
          activeSourceTab = prev;
        }
      },
      removeItem(key) {
        const prev = activeSourceTab;
        activeSourceTab = tab;
        try {
          storage.removeItem(key);
        } finally {
          activeSourceTab = prev;
        }
      },
      clear() {
        const prev = activeSourceTab;
        activeSourceTab = tab;
        try {
          storage.clear();
        } finally {
          activeSourceTab = prev;
        }
      }
    };
  }

  return {
    storage,
    setBroadcast(enabled) {
      broadcasting = enabled;
    },
    register(tab) {
      tabs.add(tab);
      return wrapForTab(tab);
    }
  };
}

function parseAttributes(attrText) {
  const attrs = {};
  const pattern = /([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g;
  for (const match of attrText.matchAll(pattern)) {
    attrs[match[1]] = match[2] !== undefined ? match[2] : "";
  }
  return attrs;
}

class FakeClassList {
  constructor() {
    this._set = new Set();
  }
  add(...names) {
    for (const name of names) this._set.add(name);
  }
  remove(...names) {
    for (const name of names) this._set.delete(name);
  }
  contains(name) {
    return this._set.has(name);
  }
  toggle(name, force) {
    if (force === undefined) {
      if (this._set.has(name)) {
        this._set.delete(name);
        return false;
      }
      this._set.add(name);
      return true;
    }
    if (force) this._set.add(name);
    else this._set.delete(name);
    return Boolean(force);
  }
}

class FakeElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.attributes = { ...attrs };
    this.id = attrs.id || "";
    this.type = attrs.type || "";
    this.name = attrs.name || "";
    this.value = attrs.value ?? "";
    this.defaultValue = this.value;
    this.hidden = "hidden" in attrs;
    this.disabled = "disabled" in attrs;
    this.required = "required" in attrs;
    this.href = attrs.href || "";
    this.download = "";
    this.files = [];
    this.textContent = "";
    this.innerHTML = "";
    this.open = false;
    this.dataset = {};
    for (const [key, val] of Object.entries(attrs)) {
      if (key.startsWith("data-")) {
        const camel = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = val;
      }
    }
    this.classList = new FakeClassList();
    if (attrs.class) {
      for (const cls of attrs.class.split(/\s+/).filter(Boolean)) this.classList.add(cls);
    }
    this.style = {
      _props: new Map(),
      setProperty(name, value) {
        this._props.set(name, String(value));
      },
      getPropertyValue(name) {
        return this._props.get(name) || "";
      }
    };
    this._listeners = new Map();
    this._children = [];
    this.parentNode = null;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "id") this.id = String(value);
    if (name === "type") this.type = String(value);
    if (name === "href") this.href = String(value);
    if (name.startsWith("data-")) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[camel] = String(value);
    }
  }

  getAttribute(name) {
    return name in this.attributes ? this.attributes[name] : null;
  }

  addEventListener(type, listener) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(listener);
  }

  dispatchEvent(event) {
    const evt = {
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      target: this,
      currentTarget: this,
      ...event
    };
    const listeners = this._listeners.get(evt.type) || [];
    for (const listener of listeners) listener(evt);
    return !evt.defaultPrevented;
  }

  click() {
    if (this.disabled) return;
    this.dispatchEvent({ type: "click" });
  }

  append(child) {
    this._children.push(child);
    child.parentNode = this;
  }

  remove() {
    if (!this.parentNode) return;
    const idx = this.parentNode._children.indexOf(this);
    if (idx >= 0) this.parentNode._children.splice(idx, 1);
    this.parentNode = null;
  }

  contains(node) {
    return node === this || this._children.includes(node);
  }

  closest(selector) {
    const attrMatch = selector.match(/^\[([a-z0-9-]+)\]$/i);
    if (attrMatch) {
      const attr = attrMatch[1];
      if (attr in this.attributes) return this;
      if (attr.startsWith("data-")) {
        const camel = attr.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        if (camel in this.dataset) return this;
      }
    }
    return null;
  }

  showModal() {
    this.open = true;
  }

  close() {
    const wasOpen = this.open;
    this.open = false;
    if (wasOpen) this.dispatchEvent({ type: "close" });
  }

  reset() {
    for (const child of this._children) {
      if (child.tagName === "INPUT" || child.tagName === "TEXTAREA" || child.tagName === "SELECT") {
        child.value = child.defaultValue ?? "";
      }
    }
  }

  checkValidity() {
    if (this.disabled) return true;
    if (this.tagName === "FORM") {
      return this._children.every(child => child.checkValidity());
    }
    const raw = String(this.value ?? "");
    if (this.required && !raw.trim()) return false;
    if (!raw) return true;
    if (this.tagName === "INPUT" && this.type === "url") {
      try {
        const parsed = new URL(raw);
        return Boolean(parsed.protocol && parsed.host);
      } catch {
        return false;
      }
    }
    if (this.tagName === "INPUT" && this.type === "number") {
      const num = Number(raw);
      if (!Number.isFinite(num)) return false;
      const min = this.attributes.min !== undefined ? Number(this.attributes.min) : null;
      const max = this.attributes.max !== undefined ? Number(this.attributes.max) : null;
      const stepAttr = this.attributes.step;
      if (min !== null && num < min) return false;
      if (max !== null && num > max) return false;
      if (stepAttr && stepAttr !== "any") {
        const step = Number(stepAttr);
        const base = min !== null ? min : 0;
        const remainder = Math.abs((num - base) % step);
        const epsilon = 1e-9;
        if (remainder > epsilon && Math.abs(remainder - step) > epsilon) return false;
      }
    }
    return true;
  }
}

function buildDomFromHtml(html) {
  const byId = new Map();
  const allElements = [];

  const tagPattern = /<(input|select|textarea|button|dialog|form|section|div|ol|span|strong|h2|h3|p|a)\b([^>]*)>/gi;
  for (const match of html.matchAll(tagPattern)) {
    const tag = match[1];
    const attrs = parseAttributes(match[2]);
    const el = new FakeElement(tag, attrs);
    allElements.push(el);
    if (el.id) byId.set(el.id, el);
  }

  const form = byId.get("recordForm");
  if (form) {
    const dialogMatch = html.match(/<form id="recordForm"[\s\S]*?<\/form>/i);
    if (dialogMatch) {
      for (const match of dialogMatch[0].matchAll(/<(input|select|textarea|button)\b([^>]*)>/gi)) {
        const attrs = parseAttributes(match[2]);
        if (attrs.id && byId.has(attrs.id)) {
          form._children.push(byId.get(attrs.id));
        }
      }
    }
  }

  const body = new FakeElement("body");
  const documentElement = new FakeElement("html");
  const docListeners = new Map();
  const downloads = [];

  const document = {
    body,
    documentElement,
    querySelector(selector) {
      if (selector.startsWith("#")) return byId.get(selector.slice(1)) || null;
      return null;
    },
    querySelectorAll(selector) {
      const attrMatch = selector.match(/^\[([a-z0-9-]+)\]$/i);
      if (attrMatch) {
        const attr = attrMatch[1];
        return allElements.filter(el => attr in el.attributes);
      }
      return [];
    },
    createElement(tag) {
      const el = new FakeElement(tag);
      if (tag.toLowerCase() === "a") {
        const origClick = el.click.bind(el);
        el.click = () => {
          downloads.push({ href: el.href, download: el.download });
          origClick();
        };
      }
      return el;
    },
    addEventListener(type, listener) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(listener);
    },
    dispatchEvent(event) {
      const listeners = docListeners.get(event.type) || [];
      for (const listener of listeners) listener(event);
    }
  };

  return { document, byId, downloads };
}

function createAppTab({
  storageBus = null,
  storageOptions = {},
  fetchImpl = null,
  confirmImpl = () => true,
  instantTimers = true
} = {}) {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const appSource = readFileSync(join(ROOT, "app.js"), "utf8");
  const { document, byId, downloads } = buildDomFromHtml(html);

  const bus = storageBus || createSharedStorageBus(storageOptions);
  const windowListeners = new Map();
  const alerts = [];
  const confirms = [];
  const blobUrls = new Map();
  let blobCounter = 0;

  const tabHandle = {
    dispatchWindowEvent(type, detail) {
      const listeners = windowListeners.get(type) || [];
      for (const listener of listeners) listener({ type, ...detail });
    }
  };

  const tabStorage = bus.register(tabHandle);

  const timers = new Map();
  let nextTimerId = 1;
  const windowObj = {
    crypto: {
      randomUUID: (() => {
        let seq = 0;
        return () => `test-uuid-${++seq}`;
      })()
    },
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      if (instantTimers) {
        const handle = setImmediate(() => {
          timers.delete(id);
          fn();
        });
        timers.set(id, { type: "immediate", handle });
        return id;
      }
      const handle = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.set(id, { type: "timeout", handle });
      return id;
    },
    clearTimeout(id) {
      const entry = timers.get(id);
      if (!entry) return;
      if (entry.type === "immediate") clearImmediate(entry.handle);
      else clearTimeout(entry.handle);
      timers.delete(id);
    },
    addEventListener(type, listener) {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(listener);
    },
    dispatchEvent(event) {
      tabHandle.dispatchWindowEvent(event.type, event);
    }
  };

  class FakeFileReader {
    constructor() {
      this._listeners = new Map();
      this.result = null;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    readAsText(file) {
      this.result = typeof file === "string" ? file : file.text;
      for (const fn of this._listeners.get("load") || []) fn();
    }
    readAsDataURL(file) {
      this.result = file.dataUrl || "data:image/png;base64,AAAA";
      for (const fn of this._listeners.get("load") || []) fn();
    }
  }

  class FakeURL extends URL {
    static createObjectURL(blob) {
      const id = `blob:test/${++blobCounter}`;
      blobUrls.set(id, blob);
      return id;
    }
    static revokeObjectURL() {}
  }

  let idCounter = 0;
  windowObj.crypto.randomUUID = () => `id-${Date.now()}-${++idCounter}`;

  const silentConsole = {
    warn() {},
    error() {},
    log() {}
  };

  const sandbox = {
    window: windowObj,
    document,
    console: silentConsole,
    AbortController,
    URL: FakeURL,
    URLSearchParams,
    Blob,
    Intl,
    FileReader: FakeFileReader,
    alert(msg) {
      alerts.push(String(msg));
    },
    confirm(msg) {
      confirms.push(String(msg));
      return confirmImpl(String(msg));
    },
    fetch: fetchImpl || (async () => {
      throw new Error("Unexpected fetch in test");
    }),
    localStorage: tabStorage
  };

  vm.createContext(sandbox);
  vm.runInContext(appSource, sandbox, { filename: "app.js" });

  function evalInTab(expr) {
    return vm.runInContext(expr, sandbox);
  }

  function submitRecordForm() {
    const form = byId.get("recordForm");
    if (!form.checkValidity()) return false;
    form.dispatchEvent({ type: "submit" });
    return true;
  }

  function clickEdit(id) {
    const target = new FakeElement("button", { "data-edit-id": id });
    document.dispatchEvent({ type: "click", target });
  }

  function triggerImport(jsonText) {
    const input = byId.get("importFileInput");
    input.files = [{ text: jsonText }];
    input.dispatchEvent({ type: "change" });
  }

  async function readDownloadedBlob(downloadEntry) {
    const blob = blobUrls.get(downloadEntry.href);
    return blob ? blob.text() : null;
  }

  function flushMicrotasks(turns = 12) {
    let chain = Promise.resolve();
    for (let i = 0; i < turns; i += 1) {
      chain = chain.then(() => new Promise(resolve => setImmediate(resolve)));
    }
    return chain;
  }

  return {
    bus,
    storage: bus.storage,
    document,
    byId,
    alerts,
    confirms,
    downloads,
    readDownloadedBlob,
    evalInTab,
    submitRecordForm,
    clickEdit,
    triggerImport,
    flushMicrotasks,
    getRecords: () => evalInTab("state.records"),
    getState: () => evalInTab("state")
  };
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    async json() {
      return body;
    }
  };
}

// ============================================================================
// Defect [1]: Edits, adds, moves, deletes, and resets during refreshRecords
// ============================================================================

test("[1] refreshRecords preserves user edits, adds, moves, and deletes made during refresh", async () => {
  const firstSearch = deferred();
  const secondSearch = deferred();
  let callIndex = 0;

  const fetchImpl = async (url) => {
    if (url.includes("?query=")) {
      callIndex += 1;
      if (callIndex === 1) return firstSearch.promise;
      return secondSearch.promise;
    }
    return jsonResponse({ id: "mb-detail", genres: [{ name: "Jazz", count: 10 }] });
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis", price: 10000, status: "owned", cover: "https://example.com/r1.jpg", notes: "keep me" },
    { id: "r2", title: "Blue Train", artist: "John Coltrane", price: 20000, status: "owned", cover: "https://example.com/r2.jpg", notes: "" },
    { id: "r3", title: "Time Out", artist: "Dave Brubeck", price: 30000, status: "owned", cover: "https://example.com/r3.jpg", notes: "" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });

  // Start refresh
  tab.byId.get("refreshRecordsButton").click();
  await tab.flushMicrotasks();

  // Resolve r1 search first
  firstSearch.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      "primary-type": "Album",
      score: 100
    }]
  }));
  await tab.flushMicrotasks();

  // While r2 is in flight:
  // 1) Edit r1's price to 55000
  tab.clickEdit("r1");
  tab.byId.get("priceInput").value = "55000";
  assert.equal(tab.submitRecordForm(), true);

  // 2) Add a brand new LP r_new (unshift)
  tab.byId.get("manualAddButton").click();
  tab.byId.get("titleInput").value = "Added During Refresh";
  tab.byId.get("artistInput").value = "New Artist";
  assert.equal(tab.submitRecordForm(), true);

  // 3) Reorder r2 before r1 (splice)
  tab.evalInTab('moveRecord("r2", "r1")');

  // 4) Delete r3
  tab.clickEdit("r3");
  tab.byId.get("deleteRecordButton").click();

  // Now resolve r2 search
  secondSearch.resolve(jsonResponse({
    "release-groups": [{
      id: "22222222-2222-2222-2222-222222222222",
      title: "Blue Train",
      "artist-credit": [{ name: "John Coltrane" }],
      "first-release-date": "1958-01-01",
      "primary-type": "Album",
      score: 100
    }]
  }));
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  const records = tab.getRecords();
  const ids = records.map(r => r.id);

  // No duplicate IDs
  assert.equal(new Set(ids).size, ids.length, `Duplicate IDs found: ${JSON.stringify(ids)}`);
  // r3 stays deleted (not resurrected)
  assert.equal(records.some(r => r.id === "r3"), false, "Deleted record r3 was resurrected");
  // Newly added record is preserved
  assert.equal(records.some(r => r.title === "Added During Refresh"), true, "Added record was lost");
  // Reorder (r2 before r1) is preserved
  assert.ok(ids.indexOf("r2") < ids.indexOf("r1"), `Reorder lost: ${JSON.stringify(ids)}`);
  // User's edit to r1 price is preserved AND refreshed metadata (year) was merged
  const r1 = records.find(r => r.id === "r1");
  assert.ok(r1);
  assert.equal(r1.price, 55000, "User edit to r1.price was overwritten");
  assert.equal(r1.year, "1959", "Refreshed metadata was not merged");
});

test("[1] refreshRecords aborted by resetCollection does not resurrect old records", async () => {
  const pendingSearch = deferred();
  const fetchImpl = async () => pendingSearch.promise;

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis", status: "owned" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });

  tab.byId.get("refreshRecordsButton").click();
  await tab.flushMicrotasks();

  // Reset collection while refresh is pending
  tab.byId.get("resetCollectionButton").click();
  assert.equal(tab.getRecords().length, 0);

  // Resolve the stale in-flight request
  pendingSearch.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      score: 100
    }]
  }));
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  assert.equal(tab.getRecords().length, 0, "Stale refresh resurrected records after reset");
  assert.equal(bus.storage.getItem(STORAGE_KEY), null);
});

// ============================================================================
// Defect [2]: Multi-tab localStorage overwrite & conflict detection/merge
// ============================================================================

test("[2] read/pref actions in Tab A never overwrite Tab B record changes", async () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Initial", artist: "Artist 1", status: "owned", genre: "Jazz" }
  ]));

  // Disable automatic storage event broadcast to test the worst-case race where
  // Tab A has not processed storage events yet before user clicks theme/filter/sort/columns
  bus.setBroadcast(false);
  const tabA = createAppTab({ storageBus: bus });
  const tabB = createAppTab({ storageBus: bus });

  // Tab B adds a new LP
  tabB.byId.get("manualAddButton").click();
  tabB.byId.get("titleInput").value = "From Tab B";
  tabB.byId.get("artistInput").value = "Artist B";
  assert.equal(tabB.submitRecordForm(), true);

  assert.equal(JSON.parse(bus.storage.getItem(STORAGE_KEY)).length, 2);

  // Tab A performs read/UI preference actions only
  tabA.byId.get("themeToggleButton").click();
  tabA.byId.get("sortSelect").value = "artist";
  tabA.byId.get("sortSelect").dispatchEvent({ type: "change" });
  tabA.byId.get("columnRange").value = "4";
  tabA.byId.get("columnRange").dispatchEvent({ type: "input" });
  tabA.byId.get("clearFiltersButton").click();

  const stored = JSON.parse(bus.storage.getItem(STORAGE_KEY));
  assert.equal(stored.length, 2, "Tab A pref changes silently overwrote Tab B's added LP");
  assert.equal(stored.some(r => r.title === "From Tab B"), true);
});

test("[2] Tab A syncs on window storage event and merges concurrent edits without data loss", async () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Shared LP", artist: "Artist", price: 10000, notes: "orig", cover: "https://example.com/shared.jpg", status: "owned" }
  ]));

  const tabA = createAppTab({ storageBus: bus });
  const tabB = createAppTab({ storageBus: bus });

  // Part 1: live storage event sync
  tabB.byId.get("manualAddButton").click();
  tabB.byId.get("titleInput").value = "Live Synced LP";
  tabB.byId.get("artistInput").value = "Tab B";
  assert.equal(tabB.submitRecordForm(), true);

  assert.equal(tabA.getRecords().some(r => r.title === "Live Synced LP"), true, "Tab A did not sync on storage event");

  // Part 2: concurrent unbroadcast writes -> 3-way merge on revision mismatch
  bus.setBroadcast(false);

  // Tab B edits r1.notes and adds B2
  tabB.clickEdit("r1");
  tabB.byId.get("notesInput").value = "edited by B";
  assert.equal(tabB.submitRecordForm(), true);
  tabB.byId.get("manualAddButton").click();
  tabB.byId.get("titleInput").value = "Added By B Offline";
  tabB.byId.get("artistInput").value = "Artist B";
  assert.equal(tabB.submitRecordForm(), true);

  // Tab A (stale snapshot) edits r1.price
  tabA.clickEdit("r1");
  tabA.byId.get("priceInput").value = "48000";
  assert.equal(tabA.submitRecordForm(), true);

  const stored = JSON.parse(bus.storage.getItem(STORAGE_KEY));
  const mergedR1 = stored.find(r => r.id === "r1");
  assert.equal(mergedR1.price, 48000, "Tab A's price edit should be kept");
  assert.equal(mergedR1.notes, "edited by B", "Tab B's note edit should be merged, not overwritten");
  assert.equal(stored.some(r => r.title === "Added By B Offline"), true, "Tab B's concurrent add should be preserved");

  // Part 3: same-field concurrent conflict triggers warning status
  tabB.clickEdit("r1");
  tabB.byId.get("priceInput").value = "52000";
  assert.equal(tabB.submitRecordForm(), true);

  tabA.clickEdit("r1");
  tabA.byId.get("priceInput").value = "59000";
  assert.equal(tabA.submitRecordForm(), true);
  assert.equal(tabA.byId.get("catalogSearchStatus").dataset.tone, "warning");
});

// ============================================================================
// Defect [3]: Corrupted storage elements, non-string fields, SecurityError
// ============================================================================

test("[3] boots cleanly on [null], [123], non-string fields, and SecurityError storage", () => {
  // Case 1: [null] must not crash boot or prevent bindEvents()
  const busNull = createSharedStorageBus();
  busNull.storage.setItem(STORAGE_KEY, "[null]");
  const tabNull = createAppTab({ storageBus: busNull });
  assert.equal(tabNull.getRecords().length, 0);
  // Verify bindEvents actually ran (manualAddButton opens dialog)
  tabNull.byId.get("manualAddButton").click();
  assert.equal(tabNull.byId.get("recordDialog").open, true);

  // Case 2: [123] must NOT become a ghost record, and mixed array keeps valid items
  const busPrimitive = createSharedStorageBus();
  busPrimitive.storage.setItem(STORAGE_KEY, "[123]");
  const tabPrimitive = createAppTab({ storageBus: busPrimitive });
  assert.equal(tabPrimitive.getRecords().length, 0, "Primitive element [123] created a ghost record");

  const busMixed = createSharedStorageBus();
  busMixed.storage.setItem(STORAGE_KEY, JSON.stringify([{ id: "good-1", title: "Valid LP", artist: "Art" }, null, 123]));
  const tabMixed = createAppTab({ storageBus: busMixed });
  assert.equal(tabMixed.getRecords().length, 1);
  assert.equal(tabMixed.getRecords()[0].id, "good-1");

  // Case 3: non-string cover/id/condition and out-of-range rating
  const busBadFields = createSharedStorageBus();
  busBadFields.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: 123, title: "Weird LP", artist: "Artist", cover: 123, condition: 999, rating: 99 },
    { id: "r-neg", title: "Neg Rating", artist: "Artist", rating: -3 }
  ]));
  const tabBadFields = createAppTab({ storageBus: busBadFields });
  const [first, second] = tabBadFields.getRecords();
  assert.equal(typeof first.id, "string");
  assert.equal(typeof first.cover, "string");
  assert.equal(typeof first.condition, "string");
  assert.equal(first.rating, 5, "rating should be clamped to 5");
  assert.equal(second.rating, 0, "negative rating should be clamped to 0");
  // Opening edit dialog must not throw cover.startsWith TypeError
  assert.doesNotThrow(() => tabBadFields.clickEdit(first.id));
  assert.equal(tabBadFields.byId.get("recordDialog").open, true);

  // Case 4: SecurityError on localStorage access must not crash boot
  assert.doesNotThrow(() => {
    const tabBlocked = createAppTab({ storageOptions: { throwOnAccess: true } });
    tabBlocked.byId.get("manualAddButton").click();
    assert.equal(tabBlocked.byId.get("recordDialog").open, true);
  });
});

// ============================================================================
// Defect [4]: QuotaExceededError on corrupt backup & cleaning recovery keys
// ============================================================================

test("[4] preserves corrupt STORAGE_KEY and triggers download when backup fails with QuotaExceededError", async () => {
  const corruptRaw = `[{"title":"Huge", "cover":"data:image/png;base64,${"A".repeat(400)}"`;
  // Set quota so STORAGE_KEY fits once, but duplicating to backupKey throws QuotaExceededError
  const maxChars = STORAGE_KEY.length + corruptRaw.length + 50;
  const bus = createSharedStorageBus({ maxChars });
  bus.storage.setItem(STORAGE_KEY, corruptRaw);

  const tab = createAppTab({ storageBus: bus });

  // Original raw corrupt value MUST still be preserved in localStorage (not removed, not overwritten with [])
  assert.equal(
    bus.storage.getItem(STORAGE_KEY),
    corruptRaw,
    "Original corrupt data was deleted or overwritten after backup QuotaExceededError"
  );

  // A file download containing the raw corrupt data should have been triggered
  assert.ok(tab.downloads.length >= 1, "Expected a backup file download attempt when storage backup failed");
  const downloadedText = await tab.readDownloadedBlob(tab.downloads[0]);
  assert.equal(downloadedText, corruptRaw);
});

test("[4] resetCollection removes leftover lp-crate.recovered.* backup keys", () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([{ id: "r1", title: "A", artist: "B" }]));
  bus.storage.setItem("lp-crate.recovered.lp-crate.records.v1.1700000000000", "corrupt-1");
  bus.storage.setItem("lp-crate.recovered.lp-crate.records.v1.1700000001000", "corrupt-2");

  const tab = createAppTab({ storageBus: bus });
  tab.byId.get("resetCollectionButton").click();

  const remainingBackups = bus.storage.keys().filter(k => k.startsWith("lp-crate.recovered."));
  assert.deepEqual(remainingBackups, [], "resetCollection left lp-crate.recovered.* keys behind");
});

// ============================================================================
// Defect [5]: Sample/default cover edit, non-1000 price, cover removal
// ============================================================================

test("[5] allows editing sample LP with non-1000 price and supports removing cover", () => {
  const bus = createSharedStorageBus();
  const tab = createAppTab({ storageBus: bus });

  // Load sample records (which have ./assets/... covers)
  tab.byId.get("sampleCollectionButton").click();
  const sample = tab.getRecords()[0];
  assert.ok(sample.cover.startsWith("./assets/"));

  // Open edit dialog, change price to 45500 (not a multiple of 1000), save
  tab.clickEdit(sample.id);
  assert.equal(tab.byId.get("coverInput").value, "", "Relative asset cover should not fill url input");
  tab.byId.get("priceInput").value = "45500";
  assert.equal(tab.submitRecordForm(), true, "Form validation blocked saving sample LP with price 45500");

  const updatedSample = tab.getRecords().find(r => r.id === sample.id);
  assert.equal(updatedSample.price, 45500);
  assert.equal(updatedSample.cover, sample.cover, "Sample cover should be preserved when not removed");

  // Explicitly remove sample cover via clearCoverButton
  tab.clickEdit(sample.id);
  const clearBtn = tab.byId.get("clearCoverButton");
  assert.ok(clearBtn, "clearCoverButton should exist");
  clearBtn.click();
  assert.equal(tab.submitRecordForm(), true);
  assert.equal(tab.getRecords().find(r => r.id === sample.id).cover, PLACEHOLDER_COVER);

  // Add an LP with https:// cover, then clear coverInput to remove it
  tab.byId.get("manualAddButton").click();
  tab.byId.get("titleInput").value = "Remote Cover LP";
  tab.byId.get("artistInput").value = "Artist";
  tab.byId.get("coverInput").value = "https://example.com/cover.jpg";
  assert.equal(tab.submitRecordForm(), true);
  const remoteLp = tab.getRecords().find(r => r.title === "Remote Cover LP");
  assert.equal(remoteLp.cover, "https://example.com/cover.jpg");

  tab.clickEdit(remoteLp.id);
  assert.equal(tab.byId.get("coverInput").value, "https://example.com/cover.jpg");
  tab.byId.get("coverInput").value = "";
  tab.byId.get("coverInput").dispatchEvent({ type: "input" });
  assert.equal(tab.submitRecordForm(), true);
  assert.equal(
    tab.getRecords().find(r => r.id === remoteLp.id).cover,
    PLACEHOLDER_COVER,
    "Clearing https cover URL failed to remove cover"
  );
});

// ============================================================================
// Defect [6]: UUID-first lookup, strict title+artist match, note/link safety
// ============================================================================

test("[6] refresh prefers existing MusicBrainz UUID, rejects wrong album, and preserves notes/links", async () => {
  const mbUuid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const failUuid = "ffffffff-1111-2222-3333-444444444444";
  const requestedUrls = [];

  const fetchImpl = async (url) => {
    requestedUrls.push(url);
    if (url.includes(`release-group/${mbUuid}`)) {
      return jsonResponse({
        id: mbUuid,
        title: "Kind of Blue",
        "artist-credit": [{ name: "Miles Davis" }],
        "first-release-date": "1959-08-17",
        "primary-type": "Album",
        genres: [{ name: "Jazz", count: 20 }]
      });
    }
    if (url.includes(`release-group/${failUuid}`)) {
      throw new Error("Network failure");
    }
    if (url.includes("?query=")) {
      // Return a DIFFERENT album by the SAME artist with score 100
      return jsonResponse({
        "release-groups": [{
          id: "99999999-9999-9999-9999-999999999999",
          title: "Bitches Brew",
          "artist-credit": [{ name: "Miles Davis" }],
          "first-release-date": "1970-03-30",
          "primary-type": "Album",
          score: 100
        }]
      });
    }
    return jsonResponse({}, 404);
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    {
      id: "r-uuid",
      title: "Kind of Blue",
      artist: "Miles Davis",
      notes: `Imported from Japan\nMusicBrainz: https://musicbrainz.org/release-group/${mbUuid}`
    },
    {
      id: "r-mismatch",
      title: "Sketches of Spain",
      artist: "Miles Davis",
      notes: "Imported from UK"
    },
    {
      id: "r-fail",
      title: "In a Silent Way",
      artist: "Miles Davis",
      notes: `Imported from Germany\nMusicBrainz: https://musicbrainz.org/release-group/${failUuid}`
    }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });
  tab.byId.get("refreshRecordsButton").click();
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  // r-uuid should have been fetched directly by UUID, not by text query for "Kind of Blue"
  assert.equal(
    requestedUrls.some(u => u.includes(`release-group/${mbUuid}`)),
    true,
    "Existing MusicBrainz UUID was not fetched directly"
  );
  assert.equal(
    requestedUrls.some(u => u.includes("?query=") && u.includes("Kind")),
    false,
    "Should not text-search when valid MusicBrainz UUID exists"
  );

  const records = tab.getRecords();
  const rUuid = records.find(r => r.id === "r-uuid");
  assert.equal(rUuid.year, "1959");
  assert.equal(rUuid.genre, "Jazz");
  assert.ok(rUuid.notes.includes("Imported from Japan"), "User note 'Imported from Japan' was stripped on match");

  // r-mismatch must NOT be overwritten with "Bitches Brew" and must keep "Imported from UK"
  const rMismatch = records.find(r => r.id === "r-mismatch");
  assert.equal(rMismatch.title, "Sketches of Spain", "Loose score>=124 overwrote album with different album by same artist");
  assert.ok(rMismatch.notes.includes("Imported from UK"), "User note 'Imported from UK' was stripped on unmatch");

  // r-fail must preserve BOTH user note and existing MusicBrainz link on network error
  const rFail = records.find(r => r.id === "r-fail");
  assert.ok(rFail.notes.includes("Imported from Germany"), "User note was stripped on failure");
  assert.ok(rFail.notes.includes(failUuid), "MusicBrainz link was deleted on network failure");
});

// ============================================================================
// Defect [7]: Async races in applyAlbumResult and addCatalogResult
// ============================================================================

test("[7] applyAlbumResult ignores stale responses on candidate switch and LP switch without duplicating links", async () => {
  const detailA = deferred();
  const detailB = deferred();
  const idA = "11111111-aaaa-bbbb-cccc-000000000001";
  const idB = "22222222-aaaa-bbbb-cccc-000000000002";

  const fetchImpl = async (url, { signal } = {}) => {
    const wait = (d) => new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        return reject(err);
      }
      signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      }, { once: true });
      d.promise.then(resolve, reject);
    });

    if (url.includes("?query=")) {
      return jsonResponse({
        "release-groups": [
          { id: idA, title: "Album A", "artist-credit": [{ name: "Artist A" }], "first-release-date": "2001", score: 100 },
          { id: idB, title: "Album B", "artist-credit": [{ name: "Artist B" }], "first-release-date": "2002", score: 95 }
        ]
      });
    }
    if (url.includes(idA)) return wait(detailA);
    if (url.includes(idB)) return wait(detailB);
    return jsonResponse({});
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Record One", artist: "Artist 1" },
    { id: "r2", title: "Record Two", artist: "Artist 2" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });

  // Open dialog for r1 and search
  tab.clickEdit("r1");
  tab.byId.get("albumLookupButton").click();
  await tab.flushMicrotasks();

  // Click candidate A (slow), then click candidate B (fast)
  tab.byId.get("albumResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-album-result-id": idA })
  });
  tab.byId.get("albumResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-album-result-id": idB })
  });

  // B finishes first, then stale A finishes later
  detailB.resolve(jsonResponse({ id: idB, genres: [{ name: "Pop", count: 5 }] }));
  await tab.flushMicrotasks();
  assert.equal(tab.byId.get("titleInput").value, "Album B");

  detailA.resolve(jsonResponse({ id: idA, genres: [{ name: "Rock", count: 5 }] }));
  await tab.flushMicrotasks();

  // Form MUST still show Album B, and notes must have ONLY one MusicBrainz line (for B)
  assert.equal(tab.byId.get("titleInput").value, "Album B", "Late response A overwrote candidate B");
  const mbLines = tab.byId.get("notesInput").value.split("\n").filter(l => l.startsWith("MusicBrainz:"));
  assert.equal(mbLines.length, 1, `Duplicate MusicBrainz links added: ${JSON.stringify(mbLines)}`);
  assert.ok(mbLines[0].includes(idB));

  // Now test switching to another LP while a candidate detail request is in flight
  const detailLate = deferred();
  const idLate = "33333333-aaaa-bbbb-cccc-000000000003";
  const tab2 = createAppTab({
    storageBus: bus,
    fetchImpl: async (url) => {
      if (url.includes("?query=")) {
        return jsonResponse({
          "release-groups": [
            { id: idLate, title: "Stale Album", "artist-credit": [{ name: "Stale" }], "first-release-date": "1999" }
          ]
        });
      }
      return detailLate.promise;
    }
  });
  tab2.clickEdit("r1");
  tab2.byId.get("albumLookupButton").click();
  await tab2.flushMicrotasks();
  tab2.byId.get("albumResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-album-result-id": idLate })
  });
  // Switch dialog to r2 before detailLate resolves
  tab2.byId.get("closeDialogButton").click();
  tab2.clickEdit("r2");
  detailLate.resolve(jsonResponse({ id: idLate, genres: [{ name: "Jazz", count: 5 }] }));
  await tab2.flushMicrotasks();
  assert.equal(tab2.byId.get("titleInput").value, "Record Two", "Late applyAlbumResult overwrote another LP's form");
});

test("[7] addCatalogResult in flight during resetCollection does not re-insert into empty collection", async () => {
  const detailPending = deferred();
  const catId = "44444444-aaaa-bbbb-cccc-000000000004";

  const fetchImpl = async (url, { signal } = {}) => {
    if (url.includes("?query=")) {
      return jsonResponse({
        "release-groups": [
          { id: catId, title: "Blonde", "artist-credit": [{ name: "Frank Ocean" }], "first-release-date": "2016-08-20" }
        ]
      });
    }
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        return reject(err);
      }
      signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      }, { once: true });
      detailPending.promise.then(resolve, reject);
    });
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Existing LP", artist: "Existing Artist" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });

  // Search catalog
  tab.byId.get("searchInput").value = "Blonde";
  tab.byId.get("catalogSearchButton").click();
  await tab.flushMicrotasks();

  // Click + to add catalog result (starts async lookupAlbumDetails)
  tab.byId.get("catalogResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-add-catalog-id": catId })
  });
  await tab.flushMicrotasks();

  // Reset collection while addCatalogResult is still awaiting
  tab.byId.get("resetCollectionButton").click();
  assert.equal(tab.getRecords().length, 0);

  // Now resolve the stale catalog detail request
  detailPending.resolve(jsonResponse({ id: catId, genres: [{ name: "R&B", count: 10 }] }));
  await tab.flushMicrotasks(20);

  assert.equal(tab.getRecords().length, 0, "Stale addCatalogResult re-inserted LP into reset collection");
  assert.equal(bus.storage.getItem(STORAGE_KEY), null);
});

// ============================================================================
// REVIEW2 Findings [1]-[7] regression tests
// ============================================================================

test("[REVIEW2-1a] partial corruption recovery preserves valid records across reload under tight quota", async () => {
  // Case A: backupKey + normalized validItems exceeds quota, but validItems alone fits
  const rawA = JSON.stringify([
    { id: "v1", title: "Valid LP", artist: "Miles Davis", notes: "A".repeat(100) },
    null
  ]);
  const busA = createSharedStorageBus({ maxChars: 500 });
  busA.storage.setItem(STORAGE_KEY, rawA);

  const tabA = createAppTab({ storageBus: busA });
  assert.equal(tabA.getRecords().length, 1);
  assert.equal(tabA.getRecords()[0].id, "v1");

  // Reloading must NOT lose the valid record
  const reloadedA = createAppTab({ storageBus: busA });
  assert.equal(reloadedA.getRecords().length, 1, "Valid record vanished after reload under tight quota");
  assert.equal(reloadedA.getRecords()[0].id, "v1");

  // Case B: even normalized validItems alone exceeds quota -> restore original raw + guard
  const rawB = JSON.stringify([{ id: "v2", title: "Tiny", artist: "Art" }, null]);
  const busB = createSharedStorageBus({ maxChars: 200 });
  busB.storage.setItem(STORAGE_KEY, rawB);

  const tabB = createAppTab({ storageBus: busB });
  assert.equal(tabB.getRecords().length, 1);
  assert.equal(busB.storage.getItem(STORAGE_KEY), rawB, "Original raw data was not restored when normalized write failed");
  assert.equal(tabB.getState().preservedCorruptKeys.has(STORAGE_KEY), true, "preservedCorruptKeys was not registered");

  const reloadedB = createAppTab({ storageBus: busB });
  assert.equal(reloadedB.getRecords().length, 1, "Valid record lost after reload when normalized payload exceeded quota");
  assert.equal(reloadedB.getRecords()[0].id, "v2");
});

test("[REVIEW2-1b] backUpInvalidStorage keeps existing backup when new backup cannot fit", () => {
  const oldBackupKey = "lp-crate.recovered.lp-crate.records.v1.1700000000000";
  const oldBackupVal = "old-corrupt-backup-payload";
  const corruptRaw = `{"broken":"${"X".repeat(300)}`;
  const bus = createSharedStorageBus({ maxChars: 600 });
  bus.storage.setItem(oldBackupKey, oldBackupVal);
  bus.storage.setItem(STORAGE_KEY, corruptRaw);

  createAppTab({ storageBus: bus });

  assert.equal(bus.storage.getItem(STORAGE_KEY), corruptRaw, "Corrupt raw value should be preserved");
  assert.equal(
    bus.storage.getItem(oldBackupKey),
    oldBackupVal,
    "Existing backup was deleted even though new backup could not fit"
  );
});

test("[REVIEW2-2a] recoverInvalid:false stops on corrupt storage without wiping records or merging against []", () => {
  // Part (a1): syncFromExternalStorage must not wipe in-memory records when storage becomes corrupt
  const busSync = createSharedStorageBus();
  busSync.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Album 1", artist: "Artist 1" },
    { id: "r2", title: "Album 2", artist: "Artist 2" }
  ]));
  const tabSync = createAppTab({ storageBus: busSync });
  busSync.storage.setItem(STORAGE_KEY, "{corrupt");
  assert.equal(tabSync.getRecords().length, 2, "syncFromExternalStorage wiped records to [] on corrupt JSON");

  // Part (a2): commitCollectionChange must not treat corrupt storage as remote [] and delete r2
  const busMerge = createSharedStorageBus();
  busMerge.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Album 1", artist: "Artist 1", price: 10000 },
    { id: "r2", title: "Album 2", artist: "Artist 2", price: 20000 }
  ]));
  busMerge.setBroadcast(false);
  const tabMerge = createAppTab({ storageBus: busMerge });
  busMerge.storage.setItem(STORAGE_KEY, "{corrupt");

  tabMerge.clickEdit("r1");
  tabMerge.byId.get("priceInput").value = "50000";
  assert.equal(tabMerge.submitRecordForm(), true);

  assert.equal(busMerge.storage.getItem(STORAGE_KEY), "{corrupt", "Corrupt storage was overwritten without backup or confirmation");
  assert.equal(tabMerge.getRecords().length, 2, "Unmodified record r2 was deleted by merging against corrupt []");
  assert.equal(tabMerge.getRecords().some(r => r.id === "r2"), true);
});

test("[REVIEW2-2b] recoverInvalid:false on partially corrupt storage keeps preservedCorruptKeys guard", () => {
  const partialRaw = JSON.stringify([
    { id: "v1", title: "Valid", artist: "Artist", notes: "N".repeat(250) },
    null
  ]);
  const busGuard = createSharedStorageBus({ maxChars: STORAGE_KEY.length + partialRaw.length + 30 });
  busGuard.storage.setItem(STORAGE_KEY, partialRaw);
  const tabGuard = createAppTab({ storageBus: busGuard, confirmImpl: () => false });
  assert.equal(tabGuard.getState().preservedCorruptKeys.has(STORAGE_KEY), true);

  const probe = tabGuard.evalInTab("loadRecordsFromStorage({ recoverInvalid: false })");
  assert.equal(probe.invalid, true, "recoverInvalid:false must flag invalidCount > 0 as invalid");
  assert.equal(
    tabGuard.getState().preservedCorruptKeys.has(STORAGE_KEY),
    true,
    "recoverInvalid:false cleared preservedCorruptKeys guard"
  );

  tabGuard.clickEdit("v1");
  tabGuard.byId.get("priceInput").value = "30000";
  assert.equal(tabGuard.submitRecordForm(), true);
  assert.ok(tabGuard.confirms.length >= 1, "Expected overwrite confirmation prompt");
  assert.equal(busGuard.storage.getItem(STORAGE_KEY), partialRaw, "Corrupt storage was overwritten despite declining confirmation");
});

test("[REVIEW2-3] edit dialog preserves cover and avoids silent resurrection when record is deleted in another tab", () => {
  // Subcase A: unchanged save does not resurrect deleted record
  const busA = createSharedStorageBus();
  busA.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Neon Groove", artist: "Mina Park", cover: "./assets/cover-neon-groove.svg", price: 42000 },
    { id: "r2", title: "Blue Hour", artist: "Han River", cover: "data:image/png;base64,AAAA", price: 28000 }
  ]));
  const tabA1 = createAppTab({ storageBus: busA, confirmImpl: () => false });
  const tabB1 = createAppTab({ storageBus: busA });

  tabA1.clickEdit("r1");
  tabB1.clickEdit("r1");
  tabB1.byId.get("deleteRecordButton").click();
  assert.equal(tabA1.getRecords().some(r => r.id === "r1"), false);

  assert.equal(tabA1.submitRecordForm(), true);
  assert.equal(tabA1.getRecords().some(r => r.id === "r1"), false, "Unchanged save resurrected record deleted in another tab");
  assert.equal(tabA1.byId.get("recordDialog").open, false);

  // Subcase B: edited save warns and cancels when user declines
  tabA1.clickEdit("r2");
  tabB1.clickEdit("r2");
  tabB1.byId.get("deleteRecordButton").click();
  tabA1.byId.get("priceInput").value = "33000";
  assert.equal(tabA1.submitRecordForm(), true);
  assert.ok(tabA1.confirms.length >= 1, "Expected confirmation warning before resurrecting deleted record");
  assert.equal(tabA1.getRecords().some(r => r.id === "r2"), false, "Declined confirmation still resurrected deleted record");

  // Subcase C: edited save re-inserts with original local/data cover when user confirms
  const busC = createSharedStorageBus();
  busC.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r2", title: "Blue Hour", artist: "Han River", cover: "data:image/png;base64,AAAA", price: 28000 }
  ]));
  const tabA2 = createAppTab({ storageBus: busC, confirmImpl: () => true });
  const tabB2 = createAppTab({ storageBus: busC });

  tabA2.clickEdit("r2");
  tabB2.clickEdit("r2");
  tabB2.byId.get("deleteRecordButton").click();
  tabA2.byId.get("priceInput").value = "33000";
  assert.equal(tabA2.submitRecordForm(), true);

  assert.ok(tabA2.confirms.length >= 1, "Expected confirmation warning when re-inserting deleted record");
  const restored = tabA2.getRecords().find(r => r.id === "r2");
  assert.ok(restored);
  assert.equal(restored.price, 33000);
  assert.equal(restored.cover, "data:image/png;base64,AAAA", "Local/uploaded cover was lost on re-insert");
});

test("[REVIEW2-4a] cross-tab reset aborts pending addCatalogResult", async () => {
  const detailPending = deferred();
  const catId = "55555555-aaaa-bbbb-cccc-000000000005";
  const busA = createSharedStorageBus();
  busA.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Existing LP", artist: "Existing Artist" }
  ]));

  const tabA = createAppTab({
    storageBus: busA,
    fetchImpl: async (url, { signal } = {}) => {
      if (url.includes("?query=")) {
        return jsonResponse({
          "release-groups": [
            { id: catId, title: "Blonde", "artist-credit": [{ name: "Frank Ocean" }], "first-release-date": "2016-08-20" }
          ]
        });
      }
      return new Promise((resolve, reject) => {
        if (signal?.aborted) {
          const err = new Error("Aborted");
          err.name = "AbortError";
          return reject(err);
        }
        signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        }, { once: true });
        detailPending.promise.then(resolve, reject);
      });
    }
  });
  const tabB = createAppTab({ storageBus: busA });

  tabA.byId.get("searchInput").value = "Blonde";
  tabA.byId.get("catalogSearchButton").click();
  await tabA.flushMicrotasks();
  tabA.byId.get("catalogResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-add-catalog-id": catId })
  });
  await tabA.flushMicrotasks();

  tabB.byId.get("resetCollectionButton").click();
  assert.equal(tabA.getRecords().length, 0);

  detailPending.resolve(jsonResponse({ id: catId, genres: [{ name: "R&B", count: 10 }] }));
  await tabA.flushMicrotasks(20);

  assert.equal(tabA.getRecords().length, 0, "Pending addCatalogResult re-inserted LP after another tab reset");
  assert.equal(busA.storage.getItem(STORAGE_KEY), null);
});

test("[REVIEW2-4b] cross-tab sample or JSON import replacement aborts refreshRecords without false alert", async () => {
  // Part (b): Tab B loadSampleCollection aborts Tab A refreshRecords without false completion alert
  const firstSearch = deferred();
  const secondSearch = deferred();
  let searchCall = 0;
  const busB = createSharedStorageBus();
  busB.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis" },
    { id: "r2", title: "Blue Train", artist: "John Coltrane" }
  ]));

  const tabRefresh = createAppTab({
    storageBus: busB,
    fetchImpl: async (url, { signal } = {}) => {
      if (url.includes("?query=")) {
        searchCall += 1;
        const target = searchCall === 1 ? firstSearch : secondSearch;
        return new Promise((resolve, reject) => {
          if (signal?.aborted) {
            const err = new Error("Aborted");
            err.name = "AbortError";
            return reject(err);
          }
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          }, { once: true });
          target.promise.then(resolve, reject);
        });
      }
      return jsonResponse({ id: "mb-detail", genres: [{ name: "Jazz", count: 10 }] });
    }
  });
  const tabReplace = createAppTab({ storageBus: busB });

  tabRefresh.byId.get("refreshRecordsButton").click();
  await tabRefresh.flushMicrotasks();

  firstSearch.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      score: 100
    }]
  }));
  await tabRefresh.flushMicrotasks();

  // Tab B replaces with sample collection (non-empty) while r2 is pending
  tabReplace.byId.get("sampleCollectionButton").click();
  secondSearch.resolve(jsonResponse({ "release-groups": [] }));
  await waitUntil(() => !tabRefresh.byId.get("refreshRecordsButton").disabled);

  assert.equal(
    tabRefresh.alerts.some(msg => msg.includes("최신화 완료")),
    false,
    `False refresh completion alert fired after cross-tab replacement: ${JSON.stringify(tabRefresh.alerts)}`
  );
  assert.equal(tabRefresh.getRecords().length, 4);

  // Part (c): Tab B importJson reusing the same ID still aborts Tab A refreshRecords
  const importPending = deferred();
  const busC = createSharedStorageBus();
  busC.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis" }
  ]));
  const tabRefreshC = createAppTab({
    storageBus: busC,
    fetchImpl: async (url, { signal } = {}) => {
      if (url.includes("?query=")) {
        return new Promise((resolve, reject) => {
          if (signal?.aborted) {
            const err = new Error("Aborted");
            err.name = "AbortError";
            return reject(err);
          }
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          }, { once: true });
          importPending.promise.then(resolve, reject);
        });
      }
      return jsonResponse({ id: "mb-detail", genres: [{ name: "Jazz", count: 10 }] });
    }
  });
  const tabImportC = createAppTab({ storageBus: busC });

  tabRefreshC.byId.get("refreshRecordsButton").click();
  await tabRefreshC.flushMicrotasks();
  tabImportC.triggerImport(JSON.stringify([{ id: "r1", title: "Kind of Blue", artist: "Miles Davis", year: "2020" }]));
  importPending.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      score: 100
    }]
  }));
  await waitUntil(() => !tabRefreshC.byId.get("refreshRecordsButton").disabled);

  assert.equal(tabRefreshC.alerts.some(msg => msg.includes("최신화 완료")), false);
  assert.equal(tabRefreshC.getRecords()[0].year, "2020", "Aborted refresh overwrote imported record");
});

test("[REVIEW2-5] refreshRecords does not overwrite MusicBrainz note edited or deleted during refresh", async () => {
  const uuid1 = "11111111-1111-1111-1111-111111111111";
  const uuid2 = "22222222-2222-2222-2222-222222222222";
  const uuid3 = "33333333-3333-3333-3333-333333333333";
  const uuidNew = "99999999-9999-9999-9999-999999999999";
  const fourthSearch = deferred();

  const fetchImpl = async (url) => {
    if (url.includes(uuid1)) {
      return jsonResponse({
        id: uuid1,
        title: "Album 1",
        "artist-credit": [{ name: "Artist 1" }],
        "first-release-date": "1981-01-01",
        genres: [{ name: "Jazz", count: 10 }]
      });
    }
    if (url.includes(uuid2)) {
      return jsonResponse({
        id: uuid2,
        title: "Album 2",
        "artist-credit": [{ name: "Artist 2" }],
        "first-release-date": "1982-01-01",
        genres: [{ name: "Soul", count: 10 }]
      });
    }
    if (url.includes("?query=") && url.includes("Album+3")) {
      return jsonResponse({
        "release-groups": [{
          id: uuid3,
          title: "Album 3",
          "artist-credit": [{ name: "Artist 3" }],
          "first-release-date": "1983-01-01",
          score: 100
        }]
      });
    }
    if (url.includes(uuid3)) {
      return jsonResponse({ id: uuid3, genres: [{ name: "Rock", count: 10 }] });
    }
    if (url.includes("?query=") && url.includes("Album+4")) {
      return fourthSearch.promise;
    }
    return jsonResponse({}, 404);
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Album 1", artist: "Artist 1", notes: `keep\nMusicBrainz: https://musicbrainz.org/release-group/${uuid1}` },
    { id: "r2", title: "Album 2", artist: "Artist 2", notes: `note2\nMusicBrainz: https://musicbrainz.org/release-group/${uuid2}` },
    { id: "r3", title: "Album 3", artist: "Artist 3", notes: "plain note" },
    { id: "r4", title: "Album 4", artist: "Artist 4", notes: "" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });
  tab.byId.get("refreshRecordsButton").click();
  await tab.flushMicrotasks(30);

  // While r4 is in flight:
  // 1) Replace r1's MusicBrainz line with uuidNew
  tab.clickEdit("r1");
  tab.byId.get("notesInput").value = `keep\nMusicBrainz: https://musicbrainz.org/release-group/${uuidNew}`;
  assert.equal(tab.submitRecordForm(), true);

  // 2) Delete r2's MusicBrainz line
  tab.clickEdit("r2");
  tab.byId.get("notesInput").value = "note2";
  assert.equal(tab.submitRecordForm(), true);

  // 3) Edit non-MusicBrainz text on r3 (had no MusicBrainz line)
  tab.clickEdit("r3");
  tab.byId.get("notesInput").value = "plain note\nmore info";
  assert.equal(tab.submitRecordForm(), true);

  fourthSearch.resolve(jsonResponse({ "release-groups": [] }));
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  const records = tab.getRecords();
  const r1 = records.find(r => r.id === "r1");
  const r2 = records.find(r => r.id === "r2");
  const r3 = records.find(r => r.id === "r3");

  assert.ok(r1.notes.includes(uuidNew), `User-edited MusicBrainz UUID was overwritten: ${r1.notes}`);
  assert.equal(r1.notes.includes(uuid1), false, `Old MusicBrainz UUID returned: ${r1.notes}`);
  assert.equal(r2.notes, "note2", `Deleted MusicBrainz line was restored: ${r2.notes}`);
  assert.ok(r3.notes.includes("more info") && r3.notes.includes(uuid3), `Expected r3 note + matched UUID: ${r3.notes}`);
});

test("[REVIEW2-6] rejecting oversized cover file restores existing URL cover instead of deleting it", () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Remote Cover", artist: "Artist", cover: "https://example.com/orig.jpg" }
  ]));
  const tab = createAppTab({ storageBus: bus });

  tab.clickEdit("r1");
  // Pick a valid file (clears coverInput), then pick an oversized file (> 900KB)
  const fileInput = tab.byId.get("coverFileInput");
  fileInput.files = [{ size: 100_000, dataUrl: "data:image/png;base64,SMALL" }];
  fileInput.dispatchEvent({ type: "change" });
  assert.equal(tab.byId.get("coverInput").value, "");

  fileInput.files = [{ size: 1_000_000, dataUrl: "data:image/png;base64,HUGE" }];
  fileInput.dispatchEvent({ type: "change" });
  assert.equal(tab.submitRecordForm(), true);

  assert.equal(
    tab.getRecords()[0].cover,
    "https://example.com/orig.jpg",
    "Oversized cover rejection wiped existing https cover URL"
  );

  // Explicit cover removal must still stay removed if an oversized file is then rejected
  tab.clickEdit("r1");
  tab.byId.get("clearCoverButton").click();
  fileInput.files = [{ size: 1_000_000, dataUrl: "data:image/png;base64,HUGE" }];
  fileInput.dispatchEvent({ type: "change" });
  assert.equal(tab.submitRecordForm(), true);
  assert.equal(tab.getRecords()[0].cover, PLACEHOLDER_COVER);
});

test("[REVIEW2-7a] ID-less stored records get consistent IDs across tabs so concurrent edits merge without duplication", () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { title: "Manual LP", artist: "Manual Artist", price: 10000, notes: "orig" }
  ]));
  bus.setBroadcast(false);

  const tabA = createAppTab({ storageBus: bus });
  const tabB = createAppTab({ storageBus: bus });

  const idA = tabA.getRecords()[0].id;
  const idB = tabB.getRecords()[0].id;
  assert.equal(idA, idB, "Different tabs assigned different IDs to the same ID-less stored record");

  tabA.clickEdit(idA);
  tabA.byId.get("priceInput").value = "35000";
  assert.equal(tabA.submitRecordForm(), true);

  tabB.clickEdit(idB);
  tabB.byId.get("notesInput").value = "edited by B";
  assert.equal(tabB.submitRecordForm(), true);

  const stored = JSON.parse(bus.storage.getItem(STORAGE_KEY));
  assert.equal(stored.length, 1, `Concurrent edits duplicated ID-less record: ${JSON.stringify(stored)}`);
  assert.equal(stored[0].price, 35000);
  assert.equal(stored[0].notes, "edited by B");
});

test("[REVIEW2-7c] GitHub Pages workflow runs npm test", () => {
  const workflow = readFileSync(join(ROOT, ".github/workflows/pages.yml"), "utf8");
  assert.match(workflow, /^\s*run:\s*.*npm test\b/m, "pages.yml does not run npm test");
});

// ============================================================================
// REVIEW3 Findings [1]-[5] regression tests
// ============================================================================

test("[REVIEW3-1] refreshRecords skips stale cover/meta merge on MusicBrainz UUID edit or deletion and prevents UUID resurrection", async () => {
  const uuid1 = "11111111-1111-1111-1111-111111111111";
  const uuid2 = "22222222-2222-2222-2222-222222222222";
  const uuidNew = "99999999-9999-9999-9999-999999999999";
  const thirdSearch = deferred();
  let thirdSearchCount = 0;

  const fetchImpl = async (url) => {
    if (url.includes(uuid1)) {
      return jsonResponse({
        id: uuid1,
        title: "Album 1",
        "artist-credit": [{ name: "Artist 1" }],
        "first-release-date": "1981-01-01",
        genres: [{ name: "Jazz", count: 10 }]
      });
    }
    if (url.includes(uuid2)) {
      return jsonResponse({
        id: uuid2,
        title: "Album 2",
        "artist-credit": [{ name: "Artist 2" }],
        "first-release-date": "1982-01-01",
        genres: [{ name: "Soul", count: 10 }]
      });
    }
    if (url.includes(uuidNew)) {
      return jsonResponse({
        id: uuidNew,
        title: "Album 1",
        "artist-credit": [{ name: "Artist 1" }],
        "first-release-date": "1999-01-01",
        genres: [{ name: "Pop", count: 10 }]
      });
    }
    if (url.includes("?query=") && url.includes("Album+3")) {
      thirdSearchCount += 1;
      if (thirdSearchCount === 1) return thirdSearch.promise;
      return jsonResponse({ "release-groups": [] });
    }
    if (url.includes("?query=")) {
      return jsonResponse({ "release-groups": [] });
    }
    return jsonResponse({}, 404);
  };

  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    {
      id: "r1",
      title: "Album 1",
      artist: "Artist 1",
      year: "",
      genre: "",
      cover: PLACEHOLDER_COVER,
      notes: `keep\nMusicBrainz: https://musicbrainz.org/release-group/${uuid1}`
    },
    {
      id: "r2",
      title: "Album 2",
      artist: "Artist 2",
      year: "",
      genre: "",
      cover: PLACEHOLDER_COVER,
      notes: `note2\nMusicBrainz: https://musicbrainz.org/release-group/${uuid2}`
    },
    { id: "r3", title: "Album 3", artist: "Artist 3", notes: "" }
  ]));

  const tab = createAppTab({ storageBus: bus, fetchImpl });
  tab.byId.get("refreshRecordsButton").click();
  await waitUntil(() => thirdSearchCount === 1);

  // While r3 is in flight: edit r1's MusicBrainz UUID and delete r2's MusicBrainz line
  tab.clickEdit("r1");
  tab.byId.get("notesInput").value = `keep\nMusicBrainz: https://musicbrainz.org/release-group/${uuidNew}`;
  assert.equal(tab.submitRecordForm(), true);

  tab.clickEdit("r2");
  tab.byId.get("notesInput").value = "note2";
  assert.equal(tab.submitRecordForm(), true);

  thirdSearch.resolve(jsonResponse({ "release-groups": [] }));
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  let r1 = tab.getRecords().find(r => r.id === "r1");
  let r2 = tab.getRecords().find(r => r.id === "r2");
  assert.equal(r1.cover, PLACEHOLDER_COVER, `Old uuid1 cover polluted r1: ${r1.cover}`);
  assert.equal(r1.year, "", `Old uuid1 year polluted r1: ${r1.year}`);
  assert.equal(r1.genre, "", `Old uuid1 genre polluted r1: ${r1.genre}`);
  assert.equal(r2.cover, PLACEHOLDER_COVER, `Deleted uuid2 cover polluted r2: ${r2.cover}`);
  assert.equal(r2.year, "", `Deleted uuid2 year polluted r2: ${r2.year}`);
  assert.equal(r2.genre, "", `Deleted uuid2 genre polluted r2: ${r2.genre}`);

  // Run a second refresh: r2 must NOT resurrect deleted uuid2 from cover; r1 should use uuidNew
  tab.byId.get("refreshRecordsButton").click();
  await waitUntil(() => !tab.byId.get("refreshRecordsButton").disabled);

  r1 = tab.getRecords().find(r => r.id === "r1");
  r2 = tab.getRecords().find(r => r.id === "r2");
  assert.equal(r2.notes, "note2", `Deleted uuid2 resurrected on next refresh: ${r2.notes}`);
  assert.equal(r2.cover, PLACEHOLDER_COVER);
  assert.ok(r1.cover.includes(uuidNew), `Expected r1 to refresh with uuidNew cover: ${r1.cover}`);
  assert.equal(r1.year, "1999");
  assert.equal(r1.genre, "Pop");
});

test("[REVIEW3-2a] cross-tab replace or reset before storage event aborts pending refreshRecords and addCatalogResult", async () => {
  // Subcase 1: refreshRecords + cross-tab sample replacement without storage event
  const pendingReplace = deferred();
  const busReplace = createSharedStorageBus();
  busReplace.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis" }
  ]));
  busReplace.setBroadcast(false);

  const tabA1 = createAppTab({
    storageBus: busReplace,
    fetchImpl: async (url) => {
      if (url.includes("?query=")) return pendingReplace.promise;
      return jsonResponse({ id: "11111111-1111-1111-1111-111111111111", genres: [{ name: "Jazz", count: 10 }] });
    }
  });
  const tabB1 = createAppTab({ storageBus: busReplace });

  tabA1.byId.get("refreshRecordsButton").click();
  await tabA1.flushMicrotasks();

  tabB1.byId.get("sampleCollectionButton").click();
  const sampleMeta = JSON.parse(busReplace.storage.getItem(STORAGE_META_KEY));
  assert.ok(sampleMeta.replaceToken);

  pendingReplace.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      score: 100
    }]
  }));
  await waitUntil(() => !tabA1.byId.get("refreshRecordsButton").disabled);

  assert.equal(
    tabA1.alerts.some(msg => msg.includes("최신화 완료")),
    false,
    `False refresh alert after unbroadcast replacement: ${JSON.stringify(tabA1.alerts)}`
  );
  const storedAfterReplace = JSON.parse(busReplace.storage.getItem(STORAGE_KEY));
  assert.equal(storedAfterReplace.some(r => r.id === "r1"), false, "Old r1 resurrected after cross-tab replacement");
  assert.equal(storedAfterReplace.length, 4);
  assert.equal(JSON.parse(busReplace.storage.getItem(STORAGE_META_KEY)).replaceToken, sampleMeta.replaceToken);

  // Subcase 2: refreshRecords + cross-tab reset without storage event
  const pendingReset = deferred();
  const busReset = createSharedStorageBus();
  busReset.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Kind of Blue", artist: "Miles Davis" }
  ]));
  busReset.setBroadcast(false);

  const tabA2 = createAppTab({
    storageBus: busReset,
    fetchImpl: async (url) => {
      if (url.includes("?query=")) return pendingReset.promise;
      return jsonResponse({ id: "11111111-1111-1111-1111-111111111111", genres: [{ name: "Jazz", count: 10 }] });
    }
  });
  const tabB2 = createAppTab({ storageBus: busReset });

  tabA2.byId.get("refreshRecordsButton").click();
  await tabA2.flushMicrotasks();

  tabB2.byId.get("resetCollectionButton").click();
  assert.equal(busReset.storage.getItem(STORAGE_KEY), null);

  pendingReset.resolve(jsonResponse({
    "release-groups": [{
      id: "11111111-1111-1111-1111-111111111111",
      title: "Kind of Blue",
      "artist-credit": [{ name: "Miles Davis" }],
      "first-release-date": "1959-08-17",
      score: 100
    }]
  }));
  await waitUntil(() => !tabA2.byId.get("refreshRecordsButton").disabled);

  assert.equal(tabA2.alerts.some(msg => msg.includes("최신화 완료")), false);
  assert.equal(busReset.storage.getItem(STORAGE_KEY), null, "Old r1 resurrected after unbroadcast reset");
  assert.equal(tabA2.getRecords().length, 0);

  // Subcase 3: addCatalogResult + cross-tab reset without storage event
  const pendingCat = deferred();
  const catId = "66666666-aaaa-bbbb-cccc-000000000006";
  const busCat = createSharedStorageBus();
  busCat.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Existing LP", artist: "Existing Artist" }
  ]));
  busCat.setBroadcast(false);

  const tabA3 = createAppTab({
    storageBus: busCat,
    fetchImpl: async (url) => {
      if (url.includes("?query=")) {
        return jsonResponse({
          "release-groups": [
            { id: catId, title: "Blonde", "artist-credit": [{ name: "Frank Ocean" }], "first-release-date": "2016-08-20" }
          ]
        });
      }
      return pendingCat.promise;
    }
  });
  const tabB3 = createAppTab({ storageBus: busCat });

  tabA3.byId.get("searchInput").value = "Blonde";
  tabA3.byId.get("catalogSearchButton").click();
  await tabA3.flushMicrotasks();
  tabA3.byId.get("catalogResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-add-catalog-id": catId })
  });
  await tabA3.flushMicrotasks();

  tabB3.byId.get("resetCollectionButton").click();
  pendingCat.resolve(jsonResponse({ id: catId, genres: [{ name: "R&B", count: 10 }] }));
  await tabA3.flushMicrotasks(20);

  assert.equal(busCat.storage.getItem(STORAGE_KEY), null, "Catalog LP resurrected into unbroadcast reset collection");
  assert.equal(tabA3.getRecords().length, 0);
  assert.equal(tabA3.byId.get("catalogSearchStatus").textContent, "");
});

test("[REVIEW3-2b] normal merged save before storage event preserves remote replaceToken", () => {
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Album 1", artist: "Artist 1", price: 10000 }
  ]));
  bus.setBroadcast(false);

  const tabA = createAppTab({ storageBus: bus });
  const tabB = createAppTab({ storageBus: bus });

  tabB.byId.get("sampleCollectionButton").click();
  const metaBefore = JSON.parse(bus.storage.getItem(STORAGE_META_KEY));
  assert.ok(metaBefore.replaceToken, "Expected sample replacement to write replaceToken");

  tabA.clickEdit("r1");
  tabA.byId.get("priceInput").value = "55000";
  assert.equal(tabA.submitRecordForm(), true);

  const metaAfter = JSON.parse(bus.storage.getItem(STORAGE_META_KEY));
  assert.equal(
    metaAfter.replaceToken,
    metaBefore.replaceToken,
    "Merged save overwrote remote replaceToken with stale null"
  );
  assert.equal(tabA.getState().recordsReplaceToken, metaBefore.replaceToken);
});

test("[REVIEW3-3] cross-tab deletion of last LP does not abort pending addCatalogResult, while reset aborts and clears status", async () => {
  const catId = "77777777-aaaa-bbbb-cccc-000000000007";
  const detailPending = deferred();

  const makeFetch = (pending) => async (url, { signal } = {}) => {
    if (url.includes("?query=")) {
      return jsonResponse({
        "release-groups": [
          { id: catId, title: "Blonde", "artist-credit": [{ name: "Frank Ocean" }], "first-release-date": "2016-08-20" }
        ]
      });
    }
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        return reject(err);
      }
      signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      }, { once: true });
      pending.promise.then(resolve, reject);
    });
  };

  // Subcase 1: Tab B deletes last LP -> Tab A pending addCatalogResult must complete
  const busDelete = createSharedStorageBus();
  busDelete.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Only LP", artist: "Only Artist" }
  ]));
  const tabA = createAppTab({ storageBus: busDelete, fetchImpl: makeFetch(detailPending) });
  const tabB = createAppTab({ storageBus: busDelete });

  tabA.byId.get("searchInput").value = "Blonde";
  tabA.byId.get("catalogSearchButton").click();
  await tabA.flushMicrotasks();
  tabA.byId.get("catalogResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-add-catalog-id": catId })
  });
  await tabA.flushMicrotasks();
  assert.equal(tabA.byId.get("catalogSearchStatus").textContent, "컬렉션에 추가 중입니다...");

  tabB.clickEdit("r1");
  tabB.byId.get("deleteRecordButton").click();
  assert.equal(busDelete.storage.getItem(STORAGE_KEY), "[]");

  detailPending.resolve(jsonResponse({ id: catId, genres: [{ name: "R&B", count: 10 }] }));
  await tabA.flushMicrotasks(20);

  assert.equal(tabA.getRecords().length, 1, "Deleting last LP in another tab wrongly aborted pending addCatalogResult");
  assert.equal(tabA.getRecords()[0].title, "Blonde");
  assert.ok(
    tabA.byId.get("catalogSearchStatus").textContent.includes("추가됨"),
    `Expected added status, got: ${tabA.byId.get("catalogSearchStatus").textContent}`
  );

  // Subcase 2: Tab B deletes last LP -> Tab A refreshRecords still aborts cleanly
  const refreshPending = deferred();
  const busRefresh = createSharedStorageBus();
  busRefresh.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Only LP", artist: "Only Artist" }
  ]));
  const tabRefresh = createAppTab({
    storageBus: busRefresh,
    fetchImpl: async (url, { signal } = {}) => new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        return reject(err);
      }
      signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      }, { once: true });
      refreshPending.promise.then(resolve, reject);
    })
  });
  const tabDelRefresh = createAppTab({ storageBus: busRefresh });
  tabRefresh.byId.get("refreshRecordsButton").click();
  await tabRefresh.flushMicrotasks();
  tabDelRefresh.clickEdit("r1");
  tabDelRefresh.byId.get("deleteRecordButton").click();
  refreshPending.resolve(jsonResponse({ "release-groups": [] }));
  await waitUntil(() => !tabRefresh.byId.get("refreshRecordsButton").disabled);
  assert.equal(tabRefresh.alerts.some(msg => msg.includes("최신화 완료")), false);

  // Subcase 3: Tab B resets -> Tab A pending addCatalogResult aborts and clears progress status
  const resetPending = deferred();
  const busReset = createSharedStorageBus();
  busReset.storage.setItem(STORAGE_KEY, JSON.stringify([
    { id: "r1", title: "Only LP", artist: "Only Artist" }
  ]));
  const tabAReset = createAppTab({ storageBus: busReset, fetchImpl: makeFetch(resetPending) });
  const tabBReset = createAppTab({ storageBus: busReset });

  tabAReset.byId.get("searchInput").value = "Blonde";
  tabAReset.byId.get("catalogSearchButton").click();
  await tabAReset.flushMicrotasks();
  tabAReset.byId.get("catalogResults").dispatchEvent({
    type: "click",
    target: new FakeElement("button", { "data-add-catalog-id": catId })
  });
  await tabAReset.flushMicrotasks();

  tabBReset.byId.get("resetCollectionButton").click();
  resetPending.resolve(jsonResponse({ id: catId, genres: [{ name: "R&B", count: 10 }] }));
  await tabAReset.flushMicrotasks(20);

  assert.equal(tabAReset.getRecords().length, 0);
  assert.equal(
    tabAReset.byId.get("catalogSearchStatus").textContent,
    "",
    `Aborted addCatalogResult left stuck progress message: ${tabAReset.byId.get("catalogSearchStatus").textContent}`
  );
  assert.equal(tabAReset.byId.get("catalogSearchStatus").hidden, true);
});

test("[REVIEW3-4] failed partial corruption recovery restores evicted existing backups", () => {
  const oldBackupKey = "lp-crate.recovered.lp-crate.records.v1.1700000000000";
  const oldBackupVal = "B".repeat(101);
  const raw = JSON.stringify([{ id: "v1", title: "Tiny", artist: "Art" }, null]);
  assert.equal(oldBackupKey.length + oldBackupVal.length, 153);
  assert.equal(STORAGE_KEY.length + raw.length, 67);

  const bus = createSharedStorageBus({ maxChars: 225 });
  bus.storage.setItem(oldBackupKey, oldBackupVal);
  bus.storage.setItem(STORAGE_KEY, raw);

  const tab = createAppTab({ storageBus: bus });

  assert.equal(tab.getRecords().length, 1);
  assert.equal(tab.getRecords()[0].id, "v1");
  assert.equal(bus.storage.getItem(STORAGE_KEY), raw, "Original corrupt raw value was not restored");
  assert.equal(
    bus.storage.getItem(oldBackupKey),
    oldBackupVal,
    "Existing backup was permanently lost when partial corruption recovery failed"
  );
  assert.equal(tab.getState().preservedCorruptKeys.has(STORAGE_KEY), true);
});

test("[REVIEW3-5] README documents npm test and CI unit test execution", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  assert.match(readme, /\bnpm test\b/, "README.md does not mention npm test");
  assert.match(readme, /\|\s*Validation\s*\|[^\n]*test/i, "README.md Validation row does not mention tests");
  const deploymentSection = readme.split("## Deployment")[1]?.split("\n## ")[0] || "";
  assert.match(
    deploymentSection,
    /unit tests|npm test/i,
    "README.md Deployment section does not mention unit tests or npm test"
  );
});

const REFRESH_MATCH = {
  "release-groups": [{
    id: "11111111-1111-1111-1111-111111111111",
    title: "Kind of Blue",
    "artist-credit": [{ name: "Miles Davis" }],
    "first-release-date": "1959-08-17",
    score: 100
  }]
};

async function refreshWhileOtherTabActs(records, act) {
  const pending = deferred();
  const bus = createSharedStorageBus();
  bus.storage.setItem(STORAGE_KEY, JSON.stringify(records));
  bus.setBroadcast(false);
  const tabA = createAppTab({
    storageBus: bus,
    fetchImpl: async (url) => {
      if (url.includes("?query=")) return pending.promise;
      return jsonResponse({ id: "11111111-1111-1111-1111-111111111111", genres: [{ name: "Jazz", count: 10 }] });
    }
  });
  const tabB = createAppTab({ storageBus: bus });
  tabA.byId.get("refreshRecordsButton").click();
  await tabA.flushMicrotasks();
  await act(tabB, bus);
  pending.resolve(jsonResponse(REFRESH_MATCH));
  await waitUntil(() => !tabA.byId.get("refreshRecordsButton").disabled);
  return { tabA, stored: JSON.parse(bus.storage.getItem(STORAGE_KEY)) };
}

test("[REVIEW4-1] reset followed by a new record in another tab still stops a pending refresh", async () => {
  const { tabA, stored } = await refreshWhileOtherTabActs(
    [{ id: "r1", title: "Kind of Blue", artist: "Miles Davis" }],
    (tabB, bus) => {
      tabB.byId.get("resetCollectionButton").click();
      assert.ok(JSON.parse(bus.storage.getItem(STORAGE_META_KEY))?.replaceToken, "reset must leave a token for other tabs");
      tabB.evalInTab(`commitCollectionChange(() => { state.records = [normalizeRecord({ id: "r2", title: "New", artist: "Someone" })]; }, "")`);
    }
  );
  assert.deepEqual(Array.from(stored, r => r.id), ["r2"]);
  assert.equal(tabA.alerts.some(msg => msg.includes("최신화 완료")), false);
});

test("[REVIEW4-2] a record deleted in another tab does not return when a refresh finishes", async () => {
  const { tabA, stored } = await refreshWhileOtherTabActs(
    [
      { id: "r1", title: "Kind of Blue", artist: "Miles Davis" },
      { id: "r2", title: "Kind of Blue", artist: "Miles Davis", notes: "MusicBrainz: 11111111-1111-1111-1111-111111111111" }
    ],
    (tabB) => tabB.evalInTab(`commitCollectionChange(() => { state.records = state.records.filter(r => r.id !== "r1"); }, "")`)
  );
  assert.deepEqual(Array.from(stored, r => r.id), ["r2"]);
  assert.ok(tabA.alerts.some(msg => msg.includes("1개 갱신")), tabA.alerts.join("|"));
});
