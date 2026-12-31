import assert from "node:assert/strict";
import test from "node:test";
import {
  detectLanguage,
  extractPlateCount,
  generateChankBotReply,
  type BotContext,
} from "../src/lib/chank-bot";
import { DEFAULT_MENU_ITEMS, DEFAULT_PUBLIC_SETTINGS } from "../src/lib/settings";

const baseCtx: BotContext = {
  settings: { ...DEFAULT_PUBLIC_SETTINGS },
  menu: [...DEFAULT_MENU_ITEMS],
  orderingOpen: true,
};

test("detectLanguage distinguishes Malayalam, Manglish, and English", () => {
  assert.equal(detectLanguage("വില എത്ര?"), "ml");
  assert.equal(detectLanguage("Oru plate biriyani vila ethra?"), "manglish");
  assert.equal(detectLanguage("What is the price per plate?"), "en");
  assert.equal(detectLanguage("price?", "ml"), "ml");
});

test("extractPlateCount parses digits, English, Manglish, and Malayalam words", () => {
  assert.equal(extractPlateCount("3 plates price"), 3);
  assert.equal(extractPlateCount("rand biriyani venam"), 2);
  assert.equal(extractPlateCount("രണ്ട് പ്ലേറ്റ്"), 2);
  assert.equal(extractPlateCount("25 plates party order"), 25);
  assert.equal(extractPlateCount("call 9876543210 at 6:00"), null);
  assert.equal(extractPlateCount("chicken 65 undo?"), null);
});

test("price query computes exact multi-plate total and offers Add to Bag", () => {
  const res = generateChankBotReply("3 plate biriyani vila ethra?", baseCtx);
  assert.equal(res.lang, "manglish");
  assert.match(res.reply, /₹120/);
  assert.match(res.reply, /₹360/);
  assert.ok(res.actions.some((a) => a.type === "add_to_cart" && a.qty === 3));
});

test("20+ plate query recommends Party Order", () => {
  const res = generateChankBotReply("25 plates price", baseCtx);
  assert.match(res.reply, /₹3,000/);
  assert.match(res.reply, /Party/i);
  assert.ok(res.actions.some((a) => a.type === "scroll" && a.target === "#party"));
});

test("availability query respects paused ordering state", () => {
  const pausedCtx: BotContext = {
    ...baseCtx,
    orderingOpen: false,
    settings: { ...baseCtx.settings, orderingPaused: true, pauseReason: "Sold out for today" },
  };
  const res = generateChankBotReply("Available today?", pausedCtx);
  assert.match(res.reply, /Sold out for today/i);
  assert.ok(res.actions.some((a) => a.type === "whatsapp"));
  assert.ok(res.actions.some((a) => a.type === "call"));
});

test("non-menu dishes politely highlight single-dish Chicken Biriyani", () => {
  const res = generateChankBotReply("beef biriyani undo?", baseCtx);
  assert.match(res.reply, /single dish/i);
  assert.match(res.reply, /₹120/);
});

test("Malayalam query returns Malayalam reply with timings", () => {
  const res = generateChankBotReply("സമയം എപ്പോഴാണ്?", baseCtx);
  assert.equal(res.lang, "ml");
  assert.match(res.reply, /10:00 AM/);
  assert.match(res.reply, /6:00 PM/);
});

test("delivery, COD, spice, party, and contact intents work accurately", () => {
  const deliv = generateChankBotReply("delivery fee?", baseCtx);
  assert.match(deliv.reply, /WhatsApp/i);

  const cod = generateChankBotReply("payment mode?", baseCtx);
  assert.match(cod.reply, /Cash on Delivery/i);

  const spice = generateChankBotReply("is it spicy and is raita included?", baseCtx);
  assert.match(spice.reply, /raita/i);
  assert.match(spice.reply, /Extra Spicy/i);

  const party = generateChankBotReply("wedding catering bulk order", baseCtx);
  assert.match(party.reply, /20 to 500\+/);

  const contact = generateChankBotReply("phone number", baseCtx);
  assert.match(contact.reply, /\+91 85472 51619/);
});

test("unknown question gives helpful fallback with prefilled WhatsApp link", () => {
  const res = generateChankBotReply("xyz random custom request", baseCtx);
  const wa = res.actions.find((a) => a.type === "whatsapp");
  assert.ok(wa?.href?.includes("wa.me/919656567490"));
  assert.ok(wa?.href?.includes(encodeURIComponent("xyz random custom request")));
});
