import { useState } from "react";
import { Bell, Check, ChevronRight, CreditCard, Download, Gift, Info, Shield, Sparkles, Star, Zap } from "lucide-react";
import { EmptyState, ScreenHeader, Segmented } from "../components/ui";
import { useNav } from "../context/NavContext";
import { useUser } from "../context/UserContext";
import { relativeTime } from "../lib/format";

const FEATURES = [
  { label: "Full-length TapSeda streams", free: true, premium: true, studio: true },
  { label: "Unlimited playlists", free: true, premium: true, studio: true },
  { label: "Ten-band equalizer", free: true, premium: true, studio: true },
  { label: "Offline downloads", free: false, premium: true, studio: true },
  { label: "Lossless-ready downloads", free: false, premium: false, studio: true },
  { label: "Early access to new releases", free: false, premium: true, studio: true },
  { label: "Multiple profiles", free: false, premium: false, studio: true },
];

const PLANS = [
  {
    id: "free" as const,
    name: "Free",
    price: "0",
    period: "forever",
    icon: Star,
    blurb: "Everything you need to listen today.",
    perks: ["Full catalogue streaming", "Favorites and playlists", "Equalizer and themes"],
  },
  {
    id: "premium" as const,
    name: "Premium",
    price: "4.99",
    yearly: "3.99",
    period: "per month",
    icon: Sparkles,
    blurb: "Offline listening and early releases.",
    perks: ["Everything in Free", "Offline downloads", "Early access drops", "Priority queue sync"],
    featured: true,
  },
  {
    id: "studio" as const,
    name: "Studio",
    price: "9.99",
    yearly: "7.99",
    period: "per month",
    icon: Zap,
    blurb: "For collectors and heavy listeners.",
    perks: ["Everything in Premium", "Lossless-ready downloads", "Up to four profiles", "Studio presets"],
  },
];

