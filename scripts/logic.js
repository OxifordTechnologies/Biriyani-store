// Pure functions: no page access, so they can be tested with Node.
const money = n => "₹" + n.toLocaleString("en-IN");

function totals(cart, menu, config, type) {
  const items = menu.filter(p => cart[p.id] > 0)
    .map(p => ({ ...p, qty: cart[p.id], line: p.price * cart[p.id] }));
  const subtotal = items.reduce((s, i) => s + i.line, 0);
  const delivery = type === "Pickup" ? 0 : config.deliveryFee;
  const extra = items.length ? config.extraCharge : 0;
  return { items, subtotal, delivery, extra, total: subtotal + extra + (delivery ?? 0) };
}
const deliveryText = t => t.delivery === null ? "To be confirmed" : money(t.delivery);
const totalText = t => money(t.total) + (t.delivery === null ? " + delivery (to be confirmed)" : "");
const validPhone = v => /^(\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ""));
const orderId = () => "KSB-" + Date.now().toString(36).toUpperCase() + "-" +
  Math.random().toString(36).slice(2, 5).toUpperCase();

function orderMessage(id, d, t) {
  const lines = [
    "*New order request*", "Order ID: " + id,
    "Name: " + d.name, "Mobile: " + d.mobile, "WhatsApp: " + d.wa,
    d.email && "Email: " + d.email, "",
    ...t.items.map(i => `${i.name}: ${i.qty} × ${money(i.price)} = ${money(i.line)}`), "",
    "Subtotal: " + money(t.subtotal), "Delivery: " + deliveryText(t),
    t.extra ? "Additional charges: " + money(t.extra) : "",
    "Total: " + totalText(t), "", "Order type: " + d.type,
    d.type === "Home Delivery" && `Address: ${d.house}, ${d.street}, ${d.town} - ${d.pin}`,
    d.type === "Home Delivery" && d.directions && "Delivery instructions: " + d.directions,
    "Preferred: " + d.date + " at " + d.time, "Spice: " + d.spice,
    d.notes && "Special instructions: " + d.notes,
    d.extraReq && "Additional requirements: " + d.extraReq,
    "", "Please confirm availability and final amount."
  ];
  return lines.filter(l => l !== false && l !== undefined && l !== null)
    .join("\n").replace(/\n{3,}/g, "\n\n");
}
if (typeof module !== "undefined") module.exports = { totals, orderMessage, validPhone, totalText, orderId };
