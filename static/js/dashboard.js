// ── Clock ──────────────────────────────────────────────────────
function updateClock() {
  const el = document.getElementById("clock");
  if (!el) return;
  const now = new Date();
  el.textContent = now.toISOString().replace("T", " ").slice(0, 19);
}
setInterval(updateClock, 1000);
updateClock();


// ── Latency quality label ──────────────────────────────────────
// Converts a raw millisecond number into a human-readable tier.
// Thresholds are typical for consumer broadband; adjust as needed.
function latencyQuality(ms) {
  if (ms === null) return { label: "—",         cls: "quality-unknown" };
  if (ms < 20)    return { label: "Excellent",  cls: "quality-excellent" };
  if (ms < 50)    return { label: "Good",       cls: "quality-good" };
  if (ms < 100)   return { label: "Fair",       cls: "quality-fair" };
  return               { label: "Poor",       cls: "quality-poor" };
}


// ── Render ping results into the table ─────────────────────────
function renderPing(data) {
  const tbody = document.getElementById("ping-tbody");
  if (!tbody) return;

  tbody.innerHTML = data.results.map(r => {
    const statusCls   = r.status === "up" ? "status-up" : "status-down";
    const statusLabel = r.status === "up" ? "Online"    : "Offline";
    const latency     = r.latency_ms !== null ? `${r.latency_ms} ms` : "—";
    const q           = latencyQuality(r.status === "up" ? r.latency_ms : null);

    return `
      <tr>
        <td>${r.host}</td>
        <td><span class="status-badge ${statusCls}">${statusLabel}</span></td>
        <td style="font-variant-numeric:tabular-nums">${latency}</td>
        <td><span class="${q.cls}">${q.label}</span></td>
      </tr>`;
  }).join("");

  // Update the three summary cards at the top of the page
  document.getElementById("hosts-up").textContent    = data.hosts_up;
  document.getElementById("hosts-down").textContent  = data.hosts_down;
  document.getElementById("avg-latency").textContent =
    data.avg_latency !== null ? `${data.avg_latency} ms` : "— ms";

  // Show when data was last refreshed
  const updated = document.getElementById("ping-updated");
  if (updated) {
    const t = new Date();
    updated.textContent = `Updated ${t.getHours().toString().padStart(2,"0")}:${t.getMinutes().toString().padStart(2,"0")}:${t.getSeconds().toString().padStart(2,"0")}`;
  }

  // Feed the new readings into the latency chart
  updateChart(data);
}


// ── Fetch /api/ping and render ─────────────────────────────────
// fetch() is a browser API that sends an HTTP request without reloading
// the page. .then() runs when the response arrives (async / promise chain).
function fetchPing() {
  fetch("/api/ping")
    .then(response => response.json())   // parse the JSON body
    .then(data => renderPing(data))      // hand the object to the renderer
    .catch(err => console.error("Ping fetch failed:", err));
}

// Run immediately on page load, then every 10 seconds
fetchPing();
setInterval(fetchPing, 10000);


// ── Render network interfaces into the table ───────────────────
function renderInterfaces(data) {
  const tbody = document.getElementById("iface-tbody");
  if (!tbody) return;

  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="loading-cell">No interfaces found.</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(iface => {
    // Show "192.168.1.5/24" if we have an IP, otherwise a dash
    const ipDisplay  = iface.ip ? `${iface.ip}${iface.cidr || ""}` : "—";
    const macDisplay = iface.mac || "—";
    const statusCls  = iface.status === "up" ? "status-up" : "status-down";
    const statusText = iface.status === "up" ? "Up" : "Down";

    return `
      <tr>
        <td class="iface-name">${iface.name}</td>
        <td>${ipDisplay}</td>
        <td class="mac-addr">${macDisplay}</td>
        <td><span class="status-badge ${statusCls}">${statusText}</span></td>
      </tr>`;
  }).join("");
}

// ── Fetch /api/interfaces and render ──────────────────────────
// Interfaces change rarely (only when you connect/disconnect from Wi-Fi)
// so we poll every 30 seconds instead of every 10.
function fetchInterfaces() {
  fetch("/api/interfaces")
    .then(response => response.json())
    .then(data => renderInterfaces(data))
    .catch(err => console.error("Interfaces fetch failed:", err));
}

fetchInterfaces();
setInterval(fetchInterfaces, 30000);


// ── Port scanner ───────────────────────────────────────────────

const scanForm  = document.getElementById("scan-form");
const scanBtn   = document.getElementById("scan-btn");
const scanBadge = document.getElementById("scan-badge");

function setScanState(state) {
  // Centralise all badge / button state changes in one place
  const states = {
    ready:    { text: "Ready",     cls: "badge-ready",    btnText: "Scan",        disabled: false },
    scanning: { text: "Scanning…", cls: "badge-scanning", btnText: "Scanning…",   disabled: true  },
    done:     { text: "Done",      cls: "live",           btnText: "Scan Again",  disabled: false },
    error:    { text: "Error",     cls: "badge-error",    btnText: "Retry",       disabled: false },
  };
  const s = states[state];
  scanBadge.className = `badge ${s.cls}`;
  scanBadge.textContent = s.text;
  scanBtn.textContent = s.btnText;
  scanBtn.disabled = s.disabled;
}

