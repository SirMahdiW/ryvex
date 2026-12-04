import { useState } from "react";
import { Bell, Check, ChevronRight, CreditCard, Download, Gift, Info, Shield, Sparkles, Star, Zap } from "lucide-react";
import { EmptyState, ScreenHeader, Segmented } from "../components/ui";
import { useNav } from "../context/NavContext";
import { useUser } from "../context/UserContext";
import { relativeTime } from "../lib/format";
import { num, tr } from "../lib/i18n";

function features() {
  return [
    { label: tr("Full-length TapSeda streams", "استریم کامل کاتالوگ TapSeda"), free: true, premium: true, studio: true },
    { label: tr("Unlimited playlists", "پلی‌لیست نامحدود"), free: true, premium: true, studio: true },
    { label: tr("Ten-band equalizer", "اکولایزر ده‌باندی"), free: true, premium: true, studio: true },
    { label: tr("Offline downloads", "دانلود آفلاین"), free: false, premium: true, studio: true },
    { label: tr("Lossless-ready downloads", "دانلود آمادهٔ بدون‌افت"), free: false, premium: false, studio: true },
    { label: tr("Early access to new releases", "دسترسی زودتر به انتشارهای تازه"), free: false, premium: true, studio: true },
    { label: tr("Multiple profiles", "چند پروفایل"), free: false, premium: false, studio: true },
  ];
}

function plans() {
  return [
    {
      id: "free" as const,
      name: tr("Free", "رایگان"),
      price: "0",
      period: tr("forever", "همیشه"),
      icon: Star,
      blurb: tr("Everything you need to listen today.", "هر چیزی که برای شنیدن امروز لازم داری."),
      perks: [
        tr("Full catalogue streaming", "استریم کل کاتالوگ"),
        tr("Favorites and playlists", "موردعلاقه‌ها و پلی‌لیست‌ها"),
        tr("Equalizer and themes", "اکولایزر و پوسته‌ها"),
      ],
    },
    {
      id: "premium" as const,
      name: tr("Premium", "پرمیوم"),
      price: "4.99",
      yearly: "3.99",
      period: tr("per month", "در ماه"),
      icon: Sparkles,
      blurb: tr("Offline listening and early releases.", "شنیدن آفلاین و انتشارهای زودتر."),
      perks: [
        tr("Everything in Free", "همه‌ی امکانات رایگان"),
        tr("Offline downloads", "دانلود آفلاین"),
        tr("Early access drops", "دسترسی زودتر به انتشارها"),
        tr("Priority queue sync", "همگام‌سازی صف با اولویت"),
      ],
      featured: true,
    },
    {
      id: "studio" as const,
      name: tr("Studio", "استودیو"),
      price: "9.99",
      yearly: "7.99",
      period: tr("per month", "در ماه"),
      icon: Zap,
      blurb: tr("For collectors and heavy listeners.", "برای کلکسیونرها و شنوندگان پرشمار."),
      perks: [
        tr("Everything in Premium", "همه‌ی امکانات پرمیوم"),
        tr("Lossless-ready downloads", "دانلود آمادهٔ بدون‌افت"),
        tr("Up to four profiles", "تا چهار پروفایل"),
        tr("Studio presets", "پیش‌تنظیم‌های استودیویی"),
      ],
    },
  ];
}

