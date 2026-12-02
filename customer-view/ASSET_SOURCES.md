# Asset provenance — 4 November 2026

User authorised existing official brand website/social imagery. No generated or stock images are used.

| Shipping asset | Source |
| --- | --- |
| `assets/nifayyi/logo.png` | Nifayyi official website https://www.nifayyi.com/ — Wix media `884c16_9f816ba11b0e43edb3c0da4502bfef9e~mv2.png` |
| `assets/nifayyi/logo-theater.png` | Warung Theater logo ("The Warung Theater", green TWT, "Food . Drink . Gathering") from the Reservation page https://www.nifayyi.com/reservation — Wix media `884c16_172afc3efa3449a790830210c6b9890a~mv2.png` (1080x1080, transparent); cropped to the artwork and resized to 640x370 on 17 Nov 2026 (FE-146). The Warung Kafe logo on the same page (`884c16_76ff441f451a40c0873ac269e59d09cd~mv2.png`) is byte-identical to `logo.png`, so no new file. |
| `assets/nifayyi/rooms/section-s.jpg`, `section-s-1.jpg` to `section-s-6.jpg` | Warung Theater Section S (main dining area) photos supplied by the user (WhatsApp images dated 11 Nov 2026, folder `Downloads/section S`), added 17 Nov 2026 (FE-160). Gallery files are the originals (1080x607); `section-s.jpg` is a 960x540 resize of `section-s-1.jpg` for the card cover. |
| `assets/nifayyi/logo-kafe.png` | `logo.png` (above) cropped to its artwork, removing the empty margins, and resized to 640x245 on 17 Nov 2026 (FE-147) so it shows at the same size as the Theater logo. |
| `assets/seloka/logo.png` | Seloka Nasi Lemak official website https://selokanasilemak.com/ — `images/seloka-logo.png` (1154x383, transparent); cropped to the artwork and resized to 640x206 on 25 Nov 2026 (FE-294, user request); staff site. |
| `assets/seloka/outlet-meru.webp`, `assets/seloka/outlet-aeon.webp` | Outlet photos from the official site https://selokanasilemak.com/ (`images/outlet-meru.webp` 1000x1067, `images/outlet-aeon.webp` 1200x797), saved unchanged on 27 Nov 2026 (FE-325). |
| `assets/seloka/favicon.png` | The round sun emblem cut from the official logo (`images/seloka-logo.png`, 1154x383) on a near-white #F6F5F2 circle, 64x64, 27 Nov 2026 (FE-325). |
| `assets/seloka/menu/seloka-meru/*.jpg`, `assets/seloka/menu/seloka-station-18/*.jpg` | Dish listing photos from the public menus (Odaring store 1641 for Meru; Zeoniq e-Order store 9 for Station 18, link from the user), image host `cdn.evoloper.com`, saved unchanged by `tools/import-seloka.py` on 27 Nov 2026 (FE-324). |
| `assets/nifayyi/rooms-240/*` | Smaller copies (longest side 240 px) of the room photos in `rooms/`, made by `tools/make-dish-thumbnails.py` on 1 Dec 2026 (FE-339) for the gallery preview strip. Same source and permission as the original; resized only. |
| `assets/nifayyi/menu-480/**`, `assets/seloka/menu-480/**` | Smaller copies (longest side 480 px) of every dish photo under the matching `menu/` folder, made by `tools/make-dish-thumbnails.py` on 1 Dec 2026 (FE-334) for the menu cards and basket. Same source and permission as the original; resized only. |
| `assets/nifayyi/wordmark.png` | The central NIFAYYI lettering only, cut from `logo.png` and resized to 480x80 on 17 Nov 2026 (FE-147); front page header. |
| `assets/nifayyi/interior.jpg` | Same official website — Wix media `884c16_3f75706e18f84512a624bd596a23d9f5~mv2.jpg`; Fair Park dining room |
| `assets/nifayyi/detail.jpg` | Same official website — Wix media `884c16_951960f1fc844e389ab5598a21a11116~mv2.jpg`; interior lighting, not a food photograph; retained source asset |
| `assets/nifayyi/warung-theater.jpg` | Warung Theater @ Cathay by Nifayyi on Google Maps (entrance under the CATHAY sign); the user saved the thumbnail on 30 November 2026 and the full photo (1506 × 2000) was fetched from the same Google photo ID, resized to 1200 × 1594; replaces the earlier nifayyi.com venue-gallery photo (FE-330, user request). Uploader not checked: confirm the company may use it before go-live |
| `assets/nifayyi/display.ttf` | Gelasio medium, Google Fonts stylesheet https://fonts.googleapis.com/css2?family=Gelasio:wght@400;500&display=swap ; fonts.gstatic.com/s/gelasio/v14/cIfiMaFfvUQxTTqS3iKJkLGbI41wQL86lycs.ttf ; OFL.txt from Google Fonts repository accompanies font |
| `assets/nifayyi/display.woff2` | The same Gelasio file as `display.ttf`, converted to WOFF2 with fontTools on 1 Dec 2026 (FE-336) to cut the download from 101 KB to 41 KB. Format change only; SIL Open Font License 1.1 (`FONT-LICENSE.txt`). |


