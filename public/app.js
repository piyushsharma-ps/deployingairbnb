const state = {
  properties: [],
  favorites: [],
  bookings: [],
  offers: [],
  messages: [],
  user: { id: "user-maya", name: "Maya Lin", email: "maya.lin@haven.place", initials: "ML", bio: "" },
  filters: {
    q: "",
    mode: "all", // all | rent | buy
    category: "All",
    guests: 0,
    maxBudget: "",
    amenities: [],
    sort: "recommended",
    savedOnly: false
  },
  showMap: false,
  activeMapPropId: null,
  activeDetailPropId: null,
  activeActivityTab: "bookings",
  uploadedPhotoUrl: null,
  uploadedVideoUrl: null
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(n) {
  if (n == null || Number.isNaN(Number(n))) return "";
  return "$" + Number(n).toLocaleString("en-US");
}

function formatCompactPrice(n) {
  if (n == null) return "";
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(2).replace(/\.00$/, "") + "M";
  if (n >= 1000) return "$" + Math.round(n / 1000) + "k";
  return "$" + n;
}

function addDaysISO(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function toast(message, isError = false) {
  const container = $("#toastContainer");
  const el = document.createElement("div");
  el.className = `toast${isError ? " error" : ""}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 220ms ease";
    setTimeout(() => el.remove(), 240);
  }, 3200);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

/* ---------------- Data Loading ---------------- */

async function loadInitialData() {
  try {
    const [userRes, propsRes, bkRes, ofRes, msgRes] = await Promise.all([
      api("/api/user"),
      fetchFilteredProperties(),
      api("/api/bookings"),
      api("/api/offers"),
      api("/api/messages")
    ]);
    state.user = userRes.user;
    state.bookings = bkRes.bookings;
    state.offers = ofRes.offers;
    state.messages = msgRes.messages;
    updateHeaderCounts();
    return propsRes;
  } catch (err) {
    toast(err.message, true);
  }
}

async function fetchFilteredProperties() {
  const params = new URLSearchParams();
  if (state.filters.q) params.set("q", state.filters.q);
  if (state.filters.mode !== "all") params.set("mode", state.filters.mode);
  if (state.filters.category !== "All") params.set("category", state.filters.category);
  if (state.filters.guests > 0) params.set("guests", String(state.filters.guests));
  if (state.filters.mode === "buy" && state.filters.maxBudget) {
    params.set("maxPrice", state.filters.maxBudget);
  }
  if (state.filters.amenities.length > 0) {
    params.set("amenities", state.filters.amenities.join(","));
  }
  if (state.filters.sort) params.set("sort", state.filters.sort);

  const data = await api(`/api/properties?${params.toString()}`);
  state.properties = data.properties;
  state.favorites = data.favorites || [];
  renderProperties();
  renderMap();
  updateHeaderCounts();
  return data;
}

function updateHeaderCounts() {
  $("#userInitials").textContent = state.user.initials || "ML";
  $("#savedCount").textContent = String(state.favorites.length);
  const totalActivity = state.bookings.length + state.offers.length + state.messages.length;
  $("#activityCount").textContent = String(totalActivity);
}

/* ---------------- Hero Video Controls ---------------- */

function initHeroVideo() {
  const video = $("#heroVideo");
  const playBtn = $("#btnHeroPlayPause");
  const playIcon = $("#heroPlayIcon");
  const reelLabel = $("#heroReelLabel");

  playBtn.addEventListener("click", () => {
    if (video.paused) {
      video.play().catch(() => {});
      playIcon.textContent = "❚❚";
    } else {
      video.pause();
      playIcon.textContent = "▶";
    }
  });

  $$(".reel-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      $$(".reel-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const src = chip.dataset.video;
      const label = chip.dataset.label;
      video.style.opacity = "0.25";
      setTimeout(() => {
        video.src = src;
        video.play().catch(() => {});
        playIcon.textContent = "❚❚";
        reelLabel.textContent = `Ambient motion · ${label}`;
        video.style.opacity = "1";
      }, 180);
    });
  });
}

/* ---------------- Rendering Listings & Map ---------------- */

function getVisibleProperties() {
  if (!state.filters.savedOnly) return state.properties;
  const favSet = new Set(state.favorites);
  return state.properties.filter((p) => favSet.has(p.id));
}

function modeBadgeInfo(prop) {
  if (prop.mode === "both") return { text: "Rent · Buy", cls: "both" };
  if (prop.mode === "buy") return { text: "For Sale", cls: "buy" };
  return { text: "For Rent", cls: "rent" };
}

function renderPricingHTML(prop) {
  const mode = state.filters.mode;
  if (prop.mode === "buy" || (mode === "buy" && prop.salePrice)) {
    return `
      <span class="price-main">${formatMoney(prop.salePrice)} <span class="price-sub">for sale</span></span>
      ${prop.pricePerNight ? `<span class="price-alt">or ${formatMoney(prop.pricePerNight)}/night</span>` : ""}
    `;
  }
  if (prop.mode === "both") {
    return `
      <span class="price-main">${formatMoney(prop.pricePerNight)} <span class="price-sub">/ night</span></span>
      <span class="price-alt">Buy ${formatCompactPrice(prop.salePrice)}</span>
    `;
  }
  return `
    <span class="price-main">${formatMoney(prop.pricePerNight)} <span class="price-sub">/ night</span></span>
    <span class="price-alt">${escapeHtml(prop.category)}</span>
  `;
}

function renderProperties() {
  const grid = $("#propertyGrid");
  const list = getVisibleProperties();

  const modeWord =
    state.filters.mode === "rent"
      ? "rentals"
      : state.filters.mode === "buy"
      ? "properties for sale"
      : "spaces";
  const prefix = state.filters.savedOnly ? "Saved · " : "";
  $("#resultsSummary").textContent = `${prefix}${list.length} ${modeWord} available`;
  $("#btnExitSaved").classList.toggle("hidden", !state.filters.savedOnly);
  $("#btnSavedView").classList.toggle("active", state.filters.savedOnly);

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>No matching spaces found</h3>
        <p>Try clearing a filter or switching between Rent and Buy.</p>
        <button class="btn-secondary" id="emptyResetBtn">Reset filters</button>
      </div>
    `;
    $("#emptyResetBtn")?.addEventListener("click", resetAllFilters);
    return;
  }

  const favSet = new Set(state.favorites);

  grid.innerHTML = list
    .map((prop) => {
      const badge = modeBadgeInfo(prop);
      const isSaved = favSet.has(prop.id);
      return `
        <article class="prop-card" data-id="${escapeHtml(prop.id)}">
          <div class="card-media">
            <img class="card-img" src="${escapeHtml(prop.imageUrl)}" alt="${escapeHtml(prop.title)}" loading="lazy" />
            <video class="card-video" src="${escapeHtml(prop.videoUrl)}" muted loop playsinline preload="none"></video>
            <div class="card-badges">
              <div class="badge-group">
                <span class="mode-tag ${badge.cls}">${badge.text}</span>
              </div>
              <button class="fav-btn ${isSaved ? "saved" : ""}" data-fav="${escapeHtml(prop.id)}" aria-label="Save property">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.7"><path d="M12 20.5s-7.5-4.7-9.2-9.4C1.5 7.5 4 4.5 7.3 4.5c1.9 0 3.6 1 4.7 2.5 1.1-1.5 2.8-2.5 4.7-2.5 3.3 0 5.8 3 4.5 6.6-1.7 4.7-9.2 9.4-9.2 9.4z"/></svg>
              </button>
            </div>
            <button type="button" class="video-hint" data-toggle-card-video="${escapeHtml(prop.id)}" title="Preview video tour">
              <span>▶</span>
              <span>Video tour</span>
            </button>
          </div>
          <div class="card-body">
            <div class="card-top">
              <h3 class="card-title">${escapeHtml(prop.title)}</h3>
              <span class="card-rating">★ ${Number(prop.rating || 5).toFixed(2)}</span>
            </div>
            <p class="card-location">${escapeHtml(prop.location)}</p>
            <p class="card-specs">${prop.bedrooms} bd · ${prop.bathrooms} ba · ${prop.maxGuests} guests · ${prop.sqft.toLocaleString()} sq ft</p>
            <div class="card-pricing">
              ${renderPricingHTML(prop)}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  // Wire card interactions
  $$(".prop-card", grid).forEach((card) => {
    const id = card.dataset.id;
    const video = $(".card-video", card);
    const hintBtn = $("[data-toggle-card-video]", card);

    card.addEventListener("mouseenter", () => {
      if (video && !video.dataset.loaded) {
        video.preload = "auto";
        video.dataset.loaded = "1";
      }
      video?.play().catch(() => {});
    });

    card.addEventListener("mouseleave", () => {
      if (!card.classList.contains("video-active")) {
        video?.pause();
      }
    });

    hintBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      const active = card.classList.toggle("video-active");
      if (active) {
        video?.play().catch(() => {});
        hintBtn.innerHTML = `<span>❚❚</span><span>Playing</span>`;
      } else {
        video?.pause();
        hintBtn.innerHTML = `<span>▶</span><span>Video tour</span>`;
      }
    });

    $("[data-fav]", card)?.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(id);
    });

    $(".card-media", card)?.addEventListener("click", () => openPropertyDetail(id));
    $(".card-body", card)?.addEventListener("click", () => openPropertyDetail(id));
  });
}

function renderMap() {
  const panel = $("#mapPanel");
  const grid = $("#workspaceGrid");
  panel.classList.toggle("hidden", !state.showMap);
  grid.classList.toggle("with-map", state.showMap);
  $("#btnToggleMap").classList.toggle("active", state.showMap);

  if (!state.showMap) return;

  const list = getVisibleProperties();
  const pinsRoot = $("#mapPins");
  pinsRoot.innerHTML = list
    .map((p) => {
      const label =
        state.filters.mode === "buy" && p.salePrice
          ? formatCompactPrice(p.salePrice)
          : p.pricePerNight
          ? `$${p.pricePerNight}`
          : formatCompactPrice(p.salePrice);
      const active = state.activeMapPropId === p.id ? "active" : "";
      return `<button class="map-pin ${active}" data-pin="${escapeHtml(p.id)}" style="left:${p.coordinates.x}%;top:${p.coordinates.y}%">${label}</button>`;
    })
    .join("");

  $$(".map-pin", pinsRoot).forEach((pin) => {
    pin.addEventListener("click", () => {
      state.activeMapPropId = pin.dataset.pin;
      renderMap();
    });
  });

  const preview = $("#mapPreview");
  const activeProp = list.find((p) => p.id === state.activeMapPropId) || list[0];
  if (!activeProp) {
    preview.classList.add("hidden");
    return;
  }
  state.activeMapPropId = activeProp.id;
  preview.classList.remove("hidden");
  preview.innerHTML = `
    <img src="${escapeHtml(activeProp.imageUrl)}" alt="${escapeHtml(activeProp.title)}" />
    <div class="map-preview-info">
      <h4>${escapeHtml(activeProp.title)}</h4>
      <p>${escapeHtml(activeProp.location)} · ${activeProp.pricePerNight ? `$${activeProp.pricePerNight}/nt` : formatCompactPrice(activeProp.salePrice)}</p>
    </div>
    <button class="btn-soft" id="mapOpenProp">Open</button>
  `;
  $("#mapOpenProp")?.addEventListener("click", () => openPropertyDetail(activeProp.id));
}

async function toggleFavorite(propertyId) {
  try {
    const res = await api("/api/favorites/toggle", {
      method: "POST",
      body: JSON.stringify({ propertyId })
    });
    state.favorites = res.favorites;
    renderProperties();
    updateHeaderCounts();
    if (state.activeDetailPropId === propertyId) {
      const btn = $("#detailFavBtn");
      if (btn) btn.textContent = res.saved ? "♥ Saved" : "♡ Save";
    }
    toast(res.saved ? "Saved to your collection." : "Removed from saved.");
  } catch (err) {
    toast(err.message, true);
  }
}

/* ---------------- Property Detail Modal ---------------- */

async function openPropertyDetail(propertyId) {
  try {
    const { property: prop, bookedRanges } = await api(`/api/properties/${propertyId}`);
    state.activeDetailPropId = propertyId;
    const isSaved = state.favorites.includes(prop.id);

    const defaultRentMode =
      prop.mode === "rent" || (prop.mode === "both" && state.filters.mode !== "buy");

    const today = new Date();
    const defaultIn = $("#searchCheckIn").value || addDaysISO(today, 3);
    const defaultOut = $("#searchCheckOut").value || addDaysISO(today, 6);

    const chaptersHtml = (prop.videoChapters || [])
      .map(
        (ch, idx) =>
          `<button type="button" class="chapter-btn ${idx === 0 ? "active" : ""}" data-seek="${ch.time}">${escapeHtml(ch.label)}</button>`
      )
      .join("");

    const galleryHtml = (prop.gallery || [prop.imageUrl])
      .map(
        (img, idx) =>
          `<button type="button" class="thumb-btn ${idx === 0 ? "active" : ""}" data-photo="${escapeHtml(img)}"><img src="${escapeHtml(img)}" alt="Gallery photo ${idx + 1}" /></button>`
      )
      .join("");

    const isOwner = prop.ownerId === state.user.id;

    $("#detailContent").innerHTML = `
      <div class="detail-header">
        <h2>${escapeHtml(prop.title)}</h2>
        <div class="detail-subline">
          <span>★ ${Number(prop.rating || 5).toFixed(2)} (${prop.reviewCount} reviews)</span>
          <span>·</span>
          <span>${escapeHtml(prop.location)}</span>
          <span>·</span>
          <span>${prop.bedrooms} bedrooms · ${prop.bathrooms} baths · ${prop.sqft.toLocaleString()} sq ft</span>
          <button type="button" class="nav-pill" id="detailFavBtn">${isSaved ? "♥ Saved" : "♡ Save"}</button>
          ${
            isOwner
              ? `<button type="button" class="nav-pill" id="detailEditBtn">Edit listing</button>
                 <button type="button" class="btn-danger-soft" id="detailDeleteBtn">Delete</button>`
              : ""
          }
        </div>
      </div>

      <div class="detail-media-tabs">
        <div class="pill-tabs">
          <button type="button" class="pill-tab active" data-media-tab="video">Video Tour</button>
          <button type="button" class="pill-tab" data-media-tab="photos">Photos (${(prop.gallery || [prop.imageUrl]).length})</button>
        </div>
        <span class="field-hint">Built ${prop.yearBuilt || 2023} · Hosted by ${escapeHtml(prop.host.name)}</span>
      </div>

      <div class="detail-stage">
        <video id="detailVideo" class="detail-video" src="${escapeHtml(prop.videoUrl)}" autoplay muted loop playsinline></video>
        <img id="detailPhoto" class="detail-photo hidden" src="${escapeHtml(prop.imageUrl)}" alt="${escapeHtml(prop.title)}" />
      </div>

      <div id="videoPlayerBar" class="video-player-bar">
        <button type="button" class="step-btn" id="detailVideoPlay" title="Play / Pause">❚❚</button>
        <input type="range" class="video-scrubber" id="detailVideoScrub" min="0" max="100" value="0" step="0.1" />
        <button type="button" class="chapter-btn" id="detailVideoSpeed">1x</button>
        <div class="chapter-pills">${chaptersHtml}</div>
      </div>

      <div id="galleryThumbs" class="gallery-thumbs hidden">${galleryHtml}</div>

      <div class="detail-columns">
        <div>
          <div class="detail-section">
            <h3>About this space</h3>
            <p style="margin:0;color:var(--text-muted)">${escapeHtml(prop.description)}</p>
            <ul class="highlight-list">
              ${(prop.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
            </ul>
          </div>

          <div class="detail-section">
            <h3>Amenities</h3>
            <div class="amenity-tags">
              ${(prop.amenities || []).map((a) => `<span class="amenity-tag">${escapeHtml(a)}</span>`).join("")}
            </div>
          </div>

          <div class="detail-section">
            <h3>Message ${escapeHtml(prop.host.name)} (${escapeHtml(prop.host.role)})</h3>
            <form id="messageForm" class="form-stack">
              <div class="field">
                <textarea id="messageText" rows="2" placeholder="Ask about availability, furnishings, neighborhood, or private viewings..."></textarea>
              </div>
              <div>
                <button type="submit" class="btn-secondary">Send inquiry</button>
              </div>
            </form>
          </div>

          <div class="detail-section">
            <h3>Guest & viewer reviews</h3>
            <div id="reviewsList">
              ${
                (prop.reviews || []).length === 0
                  ? `<p style="color:var(--text-muted);font-size:13.5px">No reviews yet. Be the first to share your impression.</p>`
                  : prop.reviews
                      .map(
                        (r) => `
                          <div class="review-item">
                            <div class="review-head">
                              <strong>${escapeHtml(r.author)}</strong>
                              <span style="color:var(--text-muted)">★ ${Number(r.rating).toFixed(1)} · ${escapeHtml(r.date)}</span>
                            </div>
                            <p style="margin:0;color:var(--text-muted);font-size:13.5px">${escapeHtml(r.comment)}</p>
                          </div>
                        `
                      )
                      .join("")
              }
            </div>

            <form id="reviewForm" class="form-stack" style="margin-top:12px">
              <div class="form-row">
                <div class="field">
                  <label for="reviewRating">Rating</label>
                  <select id="reviewRating">
                    <option value="5">5.0 — Exceptional</option>
                    <option value="4.5">4.5 — Great</option>
                    <option value="4">4.0 — Good</option>
                    <option value="3">3.0 — Fair</option>
                  </select>
                </div>
                <div class="field">
                  <label for="reviewAuthor">Your name</label>
                  <input id="reviewAuthor" type="text" value="${escapeHtml(state.user.name)}" />
                </div>
              </div>
              <div class="field">
                <textarea id="reviewComment" rows="2" required placeholder="Write a calm, honest note about this property..."></textarea>
              </div>
              <div>
                <button type="submit" class="btn-secondary">Post review</button>
              </div>
            </form>
          </div>
        </div>

        <aside class="action-card">
          ${
            prop.mode === "both"
              ? `
                <div class="pill-tabs" style="align-self:flex-start">
                  <button type="button" class="pill-tab ${defaultRentMode ? "active" : ""}" data-action-mode="rent">Rent stay</button>
                  <button type="button" class="pill-tab ${!defaultRentMode ? "active" : ""}" data-action-mode="buy">Buy home</button>
                </div>
              `
              : ""
          }

          <!-- Rent Booking Form -->
          <form id="rentActionPanel" class="form-stack ${defaultRentMode ? "" : "hidden"}">
            <div class="action-price-row">
              <div class="action-price">${formatMoney(prop.pricePerNight)} <span>/ night</span></div>
              <span style="font-size:12.5px;color:var(--text-muted)">Max ${prop.maxGuests} guests</span>
            </div>

            ${
              bookedRanges.length > 0
                ? `<div class="booked-notice">Reserved: ${bookedRanges.map((b) => `${b.checkIn} → ${b.checkOut}`).join(", ")}</div>`
                : ""
            }

            <div class="form-row">
              <div class="field">
                <label for="bookCheckIn">Check-in</label>
                <input id="bookCheckIn" type="date" value="${escapeHtml(defaultIn)}" required />
              </div>
              <div class="field">
                <label for="bookCheckOut">Check-out</label>
                <input id="bookCheckOut" type="date" value="${escapeHtml(defaultOut)}" required />
              </div>
            </div>

            <div class="field">
              <label for="bookGuests">Guests</label>
              <select id="bookGuests">
                ${Array.from({ length: prop.maxGuests }, (_, i) => i + 1)
                  .map((n) => `<option value="${n}" ${n === Math.min(2, prop.maxGuests) ? "selected" : ""}>${n} ${n === 1 ? "guest" : "guests"}</option>`)
                  .join("")}
              </select>
            </div>

            <div class="calc-breakdown" id="rentBreakdown"></div>

            <button type="submit" class="btn-primary">Reserve stay</button>
            <span class="field-hint">Instant confirmation · Free cancellation anytime in Activity</span>
          </form>

          <!-- Buy / Viewing / Offer Panel -->
          <form id="buyActionPanel" class="form-stack ${!defaultRentMode ? "" : "hidden"}">
            <div class="action-price-row">
              <div class="action-price">${formatMoney(prop.salePrice)} <span>asking</span></div>
              <span style="font-size:12.5px;color:var(--text-muted)">${prop.sqft.toLocaleString()} sq ft</span>
            </div>

            <div class="pill-tabs" style="align-self:flex-start">
              <button type="button" class="pill-tab active" data-buy-tab="tour">Schedule tour</button>
              <button type="button" class="pill-tab" data-buy-tab="offer">Make an offer</button>
            </div>

            <div id="buyTourFields" class="form-stack">
              <div class="form-row">
                <div class="field">
                  <label for="tourDate">Viewing date</label>
                  <input id="tourDate" type="date" value="${escapeHtml(addDaysISO(today, 4))}" />
                </div>
                <div class="field">
                  <label for="tourTime">Time</label>
                  <select id="tourTime">
                    <option value="10:00">10:00 AM</option>
                    <option value="11:30" selected>11:30 AM</option>
                    <option value="14:00">2:00 PM</option>
                    <option value="16:30">4:30 PM</option>
                  </select>
                </div>
              </div>
            </div>

            <div id="buyOfferFields" class="form-stack hidden">
              <div class="field">
                <label for="offerAmount">Offer amount ($ USD)</label>
                <input id="offerAmount" type="number" min="10000" value="${prop.salePrice || 800000}" />
              </div>
              <div class="field">
                <label for="offerFinancing">Financing</label>
                <select id="offerFinancing">
                  <option value="Pre-approved Mortgage">Pre-approved Mortgage</option>
                  <option value="All-Cash Purchase">All-Cash Purchase</option>
                  <option value="Seller Financing Inquiry">Seller Financing Inquiry</option>
                </select>
              </div>
            </div>

            <div class="field">
              <label for="buyNotes">Note to seller</label>
              <textarea id="buyNotes" rows="2" placeholder="Optional timing or terms note..."></textarea>
            </div>

            <!-- Interactive Mortgage Estimator -->
            <div class="mortgage-box">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong>Monthly estimate</strong>
                <span id="mortgageMonthly" style="font-weight:600;color:var(--text)">—</span>
              </div>
              <div class="form-row">
                <div class="field">
                  <label for="mortDown">Down %</label>
                  <input id="mortDown" type="number" min="5" max="80" value="20" />
                </div>
                <div class="field">
                  <label for="mortRate">Rate %</label>
                  <input id="mortRate" type="number" min="1" max="15" step="0.1" value="5.8" />
                </div>
              </div>
            </div>

            <button type="submit" class="btn-primary" id="buySubmitBtn">Schedule private viewing</button>
          </form>
        </aside>
      </div>
    `;

    $("#detailModalBackdrop").classList.remove("hidden");
    wireDetailInteractions(prop);
  } catch (err) {
    toast(err.message, true);
  }
}

function wireDetailInteractions(prop) {
  const video = $("#detailVideo");
  const photo = $("#detailPhoto");
  const playerBar = $("#videoPlayerBar");
  const galleryThumbs = $("#galleryThumbs");
  const playBtn = $("#detailVideoPlay");
  const scrub = $("#detailVideoScrub");
  const speedBtn = $("#detailVideoSpeed");
  const speeds = [0.75, 1, 1.25];
  let speedIdx = 1;

  // Media tab switcher (Video Tour vs Photos)
  $$("[data-media-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("[data-media-tab]").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const isVideo = tab.dataset.mediaTab === "video";
      video.classList.toggle("hidden", !isVideo);
      playerBar.classList.toggle("hidden", !isVideo);
      photo.classList.toggle("hidden", isVideo);
      galleryThumbs.classList.toggle("hidden", isVideo);
      if (isVideo) video.play().catch(() => {});
      else video.pause();
    });
  });

  // Video player controls
  playBtn.addEventListener("click", () => {
    if (video.paused) {
      video.play().catch(() => {});
      playBtn.textContent = "❚❚";
    } else {
      video.pause();
      playBtn.textContent = "▶";
    }
  });

  video.addEventListener("timeupdate", () => {
    if (video.duration) {
      scrub.value = String((video.currentTime / video.duration) * 100);
    }
  });

  scrub.addEventListener("input", () => {
    if (video.duration) {
      video.currentTime = (Number(scrub.value) / 100) * video.duration;
    }
  });

  speedBtn.addEventListener("click", () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    video.playbackRate = speeds[speedIdx];
    speedBtn.textContent = `${speeds[speedIdx]}x`;
  });

  $$(".chapter-btn[data-seek]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".chapter-btn[data-seek]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      video.currentTime = Number(btn.dataset.seek || 0);
      video.play().catch(() => {});
      playBtn.textContent = "❚❚";
    });
  });

  // Photo gallery thumbs
  $$(".thumb-btn", galleryThumbs).forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".thumb-btn", galleryThumbs).forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      photo.src = btn.dataset.photo;
    });
  });

  // Save / Edit / Delete
  $("#detailFavBtn")?.addEventListener("click", () => toggleFavorite(prop.id));
  $("#detailEditBtn")?.addEventListener("click", () => {
    closeDetailModal();
    openListModal(prop);
  });
  $("#detailDeleteBtn")?.addEventListener("click", async () => {
    try {
      await api(`/api/properties/${prop.id}`, { method: "DELETE" });
      closeDetailModal();
      toast("Listing removed.");
      await fetchFilteredProperties();
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Rent vs Buy action card switch (for mode === 'both')
  $$("[data-action-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("[data-action-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const isRent = btn.dataset.actionMode === "rent";
      $("#rentActionPanel").classList.toggle("hidden", !isRent);
      $("#buyActionPanel").classList.toggle("hidden", isRent);
    });
  });

  // Rent breakdown live calculation
  const updateRentBreakdown = () => {
    const checkIn = $("#bookCheckIn")?.value;
    const checkOut = $("#bookCheckOut")?.value;
    const box = $("#rentBreakdown");
    if (!box || !prop.pricePerNight) return;
    const nights =
      checkIn && checkOut && checkOut > checkIn
        ? Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000)
        : 0;
    if (nights <= 0) {
      box.innerHTML = `<div class="calc-row"><span>Select valid check-in & check-out dates</span></div>`;
      return;
    }
    const subtotal = nights * prop.pricePerNight;
    const fee = Math.round(subtotal * 0.08);
    const total = subtotal + fee;
    box.innerHTML = `
      <div class="calc-row"><span>${formatMoney(prop.pricePerNight)} × ${nights} nights</span><span>${formatMoney(subtotal)}</span></div>
      <div class="calc-row"><span>Quiet care & service fee</span><span>${formatMoney(fee)}</span></div>
      <div class="calc-row calc-total"><span>Total</span><span>${formatMoney(total)}</span></div>
    `;
  };
  updateRentBreakdown();
  $("#bookCheckIn")?.addEventListener("change", updateRentBreakdown);
  $("#bookCheckOut")?.addEventListener("change", updateRentBreakdown);

  // Submit Rent Booking
  $("#rentActionPanel")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const checkIn = $("#bookCheckIn").value;
      const checkOut = $("#bookCheckOut").value;
      const guests = Number($("#bookGuests").value);
      const res = await api("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ propertyId: prop.id, checkIn, checkOut, guests })
      });
      state.bookings.unshift(res.booking);
      updateHeaderCounts();
      toast(`Stay confirmed for ${checkIn} to ${checkOut}!`);
      closeDetailModal();
      openActivityModal("bookings");
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Buy Tour vs Offer tabs
  let buyActionType = "tour";
  $$("[data-buy-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("[data-buy-tab]").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      buyActionType = tab.dataset.buyTab;
      $("#buyTourFields").classList.toggle("hidden", buyActionType !== "tour");
      $("#buyOfferFields").classList.toggle("hidden", buyActionType !== "offer");
      $("#buySubmitBtn").textContent =
        buyActionType === "tour" ? "Schedule private viewing" : "Submit purchase offer";
    });
  });

  // Mortgage Calculator
  const updateMortgage = () => {
    const price = Number(prop.salePrice || 0);
    const downPct = Math.min(90, Math.max(0, Number($("#mortDown")?.value || 20)));
    const annualRate = Math.max(0.1, Number($("#mortRate")?.value || 5.8));
    if (!price) return;
    const principal = price * (1 - downPct / 100);
    const monthlyRate = annualRate / 100 / 12;
    const n = 360;
    const monthly =
      (principal * (monthlyRate * Math.pow(1 + monthlyRate, n))) /
      (Math.pow(1 + monthlyRate, n) - 1);
    $("#mortgageMonthly").textContent = `${formatMoney(Math.round(monthly))}/mo (30yr)`;
  };
  updateMortgage();
  $("#mortDown")?.addEventListener("input", updateMortgage);
  $("#mortRate")?.addEventListener("input", updateMortgage);

  // Submit Buy Tour or Offer
  $("#buyActionPanel")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        propertyId: prop.id,
        type: buyActionType,
        preferredDate: $("#tourDate")?.value,
        preferredTime: $("#tourTime")?.value,
        offerAmount: $("#offerAmount")?.value,
        financing: $("#offerFinancing")?.value,
        notes: $("#buyNotes")?.value
      };
      const res = await api("/api/offers", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      state.offers.unshift(res.offer);
      updateHeaderCounts();
      toast(
        buyActionType === "tour"
          ? `Private viewing scheduled for ${payload.preferredDate}.`
          : `Offer of ${formatMoney(payload.offerAmount)} submitted.`
      );
      closeDetailModal();
      openActivityModal("offers");
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Send inquiry message
  $("#messageForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("#messageText").value.trim();
    if (!text) return toast("Please write a short message first.", true);
    try {
      const res = await api("/api/messages", {
        method: "POST",
        body: JSON.stringify({ propertyId: prop.id, text })
      });
      state.messages.unshift(res.message);
      updateHeaderCounts();
      $("#messageText").value = "";
      toast(`Message sent to ${prop.host.name}.`);
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Submit Review
  $("#reviewForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const rating = Number($("#reviewRating").value);
      const author = $("#reviewAuthor").value.trim() || state.user.name;
      const comment = $("#reviewComment").value.trim();
      await api(`/api/properties/${prop.id}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, author, comment })
      });
      toast("Review published.");
      await fetchFilteredProperties();
      await openPropertyDetail(prop.id);
    } catch (err) {
      toast(err.message, true);
    }
  });
}

