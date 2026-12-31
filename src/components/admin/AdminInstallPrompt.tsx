"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "chankile_admin_pwa_dismissed";

export function AdminInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(standalone);
    if (standalone) return;

    // Register service worker for PWA installability
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported environments
      });
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (!dismissed && iosDevice) {
      setShowPopup(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!localStorage.getItem(DISMISS_KEY)) {
        setShowPopup(true);
      }
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowPopup(false);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setShowPopup(false);
        setDeferredPrompt(null);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    setShowPopup(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  if (isStandalone) return null;

  return (
    <>
      {/* Trigger button in case user dismissed or wants to install later */}
      {(deferredPrompt || isIos) && !showPopup && (
        <button
          type="button"
          onClick={() => setShowPopup(true)}
          className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full bg-[#942821] px-3.5 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-[#7b201a] lg:bottom-5"
          title="Download Admin App"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install App</span>
        </button>
      )}

      {/* Install App Popup Modal */}
      {showPopup && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pwa-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#e6d5c3] bg-[#fffaf3] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#942821] text-white shadow-sm">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="admin-pwa-title"
                    className="text-base font-bold text-[#2b1810]"
                  >
                    Download Admin App
                  </h2>
                  <p className="text-xs text-[#6e5544]">
                    Chankile Biriyani Admin Panel
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg p-1 text-[#6e5544] transition hover:bg-[#f3e6d8]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-[#4a3528]">
              Install the admin dashboard on your phone or computer for faster
              access, full-screen view, and quick daily updates.
            </p>

            {isIos && !deferredPrompt ? (
              <div className="mt-4 rounded-xl border border-[#e6d5c3] bg-white p-3 text-xs text-[#4a3528]">
                <p className="flex items-center gap-1.5 font-semibold text-[#2b1810]">
                  <Share className="h-3.5 w-3.5 text-[#942821]" />
                  How to install on iPhone / iPad:
                </p>
                <ol className="mt-1.5 list-inside list-decimal space-y-1">
                  <li>Tap the Share button in Safari.</li>
                  <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;.</li>
                  <li>Tap &ldquo;Add&rdquo; to save the Admin App.</li>
                </ol>
              </div>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#6e5544] transition hover:bg-[#f3e6d8]"
              >
                Not now
              </button>
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing}
                  className="flex items-center gap-1.5 rounded-xl bg-[#942821] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#7b201a] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {installing ? "Installing..." : "Download App"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
