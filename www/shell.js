// ShopFlow shell: loads each service's micro frontend and mounts it in its own section.
//
// MFE contract (www/ui/<svc>/index.js, also reachable as services/<svc>/ui):
//   - an ES module, resolved through the import map in index.html
//   - defines exactly one custom element, named in MFES below
//   - reads its backend from the `api-base` attribute: the service's gateway prefix
//     (e.g. /order-service), so it calls `${apiBase}/api/...` and never hard-codes a host
//   - owns its styling (shadow DOM); talks to other MFEs only via DOM events on `window`
//     named `shopflow:<event>` (e.g. `shopflow:order-created`), never by importing them
//
// A module that fails to load or define its element gets a fallback card; the rest of the
// page still renders.

const MFES = [
  { id: "orders", title: "Orders", module: "@shopflow/order-ui", tag: "shopflow-orders", apiBase: "/order-service" },
  { id: "payments", title: "Payments", module: "@shopflow/payment-ui", tag: "shopflow-payments", apiBase: "/payment-service" },
  { id: "inventory", title: "Inventory", module: "@shopflow/inventory-ui", tag: "shopflow-inventory", apiBase: "/inventory-service" },
];

// Gateway origin for API calls. Empty means same origin (the shell served behind the gateway);
// ?gateway=http://localhost:30080 points a locally served shell at the kind gateway.
const gateway = (new URLSearchParams(location.search).get("gateway") ?? "").replace(/\/$/, "");

const LOAD_TIMEOUT_MS = 5000;

function section(mfe) {
  const el = document.createElement("section");
  el.className = "slot";
  el.id = mfe.id;
  el.setAttribute("aria-labelledby", `${mfe.id}-title`);
  el.innerHTML = `<h2 id="${mfe.id}-title">${mfe.title}</h2><div class="slot-body"><p class="muted">Loading…</p></div>`;
  return el;
}

function fallback(mfe, err) {
  const card = document.createElement("div");
  card.className = "fallback";
  card.setAttribute("role", "status");
  const msg = document.createElement("p");
  msg.textContent = `${mfe.title} is unavailable right now.`;
  const detail = document.createElement("code");
  detail.textContent = String(err?.message ?? err);
  card.append(msg, detail);
  return card;
}

async function mount(mfe, slot) {
  const body = slot.querySelector(".slot-body");
  try {
    await import(mfe.module);
    // The module must register its element; don't wait forever if it doesn't.
    await Promise.race([
      customElements.whenDefined(mfe.tag),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`<${mfe.tag}> not defined by ${mfe.module}`)), LOAD_TIMEOUT_MS)),
    ]);
    const el = document.createElement(mfe.tag);
    el.setAttribute("api-base", gateway + mfe.apiBase);
    body.replaceChildren(el);
    return true;
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "mfe load failed", mfe: mfe.id, error: String(err) }));
    body.replaceChildren(fallback(mfe, err));
    return false;
  }
}

async function main() {
  const nav = document.getElementById("nav");
  const outlet = document.getElementById("outlet");
  const status = document.getElementById("mfe-status");

  const slots = MFES.map((mfe) => {
    const link = document.createElement("a");
    link.href = `#${mfe.id}`;
    link.textContent = mfe.title;
    nav.append(link);
    const slot = section(mfe);
    outlet.append(slot);
    return [mfe, slot];
  });

  const results = await Promise.all(slots.map(([mfe, slot]) => mount(mfe, slot)));
  const ok = results.filter(Boolean).length;
  status.textContent = `${ok}/${MFES.length} micro frontends loaded`;
}

main();