function closeDetailModal() {
  const vid = $("#detailVideo");
  vid?.pause();
  $("#detailModalBackdrop").classList.add("hidden");
  state.activeDetailPropId = null;
}

/* ---------------- List / Edit Property Modal ---------------- */

function syncListingPriceFields() {
  const mode = $("#propMode").value;
  $("#rentPriceField").classList.toggle("hidden", mode === "buy");
  $("#salePriceField").classList.toggle("hidden", mode === "rent");
}

function openListModal(editProp = null) {
  state.uploadedPhotoUrl = null;
  state.uploadedVideoUrl = null;
  $("#photoUploadStatus").textContent = "Uses calm architectural default if skipped.";
  $("#videoUploadStatus").textContent = "Uses animated ambient tour if skipped.";
  $("#propPhotoUpload").value = "";
  $("#propVideoUpload").value = "";

  if (editProp) {
    $("#listModalTitle").textContent = "Edit property";
    $("#submitPropBtn").textContent = "Save changes";
    $("#editPropId").value = editProp.id;
    $("#propTitle").value = editProp.title;
    $("#propLocation").value = editProp.location;
    $("#propMode").value = editProp.mode;
    $("#propCategory").value = editProp.category;
    $("#propSqft").value = editProp.sqft;
    $("#propRentPrice").value = editProp.pricePerNight || "";
    $("#propSalePrice").value = editProp.salePrice || "";
    $("#propBeds").value = editProp.bedrooms;
    $("#propBaths").value = editProp.bathrooms;
    $("#propGuests").value = editProp.maxGuests;
    $("#propDescription").value = editProp.description;
  } else {
    $("#listModalTitle").textContent = "List a property";
    $("#submitPropBtn").textContent = "Publish listing";
    $("#editPropId").value = "";
    $("#propertyForm").reset();
    $("#propRentPrice").value = "240";
    $("#propSqft").value = "1600";
    $("#propBeds").value = "2";
    $("#propBaths").value = "2";
    $("#propGuests").value = "4";
  }

  syncListingPriceFields();
  $("#listModalBackdrop").classList.remove("hidden");
}

