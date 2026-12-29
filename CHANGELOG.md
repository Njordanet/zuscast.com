# Changelog

All notable changes to `zuscast.com` will be documented in this file.

## [v1.16.2] - 2026-12-29

### Updated Terms for Individual, Family & Lifetime Plans
- **Terms of Use**: Added Individual and Family Sharing subscription details, updated Lifetime to a one-person purchase, and clarified cross-platform account linking for up to 5 Apple Family Sharing members plus the purchaser.

## [v1.16.1] - 2026-12-28

### Clearer Privacy Policy
- **Purchases**: The privacy policy now explains what we keep about purchases for our sales totals, and that these records don't include your name, email, account, device, or your device's location.

## [v1.16.0] - 2026-12-28

### New Liquid Glass Look
- **Matches the App**: Cards, search, buttons, menus, radar controls, detail sheets, and settings now share the app's glass, with a curved white edge and frosted white selections.
- **Light & Dark Glass**: Light is a clear azure that lets the sky through, and dark is a near-black smoke. Both follow your Appearance setting.
- **Easier to Read**: Small labels and status badges have stronger contrast on bright days, and the glass turns nearly solid if your device is set to reduce transparency.
- **Matching Pages**: The privacy, support, and terms pages have the same look.

## [v1.15.2] - 2026-12-28

### Clearer Privacy Policy
- **Location**: The privacy policy now explains which features keep a location rounded to about 1 km, how it is linked to a device, and when it is removed.
- **Weather Reports**: It also explains that weather and app reports are saved without your account.

## [v1.15.1] - 2026-12-27

### Updated Terms & Privacy Policy
- **Pro Without an Account**: The terms and privacy policy now explain that ZüsCast Pro can be bought, used, and restored without an account, and how a purchase is linked if you sign in.
- **Diagnostics Choice**: The privacy policy now explains that anonymous analytics and crash reports can both be turned off in the app.

## [v1.15.0] - 2026-12-24

### Richer Moon Tile
- **Accurate Moon Times**: The moon tile now shows moonrise or moonset for your location, and says so on nights when the moon doesn't rise.
- **Supermoon & Eclipse Badges**: A gold badge appears on supermoon nights and when a lunar eclipse is visible from your location.
- **New Moon Details**: Tap the tile to see the moon's path across the sky, where to look now, its distance from Earth drawn to scale, expected clouds, and the next full moon, new moon and total lunar eclipse.

## [v1.14.0] - 2026-12-22

### Daily Rainfall Totals in 10-Day Forecast
- **10-Day Rainfall Totals**: Rainy days now display expected daily rainfall directly beneath the precipitation percentage with a clean droplet indicator, matching snowfall totals.
- **Snow Priority & Unit Support**: Snow and sleet totals take priority on wintry days, while rainfall totals automatically follow your Imperial (`"`) or Metric (`mm`) precipitation unit setting.
- **Expanded Day Drawer Context**: Opening a rainy day in the 10-Day Forecast now includes daily rainfall totals in the summary narrative, including remaining expected rain for Today.

## [v1.13.2] - 2026-12-20

### ZüsCast Now on the App Store
- **App Store Link**: The footer badge now links directly to the ZüsCast listing on the iOS App Store.
- **Safari App Banner**: iPhone visitors in Safari see a banner to open or download the ZüsCast app.

## [v1.13.1] - 2026-12-14

### Consistent Wintry Mix & 24h Precipitation Details
- **Aligned Wintry Mix Headlines**: Reconciled the 60-minute nowcast headline with current surface conditions so sleet and wintry mix display consistently instead of showing as snow.
- **Phase-Aware Precipitation Labels**: Updated the 24h Precipitation tile, hourly chart label, and detail modal to reflect wintry mix and snow phases, qualify liquid-equivalent peak rates, and clarify when additional rounds are expected later.

## [v1.13.0] - 2026-12-13

### 12-Hour Rain/Mix/Snow Radar & Snowfall Map Clarity
- **12-Hour Future Radar**: Extended the expanded radar horizon toggle from 10 hours to 12 hours.
- **Rain, Mix, and Snow Legend**: Updated the radar map legend to display Rain, Mix, and Snow color ramps matching the updated radar imagery.
- **Snowfall Map Clarity**: Added an inline explanation note when your local snowfall forecast differs from the regional map at your pin, alongside higher-contrast winter accumulation colors.

