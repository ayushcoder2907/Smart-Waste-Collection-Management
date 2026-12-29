const STORAGE_KEY = "ecoroute_smart_waste_v1";
const USERS_KEY = "ecoroute_users_v1";
const SESSION_KEY = "ecoroute_session_v1";
const ALERT_THRESHOLD = 90;

const DEFAULT_USERS = [
  { name: "City Admin", email: "admin@ecoroute.city", password: "admin123", role: "Admin" },
  { name: "Rohan Mehta", email: "driver@ecoroute.city", password: "driver123", role: "Operator" }
];

const ZONES = ["North", "Central", "East", "South"];

const DEFAULT_DATA = {
  collectedToday: 14,
  bins: [
    { id: "BIN-101", location: "Greenwood Ave & 4th", zone: "North", type: "General", fill: 92, battery: 84, lastEmptied: "Yesterday, 6:40 PM", x: 145, y: 78 },
    { id: "BIN-102", location: "Maple Street Market", zone: "North", type: "Organic", fill: 74, battery: 91, lastEmptied: "Today, 7:15 AM", x: 245, y: 112 },
    { id: "BIN-103", location: "Hilltop Community Park", zone: "North", type: "Recyclable", fill: 38, battery: 78, lastEmptied: "Today, 8:05 AM", x: 110, y: 132 },
    { id: "BIN-104", location: "Civic Plaza Fountain", zone: "Central", type: "General", fill: 86, battery: 67, lastEmptied: "Yesterday, 5:20 PM", x: 325, y: 175 },
    { id: "BIN-105", location: "Central Metro Gate B", zone: "Central", type: "Recyclable", fill: 63, battery: 89, lastEmptied: "Today, 6:50 AM", x: 270, y: 205 },
    { id: "BIN-106", location: "Town Hall Annex", zone: "Central", type: "E-Waste", fill: 49, battery: 94, lastEmptied: "2 days ago", x: 375, y: 145 },
    { id: "BIN-107", location: "Harbor Tech Campus", zone: "East", type: "General", fill: 95, battery: 58, lastEmptied: "Yesterday, 4:10 PM", x: 520, y: 96 },
    { id: "BIN-108", location: "Sunrise Bakery Lane", zone: "East", type: "Organic", fill: 81, battery: 82, lastEmptied: "Yesterday, 7:00 PM", x: 470, y: 178 },
    { id: "BIN-109", location: "Eastside Library", zone: "East", type: "Recyclable", fill: 29, battery: 96, lastEmptied: "Today, 8:30 AM", x: 558, y: 215 },
    { id: "BIN-110", location: "Riverfront Promenade", zone: "South", type: "General", fill: 71, battery: 73, lastEmptied: "Yesterday, 6:10 PM", x: 185, y: 268 },
    { id: "BIN-111", location: "Oakridge Bus Terminal", zone: "South", type: "Organic", fill: 44, battery: 88, lastEmptied: "Today, 7:40 AM", x: 342, y: 282 },
    { id: "BIN-112", location: "South Mall Recycling Hub", zone: "South", type: "E-Waste", fill: 22, battery: 90, lastEmptied: "Today, 8:10 AM", x: 468, y: 276 }
  ],
  routes: [
    { id: "RT-01", zone: "North", vehicle: "EV-Truck 04", driver: "Rohan Mehta", window: "09:30 - 11:00 AM", binsCount: 3, status: "In Progress" },
    { id: "RT-02", zone: "Central", vehicle: "EV-Truck 02", driver: "Ananya Verma", window: "10:15 - 11:45 AM", binsCount: 3, status: "Scheduled" },
    { id: "RT-03", zone: "East", vehicle: "Compactor 07", driver: "Marcus Cole", window: "11:00 - 12:30 PM", binsCount: 3, status: "Scheduled" },
    { id: "RT-04", zone: "South", vehicle: "EV-Truck 05", driver: "Lina Patel", window: "06:30 - 08:15 AM", binsCount: 3, status: "Completed" }
  ],
  requests: [
    {
      id: "REQ-401",
      name: "David Nair",
      contact: "david.nair@example.com",
      zone: "East",
      binId: "BIN-107",
      issue: "Overflowing Bin",
      priority: "Urgent",
      notes: "Bin outside building C is completely full after the morning rush.",
      time: "Today, 9:05 AM"
    }
  ],
  alertLog: [
    { id: "ALT-1", binId: "BIN-107", location: "Harbor Tech Campus", fill: 95, time: "Today, 9:02 AM" },
    { id: "ALT-2", binId: "BIN-101", location: "Greenwood Ave & 4th", fill: 92, time: "Today, 8:48 AM" }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.bins)) return structuredClone(DEFAULT_DATA);
    if (!Array.isArray(parsed.alertLog)) parsed.alertLog = [];
    return parsed;
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