async function handleMediaUpload(file, type) {
  if (!file) return;
  const statusEl = type === "photo" ? $("#photoUploadStatus") : $("#videoUploadStatus");
  statusEl.textContent = "Uploading…";

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  try {
    const res = await api("/api/upload", {
      method: "POST",
      body: JSON.stringify({ filename: file.name, dataUrl })
    });
    if (type === "photo") state.uploadedPhotoUrl = res.url;
    else state.uploadedVideoUrl = res.url;
    statusEl.textContent = `Uploaded: ${file.name}`;
  } catch (err) {
    statusEl.textContent = "Upload failed.";
    toast(err.message, true);
  }
}

/* ---------------- Activity Modal (Bookings, Offers, Messages) ---------------- */

function openActivityModal(tab = "bookings") {
  state.activeActivityTab = tab;
  $$("#activityTabs .tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  renderActivityTab();
  $("#activityModalBackdrop").classList.remove("hidden");
}

function renderActivityTab() {
  const body = $("#activityBody");
  const tab = state.activeActivityTab;

  if (tab === "bookings") {
    if (state.bookings.length === 0) {
      body.innerHTML = `<p style="color:var(--text-muted)">No upcoming stays yet. Explore spaces to reserve your dates.</p>`;
      return;
    }
    body.innerHTML = `<div class="activity-list">${state.bookings
      .map(
        (b) => `
        <div class="activity-card">
          <div class="activity-info">
            <span class="status-chip">${escapeHtml(b.status)}</span>
            <h4>${escapeHtml(b.property?.title || "Reserved property")}</h4>
            <p>${escapeHtml(b.checkIn)} → ${escapeHtml(b.checkOut)} · ${b.nights} nights · ${b.guests} guests · <strong>${formatMoney(b.totalPrice)}</strong></p>
          </div>
          <div style="display:flex;gap:8px">
            ${b.property ? `<button class="btn-soft" data-open-prop="${escapeHtml(b.property.id)}">View</button>` : ""}
            <button class="btn-danger-soft" data-cancel-booking="${escapeHtml(b.id)}">Cancel</button>
          </div>
        </div>
      `
      )
      .join("")}</div>`;

    $$("[data-cancel-booking]", body).forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/bookings/${btn.dataset.cancelBooking}`, { method: "DELETE" });
          state.bookings = state.bookings.filter((b) => b.id !== btn.dataset.cancelBooking);
          updateHeaderCounts();
          renderActivityTab();
          toast("Reservation cancelled.");
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  } else if (tab === "offers") {
    if (state.offers.length === 0) {
      body.innerHTML = `<p style="color:var(--text-muted)">No scheduled viewings or purchase offers yet.</p>`;
      return;
    }
    body.innerHTML = `<div class="activity-list">${state.offers
      .map(
        (o) => `
        <div class="activity-card">
          <div class="activity-info">
            <span class="status-chip">${o.type === "offer" ? "Offer submitted" : "Viewing scheduled"}</span>
            <h4>${escapeHtml(o.property?.title || "Property")}</h4>
            <p>${
              o.type === "offer"
                ? `Offer: <strong>${formatMoney(o.offerAmount)}</strong> · ${escapeHtml(o.financing)}`
                : `${escapeHtml(o.preferredDate)} at ${escapeHtml(o.preferredTime)}`
            }${o.notes ? ` — "${escapeHtml(o.notes)}"` : ""}</p>
          </div>
          <div style="display:flex;gap:8px">
            ${o.property ? `<button class="btn-soft" data-open-prop="${escapeHtml(o.property.id)}">View</button>` : ""}
            <button class="btn-danger-soft" data-remove-offer="${escapeHtml(o.id)}">Withdraw</button>
          </div>
        </div>
      `
      )
      .join("")}</div>`;

    $$("[data-remove-offer]", body).forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/offers/${btn.dataset.removeOffer}`, { method: "DELETE" });
          state.offers = state.offers.filter((o) => o.id !== btn.dataset.removeOffer);
          updateHeaderCounts();
          renderActivityTab();
          toast("Request withdrawn.");
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  } else {
    if (state.messages.length === 0) {
      body.innerHTML = `<p style="color:var(--text-muted)">No host or seller conversations yet.</p>`;
      return;
    }
    body.innerHTML = `<div class="activity-list">${state.messages
      .map(
        (m) => `
        <div class="activity-card">
          <div class="activity-info">
            <span class="status-chip">To ${escapeHtml(m.recipientName)}</span>
            <h4>${escapeHtml(m.property?.title || "Property inquiry")}</h4>
            <p><strong>You:</strong> ${escapeHtml(m.text)}</p>
            ${m.reply ? `<p style="margin-top:4px"><strong>${escapeHtml(m.recipientName)}:</strong> ${escapeHtml(m.reply)}</p>` : ""}
          </div>
          ${m.property ? `<button class="btn-soft" data-open-prop="${escapeHtml(m.property.id)}">Open</button>` : ""}
        </div>
      `
      )
      .join("")}</div>`;
  }

  $$("[data-open-prop]", body).forEach((btn) => {
    btn.addEventListener("click", () => {
      $("#activityModalBackdrop").classList.add("hidden");
      openPropertyDetail(btn.dataset.openProp);
    });
  });
}

