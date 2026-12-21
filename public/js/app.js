import { OpenWorldMap } from "./world-map.js";

const STORAGE_FALLBACK_KEY = "travel_guide_bogdan_fallback_v1";

const QUICK_CITIES = [
  { name: "Putna", lat: 47.8662, lng: 25.5966, zoom: 9 },
  { name: "București", lat: 44.4268, lng: 26.1025, zoom: 9 },
  { name: "Cluj-Napoca", lat: 46.7712, lng: 23.6236, zoom: 9 },
  { name: "Iași", lat: 47.1585, lng: 27.6014, zoom: 9 },
  { name: "Brașov", lat: 45.6427, lng: 25.5887, zoom: 9 },
  { name: "Muntele Athos", lat: 40.1578, lng: 24.3267, zoom: 10 },
  { name: "Meteora", lat: 39.7217, lng: 21.6306, zoom: 10 },
  { name: "Atena", lat: 37.9838, lng: 23.7275, zoom: 10 },
  { name: "Salonic", lat: 40.6401, lng: 22.9444, zoom: 10 },
  { name: "Constantinopol", lat: 41.0086, lng: 28.9802, zoom: 10 },
  { name: "Istanbul", lat: 41.0082, lng: 28.9784, zoom: 10 },
  { name: "Ierusalim", lat: 31.7785, lng: 35.2296, zoom: 11 },
  { name: "Roma", lat: 41.9028, lng: 12.4964, zoom: 10 },
  { name: "Veneția", lat: 45.4408, lng: 12.3155, zoom: 11 },
  { name: "Paris", lat: 48.8566, lng: 2.3522, zoom: 10 },
  { name: "Londra", lat: 51.5072, lng: -0.1276, zoom: 10 },
  { name: "Lisabona", lat: 38.7223, lng: -9.1393, zoom: 10 },
  { name: "New York", lat: 40.7128, lng: -74.006, zoom: 9 },
  { name: "Tokyo", lat: 35.6762, lng: 139.6503, zoom: 9 },
];

const CATEGORY_LABELS = {
  ambele: "Locuri & Mâncare",
  locuri: "Locuri & Obiective",
  mancare: "Mâncare",
  pelerinaj: "Pelerinaj",
};

const state = {
  pins: [],
  videos: [],
  selectedPinId: null,
  activeFilter: "all",
  apiAvailable: true,
  placementMode: false,
};

const el = {
  statTotal: document.getElementById("stat-total"),
  statChecked: document.getElementById("stat-checked"),
  statPhotos: document.getElementById("stat-photos"),
  statVideos: document.getElementById("stat-videos"),
  navTabs: document.querySelectorAll(".nav-tab"),
  views: document.querySelectorAll(".view-section"),

  mapSearchInput: document.getElementById("map-search-input"),
  mapSearchBtn: document.getElementById("map-search-btn"),
  mapLayerSelect: document.getElementById("map-layer-select"),
  togglePlaceModeBtn: document.getElementById("toggle-place-mode-btn"),
  openAddPinBtn: document.getElementById("open-add-pin-btn"),
  placementBanner: document.getElementById("placement-banner"),
  cancelPlaceModeBtn: document.getElementById("cancel-place-mode-btn"),
  zoomInBtn: document.getElementById("zoom-in-btn"),
  zoomOutBtn: document.getElementById("zoom-out-btn"),
  resetWorldBtn: document.getElementById("reset-world-btn"),

  mapPopover: document.getElementById("map-popover"),
  popoverTitle: document.getElementById("popover-title"),
  popoverBody: document.getElementById("popover-body"),
  popoverCloseBtn: document.getElementById("popover-close-btn"),

  bifeCountLabel: document.getElementById("bife-count-label"),
  bifeFilters: document.getElementById("bife-filters"),
  bifeList: document.getElementById("bife-list"),

  journalSearchInput: document.getElementById("journal-search-input"),
  journalFilterSelect: document.getElementById("journal-filter-select"),
  journalAddBtn: document.getElementById("journal-add-btn"),
  journalGrid: document.getElementById("journal-grid"),

  videoForm: document.getElementById("video-form"),
  videoUrlInput: document.getElementById("video-url-input"),
  videoTitleInput: document.getElementById("video-title-input"),
  videoCategoryInput: document.getElementById("video-category-input"),
  videoLocationInput: document.getElementById("video-location-input"),
  videoNotesInput: document.getElementById("video-notes-input"),
  videoFilterSelect: document.getElementById("video-filter-select"),
  videoGrid: document.getElementById("video-grid"),

  itinerariiPreview: document.getElementById("itinerarii-dynamic-preview"),
  gastronomiePreview: document.getElementById("gastronomie-dynamic-preview"),

  pinModal: document.getElementById("pin-modal"),
  pinModalTitle: document.getElementById("pin-modal-title"),
  pinModalClose: document.getElementById("pin-modal-close"),
  pinForm: document.getElementById("pin-form"),
  pinIdInput: document.getElementById("pin-id-input"),
  pinTitleInput: document.getElementById("pin-title-input"),
  pinCountryInput: document.getElementById("pin-country-input"),
  pinLatInput: document.getElementById("pin-lat-input"),
  pinLngInput: document.getElementById("pin-lng-input"),
  pinPickMapBtn: document.getElementById("pin-pick-map-btn"),
  pinCheckedInput: document.getElementById("pin-checked-input"),
  pinCategoryInput: document.getElementById("pin-category-input"),
  pinRatingInput: document.getElementById("pin-rating-input"),
  pinDateInput: document.getElementById("pin-date-input"),
  pinPhotoFile: document.getElementById("pin-photo-file"),
  pinPhotoUrl: document.getElementById("pin-photo-url"),
  pinPhotoPreview: document.getElementById("pin-photo-preview"),
  pinClearPhotoBtn: document.getElementById("pin-clear-photo-btn"),
  pinPlaceComment: document.getElementById("pin-place-comment"),
  pinFoodComment: document.getElementById("pin-food-comment"),
  pinCancelBtn: document.getElementById("pin-cancel-btn"),

  lightboxModal: document.getElementById("lightbox-modal"),
  lightboxImg: document.getElementById("lightbox-img"),
  lightboxCaption: document.getElementById("lightbox-caption"),
  lightboxClose: document.getElementById("lightbox-close"),

  toastBanner: document.getElementById("toast-banner"),
};