let state = loadState();
let activeStatusFilter = "all";
let activeRouteFilter = "all";
let selectedPinId = null;
let toastTimer = null;
let alertBannerDismissed = false;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getStatus(fill) {
  if (fill >= 80) return "critical";
  if (fill >= 60) return "warning";
  return "normal";
}

function getStatusLabel(fill) {
  if (fill >= 80) return "Critical";
  if (fill >= 60) return "Warning";
  return "Normal";
}

function getStatusColor(status) {
  if (status === "critical") return "#dc2626";
  if (status === "warning") return "#d97706";
  return "#15803d";
}

function showToast(message, isAlert = false) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.toggle("toast-alert", isAlert);
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), isAlert ? 4200 : 2800);
}

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(760, ctx.currentTime);
    osc.frequency.setValueAtTime(980, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function sendBrowserNotification(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    // Ignore notification errors in restricted contexts
  }
}

function getAlertBins() {
  return [...state.bins]
    .filter((b) => b.fill >= ALERT_THRESHOLD)
    .sort((a, b) => b.fill - a.fill);
}

function recordAlertForBin(bin) {
  const entry = {
    id: `ALT-${Date.now().toString(36).slice(-4).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`,
    binId: bin.id,
    location: bin.location,
    fill: bin.fill,
    time: `Today, ${formatNow()}`
  };
  state.alertLog.unshift(entry);
  state.alertLog = state.alertLog.slice(0, 20);
  alertBannerDismissed = false;
}

function handleCrossedAlerts(newlyAlerted) {
  if (!newlyAlerted.length) return false;
  newlyAlerted.forEach(recordAlertForBin);
  const summary =
    newlyAlerted.length === 1
      ? `ALERT: ${newlyAlerted[0].id} (${newlyAlerted[0].location}) reached ${newlyAlerted[0].fill}%!`
      : `ALERT: ${newlyAlerted.length} bins reached ${ALERT_THRESHOLD}%+ (${newlyAlerted.map((b) => `${b.id} ${b.fill}%`).join(", ")})`;
  showToast(summary, true);
  playAlertChime();
  sendBrowserNotification("EcoRoute 90% Fill Alert", summary);
  return true;
}

function collectBinsOverThreshold(threshold) {
  const targets = state.bins.filter((b) => b.fill >= threshold);
  if (!targets.length) {
    showToast(`No bins at ${threshold}% or higher right now.`);
    return;
  }
  targets.forEach((bin) => {
    bin.fill = Math.floor(Math.random() * 6) + 2;
    bin.lastEmptied = `Today, ${formatNow()}`;
  });
  state.collectedToday += targets.length;
  saveState();
  renderAll();
  showToast(`Collected ${targets.length} bins (${threshold}%+).`);
}

function formatNow() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function switchTab(tabName) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
}

function markBinCollected(binId) {
  const bin = state.bins.find((b) => b.id === binId);
  if (!bin) return;
  bin.fill = Math.floor(Math.random() * 6) + 2;
  bin.lastEmptied = `Today, ${formatNow()}`;
  state.collectedToday += 1;
  saveState();
  renderAll();
  showToast(`${bin.id} marked collected and reset to ${bin.fill}%.`);
}