## [v1.12.0] - 2026-12-13

### Winter Alert Snowfall Maps & Forecast Ranges
- **Expected Snowfall Card**: Winter weather alerts now open with a color-coded snowfall map for the alert's own start-to-end window, with the alert area outlined, your location pinned, and an Alert area / US toggle.
- **Your-Location Forecast Range**: Shows the expected total, the likely range, low and high ends, and chance-of-at-least amounts, with a confidence level and the reason behind it.
- **Water in This Storm**: Splits the storm's total water into rain or mix and snow, with the snow ratio and snow type.
- **Alert End Times**: Alerts now show when the weather event ends rather than when the bulletin expires.

## [v1.10.1] - 2026-12-07

### Contact & Support Email Update (`privacy`, `support`, `terms`)
- **Updated Contact Email**: Updated all support, privacy, and terms contact links and addresses to `dev@njorda.net`.

## [v1.10.0] - 2026-12-07

### Terms of Use, Web Account Deletion, ZüsCast Pro Overview & Updated Privacy Policy
- **Standalone Terms of Use (`/terms`)**: Published dedicated ZüsCast Terms of Use covering Free and Pro subscription terms, auto-renewal disclosures, cancellation, and account management.
- **Web Account Deletion**: Added a two-step Account Deletion flow inside the web Account menu so signed-in users can permanently delete their account and synced data directly from the web.
- **Updated Privacy Policy (`/privacy`)**: Updated privacy disclosures to cover optional cloud sync, crash diagnostics, privacy-first analytics opt-out controls, and Sign in with Apple token revocation.
- **ZüsCast Pro Overview & App Store Badge**: Added a concise overview of ZüsCast Pro pillars (Home & Lock Screen Widgets + Live Activities, Smart Notifications, Custom Dashboard Layouts) and an `App Store Soon` badge.

## [v1.9.1] - 2026-12-04

### Unit-Aware Precipitation Rates & Plain-English Radar Labels (`index.html`, `app.js`)
- **Unit-Aware Precipitation Intensity**:
  - Updated next-hour precipitation peak rates, radar point probe readouts, radar telemetry badges, and the precipitation detail sheet to follow the active Imperial (`in/hr`) or Metric (`mm/hr`) unit setting and update immediately when toggling units.
- **Plain-English Radar Intensity Labels**:
  - Removed technical `dBZ` radar reflectivity values across the web dashboard and radar HUD in favor of plain-English intensity labels and unit-aware precipitation rates.

## [v1.9.0] - 2026-12-03

### Severe Weather Alerts, Live Lightning Radar, Timezone Accuracy & Performance Overhaul (`index.html`, `styles.css`, `app.js`)
- **Severe Weather Alerts Banner & Detail Modal**:
  - Added an interactive severe weather alert banner and full detail modal displaying official warning headlines, severity, effective windows, and full safety instructions.
- **Live Lightning Strike Pins & Time-Aligned Radar Probing**:
  - Added live lightning strike pins directly on the interactive radar map alongside time-aligned radar point probing for storm cells at any scrubber timestamp.
- **Precipitation-Phase Next-Hour Curves**:
  - Enhanced the next-hour precipitation graph with distinct rain, snow, and wintry-mix phase curves for clearer short-term storm tracking.
- **Remote-City Timezone & 10-Day Summary Unit Accuracy**:
  - Improved remote-city timezone alignment across hourly timelines, radar clocks, and daily forecasts, and fixed temperature unit formatting in the 10-day forecast summary.
- **Smoother Wind & Accordion Rendering Performance**:
  - Optimized wind particle rendering and 10-day accordion transitions for smoother frame pacing and lower CPU overhead.

## [v1.8.2] - 2026-11-17

### Weather Data Parsing & Daily Temperature Reconciliation Fix (`app.js`)
- **Weather Rendering & Forecast Stability (`app.js`)**:
  - Fixed a data parsing issue that prevented current weather metrics, the hourly forecast, and the 10-day forecast from rendering.
- **Daily Temperature High/Low Alignment (`app.js`)**:
  - Corrected daily temperature range reconciliation so daily highs and lows match hourly temperature projections accurately.

