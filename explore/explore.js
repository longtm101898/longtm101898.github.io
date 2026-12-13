const choices = Object.freeze({
  overview: "Overview",
  work: "Work",
  lab: "Lab",
  "outside-work": "Outside Work",
});

const captions = Object.freeze({
  overview: "A short ride through three corners of my world.",
  work: "At Work: a look inside IWorkForNSW.",
  lab: "In the Lab: Tīng and the HCMC Metro map.",
  "outside-work": "Away from work: street and travel photographs.",
});

const header = document.querySelector(".top");
const viewport = document.getElementById("station-view");
const sceneJump = document.getElementById("view-station-scene");
const sceneFrame = document.querySelector(".scene-frame");
const container = document.getElementById("station-scene");
const status = document.getElementById("scene-status");
const listButton = document.getElementById("list-view-toggle");
const retryButton = document.getElementById("retry-scene");
const records = document.getElementById("station-records");
const links = Array.from(document.querySelectorAll("[data-station]"));
const panels = Array.from(document.querySelectorAll("[data-stop-panel]"));
const stationLabel = document.getElementById("current-station");
const routeBoard = document.getElementById("station-nav");
const boardCaption = document.getElementById("board-caption");
const announcement = document.getElementById("station-announcement");
const recordLink = document.getElementById("current-record");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const slowImportDelay = 8000;
const mountTimeout = 8000;
const preferenceKey = "long-station-list-view";

let current = stationFromHash();
let listMode = readListPreference();
let sceneState = "poster";
let controller = null;
let requestId = 0;
let activeDeadline;
let needsReload = false;

function hasStation(candidate) {
  return typeof candidate === "string" && Object.hasOwn(choices, candidate);
}

function stationFromHash() {
  const candidate = location.hash.slice(1);
  return hasStation(candidate) ? candidate : "overview";
}

function readListPreference() {
  try {
    return sessionStorage.getItem(preferenceKey) === "yes";
  } catch {
    return false;
  }
}

function setListPreference(enabled) {
  try {
    sessionStorage.setItem(preferenceKey, enabled ? "yes" : "no");
  } catch {
    // The list view still works when storage is blocked.
  }
}

function syncContent() {
  for (const anchor of links) {
    if (anchor.dataset.station === current) anchor.setAttribute("aria-current", "location");
    else anchor.removeAttribute("aria-current");
  }

  const single = sceneState === "ready" && !listMode && current !== "overview";
  records.dataset.recordMode = single ? "single" : "all";
  for (const panel of panels) {
    const shouldHide = single && panel.dataset.stopPanel !== current;
    if (shouldHide && panel.contains(document.activeElement)) {
      links.find((anchor) => anchor.dataset.station === current)?.focus({ preventScroll: true });
    }
    panel.hidden = shouldHide;
  }

  routeBoard.dataset.activeStation = current;
  boardCaption.textContent = captions[current];
  stationLabel.textContent = choices[current].toUpperCase();
  recordLink.hash = current === "overview" ? "station-records" : current;
  recordLink.firstChild.textContent = current === "overview" ? "Read the stops " : "Read this stop ";
}

function setState(state, copy) {
  sceneState = state;
  sceneFrame.dataset.sceneStatus = state;
  viewport.dataset.sceneStatus = state;
  if (state !== "ready" && document.activeElement === sceneJump) {
    links.find((anchor) => anchor.dataset.station === current)?.focus({ preventScroll: true });
  }
  sceneJump.hidden = state !== "ready";
  status.textContent = copy;
  if (state !== "unavailable" && document.activeElement === retryButton) {
    listButton.focus({ preventScroll: true });
  }
  retryButton.hidden = state !== "unavailable";
  retryButton.textContent = needsReload ? "Reload for 3D" : "Retry 3D";
  listButton.setAttribute("aria-pressed", String(listMode));
  syncContent();
}

function applyStation(next, { instant = false, announce = true } = {}) {
  const changed = next !== current;
  current = next;
  syncContent();
  if (changed && announce) announcement.textContent = "Current stop: " + choices[current] + ".";
  if (controller) {
    try {
      controller.setStation(current, { instant: instant || reduceMotion.matches });
    } catch {
      showUnavailable(requestId);
    }
  }
}

function activatesLink(event) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function updateHeaderOffset() {
  const height = Math.ceil(header.getBoundingClientRect().height);
  const unpin = height > window.innerHeight * .36;
  const offset = (unpin ? 0 : height) + 12;
  header.dataset.unpinned = String(unpin);
  document.documentElement.style.setProperty("--top-offset", offset + "px");
  return offset;
}

function jumpAndFocus(target) {
  // Measure now, not on the next ResizeObserver tick, when text was just resized.
  // The explicit offset also keeps WebKit from scrolling a fragment under the header.
  const offset = updateHeaderOffset();
  target.focus({ preventScroll: true });
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo(0, Math.max(0, top));
}