function renderAlerts() {
  const alertBins = getAlertBins();
  const badge = document.getElementById("alertBadge");
  const bellBtn = document.getElementById("alertBellBtn");
  const banner = document.getElementById("alertBanner");
  const bannerTitle = document.getElementById("alertBannerTitle");
  const bannerText = document.getElementById("alertBannerText");
  const popoverSub = document.getElementById("popoverSubtitle");
  const activeList = document.getElementById("activeAlertsList");
  const logList = document.getElementById("alertLogList");
  const notifyBtn = document.getElementById("enableNotifyBtn");

  if (!badge || !banner) return;

  badge.textContent = alertBins.length;
  badge.classList.toggle("hidden", alertBins.length === 0);
  bellBtn.classList.toggle("has-alerts", alertBins.length > 0);
  popoverSub.textContent = `${alertBins.length} active`;

  if (!alertBins.length || alertBannerDismissed) {
    banner.classList.add("hidden");
  } else {
    banner.classList.remove("hidden");
    bannerTitle.textContent =
      alertBins.length === 1
        ? `Overflow Alert: 1 bin reached ${ALERT_THRESHOLD}%+ capacity`
        : `Overflow Alert: ${alertBins.length} bins reached ${ALERT_THRESHOLD}%+ capacity`;
    bannerText.textContent = alertBins
      .map((b) => `${b.id} (${b.location} — ${b.fill}%)`)
      .join(" • ");
  }

  if (!alertBins.length) {
    activeList.innerHTML = `<div class="alert-empty">No bins are at ${ALERT_THRESHOLD}% or higher.</div>`;
  } else {
    activeList.innerHTML = alertBins
      .map(
        (b) => `
        <div class="alert-item">
          <div>
            <strong>${escapeHtml(b.id)} &bull; ${b.fill}%</strong>
            <span class="muted small">${escapeHtml(b.location)} (${escapeHtml(b.zone)})</span>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-alert-collect="${b.id}">Collect</button>
        </div>
      `
      )
      .join("");
    activeList.querySelectorAll("[data-alert-collect]").forEach((btn) => {
      btn.addEventListener("click", () => markBinCollected(btn.dataset.alertCollect));
    });
  }

  if (!state.alertLog.length) {
    logList.innerHTML = `<div class="alert-empty">No alert history recorded yet.</div>`;
  } else {
    logList.innerHTML = state.alertLog
      .map(
        (entry) => `
        <div class="alert-log-item">
          <strong>${escapeHtml(entry.binId)} hit ${entry.fill}%</strong> &mdash; ${escapeHtml(entry.location)}
          <div class="muted small">${escapeHtml(entry.time)}</div>
        </div>
      `
      )
      .join("");
  }

  if (!("Notification" in window)) {
    notifyBtn.textContent = "Unsupported";
    notifyBtn.disabled = true;
  } else if (Notification.permission === "granted") {
    notifyBtn.textContent = "Alerts On";
    notifyBtn.disabled = true;
  } else if (Notification.permission === "denied") {
    notifyBtn.textContent = "Blocked";
    notifyBtn.disabled = true;
  } else {
    notifyBtn.textContent = "Browser Alerts";
    notifyBtn.disabled = false;
  }
}

function renderKPIs() {
  const total = state.bins.length;
  const critical = state.bins.filter((b) => b.fill >= 80).length;
  const avg = total
    ? Math.round(state.bins.reduce((sum, b) => sum + b.fill, 0) / total)
    : 0;
  const zones = new Set(state.bins.map((b) => b.zone)).size;

  document.getElementById("kpiTotalBins").textContent = total;
  document.getElementById("kpiZonesCount").textContent = `Across ${zones} zones`;
  document.getElementById("kpiCriticalBins").textContent = critical;
  document.getElementById("kpiCollectedToday").textContent = state.collectedToday;
  document.getElementById("kpiAvgFill").textContent = `${avg}%`;
  document.getElementById("lastUpdatedLabel").textContent = `Updated ${formatNow()}`;
}