## [v1.8.0] - 2026-11-14

### Direct Google Account Sign-In & Verified Privacy Links (`index.html`, `app.js`, `auth/google-callback.html`)
- **Direct Google Account Sign-In**:
  - Integrated seamless direct Google account sign-in on web with immediate identity verification, automatic state validation, and clean address bar restoration.
- **Mobile OAuth Fallback Bridge**:
  - Added a dedicated lightweight bridge page to streamline mobile browser authentication handoffs back to the native app.
- **Privacy Policy & Terms Alignment**:
  - Standardized all homepage and modal privacy links to canonical web locations for clear terms disclosure and platform verification compliance.

## [v1.7.0] - 2026-11-14

### Optional Privacy-First Cloud Sync, Founder Code Redemption & Privacy Policy (`index.html`, `styles.css`, `app.js`, `privacy.html`)
- **Optional Privacy-First Account & Cloud Sync**:
  - Added an optional account sync modal supporting unified sign-in to securely synchronize pinned locations, unit choices, and dashboard preferences across web and mobile devices.
  - Retained strict anonymous-by-default behavior: no account registration is ever required to view live forecasts, radars, or alerts.
- **Founder Access Code Redemption**:
  - Integrated direct Founder license redemption in the account dialog, providing lifetime access across devices.
- **Updated Privacy Policy & Terms of Use (`/privacy`, `/privacy.html`)**:
  - Documented on-device defaults, transparent optional cloud sync protections (coarse location pins, zero tracker or advertising SDKs), direct platform billing disclosures, and single-tap cloud data deletion.

## [v1.6.2] - 2026-11-11

### 10-Day Forecast Summary Disambiguation & Calendar-Day Alignment (`app.js`)
- **Unambiguous 10-Day Summary & Weekday Labels (`app.js`)**:
  - Updated the 10-day forecast summary to compare displayed rounded highs, distinguish 7-day (`weekly highs`) vs. Days 8–10 (`10-day highs`) peaks, and disambiguate repeated weekdays (`today`, `tomorrow (Thursday)`, `next Thursday (Nov 19)`), alongside date-stamped row labels (`THU 19`) beyond Day 7.
- **Calendar-Day High/Low Reconciliation (`app.js`)**:
  - Matched daily forecast entries by local calendar date (`YYYY-MM-DD`) and reconciled daily highs, lows, and precipitation chances with each day's local hourly timeline and header extremes.

## [v1.6.1] - 2026-11-11

### Liquid Glass `2h | 10h` Full-Pill Switch (`index.html`, `styles.css`, `app.js`)
- **Full-Pill Tap-Anywhere Toggle & Spring Liquid Glass Thumb**:
  - Upgraded the **`2h | 10h`** radar horizon selector into a single Liquid Glass switch with specular rim highlights and a spring-animated sliding thumb that toggles between 2 hours and 10 hours when tapped anywhere on the pill.

## [v1.6.0] - 2026-11-11

### 10-Hour Radar Forecast Horizon, `2h | 10h` Toggle & Floating Scrubber Clock (`index.html`, `styles.css`, `app.js`)
- **Surface-Calibrated 2-Minute HD Radar & 10-Hour Future Forecast**:
  - Upgraded precipitation radar to surface-verified 2-minute updates with sub-pixel smooth storm contours and extended future storm tracking out to **10 hours**.
- **`2h | 10h` Horizon Toggle & Nowcast Default (`index.html`, `styles.css`, `app.js`)**:
  - Added a **`2h | 10h`** segmented horizon toggle inside the expanded full-screen Radar view (defaulting to `2h`), while keeping the inline Nowcast page radar card focused on the next 2 hours with a wider scrubber bar.
- **Floating Scrubber Clock Bubble (`index.html`, `styles.css`, `app.js`)**:
  - Replaced the static right-side timestamp text with a compact, edge-clamped clock pop-up pill that glides directly above the scrubber dot across all frames.

## [v1.5.1] - 2026-11-11

### Dry Overcast Sky Condition & Next-Hour Precipitation Calibration (`app.js`)
- **Confirmed Precipitation Rate Threshold (`app.js`)**:
  - Updated sky condition resolution so faint high-cloud radar echoes never override dry overcast or partly cloudy conditions unless surface stations or active precipitation rates confirm rain reaching the ground.

