const STORAGE_KEY = "lp-crate.records.v1";
const STORAGE_META_KEY = "lp-crate.records.meta.v1";
const PREFS_KEY = "lp-crate.prefs.v1";
const PLACEHOLDER_COVER = "./assets/record-placeholder.svg";
const MUSICBRAINZ_RELEASE_GROUP_URL = "https://musicbrainz.org/ws/2/release-group/";
const COVER_ART_RELEASE_GROUP_URL = "https://coverartarchive.org/release-group/";
const MUSICBRAINZ_RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const MUSICBRAINZ_REFRESH_DELAY = 1200;
const CATALOG_SEARCH_LIMIT = 50;
const DIALOG_SEARCH_LIMIT = 24;
const COVER_UPLOAD_LIMIT_BYTES = 900_000;
const PNG_EXPORT_LAYOUT_SIZE = 1080;
const PNG_EXPORT_SCALE = 3;
const STORAGE_BACKUP_PREFIX = "lp-crate.recovered";
const MAX_STORAGE_BACKUPS = 3;
const VIEW_MODES = new Set(["board", "wall"]);
const THEMES = new Set(["light", "dark"]);
const STATUSES = new Set(["owned", "wishlist"]);
const CUSTOM_GENRE_VALUE = "__custom_genre__";
const GENRE_CATEGORIES = [
  {
    label: "팝 / 인디",
    genres: ["Pop", "K-Pop", "J-Pop", "City Pop", "Indie Pop", "Dream Pop", "Synthpop", "Singer-Songwriter"]
  },
  {
    label: "록 / 얼터너티브",
    genres: ["Rock", "J-Rock", "Alternative", "Indie Rock", "Psychedelic Rock", "Post-Rock", "Punk", "Metal", "Folk Rock"]
  },
  {
    label: "R&B / 힙합",
    genres: ["R&B", "Soul", "Neo Soul", "Funk", "Hip-Hop", "Rap", "Trap"]
  },
  {
    label: "재즈 / 클래식",
    genres: ["Jazz", "Vocal Jazz", "Bebop", "Fusion", "Classical", "Modern Classical", "Opera"]
  },
  {
    label: "일렉트로닉 / 댄스",
    genres: ["Electronic", "Ambient", "House", "Techno", "Disco", "Dance", "Downtempo"]
  },
  {
    label: "월드 / 사운드",
    genres: ["Folk", "World", "Reggae", "Latin", "Blues", "Country", "Soundtrack", "Experimental"]
  }
];
const GENRE_PRESETS = GENRE_CATEGORIES.flatMap(category => category.genres);
const GENRE_PRESET_SET = new Set(GENRE_PRESETS);
const GENRE_ALIASES = new Map([
  ["art pop", "Pop"],
  ["pop rock", "Pop"],
  ["k pop", "K-Pop"],
  ["k-pop", "K-Pop"],
  ["j pop", "J-Pop"],
  ["j-pop", "J-Pop"],
  ["j rock", "J-Rock"],
  ["j-rock", "J-Rock"],
  ["city pop", "City Pop"],
  ["indie pop", "Indie Pop"],
  ["dream pop", "Dream Pop"],
  ["synth pop", "Synthpop"],
  ["synth-pop", "Synthpop"],
  ["synthpop", "Synthpop"],
  ["alternative rock", "Alternative"],
  ["alt rock", "Alternative"],
  ["indie rock", "Indie Rock"],
  ["psychedelic rock", "Psychedelic Rock"],
  ["post rock", "Post-Rock"],
  ["post-rock", "Post-Rock"],
  ["punk rock", "Punk"],
  ["heavy metal", "Metal"],
  ["folk rock", "Folk Rock"],
  ["rhythm and blues", "R&B"],
  ["rnb", "R&B"],
  ["r&b", "R&B"],
  ["neo soul", "Neo Soul"],
  ["neo-soul", "Neo Soul"],
  ["hip hop", "Hip-Hop"],
  ["hip-hop", "Hip-Hop"],
  ["vocal jazz", "Vocal Jazz"],
  ["hard bop", "Bebop"],
  ["jazz fusion", "Fusion"],
  ["modern classical", "Modern Classical"],
  ["electronica", "Electronic"],
  ["electropop", "Electronic"],
  ["deep house", "House"],
  ["nu disco", "Disco"],
  ["nu-disco", "Disco"],
  ["trip hop", "Downtempo"],
  ["trip-hop", "Downtempo"],
  ["soundtracks", "Soundtrack"],
  ["film score", "Soundtrack"],
  ["experimental music", "Experimental"]
]);
const EXPORT_PLACEHOLDER_COVER = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">
    <rect width="500" height="500" fill="#ececef"/>
    <circle cx="250" cy="250" r="178" fill="#1d1d1f"/>
    <circle cx="250" cy="250" r="58" fill="#f5f5f7"/>
    <circle cx="250" cy="250" r="14" fill="#9a9aa0"/>
  </svg>
`)}`;
const SAMPLE_RECORDS = [
  {
    title: "Neon Groove",
    artist: "Mina Park Trio",
    year: "1984",
    genre: "City Pop",
    status: "owned",
    condition: "NM",
    pressing: "Japan OBI",
    rating: 4.5,
    price: 42000,
    quantity: 1,
    tags: ["sample", "city pop"],
    cover: "./assets/cover-neon-groove.svg",
    notes: "샘플 데이터입니다. 직접 수정하거나 JSON으로 내보낼 수 있습니다."
  },
  {
    title: "Blue Hour Sketches",
    artist: "The Han River Quartet",
    year: "1972",
    genre: "Jazz",
    status: "owned",
    condition: "EX",
    pressing: "KR stereo",
    rating: 4,
    price: 28000,
    quantity: 2,
    tags: ["sample", "jazz"],
    cover: "./assets/cover-blue-hour.svg",
    notes: "수량과 가격 합산을 확인하기 위한 샘플입니다."
  },
  {
    title: "Analog Dust",
    artist: "Room Tone Archive",
    year: "1998",
    genre: "Ambient",
    status: "wishlist",
    condition: "VG+",
    pressing: "EU reissue",
    rating: 3.5,
    price: 36000,
    quantity: 1,
    tags: ["sample", "ambient"],
    cover: "./assets/cover-analog-dust.svg",
    notes: "위시 상태 샘플입니다."
  },
  {
    title: "Soul Mono Press",
    artist: "June Lee & The Satellites",
    year: "1967",
    genre: "Soul",
    status: "owned",
    condition: "VG+",
    pressing: "US mono",
    rating: 5,
    price: 68000,
    quantity: 1,
    tags: ["sample", "mono"],
    cover: "./assets/cover-soul-mono.svg",
    notes: "보드/커버월 보기 전환을 확인하기 좋은 샘플입니다."
  }
];

const state = {
  records: [],
  filter: "all",
  genre: "all",
  sort: "manual",
  columns: 5,
  viewMode: "board",
  theme: "light",
  dragId: null,
  dragCatalogResultId: null,
  coverDraft: "",
  coverRemoved: false,
  initialCoverUrl: "",
  dialogBaseRecord: null,
  albumResults: [],
  albumLookupController: null,
  albumApplyToken: 0,
  albumApplyController: null,
  catalogQuery: "",
  catalogResults: [],
  catalogSearchController: null,
  pendingCatalogAdds: new Set(),
  pendingCatalogAddControllers: new Map(),
  collectionGeneration: 0,
  isRefreshing: false,
  refreshController: null,
  refreshSnapshotIds: new Set(),
  baseRecords: [],
  lastSyncedRecordsRaw: null,
  recordsRevision: null,
  recordsReplaceToken: null,
  preservedCorruptKeys: new Set()
};

const els = {
  boardWrap: document.querySelector("#boardWrap"),
  board: document.querySelector("#collectionBoard"),
  emptyState: document.querySelector("#emptyState"),
  emptyTitle: document.querySelector("#emptyTitle"),
  emptyCopy: document.querySelector("#emptyCopy"),
  miniList: document.querySelector("#miniList"),
  boardTitleMeta: document.querySelector("#boardTitleMeta"),
  visibleCount: document.querySelector("#visibleCount"),
  ownedCount: document.querySelector("#ownedCount"),
  wishCount: document.querySelector("#wishCount"),
  totalPrice: document.querySelector("#totalPrice"),
  themeToggleButton: document.querySelector("#themeToggleButton"),
  searchInput: document.querySelector("#searchInput"),
  catalogSearchButton: document.querySelector("#catalogSearchButton"),
  catalogSearchStatus: document.querySelector("#catalogSearchStatus"),
  catalogResults: document.querySelector("#catalogResults"),
  genreFilter: document.querySelector("#genreFilter"),
  sortSelect: document.querySelector("#sortSelect"),
  columnRange: document.querySelector("#columnRange"),
  viewModeButtons: [...document.querySelectorAll("[data-view-mode]")],
  segments: [...document.querySelectorAll("[data-filter]")],
  manualAddButton: document.querySelector("#manualAddButton"),
  emptyAddButton: document.querySelector("#emptyAddButton"),
  sampleCollectionButton: document.querySelector("#sampleCollectionButton"),
  clearFiltersButton: document.querySelector("#clearFiltersButton"),
  exportJsonButton: document.querySelector("#exportJsonButton"),
  importJsonButton: document.querySelector("#importJsonButton"),
  exportSvgButton: document.querySelector("#exportSvgButton"),
  exportPngButton: document.querySelector("#exportPngButton"),
  refreshRecordsButton: document.querySelector("#refreshRecordsButton"),
  resetCollectionButton: document.querySelector("#resetCollectionButton"),
  importFileInput: document.querySelector("#importFileInput"),
  dialog: document.querySelector("#recordDialog"),
  form: document.querySelector("#recordForm"),
  dialogTitle: document.querySelector("#dialogTitle"),
  closeDialogButton: document.querySelector("#closeDialogButton"),
  cancelDialogButton: document.querySelector("#cancelDialogButton"),
  deleteRecordButton: document.querySelector("#deleteRecordButton"),
  recordId: document.querySelector("#recordId"),
  titleInput: document.querySelector("#titleInput"),
  artistInput: document.querySelector("#artistInput"),
  yearInput: document.querySelector("#yearInput"),
  genreInput: document.querySelector("#genreInput"),
  genreCustomInput: document.querySelector("#genreCustomInput"),
  statusInput: document.querySelector("#statusInput"),
  conditionInput: document.querySelector("#conditionInput"),
  pressingInput: document.querySelector("#pressingInput"),
  ratingInput: document.querySelector("#ratingInput"),
  priceInput: document.querySelector("#priceInput"),
  quantityInput: document.querySelector("#quantityInput"),
  tagsInput: document.querySelector("#tagsInput"),
  coverInput: document.querySelector("#coverInput"),
  coverFileInput: document.querySelector("#coverFileInput"),
  clearCoverButton: document.querySelector("#clearCoverButton"),
  notesInput: document.querySelector("#notesInput"),
  albumLookupInput: document.querySelector("#albumLookupInput"),
  albumLookupButton: document.querySelector("#albumLookupButton"),
  albumLookupStatus: document.querySelector("#albumLookupStatus"),
  albumResults: document.querySelector("#albumResults"),
  lookupSourceLink: document.querySelector("#lookupSourceLink")
};

function getStorage() {
  try {
    return localStorage;
  } catch (error) {
    console.warn("브라우저 저장소에 접근할 수 없습니다.", error);
    return null;
  }
}

function safeStorageGet(key) {
  const storage = getStorage();
  if (!storage) return { ok: false, value: null, error: new Error("Storage unavailable") };
  try {
    return { ok: true, value: storage.getItem(key), error: null };
  } catch (error) {
    console.warn(`저장소 읽기에 실패했습니다: ${key}`, error);
    return { ok: false, value: null, error };
  }
}

function safeStorageSet(key, value) {
  const storage = getStorage();
  if (!storage) return { ok: false, error: new Error("Storage unavailable") };
  try {
    storage.setItem(key, value);
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error };
  }
}

function safeStorageRemove(key) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`저장소 삭제에 실패했습니다: ${key}`, error);
    return false;
  }
}

function listStorageBackupKeys(storage = getStorage()) {
  if (!storage) return [];
  const keys = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (typeof key === "string" && key.startsWith(`${STORAGE_BACKUP_PREFIX}.`)) {
        keys.push(key);
      }
    }
  } catch (error) {
    console.warn("백업 키 목록을 확인하지 못했습니다.", error);
  }
  return keys.sort((a, b) => {
    const timeA = Number(a.split(".").pop()) || 0;
    const timeB = Number(b.split(".").pop()) || 0;
    return timeA - timeB || a.localeCompare(b);
  });
}