function renderZoneMap() {
  const svg = document.getElementById("zoneMap");
  const zonesGrid = `
    <rect x="0" y="0" width="640" height="340" fill="#eef4ed" />
    <!-- Subtle zone tints -->
    <rect x="0" y="0" width="290" height="150" fill="#e8f2e7" />
    <rect x="430" y="0" width="210" height="238" fill="#ebf3eb" />
    <rect x="235" y="108" width="185" height="122" rx="14" fill="#e3ede8" opacity="0.7" />
    <!-- Roads -->
    <path d="M0 165 H640 M310 0 V340 M155 0 L155 340 M470 0 L470 340" stroke="#ffffff" stroke-width="10" />
    <path d="M0 165 H640 M310 0 V340 M155 0 L155 340 M470 0 L470 340" stroke="#d5dfd3" stroke-width="1" stroke-dasharray="6 6" />
    <!-- River curve in South -->
    <path d="M0 308 Q180 285 320 315 T640 302 L640 340 L0 340 Z" fill="#cfe9f5" />
    <!-- Park patches -->
    <rect x="42" y="42" width="84" height="58" rx="14" fill="#d3e9d2" />
    <rect x="498" y="160" width="96" height="58" rx="14" fill="#d3e9d2" />
    <!-- Zone labels -->
    <text x="16" y="25" fill="#445d4b" font-size="11" font-weight="700" letter-spacing="1.2">NORTH ZONE</text>
    <text x="444" y="25" fill="#445d4b" font-size="11" font-weight="700" letter-spacing="1.2">EAST ZONE</text>
    <text x="248" y="126" fill="#445d4b" font-size="11" font-weight="700" letter-spacing="1.2">CENTRAL</text>
    <text x="16" y="246" fill="#445d4b" font-size="11" font-weight="700" letter-spacing="1.2">SOUTH ZONE</text>
  `;

  const pins = state.bins
    .map((bin) => {
      const status = getStatus(bin.fill);
      const color = getStatusColor(status);
      const isSelected = selectedPinId === bin.id;
      const isAlert90 = bin.fill >= ALERT_THRESHOLD;
      return `
        <g class="map-pin" data-bin-id="${bin.id}" transform="translate(${bin.x}, ${bin.y})">
          ${isAlert90 ? `<circle class="map-alert-ring" r="12" fill="none" stroke="${color}" stroke-width="2.5" />` : ""}
          ${isSelected ? `<circle r="19" fill="${color}" opacity="0.22" />` : ""}
          <circle r="12" fill="${color}" stroke="#ffffff" stroke-width="2.5" />
          <text y="3.5" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${bin.fill}</text>
        </g>
      `;
    })
    .join("");

  svg.innerHTML = zonesGrid + pins;

  svg.querySelectorAll(".map-pin").forEach((pin) => {
    pin.addEventListener("click", () => {
      selectedPinId = pin.dataset.binId;
      renderZoneMap();
      renderMapInspector();
    });
  });

  renderMapInspector();
}

function renderMapInspector() {
  const inspector = document.getElementById("mapInspector");
  const bin = state.bins.find((b) => b.id === selectedPinId);
  if (!bin) {
    inspector.classList.add("hidden");
    return;
  }
  const status = getStatus(bin.fill);
  inspector.classList.remove("hidden");
  inspector.innerHTML = `
    <div class="inspector-top">
      <div>
        <div class="bin-id">${escapeHtml(bin.id)} &bull; ${escapeHtml(bin.zone)}</div>
        <strong>${escapeHtml(bin.location)}</strong>
      </div>
      <button type="button" class="icon-btn" id="closeInspector" aria-label="Close inspector">&times;</button>
    </div>
    <div>Fill: <strong>${bin.fill}%</strong> <span class="tag tag-${status}">${getStatusLabel(bin.fill)}</span></div>
    <div class="muted small">Type: ${escapeHtml(bin.type)} &bull; Battery: ${bin.battery}%</div>
    <div class="inspector-actions">
      <button type="button" class="btn btn-primary btn-sm" id="inspectorCollect">Mark Collected</button>
    </div>
  `;

  document.getElementById("closeInspector").addEventListener("click", () => {
    selectedPinId = null;
    renderZoneMap();
  });
  document.getElementById("inspectorCollect").addEventListener("click", () => {
    markBinCollected(bin.id);
  });
}

function renderZoneChart() {
  const chart = document.getElementById("zoneChart");
  chart.innerHTML = ZONES.map((zone) => {
    const zoneBins = state.bins.filter((b) => b.zone === zone);
    const avg = zoneBins.length
      ? Math.round(zoneBins.reduce((s, b) => s + b.fill, 0) / zoneBins.length)
      : 0;
    const status = getStatus(avg);
    return `
      <div class="bar-row">
        <strong>${zone}</strong>
        <div class="bar-track">
          <div class="bar-fill" style="width:${avg}%; background:${getStatusColor(status)};"></div>
        </div>
        <span class="bar-value">${avg}%</span>
      </div>
    `;
  }).join("");

  const types = ["General", "Recyclable", "Organic", "E-Waste"];
  document.getElementById("typeBreakdown").innerHTML = types
    .map((type) => {
      const count = state.bins.filter((b) => b.type === type).length;
      return `<div class="type-box"><span>${type}</span><strong>${count}</strong></div>`;
    })
    .join("");
}

