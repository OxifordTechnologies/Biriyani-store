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

function CuteChefBotAvatar({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="botBg" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#fff3d6" />
          <stop offset="55%" stopColor="#f3c778" />
          <stop offset="100%" stopColor="#c97d28" />
        </radialGradient>
        <linearGradient id="botShell" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f6eee4" />
          <stop offset="100%" stopColor="#dfd1c2" />
        </linearGradient>
        <linearGradient id="botVisor" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2e2320" />
          <stop offset="100%" stopColor="#140e0d" />
        </linearGradient>
        <linearGradient id="botHat" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#efe6da" />
        </linearGradient>
      </defs>

      {/* Tuckable outer limbs, belly & hat (tuck inside during jump-spin) */}
      <g className="cute-bot-limbs">
        {/* Cute chubby rounded body */}
        <path
          d="M36 92 C36 80, 84 80, 84 92 C86 106, 76 115, 60 115 C44 115, 34 106, 36 92 Z"
          fill="url(#botShell)"
        />
        {/* Crimson chef scarf / collar */}
        <path
          d="M42 90 Q60 99 78 90 L75 99 Q60 107 45 99 Z"
          fill="#9b241d"
        />
        <circle cx="60" cy="96" r="4.5" fill="#f5c54e" />

        {/* Cute waving little hand */}
        <g className="cute-bot-hand">
          <ellipse cx="26" cy="88" rx="8" ry="10" fill="url(#botShell)" transform="rotate(-22 26 88)" />
          <circle cx="25" cy="87" r="3" fill="#f5c54e" opacity="0.6" />
        </g>
        <ellipse cx="94" cy="95" rx="7" ry="9" fill="url(#botShell)" transform="rotate(18 94 95)" />

        {/* Ear pods */}
        <rect x="19" y="54" width="10" height="20" rx="5" fill="#9b241d" />
        <rect x="21" y="58" width="4" height="12" rx="2" fill="#f5c54e" />
        <rect x="91" y="54" width="10" height="20" rx="5" fill="#9b241d" />
        <rect x="95" y="58" width="4" height="12" rx="2" fill="#f5c54e" />
      </g>

      {/* Chibi Head */}
      <rect
        x="24"
        y="34"
        width="72"
        height="56"
        rx="26"
        fill="url(#botShell)"
      />
      {/* Green online light fixed on the robot's head */}
      <circle
        cx="89"
        cy="41"
        r="6.2"
        fill="#1ed760"
        stroke="#16100e"
        strokeWidth="2.4"
      />

      {/* Glossy dark visor */}
      <rect
        x="32"
        y="43"
        width="56"
        height="38"
        rx="17"
        fill="url(#botVisor)"
      />
      {/* Visor glass highlight */}
      <path
        d="M40 47 Q60 44 80 47"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Big cute sparkling eyes */}
      <g className="cute-bot-eyes">
        <circle cx="47" cy="60" r="6.2" fill="#ffd97d" />
        <circle cx="45" cy="58" r="2.2" fill="#ffffff" />
        <circle cx="49" cy="62" r="1" fill="#ffffff" />

        <circle cx="73" cy="60" r="6.2" fill="#ffd97d" />
        <circle cx="71" cy="58" r="2.2" fill="#ffffff" />
        <circle cx="75" cy="62" r="1" fill="#ffffff" />
      </g>

      {/* Rosy cheeks */}
      <ellipse cx="39" cy="69" rx="4.2" ry="2.4" fill="#ff7b7b" opacity="0.72" />
      <ellipse cx="81" cy="69" rx="4.2" ry="2.4" fill="#ff7b7b" opacity="0.72" />

      {/* Cute happy smile */}
      <path
        d="M54 68 Q60 74 66 68"
        stroke="#ffd97d"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />

      {/* Puffy Chef Hat (also tucks in during spin) */}
      <g className="cute-bot-hat cute-bot-limbs">
        <path
          d="M39 34 C33 25, 41 14, 51 16 C55 9, 65 9, 69 16 C79 14, 87 25, 81 34 Z"
          fill="url(#botHat)"
          stroke="#e5d7c6"
          strokeWidth="1.2"
        />
        <rect x="39" y="31" width="42" height="7" rx="3" fill="#ffffff" stroke="#e5d7c6" strokeWidth="1" />
        <rect x="40" y="34" width="40" height="2.6" rx="1.3" fill="#d99335" />
      </g>
    </svg>
  );
}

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
      dismissedUntil > Date.now() ? dismissedUntil - Date.now() + 500 : 30000;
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
                <CuteChefBotAvatar className="w-full h-full" />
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
                  <CuteChefBotAvatar className="bot-mini-avatar" />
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
                <CuteChefBotAvatar className="bot-mini-avatar" />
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
                <CuteChefBotAvatar className="bot-launcher-img" />
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
}
