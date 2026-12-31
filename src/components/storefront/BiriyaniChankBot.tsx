"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Phone,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import {
  generateChankBotReply,
  type BotAction,
  type BotReply,
} from "@/lib/chank-bot";
import type { PublicMenuItem, PublicSiteSettings } from "@/lib/settings";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: BotAction[];
  suggestions?: string[];
}

interface BiriyaniChankBotProps {
  settings: PublicSiteSettings;
  menu: PublicMenuItem[];
  orderingOpen: boolean;
  cartCount: number;
  showTop: boolean;
  onScrollTop: () => void;
  onAddToCart: (slug: string, qty: number) => void;
}

const BOT_AVATAR_SRC = "/assets/images/chank-bot-avatar.jpg";

const NUDGE_MESSAGES = [
  {
    title: "ഹായ്! ഞാൻ സഹായിക്കണോ? 🍛",
    sub: "വില, ഓർഡർ, ഡെലിവറി — ടാപ്പ് ചെയ്യൂ",
  },
  {
    title: "ചൂടോടെ ബിരിയാണി വേണോ? ഞാൻ സഹായിക്കണോ?",
    sub: "ഇന്നത്തെ ഫ്രഷ് ബാച്ചും വിലയും അറിയാം",
  },
  {
    title: "പാർട്ടി ഓർഡറോ ഡെലിവറിയോ? ഞാൻ സഹായിക്കണോ?",
    sub: "മലയാളത്തിലോ English-ലോ ചോദിക്കാം",
  },
];

function createWelcomeMessage(
  lang: "en" | "ml",
  settings: PublicSiteSettings,
): ChatMessage {
  if (lang === "ml") {
    return {
      id: "welcome-ml",
      role: "assistant",
      content: `നമസ്കാരം! ഞാൻ ബിരിയാണി ചങ്ക് ബോട്ട് 😊\n${settings.businessNameMl}-ലെ വില, ഇന്നത്തെ ലഭ്യത, ഡെലിവറി, സമയം, പാർട്ടി ഓർഡർ — എന്തുവേണമെങ്കിലും ചോദിക്കാം.`,
      suggestions: [
        "🍛 വില എത്ര?",
        "🔥 ഇന്ന് ഉണ്ടോ?",
        "🛵 ഡെലിവറി",
        "⏰ സമയം",
        "🎉 പാർട്ടി ഓർഡർ",
        "✨ എങ്ങനെ ഓർഡർ ചെയ്യാം?",
      ],
    };
  }
  return {
    id: "welcome-en",
    role: "assistant",
    content: `Hi! I'm Biriyani Chank Bot 😊\nAsk me anything about ${settings.businessName} — price, today's availability, delivery, opening hours, or party orders!`,
    suggestions: [
      "🍛 Price per plate?",
      "🔥 Available today?",
      "🛵 Delivery details",
      "⏰ Opening hours",
      "🎉 Party orders",
      "✨ How to order?",
    ],
  };
}

