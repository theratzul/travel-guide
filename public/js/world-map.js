/**
 * Open World Map Engine (EPSG:3857 Web Mercator)
 * Zero third-party map libraries, zero Leaflet, zero hidden flags.
 * Supports OpenStreetMap, Carto Voyager, OpenTopoMap, and built-in Byzantine Parchment Atlas.
 */

const TILE_LAYERS = {
  osm: {
    name: "OpenStreetMap Standard",
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  },
  voyager: {
    name: "Carto Voyager (Cald)",
    url: (z, x, y) => `https://basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`,
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, © CARTO',
  },
  topo: {
    name: "OpenTopoMap (Relief)",
    url: (z, x, y) => `https://a.tile.opentopomap.org/${z}/${x}/${y}.png`,
    maxZoom: 17,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, OpenTopoMap',
  },
  byzantine: {
    name: "Atlas Bizantin (Offline)",
    url: null,
    maxZoom: 8,
    attribution: "Atlas Bizantin Offline · Proiecție Web Mercator EPSG:3857",
  },
};

export function latLngToWorldNorm(lat, lng) {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lng + 180) / 360;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return { x, y };
}

export function worldNormToLatLng(x, y) {
  const wrappedX = ((x % 1) + 1) % 1;
  const lng = wrappedX * 360 - 180;
  const clampedY = Math.max(0.0001, Math.min(0.9999, y));
  const n = Math.PI - 2 * Math.PI * clampedY;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function buildMarkerSvg(pin, isSelected) {
  const isChecked = Boolean(pin.checked);
  const bg = isChecked ? "#E5BE5C" : "#4B1424";
  const ring = isChecked ? "#4B1424" : "#E5BE5C";
  const inner = isChecked ? "#330C18" : "#FFF4D6";
  const halo = isSelected ? '<circle cx="20" cy="19" r="18" fill="none" stroke="#E5BE5C" stroke-width="2" stroke-dasharray="3 2"/>' : "";

  let symbol = "";
  if (isChecked) {
    // Checkmark + small Byzantine cross crown
    symbol = `
      <path d="M13.5 19.5 L18 24 L27 14" fill="none" stroke="${inner}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 4.5 V9.5 M17.5 7 H22.5" stroke="#FFF4D6" stroke-width="1.6" stroke-linecap="round"/>
    `;
  } else if (pin.category === "mancare") {
    // Chalice / bowl culinary icon
    symbol = `
      <path d="M13 17 H27 C27 22 23.8 25 20 25 C16.2 25 13 22 13 17 Z M20 25 V28.5 M16.5 28.5 H23.5" fill="none" stroke="${inner}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M16 14 C16 12.5 17 12.5 17 11 M20 14 C20 12.5 21 12.5 21 11 M24 14 C24 12.5 25 12.5 25 11" fill="none" stroke="${inner}" stroke-width="1.4" stroke-linecap="round"/>
    `;
  } else {
    // Flared Byzantine cross
    symbol = `
      <path d="M20 11.5 V26.5 M12.5 19 H27.5" stroke="${inner}" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="20" cy="19" r="2.2" fill="${bg}" stroke="${inner}" stroke-width="1.4"/>
    `;
  }

  return `
    <svg width="40" height="48" viewBox="0 0 40 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${halo}
      <path d="M20 46 C20 46 34 31 34 19 C34 11.2 27.7 5 20 5 C12.3 5 6 11.2 6 19 C6 31 20 46 20 46 Z"
            fill="${bg}" stroke="${ring}" stroke-width="2.2"/>
      <circle cx="20" cy="19" r="10.5" fill="none" stroke="${ring}" stroke-width="1" stroke-opacity="0.55"/>
      ${symbol}
    </svg>
  `;
}

export class OpenWorldMap {
  constructor(options) {
    this.stage = options.stage;
    this.baseLayer = options.baseLayer;
    this.tileLayer = options.tileLayer;
    this.markerLayer = options.markerLayer;
    this.attributionEl = options.attributionEl;
    this.coordsEl = options.coordsEl;

    this.onPinSelect = options.onPinSelect || (() => {});
    this.onMapPick = options.onMapPick || (() => {});

    this.layerKey = options.initialLayer || "osm";
    this.zoom = options.initialZoom ?? 2.3;
    const center = latLngToWorldNorm(options.initialLat ?? 41.5, options.initialLng ?? 20.0);
    this.centerX = center.x;
    this.centerY = center.y;

    this.pins = [];
    this.selectedPinId = null;
    this.placementMode = false;
    this.tileCache = new Map();
    this.baseImages = [];

    this._dragging = false;
    this._dragMoved = false;
    this._lastPointer = null;
    this._activePointers = new Map();
    this._pinchDist = null;
    this._renderPending = false;

    this._initBaseImages();
    this._bindEvents();
    this._updateAttribution();
    this.render();
  }

  _initBaseImages() {
    this.baseLayer.innerHTML = "";
    this.baseImages = [-1, 0, 1].map(() => {
      const img = document.createElement("img");
      img.src = "/assets/world-byzantine-mercator.png";
      img.alt = "";
      img.className = "mercator-base";
      img.draggable = false;
      this.baseLayer.appendChild(img);
      return img;
    });
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.scheduleRender());

    this.stage.addEventListener("pointerdown", (e) => {
      if (
        e.target.closest(
          ".map-controls-floating, .map-popover, .map-pin-btn, .map-attribution-bar, .map-placement-banner, .map-coords-readout"
        )
      ) {
        return;
      }
      this.stage.setPointerCapture(e.pointerId);
      this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this._activePointers.size === 1) {
        this._dragging = true;
        this._dragMoved = false;
        this._lastPointer = { x: e.clientX, y: e.clientY };
        this.stage.classList.add("is-dragging");
      } else if (this._activePointers.size === 2) {
        this._dragging = false;
        this._pinchDist = this._calcPinchDistance();
      }
    });

    this.stage.addEventListener("pointermove", (e) => {
      this._updateCoordsFromEvent(e);

      if (!this._activePointers.has(e.pointerId)) return;
      this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this._activePointers.size === 2) {
        const nextDist = this._calcPinchDistance();
        if (this._pinchDist && nextDist > 0) {
          const rect = this.stage.getBoundingClientRect();
          const pts = Array.from(this._activePointers.values());
          const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
          const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
          const deltaZ = Math.log2(nextDist / this._pinchDist);
          this.zoomAt(this.zoom + deltaZ, midX, midY);
        }
        this._pinchDist = nextDist;
        this._dragMoved = true;
        return;
      }

      if (!this._dragging || !this._lastPointer) return;
      const dx = e.clientX - this._lastPointer.x;
      const dy = e.clientY - this._lastPointer.y;
      if (Math.hypot(dx, dy) > 3) {
        this._dragMoved = true;
      }
      this._lastPointer = { x: e.clientX, y: e.clientY };

      const worldPx = 256 * Math.pow(2, this.zoom);
      this.centerX = ((this.centerX - dx / worldPx) % 1 + 1) % 1;
      this.centerY = this._clampCenterY(this.centerY - dy / worldPx);
      this.scheduleRender();
    });

    const endPointer = (e) => {
      const wasMoved = this._dragMoved;
      this._activePointers.delete(e.pointerId);
      if (this._activePointers.size < 2) {
        this._pinchDist = null;
      }
      if (this._dragging && this._activePointers.size === 0) {
        this._dragging = false;
        this.stage.classList.remove("is-dragging");
        if (!wasMoved && (this.placementMode || e.shiftKey)) {
          const rect = this.stage.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const { lat, lng } = this.screenToLatLng(sx, sy);
          this.onMapPick({ lat, lng });
        }
      }
    };

    this.stage.addEventListener("pointerup", endPointer);
    this.stage.addEventListener("pointercancel", endPointer);

    this.stage.addEventListener(
      "wheel",
      (e) => {
        if (e.target.closest(".map-popover")) return;
        e.preventDefault();
        const rect = this.stage.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const step = e.deltaY < 0 ? 0.45 : -0.45;
        this.zoomAt(this.zoom + step, sx, sy);
      },
      { passive: false }
    );

    this.stage.addEventListener("dblclick", (e) => {
      if (e.target.closest(".map-controls-floating, .map-popover, .map-pin-btn")) return;
      if (this.placementMode) return;
      const rect = this.stage.getBoundingClientRect();
      this.zoomAt(this.zoom + 1, e.clientX - rect.left, e.clientY - rect.top);
    });
  }

  _calcPinchDistance() {
    const pts = Array.from(this._activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _updateCoordsFromEvent(e) {
    if (!this.coordsEl) return;
    const rect = this.stage.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (sx < 0 || sy < 0 || sx > rect.width || sy > rect.height) return;
    const { lat, lng } = this.screenToLatLng(sx, sy);
    this.coordsEl.textContent = `${lat.toFixed(4)}°, ${lng.toFixed(4)}° · Z${this.zoom.toFixed(1)}`;
  }

  _clampCenterY(y) {
    const worldPx = 256 * Math.pow(2, this.zoom);
    const halfHNorm = Math.min(0.49, (this.stage.clientHeight / 2) / worldPx);
    const minY = Math.min(0.49, halfHNorm);
    const maxY = Math.max(0.51, 1 - halfHNorm);
    return Math.max(minY, Math.min(maxY, y));
  }

  getMaxZoom() {
    return TILE_LAYERS[this.layerKey]?.maxZoom ?? 18;
  }

  getMinZoom() {
    const w = this.stage.clientWidth || 800;
    const h = this.stage.clientHeight || 560;
    return Math.max(1.3, Math.log2(Math.max(w, h) / 256) * 0.72);
  }

  zoomAt(targetZoom, sx, sy) {
    const clampedZoom = Math.max(this.getMinZoom(), Math.min(this.getMaxZoom(), targetZoom));
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    const oldWorldPx = 256 * Math.pow(2, this.zoom);
    const wx = this.centerX + (sx - width / 2) / oldWorldPx;
    const wy = this.centerY + (sy - height / 2) / oldWorldPx;

    this.zoom = clampedZoom;
    const newWorldPx = 256 * Math.pow(2, this.zoom);
    this.centerX = ((wx + (width / 2 - sx) / newWorldPx) % 1 + 1) % 1;
    this.centerY = this._clampCenterY(wy + (height / 2 - sy) / newWorldPx);
    this.scheduleRender();
  }

  zoomBy(delta) {
    const sx = this.stage.clientWidth / 2;
    const sy = this.stage.clientHeight / 2;
    this.zoomAt(this.zoom + delta, sx, sy);
  }

  flyTo(lat, lng, zoom = null) {
    const norm = latLngToWorldNorm(lat, lng);
    if (zoom !== null) {
      this.zoom = Math.max(this.getMinZoom(), Math.min(this.getMaxZoom(), zoom));
    }
    this.centerX = norm.x;
    this.centerY = this._clampCenterY(norm.y);
    this.scheduleRender();
  }

  resetWorldView() {
    this.flyTo(30, 18, Math.max(1.6, this.getMinZoom() + 0.15));
  }

  setLayer(layerKey) {
    if (!TILE_LAYERS[layerKey]) return;
    this.layerKey = layerKey;
    if (this.zoom > this.getMaxZoom()) {
      this.zoom = this.getMaxZoom();
    }
    this.tileCache.clear();
    this.tileLayer.innerHTML = "";
    this._updateAttribution();
    this.scheduleRender();
  }

  setPlacementMode(enabled) {
    this.placementMode = Boolean(enabled);
    this.stage.classList.toggle("is-placing", this.placementMode);
  }

  setPins(pins, selectedPinId = this.selectedPinId) {
    this.pins = pins || [];
    this.selectedPinId = selectedPinId;
    this.renderMarkers();
  }

  setSelectedPin(pinId) {
    this.selectedPinId = pinId;
    this.renderMarkers();
  }

  screenToLatLng(sx, sy) {
    const worldPx = 256 * Math.pow(2, this.zoom);
    const originX = this.centerX * worldPx - this.stage.clientWidth / 2;
    const originY = this.centerY * worldPx - this.stage.clientHeight / 2;
    return worldNormToLatLng((originX + sx) / worldPx, (originY + sy) / worldPx);
  }

  _updateAttribution() {
    if (!this.attributionEl) return;
    this.attributionEl.innerHTML = TILE_LAYERS[this.layerKey].attribution;
  }

  scheduleRender() {
    if (this._renderPending) return;
    this._renderPending = true;
    requestAnimationFrame(() => {
      this._renderPending = false;
      this.render();
    });
  }

  render() {
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    if (!width || !height) return;

    const worldPx = 256 * Math.pow(2, this.zoom);
    const originX = this.centerX * worldPx - width / 2;
    const originY = this.centerY * worldPx - height / 2;

    // 1. Position Web Mercator Byzantine Parchment Base Layer (supports seamless wrapping + offline fallback)
    this.baseImages.forEach((img, idx) => {
      const wrapOffset = idx - 1;
      const left = wrapOffset * worldPx - originX;
      img.style.width = `${worldPx}px`;
      img.style.height = `${worldPx}px`;
      img.style.transform = `translate3d(${left}px, ${-originY}px, 0)`;
    });

    // 2. Render live Open Map tiles when an online layer is active
    this._renderTiles(width, height, worldPx, originX, originY);

    // 3. Position interactive markers
    this.renderMarkers(width, height, worldPx, originX, originY);
  }

  _renderTiles(width, height, worldPx, originX, originY) {
    const layer = TILE_LAYERS[this.layerKey];
    if (!layer || !layer.url) {
      this.tileLayer.style.display = "none";
      return;
    }
    this.tileLayer.style.display = "block";

    const tileZ = Math.max(0, Math.min(layer.maxZoom, Math.floor(this.zoom)));
    const tileCount = Math.pow(2, tileZ);
    const tileScale = worldPx / tileCount;

    const minTx = Math.floor(originX / tileScale);
    const maxTx = Math.floor((originX + width) / tileScale);
    const minTy = Math.max(0, Math.floor(originY / tileScale));
    const maxTy = Math.min(tileCount - 1, Math.floor((originY + height) / tileScale));

    const visibleKeys = new Set();

    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedTx = ((tx % tileCount) + tileCount) % tileCount;
      for (let ty = minTy; ty <= maxTy; ty++) {
        const key = `${this.layerKey}:${tileZ}:${tx}:${ty}`;
        visibleKeys.add(key);

        let img = this.tileCache.get(key);
        if (!img) {
          img = document.createElement("img");
          img.className = "osm-tile";
          img.alt = "";
          img.decoding = "async";
          img.referrerPolicy = "no-referrer";
          img.onload = () => img.classList.add("loaded");
          img.onerror = () => img.classList.remove("loaded");
          img.src = layer.url(tileZ, wrappedTx, ty);
          this.tileCache.set(key, img);
          this.tileLayer.appendChild(img);
        }

        const left = tx * tileScale - originX;
        const top = ty * tileScale - originY;
        const sz = Math.ceil(tileScale) + 0.6;
        img.style.left = `${left}px`;
        img.style.top = `${top}px`;
        img.style.width = `${sz}px`;
        img.style.height = `${sz}px`;
      }
    }

    // Prune non-visible tiles to keep DOM light
    for (const [key, img] of this.tileCache.entries()) {
      if (!visibleKeys.has(key)) {
        img.remove();
        this.tileCache.delete(key);
      }
    }
  }

  renderMarkers(
    width = this.stage.clientWidth,
    height = this.stage.clientHeight,
    worldPx = 256 * Math.pow(2, this.zoom),
    originX = this.centerX * worldPx - width / 2,
    originY = this.centerY * worldPx - height / 2
  ) {
    this.markerLayer.innerHTML = "";
    if (!width || !height) return;

    const frag = document.createDocumentFragment();

    for (const pin of this.pins) {
      const norm = latLngToWorldNorm(pin.lat, pin.lng);
      // Find closest horizontal wrap relative to camera center
      let dxNorm = norm.x - this.centerX;
      if (dxNorm > 0.5) dxNorm -= 1;
      if (dxNorm < -0.5) dxNorm += 1;

      const px = width / 2 + dxNorm * worldPx;
      const py = norm.y * worldPx - originY;

      if (px < -60 || px > width + 60 || py < -60 || py > height + 60) {
        continue;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = pin.id === this.selectedPinId;
      btn.className = `map-pin-btn${isSelected ? " selected" : ""}`;
      btn.style.left = `${px}px`;
      btn.style.top = `${py}px`;
      btn.title = `${pin.title} (${pin.checked ? "Bifat ✓" : "De vizitat"})`;
      btn.setAttribute("aria-label", `${pin.title}, ${pin.checked ? "Bifat" : "De vizitat"}`);
      btn.innerHTML = `${buildMarkerSvg(pin, isSelected)}<span class="map-pin-label">${this._escape(pin.title)}</span>`;

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onPinSelect(pin.id);
      });

      frag.appendChild(btn);
    }

    this.markerLayer.appendChild(frag);
  }

  _escape(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}