export function PremiumScreen() {
  const { profile, updateProfile, addNotification, downloads } = useUser();
  const { navigate } = useNav();
  const [cycle, setCycle] = useState<"monthly" | "yearly">(profile.planCycle);
  const [cancelling, setCancelling] = useState(false);
  const [justActivated, setJustActivated] = useState<string | null>(null);

  const activate = (plan: "free" | "premium" | "studio", name: string) => {
    updateProfile({ plan: plan === "free" ? "free" : "premium", planCycle: cycle });
    setJustActivated(plan === "free" ? null : name);
    addNotification({
      title: plan === "free" ? "Back on the free plan" : `${name} unlocked locally`,
      body:
        plan === "free"
          ? "Download limits stay the same; existing offline files are untouched."
          : "Demo activation on this device. No card was charged and no server account was created.",
      kind: "account",
    });
  };

  const currentPlanName = profile.plan === "premium" ? "Premium" : "Free";

  return (
    <div className="screen-enter space-y-8">
      <div className="hero">
        <div className="relative z-10 grid gap-6 p-7 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="badge">
              <Sparkles size={11} /> Membership
            </span>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[44px]">
              Take the music <span className="gradient-text">everywhere.</span>
            </h1>
            <p className="mt-3 max-w-[480px] text-[12.5px] leading-relaxed text-white/65">
              Offline downloads, early releases and studio tools. Plans below are a local demonstration — no payment is
              collected and no card details are requested.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="seg bg-black/30">
                <button type="button" data-active={cycle === "monthly"} onClick={() => setCycle("monthly")}>
                  Monthly
                </button>
                <button type="button" data-active={cycle === "yearly"} onClick={() => setCycle("yearly")}>
                  Yearly · save 20%
                </button>
              </div>
              <span className="text-[11px] text-white/55">Current: {currentPlanName}</span>
            </div>
          </div>
          <div className="glass hidden rounded-2xl p-5 lg:block">
            <p className="eyebrow mb-2">Your membership</p>
            <p className="text-[22px] font-semibold">{currentPlanName}</p>
            <p className="mt-1 text-[11.5px] text-white/60">
              {profile.plan === "premium" ? `${cycle} billing · demo` : "No billing attached"}
            </p>
            <div className="mt-4 space-y-2 text-[11.5px] text-white/70">
              <p className="flex items-center gap-2">
                <Check size={13} /> {downloads.filter((entry) => entry.status === "done").length} offline tracks
              </p>
              <p className="flex items-center gap-2">
                <Check size={13} /> Local profile, no server copy
              </p>
              <p className="flex items-center gap-2">
                <Check size={13} /> Theme and EQ settings preserved
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = cycle === "yearly" && "yearly" in plan ? plan.yearly : plan.price;
          const isCurrent = plan.id === "free" ? profile.plan === "free" : profile.plan === "premium";
          return (
            <div
              key={plan.id}
              className={`glass-panel relative flex flex-col p-6 ${plan.featured ? "border-accent/40" : ""}`}
            >
              {plan.featured ? (
                <span className="absolute -top-3 left-6 badge bg-accent text-white">Most popular</span>
              ) : null}
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
                <plan.icon size={20} />
              </span>
              <h2 className="mt-4 text-[18px] font-semibold">{plan.name}</h2>
              <p className="text-[11.5px] text-text-secondary">{plan.blurb}</p>
              <p className="mt-4 flex items-end gap-1">
                <span className="text-[32px] font-semibold tracking-[-0.03em]">${price}</span>
                <span className="pb-1 text-[11px] text-text-muted">{plan.id === "free" ? plan.period : cycle === "yearly" ? "/ mo, billed yearly" : plan.period}</span>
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
                {isCurrent ? "Current plan" : plan.id === "free" ? "Switch to Free" : `Activate ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {justActivated ? (
        <div className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success/[0.07] p-4 text-[12.5px]">
          <Check size={16} className="mt-0.5 shrink-0 text-success" />
          <div>
            <p className="font-semibold">{justActivated} is active on this device.</p>
            <p className="text-text-secondary">Demo mode: no payment method was used and nothing was charged.</p>
          </div>
        </div>
      ) : null}

      <section className="glass-panel overflow-hidden">
        <div className="border-b border-border-subtle p-5">
          <h2 className="text-[16px] font-semibold">Compare plans</h2>
          <p className="text-[11.5px] text-text-secondary">Feature support by tier. Demo activation applies locally.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-border-subtle text-[10.5px] uppercase tracking-[0.14em] text-text-muted">
                <th className="px-5 py-3 font-medium">Feature</th>
                <th className="px-4 py-3 text-center font-medium">Free</th>
                <th className="px-4 py-3 text-center font-medium">Premium</th>
                <th className="px-4 py-3 text-center font-medium">Studio</th>
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((feature) => (
                <tr key={feature.label} className="border-b border-border-subtle/60 last:border-0">
                  <td className="px-5 py-3 text-text-secondary">{feature.label}</td>
                  {[feature.free, feature.premium, feature.studio].map((supported, index) => (
                    <td key={index} className="px-4 py-3 text-center">
                      {supported ? (
                        <Check size={15} className="mx-auto text-accent-hover" aria-label="Included" />
                      ) : (
                        <span className="text-text-muted" aria-label="Not included">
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
            <h2 className="text-[14px] font-semibold">How this works</h2>
          </div>
          <p className="text-[12px] leading-relaxed text-text-secondary">
            SirW music has no payments backend. Activating a plan flips a local membership flag so the premium states
            and offline tools can be demonstrated end to end. No card fields, no charge, no account on a server.
          </p>
          <p className="mt-2 flex items-start gap-2 text-[11px] text-text-muted">
            <Info size={13} className="mt-0.5 shrink-0" /> A real checkout would need a payment provider and server-side
            receipt validation.
          </p>
        </div>
        <div className="glass-panel p-5">
          <div className="mb-2 flex items-center gap-2">
            <CreditCard size={16} className="text-accent-hover" />
            <h2 className="text-[14px] font-semibold">Billing details</h2>
          </div>
          <p className="text-[12px] text-text-secondary">No payment method stored.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => navigate("downloads")}>
              <Download size={14} /> Manage downloads
            </button>
            {profile.plan === "premium" ? (
              cancelling ? (
                <>
                  <button type="button" className="btn border-danger/40 text-danger" onClick={() => { activate("free", "Free"); setCancelling(false); }}>
                    Confirm downgrade
                  </button>
                  <button type="button" className="btn" onClick={() => setCancelling(false)}>
                    Keep premium
                  </button>
                </>
              ) : (
                <button type="button" className="btn" onClick={() => setCancelling(true)}>
                  Cancel premium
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
        eyebrow="Inbox"
        title="Notifications"
        subtitle={`${unreadCount} unread of ${notifications.length}. Release notes, downloads and account messages.`}
        actions={
          <>
            <button type="button" className="btn" onClick={markAllNotificationsRead} disabled={unreadCount === 0}>
              <Check size={14} /> Mark all read
            </button>
            <button type="button" className="btn" onClick={clearNotifications} disabled={notifications.length === 0}>
              Clear
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: "all", label: `All (${notifications.length})` },
            { value: "unread", label: `Unread (${unreadCount})` },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <button type="button" className="btn" onClick={() => navigate("settings")}>
          Notification settings <ChevronRight size={14} />
        </button>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === "unread" ? "You are all caught up" : "No notifications"}
          body="Downloads and membership changes land here. Nothing is sent to a server."
          action={
            filter === "unread" ? (
              <button type="button" className="btn" onClick={() => setFilter("all")}>
                View all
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
                    {!item.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" /> : null}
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