function createBinCard(bin) {
  const status = getStatus(bin.fill);
  const color = getStatusColor(status);
  const isAlert90 = bin.fill >= ALERT_THRESHOLD;
  return `
    <article class="card bin-card${isAlert90 ? " is-alert90" : ""}">
      <div class="bin-head">
        <div>
          <span class="bin-id">${escapeHtml(bin.id)}</span>
          <div class="bin-location">${escapeHtml(bin.location)}</div>
        </div>
        <span class="tag ${isAlert90 ? "tag-alert90" : `tag-${status}`}">${isAlert90 ? "ALERT ≥90%" : getStatusLabel(bin.fill)}</span>
      </div>
      <div class="bin-meta">
        <span class="tag tag-neutral">${escapeHtml(bin.zone)} Zone</span>
        <span class="tag tag-info">${escapeHtml(bin.type)}</span>
        <span class="tag tag-neutral">Bat ${bin.battery}%</span>
      </div>
      <div class="fill-meter">
        <div class="fill-label">
          <span>Fill Level</span>
          <span>${bin.fill}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${bin.fill}%; background:${color};"></div>
        </div>
      </div>
      <div class="bin-footer">
        <span>Last: ${escapeHtml(bin.lastEmptied)}</span>
        <button class="btn btn-outline btn-sm" data-collect-id="${bin.id}" type="button">Mark Collected</button>
      </div>
    </article>
  `;
}

function bindCollectButtons(container) {
  container.querySelectorAll("[data-collect-id]").forEach((btn) => {
    btn.addEventListener("click", () => markBinCollected(btn.dataset.collectId));
  });
}

function renderPriorityList() {
  const container = document.getElementById("priorityList");
  const urgent = [...state.bins]
    .filter((b) => b.fill >= 70)
    .sort((a, b) => b.fill - a.fill);

  if (!urgent.length) {
    container.innerHTML = `<div class="empty-state">All bins are under 70% capacity. Great work!</div>`;
    return;
  }
  container.innerHTML = urgent.map(createBinCard).join("");
  bindCollectButtons(container);
}

function renderBinsDirectory() {
  const search = document.getElementById("binSearch").value.trim().toLowerCase();
  const zone = document.getElementById("zoneFilter").value;
  const type = document.getElementById("typeFilter").value;

  const filtered = state.bins
    .filter((b) => {
      if (zone !== "all" && b.zone !== zone) return false;
      if (type !== "all" && b.type !== type) return false;
      if (activeStatusFilter === "alert90" && b.fill < ALERT_THRESHOLD) return false;
      if (activeStatusFilter !== "all" && activeStatusFilter !== "alert90" && getStatus(b.fill) !== activeStatusFilter) return false;
      if (search && !`${b.id} ${b.location} ${b.zone}`.toLowerCase().includes(search)) return false;
      return true;
    })
    .sort((a, b) => b.fill - a.fill);

  const grid = document.getElementById("binsGrid");
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">No smart bins match your current filters.</div>`;
    return;
  }
  grid.innerHTML = filtered.map(createBinCard).join("");
  bindCollectButtons(grid);

  document.getElementById("binIdSuggestions").innerHTML = state.bins
    .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.location)}</option>`)
    .join("");
}

function renderSchedule() {
  const body = document.getElementById("scheduleBody");
  const routes = state.routes.filter((r) => activeRouteFilter === "all" || r.status === activeRouteFilter);

  if (!routes.length) {
    body.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#5a6d5f; padding:24px;">No routes in this status.</td></tr>`;
    return;
  }

  body.innerHTML = routes
    .map((route) => {
      const badgeClass =
        route.status === "Completed"
          ? "tag-normal"
          : route.status === "In Progress"
          ? "tag-warning"
          : "tag-info";
      const actionLabel =
        route.status === "Scheduled"
          ? "Start Route"
          : route.status === "In Progress"
          ? "Complete"
          : "Reopen";
      const binCount = state.bins.filter((b) => b.zone === route.zone).length;
      return `
        <tr>
          <td><strong>${escapeHtml(route.id)}</strong></td>
          <td>${escapeHtml(route.zone)}</td>
          <td>${escapeHtml(route.vehicle)}</td>
          <td>${escapeHtml(route.driver)}</td>
          <td>${escapeHtml(route.window)}</td>
          <td>${binCount}</td>
          <td><span class="tag ${badgeClass}">${escapeHtml(route.status)}</span></td>
          <td><button class="btn btn-outline btn-sm" data-route-id="${route.id}" type="button">${actionLabel}</button></td>
        </tr>
      `;
    })
    .join("");

  body.querySelectorAll("[data-route-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const route = state.routes.find((r) => r.id === btn.dataset.routeId);
      if (!route) return;
      if (route.status === "Scheduled") {
        route.status = "In Progress";
        showToast(`${route.id} is now in progress.`);
      } else if (route.status === "In Progress") {
        route.status = "Completed";
        const zoneBins = state.bins.filter((b) => b.zone === route.zone && b.fill >= 60);
        zoneBins.forEach((b) => {
          b.fill = Math.floor(Math.random() * 8) + 3;
          b.lastEmptied = `Today, ${formatNow()}`;
          state.collectedToday += 1;
        });
        showToast(`${route.id} completed! Cleared ${zoneBins.length} busy bins in ${route.zone}.`);
      } else {
        route.status = "Scheduled";
        showToast(`${route.id} reopened.`);
      }
      saveState();
      renderAll();
    });
  });
}

