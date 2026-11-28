// order-service micro frontend: defines <shopflow-orders>, mounted by the shell (www/shell.js).
// Contract: one custom element, backend from the `api-base` attribute, own styles in shadow
// DOM, no imports from other MFEs. Read-only: all orders (newest first), PAGE_SIZE per page.

const PATH = "/api/orders";
const PAGE_SIZE = 10;
const TIMEOUT_MS = 5000;

const money = (v, currency = "EUR") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(v));
const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });

const COLUMNS = [
  { label: "Order", value: (o) => o.id.slice(0, 8), mono: true },
  { label: "Product", value: (o) => o.productId },
  { label: "Qty", value: (o) => o.quantity, num: true },
  { label: "Total", value: (o) => money(o.totalAmount), num: true },
  { label: "Status", value: (o) => o.status, badge: true },
  { label: "Created", value: (o) => when(o.createdAt) },
];

const STYLE = `
  :host { display: block; font-size: 13px; }
  .bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .meta { color: var(--muted, #6b6b66); }
  button { font: inherit; padding: 2px 10px; border-radius: 6px; cursor: pointer;
    border: 1px solid var(--border, #e3e2dd); background: transparent; color: inherit; }
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 5px 6px; border-bottom: 1px solid var(--border, #e3e2dd);
    white-space: nowrap; }
  th { font-weight: 600; color: var(--muted, #6b6b66); }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .mono { font-family: ui-monospace, monospace; }
  .badge { font-size: 11px; padding: 1px 6px; border-radius: 99px;
    border: 1px solid var(--border, #e3e2dd); }
  .low { color: var(--danger-text, #9a2f1f); font-weight: 600; }
  .error { color: var(--danger-text, #9a2f1f); }
  .actions { display: flex; align-items: center; gap: 6px; }
  .pager { display: flex; align-items: center; gap: 4px; }
  .pager[hidden] { display: none; }
  button:disabled { opacity: .4; cursor: default; }
`;

class ShopflowOrders extends HTMLElement {
  #root = this.attachShadow({ mode: "open" });

  connectedCallback() {
    this.#root.innerHTML = `<style>${STYLE}</style>
      <div class="bar">
        <span class="meta">Loading…</span>
        <span class="actions">
          <span class="pager" hidden>
            <button type="button" class="prev" aria-label="Previous page">‹</button>
            <button type="button" class="next" aria-label="Next page">›</button>
          </span>
          <button type="button" class="refresh">Refresh</button>
        </span>
      </div>
      <div class="body"></div>`;
    this.#root.querySelector(".refresh").addEventListener("click", () => this.#load());
    this.#root.querySelector(".prev").addEventListener("click", () => this.#show(this.#page - 1));
    this.#root.querySelector(".next").addEventListener("click", () => this.#show(this.#page + 1));
    this.#load();
  }

  // All rows are fetched once (the API has no paging); pages are slices of them.
  #rows = [];
  #page = 0;

  get apiBase() {
    return (this.getAttribute("api-base") ?? "").replace(/\/$/, "");
  }

  async #load() {
    const meta = this.#root.querySelector(".meta");
    const body = this.#root.querySelector(".body");
    meta.textContent = "Loading…";
    try {
      const res = await fetch(this.apiBase + PATH, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      this.#rows = rows;
      this.#show(this.#page);
    } catch (err) {
      meta.textContent = "";
      this.#root.querySelector(".pager").hidden = true;
      body.replaceChildren(text("p", "error", `Could not load orders: ${err.message}`));
    }
  }

  #show(page) {
    const rows = this.#rows;
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    this.#page = Math.min(Math.max(page, 0), pages - 1);
    const start = this.#page * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, rows.length);
    this.#root.querySelector(".meta").textContent = rows.length > PAGE_SIZE
      ? `${start + 1}–${end} of ${rows.length} orders`
      : `${rows.length} orders`;
    const pager = this.#root.querySelector(".pager");
    pager.hidden = pages === 1;
    pager.querySelector(".prev").disabled = this.#page === 0;
    pager.querySelector(".next").disabled = this.#page === pages - 1;
    this.#root.querySelector(".body").replaceChildren(
      rows.length ? table(rows.slice(start, end)) : text("p", "meta", "None yet."),
    );
  }
}

function text(tag, cls, value) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.textContent = value;
  return el;
}

function table(rows) {
  const wrap = document.createElement("div");
  wrap.className = "scroll";
  const t = document.createElement("table");
  const head = t.createTHead().insertRow();
  for (const c of COLUMNS) head.append(text("th", c.num ? "num" : "", c.label));
  const tbody = t.createTBody();
  for (const row of rows) {
    const tr = tbody.insertRow();
    for (const c of COLUMNS) {
      const td = tr.insertCell();
      td.className = [c.num && "num", c.mono && "mono", c.low?.(row) && "low"].filter(Boolean).join(" ");
      const value = String(c.value(row) ?? "");
      td.append(c.badge ? text("span", "badge", value) : document.createTextNode(value));
    }
  }
  wrap.append(t);
  return wrap;
}

customElements.define("shopflow-orders", ShopflowOrders);