Nifayyi source evidence remains in design-evidence/. No reference restaurant assets ship.

- Order-type icons (Utensils, ShoppingBag): Lucide icon set via the lucide-react npm package 1.62.0, ISC licence, https://lucide.dev (added 11 Nov 2026).
- `assets/nifayyi/rooms/private-room.jpg`: Warung Theater Private Room, supplied by the user from the restaurant (WhatsApp image 2026-11-11 15.48.33), cropped to 16:9 and resized to 960x540 on 11 Nov 2026.
- `assets/nifayyi/rooms/dining-hall-cover.jpg`: Warung Theater Dining Hall cover, cropped to 16:9 from dining-hall-1.jpg (WhatsApp image 2026-11-11 15.48.48 (1)) on 11 Nov 2026. The earlier 15.54.x photos were Section S, not the Dining Hall, and were removed.
- `assets/nifayyi/rooms/private-room-1..4.jpg` and `dining-hall-1..5.jpg`: room gallery photos supplied by the user from the restaurant (Downloads/gambar private room and gambar dine in, WhatsApp images 11 Nov 2026). Resized to max 1280 px, JPEG quality 80. Videos in those folders not used.
- `assets/nifayyi/interior-800.jpg` and `interior-1600.jpg`: resized copies of `interior.jpg` (11 Nov 2026) so phones load 100 KB instead of 1.1 MB; the site uses these.
- `assets/nifayyi/menu/nifayyi-warung/kjds01.jpg` and `kjds01a.jpg`: SET JIMAT WESTERN and SET JIMAT LOKAL (free drink) photos, the restaurant's own listing images on its public Odaring store 1060 (cdn.evoloper.com, files 01491_KJDS012_... and 01491_KJDS01A2_..., uploaded 28 Oct 2026). Downloaded unchanged (1080x1080 JPEG) on 16 Nov 2026 at the user's request, because the sets had no supplied photo. Use on the site: permission granted by user, 16 Nov 2026.
- `assets/nifayyi/menu/theater-source/19.jpg`, `182.jpg`, `183.jpg` (GELATO PINEAPPLE SORBET, GELATO APPLE PEAR SORBET): restaurant-supplied photos carrying a sparkle mark (Gemini AI image mark) in the bottom-right corner. Cropped to remove the bottom 12% (1254x1673 -> 1254x1472) on 17 Nov 2026 at the user's request (FE-123); no other change. A corner scan of all 327 menu photos found the mark only on these three; marks on white backgrounds would not be visible in the scan.
- `assets/nifayyi/favicon.ico` (16/32/48), `favicon-32.png` and `apple-touch-icon.png` (180): made on 17 Nov 2026 (FE-145, user request) from `logo.png` (Nifayyi official website). The tab icons use the logo's central NIFAYYI wordmark on #F1F1F1; the home-screen icon uses the whole logo.
