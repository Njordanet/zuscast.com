# zuscast.com — Claude Instructions

> **Cross-Tool Continuity**: Check and update [/Users/nicholasjordan/Claude/CONTINUITY.md](file:///Users/nicholasjordan/Claude/CONTINUITY.md) on session start and milestone handoffs.

---

## 1. Overview & Architecture

- **Project**: ZüsCast web application and staging interface (`zuscast.com`).
- **Stack**: High-performance HTML5, CSS, Vanilla ES6+ JavaScript, designed with a dark atmospheric Liquid Glass theme.
- **Data Source**: Always **`ZusAPI`-first**. Query the `ZusAPI` backend on `panda` (`192.168.1.65:8000`) or production API. Do not duplicate backend computational logic in the browser.

---

## 2. Staging Synchronization

- Synchronize `zuscast-local.html` directly with `/Users/nicholasjordan/Developer/Zus/zuscast-local.html`.
- Any UI, styling, or telemetry updates to the local web dashboard template must be reflected across both repositories to maintain parity.

---

## 3. Git & Release Discipline

- **Push-to-Prod Commits Only**: Do NOT commit or push to git during normal iterative development or exploration. Only make commits and pushes when the user explicitly issues a **"push to prod"** directive.
- **Change Review & Semantic Versioning**: Before every production push, review all changes since the last release and update the semantic version (`MAJOR.MINOR.PATCH`) according to scope and impact across version metadata, `CHANGELOG.md`, and annotated Git tags.

---

## 4. Strict Confidentiality & Documentation Rules

- **Confidential Internals**: Never cite proprietary backend internals (e.g., `ZusAPI`, internal endpoint names, `Diurnal Harmonic MOS`, `Multi-Horizon RLS`, `IDERW`, `RK2`, `Kuchera`, or raw pipeline architectures) in `CHANGELOG.md`, HTML comments, or release notes. Describe enhancements in high-level user-facing terminology.
- **Competitor References**: Never reference competitor apps or services (such as `Dark Sky`, `Apple Weather`, `CARROT`, `AccuWeather`, or `Windy`).
