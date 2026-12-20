"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error Safari iOS standalone flag
      Boolean(window.navigator.standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    if (sessionStorage.getItem("pwa-banner-dismissed") === "1") {
      setDismissed(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (isStandalone || dismissed) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowIosGuide(true);
  };

  return (
    <>
      <div className="no-print bg-[#00288e] text-white px-3 py-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Download className="w-4 h-4 shrink-0 text-[#6ffbbe]" />
          <span className="font-semibold truncate">
            Pasang Aplikasi Presensi di Layar Utama HP
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstall}
            className="bg-white text-[#00288e] font-bold px-3 py-1 rounded-full hover:bg-blue-50 transition cursor-pointer"
          >
            {isIos ? "Cara Pasang" : "Pasang"}
          </button>
          <button
            type="button"
            aria-label="Tutup banner pemasangan"
            onClick={() => {
              setDismissed(true);
              sessionStorage.setItem("pwa-banner-dismissed", "1");
            }}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#131b2e]">
                Pasang di Layar Utama (Android / iPhone)
              </h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="text-sm text-[#444653] space-y-2.5 list-decimal pl-5">
              <li>
                <strong>iPhone (Safari):</strong> Ketuk ikon{" "}
                <span className="inline-flex items-center gap-1 font-semibold text-[#00288e]">
                  <Share className="w-3.5 h-3.5" /> Bagikan
                </span>{" "}
                di bilah bawah, lalu pilih <strong>Tambah ke Layar Utama</strong>.
              </li>
              <li>
                <strong>Android (Chrome):</strong> Ketuk menu titik tiga di kanan atas,
                lalu pilih <strong>Instal Aplikasi</strong> atau{" "}
                <strong>Tambahkan ke layar utama</strong>.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full h-11 rounded-xl bg-[#1e40af] text-white font-semibold text-sm cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