## [v1.5.0] - 2026-11-10

### Dedicated App Store Privacy Policy (`/privacy`) & Customer Support (`/support`) Pages
- **Standalone Privacy Policy & Terms (`/privacy`, `/privacy.html`)**: Published dedicated, plain-English Privacy Policy and Terms of Use pages covering ephemeral GPS usage, zero ad trackers, 100% on-device settings, and coarse-grid push notifications.
- **Standalone Customer Support & Help Center (`/support`, `/support.html`)**: Published dedicated Support Center with iOS 27 widget setup instructions, unit customization FAQ, and direct email support.

## [v1.4.1] - 2026-11-09

### Location-Tied Solar Ephemeris & Streamlined Telemetry Tile Sub-Captions (`app.js`)
- **Location-Local Sunrise/Sunset & Solar Progress (`app.js`)**:
  - Updated `solarMap`, the Sunrise/Sunset telemetry card, and the Solar detail modal to parse location-local ISO clock times (`YYYY-MM-DDTHH:MM`) directly without browser-timezone shifting, and computed `#solar-dot` progress in the selected city's local time (`utcOffsetSeconds`).
- **Streamlined Top-Level Tile Sub-Captions (`app.js`)**:
  - Simplified Wind, Humidity, Visibility, and Sunrise sub-captions to top-level summaries without cluttered secondary numbers.

## [v1.4.0] - 2026-11-09

### Full ZüsAPI Recursive Alignment Integration & Hourly Curve Icon Sync
- **End-to-End ZüsAPI Recursive Alignment (`app.js`)**:
  - Switched the 10-Day Forecast (`daily`), Multi-Model Ensemble (`ensembleModels`), Hourly Uncertainty Bounds (`computeBounds`), and all secondary telemetry (`uvIndex`, `cape`, `pm25`, `liftedIndex`) to consume ZüsAPI's Diurnal Harmonic MOS + Multi-Horizon RLS + IDERW Station Assimilation engine first.
  - Added dual-host resilience (`api.zuscast.com` + LAN fallback) and full dashboard re-rendering (`renderDashboard()`) when ZüsAPI completes after the initial fast-render window.
- **Header, Hourly Strip & Modal Icon Synchronization (`app.js`)**:
  - Anchored `hourly[0]` ("NOW") to the exact header state (`temperature`, `feelsLike`, `wmoCode`, `condition`, `isNight`, `solarPhase`, `cloudCover`) and prioritized local `h.time` timestamps for solar day/night icon resolution.
  - Updated `renderHourlyCurveIntoContainer` in-place morphing to refresh `.hourly-node-icon` SVGs on every update so hourly curve icons always match the header and hourly detail modal.

## [v1.3.3] - 2026-11-09

### Metric Selector Dropdown Stacking & Clipping Fix
- **10-Day & Hourly Metric Dropdown Stacking Order**: Fixed stacking context trapping on `.day-accordion`, `.day-drawer-inner`, and `.day-drawer-top` where sibling 10-day forecast temperature bars (`.daily-scale-lane` / `.daily-scale-bar`) rendered on top of the open metric selector menu.
- **Liquid Glass Menu Opacity & Elevation**: Elevated active dropdown containers (`.has-open-dropdown` / `:has(.metric-selector-dropdown.open)`) and refined `.metric-selector-menu` storm-navy glass opacity (`z-index: 200`) so underlying forecast bars never bleed through or clip the menu.

## [v1.3.2] - 2026-11-09

### Press-and-Hold Radar Probe & Surface Weather Toast
- **Press-and-Hold (~500ms) Probe Gesture**: Updated the expanded radar modal so point probing triggers only on a stationary ~500ms press-and-hold rather than single or double taps. Single-tapping the map while a probe is active dismisses the probe toast and removes the marker pin.
- **Temp, Wind & Precipitation Status Popup (No `dBZ`)**: Updated the radar probe toast to display point **Temp** (`°F`/`°C`), **Wind** (`speed + compass direction`), and **Precipitation Status** (`Clear` or descriptive status + active rate in `in/hr` / `mm/hr`) without referencing `dBZ`.