function pruneStorageBackups(maxKeep = 0, excludeKey = "") {
  const storage = getStorage();
  if (!storage) return [];
  const keys = listStorageBackupKeys(storage).filter(key => key !== excludeKey);
  const removeCount = Math.max(0, keys.length - Math.max(0, maxKeep));
  const removed = [];
  for (let index = 0; index < removeCount; index += 1) {
    const key = keys[index];
    const read = safeStorageGet(key);
    if (safeStorageRemove(key) && read.ok && read.value !== null) {
      removed.push({ key, value: read.value });
    }
  }
  return removed;
}

function backUpInvalidStorage(key, rawValue, reason) {
  const backupKey = `${STORAGE_BACKUP_PREFIX}.${key}.${Date.now()}`;
  const removedBackups = [];
  let result = safeStorageSet(backupKey, rawValue);
  if (!result.ok) {
    const existingBackups = listStorageBackupKeys()
      .filter(existingKey => existingKey !== backupKey)
      .map(existingKey => {
        const read = safeStorageGet(existingKey);
        return read.ok && read.value !== null ? { key: existingKey, value: read.value } : null;
      })
      .filter(Boolean);
    for (const entry of existingBackups) {
      if (safeStorageRemove(entry.key)) {
        removedBackups.push(entry);
        result = safeStorageSet(backupKey, rawValue);
        if (result.ok) break;
      }
    }
    if (!result.ok) {
      for (const entry of removedBackups) {
        safeStorageSet(entry.key, entry.value);
      }
    }
  }

  if (result.ok) {
    removedBackups.push(...pruneStorageBackups(MAX_STORAGE_BACKUPS - 1, backupKey));
    safeStorageRemove(key);
    state.preservedCorruptKeys.delete(key);
    console.warn(`저장된 ${key} 값을 복구하지 못해 기본값으로 시작합니다.`, reason);
    setCatalogStatus("저장된 데이터 일부가 손상되어 기본값으로 복구했습니다.", "warning");
    return { backedUp: true, backupKey, removedBackups };
  }

  state.preservedCorruptKeys.add(key);
  console.warn(`손상된 저장소 백업에 실패해 원본을 보존합니다: ${key}`, result.error, reason);
  try {
    downloadBlob(`${backupKey}.json`, String(rawValue ?? ""), "application/json");
  } catch (downloadError) {
    console.warn(`손상된 저장소 파일 다운로드에 실패했습니다: ${key}`, downloadError);
  }
  setCatalogStatus("저장 공간이 부족해 손상된 데이터를 브라우저에 백업하지 못했습니다. 원본을 보존하고 파일 다운로드를 시도했습니다.", "warning");
  return { backedUp: false, backupKey, removedBackups: [] };
}

function parseStoredJson(key, fallback, { recoverInvalid = true } = {}) {
  const readResult = safeStorageGet(key);
  if (!readResult.ok) {
    setCatalogStatus("브라우저 저장소에 접근할 수 없어 임시 모드로 실행합니다.", "warning");
    return fallback;
  }
  const rawValue = readResult.value;
  if (!rawValue) return fallback;

  try {
    return JSON.parse(rawValue);
  } catch (error) {
    if (recoverInvalid) backUpInvalidStorage(key, rawValue, error);
    return fallback;
  }
}

function isPlainRecordObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readStoredMeta() {
  const readResult = safeStorageGet(STORAGE_META_KEY);
  if (!readResult.ok || !readResult.value) return { revision: null, replaceToken: null };
  try {
    const parsed = JSON.parse(readResult.value);
    return {
      revision: typeof parsed?.revision === "string" ? parsed.revision : null,
      replaceToken: typeof parsed?.replaceToken === "string" ? parsed.replaceToken : null
    };
  } catch {
    return { revision: null, replaceToken: null };
  }
}

function createRevision() {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function stableLegacyId(item, index, usedIds) {
  const source = JSON.stringify(item) || "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const base = `legacy-${index}-${(hash >>> 0).toString(16)}`;
  let candidate = base;
  let suffix = 1;
  while (usedIds.has(candidate)) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

function loadRecordsFromStorage({ recoverInvalid = true } = {}) {
  const readResult = safeStorageGet(STORAGE_KEY);
  if (!readResult.ok) {
    setCatalogStatus("브라우저 저장소에 접근할 수 없어 임시 모드로 실행합니다.", "warning");
    return { records: [], raw: null, revision: null, replaceToken: null, storageUnavailable: true, invalid: false };
  }

  const rawValue = readResult.value;
  const { revision, replaceToken } = readStoredMeta();
  if (!rawValue) {
    state.preservedCorruptKeys.delete(STORAGE_KEY);
    return { records: [], raw: null, revision, replaceToken, storageUnavailable: false, invalid: false };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawValue);
  } catch (error) {
    if (recoverInvalid) {
      const backup = backUpInvalidStorage(STORAGE_KEY, rawValue, error);
      return {
        records: [],
        raw: backup.backedUp ? null : rawValue,
        revision,
        replaceToken,
        storageUnavailable: false,
        invalid: !backup.backedUp
      };
    }
    return { records: [], raw: rawValue, revision, replaceToken, storageUnavailable: false, invalid: true };
  }

  if (!Array.isArray(parsed)) {
    if (recoverInvalid) {
      const backup = backUpInvalidStorage(STORAGE_KEY, rawValue, "records must be an array");
      return {
        records: [],
        raw: backup.backedUp ? null : rawValue,
        revision,
        replaceToken,
        storageUnavailable: false,
        invalid: !backup.backedUp
      };
    }
    return { records: [], raw: rawValue, revision, replaceToken, storageUnavailable: false, invalid: true };
  }

  const usedIds = new Set(
    parsed
      .filter(isPlainRecordObject)
      .map(item => stringField(item.id).trim())
      .filter(Boolean)
  );
  const validItems = [];
  let invalidCount = 0;
  for (let index = 0; index < parsed.length; index += 1) {
    const item = parsed[index];
    if (isPlainRecordObject(item)) {
      const explicitId = stringField(item.id).trim();
      if (explicitId) {
        validItems.push(normalizeRecord(item));
      } else {
        const fallbackId = stableLegacyId(item, index, usedIds);
        usedIds.add(fallbackId);
        validItems.push(normalizeRecord({ ...item, id: fallbackId }));
      }
    } else {
      invalidCount += 1;
    }
  }

  if (invalidCount > 0) {
    if (!recoverInvalid) {
      return { records: validItems, raw: rawValue, revision, replaceToken, storageUnavailable: false, invalid: true };
    }
    const backup = backUpInvalidStorage(STORAGE_KEY, rawValue, `${invalidCount} invalid record item(s)`);
    if (backup.backedUp && validItems.length > 0) {
      const serialized = JSON.stringify(validItems);
      let writeResult = safeStorageSet(STORAGE_KEY, serialized);
      let backupKept = true;
      if (!writeResult.ok) {
        safeStorageRemove(backup.backupKey);
        backupKept = false;
        writeResult = safeStorageSet(STORAGE_KEY, serialized);
      }
      if (writeResult.ok) {
        if (!backupKept) {
          try {
            downloadBlob(`${backup.backupKey}.json`, String(rawValue ?? ""), "application/json");
          } catch (downloadError) {
            console.warn(`손상된 저장소 파일 다운로드에 실패했습니다: ${STORAGE_KEY}`, downloadError);
          }
        }
        const nextRevision = createRevision();
        const metaPayload = { revision: nextRevision, updatedAt: Date.now() };
        if (replaceToken) metaPayload.replaceToken = replaceToken;
        const metaResult = safeStorageSet(STORAGE_META_KEY, JSON.stringify(metaPayload));
        const storedMeta = metaResult.ok ? { revision: nextRevision, replaceToken } : readStoredMeta();
        setCatalogStatus("저장된 데이터 일부가 손상되어 유효한 항목만 복구했습니다.", "warning");
        return {
          records: validItems,
          raw: serialized,
          revision: storedMeta.revision,
          replaceToken: storedMeta.replaceToken,
          storageUnavailable: false,
          invalid: false
        };
      }
      const restored = safeStorageSet(STORAGE_KEY, rawValue);
      for (let index = backup.removedBackups.length - 1; index >= 0; index -= 1) {
        const entry = backup.removedBackups[index];
        safeStorageSet(entry.key, entry.value);
      }
      state.preservedCorruptKeys.add(STORAGE_KEY);
      try {
        downloadBlob(`${backup.backupKey}.json`, String(rawValue ?? ""), "application/json");
      } catch (downloadError) {
        console.warn(`손상된 저장소 파일 다운로드에 실패했습니다: ${STORAGE_KEY}`, downloadError);
      }
      setCatalogStatus("저장 공간이 부족해 복구 결과를 저장하지 못했습니다. 원본을 보존하고 파일 다운로드를 시도했습니다.", "warning");
      return {
        records: validItems,
        raw: restored.ok ? rawValue : null,
        revision,
        replaceToken,
        storageUnavailable: false,
        invalid: true
      };
    }
    return {
      records: validItems,
      raw: backup.backedUp ? null : rawValue,
      revision,
      replaceToken,
      storageUnavailable: false,
      invalid: !backup.backedUp
    };
  }

  state.preservedCorruptKeys.delete(STORAGE_KEY);
  return { records: validItems, raw: rawValue, revision, replaceToken, storageUnavailable: false, invalid: false };
}

function load() {
  try {
    const loaded = loadRecordsFromStorage({ recoverInvalid: true });
    state.records = loaded.records;
    state.baseRecords = cloneRecords(loaded.records);
    state.lastSyncedRecordsRaw = loaded.raw;
    state.recordsRevision = loaded.revision;
    state.recordsReplaceToken = loaded.replaceToken;

    const prefs = parseStoredJson(PREFS_KEY, null, { recoverInvalid: true });
    if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) return;

    if (["all", "owned", "wishlist"].includes(prefs.filter)) state.filter = prefs.filter;
    if (prefs.filter === "listening") state.filter = "owned";
    if (typeof prefs.genre === "string" && prefs.genre) {
      state.genre = prefs.genre === "all" ? "all" : genreForCollection(prefs.genre);
    }
    if (["manual", "artist", "year", "rating", "price", "quantity"].includes(prefs.sort)) state.sort = prefs.sort;
    if (VIEW_MODES.has(prefs.viewMode)) state.viewMode = prefs.viewMode;
    if (THEMES.has(prefs.theme)) state.theme = prefs.theme;

    const columns = Number(prefs.columns);
    if (Number.isFinite(columns)) state.columns = Math.min(8, Math.max(3, columns));
  } catch (error) {
    console.error("초기 데이터를 불러오는 중 오류가 발생했습니다.", error);
    state.records = [];
    state.baseRecords = [];
    setCatalogStatus("저장된 데이터를 불러오는 중 오류가 발생해 기본값으로 시작했습니다.", "warning");
  }
}