function renderRequests() {
  const list = document.getElementById("requestsList");
  document.getElementById("requestCount").textContent = state.requests.length;

  if (!state.requests.length) {
    list.innerHTML = `<div class="empty-state">No service requests submitted yet.</div>`;
    return;
  }

  list.innerHTML = state.requests
    .map((req) => {
      const pClass =
        req.priority === "Urgent"
          ? "tag-critical"
          : req.priority === "High"
          ? "tag-warning"
          : "tag-normal";
      return `
        <div class="request-item">
          <div class="request-top">
            <strong>${escapeHtml(req.issue)}</strong>
            <span class="tag ${pClass}">${escapeHtml(req.priority)}</span>
          </div>
          <div class="muted small">
            ${escapeHtml(req.id)} &bull; ${escapeHtml(req.zone)} Zone
            ${req.binId ? `&bull; ${escapeHtml(req.binId)}` : ""}
          </div>
          <p style="margin:6px 0;">${escapeHtml(req.notes)}</p>
          <div class="muted small">By ${escapeHtml(req.name)} &bull; ${escapeHtml(req.time)}</div>
        </div>
      `;
    })
    .join("");
}

function renderAll() {
  renderKPIs();
  renderAlerts();
  renderZoneMap();
  renderZoneChart();
  renderPriorityList();
  renderBinsDirectory();
  renderSchedule();
  renderRequests();
}

