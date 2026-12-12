const $ = s => document.querySelector(s);
const KEY = "ksb-cart";
let cart = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  MENU.forEach(p => { const q = saved[p.id]; if (Number.isInteger(q) && q > 0) cart[p.id] = Math.min(q, 99); });
} catch {}

const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids); return node;
};
const button = (text, onclick, cls = "") => el("button", { type: "button", textContent: text, onclick, className: cls });
const waUrl = text => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
const openWA = text => window.open(waUrl(text), "_blank", "noopener");

function toast(msg) {
  const t = $("#toast"); (document.querySelector("dialog[open]") || document.body).append(t); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove("show"), 2500);
}
function setQty(id, q) {
  if (q > 0) cart[id] = Math.min(q, 99); else delete cart[id];
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {}
  renderCart();
}
function renderMenu() {
  const term = $("#search").value.toLowerCase(), cat = $("#category").value;
  const found = MENU.filter(p => p.name.toLowerCase().includes(term) && (cat === "All" || p.category === cat));
  $("#menuList").replaceChildren(...found.map(p => {
    let q = 1;
    const out = el("output", { textContent: q });
    const step = n => { q = Math.max(1, Math.min(99, q + n)); out.textContent = q; };
    const minus = button("−", () => step(-1)), plus = button("+", () => step(1));
    minus.ariaLabel = "Decrease quantity"; plus.ariaLabel = "Increase quantity";
    return el("article", { className: "card" },
      el("div", { className: "photo" }, el("img", { src: p.image, alt: p.name, onerror() { this.remove(); } })),
      p.badge ? el("strong", { className: "badge", textContent: p.badge }) : "",
      el("h3", { textContent: p.name }), el("p", { textContent: p.desc }),
      el("p", { className: "price", textContent: money(p.price) + " per plate" }),
      el("div", { className: "row" }, minus, out, plus,
        button("Add to cart", () => { setQty(p.id, (cart[p.id] || 0) + q); toast(`Added ${q} × ${p.name}`); }, "gold")));
  }));
  if (!found.length) $("#menuList").append(el("p", { textContent: "No dishes match. Clear the search to see the menu." }));
}
function summary(t) {
  return [["Subtotal", money(t.subtotal)], ["Delivery", deliveryText(t)],
    ...(t.extra ? [["Additional charges", money(t.extra)]] : []), ["Total", totalText(t)]]
    .map(([a, b]) => el("p", { className: "row between" }, el("span", { textContent: a }), el("b", { textContent: b })));
}
function renderCart() {
  const t = totals(cart, MENU, CONFIG, "Home Delivery");
  $("#count").textContent = t.items.reduce((s, i) => s + i.qty, 0);
  $("#checkoutBtn").hidden = !t.items.length;
  $("#cartBody").replaceChildren(...(t.items.length ? [
    ...t.items.map(i => el("div", { className: "item" },
      el("b", { textContent: i.name }), el("p", { textContent: `${money(i.price)} × ${i.qty} = ${money(i.line)}` }),
      el("div", { className: "row" }, button("−", () => setQty(i.id, i.qty - 1)),
        button("+", () => setQty(i.id, i.qty + 1)), button("Remove", () => setQty(i.id, 0))))),
    ...summary(t)
  ] : [el("p", { textContent: "Your cart is empty. Add a plate of biriyani to get started." })]));
}
const formData = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
function checkFields(form) {
  form.querySelectorAll("input,textarea").forEach(i => {
    let error = "";
    if (i.required && !i.value.trim()) error = "Please fill in this field.";
    else if (i.type === "tel" && i.value && !validPhone(i.value)) error = "Enter a 10-digit Indian mobile number.";
    i.setCustomValidity(error);
  });
  return form.reportValidity();
}
// Local date as YYYY-MM-DD (toISOString would give the UTC date).
const today = () => new Date().toLocaleDateString("en-CA");

const order = $("#orderForm");
const isDelivery = () => order.elements.type.value === "Home Delivery";
function toggleAddress() {
  const box = $("#address"); box.hidden = box.disabled = !isDelivery();
}
function showStep(review) { order.hidden = review; $("#review").hidden = !review; }
order.elements.type.onchange = toggleAddress;
order.onsubmit = e => {
  e.preventDefault();
  if (!checkFields(order)) return;
  const d = formData(order);
  if (new Date(`${d.date}T${d.time}`) < new Date()) return toast("Choose a date and time in the future.");
  const t = totals(cart, MENU, CONFIG, d.type);
  if (!t.items.length) return toast("Your cart is empty.");
  const message = orderMessage(orderId(), d, t);
  $("#preview").textContent = message;
  $("#send").href = waUrl(message);
  showStep(true);
};
$("#back").onclick = () => showStep(false);
$("#send").onclick = () => toast("Press Send in WhatsApp. The order is confirmed only when we reply.");
$("#checkoutBtn").onclick = () => {
  $("#cart").close(); order.elements.date.min = today(); toggleAddress(); showStep(false); $("#checkout").showModal();
};
function enquiry(selector, title) {
  const form = $(selector);
  if (form.elements.date) form.elements.date.min = today();
  form.onsubmit = e => {
    e.preventDefault();
    if (!checkFields(form)) return;
    openWA([`*${title}*`, ...[...new FormData(form)].filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v}`)].join("\n"));
    toast("Press Send in WhatsApp to reach us.");
  };
}
enquiry("#partyForm", "Party order enquiry");
enquiry("#contactForm", "Website enquiry");

document.querySelectorAll("[data-cart]").forEach(b => b.onclick = () => $("#cart").showModal());
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());
$("#burger").onclick = () => {
  const open = $("#links").classList.toggle("open");
  $("#burger").setAttribute("aria-expanded", open);
  $("#burger").setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
};
$("#links").onclick = () => {
  $("#links").classList.remove("open");
  $("#burger").setAttribute("aria-expanded", false);
  $("#burger").setAttribute("aria-label", "Open navigation menu");
};
document.querySelectorAll(".gallery button").forEach(b => b.onclick = () => {
  const img = b.querySelector("img");
  if (!img) return toast("Photo coming soon.");
  $("#big").src = img.src; $("#big").alt = img.alt; $("#lightbox").showModal();
});
addEventListener("scroll", () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("#progress").style.width = (max ? scrollY / max * 100 : 0) + "%";
  $("#top").hidden = scrollY < 600;
});
$("#top").onclick = () => scrollTo({ top: 0, behavior: "smooth" });
Object.entries(CONFIG.social).forEach(([name, url]) => url && $("#social").append(el("a", { href: url, textContent: name + " " })));
if (CONFIG.mapUrl) $("#map").replaceChildren(el("iframe", { src: CONFIG.mapUrl, title: "Our location", loading: "lazy" }));
$("#year").textContent = new Date().getFullYear();
$("#category").append(...[...new Set(MENU.map(p => p.category))].map(c => el("option", { textContent: c })));
$("#search").oninput = $("#category").onchange = renderMenu;
renderMenu(); renderCart();