function createId() {
  return window.crypto?.randomUUID ? window.crypto.randomUUID() : `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function savePrefs() {
  const payload = JSON.stringify({
    filter: state.filter,
    genre: state.genre,
    sort: state.sort,
    columns: state.columns,
    viewMode: state.viewMode,
    theme: state.theme
  });
  const result = safeStorageSet(PREFS_KEY, payload);
  if (!result.ok) {
    console.warn("보기 설정 저장에 실패했습니다.", result.error);
    return false;
  }
  return true;
}

function saveRecords({ replaceAll = false, replaceToken = state.recordsReplaceToken } = {}) {
  const serialized = JSON.stringify(state.records);
  const writeResult = safeStorageSet(STORAGE_KEY, serialized);
  if (!writeResult.ok) {
    console.error("컬렉션 저장에 실패했습니다.", writeResult.error);
    setCatalogStatus("브라우저 저장 공간이 부족해 변경사항을 저장하지 못했습니다. 큰 표지 파일을 줄이거나 JSON으로 백업하세요.", "warning");
    return false;
  }

  const nextRevision = createRevision();
  const nextReplaceToken = replaceAll ? nextRevision : replaceToken;
  const metaPayload = { revision: nextRevision, updatedAt: Date.now() };
  if (nextReplaceToken) metaPayload.replaceToken = nextReplaceToken;
  const metaResult = safeStorageSet(STORAGE_META_KEY, JSON.stringify(metaPayload));
  state.lastSyncedRecordsRaw = serialized;
  if (metaResult.ok) {
    state.recordsRevision = nextRevision;
    state.recordsReplaceToken = nextReplaceToken;
  } else {
    const storedMeta = readStoredMeta();
    state.recordsRevision = storedMeta.revision;
    state.recordsReplaceToken = storedMeta.replaceToken;
  }
  state.baseRecords = cloneRecords(state.records);
  state.preservedCorruptKeys.delete(STORAGE_KEY);
  return true;
}

function stringField(value) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function normalizeRating(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.min(5, Math.max(0, numeric));
}

function normalizeRecord(record) {
  const src = isPlainRecordObject(record) ? record : {};
  const id = stringField(src.id).trim() || createId();
  const condition = typeof src.condition === "string" && src.condition.trim() ? src.condition.trim() : "NM";
  const cover = typeof src.cover === "string" && src.cover.trim() ? src.cover.trim() : PLACEHOLDER_COVER;
  return {
    id,
    title: stringField(src.title).trim(),
    artist: stringField(src.artist).trim(),
    year: stringField(src.year).trim(),
    genre: genreForCollection(stringField(src.genre)),
    status: normalizeStatus(src.status),
    condition,
    pressing: stringField(src.pressing).trim(),
    rating: normalizeRating(src.rating),
    price: normalizePrice(src.price),
    quantity: normalizeQuantity(src.quantity),
    tags: Array.isArray(src.tags)
      ? src.tags.filter(tag => typeof tag === "string" || typeof tag === "number").map(tag => String(tag).trim()).filter(Boolean)
      : stringField(src.tags).split(",").map(tag => tag.trim()).filter(Boolean),
    cover,
    notes: stringField(src.notes)
  };
}

function cloneRecord(record) {
  return {
    ...record,
    tags: Array.isArray(record.tags) ? [...record.tags] : []
  };
}

function cloneRecords(records) {
  return records.map(cloneRecord);
}

const RECORD_SCALAR_FIELDS = [
  "title",
  "artist",
  "year",
  "genre",
  "status",
  "condition",
  "pressing",
  "rating",
  "price",
  "quantity",
  "cover",
  "notes"
];

function recordsEqual(a, b) {
  if (!a || !b) return false;
  for (const field of RECORD_SCALAR_FIELDS) {
    if (a[field] !== b[field]) return false;
  }
  const tagsA = Array.isArray(a.tags) ? a.tags : [];
  const tagsB = Array.isArray(b.tags) ? b.tags : [];
  if (tagsA.length !== tagsB.length) return false;
  for (let index = 0; index < tagsA.length; index += 1) {
    if (tagsA[index] !== tagsB[index]) return false;
  }
  return true;
}

function mergeRecordFields(baseRec, localRec, remoteRec) {
  const merged = cloneRecord(remoteRec);
  let conflicts = 0;

  for (const field of RECORD_SCALAR_FIELDS) {
    const localChanged = localRec[field] !== baseRec[field];
    const remoteChanged = remoteRec[field] !== baseRec[field];
    if (localChanged && !remoteChanged) {
      merged[field] = localRec[field];
    } else if (localChanged && remoteChanged && localRec[field] !== remoteRec[field]) {
      merged[field] = localRec[field];
      conflicts += 1;
    }
  }

  const baseTags = JSON.stringify(baseRec.tags || []);
  const localTags = JSON.stringify(localRec.tags || []);
  const remoteTags = JSON.stringify(remoteRec.tags || []);
  if (localTags !== baseTags && remoteTags === baseTags) {
    merged.tags = [...localRec.tags];
  } else if (localTags !== baseTags && remoteTags !== baseTags && localTags !== remoteTags) {
    const baseSet = new Set(baseRec.tags || []);
    const localSet = new Set(localRec.tags || []);
    const remoteSet = new Set(remoteRec.tags || []);
    merged.tags = [
      ...new Set([
        ...(remoteRec.tags || []).filter(tag => localSet.has(tag) || !baseSet.has(tag)),
        ...(localRec.tags || []).filter(tag => !baseSet.has(tag) && !remoteSet.has(tag))
      ])
    ];
    conflicts += 1;
  }

  return { record: normalizeRecord(merged), conflicts };
}

function mergeRecordCollections(base, local, remote) {
  const baseMap = new Map(base.map(record => [record.id, record]));
  const localMap = new Map(local.map(record => [record.id, record]));
  const remoteMap = new Map(remote.map(record => [record.id, record]));

  const baseOrder = base.map(record => record.id);
  const localExistingOrder = local.filter(record => baseMap.has(record.id)).map(record => record.id);
  const baseFilteredForLocal = baseOrder.filter(id => localMap.has(id));
  const localReordered = JSON.stringify(localExistingOrder) !== JSON.stringify(baseFilteredForLocal);

  let conflicts = 0;
  const merged = [];
  const placedIds = new Set();

  function resolvePair(id) {
    const baseRec = baseMap.get(id);
    const localRec = localMap.get(id);
    const remoteRec = remoteMap.get(id);

    if (localRec && remoteRec) {
      if (!baseRec) {
        if (!recordsEqual(localRec, remoteRec)) conflicts += 1;
        return cloneRecord(localRec);
      }
      if (recordsEqual(baseRec, localRec)) return cloneRecord(remoteRec);
      if (recordsEqual(baseRec, remoteRec)) return cloneRecord(localRec);
      const result = mergeRecordFields(baseRec, localRec, remoteRec);
      conflicts += result.conflicts;
      return result.record;
    }

    if (localRec && !remoteRec) {
      if (!baseRec) return cloneRecord(localRec);
      if (recordsEqual(baseRec, localRec)) return null;
      conflicts += 1;
      return cloneRecord(localRec);
    }

    if (!localRec && remoteRec) {
      if (!baseRec) return cloneRecord(remoteRec);
      if (recordsEqual(baseRec, remoteRec)) return null;
      conflicts += 1;
      return cloneRecord(remoteRec);
    }

    return null;
  }

  function pushId(id) {
    if (placedIds.has(id)) return;
    placedIds.add(id);
    const resolved = resolvePair(id);
    if (resolved) merged.push(resolved);
  }

  if (localReordered) {
    for (const remoteRec of remote) {
      if (!baseMap.has(remoteRec.id)) pushId(remoteRec.id);
    }
    for (const localRec of local) {
      pushId(localRec.id);
    }
    for (const remoteRec of remote) {
      pushId(remoteRec.id);
    }
  } else {
    for (const localRec of local) {
      if (!baseMap.has(localRec.id) && !remoteMap.has(localRec.id)) {
        pushId(localRec.id);
      }
    }
    for (const remoteRec of remote) {
      pushId(remoteRec.id);
    }
    for (const localRec of local) {
      pushId(localRec.id);
    }
  }

  return { records: merged, conflicts };
}

function hasExternalStorageChange() {
  const readResult = safeStorageGet(STORAGE_KEY);
  if (!readResult.ok) return false;
  const currentRaw = readResult.value;
  const currentMeta = readStoredMeta();
  return currentRaw !== state.lastSyncedRecordsRaw
    || currentMeta.revision !== state.recordsRevision
    || currentMeta.replaceToken !== state.recordsReplaceToken;
}

function syncFromExternalStorage() {
  const loaded = loadRecordsFromStorage({ recoverInvalid: false });
  if (loaded.storageUnavailable) return false;
  if (loaded.invalid) {
    setCatalogStatus("저장소 데이터가 손상되어 외부 동기화를 중단했습니다.", "warning");
    return false;
  }
  const replaceTokenChanged = loaded.replaceToken !== state.recordsReplaceToken;
  const externalReset = loaded.raw === null;
  state.records = loaded.records;
  state.baseRecords = cloneRecords(loaded.records);
  state.lastSyncedRecordsRaw = loaded.raw;
  state.recordsRevision = loaded.revision;
  state.recordsReplaceToken = loaded.replaceToken;
  if (externalReset || replaceTokenChanged) {
    bumpCollectionGeneration();
  } else if (
    state.isRefreshing
    && state.refreshSnapshotIds.size > 0
    && !state.records.some(record => state.refreshSnapshotIds.has(record.id))
  ) {
    state.refreshController?.abort();
  }
  render();
  renderCatalogResults();
  return true;
}

function handleStorageEvent(event) {
  if (!event) return;
  if (event.key !== null && event.key !== STORAGE_KEY && event.key !== STORAGE_META_KEY) return;
  if (!hasExternalStorageChange()) return;
  syncFromExternalStorage();
}

function bumpCollectionGeneration() {
  state.collectionGeneration += 1;
  state.refreshController?.abort();
  state.refreshController = null;
  for (const controller of state.pendingCatalogAddControllers.values()) {
    controller.abort();
  }
  state.pendingCatalogAddControllers.clear();
  state.pendingCatalogAdds.clear();
  if (els.catalogSearchStatus.textContent === "컬렉션에 추가 중입니다...") {
    setCatalogStatus("");
  }
}

function snapshotCollectionState() {
  return {
    records: cloneRecords(state.records),
    baseRecords: cloneRecords(state.baseRecords),
    filter: state.filter,
    genre: state.genre,
    sort: state.sort,
    columns: state.columns,
    viewMode: state.viewMode,
    theme: state.theme
  };
}

function restoreCollectionState(snapshot) {
  state.records = cloneRecords(snapshot.records);
  state.baseRecords = cloneRecords(snapshot.baseRecords || snapshot.records);
  state.filter = snapshot.filter;
  state.genre = snapshot.genre;
  state.sort = snapshot.sort;
  state.columns = snapshot.columns;
  state.viewMode = VIEW_MODES.has(snapshot.viewMode) ? snapshot.viewMode : "board";
  state.theme = THEMES.has(snapshot.theme) ? snapshot.theme : "light";
}

function commitCollectionChange(mutator, failureMessage, { replaceAll = false, abortOnExternalReplace = false } = {}) {
  if (state.preservedCorruptKeys.has(STORAGE_KEY)) {
    const overwrite = confirm("백업하지 못한 손상 데이터가 저장소에 남아 있습니다. 지금 저장하면 기존 손상 데이터를 덮어씁니다. 계속할까요?");
    if (!overwrite) return false;
  }

  const externalChanged = hasExternalStorageChange();
  if (replaceAll && externalChanged) {
    const overwrite = confirm("다른 탭에서 컬렉션이 변경되었습니다. 그래도 현재 작업으로 덮어쓸까요?");
    if (!overwrite) {
      syncFromExternalStorage();
      return false;
    }
  }

  const snapshot = snapshotCollectionState();
  const baseSnapshot = cloneRecords(state.baseRecords);
  mutator();
  state.records = state.records.map(normalizeRecord);

  let mergedInfo = null;
  let nextReplaceToken = state.recordsReplaceToken;
  let externalReplaced = false;
  if (!replaceAll && externalChanged) {
    const remoteLoaded = loadRecordsFromStorage({ recoverInvalid: false });
    if (remoteLoaded.invalid) {
      restoreCollectionState(snapshot);
      render();
      setCatalogStatus("저장소 데이터가 손상되어 병합을 중단했습니다. 손상된 원본을 보존했습니다.", "warning");
      alert("저장소 데이터가 손상되어 변경사항을 저장하지 않았습니다.");
      return false;
    }
    if (!remoteLoaded.storageUnavailable) {
      externalReplaced = remoteLoaded.raw === null
        || remoteLoaded.replaceToken !== state.recordsReplaceToken;
      if (abortOnExternalReplace && externalReplaced) {
        restoreCollectionState(snapshot);
        syncFromExternalStorage();
        return false;
      }
      nextReplaceToken = remoteLoaded.replaceToken;
      mergedInfo = mergeRecordCollections(baseSnapshot, state.records, remoteLoaded.records);
      state.records = mergedInfo.records;
    }
  }

  if (saveRecords({ replaceAll, replaceToken: nextReplaceToken })) {
    if (externalReplaced) bumpCollectionGeneration();
    const prefsChanged = state.filter !== snapshot.filter
      || state.genre !== snapshot.genre
      || state.sort !== snapshot.sort
      || state.columns !== snapshot.columns
      || state.viewMode !== snapshot.viewMode
      || state.theme !== snapshot.theme;
    if (prefsChanged || replaceAll) savePrefs();
    render();
    renderCatalogResults();
    if (mergedInfo) {
      setCatalogStatus(
        mergedInfo.conflicts > 0
          ? "다른 탭의 변경사항과 병합했습니다. 같은 항목이 동시에 수정되어 내용을 확인하세요."
          : "다른 탭의 변경사항과 병합해 저장했습니다.",
        mergedInfo.conflicts > 0 ? "warning" : "success"
      );
    }
    return true;
  }

  restoreCollectionState(snapshot);
  render();
  alert(failureMessage || "저장 공간이 부족해 변경사항을 저장하지 못했습니다.");
  return false;
}

function applyTheme() {
  const theme = THEMES.has(state.theme) ? state.theme : "light";
  const label = theme === "dark" ? "다크" : "라이트";
  document.documentElement.dataset.theme = theme;
  els.themeToggleButton.textContent = label;
  els.themeToggleButton.setAttribute("aria-label", `${label} 모드`);
  els.themeToggleButton.setAttribute("aria-pressed", String(theme === "dark"));
}

function statusLabel(status) {
  return {
    owned: "보유",
    wishlist: "위시"
  }[status] || status;
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function normalizedText(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeStatus(value) {
  return STATUSES.has(value) ? value : "owned";
}

function normalizePrice(value) {
  const numeric = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : 0;
}

function normalizeQuantity(value) {
  const numeric = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(numeric) && numeric > 0 ? Math.max(1, Math.floor(numeric)) : 1;
}

function releaseYearForSort(value) {
  const year = Number(String(value || "").slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : Number.POSITIVE_INFINITY;
}

function compareArtistThenYear(a, b) {
  return String(a.artist || "").localeCompare(String(b.artist || ""), "ko", { sensitivity: "base" })
    || releaseYearForSort(a.year) - releaseYearForSort(b.year)
    || String(a.title || "").localeCompare(String(b.title || ""), "ko", { sensitivity: "base" });
}

function quantitySum(records) {
  return records.reduce((sum, record) => sum + normalizeQuantity(record.quantity), 0);
}

function recordTotalValue(record) {
  return normalizePrice(record.price) * normalizeQuantity(record.quantity);
}

function formatWon(value) {
  const price = normalizePrice(value);
  return `${new Intl.NumberFormat("ko-KR").format(price)}원`;
}

function normalizedGenreKey(value) {
  return normalizedText(value)
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanGenreLabel(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function genrePresetFor(value) {
  const cleanValue = cleanGenreLabel(value);
  if (!cleanValue) return "";
  const preset = GENRE_PRESETS.find(genre => normalizedGenreKey(genre) === normalizedGenreKey(cleanValue));
  if (preset) return preset;

  const directAlias = GENRE_ALIASES.get(normalizedText(cleanValue));
  if (directAlias) return directAlias;

  const normalizedValue = normalizedGenreKey(cleanValue);
  for (const [alias, genre] of GENRE_ALIASES) {
    const normalizedAlias = normalizedGenreKey(alias);
    if (normalizedValue === normalizedAlias || normalizedValue.includes(normalizedAlias)) return genre;
  }

  return "";
}

function genreForCollection(value) {
  return genrePresetFor(value) || cleanGenreLabel(value);
}

function optionMarkup(value, label = value) {
  return `<option value="${escapeText(value)}">${escapeText(label)}</option>`;
}

function genreOptgroups(genres) {
  const selectedGenres = new Set(genres.map(cleanGenreLabel).filter(Boolean));
  const categoryGroups = GENRE_CATEGORIES.map(category => ({
    label: category.label,
    genres: category.genres.filter(genre => selectedGenres.has(genre))
  })).filter(category => category.genres.length);
  const customGenres = [...selectedGenres]
    .filter(genre => !GENRE_PRESET_SET.has(genre))
    .sort((a, b) => a.localeCompare(b, "ko"));

  return [
    ...categoryGroups.map(category => `
      <optgroup label="${escapeText(category.label)}">
        ${category.genres.map(genre => optionMarkup(genre)).join("")}
      </optgroup>
    `),
    customGenres.length ? `
      <optgroup label="내 장르">
        ${customGenres.map(genre => optionMarkup(genre)).join("")}
      </optgroup>
    ` : ""
  ].join("");
}

function renderGenreInputOptions(currentGenre = "") {
  const current = cleanGenreLabel(currentGenre);
  els.genreInput.innerHTML = [
    optionMarkup("", "선택 안 함"),
    ...GENRE_CATEGORIES.map(category => `
      <optgroup label="${escapeText(category.label)}">
        ${category.genres.map(genre => optionMarkup(genre)).join("")}
      </optgroup>
    `),
    optionMarkup(CUSTOM_GENRE_VALUE, "직접 입력")
  ].join("");

  if (GENRE_PRESET_SET.has(current)) {
    els.genreInput.value = current;
    els.genreCustomInput.value = "";
  } else if (current) {
    els.genreInput.value = CUSTOM_GENRE_VALUE;
    els.genreCustomInput.value = current;
  } else {
    els.genreInput.value = "";
    els.genreCustomInput.value = "";
  }

  updateGenreCustomVisibility();
}

function updateGenreCustomVisibility() {
  const isCustom = els.genreInput.value === CUSTOM_GENRE_VALUE;
  els.genreCustomInput.hidden = !isCustom;
  els.genreCustomInput.disabled = !isCustom;
  if (isCustom) return;
  els.genreCustomInput.value = "";
}

function selectedGenreValue() {
  if (els.genreInput.value === CUSTOM_GENRE_VALUE) return cleanGenreLabel(els.genreCustomInput.value);
  return cleanGenreLabel(els.genreInput.value);
}

function artistCreditName(result) {
  if (result.artist) return result.artist;
  return (result["artist-credit"] || [])
    .map(credit => `${credit.name || credit.artist?.name || ""}${credit.joinphrase || ""}`)
    .join("")
    .trim();
}

function albumCoverUrl(id, size = 250) {
  return `${COVER_ART_RELEASE_GROUP_URL}${id}/front-${size}`;
}

function musicBrainzUrl(id) {
  return `https://musicbrainz.org/release-group/${id}`;
}