function initEvents() {
  // Navigation tabs
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.goto));
  });

  // Simulate sensor ping
  document.getElementById("simulateBtn").addEventListener("click", () => {
    const newlyAlerted = [];
    state.bins.forEach((bin) => {
      const prev = bin.fill;
      const delta = Math.floor(Math.random() * 14) - 2;
      bin.fill = Math.max(0, Math.min(100, bin.fill + delta));
      if (prev < ALERT_THRESHOLD && bin.fill >= ALERT_THRESHOLD) {
        newlyAlerted.push(bin);
      }
    });
    const alerted = handleCrossedAlerts(newlyAlerted);
    saveState();
    renderAll();
    if (!alerted) {
      showToast("Sensor ping received — bin fill levels updated.");
    }
  });

  // Alert bell popover & banner controls
  const alertBellBtn = document.getElementById("alertBellBtn");
  const alertPopover = document.getElementById("alertPopover");
  const togglePopover = (open) => {
    const shouldOpen = open !== undefined ? open : alertPopover.classList.contains("hidden");
    alertPopover.classList.toggle("hidden", !shouldOpen);
    alertBellBtn.setAttribute("aria-expanded", String(shouldOpen));
  };

  alertBellBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    togglePopover();
  });
  document.addEventListener("click", (e) => {
    if (!alertPopover.classList.contains("hidden") && !alertPopover.contains(e.target) && !alertBellBtn.contains(e.target)) {
      togglePopover(false);
    }
  });
  document.getElementById("bannerViewBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    togglePopover(true);
  });
  document.getElementById("bannerCollectBtn").addEventListener("click", () => {
    collectBinsOverThreshold(ALERT_THRESHOLD);
  });
  document.getElementById("bannerDismissBtn").addEventListener("click", () => {
    alertBannerDismissed = true;
    renderAlerts();
  });
  document.getElementById("clearAlertLogBtn").addEventListener("click", () => {
    state.alertLog = [];
    saveState();
    renderAlerts();
  });
  document.getElementById("enableNotifyBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      showToast("Browser notifications enabled for 90%+ alerts.");
    }
    renderAlerts();
  });

  // Reset demo data
  document.getElementById("resetDataBtn").addEventListener("click", () => {
    state = structuredClone(DEFAULT_DATA);
    selectedPinId = null;
    alertBannerDismissed = false;
    saveState();
    renderAll();
    showToast("Demo data restored.");
  });

  // Filters
  document.getElementById("binSearch").addEventListener("input", renderBinsDirectory);
  document.getElementById("zoneFilter").addEventListener("change", renderBinsDirectory);
  document.getElementById("typeFilter").addEventListener("change", renderBinsDirectory);

  document.querySelectorAll(".filter-pills .pill:not(.route-pill)").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".filter-pills .pill:not(.route-pill)").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeStatusFilter = pill.dataset.status;
      renderBinsDirectory();
    });
  });

  document.querySelectorAll(".route-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".route-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeRouteFilter = pill.dataset.routeStatus;
      renderSchedule();
    });
  });

  // Collect all critical
  document.getElementById("collectAllCriticalBtn").addEventListener("click", () => {
    collectBinsOverThreshold(80);
  });

  // Report form
  document.getElementById("reportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const binId = document.getElementById("reqBinId").value.trim().toUpperCase();
    const priority = document.getElementById("reqPriority").value;
    const issue = document.getElementById("reqIssue").value;
    const newReq = {
      id: `REQ-${401 + state.requests.length}`,
      name: document.getElementById("reqName").value.trim(),
      contact: document.getElementById("reqContact").value.trim(),
      zone: document.getElementById("reqZone").value,
      binId,
      issue,
      priority,
      notes: document.getElementById("reqNotes").value.trim(),
      time: `Today, ${formatNow()}`
    };

    // If user reports overflowing existing bin, bump its level so it reflects in overview
    const newlyAlerted = [];
    if (binId && issue === "Overflowing Bin") {
      const target = state.bins.find((b) => b.id === binId);
      if (target) {
        const prev = target.fill;
        target.fill = Math.max(target.fill, 92);
        if (prev < ALERT_THRESHOLD && target.fill >= ALERT_THRESHOLD) {
          newlyAlerted.push(target);
        }
      }
    }

    state.requests.unshift(newReq);
    const alerted = handleCrossedAlerts(newlyAlerted);
    saveState();
    e.target.reset();
    renderAll();
    if (!alerted) {
      showToast(`Request ${newReq.id} submitted.`);
    }
  });

  // Add Bin Modal
  const modal = document.getElementById("addBinModal");
  const openModal = () => modal.classList.remove("hidden");
  const closeModal = () => modal.classList.add("hidden");

  document.getElementById("openAddBinBtn").addEventListener("click", openModal);
  modal.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", closeModal);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!alertPopover.classList.contains("hidden")) togglePopover(false);
      if (!modal.classList.contains("hidden")) closeModal();
      if (selectedPinId) {
        selectedPinId = null;
        renderZoneMap();
      }
    }
  });

  document.getElementById("addBinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const zone = document.getElementById("newBinZone").value;
    const zoneCoords = {
      North: { x: 80 + Math.random() * 190, y: 50 + Math.random() * 90 },
      Central: { x: 240 + Math.random() * 160, y: 120 + Math.random() * 95 },
      East: { x: 460 + Math.random() * 130, y: 65 + Math.random() * 145 },
      South: { x: 100 + Math.random() * 380, y: 230 + Math.random() * 55 }
    };
    const nextNum = 101 + state.bins.length;
    const newBin = {
      id: `BIN-${nextNum}`,
      location: document.getElementById("newBinLocation").value.trim(),
      zone,
      type: document.getElementById("newBinType").value,
      fill: Math.max(0, Math.min(100, Number(document.getElementById("newBinFill").value))),
      battery: 100,
      lastEmptied: "Just installed",
      x: Math.round(zoneCoords[zone].x),
      y: Math.round(zoneCoords[zone].y)
    };
    state.bins.push(newBin);
    const alerted = newBin.fill >= ALERT_THRESHOLD ? handleCrossedAlerts([newBin]) : false;
    saveState();
    e.target.reset();
    document.getElementById("newBinFill").value = 35;
    closeModal();
    renderAll();
    if (!alerted) {
      showToast(`${newBin.id} added in ${zone} Zone.`);
    }
  });
}

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return structuredClone(DEFAULT_USERS);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : structuredClone(DEFAULT_USERS);
  } catch {
    return structuredClone(DEFAULT_USERS);
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setSession(user, remember = true) {
  const payload = JSON.stringify({ name: user.name, email: user.email, role: user.role });
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  if (remember) {
    localStorage.setItem(SESSION_KEY, payload);
  } else {
    sessionStorage.setItem(SESSION_KEY, payload);
  }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

let users = loadUsers();
let currentUser = getSession();

function showAuthError(message) {
  const box = document.getElementById("authError");
  if (!message) {
    box.classList.add("hidden");
    box.textContent = "";
    return;
  }
  box.textContent = message;
  box.classList.remove("hidden");
}

function setAuthMode(mode) {
  const isLogin = mode === "login";
  document.getElementById("loginTabBtn").classList.toggle("active", isLogin);
  document.getElementById("loginTabBtn").setAttribute("aria-selected", String(isLogin));
  document.getElementById("signupTabBtn").classList.toggle("active", !isLogin);
  document.getElementById("signupTabBtn").setAttribute("aria-selected", String(!isLogin));
  document.getElementById("loginForm").classList.toggle("hidden", !isLogin);
  document.getElementById("signupForm").classList.toggle("hidden", isLogin);
  showAuthError("");
}

function updateAuthUI() {
  const authView = document.getElementById("authView");
  const appShell = document.getElementById("appShell");

  if (!currentUser) {
    authView.classList.remove("hidden");
    appShell.classList.add("hidden");
    return;
  }

  authView.classList.add("hidden");
  appShell.classList.remove("hidden");
  document.getElementById("userNameLabel").textContent = currentUser.name;
  document.getElementById("userRoleLabel").textContent = currentUser.role;
  document.getElementById("userAvatar").textContent = (currentUser.name || "U").trim().charAt(0).toUpperCase();
  renderAll();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function initAuthEvents() {
  document.getElementById("loginTabBtn").addEventListener("click", () => setAuthMode("login"));
  document.getElementById("signupTabBtn").addEventListener("click", () => setAuthMode("signup"));

  document.querySelectorAll(".toggle-password").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });

  document.getElementById("fillDemoAdmin").addEventListener("click", () => {
    document.getElementById("loginEmail").value = "admin@ecoroute.city";
    document.getElementById("loginPassword").value = "admin123";
    showAuthError("");
  });

  document.querySelectorAll(".demo-cred-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("loginEmail").value = btn.dataset.demoEmail;
      document.getElementById("loginPassword").value = btn.dataset.demoPass;
      showAuthError("");
    });
  });

  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;
    const remember = document.getElementById("rememberMe").checked;

    if (!email || !password) {
      showAuthError("Please enter both your email address and password.");
      return;
    }

    if (!isValidEmail(email)) {
      showAuthError("Please enter a valid email address (for example: admin@ecoroute.city).");
      return;
    }

    const match = users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!match) {
      showAuthError("Invalid email or password. Use admin@ecoroute.city / admin123 or click a demo account below.");
      return;
    }

    currentUser = { name: match.name, email: match.email, role: match.role };
    setSession(currentUser, remember);
    showAuthError("");
    e.target.reset();
    document.getElementById("rememberMe").checked = remember;
    updateAuthUI();
    showToast(`Welcome back, ${currentUser.name}!`);
  });

  document.getElementById("signupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const role = document.getElementById("signupRole").value;
    const password = document.getElementById("signupPassword").value;

    if (!name) {
      showAuthError("Please enter your full name.");
      return;
    }

    if (!isValidEmail(email)) {
      showAuthError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      showAuthError("Password must be at least 6 characters long.");
      return;
    }

    if (users.some((u) => u.email.toLowerCase() === email)) {
      showAuthError("An account with this email already exists. Please sign in instead.");
      return;
    }

    const newUser = { name, email, password, role };
    users.push(newUser);
    saveUsers(users);
    currentUser = { name, email, role };
    setSession(currentUser, true);
    showAuthError("");
    e.target.reset();
    setAuthMode("login");
    updateAuthUI();
    showToast(`Account created! Signed in as ${name}.`);
  });

  document.getElementById("logoutBtn").addEventListener("click", () => {
    clearSession();
    currentUser = null;
    selectedPinId = null;
    setAuthMode("login");
    updateAuthUI();
    showToast("You have been logged out.");
  });
}

initAuthEvents();
initEvents();
updateAuthUI();