/* ---------------- Filter & Search Wiring ---------------- */

function syncModeUI() {
  const isBuy = state.filters.mode === "buy";
  $("#rentDatesGroup").classList.toggle("hidden", isBuy);
  $("#rentDivider1").classList.toggle("hidden", isBuy);
  $("#rentCheckOutGroup").classList.toggle("hidden", isBuy);
  $("#buyBudgetGroup").classList.toggle("hidden", !isBuy);
}

function resetAllFilters() {
  state.filters = {
    q: "",
    mode: "all",
    category: "All",
    guests: 0,
    maxBudget: "",
    amenities: [],
    sort: "recommended",
    savedOnly: false
  };
  $("#searchQuery").value = "";
  $("#searchCheckIn").value = "";
  $("#searchCheckOut").value = "";
  $("#searchBudget").value = "";
  $("#guestCountDisplay").textContent = "Any";
  $("#sortSelect").value = "recommended";
  $$(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === "all"));
  $$(".cat-pill").forEach((b) => b.classList.toggle("active", b.dataset.cat === "All"));
  $$(".amenity-chip").forEach((b) => b.classList.remove("active"));
  $("#amenityBadge").classList.add("hidden");
  syncModeUI();
  fetchFilteredProperties();
}

function initEventListeners() {
  // Top mode switch (All / Rent / Buy)
  $$(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filters.mode = btn.dataset.mode;
      syncModeUI();
      fetchFilteredProperties();
    });
  });

  $("#brandReset").addEventListener("click", (e) => {
    e.preventDefault();
    resetAllFilters();
  });

  // Search form
  let searchTimer = null;
  $("#searchQuery").addEventListener("input", (e) => {
    state.filters.q = e.target.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(fetchFilteredProperties, 200);
  });

  $("#searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.filters.q = $("#searchQuery").value.trim();
    state.filters.maxBudget = $("#searchBudget").value;
    fetchFilteredProperties();
  });

  $("#searchBudget").addEventListener("change", (e) => {
    state.filters.maxBudget = e.target.value;
    fetchFilteredProperties();
  });

  // Guests stepper
  $("#guestMinus").addEventListener("click", () => {
    state.filters.guests = Math.max(0, state.filters.guests - 1);
    $("#guestCountDisplay").textContent = state.filters.guests === 0 ? "Any" : `${state.filters.guests}+`;
    fetchFilteredProperties();
  });
  $("#guestPlus").addEventListener("click", () => {
    state.filters.guests = Math.min(12, state.filters.guests + 1);
    $("#guestCountDisplay").textContent = `${state.filters.guests}+`;
    fetchFilteredProperties();
  });

  // Category pills
  $$(".cat-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      $$(".cat-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.filters.category = pill.dataset.cat;
      fetchFilteredProperties();
    });
  });

  // Amenities drawer & chips
  $("#btnToggleAmenities").addEventListener("click", () => {
    $("#amenityDrawer").classList.toggle("hidden");
  });

  $$(".amenity-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const a = chip.dataset.amenity;
      const idx = state.filters.amenities.indexOf(a);
      if (idx >= 0) state.filters.amenities.splice(idx, 1);
      else state.filters.amenities.push(a);
      chip.classList.toggle("active", idx === -1);
      const count = state.filters.amenities.length;
      $("#amenityBadge").textContent = String(count);
      $("#amenityBadge").classList.toggle("hidden", count === 0);
      fetchFilteredProperties();
    });
  });

  $("#btnClearFilters").addEventListener("click", resetAllFilters);

  // Sort & Map toggle
  $("#sortSelect").addEventListener("change", (e) => {
    state.filters.sort = e.target.value;
    fetchFilteredProperties();
  });

  $("#btnToggleMap").addEventListener("click", () => {
    state.showMap = !state.showMap;
    renderMap();
  });
  $("#btnCloseMap").addEventListener("click", () => {
    state.showMap = false;
    renderMap();
  });

  // Saved view toggle
  $("#btnSavedView").addEventListener("click", () => {
    state.filters.savedOnly = !state.filters.savedOnly;
    renderProperties();
    renderMap();
  });
  $("#btnExitSaved").addEventListener("click", () => {
    state.filters.savedOnly = false;
    renderProperties();
    renderMap();
  });

  // Modals: Detail
  $("#closeDetailModal").addEventListener("click", closeDetailModal);
  $("#detailModalBackdrop").addEventListener("click", (e) => {
    if (e.target === $("#detailModalBackdrop")) closeDetailModal();
  });

  // Modals: List Property
  $("#btnListProperty").addEventListener("click", () => openListModal());
  $("#closeListModal").addEventListener("click", () => $("#listModalBackdrop").classList.add("hidden"));
  $("#cancelListModal").addEventListener("click", () => $("#listModalBackdrop").classList.add("hidden"));
  $("#listModalBackdrop").addEventListener("click", (e) => {
    if (e.target === $("#listModalBackdrop")) $("#listModalBackdrop").classList.add("hidden");
  });
  $("#propMode").addEventListener("change", syncListingPriceFields);

  $("#propPhotoUpload").addEventListener("change", (e) => handleMediaUpload(e.target.files[0], "photo"));
  $("#propVideoUpload").addEventListener("change", (e) => handleMediaUpload(e.target.files[0], "video"));

  $("#propertyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = $("#editPropId").value;
    const mode = $("#propMode").value;
    const amenities = $$("#propAmenitiesGrid input:checked").map((c) => c.value);

    const payload = {
      title: $("#propTitle").value.trim(),
      location: $("#propLocation").value.trim(),
      mode,
      category: $("#propCategory").value,
      sqft: Number($("#propSqft").value || 1400),
      pricePerNight: mode !== "buy" ? Number($("#propRentPrice").value || 0) : null,
      salePrice: mode !== "rent" ? Number($("#propSalePrice").value || 0) : null,
      bedrooms: Number($("#propBeds").value || 2),
      bathrooms: Number($("#propBaths").value || 1),
      maxGuests: Number($("#propGuests").value || 4),
      amenities,
      description: $("#propDescription").value.trim(),
      ...(state.uploadedPhotoUrl ? { imageUrl: state.uploadedPhotoUrl } : {}),
      ...(state.uploadedVideoUrl ? { videoUrl: state.uploadedVideoUrl } : {})
    };

    try {
      if (editId) {
        await api(`/api/properties/${editId}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast("Listing updated.");
      } else {
        await api("/api/properties", { method: "POST", body: JSON.stringify(payload) });
        toast("Your property is now live.");
      }
      $("#listModalBackdrop").classList.add("hidden");
      await fetchFilteredProperties();
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Modals: Activity
  $("#btnActivityView").addEventListener("click", () => openActivityModal(state.activeActivityTab));
  $("#closeActivityModal").addEventListener("click", () => $("#activityModalBackdrop").classList.add("hidden"));
  $("#activityModalBackdrop").addEventListener("click", (e) => {
    if (e.target === $("#activityModalBackdrop")) $("#activityModalBackdrop").classList.add("hidden");
  });
  $$("#activityTabs .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => openActivityModal(btn.dataset.tab));
  });

  // Modals: Profile
  $("#btnProfile").addEventListener("click", () => {
    $("#profileName").value = state.user.name;
    $("#profileEmail").value = state.user.email;
    $("#profileBio").value = state.user.bio || "";
    $("#profileModalBackdrop").classList.remove("hidden");
  });
  $("#closeProfileModal").addEventListener("click", () => $("#profileModalBackdrop").classList.add("hidden"));
  $("#cancelProfileModal").addEventListener("click", () => $("#profileModalBackdrop").classList.add("hidden"));
  $("#profileModalBackdrop").addEventListener("click", (e) => {
    if (e.target === $("#profileModalBackdrop")) $("#profileModalBackdrop").classList.add("hidden");
  });
  $("#profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/user", {
        method: "POST",
        body: JSON.stringify({
          name: $("#profileName").value.trim(),
          email: $("#profileEmail").value.trim(),
          bio: $("#profileBio").value.trim()
        })
      });
      state.user = res.user;
      updateHeaderCounts();
      $("#profileModalBackdrop").classList.add("hidden");
      toast("Profile updated.");
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Footer quick links
  $("#footerRent").addEventListener("click", () => {
    $(`.mode-btn[data-mode="rent"]`).click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#footerBuy").addEventListener("click", () => {
    $(`.mode-btn[data-mode="buy"]`).click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#footerList").addEventListener("click", () => openListModal());

  // Escape closes any open modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDetailModal();
      $("#listModalBackdrop").classList.add("hidden");
      $("#activityModalBackdrop").classList.add("hidden");
      $("#profileModalBackdrop").classList.add("hidden");
    }
  });
}

// Boot
initHeroVideo();
initEventListeners();
loadInitialData();