function setLookupStatus(message, tone = "muted") {
  els.albumLookupStatus.textContent = message;
  els.albumLookupStatus.dataset.tone = tone;
  els.albumLookupStatus.hidden = !message;
}

function setCatalogStatus(message, tone = "muted") {
  els.catalogSearchStatus.textContent = message;
  els.catalogSearchStatus.dataset.tone = tone;
  els.catalogSearchStatus.hidden = !message;
}

function lookupSearchText() {
  return els.albumLookupInput.value.trim() || [els.titleInput.value, els.artistInput.value].filter(Boolean).join(" ").trim();
}

function lookupResultCover(result, size = 250) {
  return result.coverURL || albumCoverUrl(result.id, size);
}

function createAbortError() {
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}

function sleep(ms, signal = undefined) {
  if (signal?.aborted) return Promise.reject(createAbortError());
  return new Promise((resolve, reject) => {
    const timerId = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timerId);
      reject(createAbortError());
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function retryDelay(response, attempt) {
  const retryAfter = Number(response?.headers?.get("Retry-After"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000;
  return 900 * 2 ** attempt;
}

async function fetchMusicBrainzJson(url, { signal, retries = 2 } = {}) {
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    let response = null;

    try {
      response = await fetch(url, {
        signal,
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      if (error.name === "AbortError" || attempt === retries) throw error;
      lastError = error;
      await sleep(900 * 2 ** attempt, signal);
      continue;
    }

    if (response.ok) return response.json();
    if (!MUSICBRAINZ_RETRY_STATUSES.has(response.status) || attempt === retries) {
      const error = new Error(`검색 서비스 오류 ${response.status}`);
      error.status = response.status;
      throw error;
    }

    await sleep(retryDelay(response, attempt), signal);
  }

  if (lastError) throw lastError;
  throw new Error("검색 서비스 응답을 받을 수 없습니다.");
}

function renderAlbumResults() {
  els.albumResults.innerHTML = state.albumResults.map(result => {
    const year = (result["first-release-date"] || "").slice(0, 4) || "연도 미상";
    const artist = artistCreditName(result) || "아티스트 미상";
    const source = result.score ? `일치도 ${result.score}` : "검색 결과";
    return `
      <button class="album-result" type="button" data-album-result-id="${escapeText(result.id)}">
        <img src="${escapeText(lookupResultCover(result))}" alt="${escapeText(result.title)} 표지" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_COVER}'">
        <span>
          <strong>${escapeText(result.title)}</strong>
          <span>${escapeText(artist)}</span>
          <span>${escapeText(year)} · ${escapeText(source)}</span>
        </span>
      </button>
    `;
  }).join("");
}

function catalogResultKey(result) {
  return `${normalizedText(artistCreditName(result))}::${normalizedText(result.title)}`;
}

function recordKey(record) {
  return `${normalizedText(record.artist)}::${normalizedText(record.title)}`;
}

function renderCatalogResults() {
  els.catalogResults.innerHTML = state.catalogResults.map(result => {
    const year = (result["first-release-date"] || "").slice(0, 4) || "연도 미상";
    const artist = artistCreditName(result) || "아티스트 미상";
    const owned = state.records.some(record => recordKey(record) === catalogResultKey(result));
    const pending = state.pendingCatalogAdds.has(result.id);
    const locked = owned || pending;
    return `
      <article class="catalog-result${owned ? " is-owned" : ""}${pending ? " is-pending" : ""}" draggable="${locked ? "false" : "true"}" data-catalog-result-id="${escapeText(result.id)}">
        <img src="${escapeText(lookupResultCover(result))}" alt="${escapeText(result.title)} 표지" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_COVER}'">
        <span>
          <strong>${escapeText(result.title)}</strong>
          <span>${escapeText(artist)}</span>
          <span>${escapeText(year)} · ${pending ? "추가 중" : "검색 결과"}</span>
        </span>
        <button type="button" data-add-catalog-id="${escapeText(result.id)}" aria-label="${escapeText(result.title)} 추가" title="추가" ${locked ? "disabled" : ""}>${pending ? "..." : "+"}</button>
      </article>
    `;
  }).join("");
}

async function fetchAlbumCandidates(query, limit = 10, signal = undefined) {
  const params = new URLSearchParams({
    query,
    type: "album",
    fmt: "json",
    limit: String(limit)
  });
  const payload = await fetchMusicBrainzJson(`${MUSICBRAINZ_RELEASE_GROUP_URL}?${params}`, { signal });
  return (payload["release-groups"] || []).filter(result => result.id && result.title);
}

function cancelDialogAlbumRequests() {
  state.albumApplyToken += 1;
  state.albumApplyController?.abort();
  state.albumApplyController = null;
}

async function searchAlbums() {
  const query = lookupSearchText();
  if (!query) {
    setLookupStatus("앨범명이나 아티스트를 입력하세요.", "warning");
    return;
  }

  cancelDialogAlbumRequests();
  state.albumLookupController?.abort();
  state.albumLookupController = new AbortController();
  state.albumResults = [];
  renderAlbumResults();
  setLookupStatus("검색 중...");

  try {
    state.albumResults = (await fetchAlbumCandidates(query, DIALOG_SEARCH_LIMIT, state.albumLookupController.signal)).slice(0, DIALOG_SEARCH_LIMIT);
    renderAlbumResults();
    setLookupStatus(
      state.albumResults.length ? `${state.albumResults.length}개 후보를 찾았습니다.` : "검색 결과가 없습니다.",
      state.albumResults.length ? "success" : "warning"
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    setLookupStatus(`검색에 실패했습니다: ${error.message}`, "warning");
  }
}

async function searchCatalog() {
  const query = els.searchInput.value.trim();
  state.catalogQuery = query;
  if (!query) {
    state.catalogResults = [];
    renderCatalogResults();
    setCatalogStatus("앨범명이나 아티스트를 입력하세요.", "warning");
    return;
  }

  state.catalogSearchController?.abort();
  state.catalogSearchController = new AbortController();
  state.catalogResults = [];
  renderCatalogResults();
  setCatalogStatus("검색 중...");

  try {
    state.catalogResults = (await fetchAlbumCandidates(query, CATALOG_SEARCH_LIMIT, state.catalogSearchController.signal)).slice(0, CATALOG_SEARCH_LIMIT);
    renderCatalogResults();
    setCatalogStatus(
      state.catalogResults.length ? `${state.catalogResults.length}개 후보를 찾았습니다.` : "검색 결과가 없습니다.",
      state.catalogResults.length ? "success" : "warning"
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    setCatalogStatus(`검색에 실패했습니다: ${error.message}`, "warning");
  }
}

function bestGenre(detail) {
  const genres = [...(detail.genres || [])].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
  return genreForCollection(genres[0]?.name || "");
}

async function lookupAlbumDetails(id, { signal } = {}) {
  const params = new URLSearchParams({
    inc: "genres+tags",
    fmt: "json"
  });
  return fetchMusicBrainzJson(`${MUSICBRAINZ_RELEASE_GROUP_URL}${id}?${params}`, { signal, retries: 1 }).catch(error => {
    if (error?.name === "AbortError") throw error;
    return null;
  });
}

async function applyAlbumResult(id) {
  const result = state.albumResults.find(item => item.id === id);
  if (!result) return;

  cancelDialogAlbumRequests();
  const token = state.albumApplyToken;
  const controller = new AbortController();
  state.albumApplyController = controller;

  setLookupStatus("선택한 앨범의 장르 정보를 확인 중입니다...");
  let detail = null;
  try {
    detail = await lookupAlbumDetails(id, { signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") return;
    detail = null;
  }
  if (token !== state.albumApplyToken || controller.signal.aborted) return;

  const genre = detail ? bestGenre(detail) : "";
  const year = (result["first-release-date"] || "").slice(0, 4);
  const tags = [
    genre,
    ...(detail?.genres || []).slice(0, 3).map(item => item.name),
    result["primary-type"]
  ].filter(Boolean);
  const coverUrl = albumCoverUrl(id, 500);

  els.titleInput.value = result.title || "";
  els.artistInput.value = artistCreditName(result);
  els.yearInput.value = year;
  if (genre) renderGenreInputOptions(genre);
  els.coverInput.value = coverUrl;
  els.coverFileInput.value = "";
  els.tagsInput.value = [...new Set(tags)].join(", ");
  els.notesInput.value = upsertMusicBrainzNote(els.notesInput.value, id);
  els.lookupSourceLink.href = musicBrainzUrl(id);
  state.coverDraft = "";
  state.coverRemoved = false;
  state.initialCoverUrl = coverUrl;
  updateClearCoverButton();
  setLookupStatus("앨범 정보를 입력칸에 반영했습니다. 컨디션/프레싱만 확인해서 저장하세요.", "success");
}

async function recordFromCatalogResult(result, signal = undefined) {
  const detail = await lookupAlbumDetails(result.id, { signal });
  const genre = detail ? bestGenre(detail) : "";
  const year = (result["first-release-date"] || "").slice(0, 4);
  const tags = [
    genre,
    ...(detail?.genres || []).slice(0, 3).map(item => item.name),
    result["primary-type"]
  ].filter(Boolean);

  return normalizeRecord({
    title: result.title,
    artist: artistCreditName(result),
    year,
    genre,
    status: "owned",
    condition: "NM",
    pressing: "",
    rating: 0,
    price: 0,
    quantity: 1,
    tags: [...new Set(tags)],
    cover: albumCoverUrl(result.id, 500),
    notes: `MusicBrainz: ${musicBrainzUrl(result.id)}`
  });
}

async function addCatalogResult(id, targetRecordId = "") {
  const result = state.catalogResults.find(item => item.id === id);
  if (!result) return;
  if (state.pendingCatalogAdds.has(id)) return;

  const key = catalogResultKey(result);
  if (state.records.some(record => recordKey(record) === key)) {
    setCatalogStatus("이미 컬렉션에 있는 LP입니다.", "warning");
    renderCatalogResults();
    return;
  }

  const generation = state.collectionGeneration;
  const controller = new AbortController();
  state.pendingCatalogAdds.add(id);
  state.pendingCatalogAddControllers.set(id, controller);
  renderCatalogResults();
  setCatalogStatus("컬렉션에 추가 중입니다...");

  try {
    const record = await recordFromCatalogResult(result, controller.signal);
    if (generation !== state.collectionGeneration || controller.signal.aborted) return;

    if (state.records.some(item => recordKey(item) === key)) {
      setCatalogStatus("이미 컬렉션에 있는 LP입니다.", "warning");
      return;
    }

    const committed = commitCollectionChange(() => {
      const targetIndex = state.records.findIndex(item => item.id === targetRecordId);
      if (targetIndex >= 0) {
        state.records.splice(targetIndex, 0, record);
      } else {
        state.records.unshift(record);
      }
      state.sort = "manual";
    }, "저장 공간이 부족해 검색 결과를 컬렉션에 추가하지 못했습니다.", { abortOnExternalReplace: true });

    if (committed && els.catalogSearchStatus.dataset.tone !== "warning") {
      setCatalogStatus(`${record.artist} - ${record.title} 추가됨`, "success");
    }
  } catch (error) {
    if (error?.name === "AbortError" || generation !== state.collectionGeneration) return;
    console.error("검색 결과 추가에 실패했습니다.", error);
    setCatalogStatus(`LP 추가에 실패했습니다: ${error.message}`, "warning");
  } finally {
    if (state.pendingCatalogAddControllers.get(id) === controller) {
      state.pendingCatalogAddControllers.delete(id);
      state.pendingCatalogAdds.delete(id);
    }
    if (!state.pendingCatalogAdds.size && els.catalogSearchStatus.textContent === "컬렉션에 추가 중입니다...") {
      setCatalogStatus("");
    }
    renderCatalogResults();
  }
}

function filteredRecords() {
  let records = state.records.filter(record => {
    const matchesStatus = state.filter === "all" || record.status === state.filter;
    const matchesGenre = state.genre === "all" || record.genre === state.genre;
    return matchesStatus && matchesGenre;
  });

  if (state.sort !== "manual") {
    records = [...records].sort((a, b) => {
      if (state.sort === "artist") return compareArtistThenYear(a, b);
      if (state.sort === "year") return Number(a.year || 0) - Number(b.year || 0);
      if (state.sort === "rating") return Number(b.rating || 0) - Number(a.rating || 0);
      if (state.sort === "price") return normalizePrice(b.price) - normalizePrice(a.price) || a.title.localeCompare(b.title, "ko");
      if (state.sort === "quantity") return normalizeQuantity(b.quantity) - normalizeQuantity(a.quantity) || a.title.localeCompare(b.title, "ko");
      return 0;
    });
  }

  return records;
}

function renderGenreOptions() {
  const genres = [...new Set(state.records.map(record => cleanGenreLabel(record.genre)).filter(Boolean))];
  const current = state.genre;
  els.genreFilter.innerHTML = [
    `<option value="all">전체 장르</option>`,
    genreOptgroups(genres)
  ].join("");
  els.genreFilter.value = genres.includes(current) ? current : "all";
  state.genre = els.genreFilter.value;
}

function renderBoardTitleMeta() {
  const genre = state.genre === "all" ? "" : state.genre;
  els.boardTitleMeta.textContent = genre;
  els.boardTitleMeta.hidden = !genre;
}

function renderStats(records) {
  const ownedTotal = state.records
    .filter(record => record.status === "owned")
    .reduce((sum, record) => sum + recordTotalValue(record), 0);
  els.ownedCount.textContent = quantitySum(state.records.filter(record => record.status === "owned"));
  els.wishCount.textContent = quantitySum(state.records.filter(record => record.status === "wishlist"));
  els.totalPrice.textContent = formatWon(ownedTotal);
  els.visibleCount.textContent = `${quantitySum(records)}장`;
}

function renderMiniList(records) {
  els.miniList.innerHTML = records.map(record => `
    <li>
      <button type="button" data-edit-id="${escapeText(record.id)}">
        <img src="${escapeText(record.cover || PLACEHOLDER_COVER)}" alt="" onerror="this.onerror=null;this.src='${PLACEHOLDER_COVER}'">
        <span>
          <span class="mini-title">${escapeText(record.title)}</span>
          <span class="mini-artist">${escapeText(record.artist)}</span>
        </span>
        <span class="status-dot ${escapeText(record.status)}" aria-label="${escapeText(statusLabel(record.status))}"></span>
      </button>
    </li>
  `).join("");
}

function renderEmptyState(records) {
  const hasVisibleRecords = records.length > 0;
  const hasCollectionRecords = state.records.length > 0;
  els.emptyState.hidden = hasVisibleRecords;
  if (hasVisibleRecords) return;

  if (hasCollectionRecords) {
    els.emptyTitle.textContent = "현재 필터에 맞는 LP가 없습니다";
    els.emptyCopy.textContent = "상태나 장르 필터를 풀면 저장된 LP를 다시 볼 수 있습니다.";
    els.sampleCollectionButton.hidden = true;
    els.clearFiltersButton.hidden = false;
    return;
  }

  els.emptyTitle.textContent = "아직 컬렉션이 비어 있습니다";
  els.emptyCopy.textContent = "MusicBrainz에서 검색하거나 직접 추가해서 LP 보유·위시 목록을 정리하세요.";
  els.sampleCollectionButton.hidden = false;
  els.clearFiltersButton.hidden = true;
}

function loadSampleCollection() {
  if (state.records.length && !confirm("샘플 컬렉션으로 현재 화면을 교체할까요? 기존 데이터는 JSON으로 백업한 뒤 진행하는 것을 권장합니다.")) return;

  const committed = commitCollectionChange(() => {
    state.records = SAMPLE_RECORDS.map(record => normalizeRecord({ ...record, id: createId() }));
    state.filter = "all";
    state.genre = "all";
    state.sort = "manual";
    state.viewMode = "board";
    state.columns = Math.max(4, Math.min(6, state.columns));
  }, "저장 공간이 부족해 샘플 컬렉션을 불러오지 못했습니다.", { replaceAll: true });

  if (committed) {
    bumpCollectionGeneration();
    setCatalogStatus("샘플 컬렉션 4장을 불러왔습니다. 필요하면 JSON으로 내보내거나 초기화할 수 있습니다.", "success");
  }
}

function clearFilters() {
  state.filter = "all";
  state.genre = "all";
  render();
  savePrefs();
}

function renderBoard(records) {
  els.board.style.setProperty("--columns", state.columns);
  els.board.dataset.viewMode = state.viewMode;
  els.boardWrap.dataset.viewMode = state.viewMode;
  els.board.innerHTML = records.map(record => `
    <article class="record-card" draggable="true" data-record-id="${escapeText(record.id)}">
      <img class="record-cover" src="${escapeText(record.cover || PLACEHOLDER_COVER)}" alt="${escapeText(record.title)} 표지" onerror="this.onerror=null;this.src='${PLACEHOLDER_COVER}'">
      <div class="card-actions">
        <button type="button" data-edit-id="${escapeText(record.id)}" aria-label="수정" title="수정">✎</button>
      </div>
      <div class="record-body">
        <div class="record-kicker">
          <span>${escapeText(statusLabel(record.status))}</span>
          <span>${escapeText(record.condition)}</span>
        </div>
        <h3 class="record-title">${escapeText(record.title)}</h3>
        <span class="record-artist">${escapeText(record.artist)}</span>
        <div class="record-meta">
          ${record.year ? `<span class="pill">${escapeText(record.year)}</span>` : ""}
          ${record.genre ? `<span class="pill">${escapeText(record.genre)}</span>` : ""}
          ${record.pressing ? `<span class="pill">${escapeText(record.pressing)}</span>` : ""}
          ${record.rating ? `<span class="pill">★ ${escapeText(record.rating)}</span>` : ""}
          ${record.price ? `<span class="pill">${escapeText(formatWon(record.price))}</span>` : ""}
          ${normalizeQuantity(record.quantity) > 1 ? `<span class="pill">수량 ${escapeText(normalizeQuantity(record.quantity))}</span>` : ""}
        </div>
      </div>
    </article>
  `).join("");

  renderEmptyState(records);
}

function render() {
  state.records = state.records.map(normalizeRecord);
  applyTheme();
  renderGenreOptions();
  renderBoardTitleMeta();
  const records = filteredRecords();
  renderStats(records);
  renderMiniList(records);
  renderBoard(records);
  els.sortSelect.value = state.sort;
  els.columnRange.value = state.columns;
  els.segments.forEach(button => button.classList.toggle("is-active", button.dataset.filter === state.filter));
  els.viewModeButtons.forEach(button => {
    const active = button.dataset.viewMode === state.viewMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  return true;
}

function updateClearCoverButton(record = null) {
  if (!els.clearCoverButton) return;
  const coverInputValue = els.coverInput.value.trim();
  const targetRecord = record || findRecord(els.recordId.value)
    || (state.dialogBaseRecord?.id === els.recordId.value ? state.dialogBaseRecord : null);
  const existingCover = typeof targetRecord?.cover === "string" ? targetRecord.cover.trim() : "";
  const hasExistingCustomCover = Boolean(existingCover && existingCover !== PLACEHOLDER_COVER);
  const hasCover = Boolean(state.coverDraft || coverInputValue || (!state.coverRemoved && hasExistingCustomCover));
  els.clearCoverButton.disabled = !hasCover;
}

function openDialog(record = null) {
  cancelDialogAlbumRequests();
  state.albumLookupController?.abort();
  state.albumLookupController = null;
  state.coverDraft = "";
  state.coverRemoved = false;
  state.dialogBaseRecord = record ? cloneRecord(normalizeRecord(record)) : null;
  state.albumResults = [];
  renderAlbumResults();
  els.form.reset();
  els.coverFileInput.value = "";
  els.albumLookupInput.value = record ? [record.title, record.artist].filter(Boolean).join(" ") : "";
  els.lookupSourceLink.href = "https://musicbrainz.org/";
  setLookupStatus("");
  els.recordId.value = record?.id || "";
  els.dialogTitle.textContent = record ? "LP 수정" : "LP 추가";
  els.titleInput.value = record?.title || "";
  els.artistInput.value = record?.artist || "";
  els.yearInput.value = record?.year || "";
  renderGenreInputOptions(record?.genre || "");
  els.statusInput.value = record?.status || "owned";
  els.conditionInput.value = record?.condition || "NM";
  els.pressingInput.value = record?.pressing || "";
  els.ratingInput.value = record?.rating || "";
  els.priceInput.value = record?.price || "";
  els.quantityInput.value = record?.quantity || 1;
  els.tagsInput.value = record?.tags?.join(", ") || "";
  const recordCover = typeof record?.cover === "string" ? record.cover.trim() : "";
  state.initialCoverUrl = /^https?:\/\//i.test(recordCover) ? recordCover : "";
  els.coverInput.value = state.initialCoverUrl;
  els.notesInput.value = record?.notes || "";
  els.deleteRecordButton.hidden = !record;
  updateClearCoverButton(record);
  els.dialog.showModal();
}

function closeDialog() {
  cancelDialogAlbumRequests();
  state.albumLookupController?.abort();
  state.albumLookupController = null;
  state.dialogBaseRecord = null;
  els.dialog.close();
}

function recordFromForm() {
  const id = els.recordId.value || createId();
  const existing = state.records.find(record => record.id === id);
  const fallbackCover = state.dialogBaseRecord?.id === id ? state.dialogBaseRecord.cover : "";
  const coverInputValue = els.coverInput.value.trim();
  let cover;
  if (state.coverDraft) {
    cover = state.coverDraft;
  } else if (coverInputValue) {
    cover = coverInputValue;
  } else if (state.coverRemoved || state.initialCoverUrl) {
    cover = PLACEHOLDER_COVER;
  } else {
    cover = existing?.cover || fallbackCover || PLACEHOLDER_COVER;
  }
  return normalizeRecord({
    id,
    title: els.titleInput.value,
    artist: els.artistInput.value,
    year: els.yearInput.value,
    genre: selectedGenreValue(),
    status: els.statusInput.value,
    condition: els.conditionInput.value,
    pressing: els.pressingInput.value,
    rating: els.ratingInput.value,
    price: els.priceInput.value,
    quantity: els.quantityInput.value,
    tags: els.tagsInput.value,
    cover,
    notes: els.notesInput.value
  });
}

function saveRecord(event) {
  event.preventDefault();
  const formRecord = recordFromForm();
  const dialogBase = state.dialogBaseRecord;
  if (dialogBase && dialogBase.id === formRecord.id && !state.records.some(item => item.id === formRecord.id)) {
    if (recordsEqual(dialogBase, formRecord)) {
      setCatalogStatus("편집 중이던 LP가 다른 탭에서 삭제되어 저장하지 않았습니다.", "warning");
      closeDialog();
      return;
    }
    if (!confirm("편집 중이던 LP가 다른 탭에서 삭제되었습니다. 수정한 내용으로 다시 추가할까요?")) {
      return;
    }
  }
  let dialogConflicts = 0;
  const committed = commitCollectionChange(() => {
    const index = state.records.findIndex(item => item.id === formRecord.id);
    if (index >= 0) {
      const current = state.records[index];
      if (dialogBase && dialogBase.id === formRecord.id && !recordsEqual(dialogBase, current)) {
        const merged = mergeRecordFields(dialogBase, formRecord, current);
        dialogConflicts = merged.conflicts;
        state.records[index] = merged.record;
      } else {
        state.records[index] = formRecord;
      }
    } else {
      state.records.unshift(formRecord);
    }
  }, "저장 공간이 부족해 LP 정보를 저장하지 못했습니다.");
  if (committed) {
    if (dialogConflicts > 0) {
      setCatalogStatus("편집 중 다른 탭에서 변경된 내용과 병합했습니다. 저장된 값을 확인하세요.", "warning");
    }
    closeDialog();
  }
}

function deleteRecord() {
  const id = els.recordId.value;
  if (!confirm("이 LP를 컬렉션에서 삭제할까요?")) return;
  const committed = commitCollectionChange(() => {
    state.records = state.records.filter(record => record.id !== id);
  }, "저장 공간이 부족해 삭제 결과를 저장하지 못했습니다.");
  if (committed) closeDialog();
}

function findRecord(id) {
  return state.records.find(record => record.id === id);
}

function moveRecord(sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) return;
  const sourceIndex = state.records.findIndex(record => record.id === sourceId);
  const targetIndex = state.records.findIndex(record => record.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0) return;
  commitCollectionChange(() => {
    const [record] = state.records.splice(sourceIndex, 1);
    state.records.splice(targetIndex, 0, record);
    state.sort = "manual";
  }, "저장 공간이 부족해 순서를 저장하지 못했습니다.");
}

function downloadBlob(filename, content, type) {
  const blob = new Blob([content], { type });
  downloadBlobObject(filename, blob);
}

function downloadBlobObject(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportJson() {
  const payload = JSON.stringify({ exportedAt: new Date().toISOString(), records: state.records }, null, 2);
  downloadBlob("lp-crate-collection.json", payload, "application/json");
}

function importJson(file) {
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const records = Array.isArray(parsed) ? parsed : parsed?.records;
      if (!Array.isArray(records)) throw new Error("Invalid collection file");
      const validRecords = records.filter(isPlainRecordObject);
      if (records.length > 0 && !validRecords.length) throw new Error("Invalid collection file");
      if (!confirm("현재 컬렉션을 가져온 JSON으로 교체할까요?")) return;
      const committed = commitCollectionChange(() => {
        state.records = validRecords.map(normalizeRecord);
        state.sort = "manual";
      }, "저장 공간이 부족해 가져온 컬렉션을 저장하지 못했습니다.", { replaceAll: true });
      if (committed) bumpCollectionGeneration();
    } catch (error) {
      alert(`가져오기에 실패했습니다: ${error.message}`);
    }
  });
  reader.readAsText(file);
}

function extractMusicBrainzId(record) {
  const uuidPattern = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
  const notesMatch = String(record?.notes || "").match(
    new RegExp(`musicbrainz\\.org/release-group/${uuidPattern.source}`, "i")
  );
  if (notesMatch) return notesMatch[1].toLowerCase();
  const coverMatch = String(record?.cover || "").match(
    new RegExp(`coverartarchive\\.org/release-group/${uuidPattern.source}`, "i")
  );
  if (coverMatch) return coverMatch[1].toLowerCase();
  return "";
}

function upsertMusicBrainzNote(notes, id) {
  const sourceLine = `MusicBrainz: ${musicBrainzUrl(id)}`;
  const lines = String(notes || "").split("\n");
  let replaced = false;
  const nextLines = [];

  for (const rawLine of lines) {
    if (/^MusicBrainz:/i.test(rawLine.trim())) {
      if (!replaced) {
        nextLines.push(sourceLine);
        replaced = true;
      }
      continue;
    }
    nextLines.push(rawLine);
  }

  if (!replaced) {
    const trimmed = nextLines.join("\n").trim();
    return [trimmed, sourceLine].filter(Boolean).join("\n");
  }

  return nextLines.join("\n").trim();
}

function musicBrainzNoteLines(notes) {
  return String(notes || "")
    .split("\n")
    .map(line => line.trim())
    .filter(line => /^MusicBrainz:/i.test(line));
}

function hasMusicBrainzNoteChanged(originalNotes, currentNotes) {
  const originalLines = musicBrainzNoteLines(originalNotes);
  const currentLines = musicBrainzNoteLines(currentNotes);
  if (originalLines.length !== currentLines.length) return true;
  if (originalLines.some((line, index) => line !== currentLines[index])) return true;
  return extractMusicBrainzId({ notes: originalNotes }) !== extractMusicBrainzId({ notes: currentNotes });
}

function matchesText(recordValue, candidateValue) {
  const left = normalizedText(recordValue);
  const right = normalizedText(candidateValue);
  if (!left || !right) return { exact: false, partial: false };
  if (left === right) return { exact: true, partial: true };
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  return {
    exact: false,
    partial: shorter.length >= 3 && longer.includes(shorter)
  };
}

function albumMatchScore(record, candidate) {
  const titleMatch = matchesText(record.title, candidate.title);
  const artistMatch = matchesText(record.artist, artistCreditName(candidate));
  if (!titleMatch.partial || !artistMatch.partial) return 0;

  let score = Number(candidate.score || 0);
  score += titleMatch.exact ? 80 : 24;
  score += artistMatch.exact ? 80 : 24;
  return score;
}

function bestAlbumMatch(record, candidates) {
  const match = [...candidates].sort((a, b) => albumMatchScore(record, b) - albumMatchScore(record, a))[0] || null;
  return match && albumMatchScore(record, match) >= 124 ? match : null;
}

async function fetchReleaseGroupById(id, signal = undefined) {
  const params = new URLSearchParams({
    inc: "artist-credits+genres+tags",
    fmt: "json"
  });
  const detail = await fetchMusicBrainzJson(`${MUSICBRAINZ_RELEASE_GROUP_URL}${id}?${params}`, {
    signal,
    retries: 1
  });
  return detail && detail.id ? detail : null;
}

function buildEnrichedRecord(baseRecord, match, detail) {
  const genre = detail ? bestGenre(detail) : "";
  const year = (match["first-release-date"] || detail?.["first-release-date"] || "").slice(0, 4);
  const shouldReplaceCover = !baseRecord.cover
    || baseRecord.cover === PLACEHOLDER_COVER
    || /lastfm\.freetls\.fastly\.net|coverartarchive\.org/i.test(baseRecord.cover);

  return normalizeRecord({
    ...baseRecord,
    title: match.title || baseRecord.title,
    artist: artistCreditName(match) || artistCreditName(detail || {}) || baseRecord.artist,
    year: year || baseRecord.year,
    genre: genre || baseRecord.genre,
    cover: shouldReplaceCover ? albumCoverUrl(match.id, 500) : baseRecord.cover,
    tags: [...new Set([...(baseRecord.tags || []), genre, match["primary-type"] || detail?.["primary-type"]].filter(Boolean))],
    notes: upsertMusicBrainzNote(baseRecord.notes, match.id)
  });
}

async function enrichRecord(record, signal = undefined) {
  const baseRecord = normalizeRecord(record);
  const existingId = extractMusicBrainzId(baseRecord);

  if (existingId) {
    let detail = null;
    try {
      detail = await fetchReleaseGroupById(existingId, signal);
    } catch (error) {
      if (error?.name === "AbortError" || error?.status !== 404) throw error;
    }
    if (detail) {
      return {
        record: buildEnrichedRecord(baseRecord, detail, detail),
        matched: true,
        matchedId: detail.id
      };
    }
  }

  if (!baseRecord.title || !baseRecord.artist) {
    return { record: baseRecord, matched: false, matchedId: "" };
  }

  const query = [baseRecord.title, baseRecord.artist].filter(Boolean).join(" ");
  const candidates = await fetchAlbumCandidates(query, 5, signal);
  const match = bestAlbumMatch(baseRecord, candidates);
  if (!match) return { record: baseRecord, matched: false, matchedId: "" };

  const detail = await lookupAlbumDetails(match.id, { signal }).catch(error => {
    if (error?.name === "AbortError") throw error;
    return null;
  });
  return {
    record: buildEnrichedRecord(baseRecord, match, detail),
    matched: true,
    matchedId: match.id
  };
}

function mergeRefreshedRecord(current, entry) {
  if (!entry || !entry.matched) return current;
  const { original, record: enriched, matchedId } = entry;
  if (
    normalizedText(current.title) !== normalizedText(original.title)
    || normalizedText(current.artist) !== normalizedText(original.artist)
    || hasMusicBrainzNoteChanged(original.notes, current.notes)
    || extractMusicBrainzId(current) !== extractMusicBrainzId(original)
  ) {
    return current;
  }

  const merged = cloneRecord(current);
  for (const field of ["title", "artist", "year", "genre", "cover"]) {
    if (current[field] === original[field]) {
      merged[field] = enriched[field];
    }
  }

  const addedTags = (enriched.tags || []).filter(tag => !(original.tags || []).includes(tag));
  merged.tags = [...new Set([...(current.tags || []), ...addedTags])];

  if (current.notes === original.notes) {
    merged.notes = enriched.notes;
  } else if (matchedId) {
    merged.notes = upsertMusicBrainzNote(current.notes, matchedId);
  }

  return normalizeRecord(merged);
}

async function refreshRecords() {
  if (state.isRefreshing) return;
  if (!state.records.length) {
    alert("최신화할 LP가 없습니다.");
    return;
  }

  const buttonLabel = els.refreshRecordsButton.innerHTML;
  const snapshot = cloneRecords(state.records.map(normalizeRecord));
  const generation = state.collectionGeneration;
  const controller = new AbortController();
  state.isRefreshing = true;
  state.refreshController = controller;
  state.refreshSnapshotIds = new Set(snapshot.map(item => item.id));
  els.refreshRecordsButton.disabled = true;
  els.refreshRecordsButton.innerHTML = `<span aria-hidden="true">...</span> 확인 중`;

  let matchedCount = 0;
  let unmatchedCount = 0;
  let failedCount = 0;
  const enrichedById = new Map();
  const total = snapshot.length;
  let aborted = false;

  try {
    for (let index = 0; index < snapshot.length; index += 1) {
      if (controller.signal.aborted || state.collectionGeneration !== generation) {
        aborted = true;
        break;
      }

      const original = snapshot[index];
      els.refreshRecordsButton.innerHTML = `<span aria-hidden="true">...</span> ${index + 1}/${total}`;

      if (!state.records.some(item => item.id === original.id)) continue;

      try {
        if (index > 0) await sleep(MUSICBRAINZ_REFRESH_DELAY, controller.signal);
        if (controller.signal.aborted || state.collectionGeneration !== generation) {
          aborted = true;
          break;
        }
        if (!state.records.some(item => item.id === original.id)) continue;

        const result = await enrichRecord(original, controller.signal);
        if (controller.signal.aborted || state.collectionGeneration !== generation) {
          aborted = true;
          break;
        }
        if (result.matched) {
          enrichedById.set(original.id, {
            original,
            record: result.record,
            matched: true,
            matchedId: result.matchedId
          });
        } else {
          unmatchedCount += 1;
        }
      } catch (error) {
        if (error?.name === "AbortError" || controller.signal.aborted || state.collectionGeneration !== generation) {
          aborted = true;
          break;
        }
        failedCount += 1;
      }
    }

    if (hasExternalStorageChange() && !syncFromExternalStorage()) return;
    if (aborted || controller.signal.aborted || state.collectionGeneration !== generation) return;
    if (!state.records.some(item => state.refreshSnapshotIds.has(item.id))) return;

    const committed = commitCollectionChange(() => {
      matchedCount = 0;
      state.records = state.records.map(current => {
        const merged = mergeRefreshedRecord(current, enrichedById.get(current.id));
        if (merged !== current) matchedCount += 1;
        return merged;
      });
    }, "저장 공간이 부족해 최신화 결과를 저장하지 못했습니다.", { abortOnExternalReplace: true });

    if (!committed) return;

    const summary = [
      `${matchedCount}개 갱신`,
      unmatchedCount ? `${unmatchedCount}개 미매칭` : "",
      failedCount ? `${failedCount}개 일시 실패` : ""
    ].filter(Boolean).join(", ");
    alert(`최신화 완료: ${summary}${failedCount ? "\n검색 서비스가 불안정하면 잠시 후 다시 눌러 주세요." : ""}`);
  } finally {
    if (state.refreshController === controller) {
      state.refreshController = null;
    }
    state.refreshSnapshotIds.clear();
    state.isRefreshing = false;
    els.refreshRecordsButton.disabled = false;
    els.refreshRecordsButton.innerHTML = buttonLabel;
  }
}

function resetCollection() {
  const hasStoredBackups = listStorageBackupKeys().length > 0;
  if (!state.records.length && !state.preservedCorruptKeys.size && !hasStoredBackups) {
    alert("이미 빈 컬렉션입니다.");
    return;
  }

  const confirmed = confirm("현재 브라우저에 저장된 모든 LP를 삭제하고 빈 컬렉션으로 초기화할까요? JSON 백업이 없다면 되돌릴 수 없습니다.");
  if (!confirmed) return;

  bumpCollectionGeneration();
  cancelDialogAlbumRequests();
  state.records = [];
  state.baseRecords = [];
  state.filter = "all";
  state.genre = "all";
  state.sort = "manual";
  state.columns = 5;
  state.dragId = null;
  state.dragCatalogResultId = null;
  state.albumResults = [];
  state.albumLookupController?.abort();
  state.catalogResults = [];
  state.catalogQuery = "";
  state.catalogSearchController?.abort();
  state.preservedCorruptKeys.clear();
  els.searchInput.value = "";
  renderCatalogResults();
  setCatalogStatus("");
  safeStorageRemove(STORAGE_KEY);
  const resetToken = createRevision();
  safeStorageSet(STORAGE_META_KEY, JSON.stringify({ revision: resetToken, updatedAt: Date.now(), replaceToken: resetToken }));
  const resetMeta = readStoredMeta();
  safeStorageRemove(PREFS_KEY);
  pruneStorageBackups(0);
  state.lastSyncedRecordsRaw = null;
  state.recordsRevision = resetMeta.revision;
  state.recordsReplaceToken = resetMeta.replaceToken;
  render();
  alert("컬렉션을 초기화했습니다.");
}

function svgText(value, max = 34) {
  const text = String(value || "");
  return escapeText(text.length > max ? `${text.slice(0, max - 1)}…` : text);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(reader.error || new Error("이미지를 읽을 수 없습니다.")));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(canvas, type = "image/png", quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("이미지를 만들 수 없습니다."));
    }, type, quality);
  });
}

function loadExportImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener("error", () => reject(new Error("표지를 불러올 수 없습니다.")), { once: true });
    image.src = src;
  });
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const corner = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + corner, y);
  ctx.lineTo(x + width - corner, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + corner);
  ctx.lineTo(x + width, y + height - corner);
  ctx.quadraticCurveTo(x + width, y + height, x + width - corner, y + height);
  ctx.lineTo(x + corner, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - corner);
  ctx.lineTo(x, y + corner);
  ctx.quadraticCurveTo(x, y, x + corner, y);
  ctx.closePath();
}