let worldMap = null;
let toastTimer = null;
let pendingDraftPin = null;

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(message) {
  el.toastBanner.textContent = message;
  el.toastBanner.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toastBanner.classList.remove("show"), 3200);
}

function extractYouTubeId(raw) {
  if (!raw) return null;
  const text = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m) return m[1];
  }
  return null;
}

function saveFallbackStorage() {
  try {
    localStorage.setItem(
      STORAGE_FALLBACK_KEY,
      JSON.stringify({ pins: state.pins, videos: state.videos })
    );
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Eroare HTTP ${res.status}`);
  }
  return data;
}

async function loadState() {
  try {
    const data = await apiJson("/api/state");
    state.pins = Array.isArray(data.pins) ? data.pins : [];
    state.videos = Array.isArray(data.videos) ? data.videos : [];
    state.apiAvailable = true;
    saveFallbackStorage();
  } catch {
    state.apiAvailable = false;
    const cached = localStorage.getItem(STORAGE_FALLBACK_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      state.pins = parsed.pins || [];
      state.videos = parsed.videos || [];
    }
    showToast("Mod offline browser activ (server local indisponibil)");
  }
  renderAll();
}

function setActiveView(viewName) {
  el.navTabs.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  el.views.forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${viewName}`);
  });
  if (viewName === "map" && worldMap) {
    requestAnimationFrame(() => worldMap.render());
  }
}

function setPlacementMode(enabled) {
  state.placementMode = Boolean(enabled);
  worldMap.setPlacementMode(state.placementMode);
  el.togglePlaceModeBtn.classList.toggle("is-active", state.placementMode);
  el.placementBanner.classList.toggle("visible", state.placementMode);
}

function getFilteredPinsForSidebar() {
  return state.pins.filter((p) => {
    if (state.activeFilter === "checked") return p.checked;
    if (state.activeFilter === "pending") return !p.checked;
    if (state.activeFilter === "food") return Boolean(p.foodComment) || p.category === "mancare" || p.category === "ambele";
    if (state.activeFilter === "places") return Boolean(p.placeComment) || p.category === "locuri" || p.category === "pelerinaj" || p.category === "ambele";
    return true;
  });
}

function renderStats() {
  el.statTotal.textContent = String(state.pins.length);
  el.statChecked.textContent = String(state.pins.filter((p) => p.checked).length);
  el.statPhotos.textContent = String(state.pins.filter((p) => Boolean(p.photoUrl)).length);
  el.statVideos.textContent = String(state.videos.length);
}