export function PremiumScreen() {
  const { profile, updateProfile, addNotification, downloads } = useUser();
  const { navigate } = useNav();
  const [cycle, setCycle] = useState<"monthly" | "yearly">(profile.planCycle);
  const [cancelling, setCancelling] = useState(false);
  const [justActivated, setJustActivated] = useState<string | null>(null);

  const activate = (plan: "free" | "premium" | "studio", name: string) => {
    // Studio used to be coerced to Premium, so the Studio card was never
    // current and reappeared as "Activate" right after activating it.
    updateProfile({ plan, planCycle: cycle });
    setJustActivated(plan === "free" ? null : name);
    addNotification({
      title: plan === "free" ? tr("Back on the free plan", "بازگشت به پلن رایگان") : tr(`${name} unlocked locally`, `${name} به‌صورت محلی فعال شد`),
      body:
        plan === "free"
          ? tr(
              "Download limits stay the same; existing offline files are untouched.",
              "محدودیت دانلود تغییر نمی‌کند؛ فایل‌های آفلاین موجود دست‌نخورده می‌مانند.",
            )
          : tr(
              "Demo activation on this device. No card was charged and no server account was created.",
              "فعال‌سازی نمایشی روی این دستگاه. هیچ کارتی شارژ نشد و هیچ حساب سروری ساخته نشد.",
            ),
      kind: "account",
    });
  };

  const allPlans = plans();
  const currentPlanName = profile.plan === "studio" ? tr("Studio", "استودیو") : profile.plan === "premium" ? tr("Premium", "پرمیوم") : tr("Free", "رایگان");
  const cycleName = cycle === "monthly" ? tr("Monthly", "ماهانه") : tr("Yearly", "سالانه");

  return (
    <div className="screen-enter space-y-8">
      <div className="hero">
        <div className="relative z-10 grid gap-6 p-7 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="badge">
              <Sparkles size={11} /> {tr("Membership", "عضویت")}
            </span>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[44px]">
              {tr("Take the music", "موسیقی را")} <span className="gradient-text">{tr("everywhere.", "همه‌جا ببر.")}</span>
            </h1>
            <p className="mt-3 max-w-[480px] text-[12.5px] leading-relaxed text-white/65">
              {tr(
                "Offline downloads, early releases and studio tools. Plans below are a local demonstration — no payment is collected and no card details are requested.",
                "دانلود آفلاین، انتشارهای زودتر و ابزارهای استودیویی. پلن‌های زیر نمایش محلی‌اند — هیچ پرداختی گرفته نمی‌شود و هیچ اطلاعات کارتی درخواست نمی‌شود.",
              )}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="seg bg-black/30">
                <button type="button" data-active={cycle === "monthly"} onClick={() => setCycle("monthly")}>
                  {tr("Monthly", "ماهانه")}
                </button>
                <button type="button" data-active={cycle === "yearly"} onClick={() => setCycle("yearly")}>
                  {tr("Yearly · save 20%", "سالانه · ۲۰٪ تخفیف")}
                </button>
              </div>
              <span className="text-[11px] text-white/55">
                {tr("Current:", "فعلی:")} {currentPlanName}
              </span>
            </div>
          </div>
          <div className="glass hidden rounded-2xl p-5 lg:block">
            <p className="eyebrow mb-2">{tr("Your membership", "عضویت شما")}</p>
            <p className="text-[22px] font-semibold">{currentPlanName}</p>
            <p className="mt-1 text-[11.5px] text-white/60">
              {profile.plan !== "free"
                ? tr(`${cycleName} billing · demo`, `صورتحساب ${cycleName} · نمایشی`)
                : tr("No billing attached", "صورتحسابی متصل نیست")}
            </p>
            <div className="mt-4 space-y-2 text-[11.5px] text-white/70">
              <p className="flex items-center gap-2">
                <Check size={13} />{" "}
                {tr(
                  `${num(downloads.filter((entry) => entry.status === "done").length)} offline tracks`,
                  `${num(downloads.filter((entry) => entry.status === "done").length)} آهنگ آفلاین`,
                )}
              </p>
              <p className="flex items-center gap-2">
                <Check size={13} /> {tr("Local profile, no server copy", "پروفایل محلی، بدون نسخه‌ی سروری")}
              </p>
              <p className="flex items-center gap-2">
                <Check size={13} /> {tr("Theme and EQ settings preserved", "تنظیمات پوسته و اکولایزر حفظ می‌شود")}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {allPlans.map((plan) => {
          const price = cycle === "yearly" && "yearly" in plan ? plan.yearly : plan.price;
          const isCurrent = plan.id === profile.plan;
          return (
            <div
              key={plan.id}
              className={`glass-panel relative flex flex-col p-6 ${plan.featured ? "border-accent/40" : ""}`}
            >
              {plan.featured ? (
                <span className="absolute -top-3 left-6 badge bg-accent text-black">{tr("Most popular", "محبوب‌ترین")}</span>
              ) : null}
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
                <plan.icon size={20} />
              </span>
              <h2 className="mt-4 text-[18px] font-semibold">{plan.name}</h2>
              <p className="text-[11.5px] text-text-secondary">{plan.blurb}</p>
              <p className="mt-4 flex items-end gap-1">
                <span className="text-[32px] font-semibold tracking-[-0.03em]">${price}</span>
                <span className="pb-1 text-[11px] text-text-muted">
                  {plan.id === "free" ? plan.period : cycle === "yearly" ? tr("/ mo, billed yearly", "/ ماه، سالانه") : plan.period}
                </span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-[12px] text-text-secondary">
                {plan.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check size={14} className="mt-0.5 shrink-0 text-accent-hover" /> {perk}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`btn mt-5 w-full ${plan.featured && !isCurrent ? "btn-primary" : ""}`}
                disabled={isCurrent}
                onClick={() => activate(plan.id, plan.name)}
              >
                {isCurrent
                  ? tr("Current plan", "پلن فعلی")
                  : plan.id === "free"
                    ? tr("Switch to Free", "تغییر به رایگان")
                    : tr(`Activate ${plan.name}`, `فعال‌سازی ${plan.name}`)}
              </button>
            </div>
          );
        })}
      </div>

      {justActivated ? (
        <div className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success/[0.07] p-4 text-[12.5px]">
          <Check size={16} className="mt-0.5 shrink-0 text-success" />
          <div>
            <p className="font-semibold">{tr(`${justActivated} is active on this device.`, `${justActivated} روی این دستگاه فعال است.`)}</p>
            <p className="text-text-secondary">
              {tr(
                "Demo mode: no payment method was used and nothing was charged.",
                "حالت نمایشی: هیچ روش پرداختی استفاده نشد و هیچ مبلغی کسر نشد.",
              )}
            </p>
          </div>
        </div>
      ) : null}

      <section className="glass-panel overflow-hidden">
        <div className="border-b border-border-subtle p-5">
          <h2 className="text-[16px] font-semibold">{tr("Compare plans", "مقایسه‌ی پلن‌ها")}</h2>
          <p className="text-[11.5px] text-text-secondary">
            {tr("Feature support by tier. Demo activation applies locally.", "پشتیبانی امکانات به تفکیک سطح. فعال‌سازی نمایشی به‌صورت محلی اعمال می‌شود.")}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-border-subtle text-[10.5px] uppercase tracking-[0.14em] text-text-muted">
                <th className="px-5 py-3 font-medium">{tr("Feature", "امکان")}</th>
                <th className="px-4 py-3 text-center font-medium">{tr("Free", "رایگان")}</th>
                <th className="px-4 py-3 text-center font-medium">{tr("Premium", "پرمیوم")}</th>
                <th className="px-4 py-3 text-center font-medium">{tr("Studio", "استودیو")}</th>
              </tr>
            </thead>
            <tbody>
              {features().map((feature) => (
                <tr key={feature.label} className="border-b border-border-subtle/60 last:border-0">
                  <td className="px-5 py-3 text-text-secondary">{feature.label}</td>
                  {[feature.free, feature.premium, feature.studio].map((supported, index) => (
                    <td key={index} className="px-4 py-3 text-center">
                      {supported ? (
                        <Check size={15} className="mx-auto text-accent-hover" aria-label={tr("Included", "شامل می‌شود")} />
                      ) : (
                        <span className="text-text-muted" aria-label={tr("Not included", "شامل نمی‌شود")}>
                          —
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <div className="mb-2 flex items-center gap-2">
            <Shield size={16} className="text-accent-hover" />
            <h2 className="text-[14px] font-semibold">{tr("How this works", "چطور کار می‌کند")}</h2>
          </div>
          <p className="text-[12px] leading-relaxed text-text-secondary">
            {tr(
              "SirW music has no payments backend. Activating a plan flips a local membership flag so the premium states and offline tools can be demonstrated end to end. No card fields, no charge, no account on a server.",
              "SirW music بک‌اند پرداخت ندارد. فعال‌سازی یک پلن یک پرچم عضویت محلی را تغییر می‌دهد تا حالت‌های پرمیوم و ابزارهای آفلاین به‌صورت سرتاسری نمایش داده شوند. بدون فیلد کارت، بدون پرداخت، بدون حساب روی سرور.",
            )}
          </p>
          <p className="mt-2 flex items-start gap-2 text-[11px] text-text-muted">
            <Info size={13} className="mt-0.5 shrink-0" />{" "}
            {tr(
              "A real checkout would need a payment provider and server-side receipt validation.",
              "یک پرداخت واقعی به درگاه پرداخت و اعتبارسنجی رسید در سمت سرور نیاز دارد.",
            )}
          </p>
        </div>
        <div className="glass-panel p-5">
          <div className="mb-2 flex items-center gap-2">
            <CreditCard size={16} className="text-accent-hover" />
            <h2 className="text-[14px] font-semibold">{tr("Billing details", "جزئیات صورتحساب")}</h2>
          </div>
          <p className="text-[12px] text-text-secondary">{tr("No payment method stored.", "هیچ روش پرداختی ذخیره نشده.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => navigate("downloads")}>
              <Download size={14} /> {tr("Manage downloads", "مدیریت دانلودها")}
            </button>
            {profile.plan !== "free" ? (
              cancelling ? (
                <>
                  <button type="button" className="btn border-danger/40 text-danger" onClick={() => { activate("free", tr("Free", "رایگان")); setCancelling(false); }}>
                    {tr("Confirm downgrade", "تأیید تنزل")}
                  </button>
                  <button type="button" className="btn" onClick={() => setCancelling(false)}>
                    {tr("Keep premium", "نگه‌داشتن پرمیوم")}
                  </button>
                </>
              ) : (
                <button type="button" className="btn" onClick={() => setCancelling(true)}>
                  {tr("Cancel premium", "لغو پرمیوم")}
                </button>
              )
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const KIND_ICON = { release: Sparkles, download: Download, account: Shield, tip: Gift };

export function NotificationsScreen() {
  const { notifications, unreadCount, markAllNotificationsRead, markNotificationRead, clearNotifications } = useUser();
  const { navigate } = useNav();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const shown = filter === "unread" ? notifications.filter((item) => !item.read) : notifications;

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow={tr("Inbox", "صندوق ورودی")}
        title={tr("Notifications", "اعلان‌ها")}
        subtitle={tr(
          `${num(unreadCount)} unread of ${num(notifications.length)}. Release notes, downloads and account messages.`,
          `${num(unreadCount)} خوانده‌نشده از ${num(notifications.length)}. یادداشت انتشار، دانلودها و پیام‌های حساب.`,
        )}
        actions={
          <>
            <button type="button" className="btn" onClick={markAllNotificationsRead} disabled={unreadCount === 0}>
              <Check size={14} /> {tr("Mark all read", "همه خوانده شد")}
            </button>
            <button type="button" className="btn" onClick={clearNotifications} disabled={notifications.length === 0}>
              {tr("Clear", "پاک کردن")}
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: "all", label: tr(`All (${notifications.length})`, `همه (${num(notifications.length)})`) },
            { value: "unread", label: tr(`Unread (${unreadCount})`, `خوانده‌نشده (${num(unreadCount)})`) },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <button type="button" className="btn" onClick={() => navigate("settings")}>
          {tr("Notification settings", "تنظیمات اعلان‌ها")} <ChevronRight size={14} />
        </button>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === "unread" ? tr("You are all caught up", "همه را خوانده‌ای") : tr("No notifications", "اعلانی نیست")}
          body={tr(
            "Downloads and membership changes land here. Nothing is sent to a server.",
            "دانلودها و تغییرات عضویت اینجا می‌آیند. هیچ‌چیز به سرور فرستاده نمی‌شود.",
          )}
          action={
            filter === "unread" ? (
              <button type="button" className="btn" onClick={() => setFilter("all")}>
                {tr("View all", "دیدن همه")}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {shown.map((item) => {
            const Icon = KIND_ICON[item.kind] ?? Bell;
            return (
              <button
                key={item.id}
                type="button"
                className={`glass-panel flex w-full items-start gap-4 p-4 text-left transition-colors hover:border-border-strong ${
                  item.read ? "" : "border-accent/25 bg-accent/[0.04]"
                }`}
                onClick={() => markNotificationRead(item.id)}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold">{item.title}</span>
                    {!item.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-label={tr("Unread", "خوانده‌نشده")} /> : null}
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-relaxed text-text-secondary">{item.body}</span>
                  <span className="mt-1 block text-[10.5px] text-text-muted">{relativeTime(item.at)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