export function BiriyaniChankBot({
  settings,
  menu,
  orderingOpen,
  cartCount,
  showTop,
  onScrollTop,
  onAddToCart,
}: BiriyaniChankBotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [botLang, setBotLang] = useState<"en" | "ml">("ml");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage("ml", settings),
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Periodic nudge popup state (starts false for hydration safety)
  const [nudgeVisible, setNudgeVisible] = useState(false);
  const [nudgeIndex, setNudgeIndex] = useState(0);
  const [dismissedUntil, setDismissedUntil] = useState(0);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cycleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phoneDigits = settings.phone.replace(/\s+/g, "");

  // Manage periodic nudge bubble
  useEffect(() => {
    if (isOpen) {
      setNudgeVisible(false);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (cycleTimerRef.current) clearTimeout(cycleTimerRef.current);
      return;
    }

    const scheduleNext = (delayMs: number) => {
      if (cycleTimerRef.current) clearTimeout(cycleTimerRef.current);
      cycleTimerRef.current = setTimeout(() => {
        if (Date.now() < dismissedUntil) {
          scheduleNext(dismissedUntil - Date.now() + 500);
          return;
        }
        setNudgeVisible(true);
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => {
          setNudgeVisible(false);
          setNudgeIndex((i) => (i + 1) % NUDGE_MESSAGES.length);
          scheduleNext(26000);
        }, 7800);
      }, delayMs);
    };

    const initialWait =
      dismissedUntil > Date.now() ? dismissedUntil - Date.now() + 500 : 2800;
    scheduleNext(initialWait);

    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (cycleTimerRef.current) clearTimeout(cycleTimerRef.current);
    };
  }, [isOpen, dismissedUntil]);

  // Escape key closes chat panel
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Focus input & auto-scroll messages
  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [isOpen, messages, sending]);

  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) setNudgeVisible(false);
      return next;
    });
  };

  const handleDismissNudge = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNudgeVisible(false);
    setDismissedUntil(Date.now() + 90000);
  };

  const handleSwitchLang = (nextLang: "en" | "ml") => {
    setBotLang(nextLang);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith("welcome-")) {
        return [createWelcomeMessage(nextLang, settings)];
      }
      return prev;
    });
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).replace(/^[^\p{L}\p{N}]+/u, "").trim();
    if (!text || sending) return;

    const displayText = (textToSend ?? input).trim();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: displayText,
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => !m.id.startsWith("welcome-"))
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          lang: botLang,
          history: nextHistory,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as BotReply;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          actions: data.actions,
          suggestions: data.suggestions,
        },
      ]);
    } catch {
      const fallback = generateChankBotReply(
        text,
        { settings, menu, orderingOpen },
        botLang,
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: fallback.reply,
          actions: fallback.actions,
          suggestions: fallback.suggestions,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleAction = (action: BotAction) => {
    if (action.type === "add_to_cart" && action.slug && action.qty) {
      onAddToCart(action.slug, action.qty);
      return;
    }
    if (action.type === "scroll" && action.target) {
      const el = document.querySelector(action.target);
      el?.scrollIntoView({ behavior: "smooth" });
      if (window.innerWidth <= 760) setIsOpen(false);
      return;
    }
    if ((action.type === "whatsapp" || action.type === "call") && action.href) {
      if (action.type === "whatsapp") {
        window.open(action.href, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = action.href;
      }
    }
  };

  const currentNudge = NUDGE_MESSAGES[nudgeIndex];
  const lastAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const quickSuggestions = lastAssistant?.suggestions ?? [];

  return (
    <>
      {isOpen ? (
        <aside
          className="chank-bot-panel"
          data-bot-lang={botLang}
          lang={botLang}
          role="dialog"
          aria-label="Biriyani Chank Bot"
        >
          <div className="bot-header">
            <div className="bot-header-id">
              <div className="bot-avatar">
                <img src={BOT_AVATAR_SRC} alt="Biriyani Chank Bot mascot" />
                <span className="bot-avatar-dot" aria-hidden="true" />
              </div>
              <div>
                <b>
                  {botLang === "ml"
                    ? "ബിരിയാണി ചങ്ക് ബോട്ട്"
                    : "Biriyani Chank Bot"}
                </b>
                <small>
                  <Sparkles size={11} aria-hidden="true" />
                  <span>
                    {orderingOpen
                      ? botLang === "ml"
                        ? "ഓൺലൈൻ • ഉടൻ മറുപടി"
                        : "Online • Instant reply"
                      : botLang === "ml"
                        ? "ഓൺലൈൻ • സഹായിക്കാൻ തയ്യാറാണ്"
                        : "Online • Ready to help"}
                  </span>
                </small>
              </div>
            </div>

            <div className="bot-header-actions">
              <div
                className="bot-lang-toggle"
                role="group"
                aria-label="Bot language"
              >
                <button
                  type="button"
                  className={botLang === "en" ? "active" : undefined}
                  onClick={() => handleSwitchLang("en")}
                >
                  EN
                </button>
                <button
                  type="button"
                  className={botLang === "ml" ? "active" : undefined}
                  onClick={() => handleSwitchLang("ml")}
                >
                  മല
                </button>
              </div>
              <button
                type="button"
                className="bot-close-btn"
                aria-label="Close chat"
                onClick={() => setIsOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="bot-messages" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`bot-msg-row ${msg.role === "user" ? "is-user" : "is-bot"}`}
              >
                {msg.role === "assistant" ? (
                  <img
                    className="bot-mini-avatar"
                    src={BOT_AVATAR_SRC}
                    alt=""
                    aria-hidden="true"
                  />
                ) : null}
                <div className="bot-bubble">
                  <p>{msg.content}</p>
                  {msg.actions && msg.actions.length > 0 ? (
                    <div className="bot-actions">
                      {msg.actions.map((action, idx) => (
                        <button
                          key={`${msg.id}-act-${idx}`}
                          type="button"
                          className={`bot-action-btn${action.type === "add_to_cart" ? " is-primary" : ""}${action.type === "whatsapp" ? " is-wa" : ""}`}
                          onClick={() => handleAction(action)}
                        >
                          {action.type === "add_to_cart" ? (
                            <ShoppingBag size={13} aria-hidden="true" />
                          ) : action.type === "call" ? (
                            <Phone size={13} aria-hidden="true" />
                          ) : (
                            <ArrowRight size={13} aria-hidden="true" />
                          )}
                          <span>{action.label}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {sending ? (
              <div className="bot-msg-row is-bot">
                <img
                  className="bot-mini-avatar"
                  src={BOT_AVATAR_SRC}
                  alt=""
                  aria-hidden="true"
                />
                <div className="bot-bubble bot-typing" aria-label="Typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ) : null}

            <div ref={listEndRef} />
          </div>

          {quickSuggestions.length > 0 ? (
            <div className="bot-suggestions" aria-label="Quick questions">
              {quickSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="bot-chip"
                  disabled={sending}
                  onClick={() => sendMessage(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}

          <form
            className="bot-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              maxLength={600}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                botLang === "ml"
                  ? "എന്തെങ്കിലും ചോദിക്കാം..."
                  : "Ask price, delivery, timing..."
              }
              aria-label="Message Biriyani Chank Bot"
            />
            <button
              type="submit"
              className="bot-send-btn"
              disabled={!input.trim() || sending}
              aria-label="Send message"
            >
              <Send size={16} aria-hidden="true" />
            </button>
          </form>
        </aside>
      ) : null}

      <div className={`float-dock${cartCount > 0 ? " float-lifted" : ""}`}>
        {showTop ? (
          <button
            type="button"
            className="float-top-btn"
            aria-label="Back to top"
            title="Back to top"
            onClick={onScrollTop}
          >
            <ArrowUp size={17} aria-hidden="true" />
          </button>
        ) : null}

        <div className="float-contact-pill" aria-label="Quick contact">
          <a
            className="float-icon-btn call"
            href={`tel:${phoneDigits}`}
            aria-label={`Call ${settings.phone}`}
            title={`Call ${settings.phone}`}
          >
            <Phone size={18} aria-hidden="true" />
          </a>
          <span className="float-pill-divider" aria-hidden="true" />
          <a
            className="float-icon-btn whatsapp"
            href={`https://wa.me/${settings.whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp +${settings.whatsappNumber}`}
            title="Chat on WhatsApp"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M20.2 11.6a8.1 8.1 0 0 1-11.9 7.1L4 20l1.3-4.1a8.1 8.1 0 1 1 14.9-4.3z" />
              <path d="M8.2 8.3c.2-.4.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.3.1.5-.1.7l-.5.6c-.2.2-.2.4-.1.6.5 1 1.3 1.7 2.3 2.2.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.6c0 .3-.2.6-.5.7-.7.3-1.5.3-2.3.1-1.2-.3-2.5-1.1-3.6-2.1-1.1-1.1-1.8-2.3-2.1-3.5-.2-.7-.2-1.3.1-1.8z" />
            </svg>
          </a>
        </div>

        <div className="bot-launcher-wrap">
          {nudgeVisible && !isOpen ? (
            <div
              className="bot-nudge"
              data-bot-lang="ml"
              lang="ml"
              role="status"
              aria-live="polite"
              onClick={handleToggleOpen}
            >
              <button
                type="button"
                className="bot-nudge-close"
                aria-label="Dismiss help message"
                onClick={handleDismissNudge}
              >
                <X size={12} aria-hidden="true" />
              </button>
              <span className="bot-nudge-kicker">
                <span className="bot-nudge-dot" aria-hidden="true" />
                Biriyani Chank Bot
              </span>
              <strong>{currentNudge.title}</strong>
              <span className="bot-nudge-sub">{currentNudge.sub}</span>
            </div>
          ) : null}

          <button
            type="button"
            className={`bot-launcher${isOpen ? " is-open" : ""}`}
            aria-label={
              isOpen ? "Close Biriyani Chank Bot" : "Open Biriyani Chank Bot"
            }
            aria-expanded={isOpen}
            title="Biriyani Chank Bot"
            onClick={handleToggleOpen}
          >
            {isOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <>
                <span className="bot-launcher-ring" aria-hidden="true" />
                <img
                  className="bot-launcher-img"
                  src={BOT_AVATAR_SRC}
                  alt="Biriyani Chank Bot"
                />
                <span className="bot-online-dot" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
}