function renderBifeSidebar() {
  const filtered = getFilteredPinsForSidebar();
  el.bifeCountLabel.textContent = `${filtered.length} ${filtered.length === 1 ? "loc" : "locuri"}`;

  if (!filtered.length) {
    el.bifeList.innerHTML = `
      <div class="empty-state">
        Nicio bifă în acest filtru. Apasă „✠ Pune Bifă pe Hartă” și dă click pe orice țară sau oraș!
      </div>
    `;
    return;
  }

  el.bifeList.innerHTML = filtered
    .map((pin) => {
      const selectedCls = pin.id === state.selectedPinId ? " is-selected" : "";
      const checkedCls = pin.checked ? " is-checked" : "";
      const catLabel = CATEGORY_LABELS[pin.category] || "Locuri & Mâncare";
      const thumbHtml = pin.photoUrl
        ? `<img class="bifa-thumb" src="${esc(pin.photoUrl)}" alt="${esc(pin.title)}" data-lightbox-src="${esc(pin.photoUrl)}" data-lightbox-title="${esc(pin.title)}" />`
        : "";
      const placeHtml = pin.placeComment
        ? `<div class="snippet-tag"><strong>Loc:</strong> ${esc(pin.placeComment)}</div>`
        : "";
      const foodHtml = pin.foodComment
        ? `<div class="snippet-tag food"><strong>Mâncare:</strong> ${esc(pin.foodComment)}</div>`
        : "";

      return `
        <article class="bifa-card${checkedCls}${selectedCls}" data-pin-id="${esc(pin.id)}">
          <div class="bifa-card-top">
            <label class="bifa-check-label">
              <input
                type="checkbox"
                class="bifa-checkbox js-toggle-pin"
                data-pin-id="${esc(pin.id)}"
                ${pin.checked ? "checked" : ""}
              />
              <div>
                <h4 class="bifa-title">${esc(pin.title)}</h4>
                <div class="bifa-meta">
                  ${pin.country ? `<span>📍 ${esc(pin.country)}</span>` : ""}
                  <span>✠ ${esc(catLabel)}</span>
                  <span>${"★".repeat(pin.rating || 5)}</span>
                </div>
              </div>
            </label>
            ${thumbHtml}
          </div>
          <div class="bifa-snippets">
            ${placeHtml}
            ${foodHtml}
          </div>
          <div class="bifa-footer">
            <button type="button" class="btn-outline btn-sm js-focus-pin" data-pin-id="${esc(pin.id)}">Arată pe hartă</button>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-outline btn-sm js-edit-pin" data-pin-id="${esc(pin.id)}">Editează</button>
              <button type="button" class="btn-danger btn-sm js-delete-pin" data-pin-id="${esc(pin.id)}">Șterge</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderMapPopover() {
  const pin = state.pins.find((p) => p.id === state.selectedPinId);
  if (!pin) {
    el.mapPopover.classList.remove("visible");
    return;
  }

  el.popoverTitle.textContent = `${pin.checked ? "✓ " : "✠ "}${pin.title}`;
  const photo = pin.photoUrl
    ? `<img class="popover-photo" src="${esc(pin.photoUrl)}" alt="${esc(pin.title)}" data-lightbox-src="${esc(pin.photoUrl)}" data-lightbox-title="${esc(pin.title)}" style="cursor:zoom-in;" />`
    : "";
  const place = pin.placeComment
    ? `<div class="popover-comment-box"><strong>Locuri:</strong> ${esc(pin.placeComment)}</div>`
    : "";
  const food = pin.foodComment
    ? `<div class="popover-comment-box food"><strong>Mâncare:</strong> ${esc(pin.foodComment)}</div>`
    : "";

  el.popoverBody.innerHTML = `
    ${photo}
    <div style="font-size:0.8rem; color:var(--ink-muted); margin-bottom:7px;">
      ${pin.country ? `📍 ${esc(pin.country)} · ` : ""}${pin.lat.toFixed(4)}°, ${pin.lng.toFixed(4)}° · ${"★".repeat(pin.rating || 5)}
    </div>
    ${place}
    ${food}
    <div class="popover-actions">
      <button type="button" class="btn-gold btn-sm js-toggle-pin-btn" data-pin-id="${esc(pin.id)}">
        ${pin.checked ? "✓ Bifat (Debifează)" : "☐ Bifează ca Vizitat"}
      </button>
      <button type="button" class="btn-outline btn-sm js-edit-pin" data-pin-id="${esc(pin.id)}">Editează / Poză</button>
      <button type="button" class="btn-danger btn-sm js-delete-pin" data-pin-id="${esc(pin.id)}">Șterge</button>
    </div>
  `;
  el.mapPopover.classList.add("visible");
}

function renderJournalGallery() {
  const query = el.journalSearchInput.value.trim().toLowerCase();
  const filter = el.journalFilterSelect.value;

  const list = state.pins.filter((p) => {
    if (filter === "checked" && !p.checked) return false;
    if (filter === "pending" && p.checked) return false;
    if (filter === "with-photo" && !p.photoUrl) return false;
    if (query) {
      const hay = `${p.title} ${p.country} ${p.placeComment} ${p.foodComment}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!list.length) {
    el.journalGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Nu există înregistrări pentru filtrul curent.</div>`;
    return;
  }

  el.journalGrid.innerHTML = list
    .map((pin) => {
      const media = pin.photoUrl
        ? `<img src="${esc(pin.photoUrl)}" alt="${esc(pin.title)}" data-lightbox-src="${esc(pin.photoUrl)}" data-lightbox-title="${esc(pin.title)}" />`
        : `<div class="journal-placeholder"><span>✠</span><span>Fără fotografie încă — apasă Editează pentru a încărca o poză</span></div>`;
      const seal = pin.checked
        ? `<span class="status-seal checked">✓ Vizitat &amp; Bifat</span>`
        : `<span class="status-seal pending">✠ De Vizitat</span>`;

      return `
        <article class="journal-card">
          <div class="journal-arch-media">
            ${media}
            ${seal}
          </div>
          <div class="journal-body">
            <div>
              <h3>${esc(pin.title)}</h3>
              <div style="font-size:0.84rem; color:var(--ink-muted);">
                ${pin.country ? `📍 ${esc(pin.country)} · ` : ""}${pin.visitedDate ? `📅 ${esc(pin.visitedDate)} · ` : ""}${"★".repeat(pin.rating || 5)}
              </div>
            </div>
            <div class="journal-note-block">
              <h5>🏛 Comentariu Locuri</h5>
              <div>${pin.placeComment ? esc(pin.placeComment) : "<em>Niciun comentariu despre loc încă.</em>"}</div>
            </div>
            <div class="journal-note-block food">
              <h5>🍽 Comentariu Mâncare</h5>
              <div>${pin.foodComment ? esc(pin.foodComment) : "<em>Niciun comentariu culinar încă.</em>"}</div>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:auto;">
              <button type="button" class="btn-gold btn-sm js-toggle-pin-btn" data-pin-id="${esc(pin.id)}">
                ${pin.checked ? "✓ Bifat" : "☐ Bifează"}
              </button>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-outline btn-sm js-jump-from-journal" data-pin-id="${esc(pin.id)}">Hartă</button>
                <button type="button" class="btn-outline btn-sm js-edit-pin" data-pin-id="${esc(pin.id)}">Editează</button>
                <button type="button" class="btn-danger btn-sm js-delete-pin" data-pin-id="${esc(pin.id)}">Șterge</button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderVideos() {
  const filter = el.videoFilterSelect.value;
  const list = state.videos.filter((v) => {
    if (filter === "all") return true;
    if (filter === "watched") return Boolean(v.watched);
    return v.category === filter;
  });

  if (!list.length) {
    el.videoGrid.innerHTML = `
      <div class="byzantine-frame" style="grid-column:1/-1; padding:26px; text-align:center;">
        <h3 style="margin:0 0 6px; font-family:var(--font-display); color:var(--porphyry);">✠ Colecția ta YouTube este pregătită</h3>
        <p style="margin:0; font-family:var(--font-body); font-size:1.1rem; color:var(--ink-muted);">
          Lipește orice link YouTube în formularul din stânga (documentare despre mănăstiri, vloguri culinare sau ghiduri de oraș) și clipul se va salva automat aici.
        </p>
      </div>
    `;
    return;
  }

  el.videoGrid.innerHTML = list
    .map((v) => {
      const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.videoId)}`;
      const watchHref = `https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}`;
      return `
        <article class="video-card">
          <div class="video-embed-wrap">
            <iframe
              src="${embedSrc}"
              title="${esc(v.title)}"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
            ></iframe>
          </div>
          <div class="video-body">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <span class="nav-badge" style="background:var(--porphyry);">${esc(v.category || "Locuri")}</span>
              ${v.locationName ? `<span style="font-size:0.8rem; color:var(--ink-muted);">📍 ${esc(v.locationName)}</span>` : ""}
            </div>
            <h4>${esc(v.title)}</h4>
            ${v.notes ? `<p style="margin:6px 0 10px; font-size:0.88rem; color:var(--ink-muted);">${esc(v.notes)}</p>` : ""}
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:10px;">
              <button type="button" class="btn-gold btn-sm js-toggle-video" data-video-id="${esc(v.id)}">
                ${v.watched ? "✓ Vizionat" : "☐ Marchează vizionat"}
              </button>
              <div style="display:flex; gap:6px;">
                <a class="btn-outline btn-sm" href="${watchHref}" target="_blank" rel="noopener">Deschide YT</a>
                <button type="button" class="btn-danger btn-sm js-delete-video" data-video-id="${esc(v.id)}">Șterge</button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderWipPreviews() {
  if (!state.pins.length) {
    el.itinerariiPreview.innerHTML = "<em>Adaugă bife pe hartă pentru a genera previzualizarea de traseu.</em>";
    el.gastronomiePreview.innerHTML = "<em>Adaugă comentarii de mâncare pe hartă pentru a le vedea strânse aici.</em>";
    return;
  }

  el.itinerariiPreview.innerHTML = `
    <ol style="margin:0; padding-left:20px;">
      ${state.pins
        .slice(0, 6)
        .map(
          (p) =>
            `<li style="margin-bottom:5px;"><strong>${esc(p.title)}</strong> (${esc(p.country || "Glob")}) — ${
              p.checked ? '<span style="color:var(--olive); font-weight:700;">Bifat ✓</span>' : "Planificat"
            }</li>`
        )
        .join("")}
    </ol>
  `;

  const foodPins = state.pins.filter((p) => p.foodComment);
  el.gastronomiePreview.innerHTML = foodPins.length
    ? foodPins
        .map(
          (p) =>
            `<div style="margin-bottom:8px; border-bottom:1px solid rgba(182,134,34,0.3); padding-bottom:6px;">
              <strong style="color:var(--crimson);">${esc(p.title)}:</strong> ${esc(p.foodComment)}
            </div>`
        )
        .join("")
    : "<em>Nu există încă note culinare în bife.</em>";
}

function renderAll() {
  renderStats();
  renderBifeSidebar();
  renderMapPopover();
  renderJournalGallery();
  renderVideos();
  renderWipPreviews();
  if (worldMap) {
    worldMap.setPins(state.pins, state.selectedPinId);
  }
}

function selectPin(pinId, fly = false) {
  state.selectedPinId = pinId;
  const pin = state.pins.find((p) => p.id === pinId);
  if (fly && pin && worldMap) {
    worldMap.flyTo(pin.lat, pin.lng, Math.max(worldMap.zoom, 6.5));
  }
  if (worldMap) {
    worldMap.setSelectedPin(pinId);
  }
  renderBifeSidebar();
  renderMapPopover();
}

function openPinModal(pin = null, prefillCoords = null) {
  el.pinForm.reset();
  if (pin) {
    el.pinModalTitle.textContent = pin.id
      ? `✠ Editează Bifa: ${pin.title || ""}`
      : "✠ Adaugă Bifă Nouă";
    el.pinIdInput.value = pin.id || "";
    el.pinTitleInput.value = pin.title || "";
    el.pinCountryInput.value = pin.country || "";
    el.pinLatInput.value = pin.lat;
    el.pinLngInput.value = pin.lng;
    el.pinCheckedInput.checked = Boolean(pin.checked);
    el.pinCategoryInput.value = pin.category || "ambele";
    el.pinRatingInput.value = String(pin.rating || 5);
    el.pinDateInput.value = pin.visitedDate || "";
    el.pinPhotoUrl.value = pin.photoUrl || "";
    el.pinPlaceComment.value = pin.placeComment || "";
    el.pinFoodComment.value = pin.foodComment || "";
    updateModalPreview(pin.photoUrl || "");
  } else {
    el.pinModalTitle.textContent = "✠ Adaugă Bifă Nouă";
    el.pinIdInput.value = "";
    el.pinCheckedInput.checked = true;
    el.pinCategoryInput.value = "ambele";
    el.pinRatingInput.value = "5";
    const centerCoords = prefillCoords || worldMap.screenToLatLng(
      document.getElementById("map-stage").clientWidth / 2,
      document.getElementById("map-stage").clientHeight / 2
    );
    el.pinLatInput.value = centerCoords.lat.toFixed(6);
    el.pinLngInput.value = centerCoords.lng.toFixed(6);
    updateModalPreview("");
  }
  el.pinModal.classList.add("open");
  el.pinTitleInput.focus();
}

function closePinModal() {
  el.pinModal.classList.remove("open");
}

function updateModalPreview(url) {
  if (url) {
    el.pinPhotoPreview.src = url;
    el.pinPhotoPreview.style.display = "block";
  } else {
    el.pinPhotoPreview.removeAttribute("src");
    el.pinPhotoPreview.style.display = "none";
  }
}

async function togglePinChecked(pinId, explicitChecked = null) {
  const pin = state.pins.find((p) => p.id === pinId);
  if (!pin) return;
  const nextVal = explicitChecked === null ? !pin.checked : Boolean(explicitChecked);

  if (state.apiAvailable) {
    const updated = await apiJson(`/api/pins/${encodeURIComponent(pinId)}`, {
      method: "PUT",
      body: JSON.stringify({ checked: nextVal }),
    });
    Object.assign(pin, updated);
  } else {
    pin.checked = nextVal;
  }
  saveFallbackStorage();
  renderAll();
  showToast(nextVal ? `✓ „${pin.title}” marcat ca vizitat!` : `„${pin.title}” mutat la De vizitat`);
}

async function deletePin(pinId) {
  const pin = state.pins.find((p) => p.id === pinId);
  if (!pin) return;
  if (state.apiAvailable) {
    await apiJson(`/api/pins/${encodeURIComponent(pinId)}`, { method: "DELETE" });
  }
  state.pins = state.pins.filter((p) => p.id !== pinId);
  if (state.selectedPinId === pinId) {
    state.selectedPinId = null;
  }
  saveFallbackStorage();
  renderAll();
  showToast(`Bifa „${pin.title}” a fost ștearsă.`);
}

async function handlePhotoUpload(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const dataUrl = String(reader.result || "");
    if (!dataUrl.startsWith("data:image/")) {
      showToast("Te rog selectează un fișier imagine valid.");
      return;
    }
    if (state.apiAvailable) {
      try {
        showToast("Se încarcă fotografia...");
        const resp = await apiJson("/api/upload", {
          method: "POST",
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        el.pinPhotoUrl.value = resp.url;
        updateModalPreview(resp.url);
        showToast("Fotografie salvată în proiect!");
        return;
      } catch (err) {
        showToast(err.message);
      }
    }
    el.pinPhotoUrl.value = dataUrl;
    updateModalPreview(dataUrl);
  };
  reader.readAsDataURL(file);
}

async function searchOnMap() {
  const q = el.mapSearchInput.value.trim();
  if (!q) return;
  const low = q.toLowerCase();

  // 1. Check user's existing pins
  const pinMatch = state.pins.find(
    (p) => p.title.toLowerCase().includes(low) || (p.country || "").toLowerCase().includes(low)
  );
  if (pinMatch) {
    selectPin(pinMatch.id, true);
    showToast(`Găsit în bifele tale: ${pinMatch.title}`);
    return;
  }

  // 2. Check built-in offline city presets
  const cityMatch = QUICK_CITIES.find((c) => c.name.toLowerCase().includes(low));
  if (cityMatch) {
    worldMap.flyTo(cityMatch.lat, cityMatch.lng, cityMatch.zoom);
    showToast(`Hartă centrată pe ${cityMatch.name}`);
    return;
  }

  // 3. Query OpenStreetMap Nominatim when online
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
    );
    const results = await res.json();
    if (Array.isArray(results) && results.length > 0) {
      const hit = results[0];
      worldMap.flyTo(parseFloat(hit.lat), parseFloat(hit.lon), 10);
      showToast(`Găsit: ${hit.display_name.split(",")[0]}`);
      return;
    }
  } catch {
    // Offline or blocked network
  }
  showToast(`Nu s-a găsit „${q}”. Poți pune bifa manual direct pe hartă.`);
}

function openLightbox(src, title) {
  if (!src) return;
  el.lightboxImg.src = src;
  el.lightboxCaption.textContent = title || "";
  el.lightboxModal.classList.add("open");
}

function bindEvents() {
  // Navigation tabs
  el.navTabs.forEach((tab) => {
    tab.addEventListener("click", () => setActiveView(tab.dataset.view));
  });

  // Map toolbar & controls
  el.mapLayerSelect.addEventListener("change", (e) => {
    worldMap.setLayer(e.target.value);
    showToast(`Strat hartă: ${e.target.options[e.target.selectedIndex].text}`);
  });
  el.zoomInBtn.addEventListener("click", () => worldMap.zoomBy(1));
  el.zoomOutBtn.addEventListener("click", () => worldMap.zoomBy(-1));
  el.resetWorldBtn.addEventListener("click", () => worldMap.resetWorldView());

  el.mapSearchBtn.addEventListener("click", searchOnMap);
  el.mapSearchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchOnMap();
    }
  });

  document.querySelectorAll(".jump-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.reset) {
        worldMap.resetWorldView();
      } else {
        worldMap.flyTo(parseFloat(btn.dataset.lat), parseFloat(btn.dataset.lng), parseFloat(btn.dataset.zoom || "8"));
      }
    });
  });

  el.togglePlaceModeBtn.addEventListener("click", () => {
    setPlacementMode(!state.placementMode);
    if (state.placementMode) {
      showToast("Click oriunde pe hartă pentru a fixa o nouă bifă!");
    }
  });
  el.cancelPlaceModeBtn.addEventListener("click", () => {
    pendingDraftPin = null;
    setPlacementMode(false);
  });
  el.openAddPinBtn.addEventListener("click", () => {
    pendingDraftPin = null;
    openPinModal(null);
  });
  el.journalAddBtn.addEventListener("click", () => {
    pendingDraftPin = null;
    openPinModal(null);
  });
  el.popoverCloseBtn.addEventListener("click", () => {
    state.selectedPinId = null;
    worldMap.setSelectedPin(null);
    renderBifeSidebar();
    renderMapPopover();
  });

  // Bife sidebar filter chips
  el.bifeFilters.addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip) return;
    state.activeFilter = chip.dataset.filter;
    el.bifeFilters.querySelectorAll(".filter-chip").forEach((c) => c.classList.toggle("active", c === chip));
    renderBifeSidebar();
  });

  // Journal filters
  el.journalSearchInput.addEventListener("input", renderJournalGallery);
  el.journalFilterSelect.addEventListener("change", renderJournalGallery);

  // Video filter & submit
  el.videoFilterSelect.addEventListener("change", renderVideos);
  el.videoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawUrl = el.videoUrlInput.value.trim();
    const videoId = extractYouTubeId(rawUrl);
    if (!videoId) {
      showToast("Link YouTube invalid! Folosește youtube.com/watch?v=... sau youtu.be/...");
      return;
    }
    const payload = {
      url: rawUrl,
      title: el.videoTitleInput.value.trim() || `Clip călătorie (${videoId})`,
      category: el.videoCategoryInput.value,
      locationName: el.videoLocationInput.value.trim(),
      notes: el.videoNotesInput.value.trim(),
    };
    if (state.apiAvailable) {
      const created = await apiJson("/api/videos", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      state.videos.unshift(created);
    } else {
      state.videos.unshift({ id: `vid-${Date.now()}`, ...payload, videoId, watched: false });
    }
    el.videoForm.reset();
    saveFallbackStorage();
    renderAll();
    showToast("Clip YouTube salvat în colecție!");
  });

  // Pin modal events
  el.pinModalClose.addEventListener("click", closePinModal);
  el.pinCancelBtn.addEventListener("click", closePinModal);
  el.pinModal.addEventListener("click", (e) => {
    if (e.target === el.pinModal) closePinModal();
  });

  el.pinPickMapBtn.addEventListener("click", () => {
    pendingDraftPin = {
      id: el.pinIdInput.value.trim(),
      title: el.pinTitleInput.value,
      country: el.pinCountryInput.value,
      checked: el.pinCheckedInput.checked,
      category: el.pinCategoryInput.value,
      rating: parseInt(el.pinRatingInput.value, 10) || 5,
      visitedDate: el.pinDateInput.value,
      photoUrl: el.pinPhotoUrl.value,
      placeComment: el.pinPlaceComment.value,
      foodComment: el.pinFoodComment.value,
    };
    closePinModal();
    setActiveView("map");
    setPlacementMode(true);
    showToast("Dă click pe hartă exact unde vrei să așezi bifa!");
  });

  el.pinPhotoFile.addEventListener("change", (e) => handlePhotoUpload(e.target.files?.[0]));
  el.pinPhotoUrl.addEventListener("input", () => updateModalPreview(el.pinPhotoUrl.value.trim()));
  el.pinClearPhotoBtn.addEventListener("click", () => {
    el.pinPhotoFile.value = "";
    el.pinPhotoUrl.value = "";
    updateModalPreview("");
  });

  el.pinForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = el.pinIdInput.value.trim();
    const payload = {
      title: el.pinTitleInput.value.trim(),
      country: el.pinCountryInput.value.trim(),
      lat: parseFloat(el.pinLatInput.value),
      lng: parseFloat(el.pinLngInput.value),
      checked: el.pinCheckedInput.checked,
      category: el.pinCategoryInput.value,
      rating: parseInt(el.pinRatingInput.value, 10) || 5,
      visitedDate: el.pinDateInput.value,
      photoUrl: el.pinPhotoUrl.value.trim(),
      placeComment: el.pinPlaceComment.value.trim(),
      foodComment: el.pinFoodComment.value.trim(),
    };

    try {
      if (id) {
        if (state.apiAvailable) {
          const updated = await apiJson(`/api/pins/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
          const idx = state.pins.findIndex((p) => p.id === id);
          if (idx >= 0) state.pins[idx] = updated;
        } else {
          const idx = state.pins.findIndex((p) => p.id === id);
          if (idx >= 0) Object.assign(state.pins[idx], payload);
        }
        state.selectedPinId = id;
        showToast(`Bifa „${payload.title}” a fost actualizată!`);
      } else {
        let created;
        if (state.apiAvailable) {
          created = await apiJson("/api/pins", {
            method: "POST",
            body: JSON.stringify(payload),
          });
        } else {
          created = { id: `pin-${Date.now()}`, ...payload };
        }
        state.pins.unshift(created);
        state.selectedPinId = created.id;
        worldMap.flyTo(created.lat, created.lng, Math.max(worldMap.zoom, 6));
        showToast(`✠ Bifa „${created.title}” a fost adăugată pe hartă!`);
      }
      saveFallbackStorage();
      closePinModal();
      renderAll();
    } catch (err) {
      showToast(err.message);
    }
  });

  // Global delegated actions (cards, popovers, lightbox, videos)
  document.addEventListener("change", (e) => {
    const chk = e.target.closest(".js-toggle-pin");
    if (chk) {
      togglePinChecked(chk.dataset.pinId, chk.checked);
    }
  });

  document.addEventListener("click", async (e) => {
    const lb = e.target.closest("[data-lightbox-src]");
    if (lb) {
      openLightbox(lb.dataset.lightboxSrc, lb.dataset.lightboxTitle);
      return;
    }

    const focusBtn = e.target.closest(".js-focus-pin");
    if (focusBtn) {
      selectPin(focusBtn.dataset.pinId, true);
      return;
    }

    const jumpBtn = e.target.closest(".js-jump-from-journal");
    if (jumpBtn) {
      setActiveView("map");
      selectPin(jumpBtn.dataset.pinId, true);
      return;
    }

    const toggleBtn = e.target.closest(".js-toggle-pin-btn");
    if (toggleBtn) {
      await togglePinChecked(toggleBtn.dataset.pinId);
      return;
    }

    const editBtn = e.target.closest(".js-edit-pin");
    if (editBtn) {
      const pin = state.pins.find((p) => p.id === editBtn.dataset.pinId);
      if (pin) openPinModal(pin);
      return;
    }

    const delBtn = e.target.closest(".js-delete-pin");
    if (delBtn) {
      await deletePin(delBtn.dataset.pinId);
      return;
    }

    const vidToggle = e.target.closest(".js-toggle-video");
    if (vidToggle) {
      const vid = state.videos.find((v) => v.id === vidToggle.dataset.videoId);
      if (!vid) return;
      const next = !vid.watched;
      if (state.apiAvailable) {
        const updated = await apiJson(`/api/videos/${encodeURIComponent(vid.id)}`, {
          method: "PUT",
          body: JSON.stringify({ watched: next }),
        });
        Object.assign(vid, updated);
      } else {
        vid.watched = next;
      }
      saveFallbackStorage();
      renderAll();
      return;
    }

    const vidDel = e.target.closest(".js-delete-video");
    if (vidDel) {
      const id = vidDel.dataset.videoId;
      if (state.apiAvailable) {
        await apiJson(`/api/videos/${encodeURIComponent(id)}`, { method: "DELETE" });
      }
      state.videos = state.videos.filter((v) => v.id !== id);
      saveFallbackStorage();
      renderAll();
      showToast("Clipul YouTube a fost șters.");
    }
  });

  // Lightbox close
  el.lightboxClose.addEventListener("click", () => el.lightboxModal.classList.remove("open"));
  el.lightboxModal.addEventListener("click", (e) => {
    if (e.target === el.lightboxModal) el.lightboxModal.classList.remove("open");
  });
}

function init() {
  worldMap = new OpenWorldMap({
    stage: document.getElementById("map-stage"),
    baseLayer: document.getElementById("map-base-layer"),
    tileLayer: document.getElementById("map-tile-layer"),
    markerLayer: document.getElementById("map-marker-layer"),
    attributionEl: document.getElementById("map-attribution"),
    coordsEl: document.getElementById("map-coords"),
    initialLayer: "osm",
    initialLat: 41.2,
    initialLng: 23.0,
    initialZoom: 3.6,
    onPinSelect: (pinId) => selectPin(pinId, false),
    onMapPick: (coords) => {
      setPlacementMode(false);
      if (pendingDraftPin) {
        const draft = { ...pendingDraftPin, lat: coords.lat.toFixed(6), lng: coords.lng.toFixed(6) };
        pendingDraftPin = null;
        openPinModal(draft);
      } else {
        openPinModal(null, coords);
      }
    },
  });

  bindEvents();
  loadState();
}

init();