function drawCanvasBrandMark(ctx, x, y, size) {
  const center = x + size / 2;
  const ringOuter = size * 0.32;
  const ringInner = size * 0.13;

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = "#171719";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(center, y + size / 2, ringOuter, 0, Math.PI * 2);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = size * 0.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(center, y + size / 2, ringInner, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(center, y + size / 2, size * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = "#171719";
  ctx.fill();
  ctx.restore();
}

function drawExportBackground(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#fbfbfa");
  gradient.addColorStop(0.42, "#f4f5f6");
  gradient.addColorStop(1, "#eff1f3");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawCoverToCanvas(ctx, image, x, y, size, radius = 14, shadow = true) {
  const sourceRatio = image.naturalWidth / image.naturalHeight;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;
  let sourceX = 0;
  let sourceY = 0;

  if (sourceRatio > 1) {
    sourceWidth = image.naturalHeight;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else if (sourceRatio < 1) {
    sourceHeight = image.naturalWidth;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  if (shadow) {
    ctx.save();
    ctx.shadowColor = "rgba(17, 17, 19, 0.18)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 9;
    drawRoundedRect(ctx, x, y, size, size, radius);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, size, size);
  ctx.restore();
  ctx.strokeStyle = "rgba(17, 17, 19, 0.14)";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.stroke();
}

function clippedCanvasText(ctx, value, maxWidth) {
  const text = String(value || "").trim();
  const suffix = "...";
  if (!text || maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  if (ctx.measureText(suffix).width > maxWidth) return "";

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = `${text.slice(0, mid).trimEnd()}${suffix}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return `${text.slice(0, low).trimEnd()}${suffix}`;
}

function drawCanvasTextLine(ctx, value, x, y, maxWidth) {
  const line = clippedCanvasText(ctx, value, maxWidth);
  if (line) ctx.fillText(line, x, y);
}

function shareInfoMetrics(columns) {
  if (columns >= 7) return { height: 32, titleSize: 9, artistSize: 8, titleOffset: 14, artistOffset: 27 };
  if (columns >= 6) return { height: 38, titleSize: 10, artistSize: 9, titleOffset: 16, artistOffset: 31 };
  if (columns >= 5) return { height: 44, titleSize: 12, artistSize: 10, titleOffset: 19, artistOffset: 36 };
  return { height: 52, titleSize: 14, artistSize: 12, titleOffset: 22, artistOffset: 42 };
}

function drawAlbumInfoToCanvas(ctx, record, x, y, width, metrics) {
  const textWidth = Math.max(width - 4, 0);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#171719";
  ctx.font = `760 ${metrics.titleSize}px Inter, system-ui, sans-serif`;
  drawCanvasTextLine(ctx, record.title || "Untitled", x + width / 2, y + metrics.titleOffset, textWidth);
  ctx.fillStyle = "#64666b";
  ctx.font = `520 ${metrics.artistSize}px Inter, system-ui, sans-serif`;
  drawCanvasTextLine(ctx, record.artist || "", x + width / 2, y + metrics.artistOffset, textWidth);
  ctx.restore();
}

function shareGrid(recordsLength) {
  const count = Math.max(recordsLength, 1);
  const columns = count <= 4 ? 2 : count <= 9 ? 3 : count <= 16 ? 4 : count <= 25 ? 5 : count <= 36 ? 6 : 7;
  return {
    columns,
    rows: Math.ceil(Math.min(count, 49) / columns)
  };
}

async function coverToExportHref(cover, highResolution = false) {
  const source = cover || PLACEHOLDER_COVER;
  if (source.startsWith("data:image/")) return source;
  if (source === PLACEHOLDER_COVER) return EXPORT_PLACEHOLDER_COVER;

  if (/^https?:\/\//i.test(source) || source.startsWith("./assets/")) {
    const candidates = highResolution ? [...new Set([highResolutionCoverSource(source), source])] : [source];
    let lastError = null;
    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate);
        if (!response.ok) throw new Error(`cover ${response.status}`);
        const blob = await response.blob();
        if (!blob.type.startsWith("image/")) throw new Error("cover is not an image");
        return blobToDataUrl(blob);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("cover unavailable");
  }

  return EXPORT_PLACEHOLDER_COVER;
}

function highResolutionCoverSource(source) {
  if (source.startsWith(COVER_ART_RELEASE_GROUP_URL)) {
    return source.replace(/\/front-(250|500)(?=([?#]|$))/, "/front-1200");
  }
  return source;
}

async function coverImageForExport(record) {
  try {
    return await loadExportImage(await coverToExportHref(record.cover, true));
  } catch (error) {
    console.warn("공유 이미지 표지 로드에 실패했습니다.", record.title, error);
    return loadExportImage(EXPORT_PLACEHOLDER_COVER);
  }
}

async function exportSvg() {
  const records = filteredRecords();
  const buttonLabel = els.exportSvgButton.innerHTML;
  els.exportSvgButton.disabled = true;
  els.exportSvgButton.innerHTML = `<span aria-hidden="true">...</span> SVG`;

  try {
    let fallbackCount = 0;
    const covers = await Promise.all(records.map(async record => {
      try {
        return await coverToExportHref(record.cover);
      } catch (error) {
        fallbackCount += 1;
        console.warn("SVG 내보내기 커버 임베드에 실패했습니다.", record.title, error);
        return EXPORT_PLACEHOLDER_COVER;
      }
    }));

    const columns = Math.min(Number(state.columns), Math.max(records.length, 1));
    const tile = 260;
    const infoHeight = 90;
    const gap = 22;
    const margin = 34;
    const rows = Math.max(Math.ceil(records.length / columns), 1);
    const width = margin * 2 + columns * tile + (columns - 1) * gap;
    const height = margin * 2 + rows * (tile + infoHeight) + (rows - 1) * gap + 92;
    const cards = records.map((record, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const x = margin + col * (tile + gap);
      const y = margin + 92 + row * (tile + infoHeight + gap);
      const cover = covers[index] || EXPORT_PLACEHOLDER_COVER;
      const clipId = `lp-cover-${index}`;
      return `
        <g transform="translate(${x} ${y})">
          <clipPath id="${clipId}">
            <rect width="${tile}" height="${tile}" rx="8"/>
          </clipPath>
          <g filter="url(#cardShadow)">
            <rect width="${tile}" height="${tile + infoHeight}" rx="8" fill="#ffffff" stroke="#e1e3e6"/>
            <image href="${escapeText(cover)}" x="0" y="0" width="${tile}" height="${tile}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
          </g>
          <text x="14" y="${tile + 32}" fill="#171719" font-family="Arial, sans-serif" font-size="18" font-weight="700">${svgText(record.title, 27)}</text>
          <text x="14" y="${tile + 58}" fill="#64666b" font-family="Arial, sans-serif" font-size="14">${svgText(record.artist, 31)}</text>
          <text x="14" y="${tile + 80}" fill="#64666b" font-family="Arial, sans-serif" font-size="12">${svgText([record.year, record.condition, statusLabel(record.status)].filter(Boolean).join(" · "), 38)}</text>
        </g>
      `;
    }).join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <filter id="cardShadow" x="-12%" y="-12%" width="124%" height="128%">
          <feDropShadow dx="0" dy="10" stdDeviation="13" flood-color="#111113" flood-opacity="0.12"/>
        </filter>
      </defs>
      <rect width="100%" height="100%" fill="#f4f5f6"/>
      <text x="${margin}" y="${margin + 28}" fill="#171719" font-family="Arial, sans-serif" font-size="15" font-weight="700">LP Crate</text>
      <text x="${margin}" y="${margin + 68}" fill="#171719" font-family="Arial, sans-serif" font-size="34" font-weight="700">내 LP 컬렉션</text>
      ${cards}
    </svg>`;
    downloadBlob("lp-crate-board.svg", svg, "image/svg+xml");
    setCatalogStatus(fallbackCount ? `${fallbackCount}개 표지는 임시 이미지로 대체해 SVG를 저장했습니다.` : "SVG를 저장했습니다.", fallbackCount ? "warning" : "success");
  } catch (error) {
    console.error("SVG 내보내기에 실패했습니다.", error);
    setCatalogStatus(`SVG 내보내기에 실패했습니다: ${error.message}`, "warning");
  } finally {
    els.exportSvgButton.disabled = false;
    els.exportSvgButton.innerHTML = buttonLabel;
  }
}

async function exportSharePng() {
  const records = filteredRecords();
  const buttonLabel = els.exportPngButton.innerHTML;
  els.exportPngButton.disabled = true;
  els.exportPngButton.innerHTML = `<span aria-hidden="true">...</span> PNG`;

  try {
    const canvas = document.createElement("canvas");
    canvas.width = PNG_EXPORT_LAYOUT_SIZE * PNG_EXPORT_SCALE;
    canvas.height = PNG_EXPORT_LAYOUT_SIZE * PNG_EXPORT_SCALE;
    const ctx = canvas.getContext("2d");
    ctx.scale(PNG_EXPORT_SCALE, PNG_EXPORT_SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const displayRecords = records.slice(0, 49);
    const hiddenCount = Math.max(records.length - displayRecords.length, 0);

    drawExportBackground(ctx, PNG_EXPORT_LAYOUT_SIZE, PNG_EXPORT_LAYOUT_SIZE);
    drawCanvasBrandMark(ctx, 58, 52, 42);
    ctx.fillStyle = "#171719";
    ctx.font = "760 25px Inter, system-ui, sans-serif";
    ctx.fillText("LP Crate", 112, 76);
    ctx.font = "520 17px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#64666b";
    ctx.fillText("Vinyl archive", 112, 101);
    ctx.font = "520 21px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#64666b";
    const filterSummary = {
      all: "All records",
      owned: "Owned",
      wishlist: "Wishlist"
    }[state.filter] || "Collection";
    ctx.fillText(`${records.length} records · ${filterSummary}`, 60, 148);

    if (!displayRecords.length) {
      ctx.save();
      ctx.shadowColor = "rgba(17, 17, 19, 0.12)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 14;
      drawRoundedRect(ctx, 210, 346, 660, 260, 24);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(17, 17, 19, 0.1)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#171719";
      ctx.font = "760 36px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("표시할 LP가 없습니다", 540, 470);
      ctx.font = "520 22px Inter, system-ui, sans-serif";
      ctx.fillStyle = "#64666b";
      ctx.fillText("필터를 바꾸거나 LP를 추가하세요", 540, 512);
      ctx.textAlign = "start";
    } else {
      const { columns, rows } = shareGrid(displayRecords.length);
      const panelX = 50;
      const panelY = 184;
      const panelWidth = PNG_EXPORT_LAYOUT_SIZE - panelX * 2;
      const panelHeight = PNG_EXPORT_LAYOUT_SIZE - panelY - 50;
      const panelPadding = columns >= 6 ? 22 : 28;
      const gap = columns >= 6 ? 10 : 14;
      const availableWidth = panelWidth - panelPadding * 2;
      const availableHeight = panelHeight - panelPadding * 2;
      const infoMetrics = shareInfoMetrics(columns);
      const tile = Math.floor(Math.min(
        (availableWidth - gap * (columns - 1)) / columns,
        (availableHeight - gap * (rows - 1) - infoMetrics.height * rows) / rows
      ));
      const cellHeight = tile + infoMetrics.height;
      const gridWidth = tile * columns + gap * (columns - 1);
      const gridHeight = cellHeight * rows + gap * (rows - 1);
      const startX = Math.floor(panelX + panelPadding + (availableWidth - gridWidth) / 2);
      const startY = Math.floor(panelY + panelPadding + (availableHeight - gridHeight) / 2);
      const images = await Promise.all(displayRecords.map(coverImageForExport));

      ctx.save();
      ctx.shadowColor = "rgba(17, 17, 19, 0.08)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 16;
      drawRoundedRect(ctx, panelX, panelY, panelWidth, panelHeight, 22);
      ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(17, 17, 19, 0.08)";
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, panelX, panelY, panelWidth, panelHeight, 22);
      ctx.stroke();

      images.forEach((image, index) => {
        const record = displayRecords[index];
        const col = index % columns;
        const row = Math.floor(index / columns);
        const x = startX + col * (tile + gap);
        const y = startY + row * (cellHeight + gap);
        drawCoverToCanvas(ctx, image, x, y, tile, columns >= 6 ? 10 : 14);

        if (hiddenCount && index === images.length - 1) {
          ctx.save();
          drawRoundedRect(ctx, x, y, tile, tile, columns >= 6 ? 10 : 14);
          ctx.clip();
          ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
          ctx.fillRect(x, y, tile, tile);
          ctx.restore();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `700 ${Math.max(28, Math.floor(tile * 0.24))}px Inter, system-ui, sans-serif`;
          ctx.fillText(`+${hiddenCount}`, x + tile / 2, y + tile / 2);
          ctx.textAlign = "start";
          ctx.textBaseline = "alphabetic";
        }

        drawAlbumInfoToCanvas(
          ctx,
          hiddenCount && index === images.length - 1 ? { title: `${hiddenCount}장 더 있음`, artist: "" } : record,
          x,
          y + tile,
          tile,
          infoMetrics
        );
      });
    }

    downloadBlobObject("lp-crate-cover-wall.png", await canvasToBlob(canvas));
    setCatalogStatus("공유용 PNG를 저장했습니다.", "success");
  } catch (error) {
    console.error("PNG 내보내기에 실패했습니다.", error);
    setCatalogStatus(`PNG 내보내기에 실패했습니다: ${error.message}`, "warning");
  } finally {
    els.exportPngButton.disabled = false;
    els.exportPngButton.innerHTML = buttonLabel;
  }
}

function bindEvents() {
  els.manualAddButton.addEventListener("click", () => openDialog());
  els.emptyAddButton.addEventListener("click", () => openDialog());
  els.sampleCollectionButton.addEventListener("click", loadSampleCollection);
  els.clearFiltersButton.addEventListener("click", clearFilters);
  els.closeDialogButton.addEventListener("click", closeDialog);
  els.cancelDialogButton.addEventListener("click", closeDialog);
  els.dialog.addEventListener("close", () => {
    cancelDialogAlbumRequests();
    state.albumLookupController?.abort();
    state.albumLookupController = null;
    state.dialogBaseRecord = null;
  });
  els.form.addEventListener("submit", saveRecord);
  els.deleteRecordButton.addEventListener("click", deleteRecord);
  els.albumLookupButton.addEventListener("click", searchAlbums);
  els.albumLookupInput.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    searchAlbums();
  });
  els.albumResults.addEventListener("click", event => {
    const button = event.target.closest("[data-album-result-id]");
    if (button) applyAlbumResult(button.dataset.albumResultId);
  });

  els.catalogSearchButton.addEventListener("click", searchCatalog);
  els.searchInput.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    searchCatalog();
  });
  els.catalogResults.addEventListener("click", event => {
    const button = event.target.closest("[data-add-catalog-id]");
    if (button) addCatalogResult(button.dataset.addCatalogId);
  });
  els.catalogResults.addEventListener("dragstart", event => {
    const result = event.target.closest("[data-catalog-result-id]");
    if (!result) return;
    if (result.classList.contains("is-owned") || result.classList.contains("is-pending")) {
      event.preventDefault();
      return;
    }
    state.dragCatalogResultId = result.dataset.catalogResultId;
    result.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("application/x-lp-catalog-result", state.dragCatalogResultId);
  });
  els.catalogResults.addEventListener("dragend", event => {
    event.target.closest("[data-catalog-result-id]")?.classList.remove("is-dragging");
    state.dragCatalogResultId = null;
    els.boardWrap.classList.remove("is-catalog-drop");
  });

  els.genreFilter.addEventListener("change", event => {
    state.genre = event.target.value;
    render();
    savePrefs();
  });
  els.genreInput.addEventListener("change", updateGenreCustomVisibility);

  els.sortSelect.addEventListener("change", event => {
    state.sort = event.target.value;
    render();
    savePrefs();
  });

  els.columnRange.addEventListener("input", event => {
    state.columns = Number(event.target.value);
    render();
    savePrefs();
  });

  els.viewModeButtons.forEach(button => {
    button.addEventListener("click", () => {
      state.viewMode = VIEW_MODES.has(button.dataset.viewMode) ? button.dataset.viewMode : "board";
      render();
      savePrefs();
    });
  });

  els.segments.forEach(button => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      render();
      savePrefs();
    });
  });

  document.addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit-id]");
    if (editButton) openDialog(findRecord(editButton.dataset.editId));
  });

  els.board.addEventListener("dragstart", event => {
    const card = event.target.closest("[data-record-id]");
    if (!card) return;
    state.dragId = card.dataset.recordId;
    card.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
  });

  els.board.addEventListener("dragend", event => {
    event.target.closest("[data-record-id]")?.classList.remove("is-dragging");
    state.dragId = null;
  });

  els.board.addEventListener("dragover", event => {
    if (state.dragId) event.preventDefault();
  });

  els.board.addEventListener("drop", event => {
    if (state.dragCatalogResultId) return;
    const card = event.target.closest("[data-record-id]");
    if (!card) return;
    event.preventDefault();
    moveRecord(state.dragId, card.dataset.recordId);
  });

  els.boardWrap.addEventListener("dragover", event => {
    if (!state.dragCatalogResultId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    els.boardWrap.classList.add("is-catalog-drop");
  });

  els.boardWrap.addEventListener("dragleave", event => {
    if (!els.boardWrap.contains(event.relatedTarget)) {
      els.boardWrap.classList.remove("is-catalog-drop");
    }
  });

  els.boardWrap.addEventListener("drop", event => {
    if (!state.dragCatalogResultId) return;
    event.preventDefault();
    const card = event.target.closest("[data-record-id]");
    addCatalogResult(state.dragCatalogResultId, card?.dataset.recordId || "");
    state.dragCatalogResultId = null;
    els.boardWrap.classList.remove("is-catalog-drop");
  });

  els.coverInput.addEventListener("input", () => {
    const coverInputValue = els.coverInput.value.trim();
    if (coverInputValue) {
      state.coverDraft = "";
      state.coverRemoved = false;
    } else if (state.initialCoverUrl && !state.coverDraft) {
      state.coverRemoved = true;
    }
    updateClearCoverButton();
  });

  if (els.clearCoverButton) {
    els.clearCoverButton.addEventListener("click", () => {
      state.coverDraft = "";
      state.coverRemoved = true;
      els.coverInput.value = "";
      els.coverFileInput.value = "";
      updateClearCoverButton();
      setLookupStatus("표지를 기본 이미지로 변경합니다. 저장하면 컬렉션에 반영됩니다.", "muted");
    });
  }

  els.coverFileInput.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > COVER_UPLOAD_LIMIT_BYTES) {
      event.target.value = "";
      state.coverDraft = "";
      if (!state.coverRemoved && !els.coverInput.value.trim() && state.initialCoverUrl) {
        els.coverInput.value = state.initialCoverUrl;
      }
      updateClearCoverButton();
      setLookupStatus("표지 파일은 900KB 이하만 저장할 수 있습니다. 큰 이미지는 표지 URL을 사용하세요.", "warning");
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      state.coverDraft = String(reader.result);
      state.coverRemoved = false;
      els.coverInput.value = "";
      updateClearCoverButton();
      setLookupStatus("표지 파일을 임시로 불러왔습니다. 저장하면 컬렉션에 반영됩니다.", "success");
    });
    reader.readAsDataURL(file);
  });

  els.exportJsonButton.addEventListener("click", exportJson);
  els.importJsonButton.addEventListener("click", () => els.importFileInput.click());
  els.exportSvgButton.addEventListener("click", exportSvg);
  els.exportPngButton.addEventListener("click", exportSharePng);
  els.refreshRecordsButton.addEventListener("click", refreshRecords);
  els.resetCollectionButton.addEventListener("click", resetCollection);
  els.themeToggleButton.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    render();
    savePrefs();
  });
  els.importFileInput.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (file) importJson(file);
    event.target.value = "";
  });
  window.addEventListener("storage", handleStorageEvent);
}

load();
bindEvents();
render();
