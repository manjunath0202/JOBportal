import "../tokens.css";
import "../kodnest-premium.css";
import "../app-routes.css";

import {
  attachInteractiveRoute,
  dashboardStaticHtml,
  detachInteractiveRoute,
  digestStaticHtml,
  savedStaticHtml,
  settingsStaticHtml,
  testChecklistStaticHtml,
  shipStaticHtml,
} from "./routes.js";
import { allTestsPassed } from "./lib/testChecklist.js";

const APP_NAME = "Job Notification Tracker";

const ROUTES = {
  "/": true,
  "/dashboard": true,
  "/saved": true,
  "/digest": true,
  "/settings": true,
  "/proof": true,
  "/jt/07-test": true,
  "/jt/08-ship": true,
};

const NAV_ITEMS = [
  { label: "Dashboard", path: "/dashboard" },
  { label: "Saved", path: "/saved" },
  { label: "Digest", path: "/digest" },
  { label: "Settings", path: "/settings" },
  { label: "Proof", path: "/proof" },
];

function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

function isKnownRoute(path) {
  return Object.prototype.hasOwnProperty.call(ROUTES, path);
}

function closeMobileNav(header, toggle) {
  header.classList.remove("knb-app-header--open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open menu");
}

function openMobileNav(header, toggle) {
  header.classList.add("knb-app-header--open");
  toggle.setAttribute("aria-expanded", "true");
  toggle.setAttribute("aria-label", "Close menu");
}

function documentTitleFor(path) {
  if (path === "/") return APP_NAME;
  const labels = {
    "/dashboard": "Dashboard",
    "/saved": "Saved",
    "/digest": "Digest",
    "/settings": "Settings",
    "/proof": "Proof",
    "/jt/07-test": "Test Checklist",
    "/jt/08-ship": "Ship",
  };
  return `${labels[path]} — ${APP_NAME}`;
}

function landingView() {
  return `
    <section class="knb-landing" aria-labelledby="landing-headline">
      <h1 id="landing-headline" class="knb-hero-title">Stop Missing The Right Jobs.</h1>
      <p class="knb-hero-sub">Precision-matched job discovery delivered daily at 9AM.</p>
      <div class="knb-cta-row">
        <a href="/settings" class="knb-btn knb-btn--primary" data-nav-link>Start Tracking</a>
      </div>
    </section>
  `;
}

function proofView() {
  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Proof</h1>
      <p class="knb-route-sub">
        A calm place for artifacts: screenshots, links, and short verification notes tied to each milestone.
      </p>
    </header>
    <div class="knb-card knb-proof-placeholder">
      <h2 class="knb-card__title">Artifact collection</h2>
      <p class="knb-card__body">
        Structured uploads and checklists arrive next. Use this card as the frame for what you will attach when the workflow goes live.
      </p>
      <div class="knb-proof-slot" aria-hidden="true"></div>
    </div>
  `;
}

function routeHtml(path) {
  switch (path) {
    case "/":
      return landingView();
    case "/settings":
      return settingsStaticHtml();
    case "/dashboard":
      return dashboardStaticHtml();
    case "/saved":
      return savedStaticHtml();
    case "/digest":
      return digestStaticHtml();
    case "/proof":
      return proofView();
    case "/jt/07-test":
      return testChecklistStaticHtml();
    case "/jt/08-ship":
      return shipStaticHtml();
    default:
      return landingView();
  }
}

function createShell() {
  const root = document.getElementById("app");
  root.innerHTML = `
    <div class="knb-app-page">
      <header class="knb-app-header" data-app-header>
        <div class="knb-app-header__inner">
          <a href="/" class="knb-app-brand" data-nav-link>${APP_NAME}</a>
          <button
            type="button"
            class="knb-nav-toggle"
            aria-expanded="false"
            aria-controls="primary-nav"
            aria-label="Open menu"
            data-nav-toggle
          >
            <span class="knb-nav-toggle__bar" aria-hidden="true"></span>
            <span class="knb-nav-toggle__bar" aria-hidden="true"></span>
            <span class="knb-nav-toggle__bar" aria-hidden="true"></span>
          </button>
          <nav id="primary-nav" class="knb-primary-nav" aria-label="Primary">
            <ul class="knb-primary-nav__list" data-nav-list></ul>
          </nav>
        </div>
      </header>
      <main class="knb-route-main" id="route-outlet" aria-live="polite"></main>
    </div>
  `;

  const list = root.querySelector("[data-nav-list]");
  for (const item of NAV_ITEMS) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = item.path;
    a.className = "knb-primary-nav__link";
    a.dataset.navLink = "";
    a.textContent = item.label;
    li.appendChild(a);
    list.appendChild(li);
  }

  return {
    root,
    header: root.querySelector("[data-app-header]"),
    toggle: root.querySelector("[data-nav-toggle]"),
    outlet: root.querySelector("#route-outlet"),
  };
}

function renderOutlet(outlet, path) {
  document.title = documentTitleFor(path);
  detachInteractiveRoute();
  outlet.innerHTML = `
    <div class="knb-route-main__inner knb-route-main__inner--path-${path === "/" ? "home" : path.slice(1)}">
      ${routeHtml(path)}
    </div>
  `;
  attachInteractiveRoute(path, outlet);
}

function setActiveNav(path) {
  document.querySelectorAll(".knb-primary-nav__link").forEach((el) => {
    const href = el.getAttribute("href") ?? "";
    const linkPath = normalizePath(new URL(href, window.location.origin).pathname);
    const active = linkPath === path;
    el.classList.toggle("knb-primary-nav__link--active", active);
    if (active) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });

  const brand = document.querySelector(".knb-app-brand");
  if (brand instanceof HTMLAnchorElement) {
    if (path === "/") brand.setAttribute("aria-current", "page");
    else brand.removeAttribute("aria-current");
  }
}

function syncRoute(outlet) {
  let path = normalizePath(window.location.pathname);
  if (!isKnownRoute(path)) {
    history.replaceState(null, "", "/");
    path = "/";
  }
  renderOutlet(outlet, path);
  setActiveNav(path);
}

function goTo(path, outlet, { replace = false } = {}) {
  const next = normalizePath(path);
  let target = isKnownRoute(next) ? next : "/";
  
  // Lock access to /jt/08-ship until all tests pass
  if (target === "/jt/08-ship" && !allTestsPassed()) {
    target = "/jt/07-test";
  }
  
  const url = target === "/" ? "/" : target;
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
  syncRoute(outlet);
}

function init() {
  const { header, toggle, outlet } = createShell();

  toggle.addEventListener("click", () => {
    const open = header.classList.contains("knb-app-header--open");
    if (open) closeMobileNav(header, toggle);
    else openMobileNav(header, toggle);
  });

  document.getElementById("app").addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("[data-nav-link]");
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    e.preventDefault();
    goTo(normalizePath(url.pathname), outlet);
    closeMobileNav(header, toggle);
  });

  window.addEventListener("popstate", () => {
    syncRoute(outlet);
    closeMobileNav(header, toggle);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 800) closeMobileNav(header, toggle);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!header.classList.contains("knb-app-header--open")) return;
    closeMobileNav(header, toggle);
  });

  syncRoute(outlet);
}

init();
