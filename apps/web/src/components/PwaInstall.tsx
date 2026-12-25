"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstall() {
  const path = usePathname();
  const [prompt, setPrompt] = useState<InstallPrompt>();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstall = () => setPrompt(undefined);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstall);
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstall);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let current = true;
    void navigator.serviceWorker.ready.then(({ active }) => {
      if (current) active?.postMessage({ type: "warm-page", path });
    });
    return () => {
      current = false;
    };
  }, [path]);

  if (!prompt) return null;
  return (
    <button
      type="button"
      onClick={() => {
        setPrompt(undefined);
        void prompt.prompt().catch(() => undefined);
      }}
    >
      Install app
    </button>
  );
}
