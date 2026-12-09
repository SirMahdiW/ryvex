import { useEffect, useState } from "react";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export default function UpdatePrompt() {
  const [available, setAvailable] = useState(false);
  const [version, setVersion] = useState("");
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const isTauri =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    if (!isTauri) return;

    let cancelled = false;
    (async () => {
      try {
        const update = await check();
        if (cancelled || !update) return;
        setVersion(update.version);
        setAvailable(true);
        // store update object globally for install
        (window as any).__ryvexUpdate = update;
      } catch {
        // ignore update errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!available) return null;

  const install = async () => {
    const update = (window as any).__ryvexUpdate;
    if (!update) return;
    setInstalling(true);
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch {
      setInstalling(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border-subtle bg-ink-2 p-4 shadow-lg">
      <p className="text-[13px] font-semibold text-text-primary">
        Update available: {version}
      </p>
      <p className="mt-1 text-[12px] text-text-secondary">
        A new version of RYVEX is ready to install.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={install}
          disabled={installing}
          className="btn btn-primary text-[12px]"
        >
          {installing ? "Installing..." : "Install and restart"}
        </button>
        <button
          type="button"
          onClick={() => setAvailable(false)}
          className="btn text-[12px]"
        >
          Later
        </button>
      </div>
    </div>
  );
}
