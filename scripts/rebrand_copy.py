"""Replace user-facing catalogue-provider wording with neutral RYVEX wording.

Technical identifiers (source: "tapseda", API URLs, comments) are untouched.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PAIRS = {
    "src/screens/DiscoveryScreens.tsx": [
        ("tracks in the live TapSeda catalogue. Sort, filter by genre and keep exploring.",
         "tracks in the live catalogue. Sort, filter by genre and keep exploring."),
        ("قطعه در کاتالوگ زندهٔ TapSeda. مرتب کن", "قطعه در کاتالوگ زنده. مرتب کن"),
        ("Every genre TapSeda publishes, with the artists in each one.",
         "Every genre in the catalogue, with the artists in each one."),
        ("همهٔ سبک‌هایی که TapSeda منتشر می‌کند، همراه با هنرمندان هر کدام.",
         "همهٔ سبک‌های کاتالوگ، همراه با هنرمندان هر کدام."),
        ("Artists published by TapSeda in this genre.", "Artists published in this genre."),
        ("هنرمندانی که TapSeda در این سبک منتشر کرده است.", "هنرمندانی که در این سبک منتشر کرده‌اند."),
        ("TapSeda has no playable tracks listed for this artist yet.",
         "No playable tracks are listed for this artist yet."),
        ("TapSeda هنوز قطعهٔ قابل‌پخشی برای این هنرمند ثبت نکرده است.",
         "هنوز قطعهٔ قابل‌پخشی برای این هنرمند ثبت نشده است."),
        ("publishes on TapSeda. Play counts and releases below come from the public JSON catalogue, not a separate biography API.",
         "publishes in the catalogue. Play counts and releases below come from the public JSON catalogue, not a separate biography API."),
        ("در TapSeda منتشر می‌کند.", "در کاتالوگ منتشر می‌کند."),
        ("This track could not be loaded from TapSeda.", "This track could not be loaded from the catalogue."),
        ("این قطعه از TapSeda بارگذاری نشد.", "این قطعه از کاتالوگ بارگذاری نشد."),
    ],
    "src/screens/MixScreens.tsx": [
        ('tr("From TapSeda", "از تپ‌صدا")', 'tr("From the catalogue", "از کاتالوگ")'),
        ("TapSeda DJs and remixers; fresh takes on tracks you love.",
         "DJs and remixers; fresh takes on tracks you love."),
        ("دی‌جی‌ها و ریمیکس‌کننده‌های تپ‌صدا؛", "دی‌جی‌ها و ریمیکس‌کننده‌ها؛"),
    ],
    "src/screens/NowPlayingScreen.tsx": [
        ('tr("Verified artist on TapSeda. ", "هنرمند تأییدشده در TapSeda. ")',
         'tr("Verified artist. ", "هنرمند تأییدشده. ")'),
    ],
    "src/screens/PublicPlaylistScreens.tsx": [
        ('tr("From TapSeda", "از تپ‌صدا")', 'tr("From the catalogue", "از کاتالوگ")'),
        ("Curated TapSeda collections; from rap and pop to remixes and instrumentals.",
         "Curated collections; from rap and pop to remixes and instrumentals."),
        ("مجموعه‌های دست‌چین‌شده‌ی تپ‌صدا؛", "مجموعه‌های دست‌چین‌شده؛"),
        ('{tr("TapSeda", "تپ‌صدا")}', '{tr("Catalogue", "کاتالوگ")}'),
    ],
    "src/screens/SearchScreen.tsx": [
        ('tr("Nothing found on TapSeda", "چیزی در تپ‌صدا پیدا نشد")',
         'tr("Nothing found in the catalogue", "چیزی در کاتالوگ پیدا نشد")'),
    ],
    "src/screens/home/WebHome.tsx": [
        ('tr("TapSeda catalogue · full-length streams", "کاتالوگ تپ‌صدا · استریم کامل")',
         'tr("Full-length streams · no account needed", "استریم کامل · بدون نیاز به حساب")'),
    ],
    "src/screens/QueueScreen.tsx": [
        ('tr("Distinct TapSeda rows", "ردیف‌های متمایز تپ‌صدا")',
         'tr("Distinct catalogue rows", "ردیف‌های متمایز کاتالوگ")'),
    ],
    "src/screens/PremiumScreens.tsx": [
        ('tr("Full-length TapSeda streams", "استریم کامل کاتالوگ TapSeda")',
         'tr("Full-length catalogue streams", "استریم کامل کاتالوگ")'),
    ],
    "src/screens/home/DesktopHome.tsx": [
        ("From the live TapSeda catalogue · ", "From the live catalogue · "),
        ("از کاتالوگ زنده‌ی تپ‌صدا · ", "از کاتالوگ زنده · "),
        ('tr("Curated TapSeda collections", "مجموعه‌های منتخب تپ‌صدا")',
         'tr("Curated collections", "مجموعه‌های منتخب")'),
    ],
}


def main() -> None:
    changed = 0
    for rel, pairs in PAIRS.items():
        path = ROOT / rel
        text = path.read_text(encoding="utf-8")
        for old, new in pairs:
            if old not in text:
                print("MISS", rel, old[:50])
                continue
            text = text.replace(old, new)
            changed += 1
        path.write_text(text, encoding="utf-8")
    print("replacements:", changed)


if __name__ == "__main__":
    main()
