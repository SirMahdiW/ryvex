import { useEffect, useRef } from "react";
import { Activity, AudioLines, Info, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { ScreenHeader, Toggle } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { EQ_BANDS, EQ_MAX, EQ_MIN, EQ_PRESETS, getAnalyser } from "../lib/audioGraph";
import { tr } from "../lib/i18n";

function presetNames(): Record<string, string> {
  return {
  flat: tr("Flat", "تخت"),
  bass: tr("Bass boost", "تقویت بیس"),
  vocal: tr("Vocal", "خواننده"),
  night: tr("Night", "شبانه"),
  electronic: tr("Electronic", "الکترونیک"),
  rock: tr("Rock", "راک"),
  pop: tr("Pop", "پاپ"),
  jazz: tr("Jazz", "جاز"),
  classical: tr("Classical", "کلاسیک"),
  custom: tr("Custom", "دلخواه"),
  };
}

export default function EqualizerScreen() {
  const { equalizer, updateEqualizer, applyPreset } = useUser();
  const { isPlaying, equalizerActive } = usePlayer();
  const barsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const frameRef = useRef(0);

  useEffect(() => {
    const analyser = getAnalyser();
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      const step = Math.max(1, Math.floor(data.length / barsRef.current.length));
      barsRef.current.forEach((bar, index) => {
        if (!bar) return;
        const value = data[index * step] ?? 0;
        bar.style.height = `${Math.max(6, (value / 255) * 100)}%`;
      });
      frameRef.current = requestAnimationFrame(tick);
    };
    if (isPlaying) frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [isPlaying, equalizer.enabled]);

  const changeBand = (index: number, value: number) => {
    const bands = [...equalizer.bands];
    bands[index] = value;
    updateEqualizer({ bands, preset: "custom" });
  };

  const reset = () => {
    applyPreset("flat");
    updateEqualizer({ preamp: 0 });
  };

  const active = equalizer.enabled;

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow={tr("Audio engine", "موتور صدا")}
        title={tr("Equalizer", "اکولایزر")}
        subtitle={
          equalizerActive
            ? tr("A real ten-band graphic equalizer on the Web Audio API. Changes apply to the sound instantly.", "یک اکولایزر گرافیکی واقعی با ده باند روی Web Audio API. تغییرها همان لحظه روی صدا اعمال می‌شوند.")
            : tr("Ten filters from 32 Hz to 16 kHz. This stream plays directly, so processing stays bypassed.", "ده فیلتر بین ۳۲ هرتز تا ۱۶ کیلوهرتز. این استریم مستقیم پخش می‌شود، پس پردازش بی‌اثر می‌ماند.")
        }
        actions={
          <>
            <button type="button" className="btn" onClick={reset}>
              <RotateCcw size={14} /> {tr("Reset", "بازنشانی")}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => updateEqualizer({ enabled: !active })}>
              <Sparkles size={14} /> {active ? tr("Enabled", "فعال است") : tr("Enable EQ", "فعال‌سازی اکولایزر")}
            </button>
          </>
        }
      />

      {equalizerActive ? null : (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-[12px] leading-relaxed text-text-secondary">
          <Info size={16} className="mt-0.5 shrink-0 text-warning" />
          <p>
            <b className="text-text-primary">{tr("The equalizer was bypassed for this stream.", "اکولایزر برای این استریم کنار گذاشته شد.")}</b> {tr("The audio host does not send a CORS header, so it cannot be processed without cutting the sound. The direct stream plays as-is; downloaded tracks are still processed. The curve is saved for when a processable source is available.", "میزبان صدا هدر CORS نمی‌فرستد، بنابراین بدون قطع صدا نمی‌توان آن را پردازش کرد. استریم مستقیم پخش می‌شود؛ آهنگ‌های دانلودشده همچنان پردازش می‌شوند. منحنی برای زمانی که منبع قابل‌پردازش باشد ذخیره می‌ماند.")}
          </p>
        </div>
      )}

      <div className={`glass-panel overflow-hidden ${active ? "" : "opacity-70"}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
              <AudioLines size={20} />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold">{tr("Graphic equalizer", "اکولایزر گرافیکی")}</p>
              <p className="text-[11.5px] text-text-secondary">
                {equalizerActive
                  ? active
                    ? tr("The signal passes through the filter chain.", "سیگنال از زنجیره‌ی فیلترها عبور می‌کند.")
                    : tr("Bypassed. Enable it to hear the curve.", "کنار گذاشته شده. برای شنیدن منحنی فعالش کن.")
                  : tr("The filters are set but not connected to this source.", "فیلترها تنظیم شده‌اند اما به این منبع وصل نیستند.")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-text-muted">{tr("Disabled", "غیرفعال")}</span>
            <Toggle checked={active} onChange={(value) => updateEqualizer({ enabled: value })} label={tr("Equalizer on", "اکولایزر فعال")} />
          </div>
        </div>

        <div className="grid gap-6 p-5 lg:grid-cols-[1fr_260px]">
          <div>
            <div className="flex items-end justify-between gap-1 sm:gap-2">
              {EQ_BANDS.map((frequency, index) => {
                const value = equalizer.bands[index] ?? 0;
                const percent = ((value - EQ_MIN) / (EQ_MAX - EQ_MIN)) * 100;
                return (
                  <div key={frequency} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                    <span className="font-mono text-[10px] text-text-secondary">{value > 0 ? `+${value}` : value}</span>
                    <div className="relative flex h-[168px] w-full items-center justify-center">
                      <span className="absolute bottom-0 top-0 left-1/2 h-full w-[2px] -translate-x-1/2 rounded-full bg-white/[0.07]" />
                      <span
                        className="absolute left-1/2 bottom-0 w-[2px] -translate-x-1/2 rounded-full bg-gradient-to-t from-accent to-accent-2"
                        style={{ height: `${Math.max(0, percent)}%`, opacity: active ? 1 : 0.35 }}
                      />
                      <input
                        type="range"
                        min={EQ_MIN}
                        max={EQ_MAX}
                        step={1}
                        value={value}
                        onChange={(event) => changeBand(index, Number(event.target.value))}
                        aria-label={tr(`Gain at ${frequency} Hz`, `بهره‌ی ${frequency} هرتز`)}
                        className="range absolute left-1/2 top-1/2 w-[168px] -translate-x-1/2 -translate-y-1/2 rotate-[-90deg]"
                        style={{
                          background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${percent}%, rgba(255,255,255,0.1) ${percent}%, rgba(255,255,255,0.1) 100%)`,
                        }}
                      />
                    </div>
                    <span className="whitespace-nowrap font-mono text-[9.5px] text-text-muted">
                      {frequency >= 1000 ? `${frequency / 1000}k` : frequency}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Volume2 size={15} className="text-text-secondary" />
              <span className="text-[11.5px] text-text-secondary">{tr("Preamp", "پیش‌تقویت")}</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={equalizer.preamp}
                onChange={(event) => updateEqualizer({ preamp: Number(event.target.value) })}
                aria-label={tr("Preamp gain", "بهره‌ی پیش‌تقویت")}
                className="range h-1.5 w-full max-w-[320px]"
                style={{
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${((equalizer.preamp + 12) / 24) * 100}%, rgba(255,255,255,0.1) ${((equalizer.preamp + 12) / 24) * 100}%, rgba(255,255,255,0.1) 100%)`,
                }}
              />
              <span className="font-mono text-[11px] text-text-muted">
                {equalizer.preamp > 0 ? `+${equalizer.preamp}` : equalizer.preamp} dB
              </span>
            </div>
          </div>

          <aside className="space-y-3">
            <div className="rounded-2xl border border-border-subtle bg-black/20 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="eyebrow">{tr("Live analyser", "تحلیلگر زنده")}</p>
                <Activity size={13} className={isPlaying ? "text-accent-hover" : "text-text-muted"} />
              </div>
              <div className="flex h-[92px] items-end gap-1">
                {Array.from({ length: 28 }).map((_, index) => (
                  <span
                    key={index}
                    ref={(element) => {
                      barsRef.current[index] = element;
                    }}
                    className="flex-1 rounded-sm bg-gradient-to-t from-accent/40 via-accent to-accent-2"
                    style={{ height: `${10 + ((index * 7) % 40)}%`, opacity: isPlaying ? 1 : 0.35 }}
                  />
                ))}
              </div>
              <p className="mt-2 text-[10.5px] text-text-muted">
                {equalizerActive
                  ? isPlaying
                    ? tr("The signal is read after the equalizer.", "سیگنال بعد از اکولایزر خوانده می‌شود.")
                    : equalizer.enabled
                      ? tr("Start playback to see the spectrum.", "برای دیدن طیف، پخش را شروع کن.")
                      : tr("Equalizer bypassed.", "اکولایزر کنار گذاشته شده.")
                  : tr("There is no analyser for a direct stream.", "برای استریم مستقیم تحلیلگری وجود ندارد.")}
              </p>
            </div>

            <div>
              <p className="eyebrow mb-2">{tr("Presets", "پیش‌تنظیم‌ها")}</p>
              <div className="grid grid-cols-2 gap-2">
                {EQ_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`rounded-xl border px-3 py-2.5 text-right text-[12px] transition-colors ${
                      equalizer.preset === preset.id
                        ? "border-accent bg-accent-soft text-text-primary"
                        : "border-border-subtle text-text-secondary hover:border-border-strong"
                    }`}
                    onClick={() => {
                      applyPreset(preset.id);
                      if (!equalizer.enabled) updateEqualizer({ enabled: true });
                    }}
                  >
                    {presetNames()[preset.id] ?? preset.name}
                  </button>
                ))}
              </div>
              {equalizer.preset === "custom" ? (
                <p className="mt-2 text-[10.5px] text-text-muted">{tr("Custom curve — saved automatically.", "منحنی دلخواه — خودکار ذخیره می‌شود.")}</p>
              ) : null}
            </div>
          </aside>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass-soft p-4">
          <p className="eyebrow mb-1">{tr("Bands", "باندها")}</p>
          <p className="text-[19px] font-semibold">{tr("10", "۱۰")}</p>
          <p className="text-[11px] text-text-secondary">{tr("32 Hz to 16 kHz, peaking filters", "۳۲ هرتز تا ۱۶ کیلوهرتز، فیلترهای پیکینگ")}</p>
        </div>
        <div className="glass-soft p-4">
          <p className="eyebrow mb-1">{tr("Range", "بازه")}</p>
          <p className="text-[19px] font-semibold">{tr("±12 dB", "±۱۲ dB")}</p>
          <p className="text-[11px] text-text-secondary">{tr("With ±12 dB preamp", "به‌همراه پیش‌تقویت ±۱۲ dB")}</p>
        </div>
        <div className="glass-soft p-4">
          <p className="eyebrow mb-1">{tr("Latency", "تأخیر")}</p>
          <p className="text-[19px] font-semibold">{tr("Nearly zero", "تقریباً صفر")}</p>
          <p className="text-[11px] text-text-secondary">{tr("BiquadFilter chain in the browser", "زنجیره‌ی BiquadFilter در مرورگر")}</p>
        </div>
      </div>
    </div>
  );
}