function navigate(station) {
  if (!hasStation(station)) return;
  if (location.hash !== "#" + station) {
    try {
      history.pushState(null, "", "#" + station);
    } catch {
      // Preserve native browser navigation if History API state updates fail.
      location.hash = station;
    }
  }
  applyStation(station);
}

function updateFromHistory() {
  const hash = location.hash.slice(1);
  // "Read the stops" is an in-page jump, not a different station.
  if (hash === "station-nav" || (hash === "station-records" && current === "overview")) return;
  const next = stationFromHash();
  if (next !== current) applyStation(next);
}

function stopped(controllerToDispose) {
  try {
    controllerToDispose?.dispose();
  } catch {
    // Do not let renderer cleanup prevent fallback.
  }
}

function clearDeadline() {
  window.clearTimeout(activeDeadline);
  activeDeadline = undefined;
}

function cancelCurrent() {
  requestId++;
  clearDeadline();
  const previous = controller;
  controller = null;
  stopped(previous);
  container.replaceChildren();
}

function showUnavailable(id, { reload = false } = {}) {
  if (id !== requestId) return;
  needsReload = reload;
  cancelCurrent();
  setState("unavailable", "3D unavailable. All stops are below.");
}

async function loadScene() {
  cancelCurrent();
  const id = requestId;
  let awaitingImport = true;
  needsReload = false;
  setState("loading", "Loading 3D. All stops are ready.");
  const mountTarget = document.createElement("div");
  mountTarget.className = "scene-mount";
  container.append(mountTarget);
  // A slow module download shouldn't cancel a scene that can still load.
  activeDeadline = window.setTimeout(() => {
    if (id === requestId) status.textContent = "Still loading 3D. All stops are ready.";
  }, slowImportDelay);
  try {
    const { mountScene } = await import("./scene.js");
    awaitingImport = false;
    if (id !== requestId) return;
    clearDeadline();
    // Once downloaded, the renderer gets its own timeout.
    activeDeadline = window.setTimeout(() => showUnavailable(id), mountTimeout);
    const mounted = await mountScene(mountTarget, {
      initialStation: current,
      onSelect(station) {
        if (id === requestId && sceneState === "ready") navigate(station);
      },
      onUnavailable() {
        showUnavailable(id);
      },
    });
    if (id !== requestId) {
      stopped(mounted);
      return;
    }
    if (!mounted || typeof mounted.setStation !== "function" || typeof mounted.dispose !== "function") {
      stopped(mounted);
      showUnavailable(id);
      return;
    }
    clearDeadline();
    controller = mounted;
    setState("ready", "Interactive station");
    mounted.setStation(current, { instant: true });
  } catch {
    showUnavailable(id, { reload: awaitingImport });
  }
}

for (const anchor of links) {
  anchor.addEventListener("click", (event) => {
    if (!activatesLink(event)) return;
    event.preventDefault();
    navigate(anchor.dataset.station);
  });
}

for (const jumpLink of document.querySelectorAll('a[href="#station-nav"]')) {
  jumpLink.addEventListener("click", (event) => {
    if (!activatesLink(event)) return;
    event.preventDefault();
    jumpAndFocus(routeBoard);
  });
}

recordLink.addEventListener("click", (event) => {
  if (!activatesLink(event)) return;
  const target = document.getElementById(recordLink.hash.slice(1));
  if (!target || target.hidden) return;
  event.preventDefault();
  jumpAndFocus(target);
});

listButton.addEventListener("click", () => {
  if (listMode) {
    listMode = false;
    setListPreference(false);
    if (needsReload) setState("unavailable", "3D unavailable. All stops are below.");
    else loadScene();
  } else {
    listMode = true;
    setListPreference(true);
    cancelCurrent();
    setState("list", "List view. All stops are below.");
  }
});

sceneJump.addEventListener("click", () => {
  // This explicit jump does not change the route hash or move other visitors.
  jumpAndFocus(viewport);
});

retryButton.addEventListener("click", () => {
  if (listMode || sceneState !== "unavailable") return;
  // Browsers can cache a failed dependency anywhere in the module graph.
  // A deliberate reload keeps the station hash but gives the graph a clean retry.
  if (needsReload) location.reload();
  else loadScene();
});

window.addEventListener("popstate", updateFromHistory);
window.addEventListener("hashchange", updateFromHistory);
reduceMotion.addEventListener?.("change", () => applyStation(current, { instant: true, announce: false }));

updateHeaderOffset();
if ("ResizeObserver" in window) new ResizeObserver(updateHeaderOffset).observe(header);
window.addEventListener("resize", updateHeaderOffset);

syncContent();
listButton.hidden = false;
if (listMode) setState("list", "List view. All stops are below.");
else loadScene();