function renderScan(data) {
  if (data.error) {
    setScanState("error");
    const errEl = document.getElementById("scan-error");
    errEl.textContent = data.error;
    errEl.classList.remove("hidden");
    return;
  }

  setScanState("done");
  document.getElementById("scan-error").classList.add("hidden");

  // Update the summary card at the top of the page
  document.getElementById("open-ports").textContent = data.open_count;

  // Meta line: "localhost (127.0.0.1) — 3 open ports — scanned in 512 ms"
  const portWord = data.open_count === 1 ? "port" : "ports";
  document.getElementById("scan-meta").textContent =
    `${data.host} (${data.resolved_ip}) — ${data.open_count} open ${portWord} — scanned in ${data.scan_time_ms} ms`;

  const tbody = document.getElementById("scan-tbody");
  tbody.innerHTML = data.results.map(r => {
    const isOpen    = r.status === "open";
    const rowCls    = isOpen ? "row-open" : "row-closed";
    const badgeCls  = isOpen ? "status-up" : "";
    const badgeText = isOpen ? "Open" : "Closed";

    // Only wrap in a badge for open ports so the table isn't too noisy
    const statusCell = isOpen
      ? `<span class="status-badge ${badgeCls}">${badgeText}</span>`
      : badgeText;

    return `
      <tr class="${rowCls}">
        <td style="font-variant-numeric:tabular-nums;font-weight:600">${r.port}</td>
        <td>${r.service}</td>
        <td>${statusCell}</td>
      </tr>`;
  }).join("");

  document.getElementById("scan-results").classList.remove("hidden");
}

scanForm.addEventListener("submit", function (e) {
  e.preventDefault();  // stop the browser from reloading the page

  const host = document.getElementById("scan-host").value.trim();
  if (!host) return;

  setScanState("scanning");
  document.getElementById("scan-results").classList.add("hidden");
  document.getElementById("scan-error").classList.add("hidden");

  // fetch() with method POST — we send JSON in the request body
  fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ host }),
  })
    .then(response => response.json())
    .then(data => renderScan(data))
    .catch(err => {
      setScanState("error");
      console.error("Scan failed:", err);
    });
});


// ── Latency history chart ──────────────────────────────────────
//
// How it works:
//   1. chartLabels  — a rolling array of HH:MM:SS timestamps (X axis)
//   2. latencyHistory — maps each host to its rolling array of ms values
//   3. Every time fetchPing() gets new data it calls updateChart(data),
//      which pushes a new point onto every host's array and redraws.
//   4. Once we have MAX_POINTS entries, the oldest is shifted off the front,
//      so the chart always shows the last 20 readings (~3 minutes).

const MAX_POINTS     = 20;
const chartLabels    = [];
const latencyHistory = {};

// One colour per host — matches the CSS accent palette
const HOST_COLORS = {
  "8.8.8.8":    "#6366f1",   // indigo
  "1.1.1.1":    "#06b6d4",   // cyan
  "google.com": "#22c55e",   // green
  "localhost":  "#f59e0b",   // amber
};
const FALLBACK_COLOR = "#94a3b8";

// Apply dark-theme defaults to every chart on the page
Chart.defaults.color       = "#64748b";   // axis labels / legend text
Chart.defaults.borderColor = "#2a2d3e";   // grid lines

const latencyChart = new Chart(
  document.getElementById("latency-chart").getContext("2d"),
  {
    type: "line",
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,  // lets CSS control the height
      animation: { duration: 300 },
      interaction: { mode: "index", intersect: false },  // tooltip shows all lines at once
      plugins: {
        legend: {
          position: "top",
          labels: { usePointStyle: true, padding: 20, font: { size: 12 } },
        },
        tooltip: {
          callbacks: {
            // Show "8.8.8.8: 12.4 ms" or "8.8.8.8: offline" in the tooltip
            label: ctx =>
              ctx.parsed.y !== null
                ? ` ${ctx.dataset.label}: ${ctx.parsed.y} ms`
                : ` ${ctx.dataset.label}: offline`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: "#2a2d3e" },
          ticks: { maxTicksLimit: 8, font: { size: 11 } },
        },
        y: {
          min: 0,
          grid: { color: "#2a2d3e" },
          title: { display: true, text: "Round-trip time (ms)", font: { size: 11 } },
          ticks: { callback: v => `${v} ms`, font: { size: 11 } },
        },
      },
    },
  }
);

function updateChart(pingData) {
  // 1. Append a new timestamp to the shared X axis
  const now   = new Date();
  const label = `${now.getHours().toString().padStart(2,"0")}:${now.getMinutes().toString().padStart(2,"0")}:${now.getSeconds().toString().padStart(2,"0")}`;
  chartLabels.push(label);
  if (chartLabels.length > MAX_POINTS) chartLabels.shift();

  // 2. Push new latency readings into each host's rolling buffer
  //    null means the host was unreachable — Chart.js draws a gap in the line
  pingData.results.forEach(r => {
    if (!latencyHistory[r.host]) latencyHistory[r.host] = [];
    latencyHistory[r.host].push(r.status === "up" ? r.latency_ms : null);
    if (latencyHistory[r.host].length > MAX_POINTS) latencyHistory[r.host].shift();
  });

  // 3. Rebuild the datasets array and update the chart
  latencyChart.data.labels   = [...chartLabels];
  latencyChart.data.datasets = pingData.results.map(r => ({
    label:            r.host,
    data:             [...(latencyHistory[r.host] || [])],
    borderColor:      HOST_COLORS[r.host] || FALLBACK_COLOR,
    backgroundColor:  "transparent",
    borderWidth:      2,
    pointRadius:      3,
    pointHoverRadius: 5,
    tension:          0.35,   // slight curve on the line
  }));

  latencyChart.update();
}
