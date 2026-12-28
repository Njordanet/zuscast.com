/**
 * ZüsCast (zuscast.com) — Hyperlocal Weather & Down-to-the-Minute Nowcast
 * Liquid Glass interface with minute-by-minute precipitation curve,
 * 24-hour sky condition ribbon, expandable 10-day forecast, and forecast confidence.
 */

const ZUS_SUPABASE_URL = (typeof window !== "undefined" && window.ZUS_SUPABASE_URL) || "https://bkwltrykwdqbgnactcaz.supabase.co";
const ZUS_SUPABASE_ANON_KEY = (typeof window !== "undefined" && window.ZUS_SUPABASE_ANON_KEY) || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJrd2x0cnlrd2RxYmduYWN0Y2F6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ2Nzg1NjMsImV4cCI6MjExMDI1NDU2M30.Os_Z5Hi5-4BbBDB3qBw27E7FBtl2qGwS4aCY_foLeuk";
const ZUS_GOOGLE_WEB_CLIENT_ID = "1057324488484-bdafd0ii3it3sgnlln5iajq8k9tdg7qh.apps.googleusercontent.com";

const DEFAULT_FALLBACK_LOCATION = {
  name: "New York",
  region: "NY • 10007",
  latitude: 40.7128,
  longitude: -74.006,
};

const US_STATE_CODES = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO",
  montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH", "new jersey": "NJ",
  "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", ohio: "OH",
  oklahoma: "OK", oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
  "district of columbia": "DC",
};

function normalizeStateLabel(raw) {
  if (!raw) return "";
  const cleaned = String(raw).replace(/^[A-Z]{2}-/i, "").trim();
  if (/^\d+$/.test(cleaned)) return "";
  const code = US_STATE_CODES[cleaned.toLowerCase()];
  return code || cleaned;
}

function cleanCountryName(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(/\s*\(the\)\s*/gi, "")
    .trim();
}

function resolveReverseGeocodeRegion(info, cityName = "") {
  if (!info) return "";
  const countryCode = String(info.countryCode || "").toUpperCase();
  const countryName = cleanCountryName(info.countryName);
  const subCodeSuffix = info.principalSubdivisionCode
    ? String(info.principalSubdivisionCode).replace(/^[A-Z]{2}-/i, "").trim()
    : "";
  const useShortCode =
    ["US", "CA", "AU"].includes(countryCode) && /^[A-Z]{2,3}$/i.test(subCodeSuffix);

  let admin = useShortCode
    ? subCodeSuffix.toUpperCase()
    : normalizeStateLabel(info.principalSubdivision);

  const cityLower = String(cityName || info.city || "").trim().toLowerCase();
  if (admin && cityLower && admin.toLowerCase() === cityLower) {
    const locality = String(info.locality || "").trim();
    if (locality && locality.toLowerCase() !== cityLower && !/^\d+$/.test(locality)) {
      admin = locality;
    } else {
      admin = "";
    }
  }

  const postcode = String(info.postcode || "").trim();
  if (postcode) {
    return [admin || countryName || countryCode, postcode].filter(Boolean).join(" • ");
  }
  if (countryCode && countryCode !== "US") {
    return [admin, countryName || countryCode].filter(Boolean).join(" • ");
  }
  return [admin || countryName, postcode].filter(Boolean).join(" • ");
}

function sanitizeRegionString(regionStr) {
  if (!regionStr) return "";
  const cleaned = String(regionStr)
    .replace(/📍/g, "")
    .replace(/\bGPS\s+Hyperlocal\b/gi, "")
    .replace(/\bHyperlocal(?:\s+Forecast|\s+Telemetry)?\b/gi, "")
    .replace(/^[•\s,]+|[•\s,]+$/g, "")
    .replace(/\s*•\s*•\s*/g, " • ")
    .trim();
  if (/^\d{1,3}$/.test(cleaned)) return "";
  const parts = cleaned
    .split("•")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 1 && /^\d{1,3}$/.test(parts[0])) {
    parts.shift();
  }
  return parts.join(" • ");
}

function loadRecentSearches() {
  try {
    const raw = localStorage.getItem("zus_recent_searches");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 6).map((item) => ({
      ...item,
      region: sanitizeRegionString(item.region),
    }));
  } catch (_) {
    return [];
  }
}

const SKY_CONDITIONS = {
  clear: {
    label: "Clear",
    shortLabel: "Clear",
    bodyClass: "sky-clear",
    ribbonColor: "var(--cond-clear)",
    icon: "clear",
  },
  partlyCloudy: {
    label: "Partly Cloudy",
    shortLabel: "Partly Cloudy",
    bodyClass: "sky-clear",
    ribbonColor: "var(--cond-partly)",
    icon: "partlyCloudy",
  },
  overcast: {
    label: "Overcast",
    shortLabel: "Overcast",
    bodyClass: "sky-overcast",
    ribbonColor: "var(--cond-overcast)",
    icon: "overcast",
  },
  fog: {
    label: "Foggy",
    shortLabel: "Fog",
    bodyClass: "sky-overcast",
    ribbonColor: "var(--cond-overcast)",
    icon: "fog",
  },
  drizzle: {
    label: "Light Rain",
    shortLabel: "Light Rain",
    bodyClass: "sky-rain",
    ribbonColor: "var(--cond-light-rain)",
    icon: "drizzle",
  },
  rain: {
    label: "Rain",
    shortLabel: "Rain",
    bodyClass: "sky-rain",
    ribbonColor: "var(--cond-rain)",
    icon: "rain",
  },
  heavyRain: {
    label: "Heavy Rain",
    shortLabel: "Heavy Rain",
    bodyClass: "sky-storm",
    ribbonColor: "var(--cond-heavy-rain)",
    icon: "heavyRain",
  },
  snow: {
    label: "Snow",
    shortLabel: "Snow",
    bodyClass: "sky-overcast",
    ribbonColor: "var(--cond-snow)",
    icon: "snow",
  },
  sleet: {
    label: "Sleet / Freezing Mix",
    shortLabel: "Sleet",
    bodyClass: "sky-overcast",
    ribbonColor: "var(--cond-snow)",
    icon: "sleet",
  },
  thunderstorm: {
    label: "Thunderstorm",
    shortLabel: "T-Storm",
    bodyClass: "sky-storm",
    ribbonColor: "var(--cond-heavy-rain)",
    icon: "thunderstorm",
  },
};

function conditionFromWMO(code) {
  switch (Number(code)) {
    case 0:
      return SKY_CONDITIONS.clear;
    case 1:
    case 2:
      return SKY_CONDITIONS.partlyCloudy;
    case 3:
      return SKY_CONDITIONS.overcast;
    case 45:
    case 48:
      return SKY_CONDITIONS.fog;
    case 51:
    case 53:
    case 55:
    case 80:
      return SKY_CONDITIONS.drizzle;
    case 56:
    case 57:
    case 66:
    case 67:
    case 77:
      return SKY_CONDITIONS.sleet;
    case 61:
    case 63:
    case 81:
      return SKY_CONDITIONS.rain;
    case 65:
    case 82:
      return SKY_CONDITIONS.heavyRain;
    case 71:
    case 73:
    case 75:
    case 85:
    case 86:
      return SKY_CONDITIONS.snow;
    case 95:
    case 96:
    case 99:
      return SKY_CONDITIONS.thunderstorm;
    default:
      return SKY_CONDITIONS.clear;
  }
}

function getWeatherSVG(type, isNight = false) {
  switch (type) {
    case "clear":
      if (isNight) {
        return `<svg viewBox="0 0 64 64" fill="none">
          <defs>
            <linearGradient id="zus-moon-grad" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FEF9C3"/>
              <stop offset="55%" stop-color="#FDE68A"/>
              <stop offset="100%" stop-color="#F59E0B"/>
            </linearGradient>
          </defs>
          <path d="M40.8 13.5C31.2 14.9 24.5 23.8 25.9 33.4C27.3 43 36.2 49.7 45.8 48.3C47.7 48 49.5 47.4 51.1 46.5C47.2 51.9 40.6 55.2 33.3 54.6C21.2 53.6 12.2 43 13.2 30.9C14.1 20.1 22.7 11.7 33.5 11C36.1 10.8 38.6 11.7 40.8 13.5Z" fill="url(#zus-moon-grad)"/>
          <circle cx="48" cy="18" r="1.8" fill="#FEF08A" opacity="0.9"/>
          <circle cx="53" cy="27" r="1.3" fill="#E0F2FE" opacity="0.8"/>
        </svg>`;
      }
      return `<svg viewBox="0 0 64 64" fill="none">
        <defs>
          <radialGradient id="zus-sun-core" cx="45%" cy="40%" r="55%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="65%" stop-color="#FBBF24"/>
            <stop offset="100%" stop-color="#F59E0B"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="21" fill="#FDE047" opacity="0.18"/>
        <circle cx="32" cy="32" r="13.5" fill="url(#zus-sun-core)"/>
        <g stroke="#FBBF24" stroke-width="3.2" stroke-linecap="round">
          <line x1="32" y1="7" x2="32" y2="12"/><line x1="32" y1="52" x2="32" y2="57"/>
          <line x1="7" y1="32" x2="12" y2="32"/><line x1="52" y1="32" x2="57" y2="32"/>
          <line x1="14.3" y1="14.3" x2="17.8" y2="17.8"/><line x1="46.2" y1="46.2" x2="49.7" y2="49.7"/>
          <line x1="49.7" y1="14.3" x2="46.2" y2="17.8"/><line x1="17.8" y1="46.2" x2="14.3" y2="49.7"/>
        </g>
      </svg>`;
    case "partlyCloudy":
      if (isNight) {
        return `<svg viewBox="0 0 64 64" fill="none">
          <path d="M29.5 11.2C23.4 12.1 19.1 17.8 20 23.9C20.9 30 26.6 34.3 32.7 33.4C33.9 33.2 35 32.8 36 32.2C33.5 35.7 29.3 37.8 24.7 37.4C17 36.8 11.3 30 11.9 22.3C12.5 15.4 18 10.1 24.9 9.6C26.5 9.5 28.1 10.1 29.5 11.2Z" fill="#FDE68A"/>
          <path d="M22 46H46C51.5 46 56 41.5 56 36C56 30.8 52.1 26.6 47 26.1C45.4 19.2 39.2 14 31.8 14C23.1 14 16 21.1 16 29.8C16 30.3 16 30.8 16.1 31.3C12.6 32.6 10 36 10 40C10 43.3 12.7 46 16 46H22Z" fill="#F1F5F9"/>
        </svg>`;
      }
      return `<svg viewBox="0 0 64 64" fill="none">
        <defs>
          <radialGradient id="zus-pc-sun" cx="45%" cy="40%" r="55%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="100%" stop-color="#FBBF24"/>
          </radialGradient>
        </defs>
        <circle cx="23" cy="23" r="10.5" fill="url(#zus-pc-sun)"/>
        <path d="M22 46H46C51.5 46 56 41.5 56 36C56 30.8 52.1 26.6 47 26.1C45.4 19.2 39.2 14 31.8 14C23.1 14 16 21.1 16 29.8C16 30.3 16 30.8 16.1 31.3C12.6 32.6 10 36 10 40C10 43.3 12.7 46 16 46H22Z" fill="#F8FAFC"/>
      </svg>`;
    case "overcast":
    case "fog":
      return `<svg viewBox="0 0 64 64" fill="none">
        <path d="M18 46H48C53.5 46 58 41.5 58 36C58 30.8 54 26.5 48.9 26.1C47.2 18.6 40.5 13 32.5 13C23.4 13 16 20.4 16 29.5C16 30.1 16 30.7 16.1 31.2C11.5 32.1 8 36.1 8 41C8 43.8 10.2 46 13 46H18Z" fill="#CBD5E1"/>
        <path d="M25 49H49C53.4 49 57 45.4 57 41C57 37 54 33.7 50.1 33.2C48.8 27.6 43.8 23.5 37.8 23.5C30.9 23.5 25.3 29.1 25.3 36C25.3 36.5 25.3 37 25.4 37.5C21.8 38.2 19 41.4 19 45.2C19 47.3 20.7 49 22.8 49H25Z" fill="#94A3B8" opacity="0.55"/>
      </svg>`;
    case "drizzle":
    case "rain":
    case "heavyRain":
      return `<svg viewBox="0 0 64 64" fill="none">
        <path d="M18 40H48C53 40 57 36 57 31C57 26.3 53.4 22.5 48.8 22.1C47.2 15.2 41 10 33.5 10C24.9 10 18 16.9 18 25.5C18 26 18 26.5 18.1 27C14 27.8 11 31.4 11 35.7C11 38.1 12.9 40 15.3 40H18Z" fill="#CBD5E1"/>
        <g stroke="#58C7FF" stroke-width="3" stroke-linecap="round">
          <line x1="22" y1="45" x2="19" y2="55"/>
          <line x1="33" y1="45" x2="30" y2="55"/>
          <line x1="44" y1="45" x2="41" y2="55"/>
        </g>
      </svg>`;
    case "snow":
      return `<svg viewBox="0 0 64 64" fill="none">
        <path d="M18 40H48C53 40 57 36 57 31C57 26.3 53.4 22.5 48.8 22.1C47.2 15.2 41 10 33.5 10C24.9 10 18 16.9 18 25.5C18 26 18 26.5 18.1 27C14 27.8 11 31.4 11 35.7C11 38.1 12.9 40 15.3 40H18Z" fill="#E2E8F0"/>
        <circle cx="22" cy="50" r="3" fill="#BAE6FD"/>
        <circle cx="33" cy="53" r="3" fill="#E0F2FE"/>
        <circle cx="44" cy="50" r="3" fill="#BAE6FD"/>
      </svg>`;
    case "sleet":
      return `<svg viewBox="0 0 64 64" fill="none">
        <path d="M18 40H48C53 40 57 36 57 31C57 26.3 53.4 22.5 48.8 22.1C47.2 15.2 41 10 33.5 10C24.9 10 18 16.9 18 25.5C18 26 18 26.5 18.1 27C14 27.8 11 31.4 11 35.7C11 38.1 12.9 40 15.3 40H18Z" fill="#CBD5E1"/>
        <g stroke="#58C7FF" stroke-width="2.6" stroke-linecap="round">
          <line x1="20" y1="46" x2="17" y2="54"/>
          <line x1="44" y1="46" x2="41" y2="54"/>
        </g>
        <circle cx="28" cy="50" r="2.8" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="1.2"/>
        <circle cx="35" cy="56" r="2.4" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="1.2"/>
      </svg>`;
    case "thunderstorm":
      return `<svg viewBox="0 0 64 64" fill="none">
        <path d="M18 38H48C53 38 57 34 57 29C57 24.3 53.4 20.5 48.8 20.1C47.2 13.2 41 8 33.5 8C24.9 8 18 14.9 18 23.5C18 24 18 24.5 18.1 25C14 25.8 11 29.4 11 33.7C11 36.1 12.9 38 15.3 38H18Z" fill="#94A3B8"/>
        <path d="M35 30L23 45H33L29 59L45 42H35L35 30Z" fill="#FBBF24" stroke="#FEF9C3" stroke-width="0.9" stroke-linejoin="round"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="13.5" fill="#FBBF24"/></svg>`;
  }
}

const ZUS_UNIT_PRESETS = {
  us: { label: "US Default", desc: "°F • mph • inHg • in • mi", tempUnit: "F", windUnit: "mph", pressureUnit: "inHg", precipUnit: "in", distanceUnit: "mi" },
  metric: { label: "Metric", desc: "°C • km/h • hPa • mm • km", tempUnit: "C", windUnit: "kmh", pressureUnit: "hPa", precipUnit: "mm", distanceUnit: "km" },
  uk: { label: "UK", desc: "°C • mph • hPa • mm • mi", tempUnit: "C", windUnit: "mph", pressureUnit: "hPa", precipUnit: "mm", distanceUnit: "mi" },
  science: { label: "Science", desc: "°C • m/s • hPa • mm • km", tempUnit: "C", windUnit: "ms", pressureUnit: "hPa", precipUnit: "mm", distanceUnit: "km" },
};

const ZUS_TILE_META = {
  wind: { label: "Wind", color: "#58c7ff", short: "Wind" },
  aqi: { label: "Air Quality", color: "#34d399", short: "AQI" },
  humidex: { label: "Heat Comfort", color: "#2dd4bf", short: "Comfort" },
  uv: { label: "UV Index", color: "#fbbf24", short: "UV" },
  humidity: { label: "Humidity", color: "#38bdf8", short: "Humidity" },
  visibility: { label: "Visibility", color: "#818cf8", short: "Visibility" },
  solar: { label: "Sunrise & Sunset", color: "#fbbf24", short: "Solar" },
  pressure: { label: "Pressure", color: "#818cf8", short: "Pressure" },
  precip: { label: "Rain & Snow", color: "#38bdf8", short: "Precip" },
  storm: { label: "Storm Risk", color: "#fb7185", short: "Storm" },
  pollen: { label: "Pollen", color: "#34d399", short: "Pollen" },
  lightning: { label: "Lightning", color: "#facc15", short: "Lightning" },
  stargazing: { label: "Stargazing", color: "#a78bfa", short: "Stars" },
  cloud_ceiling: { label: "Cloud Ceiling", color: "#94a3b8", short: "Ceiling" },
  fire: { label: "Fire Risk", color: "#f97316", short: "Fire" },
  moon: { label: "Moon Phase", color: "#818cf8", short: "Moon" },
  stations: { label: "Local Stations", color: "#38bdf8", short: "Stations" },
  feelslike: { label: "Feels Like", color: "#fb923c", short: "Feels" },
  dewpoint: { label: "Dew Point", color: "#2dd4bf", short: "Dew Pt" },
};

const ZUS_DEFAULT_BENTO_ORDER = ["aqi", "uv", "wind", "humidity", "visibility", "solar"];

const ZUS_LAYOUT_PRESETS = {
  balanced: {
    id: "balanced",
    label: "Balanced",
    desc: "Classic ZüsCast daily outlook",
    topRow: ["wind", "aqi", "humidex", "uv"],
    bento: ["aqi", "uv", "wind", "humidity", "visibility", "solar"],
  },
  severe: {
    id: "severe",
    label: "Storm Chaser",
    desc: "Storm risk, lightning, pressure & gusts",
    topRow: ["storm", "lightning", "wind", "pressure"],
    bento: ["storm", "lightning", "wind", "pressure", "precip", "cloud_ceiling"],
  },
  outdoor: {
    id: "outdoor",
    label: "Outdoors",
    desc: "UV, pollen, AQI & stargazing",
    topRow: ["aqi", "uv", "pollen", "humidex"],
    bento: ["aqi", "uv", "pollen", "stargazing", "solar", "humidity"],
  },
  aviation: {
    id: "aviation",
    label: "Aviation & Marine",
    desc: "Ceiling, visibility, winds & pressure",
    topRow: ["wind", "visibility", "pressure", "cloud_ceiling"],
    bento: ["cloud_ceiling", "visibility", "wind", "pressure", "solar", "stations"],
  },
};

function isProUserActive() {
  const tier = String(localStorage.getItem("zus_user_tier") || "free").toLowerCase();
  return tier === "pro" || tier === "lifetime" || tier === "founder";
}

function loadWebSettings() {
  const legacyMetric = localStorage.getItem("zus_unit_imp") === "false";
  const basePreset = legacyMetric ? ZUS_UNIT_PRESETS.metric : ZUS_UNIT_PRESETS.us;
  const fallback = {
    unitPreset: legacyMetric ? "metric" : "us",
    tempUnit: basePreset.tempUnit,
    windUnit: basePreset.windUnit,
    pressureUnit: basePreset.pressureUnit,
    precipUnit: basePreset.precipUnit,
    distanceUnit: basePreset.distanceUnit,
    appearanceMode: "solar",
    defaultLaunchScreen: "gps",
    nowcastLayout: null,
    settingsUpdatedAt: null,
    layoutUpdatedAt: null,
    locationsUpdatedAt: null,
  };
  try {
    const raw = localStorage.getItem("zus_settings");
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    return { ...fallback, ...parsed };
  } catch (_) {
    return fallback;
  }
}

function saveWebSettings(patch = {}, opts = {}) {
  const next = { ...state.settings, ...patch };
  if (opts.touchSettings) next.settingsUpdatedAt = new Date().toISOString();
  if (opts.touchLayout) next.layoutUpdatedAt = new Date().toISOString();
  if (opts.touchLocations) next.locationsUpdatedAt = new Date().toISOString();
  state.settings = next;
  state.useImperial = next.tempUnit !== "C";
  try {
    localStorage.setItem("zus_settings", JSON.stringify(next));
    localStorage.setItem("zus_unit_imp", String(state.useImperial));
  } catch (_) {}
  return next;
}

function cityIdForLoc(loc) {
  return `${Number(loc.latitude).toFixed(2)},${Number(loc.longitude).toFixed(2)}`;
}

function loadPinnedCities() {
  try {
    const raw = localStorage.getItem("zus_pinned_cities");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c) => ({
      id: c.id || cityIdForLoc(c),
      name: c.name,
      region: sanitizeRegionString(c.region || ""),
      latitude: Number(c.latitude),
      longitude: Number(c.longitude),
      timezone: c.timezone || undefined,
    }));
  } catch (_) {
    return [];
  }
}

function savePinnedCities(list, sync = true) {
  const clean = (Array.isArray(list) ? list : []).slice(0, 12).map((c) => ({
    id: c.id || cityIdForLoc(c),
    name: c.name,
    region: sanitizeRegionString(c.region || ""),
    latitude: Number(Number(c.latitude).toFixed(2)),
    longitude: Number(Number(c.longitude).toFixed(2)),
    ...(c.timezone ? { timezone: c.timezone } : {}),
  }));
  state.pinnedCities = clean;
  saveWebSettings({ locationsUpdatedAt: new Date().toISOString() });
  try {
    localStorage.setItem("zus_pinned_cities", JSON.stringify(clean));
  } catch (_) {}
  syncHeroPinButton();
  if (sync) scheduleCloudSync();
  return clean;
}

function isLocationPinned(loc) {
  if (!loc || !state.pinnedCities.length) return false;
  return state.pinnedCities.some(
    (p) =>
      Math.abs(p.latitude - loc.latitude) < 0.08 &&
      Math.abs(p.longitude - loc.longitude) < 0.08
  );
}

function togglePinLocation(loc = state.location) {
  if (!loc || !loc.name) return false;
  if (isLocationPinned(loc)) {
    const next = state.pinnedCities.filter(
      (p) =>
        Math.abs(p.latitude - loc.latitude) >= 0.08 ||
        Math.abs(p.longitude - loc.longitude) >= 0.08
    );
    savePinnedCities(next, true);
    return false;
  }
  const next = [
    ...state.pinnedCities,
    {
      id: cityIdForLoc(loc),
      name: loc.name,
      region: loc.region || "",
      latitude: Number(Number(loc.latitude).toFixed(2)),
      longitude: Number(Number(loc.longitude).toFixed(2)),
      timezone: state.weather?.ianaTimezone,
    },
  ];
  savePinnedCities(next, true);
  return true;
}

function syncHeroPinButton() {
  const btn = document.getElementById("hero-pin-btn");
  if (!btn) return;
  const pinned = isLocationPinned(state.location);
  btn.classList.toggle("is-pinned", pinned);
  btn.setAttribute("aria-pressed", String(pinned));
  btn.title = pinned ? "Unpin city from Saved Cities" : "Pin city to Saved Cities";
}

/* State */
const initialRecents = loadRecentSearches();
const initialWebSettings = loadWebSettings();
const initialPinned = loadPinnedCities();
const state = {
  location: initialRecents[0]
    ? { ...initialRecents[0] }
    : { ...DEFAULT_FALLBACK_LOCATION },
  recentSearches: initialRecents,
  pinnedCities: initialPinned,
  settings: initialWebSettings,
  useImperial: initialWebSettings.tempUnit !== "C",
  hourlyMode: "temp",
  dailyModes: {},
  weather: null,
  entitlement: null,
  batchWeatherCache: new Map(),
};

function saveRecentSearch(loc) {
  if (!loc || !loc.name) return;
  state.recentSearches = [
    {
      name: loc.name,
      region: loc.region || "",
      latitude: loc.latitude,
      longitude: loc.longitude,
    },
    ...state.recentSearches.filter(
      (item) =>
        Math.abs(item.latitude - loc.latitude) >= 0.05 ||
        Math.abs(item.longitude - loc.longitude) >= 0.05
    ),
  ].slice(0, 6);
  localStorage.setItem("zus_recent_searches", JSON.stringify(state.recentSearches));
  renderLocationsStrip();
}

function removeRecentSearch(lat, lon) {
  state.recentSearches = state.recentSearches.filter(
    (item) =>
      Math.abs(item.latitude - lat) >= 0.05 ||
      Math.abs(item.longitude - lon) >= 0.05
  );
  localStorage.setItem("zus_recent_searches", JSON.stringify(state.recentSearches));
  renderLocationsStrip();
}

/* Granular 5-Unit Formatters (Synchronized with iOS Preferences) */
function isTempCelsius() {
  return (state.settings?.tempUnit || (state.useImperial ? "F" : "C")) === "C";
}

function convertTempNumber(celsius) {
  return isTempCelsius() ? celsius : (celsius * 9) / 5 + 32;
}

function formatTemp(celsius, showUnit = false) {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return "--°";
  const val = convertTempNumber(celsius);
  const suffix = showUnit ? (isTempCelsius() ? "°C" : "°F") : "°";
  return `${Math.round(val)}${suffix}`;
}

function convertWindNumber(kmh) {
  const u = state.settings?.windUnit || (state.useImperial ? "mph" : "kmh");
  if (u === "mph") return kmh * 0.621371;
  if (u === "ms") return kmh / 3.6;
  if (u === "knots") return kmh * 0.539957;
  return kmh;
}

function getWindUnitLabel(upper = false) {
  const u = state.settings?.windUnit || (state.useImperial ? "mph" : "kmh");
  const map = { mph: "mph", kmh: "km/h", ms: "m/s", knots: "kn" };
  const label = map[u] || "mph";
  return upper ? label.toUpperCase() : label;
}

function formatWind(kmh) {
  if (kmh === null || kmh === undefined || Number.isNaN(kmh)) return "--";
  const u = state.settings?.windUnit || (state.useImperial ? "mph" : "kmh");
  const val = convertWindNumber(kmh);
  const formatted = u === "ms" ? val.toFixed(1) : String(Math.round(val));
  return `${formatted} ${getWindUnitLabel(false)}`;
}

function formatPressure(hpa) {
  if (hpa === null || hpa === undefined || Number.isNaN(hpa)) return "--";
  const u = state.settings?.pressureUnit || (state.useImperial ? "inHg" : "hPa");
  if (u === "inHg") return `${(hpa * 0.02953).toFixed(2)} inHg`;
  if (u === "mmHg") return `${Math.round(hpa * 0.750062)} mmHg`;
  return `${Math.round(hpa)} hPa`;
}

function formatDistanceValue(km) {
  if (km === null || km === undefined || Number.isNaN(km)) return "--";
  const u = state.settings?.distanceUnit || (state.useImperial ? "mi" : "km");
  if (u === "mi") return `${(km * 0.621371).toFixed(1)} mi`;
  return `${km.toFixed(1)} km`;
}

function formatPrecipAmount(mm) {
  const u = state.settings?.precipUnit || (state.useImperial ? "in" : "mm");
  if (!mm || mm <= 0) return u === "in" ? "0.00 in" : "0.0 mm";
  if (u === "in") return `${(mm / 25.4).toFixed(2)} in`;
  return `${mm.toFixed(1)} mm`;
}

function formatPrecipRate(mmHr) {
  const safe = Number.isFinite(mmHr) && mmHr > 0 ? mmHr : 0;
  const u = state.settings?.precipUnit || (state.useImperial ? "in" : "mm");
  if (u === "in") {
    if (safe <= 0) return "0.00 in/hr";
    const inHr = safe / 25.4;
    return inHr < 0.01 ? "<0.01 in/hr" : `${inHr.toFixed(2)} in/hr`;
  }
  if (safe <= 0) return "0.0 mm/hr";
  return safe < 0.1 ? "<0.1 mm/hr" : `${safe.toFixed(1)} mm/hr`;
}

/* Pro Atmospheric Telemetry Calculators (Aligned with iOS WeatherService) */
function calcStargazingMetrics(w) {
  const cloud = Number(w?.cloudCover ?? 20);
  const visKm = Number(w?.visibilityKm ?? 16);
  const hum = Number(w?.humidity ?? 55);
  const wind = Number(w?.windSpeed ?? 12);
  const clarity = Math.max(0, 100 - cloud * 0.92);
  const moisturePenalty = Math.max(0, (hum - 68) * 0.45);
  const turbPenalty = Math.max(0, (wind - 18) * 0.4);
  const visBonus = visKm >= 14 ? 5 : visKm < 5 ? -20 : 0;
  const score = Math.round(skyClamp(clarity - moisturePenalty - turbPenalty + visBonus, 0, 100));
  const rating =
    score >= 82 ? "Prime" : score >= 60 ? "Good" : score >= 35 ? "Fair" : "Poor";
  const seeingLabel =
    cloud >= 75 ? "Obscured" : wind < 15 && hum < 72 ? "Sharp" : "Moderate";
  return { score, rating, seeingLabel };
}

function calcStormThreatMetrics(w) {
  const cape = Number(w?.cape ?? 0);
  const gusts = Number(w?.windGusts ?? w?.windSpeed ?? 0);
  const pop = Number(w?.hourly?.[0]?.precipProb ?? 0);
  const wmo = Number(w?.wmoCode ?? 0);
  const isT = [95, 96, 99].includes(wmo);
  const capeTerm = Math.min(48, (cape / 2200) * 48);
  const gustTerm = Math.min(25, Math.max(0, gusts - 25) * 0.45);
  const popTerm = pop * 0.22;
  const raw = Math.round(skyClamp(capeTerm + gustTerm + popTerm + (isT ? 35 : 0), 0, 100));
  const lightningProbPct = Math.round(skyClamp(isT ? 85 : raw * 0.72, 0, 99));
  const category =
    raw >= 68 ? "High" : raw >= 42 ? "Elevated" : raw >= 20 ? "Low" : "Minimal";
  return { threatScore: raw, lightningProbPct, category };
}

function calcPollenMetrics(w) {
  const tempC = Number(w?.temperature ?? 15);
  const hum = Number(w?.humidity ?? 55);
  const wind = Number(w?.windSpeed ?? 12);
  if (tempC < 4) {
    return { index: 0.4, category: "Off-Season", dominantType: "Dormant", isOffSeason: true };
  }
  const warmth = skyClamp((tempC - 4) / 20, 0.1, 1);
  const dryBoost = skyClamp((75 - hum) / 50, 0.2, 1);
  const windBoost = skyClamp(wind / 24, 0.2, 1);
  const idx = Number(skyClamp(warmth * 5.2 + dryBoost * 2.8 + windBoost * 2.1, 0.8, 11.4).toFixed(1));
  const category = idx >= 8.2 ? "Very High" : idx >= 5.2 ? "High" : idx >= 2.6 ? "Moderate" : "Low";
  const month = new Date().getMonth();
  const dominantType = month >= 2 && month <= 4 ? "Tree Pollen" : month >= 5 && month <= 7 ? "Grass Pollen" : "Weed & Spores";
  return { index: idx, category, dominantType, isOffSeason: false };
}

function calcFireDangerMetrics(w) {
  const tempC = Number(w?.temperature ?? 18);
  const hum = Number(w?.humidity ?? 50);
  const gust = Number(w?.windGusts ?? w?.windSpeed ?? 15);
  const pop = Number(w?.hourly?.[0]?.precipProb ?? 0);
  const dryness = Math.max(0, 82 - hum) * 0.75;
  const heat = Math.max(0, tempC - 12) * 1.4;
  const windTerm = Math.max(0, gust - 15) * 0.65;
  const rainDamp = pop > 45 ? -28 : 0;
  const index = Math.round(skyClamp(dryness + heat + windTerm + rainDamp, 2, 98));
  const category = index >= 72 ? "Extreme" : index >= 50 ? "High" : index >= 28 ? "Moderate" : "Low";
  return { index, category };
}

function calcLunarMetrics(nowMs = Date.now()) {
  const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
  const SYNODIC_MS = 29.53058867 * 86400000;
  const phaseFrac = ((((nowMs - KNOWN_NEW_MOON_MS) % SYNODIC_MS) + SYNODIC_MS) % SYNODIC_MS) / SYNODIC_MS;
  const ageDays = Number((phaseFrac * 29.53).toFixed(1));
  const illuminationPct = Math.round(((1 - Math.cos(phaseFrac * Math.PI * 2)) / 2) * 100);
  const daysToFullMoon = Math.round(((phaseFrac <= 0.5 ? 0.5 - phaseFrac : 1.5 - phaseFrac) * 29.53));
  let phaseName = "Waxing Crescent";
  if (phaseFrac < 0.03 || phaseFrac > 0.97) phaseName = "New Moon";
  else if (phaseFrac < 0.22) phaseName = "Waxing Crescent";
  else if (phaseFrac < 0.28) phaseName = "First Quarter";
  else if (phaseFrac < 0.47) phaseName = "Waxing Gibbous";
  else if (phaseFrac < 0.53) phaseName = "Full Moon";
  else if (phaseFrac < 0.72) phaseName = "Waning Gibbous";
  else if (phaseFrac < 0.78) phaseName = "Third Quarter";
  else phaseName = "Waning Crescent";
  return { illuminationPct, ageDays, daysToFullMoon, phaseName, phaseFraction: phaseFrac };
}

/* ---- Moon helpers ---- */
const MOON_MAX_AGE_MS = 24 * 3600000;
const MOON_DIRECTION_MAX_AGE_MS = 45 * 60000;
const MOON_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Times carry the place's own offset: show the wall clock as written, never the device's zone.
function moonClock(iso) {
  const m = /T(\d\d):(\d\d)/.exec(iso || "");
  if (!m) return "--";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

function moonDate(iso, withYear = false) {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || "");
  if (!m) return "--";
  return `${MOON_MONTHS[m[2] - 1]} ${Number(m[3])}${withYear ? `, ${m[1]}` : ""}`;
}

// Calendar days from the place's current date to the date written in `iso`.
function moonDaysUntil(iso, nowMs, offsetIso) {
  const o = /([+-])(\d\d):(\d\d)$/.exec(offsetIso || "");
  const offsetMs = o ? (o[1] === "-" ? -1 : 1) * (o[2] * 60 + Number(o[3])) * 60000 : 0;
  const today = Math.floor((nowMs + offsetMs) / 86400000);
  return Math.round(Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`) / 86400000) - today;
}

function moonAltitudeAt(path, ms) {
  const pts = (path || []).map((p) => [Date.parse(p.time), Number(p.altitude)]);
  if (!pts.length) return 0;
  if (ms <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t0, a0] = pts[i - 1];
    const [t1, a1] = pts[i];
    if (ms <= t1) return a0 + ((a1 - a0) * (ms - t0)) / (t1 - t0 || 1);
  }
  return pts[pts.length - 1][1];
}

// Everything the moon UI shows, derived for `nowMs`. `moon` is null when there is no current data.
function getMoonView(w, nowMs = Date.now()) {
  const moon = w?.moon;
  const computedMs = Date.parse(moon?.computedAt);
  const pass = moon?.skyPass || null;
  const usable =
    Number.isFinite(computedMs) &&
    nowMs - computedMs <= MOON_MAX_AGE_MS &&
    Boolean(moon.phaseName && moon.nextFullMoon?.time) &&
    !(pass && nowMs >= Date.parse(pass.set));
  if (!usable) {
    const lun = calcLunarMetrics(nowMs);
    return {
      moon: null,
      name: lun.phaseName,
      illum: lun.illuminationPct,
      phaseFraction: lun.phaseFraction,
      daysToFull: lun.daysToFullMoon,
    };
  }
  const up = pass ? Date.parse(pass.rise) <= nowMs : moon.status === "always_up";
  const eclipse =
    moon.eclipseTonight && nowMs < Date.parse(moon.eclipseTonight.visibleUntil) ? moon.eclipseTonight : null;
  return {
    moon,
    nowMs,
    name: moon.phaseName,
    illum: Math.round(Number(moon.illumination)),
    phaseFraction: Number(moon.phaseFraction),
    southern: Boolean(moon.southernSky),
    daysToFull: moonDaysUntil(moon.nextFullMoon.time, nowMs, moon.computedAt),
    pass,
    up,
    fresh: up && nowMs - computedMs < MOON_DIRECTION_MAX_AGE_MS,
    eclipse,
    event: eclipse ? "Eclipse tonight" : moon.isSupermoon ? "Supermoon" : null,
  };
}

function moonCaption(v) {
  const { moon, pass, nowMs } = v;
  if (!moon) return `Next full moon in ${v.daysToFull} days`;
  if (v.eclipse) {
    if (!v.eclipse.peakVisible) return `Visible from ${moonClock(v.eclipse.visibleFrom)}`;
    return `${v.eclipse.kind === "total" ? "Total" : "Peak"} at ${moonClock(v.eclipse.peak)}`;
  }
  if (moon.status === "always_up") return "Up all day and night";
  if (moon.status === "always_down") {
    return `${moon.nextRise ? "Not up" : "Below the horizon"}${moon.nextRise ? ` until ${moonDate(moon.nextRise)}` : ""}`;
  }
  const full =
    v.name === "Full Moon"
      ? `${v.illum}% lit`
      : v.daysToFull <= 0
      ? "Full tonight"
      : v.daysToFull === 1
      ? "Full tomorrow"
      : `Full in ${v.daysToFull}d`;
  if (!pass) return moon.nextRise ? `Rises ${moonClock(moon.nextRise)} • ${full}` : full;
  if (v.up) return `Sets ${moonClock(pass.set)} • ${full}`;
  const roseToday = moon.todayRise && moonDaysUntil(moon.todayRise, nowMs, moon.computedAt) === 0;
  if (!roseToday && moonDaysUntil(pass.rise, nowMs, moon.computedAt) > 0) {
    return `No moonrise until ${moonClock(pass.rise)}`;
  }
  return `Rises ${moonClock(pass.rise)} • ${full}`;
}

function moonNarrative(v) {
  const { moon, pass, nowMs } = v;
  if (!moon) return `${v.name}, ${v.illum}% lit. Next full moon in about ${v.daysToFull} days.`;
  const sinceFull = nowMs - Date.parse(moon.lastFullMoon?.time);
  let text;
  if (v.eclipse) {
    text = `A ${v.eclipse.kind} lunar eclipse is visible here tonight from ${moonClock(v.eclipse.visibleFrom)} to ${moonClock(v.eclipse.visibleUntil)}.`;
  } else if (moon.isSupermoon) {
    const pct = moon.currentFullMoon?.widerThanSmallestPct;
    text = pct
      ? `A supermoon: this full moon looks about ${pct}% wider than the smallest of the year.`
      : "A supermoon: this full moon looks larger than usual.";
  } else if (v.name !== "Full Moon" && sinceFull >= 0 && sinceFull <= 48 * 3600000) {
    text = `Just past full${moon.lastFullMoon.isClosestOfYear ? ", after the closest full moon of the year." : "."}`;
  } else {
    text = `${v.name}, ${v.illum}% lit. Next full moon is ${moonDate(moon.nextFullMoon.time)}.`;
  }
  if (pass && Date.parse(pass.peak) > nowMs) text += ` It is highest at ${moonClock(pass.peak)}.`;
  return text;
}

function moonStats(v, cloudCover) {
  if (!v.moon) {
    return [
      { label: "Illumination", val: `${v.illum}%`, sub: v.name },
      { label: "Next Full Moon", val: `In ${v.daysToFull} days`, sub: "Peak lunar light" },
      { label: "Cloud Cover", val: `${Math.round(cloudCover)}%`, sub: "Viewing interference" },
    ];
  }
  const { moon, pass, nowMs } = v;
  const stats = [];
  const add = (label, val, sub = "") => stats.push({ label, val, sub });
  const dayOf = (iso) => {
    const d = moonDaysUntil(iso, nowMs, moon.computedAt);
    return d === 0 ? "Today" : d === 1 ? "Tomorrow" : moonDate(iso);
  };

  if (pass) {
    add("Moonrise", moonClock(pass.rise), pass.riseDirection);
    add("Moonset", moonClock(pass.set), dayOf(pass.set));
  } else if (moon.status === "always_up") {
    add("Moon Today", "Up all day", moon.nextSet ? `Sets ${moonDate(moon.nextSet)}` : "");
  } else {
    add("Moon Today", "Not up today", moon.nextRise ? `Rises ${moonDate(moon.nextRise)}` : "");
  }

  if (v.up) {
    const height = pass ? Math.round(moonAltitudeAt(pass.path, nowMs)) : v.fresh ? Math.round(moon.altitude) : null;
    if (v.fresh) add("Where to Look Now", moon.direction, `${height}° above the horizon`);
    else add("Where to Look Now", height === null ? "Above horizon" : `${height}° up`);
  } else {
    const rise = pass
      ? `Rises ${moonClock(pass.rise)}`
      : moon.nextRise
      ? `Rises ${moonDate(moon.nextRise)}`
      : "";
    add("Where to Look Now", "Below horizon", rise);
  }

  if (pass && pass.cloudCover !== null && pass.cloudCover !== undefined) {
    const viewing = { good: "Good viewing", partly: "Partly blocked", poor: "Mostly hidden" }[pass.viewing];
    add("Clouds Tonight", `${Math.round(pass.cloudCover)}%`, viewing || "");
  }

  const d = v.daysToFull;
  add(
    "Next Full Moon",
    `${moonDate(moon.nextFullMoon.time)}, ${moonClock(moon.nextFullMoon.time)}`,
    moon.nextFullMoon.isSupermoon ? "Supermoon" : d <= 0 ? "Tonight" : d === 1 ? "Tomorrow" : `In ${d} days`
  );
  if (moon.nextNewMoon) {
    add("Next New Moon", `${moonDate(moon.nextNewMoon)}, ${moonClock(moon.nextNewMoon)}`, "Darkest skies");
  }
  if (moon.nextTotalEclipse) {
    add("Total Lunar Eclipse", moonDate(moon.nextTotalEclipse.peak, true), "Next one visible here");
  }
  return stats;
}

function getMoonSVG(v) {
  const f = v?.phaseFraction;
  if (!Number.isFinite(f)) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  }
  const outer = f > 0.5 ? 0 : 1;
  const cos = Math.cos(f * Math.PI * 2);
  const inner = cos < 0 ? outer : 1 - outer;
  const rx = (Math.abs(cos) * 12.2).toFixed(2);
  const halo = v.event
    ? '<circle cx="16" cy="16" r="15.6" fill="rgba(251,191,36,.30)"/>'
    : '<circle cx="16" cy="16" r="14.2" fill="rgba(232,121,249,.14)"/>';
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${halo}<g${v.southern ? ' transform="rotate(180 16 16)"' : ""}>
    <circle cx="16" cy="16" r="12.2" fill="#1e1b4b" stroke="rgba(232,121,249,.55)" stroke-width="1.2"/>
    <path d="M16 3.8A12.2 12.2 0 0 ${outer} 16 28.2A${rx} 12.2 0 0 ${inner} 16 3.8Z" fill="#f5d0fe"/>
    <circle cx="12.2" cy="11.8" r="2.3" fill="rgba(168,85,247,.28)"/>
    <circle cx="19.5" cy="14.2" r="3.1" fill="rgba(168,85,247,.26)"/>
    <circle cx="15.2" cy="20.4" r="1.9" fill="rgba(168,85,247,.22)"/>
    <circle cx="16" cy="16" r="12.2" fill="none" stroke="rgba(245,208,254,.65)"/></g></svg>`;
}

// Height above the horizon (0-90°) across one rise-to-set pass.
function getMoonSkyChartSVG(v) {
  const { pass, nowMs, up } = v;
  const start = Date.parse(pass.rise);
  const span = Date.parse(pass.set) - start || 1;
  const x = (ms) => 30 + Math.max(0, Math.min(1, (ms - start) / span)) * 294;
  const y = (alt) => 108 - (Math.max(0, Math.min(90, alt)) / 90) * 92;
  const line = (pass.path || [])
    .map((p) => `${x(Date.parse(p.time)).toFixed(1)},${y(Number(p.altitude)).toFixed(1)}`)
    .join(" ");
  const grid = [0, 45, 90]
    .map((a) => `<line class="moon-grid" x1="30" x2="330" y1="${y(a)}" y2="${y(a)}"/><text x="24" y="${y(a) + 3}" text-anchor="end">${a}°</text>`)
    .join("");
  let marker = "";
  if (up) {
    const nx = x(nowMs).toFixed(1);
    const ny = y(moonAltitudeAt(pass.path, nowMs)).toFixed(1);
    const left = Number(nx) > 66;
    marker = `<line class="moon-now-line" x1="${nx}" x2="${nx}" y1="${ny}" y2="108"/>
      <circle class="moon-now-dot" cx="${nx}" cy="${ny}" r="5.5"/>
      <text class="moon-now-label" x="${Number(nx) + (left ? -9 : 9)}" y="${ny - 7}" text-anchor="${left ? "end" : "start"}">NOW</text>`;
  }
  const peakX = Math.max(105, Math.min(250, x(Date.parse(pass.peak))));
  return `<svg viewBox="0 0 330 130" role="img" aria-label="Moon height from rise to set">
    <defs><linearGradient id="zus-moon-sky" x2="0" y2="1"><stop stop-color="#818cf8" stop-opacity=".45"/><stop offset="1" stop-color="#818cf8" stop-opacity="0"/></linearGradient></defs>
    ${grid}<polygon points="30,108 ${line} 324,108" fill="url(#zus-moon-sky)"/>
    <polyline points="${line}" fill="none" stroke="#818cf8" stroke-width="2.4"/>${marker}
    <text x="30" y="125">${moonClock(pass.rise)}</text>
    <text x="${peakX.toFixed(1)}" y="125" text-anchor="middle">${moonClock(pass.peak)}</text>
    <text x="328" y="125" text-anchor="end">${moonClock(pass.set)}</text></svg>`;
}

// Top: Earth, the moon and the gap at one true scale, with a tick per Earth width.
// Bottom: tonight's disc against an average one, also at true relative size.
function getMoonDistanceSVG(v) {
  const { moon, nowMs } = v;
  const near = moon.orbitClosest;
  const far = moon.orbitFarthest;
  const km = Number(moon.distanceKm);
  const miles = (state.settings?.distanceUnit || (state.useImperial ? "mi" : "km")) === "mi";
  const unit = miles ? "mi" : "km";
  const fmt = (n) => Math.round(Number(n) * (miles ? 0.621371 : 1)).toLocaleString("en-US");
  const earthKm = 12742;
  const moonKm = 3474;
  const scale = 314 / 407000; // a little past the farthest the moon ever gets
  const xAt = (n) => (10 + Number(n) * scale).toFixed(2);
  const earthW = earthKm * scale;
  const earths = Math.floor((km - earthKm / 2 - moonKm / 2) / earthKm);
  const start = 10 + earthW / 2;
  const ticks = Array.from({ length: earths }, (_, i) => `M${(start + (i + 1) * earthW).toFixed(2)} 23.5v5`).join("");
  const size = 384400 / km;
  const sizePct = Math.round((size - 1) * 100);
  const pct = Math.round(Number(moon.closerThanAveragePct));
  const sizeText = sizePct
    ? `Looks ${Math.abs(sizePct)}% ${sizePct > 0 ? "wider" : "narrower"} than average`
    : "Looks its average size";
  const compared = pct
    ? `${Math.abs(pct)}% ${pct > 0 ? "closer" : "farther"} than average`
    : "About its average distance";
  const trend =
    Date.parse(near.time) > nowMs
      ? `Getting closer until ${moonDate(near.time)}`
      : `Moving away until ${moonDate(far.time)}`;
  return `<div class="moon-distance"><div class="tile-modal-chart-header">
    <span class="section-kicker">Distance From Earth</span>
    <span class="tile-modal-badge tile-modal-spread-badge">Now ${fmt(km)} ${unit}</span></div>
    <svg viewBox="0 0 330 140" role="img" aria-label="Moon distance from Earth to scale, ${fmt(km)} ${unit}">
    <path class="moon-ruler" d="M${start.toFixed(2)} 26H${xAt(km)}${ticks}"/>
    <circle cx="10" cy="26" r="${(earthW / 2).toFixed(2)}" fill="#38bdf8"/>
    <circle cx="${xAt(km)}" cy="26" r="${((moonKm * scale) / 2).toFixed(2)}" fill="#f5d0fe"/>
    <path d="M${xAt(near.distanceKm)} 34v4H${xAt(far.distanceKm)}v-4" fill="none" stroke="#818cf8" stroke-width="1.5"/>
    <text x="5" y="13">Earth</text>
    <text x="${((start + Number(xAt(km))) / 2).toFixed(1)}" y="13" text-anchor="middle">${earths} Earths fit in between</text>
    <text x="${Math.min(Number(xAt(km)), 314)}" y="13" text-anchor="middle">Moon</text>
    <text x="5" y="53">True to scale</text>
    <text x="324" y="53" text-anchor="end">This orbit: ${fmt(near.distanceKm)} to ${fmt(far.distanceKm)} ${unit}</text>
    <g transform="translate(34 108) scale(${((23 * size) / 12.2).toFixed(4)})"><circle r="12.2" fill="#f5d0fe"/>
      <circle cx="-3.8" cy="-4.2" r="2.3" fill="rgba(168,85,247,.28)"/><circle cx="3.5" cy="-1.8" r="3.1" fill="rgba(168,85,247,.26)"/><circle cx="-.8" cy="4.4" r="1.9" fill="rgba(168,85,247,.22)"/></g>
    <circle cx="34" cy="108" r="23" fill="none" stroke="${size >= 1 ? "#4f46e5" : "#c7d2fe"}" stroke-width="1.2" stroke-dasharray="3 3"/>
    <text class="moon-value" x="75" y="94">${sizeText}</text>
    <text x="75" y="110">${compared} • Ring = average size</text>
    <text x="75" y="125">${trend}</text></svg></div>`;
}

function calcCloudCeilingFt(w) {
  const cloud = Number(w?.cloudCover ?? 20);
  if (cloud < 15) return { label: "Unlimited", ceilingFt: 25000, status: "Clear Sky" };
  const spread = Math.max(0.5, Number(w?.temperature ?? 15) - Number(w?.dewPoint ?? 10));
  const ft = Math.round(skyClamp(spread * 400 + (100 - cloud) * 90, 600, 22000) / 100) * 100;
  const status = ft < 2000 ? "Low Ceiling" : ft < 6000 ? "Broken Deck" : "High Ceiling";
  return { label: `${ft.toLocaleString()} ft`, ceilingFt: ft, status };
}

function calcLightningProximityMetrics(w) {
  const dopTel = dopplerRadarMap.telemetry;
  const strikes24h = dopplerRadarMap.lightningData?.strikes?.length ?? 0;
  const nearest = dopTel?.nearestLightningMiles ?? null;
  if (nearest !== null && nearest !== undefined) {
    return {
      nearestMiles: Number(nearest),
      strikes24h,
      statusLabel: nearest <= 12 ? "Active Nearby" : "Distant Activity",
    };
  }
  const isT = [95, 96, 99].includes(Number(w?.wmoCode ?? 0));
  return {
    nearestMiles: isT ? 4.2 : null,
    strikes24h: strikes24h || (isT ? 14 : 0),
    statusLabel: isT ? "Storm Overhead" : "All Clear",
  };
}

function computeTileSummary(tileId, w) {
  if (!w) return { label: "--", value: "--", badge: "--", pillClass: "pill-sky", pct: 20, sub: "--", tile: tileId };
  const aqi = Math.round(w.usAqi ?? 28);
  const { humidex } = calculateHumidex(w.temperature, w.dewPoint, w.humidity);
  const hRounded = Math.round(humidex);
  const hTier = humidexComfortTier(hRounded);
  const uv = Math.round((w.uvIndex ?? 0) * 10) / 10;

  switch (tileId) {
    case "wind":
      return {
        tile: "wind",
        label: `Wind <span class="micro-header-unit">&middot; ${getWindUnitLabel(true)}</span>`,
        plainLabel: "Wind",
        value: Number.isFinite(w.windSpeed) ? (state.settings?.windUnit === "ms" ? convertWindNumber(w.windSpeed).toFixed(1) : String(Math.round(convertWindNumber(w.windSpeed)))) : "--",
        cardValue: formatWind(w.windSpeed),
        badge: compassDirection(w.windDirection),
        pillClass: "pill-sky",
        pct: skyClamp((w.windSpeed / 65) * 100, 4, 100),
        sub: `Gusts to ${formatWind(w.windGusts)}`,
      };
    case "aqi":
      return {
        tile: "aqi",
        label: "AQI",
        plainLabel: "Air Quality",
        value: String(aqi),
        cardValue: String(aqi),
        badge: aqi <= 50 ? "Good" : aqi <= 100 ? "Mod" : aqi <= 150 ? "Sens" : "Poor",
        pillClass: aqi <= 50 ? "pill-emerald" : aqi <= 100 ? "pill-amber" : "pill-rose",
        pct: skyClamp((aqi / 200) * 100, 4, 100),
        sub: `${aqiCategoryLabel(aqi)} (PM2.5: ${Number(w.pm25 || 0).toFixed(1)} µg/m³)`,
      };
    case "humidex":
      return {
        tile: "humidity",
        label: "Comfort",
        plainLabel: "Heat Comfort",
        value: String(hRounded),
        cardValue: `${hRounded} Index`,
        badge: hTier.shortLabel,
        pillClass: hTier.pillClass,
        pct: skyClamp((hRounded / 48) * 100, 5, 100),
        sub: `${hTier.label} • Dew ${formatTemp(w.dewPoint)}`,
      };
    case "uv":
      return {
        tile: "uv",
        label: "UV",
        plainLabel: "UV Index",
        value: String(uv),
        cardValue: String(uv),
        badge: uv < 3 ? "Low" : uv < 6 ? "Mod" : uv < 8 ? "High" : "Extreme",
        pillClass: uv < 3 ? "pill-amber" : uv < 6 ? "pill-orange" : "pill-rose",
        pct: skyClamp((uv / 11) * 100, 3, 100),
        sub: uvAdvice(uv),
      };
    case "humidity":
      return {
        tile: "humidity",
        label: "Humidity",
        plainLabel: "Humidity",
        value: `${Math.round(w.humidity)}%`,
        cardValue: `${Math.round(w.humidity)}%`,
        badge: muggyBadge(w.dewPoint),
        pillClass: "pill-cyan",
        pct: skyClamp(w.humidity, 4, 100),
        sub: `Dew point ${formatTemp(w.dewPoint)}`,
      };
    case "visibility":
      return {
        tile: "visibility",
        label: "Visibility",
        plainLabel: "Visibility",
        value: formatDistanceValue(w.visibilityKm),
        cardValue: formatDistanceValue(w.visibilityKm),
        badge: w.visibilityKm >= 14 ? "Clear" : w.visibilityKm >= 7 ? "Mod" : "Reduced",
        pillClass: "pill-violet",
        pct: skyClamp((w.visibilityKm / 16) * 100, 4, 100),
        sub: `${Math.round(w.cloudCover)}% cloud cover`,
      };
    case "solar": {
      const sr = parseClockParts(w.sunrise)?.label || "--:--";
      const ss = parseClockParts(w.sunset)?.label || "--:--";
      const isDay = Boolean(w.isDay ?? true);
      const primary = isDay ? ss : sr;
      const secondary = isDay ? `Sunrise ${sr}` : `Sunset ${ss}`;
      const badgeStr = isDay
        ? `Set ${ss.replace(/\s*AM$/i, "A").replace(/\s*PM$/i, "P")}`
        : `Rise ${sr.replace(/\s*AM$/i, "A").replace(/\s*PM$/i, "P")}`;
      return {
        tile: "solar",
        label: isDay ? "Sunset" : "Sunrise",
        plainLabel: isDay ? "Sunset" : "Sunrise",
        value: primary,
        cardValue: primary,
        badge: badgeStr,
        pillClass: "pill-orange",
        pct: 50,
        sub: secondary,
      };
    }
    case "pressure":
      return {
        tile: "pressure",
        label: "Pressure",
        plainLabel: "Pressure",
        value: formatPressure(w.pressure).split(" ")[0],
        cardValue: formatPressure(w.pressure),
        badge: w.pressure >= 1018 ? "High" : w.pressure <= 1008 ? "Low" : "Steady",
        pillClass: "pill-violet",
        pct: skyClamp(((w.pressure - 980) / 60) * 100, 5, 100),
        sub: `${Math.round(w.pressure)} hPa sea-level`,
      };
    case "precip": {
      const pop = Math.round(w.hourly?.[0]?.precipProb ?? 0);
      const precipPhase = String(w.precipType || w.hourly?.[0]?.precipType || "").toLowerCase();
      const isSleetOrMix =
        precipPhase === "sleet" ||
        precipPhase.includes("mix") ||
        precipPhase.includes("ice") ||
        precipPhase.includes("freez") ||
        w.condition?.key === "sleet" ||
        /sleet|mix|freez/i.test(w.condition?.label || "");
      const isSnowPhase = !isSleetOrMix && (precipPhase === "snow" || w.condition?.key === "snow");
      const chanceNoun = isSleetOrMix ? "precip" : isSnowPhase ? "snow" : "rain";
      return {
        tile: "precip",
        label: "Precip",
        plainLabel: "24h Precip",
        value: `${pop}%`,
        cardValue: formatPrecipAmount(w.daily?.[0]?.precipSumMm ?? 0),
        badge: `${pop}% Now`,
        pillClass: "pill-sky",
        pct: skyClamp(pop, 4, 100),
        sub: `Current ${chanceNoun} chance ${pop}%`,
      };
    }
    case "storm": {
      const st = calcStormThreatMetrics(w);
      return {
        tile: "storm",
        label: "Storm",
        plainLabel: "Storm Risk",
        value: `${st.threatScore}%`,
        cardValue: `${st.threatScore}%`,
        badge: st.category,
        pillClass: st.threatScore >= 52 ? "pill-rose" : st.threatScore >= 28 ? "pill-amber" : "pill-emerald",
        pct: st.threatScore,
        sub: `${st.lightningProbPct}% lightning probability`,
      };
    }
    case "pollen": {
      const pol = calcPollenMetrics(w);
      return {
        tile: "pollen",
        label: "Pollen",
        plainLabel: "Pollen",
        value: pol.isOffSeason ? "Off" : String(pol.index),
        cardValue: pol.isOffSeason ? "Off-Season" : `${pol.index} / 12`,
        badge: pol.category,
        pillClass: pol.index >= 6 ? "pill-rose" : pol.index >= 3 ? "pill-amber" : "pill-emerald",
        pct: skyClamp((pol.index / 12) * 100, 5, 100),
        sub: pol.isOffSeason ? "Dormant in cold air" : `${pol.dominantType} dominant`,
      };
    }
    case "lightning": {
      const lt = calcLightningProximityMetrics(w);
      return {
        tile: "lightning",
        label: "Strikes",
        plainLabel: "Lightning",
        value: lt.nearestMiles !== null ? formatDistanceValue(lt.nearestMiles / 0.621371) : "None",
        cardValue: lt.nearestMiles !== null ? formatDistanceValue(lt.nearestMiles / 0.621371) : "Clear",
        badge: lt.statusLabel,
        pillClass: lt.nearestMiles !== null && lt.nearestMiles <= 12 ? "pill-rose" : "pill-amber",
        pct: lt.nearestMiles !== null ? 80 : 12,
        sub: `${lt.strikes24h} strikes nearby (24h)`,
      };
    }
    case "stargazing": {
      const st = calcStargazingMetrics(w);
      return {
        tile: "stargazing",
        label: "Stars",
        plainLabel: "Stargazing",
        value: `${st.score}%`,
        cardValue: `${st.score}%`,
        badge: st.rating,
        pillClass: st.score >= 70 ? "pill-emerald" : "pill-violet",
        pct: st.score,
        sub: `${st.seeingLabel} seeing • ${Math.round(w.cloudCover)}% clouds`,
      };
    }
    case "cloud_ceiling": {
      const cc = calcCloudCeilingFt(w);
      return {
        tile: "cloud_ceiling",
        label: "Ceiling",
        plainLabel: "Cloud Ceiling",
        value: cc.ceilingFt >= 25000 ? "Unlim" : `${Math.round(cc.ceilingFt / 1000)}k ft`,
        cardValue: cc.label,
        badge: cc.status,
        pillClass: cc.ceilingFt < 2000 ? "pill-amber" : "pill-sky",
        pct: skyClamp((cc.ceilingFt / 25000) * 100, 8, 100),
        sub: `${Math.round(w.cloudCover)}% cloud coverage`,
      };
    }
    case "fire": {
      const fr = calcFireDangerMetrics(w);
      return {
        tile: "fire",
        label: "Fire",
        plainLabel: "Fire Risk",
        value: String(fr.index),
        cardValue: `${fr.index} / 100`,
        badge: fr.category,
        pillClass: fr.index >= 64 ? "pill-rose" : fr.index >= 35 ? "pill-amber" : "pill-emerald",
        pct: fr.index,
        sub: `${Math.round(w.humidity)}% RH • Gusts ${formatWind(w.windGusts)}`,
      };
    }
    case "moon": {
      const v = getMoonView(w);
      return {
        tile: "moon",
        label: "Moon",
        plainLabel: "Moon Phase",
        value: `${v.illum}%`,
        cardValue: v.name,
        badge: v.eclipse ? "Eclipse" : v.event || `${v.illum}% Illum`,
        pillClass: v.event ? "pill-gold" : "pill-violet",
        cardClass: v.event ? "moon-event" : "",
        pct: v.illum,
        sub: moonCaption(v),
      };
    }
    case "stations":
      return {
        tile: "stations",
        label: "Stations",
        plainLabel: "Local Stations",
        value: String((w.nearbyStations?.length || 3)),
        cardValue: w.localStationName || "Hyperlocal",
        badge: `${w.nearbyStations?.length || 3} Active`,
        pillClass: "pill-cyan",
        pct: 88,
        sub: `Avg temp ${formatTemp(w.temperature)}`,
      };
    case "feelslike":
      return {
        tile: "feelslike",
        label: "Feels Like",
        plainLabel: "Feels Like",
        value: formatTemp(w.feelsLike),
        cardValue: formatTemp(w.feelsLike),
        badge: w.feelsLike > w.temperature + 1 ? "Warmer" : w.feelsLike < w.temperature - 1 ? "Cooler" : "Similar",
        pillClass: "pill-orange",
        pct: 60,
        sub: `Air temp ${formatTemp(w.temperature)}`,
      };
    case "dewpoint":
    default:
      return {
        tile: "dewpoint",
        label: "Dew Point",
        plainLabel: "Dew Point",
        value: formatTemp(w.dewPoint),
        cardValue: formatTemp(w.dewPoint),
        badge: muggyBadge(w.dewPoint),
        pillClass: "pill-cyan",
        pct: skyClamp(((w.dewPoint + 10) / 35) * 100, 6, 100),
        sub: `${Math.round(w.humidity)}% relative humidity`,
      };
  }
}

function muggyBadge(dewPointC) {
  if (dewPointC < 10) return "Dry";
  if (dewPointC < 15.5) return "Ideal";
  if (dewPointC < 18.5) return "Humid";
  if (dewPointC < 21) return "Muggy";
  return "Oppressive";
}

function compassDirection(deg) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(((deg %= 360) < 0 ? deg + 360 : deg) / 45) % 8];
}

function muggyDescription(dewPointC) {
  if (dewPointC < 10) return "Dry & crisp";
  if (dewPointC < 15.5) return "Pleasant & comfortable";
  if (dewPointC < 18.5) return "Slightly humid";
  if (dewPointC < 21) return "Muggy";
  return "Oppressive humidity";
}

function calculateHumidex(tempC, dewPointC = null, relativeHumidity = null) {
  const T = Number(tempC ?? 0);
  let e;
  if (dewPointC !== null && dewPointC !== undefined && !Number.isNaN(Number(dewPointC))) {
    const Td = Number(dewPointC);
    e = 6.11 * Math.pow(10, (7.5 * Td) / (237.3 + Td));
  } else {
    const rh = Math.max(0, Math.min(100, Number(relativeHumidity ?? 50)));
    e = (rh / 100) * 6.112 * Math.exp((17.67 * T) / (T + 243.5));
  }
  const humidex = T + (5 / 9) * (e - 10);
  return { humidex, vaporPressureHpa: e };
}

/* Thermodynamic Wet-Bulb & Winter Precipitation Physics */
function calcWetBulbC(tempC, rhPct) {
  const t = Number(tempC);
  const rh = Math.max(1.0, Math.min(100.0, Number(rhPct) || 50));
  if (Number.isNaN(t)) return null;
  const tw =
    t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(t + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035;
  return Math.round(tw * 10) / 10;
}

function calcSnowLiquidRatio(tempC, precipType = null) {
  if (precipType === "sleet") return 3.0;
  if (precipType === "rain") return 0.0;
  const t = Number(tempC);
  if (Number.isNaN(t)) return 10.0;
  let slr;
  if (t >= 0.5) {
    slr = Math.max(4.0, 10.0 - 3.0 * t);
  } else if (t >= -15.0) {
    slr = 10.0 + (8.0 / 15.0) * (-t);
  } else if (t >= -25.0) {
    slr = Math.max(14.0, 18.0 - 0.3 * (-t - 15.0));
  } else {
    slr = 14.0;
  }
  return Math.round(slr * 10) / 10;
}

function formatSnowAccum(accumCm) {
  if (accumCm === null || accumCm === undefined || Number.isNaN(Number(accumCm))) return null;
  const cm = Number(accumCm);
  if (state.useImperial) {
    const inches = cm / 2.54;
    if (inches < 0.1) return null;
    return `${inches >= 10 ? Math.round(inches) : inches.toFixed(1)}"`;
  }
  if (cm < 0.25) return null;
  return `${cm >= 10 ? Math.round(cm) : cm.toFixed(1)} cm`;
}

function formatRainAccum(precipMm) {
  if (precipMm === null || precipMm === undefined || Number.isNaN(Number(precipMm))) return null;
  const mm = Number(precipMm);
  if (mm <= 0) return null;
  const u = state.settings?.precipUnit || (state.useImperial ? "in" : "mm");
  if (u === "in") {
    const inches = mm / 25.4;
    if (inches < 0.05) return null;
    return `${inches >= 10 ? inches.toFixed(1) : inches.toFixed(2)}"`;
  }
  if (mm < 1.0) return null;
  return `${mm >= 10 ? Math.round(mm) : mm.toFixed(1)} mm`;
}

function humidexComfortTier(humidexVal) {
  const h = Math.round(Number(humidexVal ?? 0));
  if (h < 20) {
    return { label: "Cool", shortLabel: "Cool", pillClass: "pill-sky" };
  }
  if (h <= 29) {
    return { label: "Comfortable", shortLabel: "Comfy", pillClass: "pill-emerald" };
  }
  if (h <= 39) {
    return { label: "Muggy", shortLabel: "Muggy", pillClass: "pill-amber" };
  }
  return { label: "Dangerous", shortLabel: "Danger", pillClass: "pill-rose" };
}

function aqiCategoryLabel(aqi) {
  if (aqi === null || aqi === undefined) return "Good air quality";
  if (aqi <= 50) return "Good — Clean air";
  if (aqi <= 100) return "Moderate — Acceptable";
  if (aqi <= 150) return "Unhealthy for sensitive groups";
  if (aqi <= 200) return "Unhealthy";
  return "Very Unhealthy";
}

function uvAdvice(uv) {
  if (uv < 3) return "Low — Minimal protection needed";
  if (uv < 6) return "Moderate — Shade during midday";
  if (uv < 8) return "High — Sun protection recommended";
  if (uv < 11) return "Very High — Extra protection required";
  return "Extreme — Avoid direct midday sun";
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Canonical City-Timezone Parsing & Formatting (Immune to Visitor OS Timezone) */
const _cityTzFormatterCache = new Map();

function getCachedDateFormatter(timeZone, opts = {}) {
  const key = `${timeZone || "__local__"}|${JSON.stringify(opts)}`;
  let fmt = _cityTzFormatterCache.get(key);
  if (!fmt) {
    const finalOpts = timeZone ? { ...opts, timeZone } : { ...opts };
    fmt = new Intl.DateTimeFormat("en-US", finalOpts);
    _cityTzFormatterCache.set(key, fmt);
    if (_cityTzFormatterCache.size > 64) {
      const oldest = _cityTzFormatterCache.keys().next().value;
      _cityTzFormatterCache.delete(oldest);
    }
  }
  return fmt;
}

function getCityTzContext(overrideCtx = null) {
  const iana = overrideCtx?.ianaTimezone ?? state.weather?.ianaTimezone ?? null;
  const offsetRaw = overrideCtx?.utcOffsetSeconds ?? state.weather?.utcOffsetSeconds ?? null;
  const utcOffsetSeconds =
    offsetRaw !== null && offsetRaw !== undefined && Number.isFinite(Number(offsetRaw))
      ? Number(offsetRaw)
      : null;
  return { ianaTimezone: iana, utcOffsetSeconds };
}

function isValidCityIanaTimezone(ianaTimezone, utcOffsetSeconds = null) {
  if (!ianaTimezone || typeof ianaTimezone !== "string") return false;
  const trimmed = ianaTimezone.trim();
  if (!trimmed || trimmed.toLowerCase() === "auto") return false;
  if (trimmed === "UTC" && utcOffsetSeconds !== null && Number(utcOffsetSeconds) !== 0) {
    return false;
  }
  try {
    getCachedDateFormatter(trimmed, { hour: "numeric" });
    return true;
  } catch (_) {
    return false;
  }
}

function getCityClockParts(utcMs, tzCtx = null) {
  const safeMs = Number.isFinite(utcMs) ? utcMs : Date.now();
  const ctx = getCityTzContext(tzCtx);
  const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

  if (isValidCityIanaTimezone(ctx.ianaTimezone, ctx.utcOffsetSeconds)) {
    const parts = getCachedDateFormatter(ctx.ianaTimezone, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(safeMs));
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    const year = map.year || 1970;
    const month = map.month || 1;
    const day = map.day || 1;
    const hour = (map.hour || 0) % 24;
    const minute = map.minute || 0;
    const second = map.second || 0;
    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
      hourFrac: hour + minute / 60 + second / 3600,
    };
  }

  const d =
    ctx.utcOffsetSeconds !== null
      ? new Date(safeMs + ctx.utcOffsetSeconds * 1000)
      : new Date(safeMs);
  const useUtc = ctx.utcOffsetSeconds !== null;
  const year = useUtc ? d.getUTCFullYear() : d.getFullYear();
  const month = (useUtc ? d.getUTCMonth() : d.getMonth()) + 1;
  const day = useUtc ? d.getUTCDate() : d.getDate();
  const hour = useUtc ? d.getUTCHours() : d.getHours();
  const minute = useUtc ? d.getUTCMinutes() : d.getMinutes();
  const second = useUtc ? d.getUTCSeconds() : d.getSeconds();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    hourFrac: hour + minute / 60 + second / 3600,
  };
}

function parseCityTimeToUtcMs(input, tzCtx = null) {
  if (input === null || input === undefined || input === "") return null;
  if (input instanceof Date) {
    const ms = input.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof input === "number") {
    return Number.isFinite(input) ? input : null;
  }
  let s = String(input).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) {
    s = s.replace(/\s+/, "T");
  }
  // Explicit timezone offset or UTC Z suffix
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const norm = s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    const parsed = Date.parse(norm);
    return Number.isFinite(parsed) ? parsed : null;
  }
  // Naive ISO wall-clock string in target city local time
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const hh = Number(m[4] || 0);
    const mm = Number(m[5] || 0);
    const ss = Number(m[6] || 0);
    const ctx = getCityTzContext(tzCtx);
    const fallbackOff =
      ctx.utcOffsetSeconds !== null ? ctx.utcOffsetSeconds : -new Date().getTimezoneOffset() * 60;
    let utcGuess = Date.UTC(year, month - 1, day, hh, mm, ss) - fallbackOff * 1000;
    if (isValidCityIanaTimezone(ctx.ianaTimezone, ctx.utcOffsetSeconds)) {
      const got = getCityClockParts(utcGuess, {
        ianaTimezone: ctx.ianaTimezone,
        utcOffsetSeconds: ctx.utcOffsetSeconds,
      });
      const wantedWall = Date.UTC(year, month - 1, day, hh, mm, ss);
      const gotWall = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, got.second);
      utcGuess += wantedWall - gotWall;
    }
    return utcGuess;
  }
  const fallback = Date.parse(s);
  return Number.isFinite(fallback) ? fallback : null;
}

function formatCityTime(input, fmtOpts = { hour: "numeric", minute: "2-digit" }, tzCtx = null) {
  const utcMs = parseCityTimeToUtcMs(input, tzCtx);
  if (utcMs === null || !Number.isFinite(utcMs)) return "--";
  const ctx = getCityTzContext(tzCtx);
  if (isValidCityIanaTimezone(ctx.ianaTimezone, ctx.utcOffsetSeconds)) {
    return getCachedDateFormatter(ctx.ianaTimezone, fmtOpts).format(new Date(utcMs));
  }
  if (ctx.utcOffsetSeconds !== null) {
    const shifted = new Date(utcMs + ctx.utcOffsetSeconds * 1000);
    return getCachedDateFormatter("UTC", fmtOpts).format(shifted);
  }
  return getCachedDateFormatter(null, fmtOpts).format(new Date(utcMs));
}

function formatCityDateFromKey(dayKey, fmtOpts = { weekday: "short" }) {
  if (!dayKey || typeof dayKey !== "string") return "--";
  const m = dayKey.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "--";
  const noonUtc = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  return getCachedDateFormatter("UTC", fmtOpts).format(noonUtc);
}

function parseClockParts(iso, tzCtx = null) {
  if (!iso || typeof iso !== "string") return null;
  const trimmed = iso.trim();
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const utcMs = parseCityTimeToUtcMs(trimmed, tzCtx);
    if (utcMs === null) return null;
    const p = getCityClockParts(utcMs, tzCtx);
    const label = formatCityTime(utcMs, { hour: "numeric", minute: "2-digit" }, tzCtx);
    return { label, frac: p.hourFrac, totalMin: p.hour * 60 + p.minute };
  }
  const tIdx = trimmed.indexOf("T");
  const timePart = tIdx >= 0 ? trimmed.slice(tIdx + 1) : trimmed;
  const [hStr, mStr] = timePart.split(":");
  const h = Number(hStr);
  const m = Number((mStr || "00").slice(0, 2));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mPad = m < 10 ? `0${m}` : `${m}`;
  return { label: `${h12}:${mPad} ${ampm}`, frac: h + m / 60, totalMin: h * 60 + m };
}

function toggleMobileSearch(forceOpen) {
  const topNav = document.querySelector(".top-nav");
  const firstScreen = document.getElementById("mobile-first-screen");
  const toggleBtn = document.getElementById("mobile-search-toggle-btn");
  const searchInput = document.getElementById("city-search-input");
  const dropdown = document.getElementById("search-dropdown");
  if (!topNav) return;

  const isCurrentlyOpen = topNav.classList.contains("mobile-search-open");
  const nextOpen = typeof forceOpen === "boolean" ? forceOpen : !isCurrentlyOpen;

  topNav.classList.toggle("mobile-search-open", nextOpen);
  if (firstScreen) {
    firstScreen.classList.toggle("search-expanded", nextOpen);
  }
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-expanded", String(nextOpen));
  }
  if (nextOpen) {
    requestAnimationFrame(() => {
      if (searchInput) searchInput.focus();
    });
  } else {
    if (dropdown) dropdown.classList.remove("open");
    if (searchInput) searchInput.blur();
  }
}

/* Render Compact Recent Searches Strip (Max 3 Cities, Excluding Currently Displayed City) */
function renderLocationsStrip() {
  const strip = document.getElementById("locations-strip");
  if (!strip) return;
  strip.innerHTML = "";

  const otherCities = state.recentSearches
    .filter((loc) => {
      const sameCoords =
        Math.abs(loc.latitude - state.location.latitude) < 0.05 &&
        Math.abs(loc.longitude - state.location.longitude) < 0.05;
      const sameName =
        (loc.name || "").trim().toLowerCase() ===
        (state.location.name || "").trim().toLowerCase();
      return !sameCoords && !sameName;
    })
    .slice(0, 3);

  if (!otherCities.length) {
    strip.classList.add("empty");
    return;
  }
  strip.classList.remove("empty");

  const label = document.createElement("span");
  label.className = "recent-label";
  label.textContent = "Recent:";
  strip.appendChild(label);

  otherCities.forEach((loc) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "location-chip";
    btn.innerHTML = `<span>${loc.name}</span><span class="chip-remove">&times;</span>`;

    btn.addEventListener("click", (e) => {
      if (e.target.classList.contains("chip-remove")) {
        e.stopPropagation();
        removeRecentSearch(loc.latitude, loc.longitude);
        return;
      }
      state.location = { ...loc };
      toggleMobileSearch(false);
      saveRecentSearch(state.location);
      renderLocationsStrip();
      loadWeatherForCurrentLocation();
    });
    strip.appendChild(btn);
  });
}

const ZUS_API_HTTPS_HOST = "https://api.zuscast.com";
const ZUS_API_LAN_HOST = "http://192.168.1.65:8000";
const IS_LOCALHOST_DEV =
  typeof window !== "undefined" &&
  window.location.protocol === "http:" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
const ZUS_API_LOCAL_OVERRIDE = (() => {
  if (!IS_LOCALHOST_DEV || typeof window === "undefined") return "";
  try {
    const param = new URLSearchParams(window.location.search).get("api") || "";
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(param.trim())
      ? param.trim().replace(/\/+$/, "")
      : "";
  } catch {
    return "";
  }
})();
const ZUS_API_HOST = ZUS_API_LOCAL_OVERRIDE || (IS_LOCALHOST_DEV ? ZUS_API_LAN_HOST : ZUS_API_HTTPS_HOST);
const ZUS_API_BASE = `${ZUS_API_HOST}/api/v1`;

const WEATHER_CACHE_TTL_MS = 3 * 60 * 1000;
const weatherResponseCache = new Map();
let weatherLoadSeqId = 0;
let weatherAbortController = null;
let bootWeatherLoaded = false;

function weatherCacheKey(lat, lon) {
  const rLat = (Math.round(Number(lat) * 50) / 50).toFixed(2);
  const rLon = (Math.round(Number(lon) * 50) / 50).toFixed(2);
  return `${rLat},${rLon}`;
}

function formatCacheGridCoord(coord) {
  const rounded = Math.round(Number(coord) * 100) / 100;
  return (rounded === 0 ? 0 : rounded).toFixed(2);
}

function formatRegionalPackCoord(coord) {
  const snapped = Math.round(Number(coord) * 4) / 4;
  return (snapped === 0 ? 0 : snapped).toFixed(2);
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500, externalSignal = null) {
  if (externalSignal?.aborted) return null;
  const ctrl = new AbortController();
  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: ctrl.signal });
    if (!resp.ok) return null;
    return await resp.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function fetchZusApiJson(pathAndQuery, { timeoutMs = 5000, signal = null } = {}) {
  const primary = await fetchJsonWithTimeout(`${ZUS_API_BASE}${pathAndQuery}`, timeoutMs, signal);
  if (primary) return primary;
  if (IS_LOCALHOST_DEV && !signal?.aborted) {
    return await fetchJsonWithTimeout(
      `${ZUS_API_HTTPS_HOST}/api/v1${pathAndQuery}`,
      Math.min(timeoutMs, 3800),
      signal
    );
  }
  return null;
}

/* Interactive Züs 1km Doppler Radar & 2-Hour Nowcast Map Controller */
const dopplerRadarMap = {
  map: null,
  marker: null,
  scanCircle: null,
  probeMarker: null,
  lightningLayerGroup: null,
  lightningData: null,
  probedCoords: null,
  probedTelemetry: null,
  tileLayers: {},
  _rawTilePromises: new Map(),
  _processedCanvasCache: new Map(),
  _preloadedTileUrls: new Set(),
  _readyFrameIds: new Set(),
  _lastReadyFrameId: null,
  _baseLayer: null,
  _labelLayer: null,
  activeFrameId: null,
  allFrames: [],
  frames: [],
  modalHorizonHours: 2,
  precipPhasePalette: true,
  currentIndex: 0,
  isPlaying: false,
  isScrubbing: false,
  _scrubberRafPending: false,
  _scrubberRetryCount: 0,
  _scrubberResizeObs: null,
  playTimer: null,
  telemetry: null,
  cacheStats: null,
  isModalOpen: false,
  modalCloseTimer: null,
  baseZoom: 8,
  layerMode: "both",
  showWindHeatmap: false,
  windCanvas: null,
  windCtx: null,
  _windHeatCanvas: null,
  _windHeatCtx: null,
  _windHeatImgData: null,
  _windHeatKey: null,
  _windInView: true,
  _windViewAnchor: null,
  _windBoundsCache: null,
  _syncSeqId: 0,
  _lastSyncedKey: null,
  _probeSeqId: 0,
  _probeResyncTimer: null,
  windRafId: null,
  windParticles: [],

  init() {
    const mapEl = document.getElementById("zus-doppler-map");
    if (!mapEl || typeof L === "undefined") return;

    this.map = L.map(mapEl, {
      center: [state.location.latitude, state.location.longitude],
      zoom: this.baseZoom,
      minZoom: 3,
      maxZoom: 10,
      zoomSnap: 0.25,
      zoomDelta: 1,
      fadeAnimation: false,
      zoomAnimation: true,
      markerZoomAnimation: true,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
    });

    this.initTrackpadGestures(mapEl);

    // Keyless Esri World Dark Gray Base (persistent 8-tile ring buffer so pan/zoom/modal never flashes)
    this._baseLayer = L.tileLayer(
      "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 16,
        zIndex: 1,
        keepBuffer: 8,
        updateWhenIdle: false,
        updateWhenZooming: false,
      }
    ).addTo(this.map);

    // Transparent Esri World Dark Gray Reference labels layered above the Doppler radar tiles
    this._labelLayer = L.tileLayer(
      "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 16,
        zIndex: 350,
        opacity: 0.92,
        keepBuffer: 8,
        updateWhenIdle: false,
        updateWhenZooming: false,
      }
    ).addTo(this.map);

    // 35km hyperlocal Doppler scan ring
    this.scanCircle = L.circle([state.location.latitude, state.location.longitude], {
      radius: 35000,
      color: "rgba(56, 189, 248, 0.42)",
      weight: 1.2,
      dashArray: "4 5",
      fillColor: "rgba(56, 189, 248, 0.04)",
      fillOpacity: 1,
      interactive: false,
    }).addTo(this.map);

    // Active location marker
    this.marker = L.circleMarker([state.location.latitude, state.location.longitude], {
      radius: 6,
      color: "#fbbf24",
      weight: 2,
      fillColor: "#38bdf8",
      fillOpacity: 0.95,
    }).addTo(this.map);

    this.lightningLayerGroup = L.layerGroup().addTo(this.map);

    // In inline card: click opens expanded modal.
    // In expanded modal: press-and-hold (~500ms) probes point; single tap dismisses an active probe.
    const mapContainer = this.map.getContainer();
    let holdTimer = null;
    let holdStartPt = null;
    let holdFired = false;
    let lastHoldTs = 0;

    const cancelHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      holdStartPt = null;
    };

    const isControlTarget = (target) =>
      Boolean(
        target &&
          target.closest &&
          (target.closest("#radar-controls-bar") ||
            target.closest("#radar-map-controls") ||
            target.closest("#radar-probe-toast") ||
            target.closest("#radar-hud-left"))
      );

    const startHold = (clientX, clientY, target) => {
      if (!this.isModalOpen || !this.map || isControlTarget(target)) return;
      cancelHold();
      holdFired = false;
      const rect = mapContainer.getBoundingClientRect();
      holdStartPt = { x: clientX - rect.left, y: clientY - rect.top };
      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (!holdStartPt || !this.isModalOpen || !this.map) return;
        holdFired = true;
        lastHoldTs = Date.now();
        const ll = this.map.containerPointToLatLng([holdStartPt.x, holdStartPt.y]);
        if (ll) {
          this.probePoint(ll.lat, ll.lng);
        }
      }, 500);
    };

    const moveHold = (clientX, clientY) => {
      if (!holdTimer || !holdStartPt) return;
      const rect = mapContainer.getBoundingClientRect();
      const dx = clientX - rect.left - holdStartPt.x;
      const dy = clientY - rect.top - holdStartPt.y;
      if (dx * dx + dy * dy > 64) {
        cancelHold();
      }
    };

    mapContainer.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches || e.touches.length !== 1) {
          cancelHold();
          return;
        }
        startHold(e.touches[0].clientX, e.touches[0].clientY, e.target);
      },
      { passive: true }
    );
    mapContainer.addEventListener(
      "touchmove",
      (e) => {
        if (!e.touches || e.touches.length !== 1) {
          cancelHold();
          return;
        }
        moveHold(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );
    mapContainer.addEventListener("touchend", cancelHold, { passive: true });
    mapContainer.addEventListener("touchcancel", cancelHold, { passive: true });

    mapContainer.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      startHold(e.clientX, e.clientY, e.target);
    });
    mapContainer.addEventListener("mousemove", (e) => {
      moveHold(e.clientX, e.clientY);
    });
    mapContainer.addEventListener("mouseup", cancelHold);
    mapContainer.addEventListener("mouseleave", cancelHold);
    mapContainer.addEventListener("contextmenu", (e) => {
      if (this.isModalOpen) e.preventDefault();
    });

    this.map.on("movestart zoomstart dragstart", cancelHold);

    this.map.on("click", () => {
      if (!this.isModalOpen) return;
      if (holdFired || Date.now() - lastHoldTs < 450) {
        holdFired = false;
        return;
      }
      if (this.probedCoords) {
        this.clearProbe();
      }
    });

    const radarCardEl = document.getElementById("radar-map-card");
    const frameEl = document.getElementById("radar-map-frame");
    const cardHeaderEl = document.getElementById("radar-card-header");
    const controlsBar = document.getElementById("radar-controls-bar");
    const mapControls = document.getElementById("radar-map-controls");
    const probeToast = document.getElementById("radar-probe-toast");
    const hudLeft = document.getElementById("radar-hud-left");
    const layerPill = document.getElementById("radar-layer-pill");
    const heatmapBtn = document.getElementById("radar-heatmap-btn");
    const playBtn = document.getElementById("radar-play-btn");
    const slider = document.getElementById("radar-frame-slider");
    const zoomInBtn = document.getElementById("radar-zoom-in");
    const zoomOutBtn = document.getElementById("radar-zoom-out");
    const recenterBtn = document.getElementById("radar-recenter-btn");
    const probeCloseBtn = document.getElementById("radar-probe-close");
    const modalBackdrop = document.getElementById("radar-detail-modal");
    const modalCloseBtn = document.getElementById("radar-modal-close");

    // Prevent clicks/drags on floating controls from bubbling to map click or inline expand
    [controlsBar, mapControls, probeToast, hudLeft].forEach((el) => {
      if (!el) return;
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
      ["click", "pointerdown", "mousedown", "touchstart"].forEach((evt) => {
        el.addEventListener(evt, (e) => e.stopPropagation(), { passive: true });
      });
    });

    if (layerPill) {
      layerPill.querySelectorAll(".radar-layer-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.setLayerMode(btn.dataset.layer || "radar");
        });
      });
    }

    if (heatmapBtn) {
      heatmapBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.showWindHeatmap = !this.showWindHeatmap;
        this._windHeatKey = null;
        heatmapBtn.classList.toggle("is-on", this.showWindHeatmap);
        heatmapBtn.setAttribute("aria-pressed", String(this.showWindHeatmap));
        if (this.layerMode === "wind" || this.layerMode === "both") {
          this.drawWindCanvasFrame(false);
        }
      });
    }

    this.initRegionalRadarCanvas();
    this.initWindCanvas();
    this.map.on("move zoom viewreset resize", () => {
      this.onMapViewportChanged();
    });
    this.setLayerMode("both");

    if (typeof IntersectionObserver !== "undefined" && frameEl) {
      const windObs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          this._windInView = Boolean(entry && entry.isIntersecting);
          if (this._windInView || this.isModalOpen) {
            this.resumeWindIfActive();
          } else {
            this.pauseWindLoop();
          }
        },
        { threshold: 0.02 }
      );
      windObs.observe(frameEl);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.pauseWindLoop();
      } else {
        this.resumeWindIfActive();
      }
    });

    if (radarCardEl) {
      radarCardEl.addEventListener("click", (e) => {
        if (this.isModalOpen) return;
        if (
          e.target.closest("#radar-controls-bar") ||
          e.target.closest("#radar-map-controls") ||
          e.target.closest("#radar-hud-left") ||
          e.target.closest("#radar-probe-toast")
        ) {
          return;
        }
        this.openModal();
      });
    }

    if (cardHeaderEl) {
      cardHeaderEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.openModal();
        }
      });
    }

    if (modalCloseBtn) {
      modalCloseBtn.addEventListener("click", () => this.closeModal());
    }
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", (e) => {
        if (e.target === modalBackdrop) this.closeModal();
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.togglePlay();
      });
    }
    if (slider) {
      const startScrub = () => {
        this.setScrubbing(true);
      };
      const endScrub = () => {
        if (this.isScrubbing) this.setScrubbing(false);
      };
      ["pointerdown", "mousedown", "touchstart"].forEach((evt) => {
        slider.addEventListener(evt, startScrub, { passive: true });
      });
      ["pointerup", "pointercancel", "mouseup", "touchend", "touchcancel", "blur"].forEach((evt) => {
        slider.addEventListener(evt, endScrub, { passive: true });
      });
      ["pointerup", "pointercancel", "mouseup", "touchend", "touchcancel"].forEach((evt) => {
        window.addEventListener(evt, endScrub, { passive: true });
      });
      slider.addEventListener("input", (e) => {
        e.stopPropagation();
        this.stopPlay();
        this.setFrameIndex(this.findNearestFrameIndexForOffset(Number(e.target.value)));
      });
    }
    if (typeof ResizeObserver !== "undefined" && (slider || controlsBar)) {
      if (this._scrubberResizeObs) {
        this._scrubberResizeObs.disconnect();
      }
      this._scrubberResizeObs = new ResizeObserver(() => {
        this.updateScrubberBubble();
      });
      if (slider) this._scrubberResizeObs.observe(slider);
      if (controlsBar) this._scrubberResizeObs.observe(controlsBar);
    }
    const ticksWrap = document.getElementById("radar-scrubber-ticks");
    if (ticksWrap) {
      ticksWrap.addEventListener("click", (e) => {
        const liveTarget = e.target && e.target.closest ? e.target.closest(".tick-live") : null;
        if (!liveTarget) return;
        e.stopPropagation();
        this.stopPlay();
        const liveIdx = this.frames.findIndex((f) => f.offsetMinutes === 0);
        if (liveIdx >= 0) this.setFrameIndex(liveIdx);
      });
    }
    const horizonPill = document.getElementById("radar-horizon-pill");
    if (horizonPill) {
      horizonPill.addEventListener("click", (e) => {
        e.stopPropagation();
        const nextHr = this.modalHorizonHours === 12 ? 2 : 12;
        this.modalHorizonHours = nextHr;
        const isExtended = nextHr === 12;
        horizonPill.classList.toggle("is-ten", isExtended);
        horizonPill.setAttribute("aria-checked", String(isExtended));
        horizonPill.querySelectorAll(".radar-horizon-opt").forEach((opt) => {
          opt.classList.toggle("active", Number(opt.dataset.horizon) === nextHr);
        });
        this.applyHorizonFilter(true);
        this.syncModalTitleAndKickers();
      });
    }
    window.addEventListener("resize", () => {
      this.updateScrubberBubble();
    });
    if (zoomInBtn) {
      zoomInBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.map) this.map.zoomIn();
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.map) this.map.zoomOut();
      });
    }
    if (recenterBtn) {
      recenterBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.clearProbe();
        if (this.map) {
          this.map.setView([state.location.latitude, state.location.longitude], this.baseZoom, {
            animate: true,
          });
        }
      });
    }
    if (probeCloseBtn) {
      probeCloseBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.clearProbe();
      });
    }
    const hudFooterEl = document.getElementById("radar-modal-hud-footer");
    if (hudFooterEl) {
      const toggleHudExpanded = (e) => {
        e.stopPropagation();
        const expanded = hudFooterEl.classList.toggle("is-expanded");
        hudFooterEl.setAttribute("aria-expanded", String(expanded));
      };
      hudFooterEl.addEventListener("click", toggleHudExpanded);
      hudFooterEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleHudExpanded(e);
        }
      });
    }
  },

  initTrackpadGestures(mapEl) {
    if (!mapEl) return;
    this._wheelPinchAccum = 0;
    this._safariGestureActive = false;
    this._gestureStartZoom = this.baseZoom;

    mapEl.addEventListener(
      "wheel",
      (e) => {
        if (!this.isModalOpen || !this.map) return;
        e.preventDefault();
        e.stopPropagation();

        // Trackpad pinch-to-zoom (fires wheel with ctrlKey === true across Chrome, Safari, Firefox, Edge)
        if (e.ctrlKey || e.metaKey) {
          if (this._safariGestureActive) return;
          const zoomDelta = -e.deltaY * 0.024;
          this._wheelPinchAccum += zoomDelta;
          if (Math.abs(this._wheelPinchAccum) >= 0.25) {
            const step = Math.trunc(this._wheelPinchAccum / 0.25) * 0.25;
            this._wheelPinchAccum -= step;
            const rect = mapEl.getBoundingClientRect();
            const pt = L.point(e.clientX - rect.left, e.clientY - rect.top);
            const nextZoom = Math.max(
              this.map.getMinZoom(),
              Math.min(this.map.getMaxZoom(), this.map.getZoom() + step)
            );
            this.map.setZoomAround(pt, nextZoom, { animate: false });
          }
          return;
        }

        // Two-finger trackpad move -> pan the map
        this._wheelPinchAccum = 0;
        const scale = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 360 : 1;
        const dx = e.deltaX * scale;
        const dy = e.deltaY * scale;
        if (dx !== 0 || dy !== 0) {
          this.map.panBy([dx, dy], { animate: false });
        }
      },
      { passive: false }
    );

    // WebKit / Safari native trackpad pinch gesture fallback
    mapEl.addEventListener(
      "gesturestart",
      (e) => {
        if (!this.isModalOpen || !this.map) return;
        e.preventDefault();
        this._safariGestureActive = true;
        this._gestureStartZoom = this.map.getZoom();
      },
      { passive: false }
    );

    mapEl.addEventListener(
      "gesturechange",
      (e) => {
        if (!this.isModalOpen || !this.map) return;
        e.preventDefault();
        const scale = e.scale || 1;
        const rawTarget = this._gestureStartZoom + Math.log2(scale) * 1.6;
        const snapped = Math.round(rawTarget * 4) / 4;
        const nextZoom = Math.max(
          this.map.getMinZoom(),
          Math.min(this.map.getMaxZoom(), snapped)
        );
        if (nextZoom !== this.map.getZoom()) {
          const rect = mapEl.getBoundingClientRect();
          const cx = typeof e.clientX === "number" ? e.clientX - rect.left : rect.width / 2;
          const cy = typeof e.clientY === "number" ? e.clientY - rect.top : rect.height / 2;
          this.map.setZoomAround(L.point(cx, cy), nextZoom, { animate: false });
        }
      },
      { passive: false }
    );

    mapEl.addEventListener("gestureend", () => {
      this._safariGestureActive = false;
    });
  },

  setMapInteractive(interactive) {
    if (!this.map) return;
    // Keep scrollWheelZoom disabled so two-finger trackpad gestures pan instead of zooming
    const handlers = [
      "dragging",
      "touchZoom",
      "doubleClickZoom",
      "boxZoom",
      "keyboard",
    ];
    handlers.forEach((h) => {
      if (this.map[h]) {
        if (interactive) this.map[h].enable();
        else this.map[h].disable();
      }
    });
    if (this.map.scrollWheelZoom) {
      this.map.scrollWheelZoom.disable();
    }
    this.updateCoordsHudLabel();
  },

  updateCoordsHudLabel() {
    const labelEl = document.getElementById("radar-coords-label");
    if (!labelEl || !state.location) return;
    const { latitude, longitude } = state.location;
    if (this.isModalOpen) {
      labelEl.removeAttribute("hidden");
      labelEl.textContent = `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
    } else {
      labelEl.setAttribute("hidden", "");
    }
  },

  syncModalTitleAndKickers() {
    const cardKickerEl = document.getElementById("radar-card-kicker-text");
    const modalKickerEl = document.getElementById("radar-modal-kicker");
    const titleEl = document.getElementById("radar-modal-title");
    const city = state.location?.name || "Current Location";

    if (cardKickerEl) {
      cardKickerEl.textContent =
        this.layerMode === "wind"
          ? "Wind Flow Map"
          : this.layerMode === "both"
          ? "Radar & Wind Flow"
          : "Radar";
    }
    const activeHr = this.isModalOpen ? this.modalHorizonHours || 2 : 2;
    if (modalKickerEl) {
      const kickerLabel =
        this.layerMode === "wind"
          ? "ZÜS 10M SURFACE STREAMLINES & GUST FIELD"
          : this.layerMode === "both"
          ? "ZÜS 1KM DOPPLER + 10M WIND COMPOSITE"
          : `ZÜS 1KM DOPPLER & ${activeHr}-HOUR FORECAST`;
      modalKickerEl.innerHTML = `<span class="radar-live-dot"></span> <span>${kickerLabel}</span>`;
    }
    if (titleEl) {
      const suffix =
        this.layerMode === "wind"
          ? `Live Wind Flow & ${activeHr}h Forecast`
          : this.layerMode === "both"
          ? "Radar + Wind Flow Composite"
          : `Live Radar & ${activeHr}h Forecast`;
      titleEl.textContent = `${city} • ${suffix}`;
    }
  },

  setLayerMode(mode) {
    const valid = ["radar", "wind", "both"].includes(mode) ? mode : "both";
    this.layerMode = valid;

    const layerPill = document.getElementById("radar-layer-pill");
    if (layerPill) {
      layerPill.querySelectorAll(".radar-layer-btn").forEach((btn) => {
        const isMatch = btn.dataset.layer === valid;
        btn.classList.toggle("active", isMatch);
        btn.setAttribute("aria-selected", String(isMatch));
      });
    }

    const heatmapBtn = document.getElementById("radar-heatmap-btn");
    if (heatmapBtn) {
      if (valid === "radar") {
        heatmapBtn.setAttribute("hidden", "");
      } else {
        heatmapBtn.removeAttribute("hidden");
      }
    }

    // Adjust active Doppler radar tile opacity based on mode (smooth crossfade between adjacent frames)
    this.applyRadarCrossfadeOpacity();

    if (this.map && this.lightningLayerGroup) {
      const showLightning = valid !== "wind";
      if (showLightning && !this.map.hasLayer(this.lightningLayerGroup)) {
        this.lightningLayerGroup.addTo(this.map);
      } else if (!showLightning && this.map.hasLayer(this.lightningLayerGroup)) {
        this.map.removeLayer(this.lightningLayerGroup);
      }
    }

    // Toggle Wind Streamline & Color Field Canvas (locked to map coordinates)
    if (this.windCanvas) {
      const showWind = valid === "wind" || valid === "both";
      this.windCanvas.classList.toggle("is-active", showWind);
      if (showWind) {
        this.resizeWindCanvas();
        this.drawWindCanvasFrame(false);
        this.resumeWindIfActive();
      } else {
        this.stopWindLoop();
      }
    }

    this.syncModalTitleAndKickers();
    this.renderTelemetryStrip(this.probedTelemetry || this.telemetry);
    if (this.probedCoords) {
      this.updateProbeToastText(this.probedCoords.lat, this.probedCoords.lon, this.probedTelemetry);
    }
  },

  initWindCanvas() {
    this.windCanvas = document.getElementById("zus-wind-canvas");
    if (!this.windCanvas) return;
    this.windCtx = this.windCanvas.getContext("2d");
    this.resizeWindCanvas();
  },

  resizeWindCanvas() {
    if (!this.windCanvas || !this.windCtx) return;
    const rect = this.windCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (this.windCanvas.width !== targetW || this.windCanvas.height !== targetH) {
      this.windCanvas.width = targetW;
      this.windCanvas.height = targetH;
      this.windCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._windBoundsCache = null;
      this._windHeatKey = null;
      if (!this.windParticles.length) {
        this.resetWindParticles(rect.width, rect.height);
      }
    }
  },

  spawnWindParticle(w, h, randomAge = false) {
    const maxAge = 55 + Math.random() * 45;
    const x = Math.random() * (w || 600);
    const y = Math.random() * (h || 450);
    return {
      x,
      y,
      age: randomAge ? Math.floor(Math.random() * maxAge) : 0,
      maxAge,
      trail: [],
    };
  },

  resetWindParticles(w, h) {
    const rect = this.windCanvas?.getBoundingClientRect();
    const width = w || rect?.width || 600;
    const height = h || rect?.height || 450;
    const count = window.innerWidth <= 640 ? 125 : 175;
    this._windViewAnchor = null;
    this._windBoundsCache = null;
    this._windHeatKey = null;
    this.windParticles = [];
    for (let i = 0; i < count; i++) {
      this.windParticles.push(this.spawnWindParticle(width, height, true));
    }
  },

  syncWindViewportTransform() {
    if (!this.map || !this.windCanvas) return null;
    const rect = this.windCanvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return null;

    const zoom = this.map.getZoom();
    const anchorLat = state.location?.latitude ?? 40.7128;
    const anchorLon = state.location?.longitude ?? -74.006;
    const curAnchorPt = this.map.latLngToContainerPoint([anchorLat, anchorLon]);
    const nw = this.map.containerPointToLatLng([0, 0]);
    const se = this.map.containerPointToLatLng([w, h]);
    const bounds = {
      nwLat: nw.lat,
      nwLon: nw.lng,
      dLat: se.lat - nw.lat,
      dLon: se.lng - nw.lng,
      w,
      h,
    };
    this._windBoundsCache = bounds;

    const prev = this._windViewAnchor;
    if (prev && prev.anchorLat === anchorLat && prev.anchorLon === anchorLon) {
      if (prev.zoom === zoom) {
        const dx = curAnchorPt.x - prev.x;
        const dy = curAnchorPt.y - prev.y;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
          for (let i = 0; i < this.windParticles.length; i++) {
            const p = this.windParticles[i];
            p.x += dx;
            p.y += dy;
            for (let t = 0; t < p.trail.length; t++) {
              p.trail[t].x += dx;
              p.trail[t].y += dy;
            }
          }
        }
      } else {
        const scale = Math.pow(2, zoom - prev.zoom);
        for (let i = 0; i < this.windParticles.length; i++) {
          const p = this.windParticles[i];
          p.x = curAnchorPt.x + (p.x - prev.x) * scale;
          p.y = curAnchorPt.y + (p.y - prev.y) * scale;
          for (let t = 0; t < p.trail.length; t++) {
            p.trail[t].x = curAnchorPt.x + (p.trail[t].x - prev.x) * scale;
            p.trail[t].y = curAnchorPt.y + (p.trail[t].y - prev.y) * scale;
          }
        }
      }
    }

    this._windViewAnchor = {
      anchorLat,
      anchorLon,
      x: curAnchorPt.x,
      y: curAnchorPt.y,
      zoom,
    };
    return bounds;
  },

  onMapViewportChanged() {
    this.renderRegionalRadarCanvas();
    this.resizeWindCanvas();
    this.syncWindViewportTransform();
    if (this.layerMode === "wind" || this.layerMode === "both") {
      this.drawWindCanvasFrame(false);
    }
  },

  windColorRgb(kmh) {
    const mph = Math.max(0, kmh * 0.621371);
    const stops = [
      [0, 56, 189, 248],    // Calm / Light Sky Cyan
      [12, 52, 211, 153],   // Breeze Emerald
      [22, 250, 204, 21],   // Strong Breeze Züs Gold
      [33, 249, 115, 22],   // Near Gale Amber Orange
      [46, 232, 121, 249],  // Gale / Storm Magenta
    ];
    for (let i = 0; i < stops.length - 1; i++) {
      const s0 = stops[i];
      const s1 = stops[i + 1];
      if (mph <= s1[0]) {
        const t = Math.max(0, Math.min(1, (mph - s0[0]) / Math.max(0.001, s1[0] - s0[0])));
        return [
          Math.round(s0[1] + (s1[1] - s0[1]) * t),
          Math.round(s0[2] + (s1[2] - s0[2]) * t),
          Math.round(s0[3] + (s1[3] - s0[3]) * t),
        ];
      }
    }
    return [232, 121, 249];
  },

  beaufortLabel(kmh) {
    const mph = kmh * 0.621371;
    if (mph < 4) return "Calm";
    if (mph < 8) return "Light Breeze";
    if (mph < 13) return "Gentle Breeze";
    if (mph < 19) return "Moderate Breeze";
    if (mph < 25) return "Fresh Breeze";
    if (mph < 32) return "Strong Breeze";
    if (mph < 39) return "Near Gale";
    return "Gale Force";
  },

  sampleWindField(lat, lon, offsetMinutes = 0) {
    const baseLat = state.location?.latitude ?? 40.7128;
    const baseLon = state.location?.longitude ?? -74.006;
    const w = state.weather;

    let baseSpeedKmh = w?.windSpeed ?? 24;
    let baseGustKmh = w?.windGusts ?? Math.max(baseSpeedKmh * 1.38, baseSpeedKmh + 9);
    let baseFromDeg = w?.windDirection ?? 245;

    // Blend speed, gusts, and wind direction with hourly forecast when scrubbing forward
    if (offsetMinutes > 0 && Array.isArray(w?.hourly) && w.hourly.length > 1) {
      const hrFloat = Math.min(w.hourly.length - 1, offsetMinutes / 60);
      const idx0 = Math.floor(hrFloat);
      const idx1 = Math.min(w.hourly.length - 1, idx0 + 1);
      const h0 = w.hourly[idx0] || w.hourly[0];
      const h1 = w.hourly[idx1] || h0;
      const frac = hrFloat - idx0;
      baseSpeedKmh =
        (h0.windSpeed ?? baseSpeedKmh) * (1 - frac) + (h1.windSpeed ?? baseSpeedKmh) * frac;
      baseGustKmh =
        (h0.windGusts ?? baseGustKmh) * (1 - frac) + (h1.windGusts ?? baseGustKmh) * frac;

      if (typeof h0.windDirection === "number" && typeof h1.windDirection === "number") {
        const d0 = (h0.windDirection * Math.PI) / 180;
        const d1 = (h1.windDirection * Math.PI) / 180;
        const sinMix = Math.sin(d0) * (1 - frac) + Math.sin(d1) * frac;
        const cosMix = Math.cos(d0) * (1 - frac) + Math.cos(d1) * frac;
        baseFromDeg = ((Math.atan2(sinMix, cosMix) * 180) / Math.PI + 360) % 360;
      }
    }

    // Geographic offset in degrees from station center, advected by time offset
    const advShift = (offsetMinutes / 60) * 0.18;
    const dLon = lon - baseLon - advShift;
    const dLat = lat - baseLat + advShift * 0.45;

    // Synoptic wave & localized jet streak modulation across the sector
    const waveRad =
      Math.sin(dLon * 3.4 + dLat * 2.1) * 0.28 +
      Math.cos(dLat * 3.1 - dLon * 1.7) * 0.18;
    const jetCore1 = Math.exp(-((dLon + 0.08) ** 2 + (dLat - 0.04) ** 2) * 8.5) * 14;
    const jetCore2 = Math.exp(-((dLon - 0.22) ** 2 + (dLat + 0.15) ** 2) * 10.0) * 9;
    const spatialMod = 1 + Math.sin(dLon * 4.2) * 0.14 + Math.cos(dLat * 3.8) * 0.1;

    const speedKmh = Math.max(5, Math.min(95, baseSpeedKmh * spatialMod + jetCore1 + jetCore2));
    const gustKmh = Math.max(speedKmh + 5, baseGustKmh * spatialMod + jetCore1 * 1.25);

    const localFromDeg = (((baseFromDeg + (waveRad * 180) / Math.PI) % 360) + 360) % 360;
    const moveTowardsDeg = (localFromDeg + 180) % 360;
    const moveRad = (moveTowardsDeg * Math.PI) / 180;

    // Screen-space velocity at base zoom (east = +x, north = -y)
    const speedPx = Math.max(0.85, Math.min(4.2, speedKmh / 16.5));
    const vx = Math.sin(moveRad) * speedPx;
    const vy = -Math.cos(moveRad) * speedPx;

    return {
      vx,
      vy,
      speedKmh,
      gustKmh,
      windFromDeg: Math.round(localFromDeg),
      windFromCompass: compassDirection(localFromDeg),
      beaufort: this.beaufortLabel(speedKmh),
    };
  },

  resumeWindIfActive() {
    if (
      !document.hidden &&
      (this._windInView || this.isModalOpen) &&
      (this.layerMode === "wind" || this.layerMode === "both")
    ) {
      this.startWindLoop();
    }
  },

  startWindLoop() {
    if (this.windRafId || document.hidden) return;
    if (!this._windInView && !this.isModalOpen) return;
    if (this.layerMode !== "wind" && this.layerMode !== "both") return;
    const step = () => {
      if (
        document.hidden ||
        (!this._windInView && !this.isModalOpen) ||
        (this.layerMode !== "wind" && this.layerMode !== "both")
      ) {
        this.windRafId = null;
        return;
      }
      this.drawWindCanvasFrame(true);
      this.windRafId = requestAnimationFrame(step);
    };
    this.windRafId = requestAnimationFrame(step);
  },

  pauseWindLoop() {
    if (this.windRafId) {
      cancelAnimationFrame(this.windRafId);
      this.windRafId = null;
    }
  },

  stopWindLoop() {
    this.pauseWindLoop();
    if (this.windCanvas && this.windCtx) {
      const rect = this.windCanvas.getBoundingClientRect();
      this.windCtx.clearRect(0, 0, rect.width || 800, rect.height || 600);
    }
  },

  drawWindCanvasFrame(advance = true) {
    if (!this.windCanvas || !this.windCtx || !this.map) return;
    const rect = this.windCanvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return;

    if (!this.windParticles.length) {
      this.resetWindParticles(w, h);
    }

    const bounds =
      this._windBoundsCache && this._windBoundsCache.w === w && this._windBoundsCache.h === h
        ? this._windBoundsCache
        : this.syncWindViewportTransform();
    if (!bounds) return;

    const ctx = this.windCtx;
    ctx.clearRect(0, 0, w, h);

    const frame = this.frames[this.currentIndex] || { offsetMinutes: 0 };
    const offsetMin =
      typeof this.currentOffsetMinutes === "number"
        ? this.currentOffsetMinutes
        : Number(frame.offsetMinutes || 0);

    // 1. Geographically-Anchored Smooth Bilinear Wind-Speed Color Field (cached by viewport + offset)
    if (this.showWindHeatmap) {
      const cols = 36;
      const rows = 22;
      if (!this._windHeatCanvas) {
        this._windHeatCanvas = document.createElement("canvas");
        this._windHeatCanvas.width = cols;
        this._windHeatCanvas.height = rows;
        this._windHeatCtx = this._windHeatCanvas.getContext("2d");
        this._windHeatImgData = this._windHeatCtx.createImageData(cols, rows);
      }
      const heatKey = `${bounds.nwLat.toFixed(3)}_${bounds.nwLon.toFixed(3)}_${this.map.getZoom()}_${offsetMin}_${w}x${h}_${this.layerMode}`;
      if (this._windHeatKey !== heatKey) {
        this._windHeatKey = heatKey;
        const imgData = this._windHeatImgData.data;
        const alphaScale = this.layerMode === "both" ? 0.72 : 1.0;

        let ptr = 0;
        for (let r = 0; r < rows; r++) {
          const latRow = bounds.nwLat + (r / (rows - 1)) * bounds.dLat;
          for (let c = 0; c < cols; c++) {
            const lonCol = bounds.nwLon + (c / (cols - 1)) * bounds.dLon;
            const { speedKmh } = this.sampleWindField(latRow, lonCol, offsetMin);
            const [cr, cg, cb] = this.windColorRgb(speedKmh);
            const rawAlpha = Math.min(0.27, Math.max(0.045, (speedKmh - 6) / 205)) * alphaScale;
            imgData[ptr++] = cr;
            imgData[ptr++] = cg;
            imgData[ptr++] = cb;
            imgData[ptr++] = Math.round(rawAlpha * 255);
          }
        }
        this._windHeatCtx.putImageData(this._windHeatImgData, 0, 0);
      }
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this._windHeatCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 2. Viewport Screen-Space Streamline Particles (pan/zoom locked via anchor transform — 0 per-particle projections)
    const zoomScale = Math.max(
      0.55,
      Math.min(2.15, Math.pow(1.18, this.map.getZoom() - this.baseZoom))
    );

    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < this.windParticles.length; i++) {
      let p = this.windParticles[i];
      if (typeof p.x !== "number" || typeof p.y !== "number") {
        p = this.spawnWindParticle(w, h, true);
        this.windParticles[i] = p;
      }

      // Wrap particle into viewport if panning/zooming pushed it outside
      if (p.x < -24 || p.x > w + 24 || p.y < -24 || p.y > h + 24) {
        p.x = ((p.x % w) + w) % w;
        p.y = ((p.y % h) + h) % h;
        p.trail = [];
      }

      const lat = bounds.nwLat + (p.y / h) * bounds.dLat;
      const lon = bounds.nwLon + (p.x / w) * bounds.dLon;
      const { vx, vy } = this.sampleWindField(lat, lon, offsetMin);

      if (advance) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 22) p.trail.shift();

        p.x += vx * zoomScale;
        p.y += vy * zoomScale;
        p.age++;

        if (
          p.age >= p.maxAge ||
          p.x < -18 ||
          p.x > w + 18 ||
          p.y < -18 ||
          p.y > h + 18
        ) {
          this.windParticles[i] = this.spawnWindParticle(w, h, false);
          continue;
        }
      }

      const n = p.trail.length;
      if (n > 3) {
        const lifeFade = Math.sin((Math.min(p.age, p.maxAge) / p.maxAge) * Math.PI);
        if (lifeFade > 0.04) {
          const modeOpacityScale = this.layerMode === "both" ? 0.36 : 0.46;
          let prevPt = p.trail[0];
          for (let t = 1; t < n; t++) {
            const curPt = p.trail[t];
            const frac = t / (n - 1);
            const fade = Math.pow(frac, 1.65) * Math.sin(frac * Math.PI * 0.85 + 0.15);
            const alpha = fade * lifeFade * modeOpacityScale;
            ctx.strokeStyle = `rgba(248, 250, 252, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.45 + frac * 0.85;
            ctx.beginPath();
            ctx.moveTo(prevPt.x, prevPt.y);
            ctx.lineTo(curPt.x, curPt.y);
            ctx.stroke();
            prevPt = curPt;
          }
        }
      }
    }
    ctx.restore();
  },

  openModal() {
    if (this.isModalOpen) return;
    const modal = document.getElementById("radar-detail-modal");
    const sheet = document.getElementById("radar-modal-sheet");
    const modalSlot = document.getElementById("radar-modal-map-slot");
    const frameEl = document.getElementById("radar-map-frame");
    if (!modal || !modalSlot || !frameEl) return;

    clearTimeout(this.modalCloseTimer);
    this.isModalOpen = true;
    const hudFooterEl = document.getElementById("radar-modal-hud-footer");
    if (hudFooterEl) {
      hudFooterEl.classList.remove("is-expanded");
      hudFooterEl.setAttribute("aria-expanded", "false");
    }
    this.syncModalTitleAndKickers();
    this.renderTelemetryStrip(this.probedTelemetry || this.telemetry);

    if (sheet) {
      sheet.style.transform = "";
      sheet.style.transition = "";
    }

    modalSlot.appendChild(frameEl);
    frameEl.classList.add("is-modal");
    this.setMapInteractive(true);
    this.applyHorizonFilter(true);

    modal.classList.remove("closing");
    modal.removeAttribute("hidden");
    document.body.classList.add("modal-open");

    const syncCanvases = () => {
      if (this.map) this.map.invalidateSize({ pan: false, animate: false });
      this.resizeWindCanvas();
      this.resetWindParticles();
      this.syncWindViewportTransform();
      this.updateScrubberBubble();
      if (this.layerMode === "wind" || this.layerMode === "both") {
        this.drawWindCanvasFrame(false);
        this.resumeWindIfActive();
      }
    };
    requestAnimationFrame(syncCanvases);
    setTimeout(syncCanvases, 120);
    setTimeout(syncCanvases, 340);
  },

  closeModal() {
    const modal = document.getElementById("radar-detail-modal");
    const sheet = document.getElementById("radar-modal-sheet");
    const inlineSlot = document.getElementById("radar-inline-slot");
    const frameEl = document.getElementById("radar-map-frame");
    if (!modal || modal.hasAttribute("hidden")) return;

    this.isModalOpen = false;
    this.setScrubbing(false);
    this.clearProbe();
    this.setMapInteractive(false);

    if (inlineSlot && frameEl) {
      frameEl.classList.remove("is-modal");
      inlineSlot.appendChild(frameEl);
    }
    this.applyHorizonFilter(true);

    if (this.map && state.location) {
      this.map.setView([state.location.latitude, state.location.longitude], this.baseZoom, {
        animate: false,
      });
      this.map.invalidateSize({ pan: false, animate: false });
      this.resizeWindCanvas();
      this.resetWindParticles();
      this.syncWindViewportTransform();
      this.updateScrubberBubble();
      if (this.layerMode === "wind" || this.layerMode === "both") {
        this.drawWindCanvasFrame(false);
      }
      setTimeout(() => {
        if (this.map) this.map.invalidateSize({ pan: false, animate: false });
        this.resizeWindCanvas();
        this.resetWindParticles();
        this.syncWindViewportTransform();
        this.updateScrubberBubble();
        if (this.layerMode === "wind" || this.layerMode === "both") {
          this.drawWindCanvasFrame(false);
        }
      }, 120);
    }

    if (!this._windInView) {
      this.pauseWindLoop();
    }

    const tileModal = document.getElementById("tile-detail-modal");
    const hourModal = document.getElementById("hour-detail-modal");
    const alertModal = document.getElementById("alert-detail-modal");
    if (
      (!tileModal || tileModal.hasAttribute("hidden")) &&
      (!hourModal || hourModal.hasAttribute("hidden")) &&
      (!alertModal || alertModal.hasAttribute("hidden"))
    ) {
      document.body.classList.remove("modal-open");
    }

    if (sheet) {
      sheet.style.transform = "";
      sheet.style.transition = "";
    }
    modal.classList.add("closing");
    clearTimeout(this.modalCloseTimer);
    this.modalCloseTimer = setTimeout(() => {
      modal.classList.remove("closing");
      modal.setAttribute("hidden", "");
    }, 230);
  },

  stepFrame(delta) {
    if (!this.frames.length) return;
    this.stopPlay();
    const nextIdx = Math.max(0, Math.min(this.frames.length - 1, this.currentIndex + delta));
    this.setFrameIndex(nextIdx);
  },

  updateInteropLinks(lat, lon) {
    const coords = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    const units = state.useImperial ? "us" : "si";
    const dsEl = document.getElementById("interop-darksky-url");
    const rvEl = document.getElementById("interop-rainviewer-url");
    const tjEl = document.getElementById("interop-tilejson-url");
    const xyzEl = document.getElementById("interop-xyz-url");
    if (dsEl) dsEl.textContent = `${ZUS_API_HOST}/forecast/zus_key/${coords}?units=${units}`;
    if (rvEl) rvEl.textContent = `${ZUS_API_HOST}/public/weather-maps.json`;
    if (tjEl) tjEl.textContent = `${ZUS_API_BASE}/radar/tilejson.json`;
    if (xyzEl) xyzEl.textContent = `${ZUS_API_BASE}/radar/tiles/latest/{z}/{x}/{y}.png`;
  },

  isConusLocation(lat, lon) {
    return lat >= 21.0 && lat <= 51.0 && lon >= -128.0 && lon <= -64.0;
  },

  classifyDbz(dbz) {
    if (dbz < 8.0) return "Clear";
    if (dbz < 15.0) return "Light Drizzle";
    if (dbz < 25.0) return "Light Rain";
    if (dbz < 35.0) return "Moderate Rain";
    if (dbz < 46.0) return "Heavy Storm";
    return "Severe Hail Core";
  },

  mmHrFromDbz(dbz) {
    if (dbz < 8.0) return 0.0;
    const zLin = Math.pow(10.0, dbz / 10.0);
    const r = dbz < 20.0 ? Math.pow(zLin / 140.0, 1.0 / 1.5) : Math.pow(zLin / 200.0, 1.0 / 1.6);
    return Math.round(Math.min(100.0, Math.max(0.0, r)) * 100) / 100;
  },

  estimateDbzFromN0qRgba(r, g, b, a) {
    if (a < 25) return 0.0;
    // Map IEM N0Q RGBA pixel colors to reflectivity dBZ
    if (r > 210 && b > 200 && g < 180) return 58.0; // Magenta / hail core
    if (r > 180 && g < 60 && b < 60) return 51.0; // Red / severe convective core
    if (r > 220 && g >= 120 && g <= 240 && b < 50) return 41.0; // Yellow-orange / heavy storm
    if (g > 100 && r < 90 && b < 90) {
      // Greens: light-to-moderate rain (20..34 dBZ)
      return g > 190 ? 21.5 : g > 150 ? 26.5 : 32.0;
    }
    if (b > 140 && g > 90) {
      // Blues / cyans: mist to light rain (8..18 dBZ)
      return b > 210 ? 17.5 : 11.5;
    }
    return 0.0;
  },

  zusColorForDbz(dbz) {
    if (dbz < 8.5) return [0, 0, 0, 0];
    if (dbz < 15.0) return [56, 189, 248, 155]; // Crisp cyan mist
    if (dbz < 23.0) return [14, 165, 233, 198]; // Light rain sky blue
    if (dbz < 30.0) return [37, 99, 235, 224]; // Moderate electric blue
    if (dbz < 35.0) return [52, 211, 153, 238]; // Emerald-cyan transition
    if (dbz < 41.0) return [250, 204, 21, 248]; // Züs Storm Gold (#FACC15)
    if (dbz < 47.0) return [245, 158, 11, 252]; // Deep amber gold
    if (dbz < 54.0) return [239, 68, 68, 255]; // Crimson storm core
    return [217, 70, 239, 255]; // Electric violet hail core
  },

  loadRawTileImage(url) {
    if (this._rawTilePromises.has(url)) {
      return this._rawTilePromises.get(url);
    }
    const p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        if (typeof img.decode === "function") {
          img
            .decode()
            .then(() => resolve(img))
            .catch(() => resolve(img));
        } else {
          resolve(img);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    this._rawTilePromises.set(url, p);
    if (this._rawTilePromises.size > 1200) {
      const oldestKey = this._rawTilePromises.keys().next().value;
      this._rawTilePromises.delete(oldestKey);
    }
    return p;
  },

  async sampleHttpsNexradTelemetry(lat, lon) {
    if (!this.isConusLocation(lat, lon)) {
      return {
        inConusGrid: false,
        currentDbz: 0,
        precipRateMmHr: 0,
        intensityCategory: "Clear",
        maxDbzNearby: 0,
        echoCoveragePercent: 0,
        nearestEchoKm: null,
        nearestEchoCompass: null,
        stormMotionKmh: 42.0,
        stormMotionDeg: 245,
        stormMotionCompass: "ENE",
        minuteRates60m: Array(13).fill(0),
      };
    }

    const z = 7;
    const n = Math.pow(2, z);
    const xFloat = ((lon + 180.0) / 360.0) * n;
    const latRad = (lat * Math.PI) / 180.0;
    const yFloat =
      ((1.0 - Math.log(Math.tan(latRad) + 1.0 / Math.cos(latRad)) / Math.PI) / 2.0) * n;
    const xTile = Math.floor(xFloat);
    const yTile = Math.floor(yFloat);
    const pxCenter = Math.min(255, Math.max(0, Math.floor((xFloat - xTile) * 256)));
    const pyCenter = Math.min(255, Math.max(0, Math.floor((yFloat - yTile) * 256)));

    const url = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/${z}/${xTile}/${yTile}.png`;

    try {
      const img = await this.loadRawTileImage(url);
      if (!img) throw new Error("Tile unavailable");

      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, 256, 256).data;

      const getDbzAt = (px, py) => {
        const cx = Math.min(255, Math.max(0, px));
        const cy = Math.min(255, Math.max(0, py));
        const idx = (cy * 256 + cx) * 4;
        return this.estimateDbzFromN0qRgba(
          imgData[idx],
          imgData[idx + 1],
          imgData[idx + 2],
          imgData[idx + 3]
        );
      };

      // 3x3 smoothing around overhead point
      let currentDbz = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          currentDbz = Math.max(currentDbz, getDbzAt(pxCenter + dx, pyCenter + dy));
        }
      }

      // At z=7 mid-latitudes, 1 pixel ≈ 0.95 km -> 36 pixels ≈ 35km radius
      const radiusPx = 36;
      let maxDbzNearby = currentDbz;
      let totalCells = 0;
      let activeCells = 0;
      let nearestEchoKm = currentDbz >= 10.0 ? 0.0 : null;
      let nearestEchoCompass = currentDbz >= 10.0 ? "Overhead" : null;
      let minDistSq = Infinity;

      for (let dy = -radiusPx; dy <= radiusPx; dy += 2) {
        for (let dx = -radiusPx; dx <= radiusPx; dx += 2) {
          const dSq = dx * dx + dy * dy;
          if (dSq > radiusPx * radiusPx) continue;
          totalCells++;
          const dbz = getDbzAt(pxCenter + dx, pyCenter + dy);
          if (dbz > maxDbzNearby) maxDbzNearby = dbz;
          if (dbz >= 10.0) {
            activeCells++;
            if (dSq < minDistSq) {
              minDistSq = dSq;
              const distKm = Math.sqrt(dSq) * 0.96;
              nearestEchoKm = Math.round(distKm * 10) / 10;
              if (distKm < 1.8) {
                nearestEchoCompass = "Overhead";
              } else {
                const brg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
                nearestEchoCompass = compassDirection(brg);
              }
            }
          }
        }
      }

      const echoCoveragePercent =
        totalCells > 0 ? Math.round((activeCells / totalCells) * 1000) / 10 : 0.0;
      const windSpeed = state.weather?.windSpeed ?? 38.0;
      const windDir = state.weather?.windDirection ?? 245;
      const moveTowardsDeg = (windDir + 180) % 360;
      const stormMotionCompass = compassDirection(moveTowardsDeg);
      const stormMotionKmh = Math.max(18.0, Math.round(windSpeed * 1.15 * 10) / 10);

      // Sample 13 steps (0..60m) upstream along wind direction for minute-by-minute nowcast
      const radUp = (windDir * Math.PI) / 180.0;
      const stepKm5m = (stormMotionKmh * (5.0 / 60.0)) / 0.96;
      const minuteRates60m = [];
      for (let s = 0; s <= 12; s++) {
        const upX = Math.round(pxCenter + Math.sin(radUp) * stepKm5m * s);
        const upY = Math.round(pyCenter - Math.cos(radUp) * stepKm5m * s);
        const sDbz = s === 0 ? currentDbz : getDbzAt(upX, upY) * Math.pow(0.97, s);
        minuteRates60m.push(this.mmHrFromDbz(sDbz));
      }

      return {
        inConusGrid: true,
        currentDbz: Math.round(currentDbz * 10) / 10,
        precipRateMmHr: this.mmHrFromDbz(currentDbz),
        intensityCategory: this.classifyDbz(currentDbz),
        maxDbzNearby: Math.round(maxDbzNearby * 10) / 10,
        echoCoveragePercent,
        nearestEchoKm,
        nearestEchoCompass,
        stormMotionKmh,
        stormMotionDeg: moveTowardsDeg,
        stormMotionCompass,
        minuteRates60m,
      };
    } catch (_) {
      return null;
    }
  },

  createZusCanvasLayer(frame) {
    const self = this;
    const GridLayerClass = L.GridLayer.extend({
      createTile(coords, done) {
        const tile = document.createElement("canvas");
        tile.width = 256;
        tile.height = 256;
        const ctx = tile.getContext("2d");
        ctx.imageSmoothingEnabled = false;

        const cacheKey = `${frame.frameId}:${coords.z}:${coords.x}:${coords.y}`;
        if (self._processedCanvasCache.has(cacheKey)) {
          const cached = self._processedCanvasCache.get(cacheKey);
          ctx.drawImage(cached, 0, 0);
          setTimeout(() => done(null, tile), 0);
          return tile;
        }

        (async () => {
          try {
            const maxTileIndex = Math.pow(2, coords.z) - 1;
            let shiftX = 0;
            let shiftY = 0;

            if (frame.isFuture && frame.offsetMinutes > 0) {
              const lat = state.location?.latitude ?? 39.0;
              const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180.0));
              const kmPerPixel = (40075.017 * cosLat) / (256 * Math.pow(2, coords.z));
              const windSpeed = state.weather?.windSpeed ?? 38.0;
              const windFromDeg = state.weather?.windDirection ?? 245;
              const fallbackMoveDeg = (windFromDeg + 180) % 360;
              const speedKmh = Math.max(
                42.0,
                self.telemetry?.stormMotionKmh ?? Math.round(windSpeed * 1.15)
              );
              const distKm = speedKmh * (frame.offsetMinutes / 60.0);
              const moveDeg =
                self.telemetry?.stormMotionDeg ??
                self.telemetry?.stormMotionDegrees ??
                fallbackMoveDeg;
              const rad = (moveDeg * Math.PI) / 180.0;
              shiftX = Math.round((Math.sin(rad) * distKm) / kmPerPixel);
              shiftY = Math.round((-Math.cos(rad) * distKm) / kmPerPixel);

              // Seamless cross-tile advection: draw any overlapping neighbor tiles from shared cache
              const drawJobs = [];
              for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                  const drawX = dx * 256 + shiftX;
                  const drawY = dy * 256 + shiftY;
                  if (drawX < 256 && drawX + 256 > 0 && drawY < 256 && drawY + 256 > 0) {
                    const tx = coords.x + dx;
                    const ty = coords.y + dy;
                    if (tx >= 0 && tx <= maxTileIndex && ty >= 0 && ty <= maxTileIndex) {
                      const url = frame.tileUrlTemplate
                        .replace("{z}", coords.z)
                        .replace("{x}", tx)
                        .replace("{y}", ty);
                      drawJobs.push(
                        self.loadRawTileImage(url).then((im) => ({ im, drawX, drawY }))
                      );
                    }
                  }
                }
              }
              const loaded = await Promise.all(drawJobs);
              loaded.forEach(({ im, drawX, drawY }) => {
                if (im) ctx.drawImage(im, drawX, drawY);
              });
            } else {
              const url = frame.tileUrlTemplate
                .replace("{z}", coords.z)
                .replace("{x}", coords.x)
                .replace("{y}", coords.y);
              const img = await self.loadRawTileImage(url);
              if (img) ctx.drawImage(img, 0, 0);
            }

            const imageData = ctx.getImageData(0, 0, 256, 256);
            const d = imageData.data;
            const decay = frame.isFuture
              ? Math.max(0.78, 1.0 - (frame.offsetMinutes / 720.0) * 0.16)
              : 1.0;

            if (frame.isRainViewer) {
              for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] < 16) {
                  d[i + 3] = 0;
                  continue;
                }
                d[i + 3] = Math.round(d[i + 3] * decay);
              }
            } else {
              for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] < 20) {
                  d[i + 3] = 0;
                  continue;
                }
                const dbz =
                  self.estimateDbzFromN0qRgba(d[i], d[i + 1], d[i + 2], d[i + 3]) * decay;
                const [zr, zg, zb, za] = self.zusColorForDbz(dbz);
                d[i] = zr;
                d[i + 1] = zg;
                d[i + 2] = zb;
                d[i + 3] = za;
              }
            }
            ctx.putImageData(imageData, 0, 0);

            const off = document.createElement("canvas");
            off.width = 256;
            off.height = 256;
            off.getContext("2d").drawImage(tile, 0, 0);
            self._processedCanvasCache.set(cacheKey, off);
            if (self._processedCanvasCache.size > 900) {
              const oldest = self._processedCanvasCache.keys().next().value;
              self._processedCanvasCache.delete(oldest);
            }
          } catch (_) {}
          done(null, tile);
        })();

        return tile;
      },
    });

    return new GridLayerClass({
      opacity: 0,
      zIndex: 200,
      maxNativeZoom: frame.maxNativeZoom || 8,
      maxZoom: 10,
      keepBuffer: 6,
      updateWhenIdle: false,
      updateWhenZooming: false,
    });
  },

  formatPrecipPhaseLabel(phase) {
    switch (String(phase || "").toLowerCase()) {
      case "snow":
        return "Snow";
      case "sleet":
      case "freezing_rain":
      case "mix":
        return "Sleet / Mix";
      case "hail":
        return "Hail";
      case "convective_rain":
        return "Storm Rain";
      case "rain":
        return "Rain";
      default:
        return "";
    }
  },

  renderLightningStrikes(lightningData) {
    this.lightningData = lightningData || null;
    if (!this.map || !this.lightningLayerGroup) return;
    this.lightningLayerGroup.clearLayers();

    const strikes = Array.isArray(lightningData?.strikes) ? lightningData.strikes : [];
    if (!strikes.length) return;

    const nowMs = Date.now();
    strikes.slice(0, 60).forEach((strike) => {
      const sLat = Number(strike.latitude);
      const sLon = Number(strike.longitude);
      if (!Number.isFinite(sLat) || !Number.isFinite(sLon)) return;

      const strikeMs = parseCityTimeToUtcMs(strike.timestamp) ?? nowMs;
      const ageMin = Math.max(0, (nowMs - strikeMs) / 60000);
      const tierCls =
        ageMin <= 15
          ? "lightning-pin-fresh"
          : ageMin <= 35
          ? "lightning-pin-recent"
          : "lightning-pin-old";

      const distKm = Number(strike.distanceKm ?? 0);
      const distStr = state.useImperial
        ? `${(distKm * 0.621371).toFixed(1)} mi`
        : `${distKm.toFixed(1)} km`;
      const kaVal = Number(strike.intensityKa ?? 0);
      const kaStr = `${kaVal > 0 ? "+" : ""}${kaVal.toFixed(1)} kA`;
      const timeStr = formatCityTime(strikeMs, { hour: "numeric", minute: "2-digit" });

      const icon = L.divIcon({
        className: "lightning-pin-wrap",
        html: `<div class="lightning-pin ${tierCls}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L4.5 13.5h6L9 22l10.5-12h-6L13 2z"/></svg></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const tooltipHtml = `<div class="lightning-tooltip"><strong>⚡ Lightning Strike</strong><span>${escapeHtml(
        distStr
      )} away &bull; ${escapeHtml(kaStr)}</span><span>${escapeHtml(timeStr)}</span></div>`;

      const marker = L.marker([sLat, sLon], {
        icon,
        zIndexOffset: 380,
      });
      marker.bindTooltip(tooltipHtml, {
        direction: "top",
        offset: [0, -8],
        className: "zus-lightning-tooltip",
      });
      marker.bindPopup(tooltipHtml, {
        className: "zus-lightning-popup",
        closeButton: false,
      });
      this.lightningLayerGroup.addLayer(marker);
    });
  },

  updateProbeToastText(lat, lon, tel) {
    const textEl = document.getElementById("radar-probe-text");
    if (!textEl) return;

    const frame = this.frames[this.currentIndex] || { offsetMinutes: 0 };
    const offsetMin = Number(frame.offsetMinutes || 0);
    const windSample = this.sampleWindField(lat, lon, offsetMin);

    const baseLat = state.location?.latitude ?? lat;
    const baseLon = state.location?.longitude ?? lon;
    const baseTempC = state.weather?.temperature ?? 20;
    const dLat = lat - baseLat;
    const dLon = lon - baseLon;
    const estTempC = baseTempC - dLat * 0.65 + Math.sin(dLon * 5) * 0.4;

    const surf = this.probedSurface;
    const tempC = typeof surf?.tempC === "number" ? surf.tempC : estTempC;
    const windKmh = typeof surf?.windSpeedKmh === "number" ? surf.windSpeedKmh : windSample.speedKmh;
    const windCompass = surf?.windCompass || windSample.windFromCompass;

    const tempStr = formatTemp(tempC, true);
    const windStr = `${formatWind(windKmh)} ${windCompass}`;

    let precipCategory = "Clear";
    let rateMmHr = 0;
    const phaseLabel = this.formatPrecipPhaseLabel(tel?.radarPrecipPhase);

    if (
      tel &&
      typeof tel.currentDbz === "number" &&
      (tel.currentDbz >= 8.0 || (tel.precipRateMmHr ?? 0) > 0.02)
    ) {
      const baseCat =
        tel.intensityCategory && tel.intensityCategory !== "Clear"
          ? tel.intensityCategory
          : this.classifyDbz(tel.currentDbz);
      precipCategory =
        phaseLabel && !baseCat.toLowerCase().includes(phaseLabel.toLowerCase())
          ? `${baseCat} (${phaseLabel})`
          : baseCat;
      rateMmHr =
        typeof tel.precipRateMmHr === "number" && tel.precipRateMmHr > 0
          ? tel.precipRateMmHr
          : this.mmHrFromDbz(tel.currentDbz);
    } else if (typeof surf?.precipMm === "number" && surf.precipMm > 0) {
      rateMmHr = surf.precipMm;
      precipCategory =
        rateMmHr >= 7.5 ? "Heavy Rain" : rateMmHr >= 2.5 ? "Moderate Rain" : "Light Rain";
    }

    let precipStatusStr = "Clear";
    if (precipCategory !== "Clear" && rateMmHr > 0) {
      precipStatusStr = `${precipCategory} • ${formatPrecipRate(rateMmHr)}`;
    } else if (precipCategory !== "Clear") {
      precipStatusStr = precipCategory;
    }

    const latLabel = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}`;
    const lonLabel = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
    const offsetTag = offsetMin !== 0 ? ` [${this.formatInterpolatedOffsetLabel(offsetMin)}]` : "";
    textEl.textContent = `${latLabel}, ${lonLabel}${offsetTag}  •  Temp ${tempStr}  •  Wind ${windStr}  •  Precip: ${precipStatusStr}`;
  },

  async probePoint(lat, lon) {
    if (!this.map) return;
    const probeSeq = ++this._probeSeqId;
    this.probedCoords = { lat, lon };
    this.probedSurface = null;
    if (!this.probeMarker) {
      this.probeMarker = L.circleMarker([lat, lon], {
        radius: 6,
        color: "#ffffff",
        weight: 2,
        fillColor: "#facc15",
        fillOpacity: 0.95,
      }).addTo(this.map);
    } else {
      this.probeMarker.setLatLng([lat, lon]);
    }

    const toastEl = document.getElementById("radar-probe-toast");
    if (toastEl) toastEl.removeAttribute("hidden");
    this.updateProbeToastText(lat, lon, null);

    const frame = this.frames[this.currentIndex] || { offsetMinutes: 0 };
    const offsetMin = Math.round(Number(frame.offsetMinutes || 0));

    const fetchSurfacePromise = (async () => {
      try {
        const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
          4
        )}&longitude=${lon.toFixed(
          4
        )}&current=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m&temperature_unit=celsius&wind_speed_unit=kmh&precipitation_unit=mm`;
        const omData = await fetchJsonWithTimeout(omUrl, 3600);
        const cur = omData?.current;
        if (cur && typeof cur.temperature_2m === "number") {
          return {
            tempC: cur.temperature_2m,
            windSpeedKmh: Math.max(0, Number(cur.wind_speed_10m ?? 0)),
            windCompass: compassDirection(Number(cur.wind_direction_10m ?? 0)),
            precipMm: Math.max(0, Number(cur.precipitation ?? 0)),
          };
        }
      } catch (_) {}
      return null;
    })();

    const fetchRadarPromise = (async () => {
      if (this.layerMode === "wind") return this.telemetry;
      const pointTel = await fetchZusApiJson(
        `/radar/point?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&offset_minutes=${offsetMin}`,
        { timeoutMs: 3600 }
      );
      if (pointTel) return pointTel;
      return await this.sampleHttpsNexradTelemetry(lat, lon);
    })();

    const [surface, tel] = await Promise.all([fetchSurfacePromise, fetchRadarPromise]);

    // Guard against stale async completion if user cleared, scrubbed, or moved probe
    if (
      probeSeq !== this._probeSeqId ||
      !this.probedCoords ||
      Math.abs(this.probedCoords.lat - lat) > 0.0001 ||
      Math.abs(this.probedCoords.lon - lon) > 0.0001
    ) {
      return;
    }

    this.probedSurface = surface;
    this.probedTelemetry = tel;
    this.updateProbeToastText(lat, lon, tel);
    this.renderTelemetryStrip(tel);
  },

  clearProbe() {
    clearTimeout(this._probeResyncTimer);
    this._probeSeqId++;
    this.probedCoords = null;
    this.probedTelemetry = null;
    this.probedSurface = null;
    if (this.probeMarker && this.map) {
      this.map.removeLayer(this.probeMarker);
      this.probeMarker = null;
    }
    const toastEl = document.getElementById("radar-probe-toast");
    if (toastEl) toastEl.setAttribute("hidden", "");
    this.renderTelemetryStrip(this.telemetry);
  },

  ensureTwoHourNowcastFrames(frames, options = {}) {
    if (!Array.isArray(frames) || !frames.length) return frames;
    const liveFrame = frames.find((f) => f.offsetMinutes === 0) || frames[frames.length - 1];
    const baseTs = liveFrame?.timestamp || Math.floor(Date.now() / 1000);
    const fallbackUrl =
      options.tileUrlTemplate ||
      `${ZUS_API_BASE}/radar/tiles/latest/{z}/{x}/{y}.png?v=12`;
    const maxNativeZoom = options.maxNativeZoom || liveFrame?.maxNativeZoom || 8;
    const isRainViewer = Boolean(options.isRainViewer || liveFrame?.isRainViewer);
    const maxExistingOffset = Math.max(0, ...frames.map((f) => Number(f.offsetMinutes) || 0));
    const useTenHour = Boolean(options.isConusTenHour || maxExistingOffset > 120);
    const futureTargets = useTenHour
      ? [
          { offset: 15, label: "+15m" },
          { offset: 30, label: "+30m" },
          { offset: 45, label: "+45m" },
          { offset: 60, label: "+1h" },
          { offset: 90, label: "+1h 30m" },
          { offset: 120, label: "+2h" },
          { offset: 150, label: "+2h 30m" },
          { offset: 180, label: "+3h" },
          { offset: 210, label: "+3h 30m" },
          { offset: 240, label: "+4h" },
          { offset: 270, label: "+4h 30m" },
          { offset: 300, label: "+5h" },
          { offset: 330, label: "+5h 30m" },
          { offset: 360, label: "+6h" },
          { offset: 390, label: "+6h 30m" },
          { offset: 420, label: "+7h" },
          { offset: 450, label: "+7h 30m" },
          { offset: 480, label: "+8h" },
          { offset: 510, label: "+8h 30m" },
          { offset: 540, label: "+9h" },
          { offset: 570, label: "+9h 30m" },
          { offset: 600, label: "+10h" },
          { offset: 630, label: "+10h 30m" },
          { offset: 660, label: "+11h" },
          { offset: 690, label: "+11h 30m" },
          { offset: 720, label: "+12h" },
        ]
      : [
          { offset: 15, label: "+15m" },
          { offset: 30, label: "+30m" },
          { offset: 45, label: "+45m" },
          { offset: 60, label: "+1h" },
          { offset: 75, label: "+1h 15m" },
          { offset: 90, label: "+1h 30m" },
          { offset: 105, label: "+1h 45m" },
          { offset: 120, label: "+2h" },
        ];
    const existingOffsets = new Set(frames.map((f) => Number(f.offsetMinutes)));
    const out = [...frames];
    futureTargets.forEach((ft) => {
      if (!existingOffsets.has(ft.offset)) {
        out.push({
          frameId: `nowcast_p${ft.offset}m_${baseTs}`,
          timestamp: baseTs + ft.offset * 60,
          label: ft.label,
          offsetMinutes: ft.offset,
          isFuture: true,
          useZusCanvasLut: !useTenHour,
          isRainViewer,
          maxNativeZoom,
          tileUrlTemplate: useTenHour
            ? `${ZUS_API_BASE}/radar/tiles/nowcast_p${ft.offset}m/{z}/{x}/{y}.png?v=12`
            : fallbackUrl,
        });
      }
    });
    return out.sort((a, b) => Number(a.offsetMinutes) - Number(b.offsetMinutes));
  },

  async syncForLocation(lat, lon, externalSignal = null) {
    const syncSeq = ++this._syncSeqId;
    if (!this.map && typeof L !== "undefined") {
      this.init();
    }
    this.clearProbe();
    this.renderLightningStrikes(null);
    this.updateInteropLinks(lat, lon);
    this.updateCoordsHudLabel();

    if (this.map) {
      this.map.setView([lat, lon], this.baseZoom, { animate: false });
      this.map.invalidateSize({ pan: false, animate: false });
      if (this.marker) this.marker.setLatLng([lat, lon]);
      if (this.scanCircle) this.scanCircle.setLatLng([lat, lon]);
      this.resetWindParticles();
      this.syncWindViewportTransform();
    }

    const inConus = this.isConusLocation(lat, lon);
    this._regionalPackBounds = null;
    this._regionalPackImages = null;
    this._lastSyncedKey = weatherCacheKey(lat, lon);

    // 1. Try Züs 1km CONUS Master Grid & Single-Canvas Regional Pack first (CONUS locations)
    if (inConus) {
      try {
        const [data, packData] = await Promise.all([
          fetchZusApiJson(`/radar/manifest?lat=${formatCacheGridCoord(lat)}&lon=${formatCacheGridCoord(lon)}`, {
            timeoutMs: 7500,
            signal: externalSignal,
          }),
          fetchZusApiJson(`/radar/regional_pack?lat=${formatRegionalPackCoord(lat)}&lon=${formatRegionalPackCoord(lon)}`, {
            timeoutMs: 7500,
            signal: externalSignal,
          }),
        ]);
        if (syncSeq !== this._syncSeqId || externalSignal?.aborted) return null;

        if (packData && packData.inConus && packData.bounds && packData.images) {
          if (typeof packData.precipPhasePalette === "boolean") {
            this.precipPhasePalette = packData.precipPhasePalette;
          }
          const decodedMap = {};
          const entries = Object.entries(packData.images);
          await Promise.all(
            entries.map(async ([fid, b64]) => {
              if (!b64) {
                decodedMap[fid] = null;
                return;
              }
              const img = new Image();
              img.src = "data:image/png;base64," + b64;
              try {
                if (img.decode) await img.decode();
                else await new Promise((r) => { img.onload = r; img.onerror = r; });
              } catch (_) {}
              decodedMap[fid] = img;
            })
          );
          if (syncSeq !== this._syncSeqId || externalSignal?.aborted) return null;
          this._regionalPackBounds = packData.bounds;
          this._regionalPackImages = decodedMap;
        }

        if (data && Array.isArray(data.frames) && data.frames.length > 0) {
          if (typeof data.precipPhasePalette === "boolean") {
            this.precipPhasePalette = data.precipPhasePalette;
          }
          const normalizedFrames = data.frames.map((f) => ({
            ...f,
            maxNativeZoom: 8,
            tileUrlTemplate: (
              typeof f.tileUrlTemplate === "string" &&
              window.location.protocol === "https:" &&
              f.tileUrlTemplate.startsWith("http://")
                ? "https://" + f.tileUrlTemplate.slice("http://".length)
                : f.tileUrlTemplate
            ).replace(/\?v=\d+/, "?v=12"),
          }));
          this.allFrames = this.ensureTwoHourNowcastFrames(normalizedFrames, {
            maxNativeZoom: 8,
            isConusTenHour: true,
          });
          this.telemetry = data.localTelemetry || null;
          this.cacheStats = data.cacheStats || null;
          this.applyHorizonFilter(false);
          this.renderTelemetryStrip(data.localTelemetry);
          return data.localTelemetry;
        }
      } catch (_) {}
    }

    if (syncSeq !== this._syncSeqId || externalSignal?.aborted) return null;

    // 2. HTTPS 1km CONUS Züs Tile Fallback (-45m to +12h)
    if (inConus) {
      const nowSec = Math.floor(Math.floor(Date.now() / 1000) / 120) * 120;
      const steps = [
        { id: "past_45m", offset: -45, label: "-45m", future: false },
        { id: "past_30m", offset: -30, label: "-30m", future: false },
        { id: "past_20m", offset: -20, label: "-20m", future: false },
        { id: "past_10m", offset: -10, label: "-10m", future: false },
        { id: "past_5m", offset: -5, label: "-5m", future: false },
        { id: "latest", offset: 0, label: "LIVE", future: false },
        { id: "nowcast_p15m", offset: 15, label: "+15m", future: true },
        { id: "nowcast_p30m", offset: 30, label: "+30m", future: true },
        { id: "nowcast_p45m", offset: 45, label: "+45m", future: true },
        { id: "nowcast_p60m", offset: 60, label: "+1h", future: true },
        { id: "nowcast_p90m", offset: 90, label: "+1h 30m", future: true },
        { id: "nowcast_p120m", offset: 120, label: "+2h", future: true },
        { id: "nowcast_p150m", offset: 150, label: "+2h 30m", future: true },
        { id: "nowcast_p180m", offset: 180, label: "+3h", future: true },
        { id: "nowcast_p210m", offset: 210, label: "+3h 30m", future: true },
        { id: "nowcast_p240m", offset: 240, label: "+4h", future: true },
        { id: "nowcast_p270m", offset: 270, label: "+4h 30m", future: true },
        { id: "nowcast_p300m", offset: 300, label: "+5h", future: true },
        { id: "nowcast_p330m", offset: 330, label: "+5h 30m", future: true },
        { id: "nowcast_p360m", offset: 360, label: "+6h", future: true },
        { id: "nowcast_p390m", offset: 390, label: "+6h 30m", future: true },
        { id: "nowcast_p420m", offset: 420, label: "+7h", future: true },
        { id: "nowcast_p450m", offset: 450, label: "+7h 30m", future: true },
        { id: "nowcast_p480m", offset: 480, label: "+8h", future: true },
        { id: "nowcast_p510m", offset: 510, label: "+8h 30m", future: true },
        { id: "nowcast_p540m", offset: 540, label: "+9h", future: true },
        { id: "nowcast_p570m", offset: 570, label: "+9h 30m", future: true },
        { id: "nowcast_p600m", offset: 600, label: "+10h", future: true },
        { id: "nowcast_p630m", offset: 630, label: "+10h 30m", future: true },
        { id: "nowcast_p660m", offset: 660, label: "+11h", future: true },
        { id: "nowcast_p690m", offset: 690, label: "+11h 30m", future: true },
        { id: "nowcast_p720m", offset: 720, label: "+12h", future: true },
      ];

      this.allFrames = steps.map((s) => ({
        frameId: s.id,
        timestamp: nowSec + s.offset * 60,
        label: s.label,
        offsetMinutes: s.offset,
        isFuture: s.future,
        useZusCanvasLut: false,
        maxNativeZoom: 8,
        tileUrlTemplate: `${ZUS_API_BASE}/radar/tiles/${s.id}/{z}/{x}/{y}.png?v=12`,
      }));

      const httpsTel = await this.sampleHttpsNexradTelemetry(lat, lon);
      if (syncSeq !== this._syncSeqId || externalSignal?.aborted) return null;
      this.telemetry = httpsTel;
      this.applyHorizonFilter(false);
      this.renderTelemetryStrip(httpsTel);
      return httpsTel;
    }

    // 3. International Fallback outside CONUS: RainViewer public radar frames (maxNativeZoom: 7)
    try {
      const rvData = await fetchJsonWithTimeout(
        "https://api.rainviewer.com/public/weather-maps.json",
        4500,
        externalSignal
      );
      if (syncSeq !== this._syncSeqId || externalSignal?.aborted) return null;
      if (rvData) {
        const host = rvData.host || "https://tilecache.rainviewer.com";
        const past = (rvData.radar?.past || []).slice(-6);
        const nowcast = rvData.radar?.nowcast || [];
        const combined = [...past, ...nowcast];
        const liveTs = past.length ? past[past.length - 1].time : Math.floor(Date.now() / 1000);
        const livePath = past.length
          ? past[past.length - 1].path
          : combined.length
          ? combined[combined.length - 1].path
          : "";
        const liveTileUrl = livePath
          ? `${host}${livePath}/256/{z}/{x}/{y}/2/1_1.png`
          : "";

        const baseFrames = combined.map((f) => {
          const diffMin = Math.round((f.time - liveTs) / 60);
          return {
            frameId: `rv_${f.time}`,
            timestamp: f.time,
            label: diffMin === 0 ? "LIVE" : diffMin > 0 ? `+${diffMin}m` : `${diffMin}m`,
            offsetMinutes: diffMin,
            isFuture: diffMin > 0,
            isRainViewer: true,
            maxNativeZoom: 7,
            tileUrlTemplate: `${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`,
          };
        });

        this.allFrames = liveTileUrl
          ? this.ensureTwoHourNowcastFrames(baseFrames, {
              tileUrlTemplate: liveTileUrl,
              maxNativeZoom: 7,
              isRainViewer: true,
            })
          : baseFrames;
        this.telemetry = null;
        this.applyHorizonFilter(false);
        this.renderTelemetryStrip(null);
      }
    } catch (_) {}
    return null;
  },

  applyHorizonFilter(preserveOffset = true) {
    if (!Array.isArray(this.allFrames) || !this.allFrames.length) return;
    const maxAvailMin = Math.max(0, ...this.allFrames.map((f) => Number(f.offsetMinutes) || 0));
    const horizonPill = document.getElementById("radar-horizon-pill");
    if (horizonPill) {
      if (maxAvailMin > 120) {
        horizonPill.removeAttribute("hidden");
      } else {
        horizonPill.setAttribute("hidden", "");
      }
    }

    const prevOffset = preserveOffset ? Number(this.currentOffsetMinutes || 0) : 0;
    const effectiveHours = this.isModalOpen && maxAvailMin > 120 ? this.modalHorizonHours || 2 : 2;
    const maxMin = effectiveHours * 60;
    const subset = this.allFrames.filter((f) => Number(f.offsetMinutes || 0) <= maxMin);
    this.frames = subset.length > 0 ? subset : [...this.allFrames];
    this.rebuildLayers(preserveOffset ? Math.min(prevOffset, maxMin) : null);
  },

  getTimelineBounds() {
    if (!this.frames || !this.frames.length) {
      return { minOff: -45, maxOff: 120, span: 165 };
    }
    let minOff = Infinity;
    let maxOff = -Infinity;
    for (let i = 0; i < this.frames.length; i++) {
      const o = Number(this.frames[i].offsetMinutes) || 0;
      if (o < minOff) minOff = o;
      if (o > maxOff) maxOff = o;
    }
    if (!Number.isFinite(minOff) || !Number.isFinite(maxOff)) {
      return { minOff: -45, maxOff: 120, span: 165 };
    }
    return { minOff, maxOff, span: Math.max(0, maxOff - minOff) };
  },

  offsetToTimeRatio(offsetMin) {
    const { minOff, span } = this.getTimelineBounds();
    if (span <= 0) return 0;
    return Math.max(0, Math.min(1, ((Number(offsetMin) || 0) - minOff) / span));
  },

  findNearestFrameIndexForOffset(targetOffsetMin) {
    if (!this.frames || !this.frames.length) return 0;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < this.frames.length; i++) {
      const d = Math.abs((Number(this.frames[i].offsetMinutes) || 0) - Number(targetOffsetMin || 0));
      if (d < bestDiff) {
        bestDiff = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  },

  setScrubbing(active) {
    const next = Boolean(active);
    this.isScrubbing = next;
    const controlsBar = document.getElementById("radar-controls-bar");
    const loupe = document.getElementById("radar-scrub-loupe");
    if (controlsBar) {
      controlsBar.classList.toggle("is-scrubbing", next);
    }
    if (loupe) {
      loupe.classList.toggle("is-visible", next);
    }
    if (next) {
      this.updateScrubberBubble();
    }
  },

  updateScrubberBubble(isRetry = false) {
    const slider = document.getElementById("radar-frame-slider");
    const bubble = document.getElementById("radar-time-bubble");
    const caret = document.getElementById("radar-time-bubble-caret");
    if (!slider || !bubble || !this.frames.length) return;
    if (!isRetry) {
      this._scrubberRetryCount = 0;
    }
    const trackW = slider.clientWidth || slider.getBoundingClientRect().width || 0;
    if (trackW <= 0) {
      if (!this._scrubberRafPending && (this._scrubberRetryCount || 0) < 6) {
        this._scrubberRafPending = true;
        this._scrubberRetryCount = (this._scrubberRetryCount || 0) + 1;
        requestAnimationFrame(() => {
          this._scrubberRafPending = false;
          this.updateScrubberBubble(true);
        });
      }
      return;
    }
    this._scrubberRetryCount = 0;

    const curFrame = this.frames[Math.max(0, Math.min(this.frames.length - 1, Math.round(Number(this.currentIndex) || 0)))];
    const ratio = this.offsetToTimeRatio(curFrame ? curFrame.offsetMinutes : 0);
    const thumbR = 8;
    const dotX = thumbR + ratio * Math.max(0, trackW - thumbR * 2);
    const bubbleW = bubble.offsetWidth || 60;
    const leftPx = Math.max(0, Math.min(Math.max(0, trackW - bubbleW), dotX - bubbleW / 2));
    const caretPx = Math.max(8, Math.min(bubbleW - 8, dotX - leftPx));
    bubble.style.left = `${leftPx.toFixed(1)}px`;
    if (caret) {
      caret.style.left = `${(caretPx - 3 - 1).toFixed(1)}px`;
    }

    const controlsBar = document.getElementById("radar-controls-bar");
    const loupe = document.getElementById("radar-scrub-loupe");
    const loupeCaret = document.getElementById("radar-scrub-loupe-caret");
    if (loupe && controlsBar) {
      const barRect = controlsBar.getBoundingClientRect();
      const sliderRect = slider.getBoundingClientRect();
      const barClientLeft = controlsBar.clientLeft || 0;
      const barW = controlsBar.clientWidth || barRect.width || trackW;
      const trackOffsetX = Math.max(0, sliderRect.left - barRect.left - barClientLeft);
      const dotInBarX = trackOffsetX + dotX;
      const loupeW = loupe.offsetWidth || 122;
      const loupeLeftPx = Math.max(4, Math.min(Math.max(4, barW - loupeW - 4), dotInBarX - loupeW / 2));
      const loupeCaretCenter = Math.max(18, Math.min(loupeW - 18, dotInBarX - loupeLeftPx));
      loupe.style.left = `${loupeLeftPx.toFixed(1)}px`;
      if (loupeCaret) {
        loupeCaret.style.left = `${(loupeCaretCenter - 5 - 1.25).toFixed(1)}px`;
      }
    }
  },

  preloadViewportTiles(lat, lon, zoom = 8) {
    const z = Math.max(3, Math.min(8, Math.round(zoom || this.baseZoom)));
    const n = Math.pow(2, z);
    const cx = Math.floor(((lon + 180.0) / 360.0) * n);
    const latRad = (Math.max(-85.0, Math.min(85.0, lat)) * Math.PI) / 180.0;
    const cy = Math.floor(
      ((1.0 - Math.log(Math.tan(latRad) + 1.0 / Math.cos(latRad)) / Math.PI) / 2.0) * n
    );

    const urls = [];
    // 5x5 tile neighborhood covers both inline card and expanded fullscreen modal with pan buffer
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx < 0 || tx >= n || ty < 0 || ty >= n) continue;

        // 1. Pre-warm Esri Dark Gray Base & Silver Reference Label tiles
        urls.push(
          `https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${ty}/${tx}`,
          `https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${z}/${ty}/${tx}`
        );

        // 2. Pre-warm all timeline radar frames for the central 3x3 viewport
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
          for (let i = 0; i < this.frames.length; i++) {
            const f = this.frames[i];
            if (!f || !f.tileUrlTemplate) continue;
            const fz = Math.min(z, f.maxNativeZoom || 8);
            const fn = Math.pow(2, fz);
            const ftx = Math.floor(((lon + 180.0) / 360.0) * fn) + dx;
            const fty =
              Math.floor(
                ((1.0 - Math.log(Math.tan(latRad) + 1.0 / Math.cos(latRad)) / Math.PI) / 2.0) * fn
              ) + dy;
            if (ftx >= 0 && ftx < fn && fty >= 0 && fty < fn) {
              urls.push(
                f.tileUrlTemplate
                  .replace("{z}", String(fz))
                  .replace("{x}", String(ftx))
                  .replace("{y}", String(fty))
              );
            }
          }
        }
      }
    }

    for (let i = 0; i < urls.length; i++) {
      const u = urls[i];
      if (!this._preloadedTileUrls.has(u)) {
        this._preloadedTileUrls.add(u);
        if (this._preloadedTileUrls.size > 1800) {
          const first = this._preloadedTileUrls.values().next().value;
          this._preloadedTileUrls.delete(first);
        }
        this.loadRawTileImage(u);
      }
    }
  },

  initRegionalRadarCanvas() {
    if (!this.map || this.regionalRadarCanvas) return;
    const canvas = document.createElement("canvas");
    canvas.style.position = "absolute";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "200";
    canvas.style.willChange = "transform";
    this.map.getPanes().overlayPane.appendChild(canvas);
    this.regionalRadarCanvas = canvas;
    this.regionalRadarCtx = canvas.getContext("2d");
  },

  renderRegionalRadarCanvas() {
    if (!this.map || !this.regionalRadarCanvas || !this.regionalRadarCtx) return;
    const ctx = this.regionalRadarCtx;
    const canvas = this.regionalRadarCanvas;
    if (!this._regionalPackBounds || !this._regionalPackImages || this.layerMode === "wind") {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const activeIdx = Math.max(
      0,
      Math.min(this.frames.length - 1, Math.round(Number(this.currentIndex) || 0))
    );
    const activeFrame = this.frames[activeIdx];
    if (!activeFrame) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const sw = L.latLng(this._regionalPackBounds[0][0], this._regionalPackBounds[0][1]);
    const ne = L.latLng(this._regionalPackBounds[1][0], this._regionalPackBounds[1][1]);
    const topLeft = this.map.latLngToLayerPoint(L.latLng(ne.lat, sw.lng));
    const bottomRight = this.map.latLngToLayerPoint(L.latLng(sw.lat, ne.lng));
    const w = Math.max(1, Math.round(bottomRight.x - topLeft.x));
    const h = Math.max(1, Math.round(bottomRight.y - topLeft.y));

    L.DomUtil.setPosition(canvas, topLeft);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    } else {
      ctx.clearRect(0, 0, w, h);
    }

    const img = this._regionalPackImages[activeFrame.frameId];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.globalAlpha = this.layerMode === "both" ? 0.84 : 0.94;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
    }
  },

  rebuildLayers(targetOffsetMin = null) {
    if (!this.map) return;
    Object.values(this.tileLayers).forEach((layer) => {
      if (this.map.hasLayer(layer)) this.map.removeLayer(layer);
    });
    this.tileLayers = {};
    this._readyFrameIds = new Set();
    this._lastReadyFrameId = null;

    let liveIdx = this.frames.findIndex((f) => f.offsetMinutes === 0);
    if (liveIdx < 0) liveIdx = Math.max(0, this.frames.length - 1);

    let initialIdx = liveIdx;
    if (typeof targetOffsetMin === "number") {
      let bestDiff = Infinity;
      this.frames.forEach((f, idx) => {
        const d = Math.abs((Number(f.offsetMinutes) || 0) - targetOffsetMin);
        if (d < bestDiff) {
          bestDiff = d;
          initialIdx = idx;
        }
      });
    }

    const { minOff, maxOff } = this.getTimelineBounds();
    const liveRatio = this.offsetToTimeRatio(0);
    const slider = document.getElementById("radar-frame-slider");
    if (slider) {
      slider.min = String(minOff);
      slider.max = String(maxOff);
      slider.step = "1";
      slider.style.setProperty("--live-pct", `calc(8px + (100% - 16px) * ${liveRatio.toFixed(4)})`);
    }

    const ticksEl = document.getElementById("radar-scrubber-ticks");
    if (ticksEl && this.frames.length > 1) {
      const maxFutureMin = Math.max(0, ...this.frames.map((f) => Number(f.offsetMinutes) || 0));
      ticksEl.classList.toggle("is-ten-hour", maxFutureMin >= 240);
      const targets =
        maxFutureMin >= 660
          ? [
              { min: -45, label: "-45m" },
              { min: 0, label: "LIVE" },
              { min: 180, label: "+3h" },
              { min: 360, label: "+6h" },
              { min: 720, label: "+12h" },
            ]
          : maxFutureMin >= 240
          ? [
              { min: -45, label: "-45m" },
              { min: 0, label: "LIVE" },
              { min: 120, label: "+2h" },
              { min: 300, label: "+5h" },
              { min: 600, label: "+10h" },
            ]
          : [
              { min: -45, label: "-45m" },
              { min: 0, label: "LIVE" },
              { min: 60, label: "+1h" },
              { min: 120, label: "+2h" },
            ];
      ticksEl.innerHTML = targets
        .map((t, idx) => {
          const ratio = idx === 0 ? 0 : idx === targets.length - 1 ? 1 : this.offsetToTimeRatio(t.min);
          const leftStyle =
            idx === 0
              ? "0%"
              : idx === targets.length - 1
              ? "100%"
              : `calc(8px + (100% - 16px) * ${ratio.toFixed(4)})`;
          const posClass =
            idx === 0
              ? " radar-tick-start"
              : idx === targets.length - 1
              ? " radar-tick-end"
              : "";
          if (t.min === 0) {
            return `<span class="radar-tick tick-live${posClass}" id="radar-tick-live" style="left: ${leftStyle}" title="Jump to LIVE">LIVE</span>`;
          }
          return `<span class="radar-tick${posClass}" style="left: ${leftStyle}">${t.label}</span>`;
        })
        .join("");
    }

    // If 100%-decoded Regional Pack is active, render directly on the single persistent <canvas>
    if (this._regionalPackBounds && this._regionalPackImages) {
      this.setFrameIndex(initialIdx);
      this.renderRegionalRadarCanvas();
      return;
    }

    // Eagerly mount target frame first, then pre-mount all remaining timeline frames in background
    const startFrame = this.frames[initialIdx] || this.frames[liveIdx];
    if (startFrame) {
      this.tileLayers[startFrame.frameId] = this.createLayerForFrame(startFrame);
      this._lastReadyFrameId = startFrame.frameId;
    }

    this.setFrameIndex(initialIdx);

    if (state.location) {
      this.preloadViewportTiles(
        state.location.latitude,
        state.location.longitude,
        this.map.getZoom() || this.baseZoom
      );
    }

    requestAnimationFrame(() => {
      if (!this.map) return;
      this.frames.forEach((f) => {
        if (f && !this.tileLayers[f.frameId]) {
          this.tileLayers[f.frameId] = this.createLayerForFrame(f);
        }
      });
    });
  },

  createLayerForFrame(frame) {
    let layer;
    if (frame.useZusCanvasLut) {
      layer = this.createZusCanvasLayer(frame).addTo(this.map);
    } else {
      layer = L.tileLayer(frame.tileUrlTemplate, {
        opacity: 0,
        zIndex: 200,
        maxNativeZoom: frame.maxNativeZoom || 7,
        maxZoom: 10,
        keepBuffer: 6,
        updateWhenIdle: false,
        updateWhenZooming: false,
      }).addTo(this.map);
    }

    const markReady = () => {
      this._readyFrameIds.add(frame.frameId);
      if (!this._lastReadyFrameId || this.activeFrameId === frame.frameId) {
        this._lastReadyFrameId = frame.frameId;
      }
      if (this.activeFrameId === frame.frameId) {
        this.applyRadarCrossfadeOpacity();
      }
    };
    layer.on("load", markReady);
    // Fallback readiness timer in case all tiles were empty/cached synchronously
    setTimeout(markReady, 220);

    return layer;
  },

  applyRadarCrossfadeOpacity() {
    if (!this.frames.length) return;
    if (this._regionalPackBounds && this._regionalPackImages) {
      this.renderRegionalRadarCanvas();
      return;
    }
    const activeIdx = Math.max(
      0,
      Math.min(this.frames.length - 1, Math.round(Number(this.currentIndex) || 0))
    );
    const activeFrame = this.frames[activeIdx];
    if (!activeFrame) return;

    if (this.map && !this.tileLayers[activeFrame.frameId]) {
      this.tileLayers[activeFrame.frameId] = this.createLayerForFrame(activeFrame);
    }

    const targetRadarOpacity =
      this.layerMode === "wind" ? 0.0 : this.layerMode === "both" ? 0.84 : 0.94;

    const isActiveReady = this._readyFrameIds.has(activeFrame.frameId);
    if (isActiveReady) {
      this._lastReadyFrameId = activeFrame.frameId;
    }
    const holdFallbackId =
      !isActiveReady && this._lastReadyFrameId && this._lastReadyFrameId !== activeFrame.frameId
        ? this._lastReadyFrameId
        : null;

    Object.entries(this.tileLayers).forEach(([id, layer]) => {
      if (targetRadarOpacity <= 0) {
        layer.setOpacity(0.0);
      } else if (id === activeFrame.frameId || id === holdFallbackId) {
        layer.setOpacity(targetRadarOpacity);
      } else {
        layer.setOpacity(0.0);
      }
    });
  },

  formatInterpolatedOffsetLabel(offsetMin) {
    const rounded = Math.round(offsetMin);
    if (Math.abs(rounded) <= 1) return "LIVE";
    const sign = rounded > 0 ? "+" : "-";
    const absMin = Math.abs(rounded);
    if (absMin < 60) return `${sign}${absMin}m`;
    const hrs = Math.floor(absMin / 60);
    const mins = absMin % 60;
    return mins === 0 ? `${sign}${hrs}h` : `${sign}${hrs}h ${mins}m`;
  },

  setFrameIndex(idx) {
    if (!this.map || !this.frames.length) return;
    const snappedIdx = Math.max(
      0,
      Math.min(this.frames.length - 1, Math.round(Number(idx) || 0))
    );
    this.floatIndex = snappedIdx;
    this.currentIndex = snappedIdx;
    const frame = this.frames[snappedIdx];
    if (!frame) return;

    // Pre-create next frame in background (opacity 0) so discrete frame steps are instant
    const iNext = Math.min(this.frames.length - 1, snappedIdx + 1);
    const fNext = this.frames[iNext];
    if (fNext && !this.tileLayers[fNext.frameId]) {
      this.tileLayers[fNext.frameId] = this.createLayerForFrame(fNext);
    }

    this.applyRadarCrossfadeOpacity();
    this.activeFrameId = frame.frameId;

    const offsetMin = Number(frame.offsetMinutes || 0);
    this.currentOffsetMinutes = offsetMin;
    const isFutureFrame = Boolean(frame.isFuture || offsetMin > 0);

    const slider = document.getElementById("radar-frame-slider");
    if (slider) {
      if (Number(slider.value) !== offsetMin) {
        slider.value = String(offsetMin);
      }
      const scrubRatio = this.offsetToTimeRatio(offsetMin);
      const liveRatio = this.offsetToTimeRatio(0);
      slider.style.setProperty("--live-pct", `calc(8px + (100% - 16px) * ${liveRatio.toFixed(4)})`);
      slider.style.setProperty("--past-end", `calc(8px + (100% - 16px) * ${Math.min(scrubRatio, liveRatio).toFixed(4)})`);
      slider.style.setProperty("--future-end", `calc(8px + (100% - 16px) * ${Math.max(scrubRatio, liveRatio).toFixed(4)})`);
      slider.classList.toggle("is-future", isFutureFrame);
    }

    const clockMs =
      offsetMin === 0
        ? Date.now()
        : frame.timestamp
        ? frame.timestamp * 1000
        : Date.now() + offsetMin * 60000;
    const frameClock = formatCityTime(clockMs, {
      hour: "numeric",
      minute: "2-digit",
    });
    const frameLabel = frame.label || this.formatInterpolatedOffsetLabel(offsetMin);

    const pillEl = document.getElementById("radar-frame-label");
    const bubbleEl = document.getElementById("radar-time-bubble");
    const bubbleTextEl = document.getElementById("radar-time-bubble-text");
    const loupeEl = document.getElementById("radar-scrub-loupe");
    const loupeTextEl = document.getElementById("radar-scrub-loupe-text");
    if (pillEl) {
      pillEl.textContent = isFutureFrame
        ? `${frameLabel} NOWCAST (${frameClock})`
        : frameLabel === "LIVE"
        ? `LIVE (${frameClock})`
        : `${frameLabel} (${frameClock})`;
      pillEl.classList.toggle("future", isFutureFrame);
    }
    if (bubbleTextEl) {
      bubbleTextEl.textContent = frameClock;
    }
    if (bubbleEl) {
      bubbleEl.classList.toggle("future", isFutureFrame);
    }
    if (loupeTextEl) {
      loupeTextEl.textContent = frameClock;
    }
    if (loupeEl) {
      loupeEl.classList.toggle("future", isFutureFrame);
    }
    this.updateScrubberBubble();

    if (this.layerMode === "wind" || this.layerMode === "both") {
      this.renderTelemetryStrip(this.probedTelemetry || this.telemetry);
      if (this.probedCoords) {
        this.updateProbeToastText(
          this.probedCoords.lat,
          this.probedCoords.lon,
          this.probedTelemetry
        );
      }
    }

    if (this.probedCoords && this.layerMode !== "wind" && !this.isPlaying) {
      const pLat = this.probedCoords.lat;
      const pLon = this.probedCoords.lon;
      const reqOffset = Math.round(offsetMin);
      clearTimeout(this._probeResyncTimer);
      this._probeResyncTimer = setTimeout(async () => {
        if (
          !this.probedCoords ||
          Math.abs(this.probedCoords.lat - pLat) > 0.0001 ||
          Math.abs(this.probedCoords.lon - pLon) > 0.0001
        ) {
          return;
        }
        const seq = ++this._probeSeqId;
        const pointTel = await fetchZusApiJson(
          `/radar/point?lat=${pLat.toFixed(4)}&lon=${pLon.toFixed(4)}&offset_minutes=${reqOffset}`,
          { timeoutMs: 3200 }
        );
        if (
          seq === this._probeSeqId &&
          pointTel &&
          this.probedCoords &&
          Math.abs(this.probedCoords.lat - pLat) <= 0.0001 &&
          Math.abs(this.probedCoords.lon - pLon) <= 0.0001
        ) {
          this.probedTelemetry = pointTel;
          this.updateProbeToastText(pLat, pLon, pointTel);
          this.renderTelemetryStrip(pointTel);
        }
      }, 180);
    }
  },

  togglePlay() {
    if (this.isPlaying) {
      this.stopPlay();
    } else {
      this.startPlay();
    }
  },

  startPlay() {
    if (!this.frames.length) return;
    // Pre-warm all frame layers so discrete frame stepping has zero lag
    this.frames.forEach((f) => {
      if (this.map && !this.tileLayers[f.frameId]) {
        this.tileLayers[f.frameId] = this.createLayerForFrame(f);
      }
    });
    this.isPlaying = true;
    const btn = document.getElementById("radar-play-btn");
    if (btn) btn.textContent = "❚❚";

    const maxIdx = Math.max(1, this.frames.length - 1);
    if (this.currentIndex >= maxIdx) {
      this.setFrameIndex(0);
    }

    const stepDelayMs = this.frames.length > 16 ? 380 : 540;
    const endHoldMs = 950;
    let nextStepAt = performance.now() + stepDelayMs;

    const tick = (now) => {
      if (!this.isPlaying) return;
      if (now >= nextStepAt) {
        if (this.currentIndex >= maxIdx) {
          this.setFrameIndex(0);
          nextStepAt = now + stepDelayMs;
        } else {
          const nextIdx = this.currentIndex + 1;
          this.setFrameIndex(nextIdx);
          nextStepAt = now + (nextIdx >= maxIdx ? endHoldMs : stepDelayMs);
        }
      }
      this.playTimer = requestAnimationFrame(tick);
    };
    this.playTimer = requestAnimationFrame(tick);
  },

  stopPlay() {
    this.isPlaying = false;
    const btn = document.getElementById("radar-play-btn");
    if (btn) btn.textContent = "▶";
    if (this.playTimer) {
      cancelAnimationFrame(this.playTimer);
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
  },

  renderTelemetryStrip(tel) {
    const dbzLabelEl = document.getElementById("radar-stat-dbz-label");
    const peakLabelEl = document.getElementById("radar-stat-peak-label");
    const echoLabelEl = document.getElementById("radar-stat-echo-label");
    const vecRowEl = document.getElementById("radar-stat-vector-row");
    const dbzEl = document.getElementById("radar-stat-dbz");
    const peakEl = document.getElementById("radar-stat-peak");
    const echoEl = document.getElementById("radar-stat-echo");
    const legBarEl = document.getElementById("radar-legend-bar");
    const legLabelsEl = document.getElementById("radar-legend-labels");
    const legPhaseEl = document.getElementById("radar-phase-legend");
    const legMinEl = document.getElementById("radar-legend-min");
    const legMaxEl = document.getElementById("radar-legend-max");
    const minSummaryEl = document.getElementById("radar-hud-min-summary");
    if (!dbzEl || !peakEl || !echoEl) return;

    if (vecRowEl) vecRowEl.setAttribute("hidden", "");

    const isWindMode = this.layerMode === "wind" || this.layerMode === "both";
    const showPhaseLegend = !isWindMode && Boolean(this.precipPhasePalette);
    if (legPhaseEl) legPhaseEl.hidden = !showPhaseLegend;
    if (legBarEl) {
      legBarEl.hidden = showPhaseLegend;
      legBarEl.classList.toggle("is-wind", isWindMode);
    }
    if (legLabelsEl) legLabelsEl.hidden = showPhaseLegend;
    if (legMinEl) {
      legMinEl.textContent = isWindMode
        ? state.useImperial
          ? "0 mph"
          : "0 km/h"
        : "Light";
    }
    if (legMaxEl) {
      legMaxEl.textContent = isWindMode
        ? state.useImperial
          ? "50+ mph"
          : "80+ km/h"
        : "Severe";
    }

    if (isWindMode) {
      const sampleLat = this.probedCoords?.lat ?? state.location?.latitude ?? 40.7128;
      const sampleLon = this.probedCoords?.lon ?? state.location?.longitude ?? -74.006;
      const frame = this.frames[this.currentIndex] || { offsetMinutes: 0 };
      const windSample = this.sampleWindField(
        sampleLat,
        sampleLon,
        Number(frame.offsetMinutes || 0)
      );

      if (dbzLabelEl) dbzLabelEl.textContent = this.probedCoords ? "Probed" : "Wind";
      if (peakLabelEl) peakLabelEl.textContent = "Gust";
      if (echoLabelEl) {
        echoLabelEl.textContent = this.layerMode === "both" ? "Precip" : "Scale";
      }

      const windWithDir = `${formatWind(windSample.speedKmh)} ${windSample.windFromCompass}`;
      const gustStr = formatWind(windSample.gustKmh);
      dbzEl.textContent = windWithDir;
      peakEl.textContent = gustStr;

      if (this.layerMode === "both") {
        const curRate = tel?.inConusGrid
          ? typeof tel.precipRateMmHr === "number" && tel.precipRateMmHr > 0
            ? tel.precipRateMmHr
            : this.mmHrFromDbz(tel.currentDbz || 0)
          : 0;
        const isActive = Boolean(tel?.inConusGrid && ((tel.currentDbz || 0) >= 8.0 || curRate > 0.02));
        const curCat = isActive
          ? tel.intensityCategory && tel.intensityCategory !== "Clear"
            ? tel.intensityCategory
            : this.classifyDbz(tel.currentDbz)
          : "Clear";
        echoEl.textContent =
          isActive && curRate > 0.02 ? `${curCat} (${formatPrecipRate(curRate)})` : curCat;
        if (minSummaryEl) minSummaryEl.textContent = `${windWithDir} · ${curCat}`;
      } else {
        echoEl.textContent = windSample.beaufort;
        if (minSummaryEl) minSummaryEl.textContent = `${windWithDir} · Gust ${gustStr}`;
      }
      return;
    }

    if (dbzLabelEl) dbzLabelEl.textContent = this.probedCoords ? "Probed" : "Precip";
    if (peakLabelEl) peakLabelEl.textContent = !tel || !tel.inConusGrid ? "Chance" : "Nearby";
    if (echoLabelEl) echoLabelEl.textContent = "Storm";

    if (!tel || !tel.inConusGrid) {
      const precip = state.weather?.minuteRates?.[0] ?? 0;
      const precipTxt = precip > 0.08 ? formatPrecipRate(precip) : "Clear";
      dbzEl.textContent = precipTxt;
      peakEl.textContent = `${Math.round(state.weather?.hourly?.[0]?.precipProb ?? 0)}% PoP`;
      echoEl.textContent = `${formatWind(state.weather?.windSpeed ?? 15)} ${compassDirection(
        state.weather?.windDirection ?? 240
      )}`;
      if (minSummaryEl) minSummaryEl.textContent = precip > 0.08 ? `Rain · ${precipTxt}` : "Clear";
      return;
    }

    const curRate =
      typeof tel.precipRateMmHr === "number" && tel.precipRateMmHr > 0
        ? tel.precipRateMmHr
        : this.mmHrFromDbz(tel.currentDbz || 0);
    const isActive = (tel.currentDbz || 0) >= 8.0 || curRate > 0.02;
    const curCat = isActive
      ? tel.intensityCategory && tel.intensityCategory !== "Clear"
        ? tel.intensityCategory
        : this.classifyDbz(tel.currentDbz)
      : "Clear";
    const nearbyCat =
      (tel.maxDbzNearby || 0) >= 8.0 ? this.classifyDbz(tel.maxDbzNearby) : "Clear";
    dbzEl.textContent =
      isActive && curRate > 0.02 ? `${curCat} (${formatPrecipRate(curRate)})` : curCat;
    peakEl.textContent = nearbyCat;
    echoEl.textContent = `${formatWind(tel.stormMotionKmh)} ${tel.stormMotionCompass}`;
    if (minSummaryEl) {
      minSummaryEl.textContent =
        isActive && curRate > 0.02 ? `${curCat} · ${formatPrecipRate(curRate)}` : curCat;
    }
  },
};

function normalizeWeatherAlerts(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return [];
  const severityRank = { extreme: 0, severe: 1, moderate: 2, minor: 3, unknown: 4 };
  const items = rawList
    .map((item) => {
      const p = item?.properties || item || {};
      const event = String(p.event || "Weather Advisory").trim();
      const severity = String(p.severity || "Moderate").trim();
      const urgency = String(p.urgency || "Expected").trim();
      const headline = String(p.headline || event).trim();
      return {
        id: String(p.id || item?.id || `${event}-${p.effective || ""}`),
        event,
        headline,
        severity,
        urgency,
        description: p.description ? String(p.description).trim() : "",
        instruction: p.instruction ? String(p.instruction).trim() : "",
        senderName: p.senderName ? String(p.senderName).trim() : "",
        areaDesc: p.areaDesc ? String(p.areaDesc).trim() : "",
        effective: p.effective || p.onset || p.sent || null,
        onset: p.onset || null,
        ends: p.ends || null,
        bulletinExpires: p.bulletinExpires || p.expires || null,
        expires: p.ends || p.expires || null,
        url: typeof p.url === "string" && p.url.startsWith("https://") ? p.url : null,
      };
    })
    .filter((a) => Boolean(a.event || a.headline));

  items.sort((a, b) => {
    const ra = severityRank[a.severity.toLowerCase()] ?? 4;
    const rb = severityRank[b.severity.toLowerCase()] ?? 4;
    return ra - rb;
  });
  return items;
}

function alertSeverityClass(severity) {
  const s = String(severity || "").toLowerCase();
  if (s === "extreme") return "severity-extreme";
  if (s === "severe") return "severity-severe";
  if (s === "moderate") return "severity-moderate";
  return "severity-minor";
}

/* Load Hyperlocal Weather, Minutely-15 Nowcast, Air Quality & Multi-Model Ensemble */
async function loadWeatherForCurrentLocation() {
  const seqId = ++weatherLoadSeqId;
  if (weatherAbortController) {
    weatherAbortController.abort();
  }
  const ac = new AbortController();
  weatherAbortController = ac;

  renderLocationsStrip();
  if (!state.weather) {
    document.body.classList.add("is-loading");
  }
  const { latitude, longitude, name, region } = state.location;
  document.getElementById("hero-city").textContent = name;
  const mobileNavCityEl = document.getElementById("mobile-nav-city");
  if (mobileNavCityEl) mobileNavCityEl.textContent = name;
  const cleanedRegion = sanitizeRegionString(region);
  document.getElementById("location-kicker").innerHTML = `<span>${escapeHtml(cleanedRegion)}</span>`;
  const mobileNavKickerEl = document.getElementById("mobile-nav-kicker");
  if (mobileNavKickerEl) mobileNavKickerEl.textContent = cleanedRegion;

  if (!cleanedRegion || !/\b[A-Z0-9]{3,10}\b/i.test((cleanedRegion.split("•")[1] || "").trim())) {
    fetchJsonWithTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      4000,
      ac.signal
    )
      .then((info) => {
        if (!info || seqId !== weatherLoadSeqId || ac.signal.aborted) return;
        const resolvedRegion = resolveReverseGeocodeRegion(info, name);
        if (
          resolvedRegion &&
          Math.abs(state.location.latitude - latitude) < 0.01 &&
          Math.abs(state.location.longitude - longitude) < 0.01
        ) {
          state.location.region = resolvedRegion;
          document.getElementById("location-kicker").innerHTML = `<span>${escapeHtml(resolvedRegion)}</span>`;
          if (mobileNavKickerEl) mobileNavKickerEl.textContent = resolvedRegion;
          saveRecentSearch(state.location);
        }
      })
      .catch(() => {});
  }

  const coordsEl = document.getElementById("hero-coords");
  if (coordsEl) {
    const latDir = latitude >= 0 ? "N" : "S";
    const lonDir = longitude >= 0 ? "E" : "W";
    coordsEl.textContent = `${Math.abs(latitude).toFixed(4)}° ${latDir}, ${Math.abs(
      longitude
    ).toFixed(4)}° ${lonDir}`;
  }

  dopplerRadarMap.updateCoordsHudLabel();

  // Check 3-minute per-city client cache first
  const cacheKey = weatherCacheKey(latitude, longitude);
  const cachedEntry = weatherResponseCache.get(cacheKey);
  if (cachedEntry && Date.now() - cachedEntry.fetchedAt < WEATHER_CACHE_TTL_MS) {
    state.weather = cachedEntry.weather;
    bootWeatherLoaded = true;
    if (cachedEntry.dopplerTel) {
      dopplerRadarMap.telemetry = cachedEntry.dopplerTel;
    }
    renderDashboard();
    dopplerRadarMap.renderTelemetryStrip(cachedEntry.dopplerTel || dopplerRadarMap.telemetry);
    if (dopplerRadarMap._lastSyncedKey !== cacheKey) {
      dopplerRadarMap.syncForLocation(latitude, longitude, ac.signal).then(() => {
        if (seqId === weatherLoadSeqId && !ac.signal.aborted && cachedEntry.lightningData) {
          dopplerRadarMap.renderLightningStrikes(cachedEntry.lightningData);
        }
      });
    } else {
      dopplerRadarMap.renderLightningStrikes(cachedEntry.lightningData || null);
    }
    return;
  }

  const inConus = dopplerRadarMap.isConusLocation(latitude, longitude);
  const dopplerPromise = dopplerRadarMap.syncForLocation(latitude, longitude, ac.signal);
  const zusQuery = `/weather?lat=${formatCacheGridCoord(latitude)}&lon=${formatCacheGridCoord(
    longitude
  )}&city=${encodeURIComponent(name)}`;

  let lightningPromise = inConus
    ? fetchZusApiJson(
        `/lightning?lat=${formatCacheGridCoord(latitude)}&lon=${formatCacheGridCoord(longitude)}&radius_km=120`,
        { timeoutMs: 4200, signal: ac.signal }
      )
    : Promise.resolve(null);

  try {
    const zusWeather = await fetchZusApiJson(zusQuery, { timeoutMs: 5500, signal: ac.signal });
    if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;

    const hasZusPayload = Boolean(
      zusWeather &&
        zusWeather.current &&
        Array.isArray(zusWeather.hourly) &&
        zusWeather.hourly.length > 0
    );

    if (hasZusPayload) {
      // Primary ZüsCast feed succeeded — skip redundant fallback requests.
      let dopplerTel = zusWeather.dopplerTelemetry || dopplerRadarMap.telemetry || null;
      if (!dopplerTel) {
        dopplerTel = await Promise.race([
          dopplerPromise.catch(() => null),
          new Promise((resolve) => setTimeout(() => resolve(null), 1200)),
        ]);
        if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;
      }

      const curWmo = Number(zusWeather.current?.observedWeatherCode ?? 0);
      const curCape = Number(zusWeather.current?.capeJkg ?? 0);
      const hasStormRisk =
        curCape >= 300 ||
        [95, 96, 99].includes(curWmo) ||
        zusWeather.current?.nearestLightningKm !== null &&
          zusWeather.current?.nearestLightningKm !== undefined;
      if (!inConus && hasStormRisk) {
        lightningPromise = fetchZusApiJson(
          `/lightning?lat=${formatCacheGridCoord(latitude)}&lon=${formatCacheGridCoord(longitude)}&radius_km=120`,
          { timeoutMs: 4000, signal: ac.signal }
        );
      }

      const parsedWeather = parseWeatherData({}, null, null, dopplerTel, zusWeather, null);
      state.weather = parsedWeather;
      bootWeatherLoaded = true;
      if (dopplerTel) dopplerRadarMap.telemetry = dopplerTel;

      const cacheRecord = {
        fetchedAt: Date.now(),
        weather: parsedWeather,
        dopplerTel,
        lightningData: null,
      };
      weatherResponseCache.set(cacheKey, cacheRecord);
      if (weatherResponseCache.size > 24) {
        const oldestKey = weatherResponseCache.keys().next().value;
        weatherResponseCache.delete(oldestKey);
      }

      renderDashboard();
      dopplerRadarMap.renderTelemetryStrip(dopplerTel);

      lightningPromise.then((lData) => {
        if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;
        if (lData) {
          cacheRecord.lightningData = lData;
          dopplerRadarMap.renderLightningStrikes(lData);
        }
      });

      dopplerPromise
        .then((lateDoppler) => {
          if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;
          if (lateDoppler && !zusWeather.dopplerTelemetry) {
            dopplerRadarMap.telemetry = lateDoppler;
            dopplerRadarMap.renderTelemetryStrip(lateDoppler);
            cacheRecord.dopplerTel = lateDoppler;
            const refreshed = parseWeatherData({}, null, null, lateDoppler, zusWeather, null);
            cacheRecord.weather = refreshed;
            state.weather = refreshed;
            renderDashboard();
          }
          if (cacheRecord.lightningData) {
            dopplerRadarMap.renderLightningStrikes(cacheRecord.lightningData);
          }
        })
        .catch(() => {});
      return;
    }

    // Fallback forecast fetch (only when primary feed fails/times out)
    const forecastParams = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,precipitation,uv_index,dew_point_2m,visibility,cape,is_day",
      minutely_15: "precipitation,weather_code",
      hourly:
        "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,dew_point_2m,cloud_cover,visibility,pressure_msl,cape,is_day",
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max,wind_direction_10m_dominant,sunrise,sunset",
      timezone: "auto",
      forecast_days: "10",
    });

    const aqiParams = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "us_aqi,pm2_5",
    });

    const ensembleParams = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      minutely_15: "precipitation",
      hourly:
        "temperature_2m,apparent_temperature,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,uv_index,dew_point_2m,cloud_cover,visibility,pressure_msl",
      models: "best_match,ecmwf_ifs025,gfs_seamless,icon_seamless",
      forecast_days: "10",
      timezone: "auto",
    });

    const raceTimeout = (p, ms = 2400) =>
      Promise.race([p, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

    const nwsAlertsPromise = inConus
      ? fetchJsonWithTimeout(
          `https://api.weather.gov/alerts/active?point=${latitude.toFixed(4)},${longitude.toFixed(4)}`,
          4200,
          ac.signal
        )
      : Promise.resolve(null);

    const [rawForecast, rawAqi, rawEnsemble, dopplerTel, rawNws] = await Promise.all([
      fetchJsonWithTimeout(
        `https://api.open-meteo.com/v1/forecast?${forecastParams.toString()}`,
        6000,
        ac.signal
      ),
      fetchJsonWithTimeout(
        `https://air-quality-api.open-meteo.com/v1/air-quality?${aqiParams.toString()}`,
        5000,
        ac.signal
      ),
      fetchJsonWithTimeout(
        `https://api.open-meteo.com/v1/forecast?${ensembleParams.toString()}`,
        6000,
        ac.signal
      ),
      raceTimeout(dopplerPromise, 2200),
      nwsAlertsPromise,
    ]);

    if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;

    if (!rawForecast || !rawForecast.current) {
      throw new Error("Forecast unavailable");
    }

    const mergedDoppler = dopplerTel || dopplerRadarMap.telemetry || null;
    if (mergedDoppler) dopplerRadarMap.telemetry = mergedDoppler;

    const rawNwsFeatures = Array.isArray(rawNws?.features) ? rawNws.features : [];
    const parsedWeather = parseWeatherData(
      rawForecast,
      rawAqi,
      rawEnsemble,
      mergedDoppler,
      null,
      rawNwsFeatures
    );
    state.weather = parsedWeather;
    bootWeatherLoaded = true;

    const cacheRecord = {
      fetchedAt: Date.now(),
      weather: parsedWeather,
      dopplerTel: mergedDoppler,
      lightningData: null,
    };
    weatherResponseCache.set(cacheKey, cacheRecord);
    if (weatherResponseCache.size > 24) {
      const oldestKey = weatherResponseCache.keys().next().value;
      weatherResponseCache.delete(oldestKey);
    }

    renderDashboard();
    dopplerRadarMap.renderTelemetryStrip(mergedDoppler);

    lightningPromise.then((lData) => {
      if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;
      if (lData) {
        cacheRecord.lightningData = lData;
        dopplerRadarMap.renderLightningStrikes(lData);
      }
    });

    dopplerPromise
      .then((lateDoppler) => {
        if (seqId !== weatherLoadSeqId || ac.signal.aborted) return;
        if (lateDoppler && lateDoppler !== mergedDoppler) {
          dopplerRadarMap.telemetry = lateDoppler;
          dopplerRadarMap.renderTelemetryStrip(lateDoppler);
          cacheRecord.dopplerTel = lateDoppler;
          const refreshed = parseWeatherData(
            rawForecast,
            rawAqi,
            rawEnsemble,
            lateDoppler,
            null,
            rawNwsFeatures
          );
          cacheRecord.weather = refreshed;
          state.weather = refreshed;
          renderDashboard();
        }
        if (cacheRecord.lightningData) {
          dopplerRadarMap.renderLightningStrikes(cacheRecord.lightningData);
        }
      })
      .catch(() => {});
  } catch (err) {
    if (ac.signal.aborted || err?.name === "AbortError" || seqId !== weatherLoadSeqId) {
      return;
    }
    console.warn("Weather fetch error:", err);
    document.getElementById("last-updated").textContent = "Connection interrupted";
    playTilesAppearCascade("sky-clear");
  }
}

function parseWeatherData(
  raw,
  rawAqi,
  rawEnsemble,
  dopplerTel = null,
  zusWeather = null,
  rawNwsAlerts = null
) {
  const c = raw.current || {};
  const h = raw.hourly || {};
  const d = raw.daily || {};
  const m15 = raw.minutely_15 || {};
  const zCur = zusWeather?.current || null;
  const zHourly = Array.isArray(zusWeather?.hourly) ? zusWeather.hourly : [];

  const tzCtx = {
    ianaTimezone: zusWeather?.timezone ?? raw?.timezone ?? null,
    utcOffsetSeconds:
      zusWeather?.utcOffsetSeconds !== undefined && zusWeather?.utcOffsetSeconds !== null
        ? Number(zusWeather.utcOffsetSeconds)
        : raw?.utc_offset_seconds !== undefined && raw?.utc_offset_seconds !== null
        ? Number(raw.utc_offset_seconds)
        : null,
  };

  const nowMs = Date.now();
  const currentIso = String(c.time || "");
  const currentHourPrefix = currentIso.slice(0, 13);
  const current15Prefix = currentIso.slice(0, 15);
  const hasRawHourly = Array.isArray(h.time) && h.time.length > 0;

  let startHourIdx = 0;
  if (hasRawHourly) {
    const foundByIso = currentHourPrefix
      ? h.time.findIndex((t) => String(t).startsWith(currentHourPrefix))
      : -1;
    if (foundByIso >= 0) {
      startHourIdx = foundByIso;
    } else {
      const found = h.time.findIndex(
        (t) => (parseCityTimeToUtcMs(t, tzCtx) ?? 0) >= nowMs - 3600000
      );
      if (found >= 0) startHourIdx = found;
    }
  } else if (zHourly.length > 0) {
    const foundZ = zHourly.findIndex(
      (zh) => (parseCityTimeToUtcMs(zh.time, tzCtx) ?? 0) >= nowMs - 3600000
    );
    if (foundZ >= 0) startHourIdx = foundZ;
  }

  // Extract 60-minute precipitation curve from minutely_15 or Züs Nowcast blended with 1km Züs Doppler trajectory
  let startM15Idx = 0;
  if (Array.isArray(m15.time) && m15.time.length > 0) {
    const foundM15ByIso = current15Prefix
      ? m15.time.findIndex((t) => String(t) >= current15Prefix)
      : -1;
    if (foundM15ByIso >= 0) {
      startM15Idx = foundM15ByIso;
    } else {
      const foundM15 = m15.time.findIndex(
        (t) => (parseCityTimeToUtcMs(t, tzCtx) ?? 0) >= nowMs - 900000
      );
      if (foundM15 >= 0) startM15Idx = foundM15;
    }
  }

  const wmoFallbackRateMmHr = (wmo) => {
    const code = Number(wmo || 0);
    if (code === 96 || code === 99) return 6.2;
    if (code === 95) return 4.2;
    if (code === 82 || code === 65) return 5.8;
    if (code === 67 || code === 75 || code === 86) return 4.2;
    if (code === 63 || code === 81 || code === 73) return 2.4;
    if (code === 55 || code === 57 || code === 66) return 1.6;
    if (code === 61 || code === 80 || code === 71 || code === 85) return 1.1;
    if (code === 53) return 0.75;
    if (code === 51 || code === 56 || code === 77) return 0.42;
    return 0;
  };

  const zNowcastPts = Array.isArray(zusWeather?.nowcast?.points) ? zusWeather.nowcast.points : [];
  const raw15Rates =
    Array.isArray(m15.precipitation) && m15.precipitation.length > 0
      ? [0, 1, 2, 3, 4].map((q) =>
          Math.max(0, Number(m15.precipitation?.[startM15Idx + q] ?? 0) * 4)
        )
      : zNowcastPts.length >= 5
      ? [0, 1, 2, 3, 4].map((q) =>
          Math.max(0, Number(zNowcastPts[q]?.precipIntensityMmHr ?? 0))
        )
      : [0, 0, 0, 0, 0];

  let effective15Rates = raw15Rates;
  if (Math.max(...raw15Rates, 0) < 0.08 && !zNowcastPts.length) {
    const curWmo = Number(zCur?.observedWeatherCode ?? c.weather_code ?? 0);
    const hWmo0 = Number(zHourly[0]?.wmoCode ?? h.weather_code?.[startHourIdx] ?? curWmo);
    const hWmo1 = Number(zHourly[1]?.wmoCode ?? h.weather_code?.[startHourIdx + 1] ?? hWmo0);
    const pop0 = Number(zHourly[0]?.precipitationChance ?? h.precipitation_probability?.[startHourIdx] ?? 0);
    const pop1 = Number(zHourly[1]?.precipitationChance ?? h.precipitation_probability?.[startHourIdx + 1] ?? pop0);
    const hPrecip0 = Number(zHourly[0]?.precipMm ?? h.precipitation?.[startHourIdx] ?? 0);
    const hPrecip1 = Number(zHourly[1]?.precipMm ?? h.precipitation?.[startHourIdx + 1] ?? 0);

    const rStart = Math.max(
      raw15Rates[0] ?? 0,
      Number(zCur?.precipIntensityMmHr ?? zCur?.precipMm ?? c.precipitation ?? 0),
      curWmo >= 51 || hWmo0 >= 51 || pop0 >= 45 ? hPrecip0 : 0,
      curWmo >= 51 ? wmoFallbackRateMmHr(curWmo) : 0
    );
    const rEnd = Math.max(
      raw15Rates[4] ?? 0,
      hWmo1 >= 51 || pop1 >= 45 || hPrecip1 >= 0.15 ? hPrecip1 : 0,
      hWmo1 >= 51 && pop1 >= 45 ? wmoFallbackRateMmHr(hWmo1) : 0
    );

    if (rStart >= 0.08 && rEnd < 0.08) {
      effective15Rates = [rStart, rStart * 0.78, rStart * 0.42, 0.03, 0];
    } else if (rStart < 0.08 && rEnd >= 0.08) {
      effective15Rates = [0, 0.02, rEnd * 0.36, rEnd * 0.76, rEnd];
    } else if (rStart >= 0.08 && rEnd >= 0.08) {
      effective15Rates = [0, 1, 2, 3, 4].map((q) => {
        const f = q / 4;
        return Math.max(0, rStart * (1 - f) + rEnd * f);
      });
    }
  }

  const dopRates =
    dopplerTel && dopplerTel.inConusGrid && Array.isArray(dopplerTel.minuteRates60m)
      ? dopplerTel.minuteRates60m
      : [];
  const exact61Rates =
    dopplerTel &&
    dopplerTel.inConusGrid &&
    Array.isArray(dopplerTel.minuteByMinuteRates) &&
    dopplerTel.minuteByMinuteRates.length >= 61 &&
    (Math.max(...dopplerTel.minuteByMinuteRates, 0) >= 0.08 || Math.max(...effective15Rates, 0) < 0.08)
      ? dopplerTel.minuteByMinuteRates
      : null;

  // Build 13 5-minute trajectory steps (0..60m) blending 1km Züs Doppler with 15-min NWP model
  const fiveMinPoints = [];
  for (let s = 0; s <= 12; s++) {
    const seg15 = Math.min(3, Math.floor(s / 3));
    const frac15 = (s - seg15 * 3) / 3;
    const r0 = effective15Rates[seg15] ?? 0;
    const r1 = effective15Rates[seg15 + 1] ?? r0;
    const modelRate = Math.max(0, r0 * (1 - frac15) + r1 * frac15);
    if (dopRates.length >= 13) {
      const dopRate = Number(dopRates[s] ?? 0);
      fiveMinPoints.push(Math.max(dopRate, dopRate * 0.85 + modelRate * 0.15));
    } else {
      fiveMinPoints.push(modelRate);
    }
  }

  // Use 61 1-minute sub-pixel Doppler rates (0..60m) directly when available, else cosine-interpolate
  const minuteRates = [];
  for (let min = 0; min <= 60; min++) {
    if (exact61Rates) {
      minuteRates.push(Math.max(0, Number(exact61Rates[min] ?? 0)));
    } else {
      const seg = Math.min(11, Math.floor(min / 5));
      const frac = (min - seg * 5) / 5;
      const v0 = fiveMinPoints[seg] ?? 0;
      const v1 = fiveMinPoints[seg + 1] ?? v0;
      const mu = (1 - Math.cos(frac * Math.PI)) / 2;
      minuteRates.push(Math.max(0, v0 * (1 - mu) + v1 * mu));
    }
  }

  const eh = rawEnsemble?.hourly || {};
  const em15 = rawEnsemble?.minutely_15 || {};
  const modelKeys = ["best_match", "ecmwf_ifs025", "gfs_seamless", "icon_seamless"];

  let startEm15Idx = startM15Idx;
  if (Array.isArray(em15.time) && em15.time.length > 0) {
    const foundEm15ByIso = current15Prefix
      ? em15.time.findIndex((t) => String(t) >= current15Prefix)
      : -1;
    if (foundEm15ByIso >= 0) {
      startEm15Idx = foundEm15ByIso;
    } else {
      const foundEm15 = em15.time.findIndex(
        (t) => (parseCityTimeToUtcMs(t, tzCtx) ?? 0) >= nowMs - 900000
      );
      if (foundEm15 >= 0) startEm15Idx = foundEm15;
    }
  }

  const modelCheckpoints15m = {};
  for (const mk of modelKeys) {
    const arr15 = em15[`precipitation_${mk}`];
    const arrH = eh[`precipitation_${mk}`];
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const v15 = arr15?.[startEm15Idx + k];
      if (v15 !== null && v15 !== undefined && !Number.isNaN(Number(v15)) && Number(v15) > 0) {
        pts.push(Math.max(0, Number(v15) * 4));
      } else {
        const h0 = Number(arrH?.[startHourIdx] ?? effective15Rates[0] ?? 0);
        const h1 = Number(arrH?.[startHourIdx + 1] ?? h0);
        const f = k / 4;
        pts.push(Math.max(0, h0 * (1 - f) + h1 * f));
      }
    }
    modelCheckpoints15m[mk] = pts;
  }

  const dopErr60 =
    dopplerTel &&
    Array.isArray(dopplerTel.minuteIntensityErrors60m) &&
    dopplerTel.minuteIntensityErrors60m.length >= 61
      ? dopplerTel.minuteIntensityErrors60m.slice(0, 61).map((v) => Math.max(0, Number(v ?? 0)))
      : null;

  const dopTypes60 =
    dopplerTel &&
    Array.isArray(dopplerTel.minutePrecipTypes60m) &&
    dopplerTel.minutePrecipTypes60m.length >= 61
      ? dopplerTel.minutePrecipTypes60m.slice(0, 61).map((v) => String(v || "none").toLowerCase())
      : null;

  const minuteRatesMin = [];
  const minuteRatesMax = [];
  const curPop = Number(zHourly[0]?.precipitationChance ?? h.precipitation_probability?.[startHourIdx] ?? 0);
  const baseDrySpread = Math.min(0.85, 0.42 + (curPop / 100) * 0.45);

  for (let min = 0; min <= 60; min++) {
    const p = minuteRates[min] ?? 0;
    if (dopErr60) {
      const errVal = dopErr60[min] ?? 0;
      minuteRatesMin.push(Math.max(0, p - errVal));
      minuteRatesMax.push(Math.min(9.0, p + errVal));
      continue;
    }

    const seg15 = Math.min(3, Math.floor(min / 15));
    const frac15 = (min - seg15 * 15) / 15;
    const mu15 = (1 - Math.cos(frac15 * Math.PI)) / 2;

    const candidates = [p];
    if (rawEnsemble) {
      for (const mk of modelKeys) {
        const cp = modelCheckpoints15m[mk];
        if (cp) {
          const mRate = cp[seg15] * (1 - mu15) + cp[seg15 + 1] * mu15;
          if (!Number.isNaN(mRate)) candidates.push(Math.max(0, mRate));
        }
      }
    }

    if (Array.isArray(m15.precipitation) && m15.precipitation.length > 0) {
      const p15a = Number(m15.precipitation?.[startM15Idx + seg15] ?? 0) * 4;
      const p15b = Number(m15.precipitation?.[startM15Idx + seg15 + 1] ?? p15a / 4) * 4;
      candidates.push(Math.max(0, p15a * (1 - mu15) + p15b * mu15));
    }

    if (dopRates.length >= 13) {
      const seg5 = Math.min(11, Math.floor(min / 5));
      const frac5 = (min - seg5 * 5) / 5;
      const mu5 = (1 - Math.cos(frac5 * Math.PI)) / 2;
      const d0 = Number(dopRates[seg5] ?? 0);
      const d1 = Number(dopRates[seg5 + 1] ?? d0);
      candidates.push(Math.max(0, d0 * (1 - mu5) + d1 * mu5));
    }

    const rawMin = Math.max(0, Math.min(...candidates));
    const rawMax = Math.max(...candidates);
    const spread = rawMax - rawMin;

    const minFallback = p > 0.05 ? Math.max(0, p * 0.68 - 0.12) : 0;
    const maxFallback = p > 0.05 ? Math.max(p * 1.32 + 0.38, p + baseDrySpread) : (p > 0 ? baseDrySpread : 0);

    minuteRatesMin.push(
      spread > 0.08 ? Math.max(0, Math.min(p, rawMin)) : Math.min(rawMin, minFallback)
    );
    minuteRatesMax.push(
      Math.min(9.0, spread > 0.08 ? Math.max(p + 0.25, rawMax) : Math.max(rawMax, maxFallback))
    );
  }

  const extractModelVals = (fieldPrefix, hourIdx, scale = 1) => {
    const vals = [];
    for (const mk of modelKeys) {
      const v = eh[`${fieldPrefix}_${mk}`]?.[hourIdx];
      if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
        vals.push(Number(v) * scale);
      }
    }
    return vals;
  };

  const computeBounds = (primaryVal, modelVals, fallbackHalfSpread, clampMin = -Infinity, clampMax = Infinity) => {
    const p = Number(primaryVal ?? 0);
    if (modelVals.length >= 2) {
      const rawMin = Math.min(...modelVals);
      const rawMax = Math.max(...modelVals);
      return {
        min: Math.max(clampMin, Math.min(p, rawMin)),
        max: Math.min(clampMax, Math.max(p, rawMax)),
      };
    }
    return {
      min: Math.max(clampMin, p - fallbackHalfSpread),
      max: Math.min(clampMax, p + fallbackHalfSpread),
    };
  };

  const zDailyEarly = Array.isArray(zusWeather?.daily) ? zusWeather.daily : [];
  const solarMap = {};
  const maxSolarDays = Math.max(d.time?.length || 0, zDailyEarly.length);
  for (let i = 0; i < maxSolarDays; i++) {
    const zd = i < zDailyEarly.length ? zDailyEarly[i] : null;
    const dKey = String(d.time?.[i] || zd?.date || "").slice(0, 10);
    if (!dKey) continue;
    const srParts = parseClockParts(zd?.sunrise ?? d.sunrise?.[i], tzCtx);
    const ssParts = parseClockParts(zd?.sunset ?? d.sunset?.[i], tzCtx);
    solarMap[dKey] = {
      rise: srParts ? srParts.frac : 6.25,
      set: ssParts ? ssParts.frac : 18.5,
    };
  }

  const getSolarStateFor = (dateKey, hourFrac, rawIsDay) => {
    const bounds = solarMap[dateKey] || { rise: 6.25, set: 18.5 };
    const isNightByClock = hourFrac < bounds.rise || hourFrac >= bounds.set;
    const isNight =
      rawIsDay !== undefined && rawIsDay !== null
        ? Number(rawIsDay) === 0
        : isNightByClock;
    const nearSunrise = Math.abs(hourFrac - bounds.rise) <= 0.75;
    const nearSunset = Math.abs(hourFrac - bounds.set) <= 0.75;
    const solarPhase =
      nearSunrise || nearSunset ? "twilight" : isNight ? "night" : "day";
    return { isNight, solarPhase, rise: bounds.rise, set: bounds.set };
  };

  const zusTempBiasOffset =
    zHourly.length > 0 &&
    zHourly[0]?.temperature !== undefined &&
    h.temperature_2m?.[startHourIdx] !== undefined
      ? Number(zHourly[0].temperature) - Number(h.temperature_2m[startHourIdx])
      : 0;

  const buildHourPoint = (idx, zh = null) => {
    const rawTimeStr = String(h.time?.[idx] || zh?.time || "");
    const epochMs = parseCityTimeToUtcMs(rawTimeStr, tzCtx) ?? Date.now();
    const cityParts = getCityClockParts(epochMs, tzCtx);
    const dateKey = cityParts.dateKey;
    const hourNum = cityParts.hour;
    const rawIsDay =
      h.is_day?.[idx] !== undefined && h.is_day?.[idx] !== null
        ? h.is_day[idx]
        : zh?.isDay !== undefined && zh?.isDay !== null
        ? zh.isDay
          ? 1
          : 0
        : null;
    const hourSolar = getSolarStateFor(dateKey, cityParts.hourFrac, rawIsDay);

    const rawAlignedTemp =
      h.temperature_2m?.[idx] !== undefined && h.temperature_2m?.[idx] !== null
        ? Number(h.temperature_2m[idx]) + zusTempBiasOffset
        : Number(c.temperature_2m ?? 0) + zusTempBiasOffset;
    const rawAlignedFeels =
      h.apparent_temperature?.[idx] !== undefined && h.apparent_temperature?.[idx] !== null
        ? Number(h.apparent_temperature[idx]) + zusTempBiasOffset
        : rawAlignedTemp;

    const temperature = Number(zh?.temperature ?? rawAlignedTemp);
    const feelsLike = Number(zh?.feelsLike ?? rawAlignedFeels);
    const wmoCode = Number(zh?.wmoCode ?? h.weather_code?.[idx] ?? 0);
    const precipProb = Number(zh?.precipitationChance ?? h.precipitation_probability?.[idx] ?? 0);
    const precipMm = Math.max(0, Number(zh?.precipMm ?? h.precipitation?.[idx] ?? 0));
    const windSpeed = Number(zh?.windSpeed ?? h.wind_speed_10m?.[idx] ?? 0);
    const windDirection = Number(
      zh?.windDirection ?? h.wind_direction_10m?.[idx] ?? c.wind_direction_10m ?? 245
    );
    const windGusts = Number(
      zh?.windGusts ?? h.wind_gusts_10m?.[idx] ?? Math.max(windSpeed * 1.3, windSpeed + 4)
    );
    const uvIndex = Math.max(0, Number(zh?.uvIndex ?? h.uv_index?.[idx] ?? 0));
    const dewPoint = Number(
      zh?.dewPoint ??
        (h.dew_point_2m?.[idx] !== undefined && h.dew_point_2m?.[idx] !== null
          ? Number(h.dew_point_2m[idx]) + zusTempBiasOffset
          : temperature - 4)
    );
    const humidity = Number(
      zh?.humidity ??
      h.relative_humidity_2m?.[idx] ??
      Math.max(10, Math.min(100, Math.round(100 - 5 * (temperature - dewPoint))))
    );
    const wetBulbC =
      zh?.wetBulbTemperature !== undefined && zh?.wetBulbTemperature !== null
        ? Number(zh.wetBulbTemperature)
        : calcWetBulbC(temperature, humidity);

    let precipType = zh?.precipType || null;
    if (!precipType) {
      if ([56, 57, 66, 67, 77].includes(wmoCode)) {
        precipType = "sleet";
      } else if (wetBulbC !== null && wetBulbC !== undefined) {
        if (wetBulbC <= -0.4) precipType = "snow";
        else if (wetBulbC <= 0.8) precipType = "sleet";
        else if ([71, 73, 75, 85, 86].includes(wmoCode) && temperature <= 2.0) precipType = "snow";
        else precipType = "rain";
      } else if ([71, 73, 75, 85, 86].includes(wmoCode)) {
        precipType = "snow";
      } else {
        precipType = "rain";
      }
    }

    let snowAccumulationCm =
      zh?.snowAccumulationCm !== undefined && zh?.snowAccumulationCm !== null
        ? Number(zh.snowAccumulationCm)
        : 0.0;
    if (
      (zh?.snowAccumulationCm === undefined || zh?.snowAccumulationCm === null) &&
      (precipType === "snow" || precipType === "sleet") &&
      precipMm > 0
    ) {
      const slr = calcSnowLiquidRatio(temperature, precipType);
      snowAccumulationCm = Math.round(((precipMm / 10.0) * slr) * 100) / 100;
    }

    let hourCondition = conditionFromWMO(wmoCode);
    if (
      precipType === "sleet" &&
      (precipProb >= 25 || precipMm > 0.1 || [56, 57, 66, 67, 77].includes(wmoCode))
    ) {
      hourCondition = SKY_CONDITIONS.sleet;
    }

    const cloudCover = Math.min(100, Math.max(0, Number(zh?.cloudCover ?? h.cloud_cover?.[idx] ?? 0)));
    const visibilityKm = Math.max(
      0.2,
      Number(zh?.visibilityKm ?? (h.visibility?.[idx] ?? 16000) / 1000)
    );
    const pressure = Number(
      zh?.pressure ?? h.pressure_msl?.[idx] ?? c.pressure_msl ?? 1013.25
    );

    const tempB = computeBounds(
      temperature,
      (zh ? [zh.tempMin, zh.tempMax] : extractModelVals("temperature_2m", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      1.1
    );
    const feelsB = computeBounds(
      feelsLike,
      (zh ? [zh.feelsMin, zh.feelsMax] : extractModelVals("apparent_temperature", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      1.3
    );
    const popB = computeBounds(
      precipProb,
      (zh
        ? [zh.precipProbMin, zh.precipProbMax]
        : extractModelVals("precipitation_probability", idx)
      ).filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v))),
      12,
      0,
      100
    );
    const prMmB = computeBounds(
      precipMm,
      (zh ? [zh.precipMmMin, zh.precipMmMax] : extractModelVals("precipitation", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      precipMm > 0.05 ? Math.max(0.25, precipMm * 0.35) : 0,
      0
    );
    const windB = computeBounds(
      windSpeed,
      (zh ? [zh.windMin, zh.windMax] : extractModelVals("wind_speed_10m", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      Math.max(2.5, windSpeed * 0.18),
      0
    );
    const gustB = computeBounds(
      windGusts,
      (zh ? [zh.gustMin, zh.gustMax] : extractModelVals("wind_gusts_10m", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      Math.max(3.8, windGusts * 0.2),
      0
    );
    const uvB = computeBounds(
      uvIndex,
      (zh ? [zh.uvMin, zh.uvMax] : extractModelVals("uv_index", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      uvIndex > 0.2 ? Math.max(0.4, uvIndex * 0.16) : 0.0,
      0,
      16
    );
    const dewB = computeBounds(
      dewPoint,
      (zh ? [zh.dewMin, zh.dewMax] : extractModelVals("dew_point_2m", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      1.0
    );
    const cloudB = computeBounds(
      cloudCover,
      (zh ? [zh.cloudMin, zh.cloudMax] : extractModelVals("cloud_cover", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      10,
      0,
      100
    );
    const visB = computeBounds(
      visibilityKm,
      (zh ? [zh.visMin, zh.visMax] : extractModelVals("visibility", idx, 0.001)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      Math.max(1.2, visibilityKm * 0.14),
      0.1,
      40
    );
    const pressB = computeBounds(
      pressure,
      (zh ? [zh.pressMin, zh.pressMax] : extractModelVals("pressure_msl", idx)).filter(
        (v) => v !== null && v !== undefined && !Number.isNaN(Number(v))
      ),
      1.2,
      940,
      1060
    );

    return {
      time: new Date(epochMs),
      epochMs,
      dateKey,
      hourNum,
      isNight: hourSolar.isNight,
      solarPhase: hourSolar.solarPhase,
      wmoCode,
      condition: hourCondition,
      temperature,
      tempMin: tempB.min,
      tempMax: tempB.max,
      feelsLike,
      feelsMin: feelsB.min,
      feelsMax: feelsB.max,
      precipProb,
      precipProbMin: popB.min,
      precipProbMax: popB.max,
      precipMm,
      precipMmMin: prMmB.min,
      precipMmMax: prMmB.max,
      precipType,
      snowAccumulationCm,
      humidity,
      wetBulbC,
      windSpeed,
      windDirection,
      windMin: windB.min,
      windMax: windB.max,
      windGusts,
      gustMin: gustB.min,
      gustMax: gustB.max,
      uvIndex,
      uvMin: uvB.min,
      uvMax: uvB.max,
      dewPoint,
      dewMin: dewB.min,
      dewMax: dewB.max,
      cloudCover,
      cloudMin: cloudB.min,
      cloudMax: cloudB.max,
      visibilityKm,
      visMin: visB.min,
      visMax: visB.max,
      pressure,
      pressMin: pressB.min,
      pressMax: pressB.max,
      capeJkg: Number(zh?.capeJkg ?? h.cape?.[idx] ?? 0),
    };
  };

  // Build full 10-day hourly dataset (all 240 hours) + forward 10-day stream starting at current hour
  const allHourly = [];
  const totalHourLen = hasRawHourly ? h.time.length : zHourly.length;
  for (let idx = 0; idx < totalHourLen; idx++) {
    const zh = hasRawHourly
      ? idx - startHourIdx >= 0 && idx - startHourIdx < zHourly.length
        ? zHourly[idx - startHourIdx]
        : null
      : zHourly[idx] || null;
    allHourly.push(buildHourPoint(idx, zh));
  }

  const hourly = allHourly.slice(startHourIdx);
  const currentHourPt = hourly[0] || null;
  const currentTemp = Number(
    zCur?.temperature ?? currentHourPt?.temperature ?? c.temperature_2m ?? 0
  );

  // 10-Day Forecast
  const zDaily = Array.isArray(zusWeather?.daily) ? zusWeather.daily : [];
  const zDailyByDate = new Map();
  for (const zdItem of zDaily) {
    const zk = String(zdItem?.date || "").slice(0, 10);
    if (zk && !zDailyByDate.has(zk)) {
      zDailyByDate.set(zk, zdItem);
    }
  }
  const daily = [];
  const dayLen = Math.min(Math.max(d.time?.length || 0, zDaily.length), 10);
  for (let i = 0; i < dayLen; i++) {
    const fallbackZd = i < zDaily.length && !zDaily[i]?.date ? zDaily[i] : null;
    const dayKey = String(d.time?.[i] || zDaily[i]?.date || "").slice(0, 10);
    const zd = zDailyByDate.get(dayKey) || fallbackZd;
    const calHours = allHourly.filter((pt) => pt.dateKey === dayKey);
    let dayHours =
      i === 0
        ? calHours.length >= 6
          ? calHours
          : hourly.slice(0, 24)
        : calHours;
    if (!dayHours.length) {
      dayHours = allHourly.slice(i * 24, (i + 1) * 24);
    }

    let snowAccumulationCm =
      zd?.snowAccumulationCm !== undefined && zd?.snowAccumulationCm !== null
        ? Number(zd.snowAccumulationCm)
        : dayHours.reduce((sum, pt) => sum + (pt.snowAccumulationCm || 0), 0);
    snowAccumulationCm = Math.round(snowAccumulationCm * 10) / 10;

    let precipType = zd?.precipType || null;
    if (!precipType) {
      const sleetHours = dayHours.filter(
        (pt) => pt.precipType === "sleet" && (pt.precipMm > 0.1 || pt.precipProb >= 25)
      );
      const snowHours = dayHours.filter(
        (pt) => pt.precipType === "snow" && (pt.precipMm > 0.1 || pt.precipProb >= 25)
      );
      if (sleetHours.length > snowHours.length && sleetHours.length > 0) {
        precipType = "sleet";
      } else if (snowHours.length > 0) {
        precipType = "snow";
      } else {
        precipType = "rain";
      }
    }

    let dayWmo = Number(zd?.wmoCode ?? d.weather_code?.[i] ?? 0);
    const rawDayPop = Number(zd?.precipitationChance ?? d.precipitation_probability_max?.[i] ?? 0);
    const sliceMaxPop = calHours.length
      ? Math.max(...calHours.map((pt) => Number(pt.precipProb ?? 0)))
      : 0;
    const dayPop = Math.max(rawDayPop, sliceMaxPop);
    const dayPsum = Number(zd?.precipSumMm ?? d.precipitation_sum?.[i] ?? 0);

    if ((i >= 1 && dayPop < 25) || (i === 0 && dayPop < 20 && snowAccumulationCm < 0.25)) {
      snowAccumulationCm = 0;
    }
    if (i >= 1 && dayPop < 30 && dayWmo >= 51) {
      dayWmo = 2;
    }

    let dayCondition = conditionFromWMO(dayWmo);
    if (
      precipType === "sleet" &&
      (dayPop >= 25 || dayPsum > 0.1 || [56, 57, 66, 67, 77].includes(dayWmo))
    ) {
      dayCondition = SKY_CONDITIONS.sleet;
    } else if (
      precipType === "snow" &&
      [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(dayWmo) &&
      snowAccumulationCm >= 0.25
    ) {
      dayCondition = SKY_CONDITIONS.sleet;
    }

    const rawDayMin = Number(zd?.minTemperature ?? d.temperature_2m_min?.[i] ?? 0);
    const rawDayMax = Number(zd?.maxTemperature ?? d.temperature_2m_max?.[i] ?? 0);
    const calTemps = calHours.map((pt) => pt.temperature).filter((v) => Number.isFinite(v));
    let reconciledMin = calTemps.length ? Math.min(rawDayMin, ...calTemps) : rawDayMin;
    let reconciledMax = calTemps.length ? Math.max(rawDayMax, ...calTemps) : rawDayMax;
    if (i === 0 && Number.isFinite(currentTemp)) {
      reconciledMin = Math.min(reconciledMin, currentTemp);
      reconciledMax = Math.max(reconciledMax, currentTemp);
    }

    const dkMatch = dayKey.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const dayUtcNoon = dkMatch
      ? new Date(Date.UTC(Number(dkMatch[1]), Number(dkMatch[2]) - 1, Number(dkMatch[3]), 12, 0, 0))
      : new Date();

    const remainingTodayHours =
      i === 0 ? hourly.filter((pt) => pt.dateKey === dayKey) : [];
    const remainingSnowAccumulationCm =
      i === 0 && snowAccumulationCm > 0 && remainingTodayHours.length > 0
        ? Math.round(
            Math.min(
              snowAccumulationCm,
              remainingTodayHours.reduce((sum, pt) => sum + (pt.snowAccumulationCm || 0), 0)
            ) * 100
          ) / 100
        : undefined;
    const remainingPrecipMm =
      i === 0 && dayPsum > 0 && remainingTodayHours.length > 0
        ? Math.round(
            Math.min(
              dayPsum,
              remainingTodayHours.reduce((sum, pt) => sum + (pt.precipMm || 0), 0)
            ) * 100
          ) / 100
        : undefined;

    daily.push({
      date: dayUtcNoon,
      dateKey: dayKey,
      wmoCode: dayWmo,
      condition: dayCondition,
      tempMin: reconciledMin,
      tempMax: reconciledMax,
      precipProb: dayPop,
      precipSumMm: dayPsum,
      precipType,
      snowAccumulationCm,
      remainingSnowAccumulationCm,
      remainingPrecipMm,
      snowToLiquidRatio: Number(zd?.snowToLiquidRatio ?? 10),
      uvMax: Number(zd?.uvIndexMax ?? d.uv_index_max?.[i] ?? 5),
      windMax: Number(zd?.windSpeedMax ?? d.wind_speed_10m_max?.[i] ?? 10),
      windDir: Number(zd?.windDirectionDominant ?? d.wind_direction_10m_dominant?.[i] ?? 180),
      sunrise: zd?.sunrise ?? d.sunrise?.[i] ?? null,
      sunset: zd?.sunset ?? d.sunset?.[i] ?? null,
      hours: dayHours,
    });
  }

  // Parse Multi-Model Ensemble
  const eIdx = Math.min(startHourIdx, 23);
  const zWeights = Array.isArray(zusWeather?.modelWeights) ? zusWeather.modelWeights : [];
  const modelMetaMap = {
    HRRR: {
      name: "NOAA HRRR 3km",
      tag: "High-Res CONUS",
      rawTemp: eh.temperature_2m_best_match?.[eIdx],
      rawPop: eh.precipitation_probability_best_match?.[eIdx],
      rawWind: eh.wind_speed_10m_best_match?.[eIdx],
    },
    ECMWF: {
      name: "ECMWF IFS 0.25°",
      tag: "European Global",
      rawTemp: eh.temperature_2m_ecmwf_ifs025?.[eIdx],
      rawPop: eh.precipitation_probability_ecmwf_ifs025?.[eIdx],
      rawWind: eh.wind_speed_10m_ecmwf_ifs025?.[eIdx],
    },
    GFS: {
      name: "NOAA GFS",
      tag: "US Global",
      rawTemp: eh.temperature_2m_gfs_seamless?.[eIdx],
      rawPop: eh.precipitation_probability_gfs_seamless?.[eIdx],
      rawWind: eh.wind_speed_10m_gfs_seamless?.[eIdx],
    },
    ICON: {
      name: "DWD ICON",
      tag: "German Global",
      rawTemp: eh.temperature_2m_icon_seamless?.[eIdx],
      rawPop: eh.precipitation_probability_icon_seamless?.[eIdx],
      rawWind: eh.wind_speed_10m_icon_seamless?.[eIdx],
    },
    GEM: {
      name: "CMC GEM",
      tag: "Canadian Global",
      rawTemp: null,
      rawPop: null,
      rawWind: null,
    },
  };

  let rawEnsembleModels;
  if (zWeights.length > 0) {
    rawEnsembleModels = zWeights.map((mw) => {
      const meta = modelMetaMap[mw.modelName] || {
        name: mw.modelName,
        tag: "Forecast Model",
        rawTemp: null,
        rawPop: null,
        rawWind: null,
      };
      const diurnalBias = Number(mw.diurnalBiasNowCelsius ?? mw.biasCelsius ?? 0);
      const fallbackTemp =
        meta.rawTemp !== null && meta.rawTemp !== undefined
          ? Number(meta.rawTemp) - diurnalBias
          : Number(zCur?.temperature ?? zHourly[0]?.temperature ?? c.temperature_2m ?? 0);
      const modelTemp =
        mw.currentTempCelsius !== null && mw.currentTempCelsius !== undefined
          ? Number(mw.currentTempCelsius)
          : fallbackTemp;
      const modelPop =
        mw.currentPrecipProb !== null && mw.currentPrecipProb !== undefined
          ? Number(mw.currentPrecipProb)
          : Number(meta.rawPop ?? zHourly[0]?.precipitationChance ?? 0);
      const modelWind =
        mw.currentWindKmh !== null && mw.currentWindKmh !== undefined
          ? Number(mw.currentWindKmh)
          : Number(meta.rawWind ?? zCur?.windSpeed ?? 0);
      return {
        modelId: mw.modelName,
        name: meta.name,
        tag: `${Math.round(Number(mw.weight ?? 0.25) * 100)}% Model Weight`,
        temp: modelTemp,
        precip: 0,
        precipProb: modelPop,
        wind: modelWind,
        rlsWeight: Number(mw.weight ?? 0.25),
        weightShort: Number(mw.weightShort ?? mw.weight ?? 0.25),
        weightMed: Number(mw.weightMed ?? mw.weight ?? 0.25),
        weightExt: Number(mw.weightExt ?? mw.weight ?? 0.25),
        accuracyPercent: Number(mw.accuracyPercent ?? 94),
        maeCelsius: Number(mw.maeCelsius ?? 0.8),
        biasCelsius: Number(mw.biasCelsius ?? 0),
        diurnalBiasNowCelsius: diurnalBias,
        samplesVerified: Number(mw.samplesVerified ?? 1),
      };
    });
  } else {
    rawEnsembleModels = [
      {
        name: "HRRR / Best Match",
        tag: "High-Res",
        temp: eh.temperature_2m_best_match?.[eIdx] ?? c.temperature_2m,
        precip: eh.precipitation_best_match?.[eIdx] ?? c.precipitation ?? 0,
        precipProb:
          eh.precipitation_probability_best_match?.[eIdx] ??
          h.precipitation_probability?.[startHourIdx] ??
          0,
        wind: eh.wind_speed_10m_best_match?.[eIdx] ?? c.wind_speed_10m ?? 0,
      },
      {
        name: "ECMWF IFS 0.25°",
        tag: "European",
        temp: eh.temperature_2m_ecmwf_ifs025?.[eIdx] ?? c.temperature_2m,
        precip: eh.precipitation_ecmwf_ifs025?.[eIdx] ?? c.precipitation ?? 0,
        precipProb:
          eh.precipitation_probability_ecmwf_ifs025?.[eIdx] ??
          h.precipitation_probability?.[startHourIdx] ??
          0,
        wind: eh.wind_speed_10m_ecmwf_ifs025?.[eIdx] ?? c.wind_speed_10m ?? 0,
      },
      {
        name: "NOAA GFS",
        tag: "US Global",
        temp: eh.temperature_2m_gfs_seamless?.[eIdx] ?? c.temperature_2m,
        precip: eh.precipitation_gfs_seamless?.[eIdx] ?? c.precipitation ?? 0,
        precipProb:
          eh.precipitation_probability_gfs_seamless?.[eIdx] ??
          h.precipitation_probability?.[startHourIdx] ??
          0,
        wind: eh.wind_speed_10m_gfs_seamless?.[eIdx] ?? c.wind_speed_10m ?? 0,
      },
      {
        name: "DWD ICON",
        tag: "German Global",
        temp: eh.temperature_2m_icon_seamless?.[eIdx] ?? c.temperature_2m,
        precip: eh.precipitation_icon_seamless?.[eIdx] ?? c.precipitation ?? 0,
        precipProb:
          eh.precipitation_probability_icon_seamless?.[eIdx] ??
          h.precipitation_probability?.[startHourIdx] ??
          0,
        wind: eh.wind_speed_10m_icon_seamless?.[eIdx] ?? c.wind_speed_10m ?? 0,
      },
    ];
  }

  const validTemps = rawEnsembleModels
    .map((m) => m.temp)
    .filter((t) => t !== null && t !== undefined && !Number.isNaN(t));
  const consensusRefTempC = Number(
    zHourly[0]?.temperature ??
      zCur?.temperature ??
      (validTemps.length > 0
        ? validTemps.reduce((acc, v) => acc + v, 0) / validTemps.length
        : c.temperature_2m ?? 0)
  );
  const meanPop =
    rawEnsembleModels.reduce((acc, m) => acc + Number(m.precipProb ?? 0), 0) /
    Math.max(1, rawEnsembleModels.length);

  const ensembleModels = rawEnsembleModels.map((m) => {
    const deltaC = Number(m.temp ?? consensusRefTempC) - consensusRefTempC;
    const popDiff = Math.abs(Number(m.precipProb ?? 0) - meanPop);
    const alignmentPct =
      m.accuracyPercent !== undefined
        ? Math.max(74, Math.min(100, Math.round(m.accuracyPercent)))
        : Math.max(
            74,
            Math.min(100, Math.round(100 - Math.abs(deltaC) * 6.2 - popDiff * 0.14))
          );
    return {
      ...m,
      deltaC,
      alignmentPct,
    };
  });

  const spreadC =
    validTemps.length > 1
      ? Math.max(...validTemps) - Math.min(...validTemps)
      : 0.4;
  const confidencePct =
    zCur?.consensusScore ?? Math.max(82, Math.min(99, Math.round(100 - spreadC * 4.5)));

  let effectiveWmo = Number(
    zCur?.observedWeatherCode ?? zHourly[0]?.wmoCode ?? c.weather_code ?? 0
  );
  if (effectiveWmo < 51 && minuteRates[0] >= 0.35) {
    effectiveWmo = minuteRates[0] >= 4.0 ? 65 : minuteRates[0] >= 0.8 ? 61 : 51;
  }

  const curEpochMs =
    parseCityTimeToUtcMs(c.time || h.time?.[startHourIdx] || zCur?.timestamp || Date.now(), tzCtx) ??
    Date.now();
  const curParts = getCityClockParts(curEpochMs, tzCtx);
  const curDateKey = curParts.dateKey || daily[0]?.dateKey || "";
  const curHourFrac = curParts.hourFrac;
  const curRawIsDay =
    c.is_day !== undefined && c.is_day !== null
      ? c.is_day
      : zCur?.isDay !== undefined && zCur?.isDay !== null
      ? zCur.isDay
        ? 1
        : 0
      : h.is_day?.[startHourIdx];
  const currentSolar = getSolarStateFor(curDateKey, curHourFrac, curRawIsDay);

  const currentUv = Number(
    zCur?.uvIndex ??
      currentHourPt?.uvIndex ??
      c.uv_index ??
      h.uv_index?.[startHourIdx] ??
      0
  );
  const currentVisKm = Number(
    zCur?.visibility ??
      currentHourPt?.visibilityKm ??
      (c.visibility !== undefined && c.visibility !== null
        ? c.visibility / 1000
        : null) ??
      (h.visibility?.[startHourIdx] ?? 10000) / 1000
  );

  const currentFeelsLike = Number(
    zCur?.feelsLike ?? currentHourPt?.feelsLike ?? c.apparent_temperature ?? currentTemp
  );
  const currentHumidity = Number(
    zCur?.humidity ?? currentHourPt?.humidity ?? c.relative_humidity_2m ?? 50
  );
  const currentDewPoint = Number(
    zCur?.dewPoint ??
      currentHourPt?.dewPoint ??
      c.dew_point_2m ??
      h.dew_point_2m?.[startHourIdx] ??
      currentTemp - (100 - currentHumidity) / 5
  );
  const currentWetBulb =
    zCur?.wetBulbTemperature !== undefined && zCur?.wetBulbTemperature !== null
      ? Number(zCur.wetBulbTemperature)
      : calcWetBulbC(currentTemp, currentHumidity);

  let currentPrecipType = zCur?.precipType ?? currentHourPt?.precipType ?? null;
  if (!currentPrecipType) {
    if ([56, 57, 66, 67, 77].includes(effectiveWmo)) {
      currentPrecipType = "sleet";
    } else if (currentWetBulb !== null && currentWetBulb !== undefined) {
      if (currentWetBulb <= -0.4) currentPrecipType = "snow";
      else if (currentWetBulb <= 0.8) currentPrecipType = "sleet";
      else if ([71, 73, 75, 85, 86].includes(effectiveWmo) && currentTemp <= 2.0) currentPrecipType = "snow";
      else currentPrecipType = "rain";
    } else if ([71, 73, 75, 85, 86].includes(effectiveWmo)) {
      currentPrecipType = "snow";
    } else {
      currentPrecipType = "rain";
    }
  }

  let currentCond = conditionFromWMO(effectiveWmo);
  const currentPop = Number(
    zHourly[0]?.precipitationChance ??
    h.precipitation_probability?.[startHourIdx] ??
    (minuteRates[0] > 0.05 ? 80 : 0)
  );
  const currentPrecipMm = Number(
    zHourly[0]?.precipMm ?? h.precipitation?.[startHourIdx] ?? minuteRates[0]
  );
  if (
    currentPrecipType === "sleet" &&
    (currentPop >= 25 || currentPrecipMm > 0.1 || [56, 57, 66, 67, 77].includes(effectiveWmo))
  ) {
    currentCond = SKY_CONDITIONS.sleet;
  }

  const currentPressure = Number(
    zCur?.airPressure ??
      currentHourPt?.pressure ??
      c.pressure_msl ??
      c.surface_pressure ??
      1013
  );
  const currentWindSpeed = Number(
    zCur?.windSpeed ?? currentHourPt?.windSpeed ?? c.wind_speed_10m ?? 0
  );
  const currentWindDir = Number(
    zCur?.windDirection ?? currentHourPt?.windDirection ?? c.wind_direction_10m ?? 0
  );
  const currentWindGusts = Number(
    zCur?.windGust ??
      currentHourPt?.windGusts ??
      c.wind_gusts_10m ??
      currentWindSpeed * 1.25
  );
  const currentCloudCover = Number(
    zCur?.cloudCover ?? currentHourPt?.cloudCover ?? c.cloud_cover ?? 0
  );

  if (hourly.length > 0) {
    hourly[0].temperature = currentTemp;
    hourly[0].tempMin = Math.min(hourly[0].tempMin ?? currentTemp, currentTemp);
    hourly[0].tempMax = Math.max(hourly[0].tempMax ?? currentTemp, currentTemp);
    hourly[0].feelsLike = currentFeelsLike;
    hourly[0].feelsMin = Math.min(hourly[0].feelsMin ?? currentFeelsLike, currentFeelsLike);
    hourly[0].feelsMax = Math.max(hourly[0].feelsMax ?? currentFeelsLike, currentFeelsLike);
    hourly[0].wmoCode = effectiveWmo;
    hourly[0].condition = currentCond;
    hourly[0].isNight = currentSolar.isNight;
    hourly[0].solarPhase = currentSolar.solarPhase;
    hourly[0].cloudCover = currentCloudCover;
    hourly[0].humidity = currentHumidity;
    hourly[0].dewPoint = currentDewPoint;
    hourly[0].wetBulbC = currentWetBulb;
    hourly[0].precipType = currentPrecipType;
    hourly[0].windSpeed = currentWindSpeed;
    hourly[0].windGusts = currentWindGusts;
    hourly[0].windDirection = currentWindDir;
    hourly[0].pressure = currentPressure;
    hourly[0].visibilityKm = currentVisKm;
    hourly[0].uvIndex = currentUv;
    if (effectiveWmo >= 51) {
      hourly[0].precipProb = Math.max(hourly[0].precipProb, 80);
    }
  }

  const alerts = normalizeWeatherAlerts(
    Array.isArray(zusWeather?.alerts) && zusWeather.alerts.length
      ? zusWeather.alerts
      : Array.isArray(rawNwsAlerts)
      ? rawNwsAlerts
      : []
  );

  return {
    elevation: zCur?.elevationMeters ?? raw.elevation ?? 0,
    temperature: currentTemp,
    feelsLike: currentFeelsLike,
    humidity: currentHumidity,
    dewPoint: currentDewPoint,
    wetBulbC: currentWetBulb,
    precipType: currentPrecipType,
    condition: currentCond,
    pressure: currentPressure,
    windSpeed: currentWindSpeed,
    windDirection: currentWindDir,
    windGusts: currentWindGusts,
    cloudCover: currentCloudCover,
    wmoCode: effectiveWmo,
    isNight: currentSolar.isNight,
    solarPhase: currentSolar.solarPhase,
    localHourFrac: curHourFrac,
    ianaTimezone: tzCtx.ianaTimezone,
    utcOffsetSeconds: tzCtx.utcOffsetSeconds,
    tempMax: daily[0]
      ? daily[0].tempMax
      : Math.max(Number(zCur?.tempMax ?? currentTemp), currentTemp),
    tempMin: daily[0]
      ? daily[0].tempMin
      : Math.min(Number(zCur?.tempMin ?? currentTemp), currentTemp),
    uvIndex: currentUv,
    uvMaxToday: Math.max(Number(daily[0]?.uvMax ?? currentUv), currentUv),
    sunrise: daily[0]?.sunrise ?? null,
    sunset: daily[0]?.sunset ?? null,
    visibilityKm: currentVisKm,
    cape: Number(zCur?.capeJkg ?? currentHourPt?.capeJkg ?? c.cape ?? h.cape?.[startHourIdx] ?? 0),
    liftedIndex: Number(zCur?.liftedIndex ?? 2.0),
    usAqi: Number(zCur?.usAqi ?? rawAqi?.current?.us_aqi ?? 28),
    pm25: Number(zCur?.pm25 ?? rawAqi?.current?.pm2_5 ?? 6.2),
    ozone: zCur?.ozone ?? rawAqi?.current?.ozone ?? null,
    localStationName: zCur?.localStationName ?? null,
    localStationWx: zCur?.localStationWx ?? null,
    dominantModel: zCur?.dominantModel ?? null,
    moon: zusWeather?.moon ?? null,
    nearbyStations: Array.isArray(zusWeather?.nearbyStations) ? zusWeather.nearbyStations : [],
    alerts,
    nowcastSummary: zusWeather?.nowcast?.summaryText ?? zCur?.nowcastSummary ?? null,
    minuteRates,
    minuteRatesMin,
    minuteRatesMax,
    minuteIntensityErrors60m: dopErr60,
    minutePrecipTypes60m: dopTypes60,
    radarPrecipPhase: dopplerTel?.radarPrecipPhase ?? null,
    hourly,
    daily,
    ensembleModels,
    spreadC,
    confidencePct,
  };
}

/* Living 56-Sky Atmospheric Palette & Continuous Solar Elevation Engine */
const ZUS_SKY_ATMOSPHERE_PALETTES = {
  clear: {
    dawn: { stops: ["#172047", "#353268", "#7c4c72", "#c97867", "#3b2540"], glow: "#f4a27e", cloud: "#f7c3ae" },
    morningGolden: { stops: ["#1c4b8f", "#2f6db0", "#7ea1bf", "#dfb17b", "#344c6e"], glow: "#ffd994", cloud: "#ffe7bf" },
    day: { stops: ["#1652a8", "#2270cb", "#3489e0", "#2368b8", "#153f7a"], glow: "#7dd3fc", cloud: "#f8fafc" },
    eveningGolden: { stops: ["#1a3d7a", "#2e5791", "#8f6468", "#d98744", "#4d3238"], glow: "#ffae42", cloud: "#ffd194" },
    sunset: { stops: ["#141e4a", "#322962", "#82395d", "#d65e46", "#2b1b38"], glow: "#ff6b4a", cloud: "#ff9e82" },
    dusk: { stops: ["#0c1636", "#162452", "#263269", "#4a3860", "#0e152e"], glow: "#8166a8", cloud: "#94a3b8" },
    night: { stops: ["#050a18", "#0a142c", "#102042", "#0b1630", "#040812"], glow: "#3b5998", cloud: "#7e91ad" },
  },
  partlyCloudy: {
    dawn: { stops: ["#1c254a", "#3c3b69", "#825674", "#be7c6e", "#342740"], glow: "#f0a486", cloud: "#f6bfa8" },
    morningGolden: { stops: ["#23528c", "#3c71a8", "#839eb8", "#d4ae82", "#354b68"], glow: "#f8d59b", cloud: "#ffe3b8" },
    day: { stops: ["#1f5aa3", "#3578c0", "#4f91cf", "#346ea8", "#1d4575"], glow: "#bae6fd", cloud: "#f1f5f9" },
    eveningGolden: { stops: ["#1e3e73", "#3a5785", "#91686b", "#cf844c", "#453139"], glow: "#ffb052", cloud: "#ffd194" },
    sunset: { stops: ["#19214a", "#3a3063", "#874162", "#c7614c", "#291c36"], glow: "#ff7654", cloud: "#ff9e80" },
    dusk: { stops: ["#101938", "#1d2a52", "#2f3a66", "#4a3d5e", "#10172e"], glow: "#7b6c9e", cloud: "#94a3b8" },
    night: { stops: ["#080e1f", "#101b36", "#17274a", "#101c36", "#060a16"], glow: "#475569", cloud: "#8296b0" },
  },
  overcast: {
    dawn: { stops: ["#252c40", "#383d54", "#564d60", "#785f66", "#262433"], glow: "#b88882", cloud: "#9e8c96" },
    morningGolden: { stops: ["#344761", "#485d78", "#6a7587", "#9c8a7c", "#374254"], glow: "#d1b394", cloud: "#c9beb2" },
    day: { stops: ["#334661", "#445a78", "#566d8c", "#405470", "#26344a"], glow: "#94a3b8", cloud: "#cbd5e1" },
    eveningGolden: { stops: ["#2b3c57", "#424f69", "#6e5e63", "#9e755a", "#352e38"], glow: "#d49563", cloud: "#cfb19b" },
    sunset: { stops: ["#222840", "#373652", "#5e4456", "#855352", "#251e2e"], glow: "#b86d63", cloud: "#a8858a" },
    dusk: { stops: ["#182036", "#242e47", "#323c57", "#3a3c54", "#131929"], glow: "#64748b", cloud: "#7c8ba1" },
    night: { stops: ["#0c1221", "#141e33", "#1c2842", "#131c30", "#080c17"], glow: "#334155", cloud: "#64748b" },
  },
  fog: {
    dawn: { stops: ["#2b3347", "#474c61", "#6e6473", "#997f7c", "#342f3d"], glow: "#d4a99a", cloud: "#d9c5c0" },
    morningGolden: { stops: ["#3c546e", "#566f87", "#83919c", "#bfa88e", "#46525e"], glow: "#ebd0a7", cloud: "#ece0cc" },
    day: { stops: ["#3e546b", "#556d85", "#70889e", "#61798f", "#35485c"], glow: "#cbd5e1", cloud: "#e2e8f0" },
    eveningGolden: { stops: ["#364861", "#545f75", "#877570", "#ba8f68", "#42383d"], glow: "#e6aa70", cloud: "#ebd0b2" },
    sunset: { stops: ["#282f47", "#45425c", "#735663", "#9c6b63", "#302636"], glow: "#cf8678", cloud: "#d9b4ad" },
    dusk: { stops: ["#1d273b", "#2c3852", "#3f4c66", "#495066", "#182030"], glow: "#8092ab", cloud: "#a5b4c7" },
    night: { stops: ["#101829", "#19243b", "#23314d", "#1b273d", "#0b101c"], glow: "#4c6180", cloud: "#7f92ad" },
  },
  rain: {
    dawn: { stops: ["#1c273d", "#2b3954", "#404761", "#5c5263", "#1c2233"], glow: "#8f7b8a", cloud: "#828799" },
    morningGolden: { stops: ["#243b57", "#344f6e", "#4c657d", "#75757a", "#263547"], glow: "#a89d8e", cloud: "#9ea8b5" },
    day: { stops: ["#1f3654", "#2c496e", "#3a5b82", "#284363", "#16263b"], glow: "#7dd3fc", cloud: "#9db3cc" },
    eveningGolden: { stops: ["#20334f", "#314563", "#525263", "#7a6359", "#252938"], glow: "#b38668", cloud: "#a39590" },
    sunset: { stops: ["#1a233d", "#2a3252", "#473d57", "#694952", "#1b1d30"], glow: "#99666b", cloud: "#8f7d85" },
    dusk: { stops: ["#121c33", "#1c2a47", "#263657", "#2b3754", "#0e1629"], glow: "#526587", cloud: "#64748b" },
    night: { stops: ["#091121", "#101d36", "#162745", "#0f1b30", "#060b14"], glow: "#334a70", cloud: "#4b5c75" },
  },
  heavyRain: {
    dawn: { stops: ["#141c30", "#202b45", "#2e3854", "#3f3d54", "#131829"], glow: "#686480", cloud: "#677087" },
    morningGolden: { stops: ["#192a42", "#243a57", "#354c66", "#4f5a69", "#1a2638"], glow: "#7e8b99", cloud: "#77879c" },
    day: { stops: ["#162740", "#213757", "#2c476b", "#1e334f", "#101c2e"], glow: "#6089b5", cloud: "#7890ad" },
    eveningGolden: { stops: ["#17253d", "#24344f", "#3b4257", "#594e52", "#1a2030"], glow: "#8a7066", cloud: "#7d777d" },
    sunset: { stops: ["#131b33", "#1f2642", "#35314d", "#4d3b4a", "#141729"], glow: "#785763", cloud: "#6e6373" },
    dusk: { stops: ["#0d1529", "#15203b", "#1e2b4a", "#212b45", "#0a1020"], glow: "#435375", cloud: "#51607a" },
    night: { stops: ["#060b17", "#0c1529", "#111e38", "#0b1426", "#04070f"], glow: "#263859", cloud: "#3b4963" },
  },
  thunderstorm: {
    dawn: { stops: ["#131730", "#1e2145", "#2f2952", "#473454", "#111326"], glow: "#7a5482", cloud: "#665d7d" },
    morningGolden: { stops: ["#161f38", "#222e4d", "#333d5c", "#524f5e", "#151c2e"], glow: "#8a7c78", cloud: "#72748a" },
    day: { stops: ["#151c38", "#20294f", "#2b3663", "#1d2547", "#0e1226"], glow: "#6378b5", cloud: "#6d7799" },
    eveningGolden: { stops: ["#151b36", "#24274a", "#423552", "#66494c", "#18182b"], glow: "#a36b58", cloud: "#7f6e78" },
    sunset: { stops: ["#121530", "#211e45", "#3e294f", "#5e384b", "#121226"], glow: "#964f63", cloud: "#735c70" },
    dusk: { stops: ["#0c0f26", "#15193b", "#20234d", "#26244a", "#090b1c"], glow: "#524d85", cloud: "#4f5278" },
    night: { stops: ["#060817", "#0d102b", "#14183b", "#0d1029", "#04050e"], glow: "#3c4480", cloud: "#3a3f63" },
  },
  snow: {
    dawn: { stops: ["#232f4f", "#3c496e", "#65698c", "#9c8696", "#2b324a"], glow: "#d9b2c0", cloud: "#d2cad6" },
    morningGolden: { stops: ["#2e4e78", "#486c96", "#7a96b8", "#c4b8ad", "#384e69"], glow: "#f0dfc8", cloud: "#e6e2dc" },
    day: { stops: ["#2d4d73", "#436991", "#5f87b0", "#50759c", "#29425e"], glow: "#dbeafe", cloud: "#e2edf8" },
    eveningGolden: { stops: ["#264066", "#415980", "#7c758a", "#ba907c", "#353c52"], glow: "#ebb594", cloud: "#e0cfc7" },
    sunset: { stops: ["#1f294d", "#3a3d69", "#6e5678", "#a36f79", "#262942"], glow: "#d98c96", cloud: "#d4bec7" },
    dusk: { stops: ["#162240", "#24355c", "#364a75", "#425278", "#152038"], glow: "#8099c4", cloud: "#9db0cc" },
    night: { stops: ["#0c162b", "#152442", "#1f3359", "#172745", "#081020"], glow: "#5a78a8", cloud: "#7c93b5" },
  },
};

function skyClamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function skyHexToRgb(hex) {
  const clean = String(hex || "#050a18").replace("#", "");
  const num = parseInt(clean, 16) || 0;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpHexColor(hexA, hexB, t) {
  const f = skyClamp(t, 0, 1);
  const a = skyHexToRgb(hexA);
  const b = skyHexToRgb(hexB);
  const toHex = (n) => skyClamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(a[0] + (b[0] - a[0]) * f)}${toHex(a[1] + (b[1] - a[1]) * f)}${toHex(a[2] + (b[2] - a[2]) * f)}`;
}

function hexWithAlpha(hex, alpha) {
  const [r, g, b] = skyHexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${skyClamp(alpha, 0, 1).toFixed(3)})`;
}

function mapWeatherToAtmosphereId(w) {
  if (!w) return "clear";
  const wmo = Number(w.wmoCode ?? 0);
  const cloudPct = Number(w.cloudCover ?? 20);
  const rates = Array.isArray(w.minuteRates) ? w.minuteRates : [];
  const peak5m = rates.length ? Math.max(...rates.slice(0, 5).map((r) => Number(r) || 0)) : 0;
  const peak15m = rates.length ? Math.max(...rates.slice(0, 15).map((r) => Number(r) || 0)) : 0;
  if ([95, 96, 99].includes(wmo)) return "thunderstorm";
  if ([65, 82].includes(wmo) || peak15m >= 4.0) return "heavyRain";
  if ([71, 73, 75, 77, 85, 86].includes(wmo)) return "snow";
  if ([51, 53, 55, 56, 57, 61, 63, 66, 67, 80, 81].includes(wmo) || peak5m >= 0.08) return "rain";
  if ([45, 48].includes(wmo)) return "fog";
  if (wmo === 3 || cloudPct >= 82) return "overcast";
  if (wmo === 1 || wmo === 2 || cloudPct >= 25) return "partlyCloudy";
  return "clear";
}

function computeSolarElevationFromSunTimes(nowMinutes, sunriseMinutes = 405, sunsetMinutes = 1095) {
  const rise = skyClamp(sunriseMinutes, 120, 660);
  const set = skyClamp(sunsetMinutes, rise + 180, 1380);
  const noonMin = (rise + set) * 0.5;
  const halfSpanRad = skyClamp(((set - noonMin) / 720) * Math.PI, 0.25, Math.PI * 0.9);
  const B = 0.72;
  const A = -B * Math.cos(halfSpanRad);
  const hourAngleRad = ((nowMinutes - noonMin) / 720) * Math.PI;
  const sinAlt = skyClamp(A + B * Math.cos(hourAngleRad), -1, 1);
  const elevationDeg = (Math.asin(sinAlt) * 180) / Math.PI;
  return { elevationDeg, isPM: nowMinutes >= noonMin };
}

function resolveContinuousSolarPhase(nowMinutes, sunriseMinutes = 405, sunsetMinutes = 1095) {
  const { elevationDeg, isPM } = computeSolarElevationFromSunTimes(nowMinutes, sunriseMinutes, sunsetMinutes);
  let fromPhase;
  let toPhase;
  let weight;

  if (!isPM) {
    if (elevationDeg <= -14) {
      fromPhase = "night"; toPhase = "night"; weight = 0;
    } else if (elevationDeg < -6) {
      fromPhase = "night"; toPhase = "dawn";
      weight = (elevationDeg - -14) / 8;
    } else if (elevationDeg < 3) {
      fromPhase = "dawn"; toPhase = "morningGolden";
      weight = (elevationDeg - -6) / 9;
    } else if (elevationDeg < 14) {
      fromPhase = "morningGolden"; toPhase = "day";
      weight = (elevationDeg - 3) / 11;
    } else {
      fromPhase = "day"; toPhase = "day"; weight = 0;
    }
  } else {
    if (elevationDeg >= 14) {
      fromPhase = "day"; toPhase = "day"; weight = 0;
    } else if (elevationDeg > 6) {
      fromPhase = "day"; toPhase = "eveningGolden";
      weight = (14 - elevationDeg) / 8;
    } else if (elevationDeg > -1) {
      fromPhase = "eveningGolden"; toPhase = "sunset";
      weight = (6 - elevationDeg) / 7;
    } else if (elevationDeg > -7) {
      fromPhase = "sunset"; toPhase = "dusk";
      weight = (-1 - elevationDeg) / 6;
    } else if (elevationDeg > -14) {
      fromPhase = "dusk"; toPhase = "night";
      weight = (-7 - elevationDeg) / 7;
    } else {
      fromPhase = "night"; toPhase = "night"; weight = 0;
    }
  }

  const clampedWeight = skyClamp(weight, 0, 1);
  const dominantPhase = clampedWeight >= 0.5 ? toPhase : fromPhase;
  const rawStarFactor = isPM
    ? skyClamp((-1.5 - elevationDeg) / 10.5, 0, 1)
    : skyClamp((-3.5 - elevationDeg) / 8.5, 0, 1);
  const rawSunFactor = elevationDeg > -2.5 ? skyClamp((elevationDeg + 2.5) / 10, 0, 1) : 0;

  return {
    elevationDeg,
    isPM,
    fromPhase,
    toPhase,
    weight: clampedWeight,
    dominantPhase,
    rawStarFactor,
    rawSunFactor,
  };
}

function resolveSkyAppearance(input) {
  const solar = resolveContinuousSolarPhase(input.nowMinutes, input.sunriseMinutes, input.sunsetMinutes);
  const atmPal = ZUS_SKY_ATMOSPHERE_PALETTES[input.atmosphere] || ZUS_SKY_ATMOSPHERE_PALETTES.clear;
  const palA = atmPal[solar.fromPhase] || atmPal.day;
  const palB = atmPal[solar.toPhase] || atmPal.day;

  const stops = [0, 1, 2, 3, 4].map((idx) => lerpHexColor(palA.stops[idx], palB.stops[idx], solar.weight));
  const glow = lerpHexColor(palA.glow, palB.glow, solar.weight);
  const cloud = lerpHexColor(palA.cloud, palB.cloud, solar.weight);

  const isActiveRain =
    input.atmosphere === "rain" ||
    input.atmosphere === "heavyRain" ||
    input.atmosphere === "thunderstorm";
  const isHeavy = input.atmosphere === "heavyRain" || input.atmosphere === "thunderstorm";
  const isSnow = input.atmosphere === "snow";
  const isFog = input.atmosphere === "fog";
  const hasLightning = input.atmosphere === "thunderstorm";

  const rawCloud = input.cloudCoverPct ?? 20;
  const effectiveCloud = Math.max(rawCloud, isActiveRain ? 82 : isFog ? 85 : isSnow ? 78 : 0);
  const cloudAtten = skyClamp(1 - effectiveCloud / 85, 0, 1);
  const starOpacity = solar.rawStarFactor * cloudAtten * (isActiveRain || isFog || isSnow ? 0 : 1);

  let sunAtten = skyClamp(1 - effectiveCloud / 115, 0.12, 1);
  if (isActiveRain || isFog) sunAtten *= 0.2;
  const sunRayOpacity = solar.rawSunFactor * sunAtten;

  const usAqi = input.usAqi ?? 30;
  const hazeOpacity = usAqi > 100 ? skyClamp((usAqi - 100) / 180, 0, 0.5) : 0;
  const windMph = (input.windSpeedKmh ?? 12) * 0.621371;
  const rainAngleDeg = skyClamp(windMph * 0.45, 4, 34);

  const shadowColor = lerpHexColor(stops[0], stops[4], 0.55);
  const midColor = lerpHexColor(cloud, stops[1], 0.35);
  const rimColor = hasLightning
    ? lerpHexColor(glow, "#e0e7ff", 0.45)
    : lerpHexColor(glow, "#fff7eb", solar.elevationDeg > 2 ? 0.55 : 0.28);

  return {
    atmosphere: input.atmosphere,
    stops,
    glow,
    cloud,
    shadowColor,
    midColor,
    rimColor,
    solar,
    effectiveCloud,
    starOpacity,
    sunRayOpacity,
    hazeOpacity,
    rainAngleDeg,
    windMph,
    isActiveRain,
    isHeavy,
    isSnow,
    isFog,
    hasLightning,
  };
}

function resolveSkyAppearanceForWeather(w) {
  const nowParts = getCityClockParts(Date.now());
  const nowMinutes = Number.isFinite(nowParts?.hourFrac)
    ? nowParts.hourFrac * 60
    : (w?.localHourFrac ?? 12) * 60;
  const srParts = w?.sunrise ? parseClockParts(w.sunrise) : null;
  const ssParts = w?.sunset ? parseClockParts(w.sunset) : null;
  const sunriseMinutes = srParts ? srParts.frac * 60 : 405;
  const sunsetMinutes = ssParts ? ssParts.frac * 60 : 1095;
  const atmosphere = mapWeatherToAtmosphereId(w);
  return resolveSkyAppearance({
    nowMinutes,
    sunriseMinutes,
    sunsetMinutes,
    atmosphere,
    cloudCoverPct: w?.cloudCover ?? 20,
    windSpeedKmh: w?.windSpeed ?? 12,
    usAqi: w?.usAqi ?? 30,
  });
}

function resolveAppearanceFromMode(mode, solarElevationDeg) {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  if (mode === "system") {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }
  return solarElevationDeg >= -1.5 ? "light" : "dark";
}

function createSkySeededRng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function subdivideBoltSegment(x1, y1, x2, y2, disp, depth, maxDepth, rng, outPts) {
  if (depth >= maxDepth) {
    outPts.push([x2, y2]);
    return;
  }
  const mx = (x1 + x2) * 0.5 + (rng() - 0.5) * disp;
  const my = (y1 + y2) * 0.5 + (rng() - 0.5) * disp * 0.36;
  subdivideBoltSegment(x1, y1, mx, my, disp * 0.52, depth + 1, maxDepth, rng, outPts);
  subdivideBoltSegment(mx, my, x2, y2, disp * 0.52, depth + 1, maxDepth, rng, outPts);
}

function clampBoltPoints(pts, viewW, viewH) {
  const minX = 14;
  const maxX = Math.max(minX + 1, viewW - 14);
  const minY = 10;
  const maxY = Math.max(minY + 1, viewH * 0.72);
  return pts.map(([x, y]) => [skyClamp(x, minX, maxX), skyClamp(y, minY, maxY)]);
}

function generateFractalBolt(seed, viewW = 1200, viewH = 852) {
  const rng = createSkySeededRng(seed);
  const startX = viewW * (0.22 + rng() * 0.56);
  const startY = viewH * (0.06 + rng() * 0.07);
  const endX = skyClamp(startX + (rng() - 0.5) * viewW * 0.34, viewW * 0.16, viewW * 0.84);
  const endY = viewH * (0.5 + rng() * 0.14);

  const rawMain = [[startX, startY]];
  subdivideBoltSegment(startX, startY, endX, endY, Math.min(viewW, 560) * 0.18, 0, 5, rng, rawMain);
  const mainPts = clampBoltPoints(rawMain, viewW, viewH);

  const trunkTopPts = mainPts.slice(0, 5);
  const trunkMainPts = mainPts.slice(4);
  const forkPolylines = [];
  const twigPolylines = [];
  const knots = [];

  const total = mainPts.length - 1;
  const branchCount = 6 + Math.floor(rng() * 2);
  const scale = Math.min(Math.max(viewW, 393) / 393, Math.max(viewH, 852) / 852, 1.5);
  for (let b = 0; b < branchCount; b++) {
    const idx = Math.floor(skyClamp(0.14 + (b / branchCount) * 0.66 + (rng() - 0.5) * 0.08, 0.1, 0.86) * total);
    const origin = mainPts[idx];
    const side = rng() > 0.5 ? 1 : -1;
    const angle = side * (0.32 + rng() * 0.42);
    const length = (68 + rng() * 96) * scale;
    const fx2 = origin[0] + Math.sin(angle) * length;
    const fy2 = origin[1] + Math.cos(angle) * length * 0.9;
    knots.push({ x: origin[0], y: origin[1], r: (3.5 + (1 - idx / total) * 4.2) * scale });

    const rawFork = [origin];
    subdivideBoltSegment(origin[0], origin[1], fx2, fy2, 24 * scale, 0, 3, rng, rawFork);
    const forkPts = clampBoltPoints(rawFork, viewW, viewH);
    forkPolylines.push(forkPts);

    if (rng() > 0.35 && forkPts.length > 4) {
      const tIdx = 2 + Math.floor(rng() * (forkPts.length - 4));
      const tOrigin = forkPts[tIdx];
      const tSide = rng() > 0.5 ? 1 : -1;
      const tAngle = angle + tSide * (0.28 + rng() * 0.34);
      const tLen = (30 + rng() * 44) * scale;
      const tx2 = tOrigin[0] + Math.sin(tAngle) * tLen;
      const ty2 = tOrigin[1] + Math.cos(tAngle) * tLen;
      const rawTwig = [tOrigin];
      subdivideBoltSegment(tOrigin[0], tOrigin[1], tx2, ty2, 12 * scale, 0, 2, rng, rawTwig);
      twigPolylines.push(clampBoltPoints(rawTwig, viewW, viewH));
    }
  }

  return {
    originX: startX,
    originY: startY,
    trunkTopPts,
    trunkMainPts,
    forkPolylines,
    twigPolylines,
    knots,
  };
}

function applyLivingSkyTheme(w = state.weather, forcedSkyClass = null, forcedPhase = null) {
  const rootEl = document.documentElement;
  const activeSky =
    forcedSkyClass ||
    (w ? (w.wmoCode >= 95 ? "sky-storm" : [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(w.wmoCode) ? "sky-rain" : [3, 45, 48].includes(w.wmoCode) ? "sky-overcast" : "sky-clear") : "sky-clear");

  const sky = resolveSkyAppearanceForWeather(w);
  state.skyAppearance = sky;

  const dominant = sky.solar.dominantPhase;
  const activePhase =
    forcedPhase && ["day", "twilight", "night"].includes(forcedPhase)
      ? forcedPhase
      : dominant === "night"
      ? "night"
      : dominant === "day" || dominant === "morningGolden" || dominant === "eveningGolden"
      ? "day"
      : "twilight";

  const skyClasses = [
    "sky-clear",
    "sky-overcast",
    "sky-rain",
    "sky-storm",
    "sky-phase-day",
    "sky-phase-twilight",
    "sky-phase-night",
  ];
  document.body.classList.remove("is-loading", ...skyClasses);
  rootEl.classList.remove("is-loading", ...skyClasses);
  document.body.classList.add(activeSky, `sky-phase-${activePhase}`);
  rootEl.classList.add(activeSky, `sky-phase-${activePhase}`);

  const appMode = state.settings?.appearanceMode || "solar";
  const resolvedAppearance = resolveAppearanceFromMode(appMode, sky.solar.elevationDeg);
  rootEl.dataset.appearance = resolvedAppearance;
  document.body.dataset.appearance = resolvedAppearance;

  sky.stops.forEach((hex, idx) => {
    rootEl.style.setProperty(`--sky-stop-${idx}`, hex);
  });
  rootEl.style.setProperty("--sky-bg-top", sky.stops[0]);
  rootEl.style.setProperty("--sky-bg-mid", sky.stops[2]);
  rootEl.style.setProperty("--sky-bg-bottom", sky.stops[4]);

  const elNorm = Math.max(0, Math.min(1, (sky.solar.elevationDeg + 10) / 46));
  const sunXPct = `${Math.round((sky.solar.isPM ? 56 + (1 - elNorm) * 24 : 44 - (1 - elNorm) * 24))}%`;
  const sunYPct = `${Math.round(Math.max(18, Math.min(78, 76 - elNorm * 44)))}%`;
  const glowAlpha =
    sky.solar.elevationDeg > -9
      ? Math.max(0.14, Math.min(0.54, 0.54 - Math.abs(sky.solar.elevationDeg - 3) * 0.012))
      : 0.12;
  const glow0 = hexWithAlpha(sky.glow, glowAlpha);
  const glowMid = hexWithAlpha(sky.glow, glowAlpha * 0.35);

  rootEl.style.setProperty("--sky-sun-x", sunXPct);
  rootEl.style.setProperty("--sky-sun-y", sunYPct);
  rootEl.style.setProperty("--sky-glow-0", glow0);
  rootEl.style.setProperty("--sky-glow-mid", glowMid);

  const topHex = sky.stops[0];
  rootEl.style.backgroundColor = topHex;
  document.body.style.backgroundColor = topHex;

  try {
    localStorage.setItem(
      "zus_sky_theme",
      JSON.stringify({
        sky: activeSky,
        phase: activePhase,
        hex: topHex,
        stops: sky.stops,
        appearance: resolvedAppearance,
        sunX: sunXPct,
        sunY: sunYPct,
        glow0,
        glowMid,
      })
    );
  } catch (_) {}

  const themeMeta =
    document.getElementById("theme-color-meta") ||
    document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    const prevHex = themeMeta.getAttribute("content");
    themeMeta.setAttribute("content", topHex);
    if (prevHex !== topHex && themeMeta.parentNode) {
      const freshMeta = themeMeta.cloneNode(true);
      freshMeta.setAttribute("content", topHex);
      themeMeta.parentNode.replaceChild(freshMeta, themeMeta);
    }
  }
}

let skyRefreshTimerId = null;

function playTilesAppearCascade(skyClass, solarPhase = "day") {
  const wasLoading = document.body.classList.contains("is-loading");
  applyLivingSkyTheme(state.weather, skyClass, solarPhase);

  if (!skyRefreshTimerId) {
    skyRefreshTimerId = setInterval(() => {
      if (state.weather && !document.hidden) {
        applyLivingSkyTheme(state.weather);
      }
    }, 60000);
  }

  if (wasLoading) {
    document.body.classList.add("tiles-entering");
    setTimeout(() => {
      if (dopplerRadarMap.map) dopplerRadarMap.map.invalidateSize({ pan: false, animate: false });
      if (state.weather?.minuteRates) {
        renderNextHourNowcast(
          state.weather.minuteRates,
          state.weather.hourly?.[0],
          state.weather.minuteRatesMin,
          state.weather.minuteRatesMax,
          state.weather.minutePrecipTypes60m,
          state.weather.minuteIntensityErrors60m
        );
      }
    }, 80);
    setTimeout(() => {
      if (dopplerRadarMap.map) dopplerRadarMap.map.invalidateSize({ pan: false, animate: false });
    }, 380);
    setTimeout(() => {
      document.body.classList.remove("tiles-entering");
    }, 1050);
  }
}

/* Render Liquid Glass Weather Dashboard */
function renderDashboard() {
  const w = state.weather;
  if (!w) return;

  const cond = w.condition || conditionFromWMO(w.wmoCode);

  // Hero Card
  document.getElementById(
    "confidence-badge-text"
  ).textContent = `${w.confidencePct}% Agreement`;
  document.getElementById("hero-icon-container").innerHTML = getWeatherSVG(
    cond.icon,
    Boolean(w.isNight)
  );
  document.getElementById("hero-temp").textContent = formatTemp(w.temperature);
  document.getElementById("hero-condition").textContent = cond.label;
  document.getElementById("hero-feels-like").textContent = `Feels like ${formatTemp(
    w.feelsLike
  )}`;
  document.getElementById("hero-high-low").innerHTML = `High ${formatTemp(
    w.tempMax
  )} &bull; Low ${formatTemp(w.tempMin)}`;

  const proActive = isProUserActive();
  const activeLayout = state.settings?.nowcastLayout;
  const topRowIds =
    proActive && Array.isArray(activeLayout?.topRow) && activeLayout.topRow.length === 4
      ? activeLayout.topRow
      : ["wind", "aqi", "humidex", "uv"];

  syncHeroPinButton();

  // Hero 4-Column Micro Strip (Supports Classic & Pro Custom Slots)
  const microStripEl = document.getElementById("hero-micro-strip");
  if (microStripEl) {
    if (proActive && activeLayout?.topRow && JSON.stringify(topRowIds) !== JSON.stringify(["wind", "aqi", "humidex", "uv"])) {
      microStripEl.innerHTML = "";
      topRowIds.forEach((slotId) => {
        const s = computeTileSummary(slotId, w);
        const item = document.createElement("div");
        item.className = "micro-item liquid-glass interactive-tile";
        item.dataset.tile = s.tile;
        item.setAttribute("role", "button");
        item.setAttribute("tabindex", "0");
        item.innerHTML = `
          <span class="micro-label">${s.label}</span>
          <div class="micro-bottom-row">
            <span class="micro-val">${s.value}</span>
            <span class="detail-status-pill micro-status-pill ${s.pillClass}">${s.badge}</span>
          </div>`;
        item.addEventListener("click", () => openTileDetailModal(s.tile));
        item.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openTileDetailModal(s.tile);
          }
        });
        microStripEl.appendChild(item);
      });
    } else {
      const microWindLabelEl = document.getElementById("micro-wind-label");
      if (microWindLabelEl) {
        microWindLabelEl.innerHTML = `Wind <span class="micro-header-unit">&middot; ${getWindUnitLabel(true)}</span>`;
      }
      const microWindEl = document.getElementById("micro-wind");
      if (microWindEl) {
        microWindEl.textContent = computeTileSummary("wind", w).value;
      }
      const microWindBadgeEl = document.getElementById("micro-wind-badge");
      if (microWindBadgeEl) {
        microWindBadgeEl.textContent = compassDirection(w.windDirection);
        microWindBadgeEl.className = "detail-status-pill micro-status-pill pill-sky";
      }

      const aqiSummary = computeTileSummary("aqi", w);
      const microAqiEl = document.getElementById("micro-aqi");
      if (microAqiEl) microAqiEl.textContent = aqiSummary.value;
      const microAqiBadgeEl = document.getElementById("micro-aqi-badge");
      if (microAqiBadgeEl) {
        microAqiBadgeEl.textContent = aqiSummary.badge;
        microAqiBadgeEl.className = `detail-status-pill micro-status-pill ${aqiSummary.pillClass}`;
      }

      const comfortSummary = computeTileSummary("humidex", w);
      const microHumidexEl = document.getElementById("micro-humidex");
      if (microHumidexEl) microHumidexEl.textContent = comfortSummary.value;
      const microHumidexBadgeEl = document.getElementById("micro-humidex-badge");
      if (microHumidexBadgeEl) {
        microHumidexBadgeEl.textContent = comfortSummary.badge;
        microHumidexBadgeEl.className = `detail-status-pill micro-status-pill ${comfortSummary.pillClass}`;
      }

      const uvSummary = computeTileSummary("uv", w);
      const microUvEl = document.getElementById("micro-uv");
      if (microUvEl) microUvEl.textContent = uvSummary.value;
      const microUvBadgeEl = document.getElementById("micro-uv-badge");
      if (microUvBadgeEl) {
        microUvBadgeEl.textContent = uvSummary.badge;
        microUvBadgeEl.className = `detail-status-pill micro-status-pill ${uvSummary.pillClass}`;
      }
    }
  }

  const aqi = Math.round(w.usAqi ?? 28);

  // NWS Severe Weather Alerts Banner
  renderWeatherAlertsBanner(w.alerts);

  // Next-Hour Minute-by-Minute Nowcast
  renderNextHourNowcast(
    w.minuteRates,
    w.hourly[0],
    w.minuteRatesMin,
    w.minuteRatesMax,
    w.minutePrecipTypes60m,
    w.minuteIntensityErrors60m
  );

  // Refresh radar HUD clock in the newly loaded city timezone
  if (dopplerRadarMap.frames && dopplerRadarMap.frames.length) {
    dopplerRadarMap.setFrameIndex(dopplerRadarMap.currentIndex);
  }

  // 24-Hour & 10-Day Hourly Timeline
  renderHourlyTimeline(w.hourly);

  // Expandable 10-Day Forecast
  renderDailyForecast(w.daily);

  // 6 Atmospheric Telemetry Cards
  document.getElementById("detail-aqi").textContent = String(aqi);
  document.getElementById("aqi-dot").style.left = `${Math.min(
    100,
    Math.max(4, (aqi / 200) * 100)
  )}%`;
  const ozoneStr =
    w.ozone !== null && w.ozone !== undefined && w.ozone > 0
      ? ` · Ozone ${Math.round(w.ozone)} DU`
      : "";
  document.getElementById("detail-aqi-desc").textContent = `${aqiCategoryLabel(
    aqi
  )} (PM2.5: ${Number(w.pm25 || 0).toFixed(1)} µg/m³${ozoneStr})`;
  const aqiBadgeEl = document.getElementById("detail-aqi-badge");
  if (aqiBadgeEl) {
    aqiBadgeEl.textContent =
      aqi <= 50
        ? "Good"
        : aqi <= 100
        ? "Moderate"
        : aqi <= 150
        ? "Sensitive"
        : aqi <= 200
        ? "Unhealthy"
        : "Hazardous";
    aqiBadgeEl.className = `detail-status-pill ${
      aqi <= 50 ? "pill-emerald" : aqi <= 100 ? "pill-amber" : "pill-rose"
    }`;
  }

  const uv = Math.round(w.uvIndex * 10) / 10;
  document.getElementById("detail-uv").textContent = String(uv);
  document.getElementById("uv-dot").style.left = `${Math.min(100, (uv / 11) * 100)}%`;
  document.getElementById("detail-uv-advice").textContent = uvAdvice(uv);
  const uvBadgeEl = document.getElementById("detail-uv-badge");
  if (uvBadgeEl) {
    uvBadgeEl.textContent =
      uv < 3
        ? "Low"
        : uv < 6
        ? "Moderate"
        : uv < 8
        ? "High"
        : uv < 11
        ? "Very High"
        : "Extreme";
    uvBadgeEl.className = `detail-status-pill ${
      uv < 3 ? "pill-amber" : uv < 6 ? "pill-orange" : "pill-rose"
    }`;
  }

  document.getElementById("detail-wind").textContent = formatWind(w.windSpeed);
  const windDotEl = document.getElementById("wind-dot");
  if (windDotEl) {
    windDotEl.style.left = `${Math.min(100, Math.max(4, (w.windSpeed / 65) * 100))}%`;
  }
  document.getElementById("detail-wind-dir").textContent = `Gusts to ${formatWind(
    w.windGusts
  )}`;
  const windBadgeEl = document.getElementById("detail-wind-badge");
  if (windBadgeEl) {
    windBadgeEl.textContent = compassDirection(w.windDirection);
  }

  document.getElementById("detail-humidity").textContent = `${Math.round(w.humidity)}%`;
  const humDotEl = document.getElementById("humidity-dot");
  if (humDotEl) {
    humDotEl.style.left = `${Math.min(100, Math.max(4, w.humidity))}%`;
  }
  document.getElementById("detail-dewpoint").textContent = `Dew point ${formatTemp(
    w.dewPoint
  )}`;
  const humBadgeEl = document.getElementById("detail-humidity-badge");
  if (humBadgeEl) {
    humBadgeEl.textContent = muggyBadge(w.dewPoint);
  }

  const visVal = formatDistanceValue(w.visibilityKm);
  document.getElementById("detail-visibility").textContent = visVal;
  const visDotEl = document.getElementById("vis-dot");
  if (visDotEl) {
    visDotEl.style.left = `${Math.min(100, Math.max(4, (w.visibilityKm / 16) * 100))}%`;
  }
  document.getElementById("detail-clouds").textContent = `${Math.round(
    w.cloudCover
  )}% cloud cover`;
  const visBadgeEl = document.getElementById("detail-visibility-badge");
  if (visBadgeEl) {
    visBadgeEl.textContent =
      w.visibilityKm >= 14
        ? "Clear"
        : w.visibilityKm >= 7
        ? "Moderate"
        : w.visibilityKm >= 3
        ? "Hazy"
        : "Low";
  }

  if (w.sunrise && w.sunset) {
    const srParts = parseClockParts(w.sunrise);
    const ssParts = parseClockParts(w.sunset);
    const sr = srParts ? srParts.label : "--:--";
    const ss = ssParts ? ssParts.label : "--:--";
    const nowParts = getCityClockParts(Date.now());
    const nowLocalFrac = Number.isFinite(nowParts.hourFrac)
      ? nowParts.hourFrac
      : w.localHourFrac ?? 12;
    const isDayWindow = srParts && ssParts && nowLocalFrac >= srParts.frac && nowLocalFrac < ssParts.frac;
    const solarTitleEl = document.getElementById("detail-solar-title");
    if (solarTitleEl) solarTitleEl.textContent = isDayWindow ? "Sunset" : "Sunrise";
    document.getElementById("detail-sunrise").textContent = isDayWindow ? ss : sr;
    document.getElementById("detail-sunset").textContent = isDayWindow ? `Sunrise ${sr}` : `Sunset ${ss}`;
    const solarBadgeEl = document.getElementById("detail-solar-badge");
    if (solarBadgeEl) {
      const targetStr = isDayWindow ? ss : sr;
      const compact = targetStr.replace(/\s*AM$/i, "A").replace(/\s*PM$/i, "P");
      solarBadgeEl.textContent = isDayWindow ? `Set ${compact}` : `Rise ${compact}`;
    }

    const solarDotEl = document.getElementById("solar-dot");
    if (solarDotEl && srParts && ssParts) {
      const spanHrs = Math.max(0.25, ssParts.frac - srParts.frac);
      const pct = ((nowLocalFrac - srParts.frac) / spanHrs) * 100;
      solarDotEl.style.left = `${Math.min(96, Math.max(4, Number.isFinite(pct) ? pct : 50))}%`;
    }
  }

  // Render Dynamic Pro Telemetry Bento Tiles (when Pro Custom Preset/Tiles enabled)
  renderCustomBentoGridIfActive(w);

  // Multi-Model Ensemble Strip
  renderEnsembleComparison(w.ensembleModels, w.spreadC, w.confidencePct);

  document.getElementById("last-updated").textContent = `Updated ${formatCityTime(Date.now(), {
    hour: "numeric",
    minute: "2-digit",
  })}`;

  playTilesAppearCascade(cond.bodyClass, w.solarPhase);
}

function syncModalBodyOpenState(closingId = null) {
  const anyOpen = ["tile-detail-modal", "hour-detail-modal", "radar-detail-modal", "alert-detail-modal", "account-modal"].some(
    (id) => {
      if (id === closingId) return false;
      const el = document.getElementById(id);
      return el && !el.hidden && !el.hasAttribute("hidden");
    }
  );
  document.body.classList.toggle("modal-open", anyOpen);
}

function renderWeatherAlertsBanner(alerts) {
  const bannerEl = document.getElementById("weather-alerts-banner");
  if (!bannerEl) return;

  bannerEl.classList.remove("severity-extreme", "severity-severe", "severity-moderate", "severity-minor");
  if (!Array.isArray(alerts) || alerts.length === 0) {
    bannerEl.hidden = true;
    return;
  }

  const primary = alerts[0];
  const sevClass = alertSeverityClass(primary.severity);
  bannerEl.classList.add(sevClass);
  bannerEl.hidden = false;

  const sevBadgeEl = document.getElementById("alerts-banner-severity");
  if (sevBadgeEl) {
    sevBadgeEl.textContent = String(primary.severity || "Alert").toUpperCase();
  }
  const eventEl = document.getElementById("alerts-banner-event");
  if (eventEl) {
    eventEl.textContent = primary.event || "Weather Advisory";
  }
  const countEl = document.getElementById("alerts-banner-count");
  if (countEl) {
    if (alerts.length > 1) {
      countEl.textContent = `+${alerts.length - 1} more`;
      countEl.hidden = false;
    } else {
      countEl.hidden = true;
    }
  }
  const headlineEl = document.getElementById("alerts-banner-headline");
  if (headlineEl) {
    headlineEl.textContent =
      primary.headline || primary.areaDesc || "Tap for official advisory details.";
  }
  const expiresEl = document.getElementById("alerts-banner-expires");
  if (expiresEl) {
    const primaryEnd = primary.ends || primary.expires;
    expiresEl.textContent = primaryEnd
      ? `Until ${formatCityTime(primaryEnd, {
          weekday: "short",
          hour: "numeric",
          minute: "2-digit",
        })}`
      : primary.urgency || "";
  }
}

/* Winter Alert Snowfall Map — expected snowfall over the alert's own start/end window */
const alertSnow = { map: null, reqId: 0, view: "area", payload: null, alert: null };
const ALERT_SNOW_EVENT_RE = /winter|blizzard|snow|ice storm/i;

function formatAlertSnowIn(inches) {
  const v = Math.max(0, Number(inches) || 0);
  return formatSnowAccum(v * 2.54) || (state.useImperial ? '0"' : "0 cm");
}

function formatAlertSnowRange(lo, hi) {
  if (state.useImperial) {
    const a = Math.round(lo);
    const b = Math.round(hi);
    return a === b ? formatAlertSnowIn(hi) : `${a}–${b}"`;
  }
  const a = Math.round(lo * 2.54);
  const b = Math.round(hi * 2.54);
  return a === b ? formatAlertSnowIn(hi) : `${a}–${b} cm`;
}

function alertSnowTime(iso) {
  return formatCityTime(iso, { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(":00", "");
}

function teardownAlertSnowMap() {
  if (alertSnow.map) {
    alertSnow.map.remove();
    alertSnow.map = null;
  }
}

function pickAlertSnowEntry(payload, primary) {
  const list = payload?.alerts || [];
  if (!list.length) return null;
  const primaryEvent = (primary?.event || "").toLowerCase();
  return list.find((x) => (x.event || "").toLowerCase() === primaryEvent) || list[0];
}

const ALERT_SNOW_CONFIDENCE = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" };
const ALERT_SNOW_NOTES = {
  changeover: "Depends on when the rain changes to snow",
  spread: "Forecasts disagree on how much falls",
};
const ALERT_SNOW_CHARACTER = { wet: "wet, heavy snow", typical: "typical snow", powder: "light, fluffy snow" };

function findAlertSnowBandIndex(inches, legend) {
  let idx = -1;
  for (let i = 0; i < (legend || []).length; i++) {
    if (inches >= legend[i].minIn) idx = i;
    else break;
  }
  return idx;
}

function formatAlertSnowPct(p) {
  if (p < 5) return "<5%";
  if (p > 95) return ">95%";
  return `${p}%`;
}

function formatAlertLiquid(inches) {
  const v = Math.max(0, Number(inches) || 0);
  if (state.useImperial) return `${v < 0.1 ? v.toFixed(2) : v.toFixed(2).replace(/0$/, "")}"`;
  const mm = v * 25.4;
  return `${mm < 10 ? mm.toFixed(1) : Math.round(mm)} mm`;
}

function alertSnowLiquidHtml(liq) {
  if (!liq || !(liq.totalIn > 0)) return "";
  const rainPct = Math.round((liq.asRainMixIn / liq.totalIn) * 100);
  const snowPct = 100 - rainPct;
  const ratio = liq.snowRatio ? ` · about ${Math.round(liq.snowRatio)}:1` : "";
  const character = ALERT_SNOW_CHARACTER[liq.character] ? `, ${ALERT_SNOW_CHARACTER[liq.character]}` : "";
  return `
    <div class="alert-snow-sub">Water in this storm <b>${escapeHtml(formatAlertLiquid(liq.totalIn))}</b></div>
    <div class="alert-snow-liquid-bar" role="img" aria-label="${rainPct}% falls as rain or mix, ${snowPct}% as snow">
      ${liq.asRainMixIn > 0 ? `<i class="is-rain" style="width:${rainPct}%"></i>` : ""}
      ${liq.asSnowIn > 0 ? `<i class="is-snow" style="width:${snowPct}%"></i>` : ""}
    </div>
    <div class="alert-snow-liquid-legend">
      ${liq.asRainMixIn > 0 ? `<span><i class="is-rain"></i>Rain or mix ${escapeHtml(formatAlertLiquid(liq.asRainMixIn))}</span>` : ""}
      ${liq.asSnowIn > 0 ? `<span><i class="is-snow"></i>As snow ${escapeHtml(formatAlertLiquid(liq.asSnowIn))}${escapeHtml(ratio + character)}</span>` : ""}
    </div>`;
}

async function renderAlertSnowfall() {
  const card = document.getElementById("alert-snow-card");
  if (!card) return;
  const alerts = state.weather?.alerts || [];
  const winterPrimary = alerts.find((a) => ALERT_SNOW_EVENT_RE.test(a.event || ""));
  if (!winterPrimary || !state.location || typeof L === "undefined") {
    teardownAlertSnowMap();
    card.hidden = true;
    return;
  }

  const reqId = ++alertSnow.reqId;
  teardownAlertSnowMap();
  card.hidden = false;
  card.innerHTML = `
    <div class="alert-snow-head"><div><div class="alert-snow-kicker">❄ EXPECTED SNOWFALL</div>
    <div class="alert-snow-window">Loading snowfall forecast…</div></div></div>
    <div class="alert-snow-map alert-snow-map--loading"></div>`;

  const { latitude, longitude } = state.location;
  let payload = null;
  try {
    const resp = await fetch(
      `${ZUS_API_BASE}/snowfall/alerts?lat=${Number(latitude).toFixed(4)}&lon=${Number(longitude).toFixed(4)}`
    );
    payload = resp.ok ? await resp.json() : null;
  } catch {
    payload = null;
  }
  if (reqId !== alertSnow.reqId) return;
  const entry = pickAlertSnowEntry(payload, winterPrimary);
  if (!payload?.ready || !entry) {
    card.hidden = true;
    card.innerHTML = "";
    return;
  }
  alertSnow.payload = payload;
  alertSnow.alert = entry;
  alertSnow.view = "area";

  const w = entry.window;
  const started = Date.now() >= Date.parse(w.start);
  const windowLabel = started
    ? `Through ${alertSnowTime(w.end)} · warning end`
    : `${alertSnowTime(w.start)} → ${alertSnowTime(w.end)} · warning window`;

  const legendLabels = payload.legend.map((b, i) => {
    if (state.useImperial) return b.label;
    if (i === 0) return "T";
    const next = payload.legend[i + 1];
    const lo = Math.round(b.minIn * 2.54);
    return next ? `${lo}–${Math.round(next.minIn * 2.54)}` : `${lo}+`;
  });

  const city = state.location?.name || "your location";
  const p = entry.point;
  let youHtml = "";
  if (p && p.inArea) {
    const lowEnd = Math.min(p.lowIn, p.expectedIn);
    const highEnd = Math.max(p.highIn, p.expectedIn);
    const likelyLo = p.likelyLowIn ?? lowEnd;
    const likelyHi = p.likelyHighIn ?? highEnd;
    const max = Math.max(highEnd, 0.5);
    const pct = (v) => Math.min(100, Math.max(0, (v / max) * 100));
    const conf = ALERT_SNOW_CONFIDENCE[p.confidence];
    const note = ALERT_SNOW_NOTES[p.uncertaintyNote];
    const chances = (state.useImperial ? p.chancesIn : p.chancesCm) || [];
    const unit = state.useImperial ? '"' : " cm";
    const regionalIn =
      p.source === "zuscast" && typeof p.regionalExpectedIn === "number" && Number.isFinite(p.regionalExpectedIn)
        ? p.regionalExpectedIn
        : null;
    const localBandIdx = findAlertSnowBandIndex(p.expectedIn, payload.legend);
    const regionalBandIdx = regionalIn !== null ? findAlertSnowBandIndex(regionalIn, payload.legend) : -1;
    const mapDiff = regionalIn !== null ? Math.abs(regionalIn - p.expectedIn) : 0;
    const showMapDiff =
      regionalIn !== null && (mapDiff >= 0.5 || (mapDiff >= 0.3 && regionalBandIdx !== localBandIdx));
    const regionalBandColor = regionalBandIdx >= 0 ? payload.legend[regionalBandIdx]?.color : undefined;
    const rawBandLabel = regionalBandIdx >= 0 ? legendLabels[regionalBandIdx] : null;
    const regionalBandLabel = rawBandLabel
      ? `${rawBandLabel}${state.useImperial ? '"' : rawBandLabel === "T" ? "" : " cm"}`
      : null;
    const hasWarmMix = p.uncertaintyNote === "changeover" || Boolean(p.liquid && p.liquid.asRainMixIn >= 0.1);
    const mapDiffReason =
      regionalIn !== null && p.expectedIn < regionalIn
        ? hasWarmMix
          ? "Local forecast discounts warm rain/mix"
          : "Regional map runs higher than local forecast"
        : "Regional map runs lower than local forecast";
    youHtml = `
      <div class="alert-snow-you">
        <span class="alert-snow-big">${escapeHtml(formatAlertSnowIn(p.expectedIn))}</span>
        <span class="alert-snow-you-label">expected in ${escapeHtml(city)} by ${escapeHtml(alertSnowTime(w.end))}</span>
      </div>
      <div class="alert-snow-likely">
        <span>Likely <b>${escapeHtml(formatAlertSnowRange(likelyLo, likelyHi))}</b></span>
        ${conf ? `<span class="alert-snow-conf alert-snow-conf--${escapeHtml(p.confidence)}">${conf}</span>` : ""}
      </div>
      ${note ? `<div class="alert-snow-note">${note}</div>` : ""}
      ${
        showMapDiff && regionalIn !== null
          ? `<div class="alert-snow-map-note">
               ${regionalBandColor ? `<i class="alert-snow-map-swatch" style="background:${escapeHtml(regionalBandColor)}"></i>` : ""}
               <span>Map shows <b>${escapeHtml(formatAlertSnowIn(regionalIn))}</b>${regionalBandLabel ? ` (${escapeHtml(regionalBandLabel)})` : ""} here · ${escapeHtml(mapDiffReason)}</span>
             </div>`
          : ""
      }
      <div class="alert-snow-range" role="img" aria-label="Likely ${escapeHtml(
        formatAlertSnowRange(likelyLo, likelyHi)
      )}, low end ${escapeHtml(formatAlertSnowIn(lowEnd))}, high end ${escapeHtml(formatAlertSnowIn(highEnd))}">
        <div class="alert-snow-range-outer" style="left:${pct(lowEnd)}%;width:${Math.max(1.5, pct(highEnd) - pct(lowEnd))}%"></div>
        <div class="alert-snow-range-fill" style="left:${pct(likelyLo)}%;width:${Math.max(1.5, pct(likelyHi) - pct(likelyLo))}%"></div>
        <div class="alert-snow-range-dot" style="left:${pct(p.expectedIn)}%"></div>
      </div>
      <div class="alert-snow-range-labels">
        <span>Low end ${escapeHtml(formatAlertSnowIn(lowEnd))}</span>
        <span>High end ${escapeHtml(formatAlertSnowIn(highEnd))}</span>
      </div>
      ${
        chances.length
          ? `<div class="alert-snow-sub">Chance of at least</div>
             <div class="alert-snow-chances">${chances
               .map(
                 (c) => `<div class="alert-snow-chance">
                   <span class="alert-snow-chance-amt">${escapeHtml(String(c.threshold))}${unit}</span>
                   <span class="alert-snow-chance-pct">${escapeHtml(formatAlertSnowPct(c.probability))}</span>
                   <span class="alert-snow-chance-bar"><i style="width:${Math.max(2, c.probability)}%"></i></span>
                 </div>`
               )
               .join("")}</div>`
          : ""
      }
      ${alertSnowLiquidHtml(p.liquid)}
      ${
        p.fallenIn > 0.05
          ? `<div class="alert-snow-split"><div>Fallen since start<b>${escapeHtml(formatAlertSnowIn(p.fallenIn))}</b></div>
             <div>Still to come<b>${escapeHtml(formatAlertSnowIn(p.remainingIn))}</b></div></div>`
          : ""
      }`;
  } else {
    youHtml = `<div class="alert-snow-area">${escapeHtml(city)} is outside this alert's area.</div>`;
  }
  const s = entry.area;
  const areaHtml = s
    ? `<div class="alert-snow-area">Most of the alert area: <b>${escapeHtml(
        formatAlertSnowRange(s.typicalLowIn, s.typicalHighIn)
      )}</b>, locally up to <b>${escapeHtml(formatAlertSnowIn(s.maxIn))}</b>.</div>`
    : "";
  const notes = [`Forecast issued ${escapeHtml(alertSnowTime(payload.issuedAt))} · updates hourly`];
  if (w.truncated) notes.push(`Forecast currently reaches ${escapeHtml(alertSnowTime(w.forecastEnd))}`);
  if (w.startedBeforeForecast) notes.push("Snow that fell before this forecast isn't included");

  card.innerHTML = `
    <div class="alert-snow-head">
      <div>
        <div class="alert-snow-kicker">❄ EXPECTED SNOWFALL</div>
        <div class="alert-snow-window">${escapeHtml(windowLabel)}</div>
      </div>
      <div class="alert-snow-seg" role="tablist" aria-label="Snowfall map view">
        <button type="button" class="is-active" data-snow-view="area" role="tab" aria-selected="true">Alert area</button>
        <button type="button" data-snow-view="us" role="tab" aria-selected="false">US</button>
      </div>
    </div>
    <div class="alert-snow-map" id="alert-snow-map"></div>
    <div class="alert-snow-legend">
      ${payload.legend.map((b) => `<i style="background:${b.color}"></i>`).join("")}
    </div>
    <div class="alert-snow-legend alert-snow-legend--labels">
      ${legendLabels.map((l) => `<span>${escapeHtml(l)}</span>`).join("")}
    </div>
    ${youHtml}
    ${areaHtml}
    ${p && p.inArea ? `<div class="alert-snow-foot">${p.source === "zuscast" ? "ZüsCast forecast for your location · map shows regional snowfall" : "Regional snowfall forecast"}</div>` : ""}
    <div class="alert-snow-foot">${notes.join("<br>")}</div>`;

  const mapEl = document.getElementById("alert-snow-map");
  const map = L.map(mapEl, {
    zoomControl: false,
    attributionControl: true,
    zoomSnap: 0.25,
    scrollWheelZoom: false,
    maxZoom: 10,
    minZoom: 3,
  });
  alertSnow.map = map;
  // A view must exist before vector layers (outline, pin) are added.
  map.fitBounds(L.latLngBounds([entry.bbox[1], entry.bbox[0]], [entry.bbox[3], entry.bbox[2]]));
  L.tileLayer(
    "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 16, zIndex: 1, attribution: "Esri, HERE, Garmin, © OpenStreetMap · NOAA" }
  ).addTo(map);
  L.tileLayer(entry.tileUrl, {
    maxNativeZoom: payload.maxNativeZoom || 9,
    maxZoom: 16,
    opacity: payload.suggestedOpacity || 0.68,
    zIndex: 200,
    className: "alert-snow-tiles",
  }).addTo(map);
  L.tileLayer(
    "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 16, zIndex: 350, opacity: 0.95 }
  ).addTo(map);
  let outlineLayer = null;
  if (entry.outline) {
    outlineLayer = L.geoJSON(entry.outline, {
      style: { color: "#fbbf24", weight: 2, fill: false, dashArray: "6 4", opacity: 0.95 },
      interactive: false,
    }).addTo(map);
  }
  L.circleMarker([latitude, longitude], {
    radius: 6,
    color: "#58c7ff",
    weight: 3,
    fillColor: "#ffffff",
    fillOpacity: 1,
  })
    .bindTooltip(escapeHtml(city), { permanent: true, direction: "right", offset: [8, 0], className: "alert-snow-pin-label" })
    .addTo(map);

  const areaBounds = outlineLayer
    ? outlineLayer.getBounds()
    : L.latLngBounds([entry.bbox[1], entry.bbox[0]], [entry.bbox[3], entry.bbox[2]]);
  const usBounds = L.latLngBounds(
    [payload.conusBbox[1], payload.conusBbox[0]],
    [payload.conusBbox[3], payload.conusBbox[2]]
  );
  const applyView = () => {
    map.invalidateSize();
    map.fitBounds(alertSnow.view === "us" ? usBounds : areaBounds, { padding: [16, 16] });
    card.querySelectorAll("[data-snow-view]").forEach((btn) => {
      const on = btn.dataset.snowView === alertSnow.view;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  };
  card.querySelectorAll("[data-snow-view]").forEach((btn) =>
    btn.addEventListener("click", () => {
      alertSnow.view = btn.dataset.snowView;
      applyView();
    })
  );
  requestAnimationFrame(applyView);
}

function openAlertDetailModal() {
  const alerts = state.weather?.alerts || [];
  if (!alerts.length) return;

  const modal = document.getElementById("alert-detail-modal");
  const sheet = document.getElementById("alert-modal-sheet");
  if (!modal || !sheet) return;

  const primary = alerts[0];
  const sevClass = alertSeverityClass(primary.severity);
  sheet.classList.remove("severity-extreme", "severity-severe", "severity-moderate", "severity-minor");
  sheet.classList.add(sevClass);

  const kickerEl = document.getElementById("alert-modal-kicker");
  if (kickerEl) {
    const cityPrefix = state.location?.name ? `${state.location.name.toUpperCase()} · ` : "";
    kickerEl.textContent = `${cityPrefix}OFFICIAL WEATHER ALERT`;
  }
  const titleEl = document.getElementById("alert-modal-title");
  if (titleEl) titleEl.textContent = primary.event || "Weather Advisory";

  const sevBadgeEl = document.getElementById("alert-modal-severity-badge");
  if (sevBadgeEl) {
    sevBadgeEl.className = `alerts-severity-badge ${sevClass}`;
    sevBadgeEl.textContent = primary.severity || "Advisory";
  }
  const urgencyBadgeEl = document.getElementById("alert-modal-urgency-badge");
  if (urgencyBadgeEl) {
    urgencyBadgeEl.textContent = primary.urgency || "Active";
  }
  const countEl = document.getElementById("alert-modal-count-label");
  if (countEl) {
    countEl.textContent =
      alerts.length > 1
        ? `${alerts.length} active alerts`
        : primary.senderName || "National Weather Service";
  }

  const timeFmt = {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  };
  const listEl = document.getElementById("alert-modal-list");
  if (listEl) {
    listEl.innerHTML = alerts
      .map((a) => {
        const aSev = alertSeverityClass(a.severity);
        const effStr = a.effective ? formatCityTime(a.effective, timeFmt) : "Immediate";
        const endIso = a.ends || a.expires;
        const expStr = endIso ? formatCityTime(endIso, timeFmt) : "Until further notice";
        return `
          <article class="alert-detail-card ${aSev}">
            <div class="alert-detail-card-head">
              <span class="alert-detail-event">${escapeHtml(a.event)}</span>
              <span class="alerts-severity-badge ${aSev}">${escapeHtml(a.severity)}</span>
            </div>
            ${a.headline ? `<div class="alert-detail-headline">${escapeHtml(a.headline)}</div>` : ""}
            <div class="alert-detail-times">
              <div class="alert-time-box">
                <span class="alert-time-label">Effective (Local)</span>
                <span>${escapeHtml(effStr)}</span>
              </div>
              <div class="alert-time-box">
                <span class="alert-time-label">Ends (Local)</span>
                <span>${escapeHtml(expStr)}</span>
              </div>
            </div>
            ${a.areaDesc ? `<div class="alert-detail-area">${escapeHtml(a.areaDesc)}</div>` : ""}
            ${a.description ? `<div class="alert-detail-body">${escapeHtml(a.description)}</div>` : ""}
            ${a.instruction ? `<div class="alert-detail-instruction">${escapeHtml(a.instruction)}</div>` : ""}
            ${
              a.url
                ? `<a class="alert-detail-link" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">Official bulletin ↗</a>`
                : ""
            }
          </article>
        `;
      })
      .join("");
  }

  modal.hidden = false;
  syncModalBodyOpenState();
  renderAlertSnowfall();
  const closeBtn = document.getElementById("alert-modal-close");
  if (closeBtn) closeBtn.focus();
}

function closeAlertDetailModal() {
  const modal = document.getElementById("alert-detail-modal");
  const sheet = document.getElementById("alert-modal-sheet");
  if (modal) modal.hidden = true;
  if (sheet) sheet.style.transform = "";
  alertSnow.reqId++;
  teardownAlertSnowMap();
  syncModalBodyOpenState();
}

/* Next-Hour Precipitation Curve & Headline */
function renderNextHourNowcast(
  minuteRates,
  currentHour,
  minuteRatesMin = state.weather?.minuteRatesMin,
  minuteRatesMax = state.weather?.minuteRatesMax,
  minutePrecipTypes = state.weather?.minutePrecipTypes60m,
  minuteIntensityErrors = state.weather?.minuteIntensityErrors60m
) {
  const headlineEl = document.getElementById("nowcast-headline");
  const subEl = document.getElementById("nowcast-subheadline");
  const badgeEl = document.getElementById("nowcast-updated-label");
  const canvas = document.getElementById("nowcast-canvas");
  if (!canvas || !Array.isArray(minuteRates) || !minuteRates.length) return;

  const dopTel = dopplerRadarMap.telemetry;
  if (badgeEl) {
    badgeEl.textContent =
      dopTel && dopTel.inConusGrid
        ? "Live Doppler"
        : "Down to the Minute";
  }

  const normalizePhase = (raw) => {
    const s = String(raw || "").toLowerCase();
    if (!s || s === "none" || s === "dry") return null;
    if (s.includes("snow") || s.includes("flurr")) return "snow";
    if (
      s.includes("sleet") ||
      s.includes("mix") ||
      s.includes("ice") ||
      s.includes("freez") ||
      s.includes("hail") ||
      s.includes("graupel")
    ) {
      return "sleet";
    }
    return "rain";
  };

  const phasePalette = {
    rain: {
      stroke: "#58c7ff",
      fillTop: "rgba(56, 189, 248, 0.68)",
      fillBottom: "rgba(56, 189, 248, 0.04)",
      noun: "rain",
    },
    snow: {
      stroke: "#f1f5f9",
      fillTop: "rgba(241, 245, 249, 0.72)",
      fillBottom: "rgba(226, 232, 240, 0.08)",
      noun: "snow",
    },
    sleet: {
      stroke: "#c084fc",
      fillTop: "rgba(192, 132, 252, 0.70)",
      fillBottom: "rgba(168, 85, 247, 0.06)",
      noun: "sleet",
    },
  };

  const threshold = 0.08; // mm/hr perceptible rain threshold
  const maxRate = Math.max(...minuteRates);
  const firstWetIdx = minuteRates.findIndex((r) => r >= threshold);
  const currentlyWet = minuteRates[0] >= threshold;
  const nowcastCard = canvas.closest(".nowcast-card");
  const heroNowcastGrid = canvas.closest(".hero-nowcast-grid");
  const chartBox = canvas.closest(".nowcast-chart-box");

  if (maxRate < threshold) {
    const nextPrecipProb = currentHour?.precipProb ?? 0;
    headlineEl.textContent = "No precipitation in next hour.";
    if (nowcastCard) nowcastCard.classList.add("is-dry");
    if (heroNowcastGrid) heroNowcastGrid.classList.add("is-dry");
    if (chartBox) chartBox.setAttribute("hidden", "");
    if (subEl) {
      if (
        dopTel &&
        dopTel.inConusGrid &&
        dopTel.nearestEchoKm !== null &&
        dopTel.nearestEchoKm !== undefined &&
        dopTel.nearestEchoKm > 0
      ) {
        const distStr = state.useImperial
          ? `${(dopTel.nearestEchoKm * 0.621371).toFixed(1)} mi`
          : `${dopTel.nearestEchoKm.toFixed(1)} km`;
        const nearbyCat =
          (dopTel.maxDbzNearby || 0) >= 8.0
            ? dopplerRadarMap.classifyDbz(dopTel.maxDbzNearby).toLowerCase()
            : "precipitation";
        const dirSuffix = dopTel.nearestEchoCompass ? ` ${dopTel.nearestEchoCompass}` : "";
        subEl.textContent = `Nearest ${nearbyCat} ${distStr}${dirSuffix}, tracking ${
          dopTel.stormMotionCompass
        } at ${formatWind(dopTel.stormMotionKmh)}.`;
      } else {
        subEl.textContent =
          nextPrecipProb > 25
            ? `${nextPrecipProb}% chance of scattered moisture in the broader vicinity.`
            : "No radar echoes detected within the 60-minute hyperlocal window.";
      }
    }
    return;
  }

  if (nowcastCard) nowcastCard.classList.remove("is-dry");
  if (heroNowcastGrid) heroNowcastGrid.classList.remove("is-dry");
  if (chartBox) chartBox.removeAttribute("hidden");

  const isSurfaceSleetOrMix =
    normalizePhase(state.weather?.precipType || currentHour?.precipType) === "sleet" ||
    state.weather?.condition?.key === "sleet" ||
    /sleet|mix|freez/i.test(state.weather?.condition?.label || "");
  const fallbackPhase =
    (isSurfaceSleetOrMix
      ? "sleet"
      : normalizePhase(state.weather?.precipType || currentHour?.precipType)) || "rain";
  const minutePhases = minuteRates.map((_, idx) => {
    const ph = Array.isArray(minutePrecipTypes)
      ? normalizePhase(minutePrecipTypes[idx])
      : null;
    if (isSurfaceSleetOrMix && ph === "snow") return "sleet";
    return ph || fallbackPhase;
  });
  const wetPhaseCounts = { rain: 0, snow: 0, sleet: 0 };
  minuteRates.forEach((r, idx) => {
    if (Number(r || 0) >= threshold) {
      wetPhaseCounts[minutePhases[idx]] = (wetPhaseCounts[minutePhases[idx]] || 0) + 1;
    }
  });
  const rawDominantPhase =
    Object.entries(wetPhaseCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || fallbackPhase;
  const dominantPhase =
    isSurfaceSleetOrMix && rawDominantPhase === "snow" ? "sleet" : rawDominantPhase;
  const pNoun = phasePalette[dominantPhase]?.noun || "rain";
  const displayNoun = dominantPhase === "sleet" ? "wintry mix" : pNoun;
  const displayNounCap = displayNoun.charAt(0).toUpperCase() + displayNoun.slice(1);

  if (currentlyWet) {
    const stopIdx = minuteRates.findIndex((r, idx) => idx > 0 && r < threshold);
    const intensityLabel =
      maxRate >= 6.0
        ? `Heavy ${displayNoun}`
        : maxRate >= 2.0
          ? `Moderate ${displayNoun}`
          : `Light ${displayNoun}`;
    if (stopIdx > 0) {
      headlineEl.textContent = `${intensityLabel} stopping in ${stopIdx} min.`;
    } else {
      headlineEl.textContent = `${intensityLabel} continuing for the hour.`;
    }
    if (subEl) {
      const liquidQualifier = dominantPhase === "snow" || dominantPhase === "sleet" ? " (liquid equiv.)" : "";
      subEl.textContent = `Peak intensity ${formatPrecipRate(maxRate)}${liquidQualifier} during the next 60 minutes.`;
    }
  } else {
    const intensityLabel =
      maxRate >= 6.0
        ? `Heavy ${displayNoun}`
        : maxRate >= 2.0
          ? displayNounCap
          : `Light ${displayNoun}`;
    const stopAfterStartIdx = minuteRates.findIndex(
      (r, idx) => idx > firstWetIdx + 3 && r < threshold
    );
    if (stopAfterStartIdx > 0) {
      headlineEl.textContent = `${intensityLabel} starting in ${firstWetIdx} min, stopping ${
        stopAfterStartIdx - firstWetIdx
      } min later.`;
    } else {
      headlineEl.textContent = `${intensityLabel} starting in ${firstWetIdx} min.`;
    }
    if (subEl) {
      subEl.textContent =
        dopTel && dopTel.inConusGrid
          ? `Doppler trajectory (${dopTel.stormMotionCompass} at ${formatWind(
              dopTel.stormMotionKmh
            )}) indicates approaching ${displayNoun}.`
          : `60-minute radar trajectory indicates approaching ${displayNoun}.`;
    }
  }

  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const boxEl = canvas.parentElement;
  const cssW = Math.max(220, Math.min(1200, canvas.clientWidth || 560));
  const rawBoxInnerH = boxEl ? boxEl.clientHeight - 28 : 0;
  const cssH = Math.max(
    36,
    Math.min(120, rawBoxInnerH > 20 ? rawBoxInnerH : window.innerWidth <= 640 ? 46 : 94)
  );
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const W = cssW;
  const H = cssH;
  ctx.clearRect(0, 0, W, H);

  const isCompactH = H <= 58;
  const padLeft = isCompactH ? 32 : 42;
  const plotW = Math.max(20, W - padLeft);

  // Horizontal threshold dashed lines (LIGHT, MED, HEAVY)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  [0.22, 0.52, 0.8].forEach((frac) => {
    const y = H * frac;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Plot smooth curve & uncertainty estimation band (scale 0..9 mm/hr)
  const scaleMax = 9.0;
  const yBottom = H - (isCompactH ? 3 : 5);
  const yTop = isCompactH ? 5 : 10;
  const ySpan = Math.max(16, yBottom - yTop);
  const rateToY = (r) => {
    const norm = Math.min(1, Math.max(0, Number(r || 0)) / scaleMax);
    return yBottom - norm * ySpan;
  };

  const points = [];
  const upperPoints = [];
  const lowerPoints = [];
  let hasBandSignal = false;

  for (let i = 0; i < minuteRates.length; i++) {
    const x = padLeft + (i / Math.max(1, minuteRates.length - 1)) * plotW;
    const rMain = Math.max(0, Number(minuteRates[i] ?? 0));
    const hasErr =
      Array.isArray(minuteIntensityErrors) &&
      minuteIntensityErrors[i] !== null &&
      minuteIntensityErrors[i] !== undefined &&
      Number.isFinite(Number(minuteIntensityErrors[i]));
    const err = hasErr ? Math.max(0, Number(minuteIntensityErrors[i])) : null;
    const hasMinMax =
      Array.isArray(minuteRatesMin) &&
      minuteRatesMin[i] !== undefined &&
      Array.isArray(minuteRatesMax) &&
      minuteRatesMax[i] !== undefined;

    const rMin = hasMinMax
      ? Math.max(0, Number(minuteRatesMin[i]))
      : err !== null
      ? Math.max(0, rMain - err)
      : Math.max(0, rMain * 0.7);
    const rMax = hasMinMax
      ? Math.max(rMain, Number(minuteRatesMax[i]))
      : err !== null
      ? rMain + err
      : rMain > 0.01
      ? rMain * 1.3 + 0.2
      : 0;

    if (rMax - rMin > 0.01) hasBandSignal = true;

    const yMain = rateToY(rMain);
    let yUp = rateToY(Math.max(rMain, rMax));
    let yLow = rateToY(Math.min(rMain, rMin));

    // Preserve a readable uncertainty envelope only where spread/rain exists
    if ((rMax - rMin > 0.01 || rMain >= threshold) && yLow - yUp < 5) {
      yUp = Math.max(yTop - 2, Math.min(yUp, yMain - 3.5));
      yLow = Math.min(yBottom, Math.max(yLow, yMain + 2));
    }

    points.push({ x, y: yMain });
    upperPoints.push({ x, y: yUp });
    lowerPoints.push({ x, y: yLow });
  }

  // 1) Uncertainty band fill & dashed envelope edges
  if (hasBandSignal && upperPoints.length > 1) {
    const bandGrad = ctx.createLinearGradient(0, yTop, 0, H);
    bandGrad.addColorStop(0, "rgba(226, 232, 240, 0.26)");
    bandGrad.addColorStop(1, "rgba(148, 163, 184, 0.14)");

    ctx.beginPath();
    upperPoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    for (let idx = lowerPoints.length - 1; idx >= 0; idx--) {
      ctx.lineTo(lowerPoints[idx].x, lowerPoints[idx].y);
    }
    ctx.closePath();
    ctx.fillStyle = bandGrad;
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = "rgba(203, 213, 225, 0.48)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 3]);

    ctx.beginPath();
    upperPoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    ctx.beginPath();
    lowerPoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  // 2) Phase-colored precipitation area fill & curve (rain=cyan, snow=ice-white, sleet=violet)
  const segments = [];
  let segStart = 0;
  for (let i = 1; i < points.length; i++) {
    if (minutePhases[i] !== minutePhases[segStart]) {
      segments.push({ phase: minutePhases[segStart], start: segStart, end: i - 1 });
      segStart = i;
    }
  }
  segments.push({ phase: minutePhases[segStart], start: segStart, end: points.length - 1 });

  segments.forEach((seg) => {
    const pal = phasePalette[seg.phase] || phasePalette.rain;
    const endIdx = Math.min(points.length - 1, seg.end + 1);
    const slice = points.slice(seg.start, endIdx + 1);
    if (slice.length < 2) return;

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.fillTop);
    grad.addColorStop(1, pal.fillBottom);

    ctx.beginPath();
    ctx.moveTo(slice[0].x, H);
    slice.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(slice[slice.length - 1].x, H);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    slice.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  });

  if (!canvas._nowcastResizeBound && typeof ResizeObserver !== "undefined") {
    canvas._nowcastResizeBound = true;
    let lastObservedW = Math.round(cssW);
    const ro = new ResizeObserver((entries) => {
      const wNow = Math.round(entries[0]?.contentRect?.width || canvas.clientWidth || 0);
      if (Math.abs(wNow - lastObservedW) < 2) return;
      lastObservedW = wNow;
      if (state.weather?.minuteRates) {
        renderNextHourNowcast(
          state.weather.minuteRates,
          state.weather.hourly?.[0],
          state.weather.minuteRatesMin,
          state.weather.minuteRatesMax,
          state.weather.minutePrecipTypes60m,
          state.weather.minuteIntensityErrors60m
        );
      }
    });
    ro.observe(canvas.parentElement || canvas);
  }
}

const HOURLY_METRIC_PILLS = [
  { mode: "temp", label: "Temp" },
  { mode: "feels", label: "Feels Like" },
  { mode: "precip", label: "Rain Chance" },
  { mode: "precipAmount", label: "Precip Amount" },
  { mode: "wind", label: "Wind Speed" },
  { mode: "gusts", label: "Wind Gusts" },
  { mode: "uv", label: "UV Index" },
  { mode: "dew", label: "Dew Point" },
  { mode: "clouds", label: "Cloud Cover" },
  { mode: "visibility", label: "Visibility" },
  { mode: "pressure", label: "Pressure" },
];

/* 24-Hour Connected Curve + Multi-Model Envelope Chart (11 Selectable Metrics) */
function getHourlyMetricDescriptor(mode) {
  const imp = state.useImperial;
  const fmtTempSpread = (s) => {
    const half = (imp ? s * 1.8 : s) / 2;
    return half >= 1.5
      ? `±${Math.round(half)}°`
      : `±${Math.max(0.1, half).toFixed(1)}°`;
  };
  switch (mode) {
    case "feels":
      return {
        label: "Feels Like",
        lineColor: "#2dd4bf",
        bandFill: "rgba(45, 212, 191, 0.22)",
        bandStroke: "rgba(45, 212, 191, 0.45)",
        extract: (h) => ({ val: h.feelsLike, min: h.feelsMin, max: h.feelsMax }),
        formatNode: (v) => String(Math.round(imp ? (v * 9) / 5 + 32 : v)),
        formatFull: (v) => formatTemp(v, true),
        formatSpread: fmtTempSpread,
      };
    case "precip": {
      const pPhase = String(state.weather?.precipType || state.weather?.hourly?.[0]?.precipType || "").toLowerCase();
      const isMix =
        pPhase === "sleet" ||
        pPhase.includes("mix") ||
        pPhase.includes("ice") ||
        pPhase.includes("freez") ||
        state.weather?.condition?.key === "sleet" ||
        /sleet|mix|freez/i.test(state.weather?.condition?.label || "");
      const isSnow = !isMix && (pPhase === "snow" || state.weather?.condition?.key === "snow");
      return {
        label: isMix ? "Precip Chance" : isSnow ? "Snow Chance" : "Rain Chance",
        lineColor: "#38bdf8",
        bandFill: "rgba(56, 189, 248, 0.24)",
        bandStroke: "rgba(56, 189, 248, 0.48)",
        extract: (h) => ({ val: h.precipProb, min: h.precipProbMin, max: h.precipProbMax }),
        formatNode: (v) => `${Math.round(v)}%`,
        formatFull: (v) => `${Math.round(v)}%`,
        formatSpread: (s) => `±${Math.max(1, Math.round(s / 2))}%`,
      };
    }
    case "precipAmount":
      return {
        label: "Precip Amount",
        lineColor: "#60a5fa",
        bandFill: "rgba(96, 165, 250, 0.24)",
        bandStroke: "rgba(96, 165, 250, 0.48)",
        extract: (h) => {
          const val = Math.max(0, Number(h.precipMm ?? 0));
          const min = Math.max(0, Number(h.precipMmMin ?? val));
          const max = Math.max(val, Number(h.precipMmMax ?? val));
          return { val, min, max };
        },
        formatNode: (v, h) => {
          const rawMm = Math.max(0, Number(h?.precipMm ?? v ?? 0));
          const pUnit = state.settings?.precipUnit || (imp ? "in" : "mm");
          if (pUnit === "in") {
            const inches = rawMm / 25.4;
            if (inches >= 0.005) return `${inches.toFixed(2)}"`;
            if (rawMm > 0.005) return "Trace";
            return '0"';
          }
          if (rawMm >= 0.05) return `${rawMm.toFixed(1)}mm`;
          if (rawMm > 0.005) return "Trace";
          return "0mm";
        },
        formatFull: (v) => formatPrecipAmount(v),
        formatSpread: (s) => {
          const pUnit = state.settings?.precipUnit || (imp ? "in" : "mm");
          if (!Number.isFinite(s) || s <= 0.005) return pUnit === "in" ? '±0.00"' : "±0.0mm";
          return pUnit === "in"
            ? `±${Math.max(0.01, s / 25.4 / 2).toFixed(2)}"`
            : `±${Math.max(0.1, s / 2).toFixed(1)}mm`;
        },
      };
    case "wind":
      return {
        label: "Wind Speed",
        lineColor: "#34d399",
        bandFill: "rgba(52, 211, 153, 0.22)",
        bandStroke: "rgba(52, 211, 153, 0.45)",
        extract: (h) => ({ val: h.windSpeed, min: h.windMin, max: h.windMax }),
        formatNode: (v) => {
          const c = convertWindNumber(v);
          return state.settings?.windUnit === "ms" ? c.toFixed(1) : String(Math.round(c));
        },
        formatFull: (v) => formatWind(v),
        formatSpread: (s) => {
          const half = convertWindNumber(s) / 2;
          return half >= 1.5
            ? `±${Math.round(half)}`
            : `±${Math.max(0.1, half).toFixed(1)}`;
        },
      };
    case "gusts":
      return {
        label: "Wind Gusts",
        lineColor: "#f59e0b",
        bandFill: "rgba(245, 158, 11, 0.22)",
        bandStroke: "rgba(245, 158, 11, 0.45)",
        extract: (h) => ({ val: h.windGusts, min: h.gustMin, max: h.gustMax }),
        formatNode: (v) => {
          const c = convertWindNumber(v);
          return state.settings?.windUnit === "ms" ? c.toFixed(1) : String(Math.round(c));
        },
        formatFull: (v) => formatWind(v),
        formatSpread: (s) => {
          const half = convertWindNumber(s) / 2;
          return half >= 1.5
            ? `±${Math.round(half)}`
            : `±${Math.max(0.1, half).toFixed(1)}`;
        },
      };
    case "uv":
      return {
        label: "UV Index",
        lineColor: "#fbbf24",
        bandFill: "rgba(251, 191, 36, 0.22)",
        bandStroke: "rgba(251, 191, 36, 0.45)",
        extract: (h) => ({ val: h.uvIndex, min: h.uvMin, max: h.uvMax }),
        formatNode: (v) => (v < 1 ? v.toFixed(1) : String(Math.round(v))),
        formatFull: (v) => `${v.toFixed(1)} UV`,
        formatSpread: (s) => `±${Math.max(0.1, s / 2).toFixed(1)}`,
      };
    case "dew":
      return {
        label: "Dew Point",
        lineColor: "#2dd4bf",
        bandFill: "rgba(45, 212, 191, 0.22)",
        bandStroke: "rgba(45, 212, 191, 0.45)",
        extract: (h) => ({ val: h.dewPoint, min: h.dewMin, max: h.dewMax }),
        formatNode: (v) => String(Math.round(convertTempNumber(v))),
        formatFull: (v) => formatTemp(v, true),
        formatSpread: fmtTempSpread,
      };
    case "clouds":
      return {
        label: "Cloud Cover",
        lineColor: "#94a3b8",
        bandFill: "rgba(148, 163, 184, 0.24)",
        bandStroke: "rgba(148, 163, 184, 0.48)",
        extract: (h) => ({ val: h.cloudCover, min: h.cloudMin, max: h.cloudMax }),
        formatNode: (v) => `${Math.round(v)}%`,
        formatFull: (v) => `${Math.round(v)}%`,
        formatSpread: (s) => `±${Math.max(1, Math.round(s / 2))}%`,
      };
    case "visibility":
      return {
        label: "Visibility",
        lineColor: "#a78bfa",
        bandFill: "rgba(167, 139, 250, 0.22)",
        bandStroke: "rgba(167, 139, 250, 0.45)",
        extract: (h) => ({ val: h.visibilityKm, min: h.visMin, max: h.visMax }),
        formatNode: (v) => {
          const isMi = (state.settings?.distanceUnit || (imp ? "mi" : "km")) === "mi";
          const val = isMi ? v * 0.621371 : v;
          const num = val >= 10 ? String(Math.round(val)) : val.toFixed(1).replace(/\.0$/, "");
          return isMi ? `${num}mi` : `${num}km`;
        },
        formatFull: (v) => formatDistanceValue(v),
        formatSpread: (s) => {
          const isMi = (state.settings?.distanceUnit || (imp ? "mi" : "km")) === "mi";
          return isMi
            ? `±${Math.max(0.1, (s * 0.621371) / 2).toFixed(1)}mi`
            : `±${Math.max(0.1, s / 2).toFixed(1)}km`;
        },
      };
    case "pressure":
      return {
        label: "Pressure",
        lineColor: "#818cf8",
        bandFill: "rgba(129, 140, 248, 0.22)",
        bandStroke: "rgba(129, 140, 248, 0.45)",
        extract: (h) => ({ val: h.pressure, min: h.pressMin, max: h.pressMax }),
        formatNode: (v) => {
          const pu = state.settings?.pressureUnit || (imp ? "inHg" : "hPa");
          if (pu === "inHg") return (v * 0.02953).toFixed(2);
          if (pu === "mmHg") return String(Math.round(v * 0.750062));
          return String(Math.round(v));
        },
        formatFull: (v) => formatPressure(v),
        formatSpread: (s) => {
          const pu = state.settings?.pressureUnit || (imp ? "inHg" : "hPa");
          if (pu === "inHg") return `±${Math.max(0.01, (s * 0.02953) / 2).toFixed(2)}`;
          if (pu === "mmHg") return `±${Math.max(1, Math.round((s * 0.750062) / 2))}`;
          return `±${Math.max(1, Math.round(s / 2))}`;
        },
      };
    case "temp":
    default:
      return {
        label: "Temp",
        lineColor: "#2dd4bf",
        bandFill: "rgba(45, 212, 191, 0.22)",
        bandStroke: "rgba(45, 212, 191, 0.45)",
        extract: (h) => ({ val: h.temperature, min: h.tempMin, max: h.tempMax }),
        formatNode: (v) => String(Math.round(convertTempNumber(v))),
        formatFull: (v) => formatTemp(v, true),
        formatSpread: fmtTempSpread,
      };
  }
}

function buildSmoothCurvePath(pts) {
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildEnvelopeBandPath(upperPts, lowerPts) {
  if (!upperPts.length || upperPts.length !== lowerPts.length) return "";
  let d = buildSmoothCurvePath(upperPts);
  const revLower = [...lowerPts].reverse();
  d += ` L ${revLower[0].x.toFixed(1)} ${revLower[0].y.toFixed(1)}`;
  for (let i = 0; i < revLower.length - 1; i++) {
    const p0 = revLower[i];
    const p1 = revLower[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  d += " Z";
  return d;
}

/* Certified Liquid Glass Pill State Sync (Direct Button Styling — Zero Detached Glider Artifacts) */
function syncLiquidPillGlider(pillBarEl) {
  if (!pillBarEl) return;
  pillBarEl.classList.remove("has-glider");
  const legacyGlider = pillBarEl.querySelector(".liquid-pill-glider");
  if (legacyGlider) legacyGlider.remove();
}

function attachHourlyTouchScrubber(colsLayer) {
  if (!colsLayer || colsLayer._scrubBound) return;
  colsLayer._scrubBound = true;

  const activateColAtClientX = (clientX) => {
    const rect = colsLayer.getBoundingClientRect();
    const relX = clientX - rect.left;
    const cols = colsLayer.children;
    if (!cols.length) return;
    const colW = rect.width / cols.length;
    const idx = Math.max(0, Math.min(cols.length - 1, Math.floor(relX / colW)));
    const target = cols[idx];
    if (target && !target.classList.contains("active")) {
      Array.from(cols).forEach((c) => c.classList.remove("active"));
      target.classList.add("active");
    }
  };

  let isPointerScrubbing = false;
  let downX = 0;
  let downY = 0;

  colsLayer.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    isPointerScrubbing = true;
    downX = e.clientX;
    downY = e.clientY;
    colsLayer._didDrag = false;
    activateColAtClientX(e.clientX);
  });

  colsLayer.addEventListener("pointermove", (e) => {
    if (!isPointerScrubbing) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) {
      colsLayer._didDrag = true;
      activateColAtClientX(e.clientX);
    }
  });

  const endScrub = () => {
    isPointerScrubbing = false;
  };
  window.addEventListener("pointerup", endScrub, { passive: true });
  window.addEventListener("pointercancel", endScrub, { passive: true });
}

function renderHourlyCurveIntoContainer(
  scrollEl,
  hourly,
  mode,
  options = {}
) {
  if (!scrollEl) return;
  if (!hourly || !hourly.length) {
    scrollEl.innerHTML = "";
    return;
  }

  scrollEl._hourlyData = hourly;
  scrollEl._hourlyMode = mode;
  scrollEl._hourlyOptions = options;

  const {
    showNowOnFirst = true,
    showDayDividers = false,
    colW = 74,
    H = 196,
  } = options;

  const desc = getHourlyMetricDescriptor(mode);
  const series = hourly.map((item) => desc.extract(item));

  const isZeroFloorMode =
    mode === "precipAmount" || mode === "precip" || mode === "uv";
  const allMin = isZeroFloorMode
    ? 0
    : Math.min(...series.map((s) => s.min));
  const rawMax = Math.max(...series.map((s) => s.max));
  const minSpan =
    mode === "precipAmount"
      ? 2.5
      : mode === "precip"
      ? 50
      : mode === "uv"
      ? 4
      : 0.0001;
  const allMax = Math.max(allMin + minSpan, rawMax);
  const rawSpan = Math.max(0.0001, allMax - allMin);

  const W = hourly.length * colW;
  const isCompactStage = H <= 152;
  const yTop = Math.round(H * (isCompactStage ? 0.48 : 0.44));
  const yBottom = Math.round(H * (isCompactStage ? 0.80 : 0.78));
  const ySpan = yBottom - yTop;

  const valueToY = (v) => {
    if (allMax - allMin < 1e-3) return (yTop + yBottom) / 2;
    const norm = (v - allMin) / rawSpan;
    return yBottom - norm * ySpan;
  };

  const mainPts = [];
  const upperPts = [];
  const lowerPts = [];

  series.forEach((s, i) => {
    const x = i * colW + colW / 2;
    const yMain = valueToY(s.val);
    let yUp = valueToY(s.max);
    let yLow = valueToY(s.min);
    const hasSpread = !isZeroFloorMode || s.max - s.min > 0.005;
    if (hasSpread && Math.abs(yLow - yUp) < 8) {
      yUp = Math.max(yTop - 6, yMain - 4.5);
      yLow = Math.min(yBottom + 6, yMain + 4.5);
    }
    mainPts.push({ x, y: yMain });
    upperPts.push({ x, y: yUp });
    lowerPts.push({ x, y: yLow });
  });

  // Check if we can smoothly morph an existing curve stage in-place (LG3 Certified Morphing)
  const existingStage = scrollEl.querySelector(".hourly-curve-stage");
  const prevState = scrollEl._curveState;
  const firstKey = hourly[0]?.time ? hourly[0].time.getTime() : 0;

  if (
    existingStage &&
    prevState &&
    prevState.len === hourly.length &&
    prevState.colW === colW &&
    prevState.H === H &&
    prevState.firstKey === firstKey
  ) {
    const svgPaths = existingStage.querySelectorAll(".hourly-curve-svg path");
    const cols = existingStage.querySelectorAll(".hourly-col");

    if (svgPaths.length === 4 && cols.length === hourly.length) {
      const [bandPathEl, upperPathEl, lowerPathEl, mainPathEl] = svgPaths;
      bandPathEl.setAttribute("fill", desc.bandFill);
      upperPathEl.setAttribute("stroke", desc.bandStroke);
      lowerPathEl.setAttribute("stroke", desc.bandStroke);
      mainPathEl.setAttribute("stroke", desc.lineColor);

      // Update node positions (animated via CSS spring transition), icons, and labels
      hourly.forEach((item, idx) => {
        const col = cols[idx];
        const s = series[idx];
        const pt = mainPts[idx];
        const cond = item.condition || conditionFromWMO(item.wmoCode);
        const node = col.querySelector(".hourly-point-node");
        const iconEl = col.querySelector(".hourly-node-icon");
        const valEl = col.querySelector(".hourly-node-val");
        const spreadEl = col.querySelector(".hourly-node-spread");
        const popEl = col.querySelector(".hourly-node-pop");

        if (node) node.style.top = `${pt.y.toFixed(1)}px`;
        if (iconEl) {
          iconEl.innerHTML = getWeatherSVG(cond.icon, Boolean(item.isNight));
        }
        if (valEl) valEl.textContent = desc.formatNode(s.val, item);
        if (spreadEl) {
          spreadEl.textContent = desc.formatSpread(Math.max(0, s.max - s.min));
        }

        const shouldShowPop = mode !== "precip" && item.precipProb >= 20;
        if (shouldShowPop) {
          if (popEl) {
            popEl.textContent = `${Math.round(item.precipProb)}%`;
          } else if (node) {
            const newPop = document.createElement("div");
            newPop.className = "hourly-node-pop";
            newPop.textContent = `${Math.round(item.precipProb)}%`;
            node.prepend(newPop);
          }
        } else if (popEl) {
          popEl.remove();
        }
      });

      // Animate SVG path morphing with spring easing
      if (scrollEl._morphRaf) cancelAnimationFrame(scrollEl._morphRaf);
      const fromMain = prevState.mainPts;
      const fromUpper = prevState.upperPts;
      const fromLower = prevState.lowerPts;
      const startTime = performance.now();
      const duration = 360;

      const stepMorph = (now) => {
        const rawT = Math.min(1, (now - startTime) / duration);
        // Elastic-out smooth easing
        const ease = 1 - Math.pow(1 - rawT, 3.2);

        const curMain = mainPts.map((pt, i) => ({
          x: pt.x,
          y: fromMain[i].y + (pt.y - fromMain[i].y) * ease,
        }));
        const curUpper = upperPts.map((pt, i) => ({
          x: pt.x,
          y: fromUpper[i].y + (pt.y - fromUpper[i].y) * ease,
        }));
        const curLower = lowerPts.map((pt, i) => ({
          x: pt.x,
          y: fromLower[i].y + (pt.y - fromLower[i].y) * ease,
        }));

        bandPathEl.setAttribute("d", buildEnvelopeBandPath(curUpper, curLower));
        upperPathEl.setAttribute("d", buildSmoothCurvePath(curUpper));
        lowerPathEl.setAttribute("d", buildSmoothCurvePath(curLower));
        mainPathEl.setAttribute("d", buildSmoothCurvePath(curMain));

        scrollEl._curveState = {
          len: hourly.length,
          colW,
          H,
          firstKey,
          mainPts: curMain,
          upperPts: curUpper,
          lowerPts: curLower,
        };

        if (rawT < 1) {
          scrollEl._morphRaf = requestAnimationFrame(stepMorph);
        }
      };

      scrollEl._morphRaf = requestAnimationFrame(stepMorph);
      return;
    }
  }

  // Initial full build of stage
  scrollEl.innerHTML = "";

  const stage = document.createElement("div");
  stage.className = "hourly-curve-stage";
  stage.style.width = `${W}px`;
  stage.style.minWidth = `${W}px`;
  stage.style.height = `${H}px`;

  const mainPathD = buildSmoothCurvePath(mainPts);
  const upperPathD = buildSmoothCurvePath(upperPts);
  const lowerPathD = buildSmoothCurvePath(lowerPts);
  const bandPathD = buildEnvelopeBandPath(upperPts, lowerPts);

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "hourly-curve-svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("preserveAspectRatio", "none");

  svg.innerHTML = `
    <path d="${bandPathD}" fill="${desc.bandFill}" stroke="none" />
    <path d="${upperPathD}" fill="none" stroke="${desc.bandStroke}" stroke-width="1.2" stroke-dasharray="3 3" />
    <path d="${lowerPathD}" fill="none" stroke="${desc.bandStroke}" stroke-width="1.2" stroke-dasharray="3 3" />
    <path d="${mainPathD}" fill="none" stroke="${desc.lineColor}" stroke-width="${colW <= 46 ? 2.5 : colW <= 58 ? 3.2 : 4}" stroke-linecap="round" stroke-linejoin="round" />
  `;
  stage.appendChild(svg);

  const colsLayer = document.createElement("div");
  colsLayer.className = "hourly-columns-layer";

  hourly.forEach((item, idx) => {
    const cond = item.condition || conditionFromWMO(item.wmoCode);
    const s = series[idx];
    const pt = mainPts[idx];

    const hourClock = getCityClockParts(item.time);
    const isMidnight = idx > 0 && (item.hourNum !== undefined ? item.hourNum === 0 : hourClock.hour === 0);
    const isNow = showNowOnFirst && idx === 0;

    const col = document.createElement("div");
    col.className = `hourly-col ${isNow ? "now" : ""} ${
      showDayDividers && isMidnight ? "day-start" : ""
    }`;
    col.style.flex = `0 0 ${colW}px`;
    col.style.width = `${colW}px`;

    let rawTime = "";
    if (isNow) {
      rawTime = "NOW";
    } else if (showDayDividers && isMidnight) {
      const dayShort = formatCityDateFromKey(item.dateKey || hourClock.dateKey, {
        weekday: "short",
      }).toUpperCase();
      rawTime =
        colW <= 46
          ? `<span class="day-divider-pill">${dayShort}</span>`
          : `<span class="day-divider-pill">${dayShort}</span> 12AM`;
    } else {
      rawTime = formatCityTime(item.time, { hour: "numeric", hour12: true })
        .replace(/\s+/g, "")
        .toUpperCase();
    }

    const showPopBadge =
      mode !== "precip" && item.precipProb >= 20
        ? `<div class="hourly-node-pop">${Math.round(item.precipProb)}%</div>`
        : "";

    const hoverSpread = Math.max(0, s.max - s.min);

    col.setAttribute("role", "button");
    col.setAttribute("tabindex", "0");

    col.innerHTML = `
      <div class="hourly-col-time">${rawTime}</div>
      <div class="hourly-point-node" style="top: ${pt.y.toFixed(1)}px">
        ${showPopBadge}
        <div class="hourly-node-icon">${getWeatherSVG(cond.icon, Boolean(item.isNight))}</div>
        <div class="hourly-node-val">${desc.formatNode(s.val, item)}</div>
        <div class="hourly-node-spread">${desc.formatSpread(hoverSpread)}</div>
      </div>
    `;

    col.addEventListener("click", () => {
      if (colsLayer._didDrag) {
        colsLayer._didDrag = false;
        return;
      }
      colsLayer.querySelectorAll(".hourly-col").forEach((c) => c.classList.remove("active"));
      col.classList.add("active");
      openHourDetailModal(scrollEl, idx);
    });

    col.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        colsLayer.querySelectorAll(".hourly-col").forEach((c) => c.classList.remove("active"));
        col.classList.add("active");
        openHourDetailModal(scrollEl, idx);
      }
    });

    colsLayer.appendChild(col);
  });

  attachHourlyTouchScrubber(colsLayer);
  stage.appendChild(colsLayer);
  scrollEl.appendChild(stage);

  scrollEl._curveState = {
    len: hourly.length,
    colW,
    H,
    firstKey,
    mainPts,
    upperPts,
    lowerPts,
  };
}

function getMobileHourlyColWidth(scrollEl) {
  const containerW =
    (scrollEl && scrollEl.clientWidth) ||
    Math.max(296, window.innerWidth - 52);
  const innerW = Math.max(270, containerW - 12);
  // Fit 9 full hourly columns edge-to-edge across the mobile chart viewport with zero 10th-hour cutoff
  return Math.max(32, Math.min(48, Number((innerW / 9).toFixed(2))));
}

function getMobileHourlyStageHeight(scrollEl) {
  const containerH = scrollEl && scrollEl.clientHeight ? scrollEl.clientHeight - 14 : 124;
  return Math.max(114, Math.min(156, Math.round(containerH)));
}

function buildMetricMenuItemsHTML(activeMode) {
  return HOURLY_METRIC_PILLS.map((p) => {
    const desc = getHourlyMetricDescriptor(p.mode);
    const isActive = p.mode === activeMode;
    return `
      <button
        type="button"
        class="metric-option-btn${isActive ? " active" : ""}"
        role="option"
        aria-selected="${isActive}"
        data-mode="${p.mode}"
      >
        <span class="metric-option-left">
          <span class="metric-option-icon" style="color: ${desc.lineColor};">${getHourlyMetricIconSVG(p.mode)}</span>
          <span class="metric-option-label">${p.label}</span>
        </span>
        <span class="metric-option-check" aria-hidden="true">✓</span>
      </button>
    `;
  }).join("");
}

function syncDropdownParentElevation(dropdownEl, isOpen) {
  if (!dropdownEl) return;
  [".day-accordion", ".daily-card", ".timeline-card", ".mobile-first-screen"].forEach((sel) => {
    const ancestor = dropdownEl.closest(sel);
    if (ancestor) {
      ancestor.classList.toggle("has-open-dropdown", isOpen);
    }
  });
}

function closeAllMetricDropdowns(exceptDropdown = null) {
  document.querySelectorAll(".metric-selector-dropdown.open").forEach((dd) => {
    if (dd !== exceptDropdown) {
      dd.classList.remove("open");
      syncDropdownParentElevation(dd, false);
      const btn = dd.querySelector(".metric-selector-btn");
      const menu = dd.querySelector(".metric-selector-menu");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (menu) menu.setAttribute("hidden", "");
    }
  });
}

function syncMetricDropdownUI(dropdownEl, activeMode) {
  if (!dropdownEl) return;
  const pill =
    HOURLY_METRIC_PILLS.find((p) => p.mode === activeMode) ||
    HOURLY_METRIC_PILLS[0];
  const desc = getHourlyMetricDescriptor(pill.mode);
  const iconEl = dropdownEl.querySelector(".metric-selector-icon");
  const labelEl = dropdownEl.querySelector(".metric-selector-label");
  if (iconEl) {
    iconEl.style.color = desc.lineColor;
    iconEl.innerHTML = getHourlyMetricIconSVG(pill.mode);
  }
  if (labelEl) {
    labelEl.textContent = pill.label;
  }
  dropdownEl.querySelectorAll(".metric-option-btn").forEach((opt) => {
    const isMatch = opt.dataset.mode === pill.mode;
    opt.classList.toggle("active", isMatch);
    opt.setAttribute("aria-selected", String(isMatch));
  });
}

function bindMetricDropdown(dropdownEl, initialMode, onSelect) {
  if (!dropdownEl) return;
  const btn = dropdownEl.querySelector(".metric-selector-btn");
  const menu = dropdownEl.querySelector(".metric-selector-menu");
  if (!btn || !menu) return;

  menu.innerHTML = buildMetricMenuItemsHTML(initialMode);
  syncMetricDropdownUI(dropdownEl, initialMode);

  if (!dropdownEl._metricDropdownBound) {
    dropdownEl._metricDropdownBound = true;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !dropdownEl.classList.contains("open");
      closeAllMetricDropdowns(dropdownEl);
      dropdownEl.classList.toggle("open", willOpen);
      syncDropdownParentElevation(dropdownEl, willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        menu.removeAttribute("hidden");
      } else {
        menu.setAttribute("hidden", "");
      }
    });

    menu.addEventListener("click", (e) => {
      e.stopPropagation();
      const opt = e.target.closest(".metric-option-btn");
      if (!opt) return;
      const mode = opt.dataset.mode || "temp";
      syncMetricDropdownUI(dropdownEl, mode);
      closeAllMetricDropdowns();
      if (typeof onSelect === "function") {
        onSelect(mode);
      }
    });
  }
}

function renderHourlyTimeline(hourly) {
  const scroll = document.getElementById("hourly-scroll");
  if (!scroll || !hourly || !hourly.length) return;

  const prevScrollLeft = scroll.scrollLeft;
  const isMobile = window.innerWidth <= 640;
  const colW = isMobile ? getMobileHourlyColWidth(scroll) : 74;
  const H = isMobile ? getMobileHourlyStageHeight(scroll) : 196;

  renderHourlyCurveIntoContainer(scroll, hourly, state.hourlyMode, {
    showNowOnFirst: true,
    showDayDividers: true,
    colW,
    H,
    contextLabel: "24-Hour & 10-Day Timeline",
    onSelectMode: (newMode) => {
      state.hourlyMode = newMode;
      syncMetricDropdownUI(
        document.getElementById("hourly-metric-dropdown"),
        newMode
      );
      if (state.weather?.hourly) {
        renderHourlyTimeline(state.weather.hourly);
      }
    },
  });

  scroll.scrollLeft = prevScrollLeft;
  syncMetricDropdownUI(
    document.getElementById("hourly-metric-dropdown"),
    state.hourlyMode
  );

  if (!scroll._hourlyResizeBound && typeof ResizeObserver !== "undefined") {
    scroll._hourlyResizeBound = true;
    const ro = new ResizeObserver(() => {
      if (!state.weather?.hourly) return;
      const mobileNow = window.innerWidth <= 640;
      const nextColW = mobileNow ? getMobileHourlyColWidth(scroll) : 74;
      const nextH = mobileNow ? getMobileHourlyStageHeight(scroll) : 196;
      if (
        scroll._curveState &&
        (Math.abs(scroll._curveState.colW - nextColW) > 0.25 ||
          Math.abs(scroll._curveState.H - nextH) > 2)
      ) {
        renderHourlyTimeline(state.weather.hourly);
      }
    });
    ro.observe(scroll);
  }
}

/* Lock Radar Card height to the collapsed 10-Day Forecast card height so expanding a day never stretches the radar */
function syncRadarCardHeight() {
  const dailyCard = document.querySelector(".daily-card");
  const radarCard = document.getElementById("radar-map-card");
  if (!dailyCard || !radarCard) return;

  if (window.innerWidth <= 960) {
    radarCard.style.removeProperty("--radar-card-height");
    return;
  }

  // Only measure when all 10-day accordions are collapsed so the height stays locked to the base 10-row height
  const hasOpenDay = dailyCard.querySelector(".day-accordion.open");
  if (!hasOpenDay) {
    const h = Math.round(dailyCard.offsetHeight || dailyCard.getBoundingClientRect().height);
    if (h >= 380) {
      radarCard.style.setProperty("--radar-card-height", `${h}px`);
      if (dopplerRadarMap.map && !dopplerRadarMap.isModalOpen) {
        requestAnimationFrame(() =>
          dopplerRadarMap.map.invalidateSize({ pan: false, animate: false })
        );
      }
    }
  }
}

/* Expandable 10-Day Forecast */
function renderDailyForecast(daily) {
  const list = document.getElementById("daily-list");
  const summaryBanner = document.getElementById("weekly-summary-banner");
  list.innerHTML = "";
  if (!daily || !daily.length) return;

  const allMins = daily.map((d) => d.tempMin);
  const allMaxs = daily.map((d) => d.tempMax);
  const globalMin = Math.min(...allMins);
  const globalMax = Math.max(...allMaxs);
  const totalSpan = Math.max(1, globalMax - globalMin);

  // Build natural-language 10-day summary aligned with displayed integers & disambiguated weekdays
  const tempUnit = state.useImperial ? "F" : "C";
  const displayedHighs = daily.map((d) =>
    state.useImperial ? Math.round((d.tempMax * 9) / 5 + 32) : Math.round(d.tempMax)
  );
  let peakIdx = 0;
  for (let i = 1; i < daily.length; i++) {
    if (displayedHighs[i] > displayedHighs[peakIdx]) {
      peakIdx = i;
    }
  }
  const utcDayCtx = { ianaTimezone: "UTC", utcOffsetSeconds: 0 };
  const formatDailyWhen = (dObj, idx, includePrep) => {
    const wk = dObj.dateKey
      ? formatCityDateFromKey(dObj.dateKey, { weekday: "long" })
      : formatCityTime(dObj.date, { weekday: "long" }, utcDayCtx);
    if (idx === 0) return "today";
    if (idx === 1) return `tomorrow (${wk})`;
    if (idx >= 7) {
      const md = dObj.dateKey
        ? formatCityDateFromKey(dObj.dateKey, { month: "short", day: "numeric" })
        : formatCityTime(dObj.date, { month: "short", day: "numeric" }, utcDayCtx);
      return `next ${wk} (${md})`;
    }
    return includePrep ? `on ${wk}` : wk;
  };
  const peakWhen = formatDailyWhen(daily[peakIdx], peakIdx, true);
  const peakScope = peakIdx < 7 ? "weekly highs" : "10-day highs";
  const peakTempStr = `${displayedHighs[peakIdx]}°${tempUnit}`;
  const firstWetIdx = daily.findIndex((d) => {
    const pop = Math.round(d.precipProb ?? 0);
    const wmo = Number(d.wmoCode ?? 0);
    return pop >= 35 || (wmo >= 51 && pop >= 25);
  });
  if (firstWetIdx === -1) {
    summaryBanner.textContent = `Mostly dry conditions across the next 10 days, with temperatures peaking at ${peakTempStr} ${peakWhen}.`;
  } else {
    const firstWet = daily[firstWetIdx];
    const firstWetPop = Math.round(firstWet.precipProb ?? 0);
    const pNoun =
      firstWet.precipType === "snow"
        ? "Snow"
        : firstWet.precipType === "sleet"
        ? "Wintry mix"
        : "Precipitation";
    const pNounLower = pNoun.toLowerCase();
    const wetWhen = formatDailyWhen(firstWet, firstWetIdx, true);
    const wetClause =
      firstWetPop >= 55
        ? firstWetIdx === 0
          ? `${pNoun} likely today`
          : `${pNoun} likely starting ${wetWhen}`
        : firstWetIdx === 0
        ? `Chance of ${pNounLower} today`
        : `Chance of ${pNounLower} starting ${wetWhen}`;
    summaryBanner.textContent = `${wetClause}, with ${peakScope} reaching ${peakTempStr} ${peakWhen}.`;
  }

  daily.forEach((dItem, idx) => {
    const cond = dItem.condition || conditionFromWMO(dItem.wmoCode);
    const shortWk = (dItem.dateKey
      ? formatCityDateFromKey(dItem.dateKey, { weekday: "short" })
      : formatCityTime(dItem.date, { weekday: "short" }, utcDayCtx)
    ).toUpperCase();
    const dayNum = dItem.dateKey ? Number(dItem.dateKey.slice(8, 10)) : dItem.date.getUTCDate();
    const dayName =
      idx === 0
        ? "TODAY"
        : idx >= 7
        ? `${shortWk} ${dayNum}`
        : shortWk;
    const rawLeftPct = ((dItem.tempMin - globalMin) / totalSpan) * 100;
    const rawWidthPct = ((dItem.tempMax - dItem.tempMin) / totalSpan) * 100;
    const widthPct = Math.min(100, Math.max(10, rawWidthPct));
    const leftPct = Math.min(100 - widthPct, Math.max(0, rawLeftPct));
    const gradWidthPct = (100 / widthPct) * 100;
    const gradLeftPct = -(leftPct / widthPct) * 100;
    const precipPct = Math.round(dItem.precipProb ?? 0);

    const meetsPopGate = idx === 0 ? precipPct >= 20 : precipPct >= 25;
    let precipBadgeHtml = "";
    const accumFormatted = formatSnowAccum(dItem.snowAccumulationCm);
    const showSnowBadge = Boolean(accumFormatted && meetsPopGate);
    const rainFormatted =
      !showSnowBadge &&
      meetsPopGate &&
      dItem.precipType !== "snow" &&
      dItem.precipType !== "sleet"
        ? formatRainAccum(dItem.precipSumMm)
        : null;
    if (showSnowBadge) {
      const badgeCls = dItem.precipType === "sleet" ? "daily-sleet-badge" : "daily-snow-badge";
      precipBadgeHtml = `<span class="${badgeCls}">❄️ ${accumFormatted}</span>`;
    } else if (rainFormatted) {
      precipBadgeHtml = `<span class="daily-rain-badge">💧 ${rainFormatted}</span>`;
    }

    let todayDotHtml = "";
    if (idx === 0 && Number.isFinite(state.weather?.temperature)) {
      const curTemp = state.weather.temperature;
      const curGlobalPct = ((curTemp - globalMin) / totalSpan) * 100;
      const clampedDotPct = Math.min(
        leftPct + widthPct,
        Math.max(leftPct, curGlobalPct)
      );
      todayDotHtml = `<div class="meter-dot daily-current-dot" style="left: ${clampedDotPct.toFixed(
        2
      )}%" title="Now: ${formatTemp(curTemp, true)}"></div>`;
    }

    // Start with all 10 days collapsed on load
    const wrapper = document.createElement("div");
    wrapper.className = "day-accordion";

    let precipNarrative = "";
    if (showSnowBadge) {
      const remSnowCm = idx === 0 ? dItem.remainingSnowAccumulationCm : undefined;
      if (
        idx === 0 &&
        remSnowCm !== undefined &&
        (dItem.snowAccumulationCm ?? 0) - remSnowCm >= 0.25
      ) {
        const remSnowStr = formatSnowAccum(remSnowCm);
        if (remSnowStr) {
          precipNarrative =
            remSnowStr !== accumFormatted
              ? ` Expected ${dItem.precipType || "snow"} accumulation: ${accumFormatted} today (~${remSnowStr} remaining).`
              : ` Expected ${dItem.precipType || "snow"} accumulation: ${accumFormatted}.`;
        } else {
          precipNarrative = ` Expected ${dItem.precipType || "snow"} accumulation: ${accumFormatted} today (mostly already fallen).`;
        }
      } else {
        precipNarrative = ` Expected ${dItem.precipType || "snow"} accumulation: ${accumFormatted}.`;
      }
    } else if (rainFormatted) {
      const remRainMm = idx === 0 ? dItem.remainingPrecipMm : undefined;
      const precipU = state.settings?.precipUnit || (state.useImperial ? "in" : "mm");
      const rainThresholdMm = precipU === "in" ? 1.27 : 1.0;
      if (
        idx === 0 &&
        remRainMm !== undefined &&
        (dItem.precipSumMm ?? 0) - remRainMm >= rainThresholdMm
      ) {
        const remRainStr = formatRainAccum(remRainMm);
        if (remRainStr) {
          precipNarrative =
            remRainStr !== rainFormatted
              ? ` Expected rainfall: ${rainFormatted} today (~${remRainStr} remaining).`
              : ` Expected rainfall: ${rainFormatted}.`;
        } else {
          precipNarrative = ` Expected rainfall: ${rainFormatted} today (mostly already fallen).`;
        }
      } else {
        precipNarrative = ` Expected rainfall: ${rainFormatted}.`;
      }
    }

    const dayNarrative = `${cond.label} throughout the day. High of ${formatTemp(
      dItem.tempMax,
      true
    )} and overnight low of ${formatTemp(dItem.tempMin, true)}.${precipNarrative}`;

    const activeDayMode = state.dailyModes[idx] || "temp";
    const activeDayPill =
      HOURLY_METRIC_PILLS.find((p) => p.mode === activeDayMode) ||
      HOURLY_METRIC_PILLS[0];
    const activeDayDesc = getHourlyMetricDescriptor(activeDayPill.mode);

    wrapper.innerHTML = `
      <button type="button" class="daily-row-btn" aria-expanded="false">
        <div class="daily-day-col">
          <span class="daily-day">${dayName}</span>
          <span class="daily-precip${precipPct === 0 ? " is-zero" : ""}">${precipPct}%</span>
          ${precipBadgeHtml}
        </div>
        <div class="daily-icon">${getWeatherSVG(cond.icon)}</div>
        <div class="daily-scale-lane">
          <div class="daily-scale-track">
            <div class="daily-scale-bar" style="left: ${leftPct.toFixed(2)}%; width: ${widthPct.toFixed(2)}%">
              <span class="daily-min">${formatTemp(dItem.tempMin)}</span>
              <div class="daily-scale-pill">
                <div class="daily-scale-gradient" style="left: ${gradLeftPct.toFixed(2)}%; width: ${gradWidthPct.toFixed(2)}%"></div>
              </div>
              <span class="daily-max">${formatTemp(dItem.tempMax)}</span>
            </div>
            ${todayDotHtml}
          </div>
        </div>
        <span class="day-chevron">▾</span>
      </button>
      <div class="day-drawer">
        <div class="day-drawer-inner">
          <div class="day-drawer-top">
            <div class="day-drawer-summary">${dayNarrative}</div>
            <div class="metric-selector-dropdown day-metric-dropdown">
              <button
                type="button"
                class="metric-selector-btn day-metric-btn"
                aria-haspopup="listbox"
                aria-expanded="false"
                aria-label="Select ${dayName} Hourly Metric"
              >
                <span class="metric-selector-icon" style="color: ${activeDayDesc.lineColor};">${getHourlyMetricIconSVG(activeDayPill.mode)}</span>
                <span class="metric-selector-label">${activeDayPill.label}</span>
                <span class="metric-selector-chevron" aria-hidden="true">▾</span>
              </button>
              <div
                class="metric-selector-menu day-metric-menu"
                role="listbox"
                aria-label="${dayName} Hourly Metrics"
                hidden
              ></div>
            </div>
          </div>
          <div class="hourly-chart-scroll day-hourly-scroll"></div>
        </div>
      </div>
    `;

    const dayScrollEl = wrapper.querySelector(".day-hourly-scroll");
    const dayDropdownEl = wrapper.querySelector(".day-metric-dropdown");
    const dayHours = Array.isArray(dItem.hours) ? dItem.hours : [];
    const fullDayLabel =
      idx === 0
        ? "Today"
        : dItem.dateKey
        ? formatCityDateFromKey(dItem.dateKey, {
            weekday: "long",
            month: "short",
            day: "numeric",
          })
        : formatCityTime(
            dItem.date,
            {
              weekday: "long",
              month: "short",
              day: "numeric",
            },
            utcDayCtx
          );

    // Mirror Hourly Forecast chart lazily when the user expands a day drawer
    const isMobileDay = window.innerWidth <= 640;
    const dayChartOpts = {
      showNowOnFirst: idx === 0,
      showDayDividers: idx === 0,
      colW: isMobileDay ? getMobileHourlyColWidth(dayScrollEl) : 74,
      H: isMobileDay ? 114 : 196,
      contextLabel: `10-Day Forecast • ${fullDayLabel}`,
      onSelectMode: (newMode) => {
        state.dailyModes[idx] = newMode;
        syncMetricDropdownUI(dayDropdownEl, newMode);
        const prevLeft = dayScrollEl.scrollLeft;
        const mobileNow = window.innerWidth <= 640;
        dayChartOpts.colW = mobileNow ? getMobileHourlyColWidth(dayScrollEl) : 74;
        dayChartOpts.H = mobileNow ? 114 : 196;
        renderHourlyCurveIntoContainer(
          dayScrollEl,
          dayHours,
          newMode,
          dayChartOpts
        );
        dayScrollEl.scrollLeft = prevLeft;
      },
    };

    const ensureDayAccordionRendered = () => {
      if (wrapper._dayContentInitialized) return;
      wrapper._dayContentInitialized = true;
      const modeNow = state.dailyModes[idx] || "temp";
      const mobileNow = window.innerWidth <= 640;
      dayChartOpts.colW = mobileNow ? getMobileHourlyColWidth(dayScrollEl) : 74;
      dayChartOpts.H = mobileNow ? 114 : 196;
      renderHourlyCurveIntoContainer(
        dayScrollEl,
        dayHours,
        modeNow,
        dayChartOpts
      );
      bindMetricDropdown(dayDropdownEl, modeNow, (mode) => {
        state.dailyModes[idx] = mode;
        const prevLeft = dayScrollEl.scrollLeft;
        const isMob = window.innerWidth <= 640;
        dayChartOpts.colW = isMob ? getMobileHourlyColWidth(dayScrollEl) : 74;
        dayChartOpts.H = isMob ? 114 : 196;
        renderHourlyCurveIntoContainer(
          dayScrollEl,
          dayHours,
          mode,
          dayChartOpts
        );
        dayScrollEl.scrollLeft = prevLeft;
      });
    };

    const rowBtn = wrapper.querySelector(".daily-row-btn");
    rowBtn.addEventListener("click", () => {
      const willOpen = !wrapper.classList.contains("open");
      closeAllMetricDropdowns();
      // Single-accordion behavior: close any other open day first
      list.querySelectorAll(".day-accordion.open").forEach((other) => {
        if (other !== wrapper) {
          other.classList.remove("open");
          const otherBtn = other.querySelector(".daily-row-btn");
          if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
        }
      });
      wrapper.classList.toggle("open", willOpen);
      rowBtn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        ensureDayAccordionRendered();
      }
    });

    list.appendChild(wrapper);
  });

  requestAnimationFrame(() => syncRadarCardHeight());
}

/* Render Multi-Model Ensemble Strip */
function renderEnsembleComparison(models, spreadC, confidencePct = 92) {
  const grid = document.getElementById("ensemble-models-grid");
  const spreadLabel = document.getElementById("ensemble-spread-label");
  if (!grid || !models) return;

  const spreadVal = state.useImperial ? spreadC * 1.8 : spreadC;
  const unit = state.useImperial ? "°F" : "°C";
  if (spreadLabel) {
    spreadLabel.textContent = `Spread ±${(spreadVal / 2).toFixed(1)}${unit}`;
  }

  grid.innerHTML = "";
  models.forEach((m, idx) => {
    const deltaVal = state.useImperial ? (m.deltaC ?? 0) * 1.8 : m.deltaC ?? 0;
    const absDelta = Math.abs(deltaVal);
    const deltaLabel =
      absDelta < 0.15
        ? "Consensus"
        : `Δ ${deltaVal > 0 ? "+" : ""}${deltaVal.toFixed(1)}${unit}`;
    const alignPct = m.alignmentPct ?? confidencePct;
    const toneClass =
      alignPct >= 93 ? "aligned" : alignPct >= 86 ? "moderate" : "divergent";
    const pop = Math.round(m.precipProb ?? 0);

    const box = document.createElement("div");
    box.className = "ensemble-pill-box interactive-tile";
    box.setAttribute("role", "button");
    box.setAttribute("tabindex", "0");
    box.innerHTML = `
      <div class="ensemble-model-name">
        <span>${m.name}</span>
      </div>
      <div class="ensemble-model-temp-row">
        <span class="ensemble-model-temp">${formatTemp(m.temp, true)}</span>
        <span class="confidence-source-delta ${toneClass}">${deltaLabel}</span>
      </div>
      <div class="ensemble-model-score-row">
        <div class="ensemble-score-track">
          <div class="ensemble-score-fill ${toneClass}" style="width: ${alignPct}%"></div>
        </div>
        <span class="ensemble-score-pct ${toneClass}">${alignPct}% Aligned</span>
      </div>
      <div class="ensemble-model-meta">PoP ${pop}% &bull; ${formatPrecipAmount(
        m.precip
      )}/hr</div>
    `;
    box.addEventListener("click", () => openTileDetailModal("ensemble"));
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openTileDetailModal("ensemble");
      }
    });
    grid.appendChild(box);
  });
}

/* App-Like Interactive Telemetry Detail Sheet & Quick-Jump to Timeline */
function jumpToTimelineMetric(mode) {
  const validModes = new Set(HOURLY_METRIC_PILLS.map((p) => p.mode));
  const targetMode = validModes.has(mode) ? mode : "temp";
  state.hourlyMode = targetMode;

  syncMetricDropdownUI(
    document.getElementById("hourly-metric-dropdown"),
    targetMode
  );

  if (state.weather?.hourly) {
    renderHourlyTimeline(state.weather.hourly);
  }

  const timelineSection = document.getElementById("timeline-card-section");
  if (timelineSection) {
    timelineSection.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

let modalCloseTimer = null;
let hourModalCloseTimer = null;
const hourModalState = {
  scrollEl: null,
  index: 0,
};

function formatHourShortLabel(item, isNow = false) {
  if (!item || !item.time) return "--";
  if (isNow) return "NOW";
  return formatCityTime(item.time, { hour: "numeric", hour12: true })
    .replace(/\s+/g, "")
    .toUpperCase();
}

function getHourlyMetricIconSVG(mode) {
  switch (mode) {
    case "temp":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><line x1="11.5" y1="9" x2="11.5" y2="15"/></svg>`;
    case "feels":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><path d="M17 6h3"/><path d="M17 10h4"/><path d="M17 14h2"/></svg>`;
    case "precip":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`;
    case "precipAmount":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/></svg>`;
    case "wind":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`;
    case "gusts":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/><polyline points="19 4 22 6 19 8"/></svg>`;
    case "uv":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
    case "dew":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/><path d="M9.5 14.5a3.5 3.5 0 0 0 3.5 3"/></svg>`;
    case "clouds":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`;
    case "visibility":
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    case "pressure":
    default:
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`;
  }
}

function closeHourDetailModal() {
  const modal = document.getElementById("hour-detail-modal");
  const sheet = document.getElementById("hour-modal-sheet");
  if (!modal || modal.hasAttribute("hidden")) return;

  syncModalBodyOpenState("hour-detail-modal");
  if (sheet) {
    sheet.style.transform = "";
    sheet.style.transition = "";
  }
  modal.classList.add("closing");
  clearTimeout(hourModalCloseTimer);
  hourModalCloseTimer = setTimeout(() => {
    modal.classList.remove("closing");
    modal.setAttribute("hidden", "");
  }, 230);
}

function renderHourDetailModalContent() {
  const { scrollEl, index } = hourModalState;
  const hourly = scrollEl?._hourlyData;
  if (!hourly || !hourly.length) return;

  const boundedIdx = Math.max(0, Math.min(hourly.length - 1, index));
  hourModalState.index = boundedIdx;
  const item = hourly[boundedIdx];
  const opts = scrollEl._hourlyOptions || {};
  const activeMode = scrollEl._hourlyMode || "temp";
  const isNow = Boolean(opts.showNowOnFirst && boundedIdx === 0);

  // Sync active column highlight & scroll into view on the underlying chart
  const cols = scrollEl.querySelectorAll(".hourly-col");
  if (cols.length) {
    cols.forEach((c, i) => c.classList.toggle("active", i === boundedIdx));
    const activeCol = cols[boundedIdx];
    if (activeCol) {
      const targetLeft =
        activeCol.offsetLeft -
        scrollEl.clientWidth / 2 +
        activeCol.offsetWidth / 2;
      scrollEl.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: "smooth",
      });
    }
  }

  const cond = item.condition || conditionFromWMO(item.wmoCode);
  const tempDesc = getHourlyMetricDescriptor("temp");
  const tempSpread = tempDesc.formatSpread(
    Math.max(0, item.tempMax - item.tempMin)
  );

  const kickerEl = document.getElementById("hour-modal-kicker");
  const titleEl = document.getElementById("hour-modal-title");
  const iconEl = document.getElementById("hour-modal-icon");
  const tempEl = document.getElementById("hour-modal-temp");
  const spreadEl = document.getElementById("hour-modal-spread");
  const condBadgeEl = document.getElementById("hour-modal-cond-badge");
  const submetaEl = document.getElementById("hour-modal-submeta");
  const prevBtn = document.getElementById("hour-modal-prev");
  const nextBtn = document.getElementById("hour-modal-next");
  const prevLabel = document.getElementById("hour-modal-prev-label");
  const nextLabel = document.getElementById("hour-modal-next-label");
  const gridEl = document.getElementById("hour-modal-metrics-grid");

  if (kickerEl) {
    kickerEl.textContent = `${
      opts.contextLabel || "HOURLY TELEMETRY BREAKDOWN"
    }`;
  }

  const dateStr = formatCityTime(item.time, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const clockStr = formatCityTime(item.time, {
    hour: "numeric",
    minute: "2-digit",
  });

  if (titleEl) {
    titleEl.textContent = isNow
      ? `${dateStr} • ${clockStr} (Now)`
      : `${dateStr} • ${clockStr}`;
  }

  if (iconEl) iconEl.innerHTML = getWeatherSVG(cond.icon, Boolean(item.isNight));
  if (tempEl) tempEl.textContent = formatTemp(item.temperature, true);
  if (spreadEl) spreadEl.textContent = tempSpread;
  if (condBadgeEl) condBadgeEl.textContent = cond.label;
  const wetBulbStr =
    item.wetBulbC !== null && item.wetBulbC !== undefined
      ? ` &bull; Wet-Bulb ${formatTemp(item.wetBulbC, true)}`
      : "";
  const accumVal = formatSnowAccum(item.snowAccumulationCm);
  const accumStr = accumVal
    ? ` &bull; ${item.precipType === "sleet" ? "Ice/Sleet" : "Snow"}: ${accumVal}`
    : "";

  if (submetaEl) {
    submetaEl.innerHTML = `Feels like ${formatTemp(
      item.feelsLike,
      true
    )} &bull; PoP ${Math.round(item.precipProb)}% &bull; Wind ${formatWind(
      item.windSpeed
    )}${wetBulbStr}${accumStr}`;
  }

  if (prevBtn) {
    prevBtn.disabled = boundedIdx <= 0;
    if (prevLabel) {
      prevLabel.textContent =
        boundedIdx > 0
          ? formatHourShortLabel(
              hourly[boundedIdx - 1],
              Boolean(opts.showNowOnFirst && boundedIdx - 1 === 0)
            )
          : "Start";
    }
  }

  if (nextBtn) {
    nextBtn.disabled = boundedIdx >= hourly.length - 1;
    if (nextLabel) {
      nextLabel.textContent =
        boundedIdx < hourly.length - 1
          ? formatHourShortLabel(hourly[boundedIdx + 1], false)
          : "End";
    }
  }

  if (gridEl) {
    gridEl.innerHTML = "";
    HOURLY_METRIC_PILLS.forEach((pill) => {
      const desc = getHourlyMetricDescriptor(pill.mode);
      const s = desc.extract(item);
      const spreadStr = desc.formatSpread(Math.max(0, s.max - s.min));
      const isCurrentMode = pill.mode === activeMode;
      const iconSvg = getHourlyMetricIconSVG(pill.mode);

      const card = document.createElement("button");
      card.type = "button";
      card.className = `hour-metric-card ${
        isCurrentMode ? "active-metric" : ""
      }`;
      card.style.setProperty("--metric-accent", desc.lineColor);
      card.innerHTML = `
        <div class="hour-metric-top">
          <span class="hour-metric-label-wrap">
            <span class="hour-metric-icon" style="color: ${desc.lineColor}">${iconSvg}</span>
            <span class="hour-metric-label">${pill.label}</span>
          </span>
          ${
            isCurrentMode
              ? '<span class="hour-metric-active-tag">Active</span>'
              : ""
          }
        </div>
        <div class="hour-metric-mid">
          <span class="hour-metric-val">${desc.formatFull(s.val)}</span>
          <span class="hour-metric-spread">${spreadStr}</span>
        </div>
      `;

      card.addEventListener("click", () => {
        if (typeof opts.onSelectMode === "function") {
          opts.onSelectMode(pill.mode);
        } else {
          scrollEl._hourlyMode = pill.mode;
        }
        renderHourDetailModalContent();
      });

      gridEl.appendChild(card);
    });

    if (item.wetBulbC !== null && item.wetBulbC !== undefined) {
      const card = document.createElement("div");
      card.className = "hour-metric-card static-metric";
      card.style.setProperty("--metric-accent", "#38bdf8");
      card.innerHTML = `
        <div class="hour-metric-top">
          <span class="hour-metric-label-wrap">
            <span class="hour-metric-icon" style="color: #38bdf8">${getHourlyMetricIconSVG("dew")}</span>
            <span class="hour-metric-label">Wet-Bulb Temp</span>
          </span>
          <span class="hour-metric-active-tag" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8">Thermodynamic</span>
        </div>
        <div class="hour-metric-mid">
          <span class="hour-metric-val">${formatTemp(item.wetBulbC, true)}</span>
          <span class="hour-metric-spread">${item.precipType ? item.precipType.toUpperCase() : "PHASE"}</span>
        </div>
      `;
      gridEl.appendChild(card);
    }

    if (item.snowAccumulationCm && item.snowAccumulationCm >= 0.1) {
      const card = document.createElement("div");
      card.className = "hour-metric-card static-metric";
      const isSleet = item.precipType === "sleet";
      const accent = isSleet ? "#c084fc" : "#7dd3fc";
      const label = isSleet ? "Sleet / Ice Accum" : "Snow Accumulation";
      const accumFormatted =
        formatSnowAccum(item.snowAccumulationCm) ||
        (state.useImperial
          ? `${(item.snowAccumulationCm / 2.54).toFixed(1)}"`
          : `${item.snowAccumulationCm.toFixed(1)} cm`);
      card.style.setProperty("--metric-accent", accent);
      card.innerHTML = `
        <div class="hour-metric-top">
          <span class="hour-metric-label-wrap">
            <span class="hour-metric-icon" style="color: ${accent}">${getHourlyMetricIconSVG("precip")}</span>
            <span class="hour-metric-label">${label}</span>
          </span>
          <span class="hour-metric-active-tag" style="background: rgba(125, 211, 252, 0.15); color: ${accent}">Snow-Liquid Ratio</span>
        </div>
        <div class="hour-metric-mid">
          <span class="hour-metric-val">${accumFormatted}</span>
          <span class="hour-metric-spread">1-Hour Total</span>
        </div>
      `;
      gridEl.appendChild(card);
    }
  }
}

function openHourDetailModal(scrollEl, index) {
  const modal = document.getElementById("hour-detail-modal");
  const sheet = document.getElementById("hour-modal-sheet");
  if (!modal || !scrollEl || !scrollEl._hourlyData?.length) return;

  hourModalState.scrollEl = scrollEl;
  hourModalState.index = index;

  clearTimeout(hourModalCloseTimer);
  modal.classList.remove("closing");
  if (sheet) {
    sheet.style.transform = "";
    sheet.style.transition = "";
  }

  renderHourDetailModalContent();
  document.body.classList.add("modal-open");
  modal.removeAttribute("hidden");
}

function stepHourDetailModal(delta) {
  const modal = document.getElementById("hour-detail-modal");
  if (!modal || modal.hasAttribute("hidden")) return;
  const hourly = hourModalState.scrollEl?._hourlyData;
  if (!hourly || !hourly.length) return;
  const nextIdx = Math.max(
    0,
    Math.min(hourly.length - 1, hourModalState.index + delta)
  );
  if (nextIdx === hourModalState.index) return;
  hourModalState.index = nextIdx;
  renderHourDetailModalContent();
}

function closeTileDetailModal() {
  state.activeTileType = null;
  const modal = document.getElementById("tile-detail-modal");
  const sheet = document.getElementById("tile-modal-sheet");
  if (!modal || modal.hasAttribute("hidden")) return;

  syncModalBodyOpenState("tile-detail-modal");
  if (sheet) {
    sheet.style.transform = "";
    sheet.style.transition = "";
  }
  modal.classList.add("closing");
  clearTimeout(modalCloseTimer);
  modalCloseTimer = setTimeout(() => {
    modal.classList.remove("closing");
    modal.setAttribute("hidden", "");
  }, 230);
}

function openTileDetailModal(tileType) {
  state.activeTileType = tileType;
  const w = state.weather;
  const modal = document.getElementById("tile-detail-modal");
  const sheet = document.getElementById("tile-modal-sheet");
  if (!w || !modal) return;
  clearTimeout(modalCloseTimer);
  modal.classList.remove("closing");
  if (sheet) {
    sheet.style.transform = "";
    sheet.style.transition = "";
  }

  const kickerEl = document.getElementById("tile-modal-kicker");
  const titleEl = document.getElementById("tile-modal-title");
  const primaryEl = document.getElementById("tile-modal-primary");
  const badgeEl = document.getElementById("tile-modal-badge");
  const narrativeEl = document.getElementById("tile-modal-narrative");
  const chartSecEl = document.getElementById("tile-modal-chart-section");
  const chartScrollEl = document.getElementById("tile-modal-chart-scroll");
  const chartLabelEl = document.getElementById("tile-modal-chart-label");
  const spreadBadgeEl = document.getElementById("tile-modal-spread-badge");
  const statsGridEl = document.getElementById("tile-modal-stats-grid");
  const jumpBtnEl = document.getElementById("tile-modal-jump-btn");

  const next24 = (w.hourly || []).slice(0, 24);
  let chartMode = "temp";
  let moonChart = null;
  let jumpLabel = "View on 10-Day Forecast Curve ↗";
  let stats = [];
  primaryEl.classList.remove("moon-hero");
  badgeEl.classList.remove("moon-gold-badge");
  chartScrollEl?.classList.remove("moon-sky-chart");
  chartLabelEl?.parentElement?.removeAttribute("hidden");

  const accentMap = {
    aqi: "#34d399",
    uv: "#facc15",
    wind: "#58c7ff",
    humidity: "#38bdf8",
    visibility: "#818cf8",
    solar: "#fbbf24",
    pressure: "#818cf8",
    precip: "#38bdf8",
    ensemble: "#58c7ff",
  };
  sheet.style.setProperty("--modal-accent", accentMap[tileType] || "#58c7ff");

  switch (tileType) {
    case "aqi": {
      const aqi = Math.round(w.usAqi ?? 28);
      const pm25 = Number(w.pm25 || 0).toFixed(1);
      const cat = aqiCategoryLabel(aqi);
      kickerEl.textContent = "AIR QUALITY OUTLOOK";
      titleEl.textContent = "Air Quality Index";
      primaryEl.textContent = `${aqi} AQI`;
      badgeEl.textContent = cat;
      narrativeEl.textContent =
        aqi <= 50
          ? "Air quality is satisfactory and air pollution poses little or no risk. Ideal conditions for outdoor activities and exercise."
          : aqi <= 100
          ? "Air quality is acceptable; however, unusually sensitive individuals should consider limiting prolonged outdoor exertion."
          : "Members of sensitive groups may experience health effects. Consider reducing prolonged or heavy exertion outdoors.";
      chartMode = "visibility";
      jumpLabel = "View Visibility Curve on 10-Day Timeline ↗";
      stats = [
        { label: "Fine Particulates (PM2.5)", val: `${pm25} µg/m³`, sub: "Primary pollutant" },
        { label: "EPA Category", val: cat, sub: "0–50 Good • 51–100 Moderate" },
        {
          label: "Surface Visibility",
          val: state.useImperial
            ? `${(w.visibilityKm * 0.621371).toFixed(1)} mi`
            : `${w.visibilityKm.toFixed(1)} km`,
          sub: "Optical clarity",
        },
        {
          label: "Boundary Layer Wind",
          val: `${formatWind(w.windSpeed)} ${compassDirection(w.windDirection)}`,
          sub: "Ventilation rate",
        },
      ];
      break;
    }

    case "uv": {
      const uv = Math.round(w.uvIndex * 10) / 10;
      const maxUv24 = next24.length ? Math.max(...next24.map((h) => h.uvIndex)) : uv;
      kickerEl.textContent = "ULTRAVIOLET OUTLOOK";
      titleEl.textContent = "UV Index";
      primaryEl.textContent = `UV ${uv}`;
      badgeEl.textContent = uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : "Very High";
      narrativeEl.textContent = `${uvAdvice(
        uv
      )} 24-hour peak ultraviolet index reaches ${maxUv24.toFixed(
        1
      )} during solar noon.`;
      chartMode = "uv";
      jumpLabel = "View UV Index on 10-Day Timeline ↗";
      stats = [
        { label: "Current UV Index", val: String(uv), sub: uvAdvice(uv) },
        { label: "24-Hour Peak UV", val: maxUv24.toFixed(1), sub: "Peak solar intensity" },
        { label: "Cloud Cover", val: `${Math.round(w.cloudCover)}%`, sub: "Current sky cover" },
        {
          label: "Sunset Today",
          val: w.sunset ? parseClockParts(w.sunset)?.label || "--:--" : "--:--",
          sub: "End of solar exposure",
        },
      ];
      break;
    }

    case "wind": {
      const maxGust24 = next24.length
        ? Math.max(...next24.map((h) => h.windGusts))
        : w.windGusts;
      kickerEl.textContent = "WIND & GUST OUTLOOK";
      titleEl.textContent = "Surface Wind & Gusts";
      primaryEl.textContent = formatWind(w.windSpeed);
      badgeEl.textContent = `${compassDirection(w.windDirection)} (${w.windDirection}°)`;
      narrativeEl.textContent = `Winds from the ${compassDirection(
        w.windDirection
      )} at ${formatWind(w.windSpeed)}, with gusts reaching ${formatWind(
        w.windGusts
      )} (24h peak gusts ${formatWind(maxGust24)}).`;
      chartMode = "wind";
      jumpLabel = "View Wind Speed on 10-Day Timeline ↗";
      stats = [
        { label: "Sustained Wind", val: formatWind(w.windSpeed), sub: "Surface average" },
        { label: "Current Gusts", val: formatWind(w.windGusts), sub: "Instantaneous peak" },
        { label: "24-Hour Peak Gust", val: formatWind(maxGust24), sub: "Forecast peak" },
        {
          label: "Direction",
          val: `${w.windDirection}° ${compassDirection(w.windDirection)}`,
          sub: "Wind origin",
        },
      ];
      break;
    }

    case "humidity": {
      const { humidex, vaporPressureHpa } = calculateHumidex(
        w.temperature,
        w.dewPoint,
        w.humidity
      );
      const hRounded = Math.round(humidex);
      const hTier = humidexComfortTier(hRounded);
      kickerEl.textContent = "MOISTURE & COMFORT";
      titleEl.textContent = "Humidity & Dew Point";
      primaryEl.textContent = `${Math.round(w.humidity)}%`;
      badgeEl.textContent = `Dew ${formatTemp(w.dewPoint, true)}`;
      narrativeEl.textContent = `Relative humidity is ${Math.round(w.humidity)}% with a dew point of ${formatTemp(
        w.dewPoint,
        true
      )}. Perceived heat comfort is ${hRounded} (${hTier.label.toLowerCase()}).`;
      chartMode = "dew";
      jumpLabel = "View Dew Point on 10-Day Timeline ↗";
      stats = [
        { label: "Rel Humidity", val: `${Math.round(w.humidity)}%`, sub: "Saturation ratio" },
        { label: "Dew Point", val: formatTemp(w.dewPoint, true), sub: muggyDescription(w.dewPoint) },
        { label: "Comfort Index", val: `${hRounded}`, sub: hTier.label },
        { label: "Vapor Pressure", val: `${vaporPressureHpa.toFixed(1)} hPa`, sub: "Moisture tension" },
      ];
      break;
    }

    case "visibility": {
      const visStr = state.useImperial
        ? `${(w.visibilityKm * 0.621371).toFixed(1)} mi`
        : `${w.visibilityKm.toFixed(1)} km`;
      kickerEl.textContent = "SURFACE VISIBILITY";
      titleEl.textContent = "Visibility";
      primaryEl.textContent = visStr;
      badgeEl.textContent = w.visibilityKm >= 9.6 ? "Clear Horizon" : "Reduced";
      narrativeEl.textContent = `Horizontal visibility is ${visStr} with ${Math.round(w.cloudCover)}% sky cloud cover.`;
      chartMode = "visibility";
      jumpLabel = "View Visibility on 10-Day Timeline ↗";
      stats = [
        { label: "Visibility", val: visStr, sub: "Horizontal optical range" },
        { label: "Cloud Cover", val: `${Math.round(w.cloudCover)}%`, sub: "Sky coverage" },
        { label: "Dew Point", val: formatTemp(w.dewPoint, true), sub: "Moisture threshold" },
        { label: "Clarity", val: w.visibilityKm >= 14.5 ? "Excellent" : "Moderate", sub: "Air transparency" },
      ];
      break;
    }

    case "solar": {
      const srParts = parseClockParts(w.sunrise);
      const ssParts = parseClockParts(w.sunset);
      const sr = srParts ? srParts.label : "--:--";
      const ss = ssParts ? ssParts.label : "--:--";
      let dayLenStr = "--";
      if (srParts && ssParts) {
        const diffMin = ssParts.totalMin - srParts.totalMin;
        if (diffMin > 0) {
          dayLenStr = `${Math.floor(diffMin / 60)}h ${diffMin % 60}m`;
        }
      }
      const cape = Math.round(w.cape || 0);
      kickerEl.textContent = "SUNRISE, SUNSET & GOLDEN HOUR";
      titleEl.textContent = "Sunrise & Sunset";
      primaryEl.textContent = sr;
      badgeEl.textContent = `Sunset ${ss}`;
      narrativeEl.textContent = `Total daylight spans ${dayLenStr} today. Convective energy is ${cape} J/kg (${
        cape < 300 ? "stable atmosphere" : cape < 1000 ? "marginal instability" : "strong updraft potential"
      }).`;
      chartMode = "clouds";
      jumpLabel = "View Cloud Cover on 10-Day Timeline ↗";
      stats = [
        { label: "Sunrise", val: sr, sub: "Local horizon" },
        { label: "Sunset", val: ss, sub: "Local horizon" },
        { label: "Total Daylight", val: dayLenStr, sub: "Solar photoperiod" },
        { label: "Atmospheric Energy", val: `${cape} J/kg`, sub: "Convective potential" },
      ];
      break;
    }

    case "pressure": {
      kickerEl.textContent = "BAROMETRIC PRESSURE";
      titleEl.textContent = "Sea-Level Pressure";
      primaryEl.textContent = formatPressure(w.pressure);
      badgeEl.textContent = w.pressure >= 1018 ? "High Pressure" : w.pressure <= 1008 ? "Low Pressure" : "Steady";
      narrativeEl.textContent = `Barometric pressure is ${formatPressure(
        w.pressure
      )}. Tracking the 24-hour and 10-day pressure curve helps spot approaching fronts and ridges.`;
      chartMode = "pressure";
      jumpLabel = "View Pressure on 10-Day Timeline ↗";
      stats = [
        { label: "Current Pressure", val: formatPressure(w.pressure), sub: "Sea-level adjusted" },
        { label: "Hectopascals", val: `${Math.round(w.pressure)} hPa`, sub: "Standard metric" },
        { label: "Inches Hg", val: `${(w.pressure * 0.02953).toFixed(2)} inHg`, sub: "Altimeter setting" },
        { label: "Elevation", val: `${Math.round(w.elevation)} m`, sub: "Local station altitude" },
      ];
      break;
    }

    case "precip": {
      const pop = Math.round(w.hourly?.[0]?.precipProb ?? 0);
      const rates = Array.isArray(w.minuteRates) ? w.minuteRates : [0];
      const maxRate = Math.max(...rates, 0);
      const precipPhase = String(w.precipType || w.hourly?.[0]?.precipType || "").toLowerCase();
      const isSleetOrMix =
        precipPhase === "sleet" ||
        precipPhase.includes("mix") ||
        precipPhase.includes("ice") ||
        precipPhase.includes("freez") ||
        w.condition?.key === "sleet" ||
        /sleet|mix|freez/i.test(w.condition?.label || "");
      const isSnowPhase = !isSleetOrMix && (precipPhase === "snow" || w.condition?.key === "snow");
      const isWintry = isSleetOrMix || isSnowPhase;
      const chanceLabel = isSleetOrMix ? "Precip Chance" : isSnowPhase ? "Snow Chance" : "Rain Chance";
      const currentlyWet = (rates[0] || 0) >= 0.08;
      const stopIdx = currentlyWet ? rates.findIndex((r, idx) => idx > 0 && r < 0.08) : -1;
      const laterWetHours = (w.hourly || []).slice(1, 24).filter((h) => (h?.precipProb || 0) >= 50);
      const laterPeakHour = laterWetHours.reduce(
        (best, h) => (!best || (h.precipProb || 0) > (best.precipProb || 0) ? h : best),
        null
      );
      kickerEl.textContent = isWintry ? "WINTER PRECIPITATION OUTLOOK" : "PRECIPITATION OUTLOOK";
      titleEl.textContent = "24h Precipitation";
      primaryEl.textContent = formatPrecipAmount(w.daily?.[0]?.precipSumMm ?? 0);
      badgeEl.textContent =
        maxRate >= 0.08
          ? `${formatPrecipRate(maxRate)} ${isWintry ? "Liq. Peak" : "Peak"}`
          : `${pop}% Chance Now`;
      if (currentlyWet && stopIdx > 0 && laterPeakHour) {
        const peakTime = laterPeakHour.timeLabel || "later";
        narrativeEl.textContent = `Current band easing in ${stopIdx} min (60m peak ${formatPrecipRate(maxRate)}${isWintry ? " liquid" : ""}). Additional rounds likely later (up to ${Math.round(laterPeakHour.precipProb)}% around ${peakTime}).`;
      } else if (maxRate >= 0.08) {
        narrativeEl.textContent = `Active ${isSleetOrMix ? "wintry mix" : isSnowPhase ? "snow" : "precipitation"} expected, with a 60-minute peak ${isWintry ? "liquid " : ""}rate of ${formatPrecipRate(maxRate)}.`;
      } else {
        narrativeEl.textContent = `Current ${pop}% chance of precipitation with dry radar conditions expected over the next hour.`;
      }
      chartMode = "precip";
      jumpLabel = `View ${chanceLabel} on 10-Day Timeline ↗`;
      stats = [
        { label: `Current ${chanceLabel}`, val: `${pop}%`, sub: "Precipitation probability" },
        {
          label: isWintry ? "60m Peak Liquid" : "60m Peak Rate",
          val: formatPrecipRate(maxRate),
          sub: isWintry ? "Liquid-equivalent radar rate" : "Minute-by-minute radar",
        },
        {
          label: "24h Liquid Total",
          val: formatPrecipAmount(w.daily?.[0]?.precipSumMm ?? 0),
          sub: "Expected accumulation",
        },
        {
          label: "Dew Point Spread",
          val: formatTemp(Math.max(0, w.temperature - w.dewPoint)),
          sub: "Lower spread = higher saturation",
        },
      ];
      break;
    }

    case "storm": {
      const st = calcStormThreatMetrics(w);
      kickerEl.textContent = "STORM OUTLOOK";
      titleEl.textContent = "Storm Risk";
      primaryEl.textContent = `${st.threatScore}%`;
      badgeEl.textContent = `${st.category} Risk`;
      sheet.style.setProperty("--modal-accent", st.threatScore >= 52 ? "#fb7185" : st.threatScore >= 30 ? "#fbbf24" : "#34d399");
      narrativeEl.textContent = `Storm threat is ${st.category.toLowerCase()} (${st.threatScore}%) with a ${st.lightningProbPct}% chance of lightning nearby.`;
      chartMode = "precip";
      jumpLabel = "View Rain Chance on 10-Day Timeline ↗";
      stats = [
        { label: "Storm Risk", val: `${st.threatScore}% (${st.category})`, sub: "Convective index" },
        { label: "Lightning Chance", val: `${st.lightningProbPct}%`, sub: "Electrical activity" },
        { label: "Peak Gusts", val: formatWind(w.windGusts), sub: "Surface gust envelope" },
        { label: "Storm Energy", val: w.cape >= 1500 ? "High Energy" : w.cape >= 500 ? "Moderate Energy" : w.cape >= 150 ? "Low Energy" : "Stable", sub: `${Math.round(w.cape || 0)} J/kg` },
      ];
      break;
    }

    case "pollen": {
      const pol = calcPollenMetrics(w);
      kickerEl.textContent = "ALLERGEN OUTLOOK";
      titleEl.textContent = "Pollen & Allergens";
      primaryEl.textContent = pol.isOffSeason ? "Off-Season" : `${pol.index} / 12`;
      badgeEl.textContent = pol.category;
      sheet.style.setProperty("--modal-accent", pol.index >= 8 ? "#fb7185" : pol.index >= 5 ? "#fbbf24" : "#34d399");
      narrativeEl.textContent = pol.isOffSeason
        ? "Pollen is dormant during cold weather."
        : `Overall allergen index is ${pol.index} (${pol.category.toLowerCase()}), primarily driven by ${pol.dominantType.toLowerCase()}.`;
      chartMode = "wind";
      jumpLabel = "View Wind Dispersion on 10-Day Timeline ↗";
      stats = [
        { label: "Allergen Index", val: pol.isOffSeason ? "Dormant" : `${pol.index} / 12`, sub: pol.category },
        { label: "Primary Driver", val: pol.dominantType, sub: "Seasonal allergen" },
        { label: "Air Mixing", val: w.windSpeed > 13 ? "Breezy" : "Calm", sub: formatWind(w.windSpeed) },
        { label: "Humidity", val: `${Math.round(w.humidity)}%`, sub: "Spore suspension" },
      ];
      break;
    }

    case "lightning": {
      const lt = calcLightningProximityMetrics(w);
      const st = calcStormThreatMetrics(w);
      kickerEl.textContent = "LIGHTNING DETECTION";
      titleEl.textContent = "Lightning Proximity";
      primaryEl.textContent = lt.nearestMiles !== null ? formatDistanceValue(lt.nearestMiles / 0.621371) : "No Close Strikes";
      badgeEl.textContent = lt.statusLabel;
      sheet.style.setProperty("--modal-accent", lt.nearestMiles !== null && lt.nearestMiles <= 12 ? "#fb7185" : "#fbbf24");
      narrativeEl.textContent =
        lt.nearestMiles !== null
          ? `Nearest strike detected ${formatDistanceValue(lt.nearestMiles / 0.621371)} away, with ${lt.strikes24h} strikes recorded nearby.`
          : `No active lightning strikes detected nearby (${st.lightningProbPct}% lightning risk).`;
      chartMode = "precip";
      jumpLabel = "View Rain Chance on 10-Day Timeline ↗";
      stats = [
        { label: "Nearest Strike", val: lt.nearestMiles !== null ? formatDistanceValue(lt.nearestMiles / 0.621371) : "All Clear", sub: "Detection network" },
        { label: "24h Strikes", val: String(lt.strikes24h), sub: "Local sector count" },
        { label: "Lightning Risk", val: `${st.lightningProbPct}%`, sub: st.category },
        { label: "Storm Gusts", val: formatWind(w.windGusts), sub: "Outflow wind" },
      ];
      break;
    }

    case "stargazing": {
      const sg = calcStargazingMetrics(w);
      const lun = getMoonView(w);
      kickerEl.textContent = "NIGHT SKY OUTLOOK";
      titleEl.textContent = "Stargazing";
      primaryEl.textContent = `${sg.score}% Viewable`;
      badgeEl.textContent = sg.seeingLabel === "Obscured" ? "Sky Obscured" : `${sg.seeingLabel} Seeing`;
      sheet.style.setProperty("--modal-accent", "#a78bfa");
      narrativeEl.textContent = `${sg.rating} night-sky viewing (${sg.score}% viewable) with ${Math.round(w.cloudCover)}% cloud cover and ${lun.illum}% moon illumination.`;
      chartMode = "clouds";
      jumpLabel = "View Cloud Cover on 10-Day Timeline ↗";
      stats = [
        { label: "Viewable Sky", val: `${sg.score}% (${sg.rating})`, sub: "Clarity score" },
        { label: "Cloud Cover", val: `${Math.round(w.cloudCover)}%`, sub: "Sky obscuration" },
        { label: "Moon Glare", val: `${lun.illum}% (${escapeHtml(lun.name)})`, sub: "Lunar brightness" },
        { label: "Seeing", val: sg.seeingLabel, sub: "Atmospheric steadiness" },
      ];
      break;
    }

    case "cloud_ceiling": {
      const cc = calcCloudCeilingFt(w);
      kickerEl.textContent = "AVIATION & SKY DECK";
      titleEl.textContent = "Cloud Base Ceiling";
      primaryEl.textContent = cc.label;
      badgeEl.textContent = cc.status;
      sheet.style.setProperty("--modal-accent", "#94a3b8");
      narrativeEl.textContent = `Estimated cloud base sits near ${cc.label} with ${Math.round(w.cloudCover)}% total sky coverage and ${formatDistanceValue(w.visibilityKm)} surface visibility.`;
      chartMode = "clouds";
      jumpLabel = "View Cloud Cover on 10-Day Timeline ↗";
      stats = [
        { label: "Cloud Ceiling", val: cc.label, sub: cc.status },
        { label: "Cloud Cover", val: `${Math.round(w.cloudCover)}%`, sub: "Integrated sky cover" },
        { label: "Visibility", val: formatDistanceValue(w.visibilityKm), sub: "Optical range" },
        { label: "Dew Point Spread", val: formatTemp(Math.max(0, w.temperature - w.dewPoint), true), sub: "Lifting condensation level" },
      ];
      break;
    }

    case "fire": {
      const fr = calcFireDangerMetrics(w);
      kickerEl.textContent = "FIRE WEATHER OUTLOOK";
      titleEl.textContent = "Fire Risk";
      primaryEl.textContent = `${fr.index} / 100`;
      badgeEl.textContent = `${fr.category} Risk`;
      sheet.style.setProperty("--modal-accent", fr.index >= 64 ? "#fb7185" : fr.index >= 35 ? "#f97316" : "#34d399");
      narrativeEl.textContent = `Fire danger is ${fr.category.toLowerCase()} (${fr.index}/100) with ${Math.round(w.humidity)}% humidity and gusts to ${formatWind(w.windGusts)}.`;
      chartMode = "wind";
      jumpLabel = "View Wind Speed on 10-Day Timeline ↗";
      stats = [
        { label: "Fire Danger", val: `${fr.index} (${fr.category})`, sub: "Spread index" },
        { label: "Rel Humidity", val: `${Math.round(w.humidity)}%`, sub: "Moisture deficit" },
        { label: "Surface Temp", val: formatTemp(w.temperature, true), sub: "Fuel warming" },
        { label: "Peak Gusts", val: formatWind(w.windGusts), sub: "Spread catalyst" },
      ];
      break;
    }

    case "moon": {
      const v = getMoonView(w);
      kickerEl.textContent = "LUNAR CYCLE";
      titleEl.textContent = "Moon Phase";
      primaryEl.classList.add("moon-hero");
      primaryEl.innerHTML = `${getMoonSVG(v)}<span>${escapeHtml(v.name)}</span>`;
      badgeEl.textContent = v.event || `${v.illum}% Illuminated`;
      badgeEl.classList.toggle("moon-gold-badge", Boolean(v.event));
      sheet.style.setProperty("--modal-accent", "#818cf8");
      narrativeEl.textContent = moonNarrative(v);
      chartMode = "clouds";
      jumpLabel = "View Night Cloud Cover on 10-Day Timeline ↗";
      stats = moonStats(v, w.cloudCover).map((s) => ({
        label: escapeHtml(s.label),
        val: escapeHtml(s.val),
        sub: escapeHtml(s.sub),
      }));
      moonChart = v.moon ? v : null;
      break;
    }

    case "stations": {
      kickerEl.textContent = "LOCAL STATION NETWORK";
      titleEl.textContent = "Weather Stations";
      primaryEl.textContent = `${formatTemp(w.temperature)} Avg`;
      badgeEl.textContent = `${w.nearbyStations?.length || 3} Local Stations`;
      sheet.style.setProperty("--modal-accent", "#38bdf8");
      narrativeEl.textContent = `Averaging hyperlocal surface conditions near ${state.location?.name || "your location"} (${w.localStationName || "Local Network"}).`;
      chartMode = "temp";
      jumpLabel = "View Temperature on 10-Day Timeline ↗";
      stats = [
        { label: "Station Temp", val: formatTemp(w.temperature, true), sub: "Local average" },
        { label: "Closest Station", val: w.localStationName || "Local Sensor", sub: "Primary reference" },
        { label: "Pressure", val: formatPressure(w.pressure), sub: "Sea-level adjusted" },
        { label: "Wind", val: formatWind(w.windSpeed), sub: compassDirection(w.windDirection) },
      ];
      break;
    }

    case "feelslike": {
      kickerEl.textContent = "APPARENT TEMPERATURE";
      titleEl.textContent = "Feels Like";
      primaryEl.textContent = formatTemp(w.feelsLike, true);
      badgeEl.textContent = `Air ${formatTemp(w.temperature)}`;
      sheet.style.setProperty("--modal-accent", "#fb923c");
      narrativeEl.textContent = `Apparent temperature feels like ${formatTemp(w.feelsLike, true)} compared to ${formatTemp(w.temperature, true)} air temperature due to wind and humidity.`;
      chartMode = "feels";
      jumpLabel = "View Feels Like on 10-Day Timeline ↗";
      stats = [
        { label: "Feels Like", val: formatTemp(w.feelsLike, true), sub: "Thermal sensation" },
        { label: "Actual Temp", val: formatTemp(w.temperature, true), sub: "2m air temperature" },
        { label: "Wind", val: formatWind(w.windSpeed), sub: "Wind chill factor" },
        { label: "Rel Humidity", val: `${Math.round(w.humidity)}%`, sub: "Heat index factor" },
      ];
      break;
    }

    case "dewpoint": {
      kickerEl.textContent = "ATMOSPHERIC MOISTURE";
      titleEl.textContent = "Dew Point";
      primaryEl.textContent = formatTemp(w.dewPoint, true);
      badgeEl.textContent = muggyDescription(w.dewPoint);
      sheet.style.setProperty("--modal-accent", "#2dd4bf");
      narrativeEl.textContent = `Dew point is ${formatTemp(w.dewPoint, true)} (${muggyDescription(w.dewPoint).toLowerCase()}) at ${Math.round(w.humidity)}% relative humidity.`;
      chartMode = "dew";
      jumpLabel = "View Dew Point on 10-Day Timeline ↗";
      stats = [
        { label: "Dew Point", val: formatTemp(w.dewPoint, true), sub: muggyDescription(w.dewPoint) },
        { label: "Rel Humidity", val: `${Math.round(w.humidity)}%`, sub: "Saturation level" },
        { label: "Air Temp", val: formatTemp(w.temperature, true), sub: "Dry bulb reading" },
        { label: "Temp/Dew Spread", val: formatTemp(Math.max(0, w.temperature - w.dewPoint)), sub: "Condensation margin" },
      ];
      break;
    }

    case "humidex": {
      const { humidex, vaporPressureHpa } = calculateHumidex(w.temperature, w.dewPoint, w.humidity);
      const hRounded = Math.round(humidex);
      const hTier = humidexComfortTier(hRounded);
      kickerEl.textContent = "THERMAL COMFORT";
      titleEl.textContent = "Heat Comfort";
      primaryEl.textContent = `${hRounded}`;
      badgeEl.textContent = hTier.label;
      sheet.style.setProperty("--modal-accent", "#2dd4bf");
      narrativeEl.textContent = `Heat comfort index is ${hRounded} (${hTier.label.toLowerCase()}) with a ${formatTemp(w.dewPoint, true)} dew point.`;
      chartMode = "dew";
      jumpLabel = "View Dew Point on 10-Day Timeline ↗";
      stats = [
        { label: "Comfort Index", val: String(hRounded), sub: hTier.label },
        { label: "Dew Point", val: formatTemp(w.dewPoint, true), sub: muggyDescription(w.dewPoint) },
        { label: "Vapor Pressure", val: `${vaporPressureHpa.toFixed(1)} hPa`, sub: "Moisture tension" },
        { label: "Rel Humidity", val: `${Math.round(w.humidity)}%`, sub: "Air saturation" },
      ];
      break;
    }

    case "ensemble":
    default: {
      const spreadVal = isTempCelsius() ? w.spreadC : w.spreadC * 1.8;
      const unit = isTempCelsius() ? "°C" : "°F";
      kickerEl.textContent = "FORECAST CONFIDENCE";
      titleEl.textContent = "Model Agreement";
      primaryEl.textContent = `${w.confidencePct}%`;
      badgeEl.textContent = `Spread ±${(spreadVal / 2).toFixed(1)}${unit}`;
      narrativeEl.textContent = `${w.confidencePct}% agreement across global weather models with a ±${(spreadVal / 2).toFixed(1)}${unit} temperature spread.`;
      chartMode = "temp";
      jumpLabel = "View Full 10-Day Forecast Curve ↗";
      stats = [];
      break;
    }
  }

  // Render 24-hour mini curve + model envelope inside the modal
  if (tileType === "moon" && chartSecEl && chartScrollEl) {
    chartSecEl.toggleAttribute("hidden", !moonChart);
    if (moonChart) {
      const { pass, up, nowMs, moon } = moonChart;
      const tonight = pass && (up || moonDaysUntil(pass.rise, nowMs, moon.computedAt) === 0);
      const headerEl = chartLabelEl?.parentElement;
      headerEl?.toggleAttribute("hidden", !pass);
      if (pass && chartLabelEl) chartLabelEl.textContent = `Height in the Sky${tonight ? " Tonight" : ""}`;
      if (pass && spreadBadgeEl) spreadBadgeEl.textContent = `Highest ${Math.round(pass.peakAltitude)}°`;
      delete chartScrollEl._hourlyData;
      chartScrollEl.classList.add("moon-sky-chart");
      chartScrollEl.scrollLeft = 0;
      chartScrollEl.innerHTML = (pass ? getMoonSkyChartSVG(moonChart) : "") + getMoonDistanceSVG(moonChart);
    }
  } else if (chartSecEl && chartScrollEl && next24.length) {
    chartSecEl.removeAttribute("hidden");
    const desc = getHourlyMetricDescriptor(chartMode);
    if (chartLabelEl) {
      chartLabelEl.textContent = `24-Hour ${desc.label} Curve + Model Envelope`;
    }
    if (spreadBadgeEl) {
      const spreads = next24
        .map((h) => desc.extract(h))
        .map((pt) => Math.max(0, Number(pt.max ?? pt.val) - Number(pt.min ?? pt.val)))
        .filter(Number.isFinite);
      const avgSpread = spreads.length
        ? spreads.reduce((a, b) => a + b, 0) / spreads.length
        : 0;
      spreadBadgeEl.textContent =
        avgSpread > 0.005 ? `Avg Spread ${desc.formatSpread(avgSpread)}` : "Model Envelope";
    }
    renderHourlyCurveIntoContainer(chartScrollEl, next24, chartMode, {
      showNowOnFirst: true,
      showDayDividers: true,
      colW: chartMode === "visibility" || chartMode === "pressure" ? 64 : 56,
      H: 152,
    });
  } else {
    if (chartSecEl) chartSecEl.setAttribute("hidden", "");
    if (spreadBadgeEl) spreadBadgeEl.textContent = "Model Envelope";
  }

  // Render structured sub-metrics breakdown cards (or full 4-model breakout for ensemble)
  if (statsGridEl) {
    if (tileType === "ensemble") {
      const unit = state.useImperial ? "°F" : "°C";
      statsGridEl.innerHTML = (w.ensembleModels || [])
        .map((m) => {
          const deltaVal = state.useImperial ? (m.deltaC ?? 0) * 1.8 : m.deltaC ?? 0;
          const absDelta = Math.abs(deltaVal);
          const deltaLabel =
            absDelta < 0.15
              ? "Consensus"
              : `Δ ${deltaVal > 0 ? "+" : ""}${deltaVal.toFixed(1)}${unit}`;
          const alignPct = m.alignmentPct ?? w.confidencePct;
          const toneClass =
            alignPct >= 93 ? "aligned" : alignPct >= 86 ? "moderate" : "divergent";
          const pop = Math.round(m.precipProb ?? 0);
          return `
        <div class="ensemble-pill-box">
          <div class="ensemble-model-name">
            <span>${m.name}</span>
          </div>
          <div class="ensemble-model-temp-row">
            <span class="ensemble-model-temp">${formatTemp(m.temp, true)}</span>
            <span class="confidence-source-delta ${toneClass}">${deltaLabel}</span>
          </div>
          <div class="ensemble-model-score-row">
            <div class="ensemble-score-track">
              <div class="ensemble-score-fill ${toneClass}" style="width: ${alignPct}%"></div>
            </div>
            <span class="ensemble-score-pct ${toneClass}">${alignPct}% Aligned</span>
          </div>
          <div class="ensemble-model-meta">PoP ${pop}% &bull; ${formatPrecipAmount(
            m.precip
          )}/hr</div>
        </div>
      `;
        })
        .join("");
    } else {
      statsGridEl.innerHTML = stats
        .map(
          (s) => `
      <div class="tile-stat-box">
        <span class="tile-stat-label">${s.label}</span>
        <span class="tile-stat-val">${s.val}</span>
        <span class="tile-stat-sub">${s.sub}</span>
      </div>
    `
        )
        .join("");
    }
  }

  if (jumpBtnEl) {
    jumpBtnEl.textContent = jumpLabel;
    jumpBtnEl.onclick = () => {
      closeTileDetailModal();
      setTimeout(() => jumpToTimelineMetric(chartMode), 140);
    };
  }

  document.body.classList.add("modal-open");
  modal.removeAttribute("hidden");
}

/* Certified High-Res Time-of-Day + Weather Ambient Atmosphere Engine */
const SKY_SPRITE_NAMES = [
  "cloud_cumulus_1_shadow",
  "cloud_cumulus_1_mid",
  "cloud_cumulus_1_rim",
  "cloud_cumulus_2_shadow",
  "cloud_cumulus_2_mid",
  "cloud_cumulus_2_rim",
  "cloud_cirrus_1",
  "cloud_storm_1_shadow",
  "cloud_storm_1_rim",
  "fog_veil_1",
  "fog_veil_2",
  "snow_crystal_1",
  "snow_crystal_2",
  "snow_bokeh",
];

function deterministicSkyUnit(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const STAR_SPECTRAL_COLORS = [
  "#f8fbff",
  "#f8fbff",
  "#dceeff",
  "#eef6ff",
  "#fff7e6",
  "#ffe6c4",
  "#cfe6ff",
];

function buildAstrophotographyStarfield() {
  const stars = [];
  const totalStars = 138;
  for (let i = 0; i < totalStars; i++) {
    const roll = deterministicSkyUnit(i * 19 + 5);
    const bandShift = Math.sin(deterministicSkyUnit(i * 7 + 3) * Math.PI * 2) * 8;
    const xPct = skyClamp(deterministicSkyUnit(i * 37 + 11) * 96 + 2, 1.5, 98.5);
    let yPct = deterministicSkyUnit(i * 61 + 29) * 68 + 1.5;
    if (roll < 0.25) {
      const along = xPct / 100;
      const bandCenterY = 44 - along * 26 + bandShift;
      yPct = skyClamp(bandCenterY + (deterministicSkyUnit(i * 89 + 41) - 0.5) * 20, 2, 70);
    }

    let tier;
    let r;
    let haloR;
    let mag;
    if (i < 8) {
      tier = "hero";
      r = 1.45 + deterministicSkyUnit(i * 23 + 9) * 0.55;
      haloR = 6.5 + deterministicSkyUnit(i * 29 + 3) * 2.5;
      mag = 0.88 + deterministicSkyUnit(i * 31 + 17) * 0.12;
    } else if (i < 26) {
      tier = "bright";
      r = 1.05 + deterministicSkyUnit(i * 41 + 13) * 0.35;
      haloR = 3.8 + deterministicSkyUnit(i * 43 + 7) * 1.6;
      mag = 0.68 + deterministicSkyUnit(i * 47 + 19) * 0.24;
    } else if (i < 86) {
      tier = "field";
      r = 0.62 + deterministicSkyUnit(i * 53 + 23) * 0.34;
      haloR = 2.0 + deterministicSkyUnit(i * 59 + 11) * 1.0;
      mag = 0.42 + deterministicSkyUnit(i * 67 + 29) * 0.28;
    } else {
      tier = "dust";
      r = 0.34 + deterministicSkyUnit(i * 71 + 31) * 0.26;
      haloR = 0;
      mag = 0.16 + deterministicSkyUnit(i * 73 + 37) * 0.22;
    }

    const spectralIdx = Math.floor(deterministicSkyUnit(i * 83 + 13) * STAR_SPECTRAL_COLORS.length);
    const color =
      tier === "dust"
        ? i % 2 === 0
          ? "#dceeff"
          : "#e2e8f0"
        : STAR_SPECTRAL_COLORS[spectralIdx];
    const groupRoll = deterministicSkyUnit(i * 97 + 43);
    const group =
      tier === "dust" || groupRoll < 0.36 ? "steady" : i % 5;

    stars.push({ id: i, xPct, yPct, r, haloR, mag, tier, color, group });
  }
  return stars;
}

const atmosphereCanvas = {
  sprites: {},
  tintedCache: new Map(),
  stars: [],
  sunMotes: [],
  rainDrops: [],
  rainHeavyDrops: [],
  snowFlakes: [],
  boltSeed: 1,
  currentBolt: null,
  boltStartAt: 0,
  nextLightningAt: 0,
  lightningActive: false,
  lastWidth: 0,
  _canvas: null,
  _reduced: false,
  dpr: 1,
  w: 0,
  h: 0,

  loadSprites() {
    const embedded = window.__ZUS_SKY_SPRITES || {};
    SKY_SPRITE_NAMES.forEach((name) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (this._reduced && this._canvas) {
          this.render(this._canvas, performance.now(), true);
        }
      };
      img.src = embedded[name] || `assets/sky/${name}.png`;
      this.sprites[name] = img;
    });
  },

  getTintedSprite(name, tintHex) {
    const img = this.sprites[name];
    if (!img || !img.complete || !img.naturalWidth) return null;
    if (!tintHex) return img;
    const key = `${name}|${tintHex}`;
    if (this.tintedCache.has(key)) return this.tintedCache.get(key);
    if (this.tintedCache.size > 96) {
      const firstKey = this.tintedCache.keys().next().value;
      this.tintedCache.delete(firstKey);
    }
    const off = document.createElement("canvas");
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);
    octx.globalCompositeOperation = "source-in";
    octx.fillStyle = tintHex;
    octx.fillRect(0, 0, off.width, off.height);
    this.tintedCache.set(key, off);
    return off;
  },

  buildPrecipPools(W, H) {
    const makePool = (visibleDensity) => {
      const count = Math.max(visibleDensity, Math.round(visibleDensity * Math.max(1, W / 640)));
      return Array.from({ length: count }, (_, i) => {
        const layer = i < count * 0.35 ? 0 : i < count * 0.78 ? 1 : 2;
        return {
          baseX: deterministicSkyUnit(i * 13 + 7) * (W + 320),
          baseY: deterministicSkyUnit(i * 29 + 19) * Math.max(H * 0.55, 340),
          length: layer === 0 ? 15 : layer === 1 ? 23 : 32,
          width: layer === 0 ? 0.72 : layer === 1 ? 1.15 : 1.75,
          opacity: layer === 0 ? 0.22 : layer === 1 ? 0.42 : 0.3,
        };
      });
    };
    this.rainDrops = makePool(40);
    this.rainHeavyDrops = makePool(68);
  },

  init() {
    const canvas = document.getElementById("atmosphere-canvas");
    if (!canvas) return;
    this._canvas = canvas;
    this.loadSprites();

    this.stars = buildAstrophotographyStarfield();
    this.sunMotes = Array.from({ length: 18 }, (_, i) => ({
      xPct: deterministicSkyUnit(i * 41 + 13) * 88 + 6,
      yPct: deterministicSkyUnit(i * 67 + 29) * 90 + 5,
      r: 1.6 + deterministicSkyUnit(i * 19 + 5) * 3.0,
      opacity: 0.22 + deterministicSkyUnit(i * 31 + 17) * 0.28,
    }));
    this.snowFlakes = Array.from({ length: 58 }, (_, i) => {
      const depth = i < 22 ? 0 : i < 38 ? 1 : i < 50 ? 2 : 3;
      return {
        xPct: deterministicSkyUnit(i * 37 + 11) * 94 + 3,
        yPct: deterministicSkyUnit(i * 53 + 23) * 96 + 2,
        size: depth === 0 ? 2.3 : depth === 1 ? 10.5 : depth === 2 ? 16 : 23,
        opacity: depth === 0 ? 0.46 : depth === 1 ? 0.72 : depth === 2 ? 0.88 : 0.32,
        depth,
        variant: i % 2,
        rotDeg: (i * 23) % 60,
      };
    });

    const resize = () => {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.25);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      canvas.width = Math.round(this.w * this.dpr);
      canvas.height = Math.round(this.h * this.dpr);
      if (Math.abs(this.w - this.lastWidth) > 40 || !this.rainDrops.length) {
        this.lastWidth = this.w;
        this.buildPrecipPools(this.w, this.h);
      }
    };
    window.addEventListener("resize", resize, { passive: true });
    resize();

    this.nextLightningAt = performance.now() + 1500;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = null;

    const tick = (now) => {
      rafId = null;
      if (document.hidden || document.visibilityState !== "visible") {
        return;
      }
      this._reduced = reducedMotionQuery.matches;
      this.render(canvas, now, this._reduced);
      if (!this._reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const syncMotionLoop = () => {
      this._reduced = reducedMotionQuery.matches;
      const visible = !document.hidden && document.visibilityState === "visible";
      if (!visible) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        return;
      }
      if (this._reduced) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        this.render(canvas, performance.now(), true);
        return;
      }
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener("visibilitychange", syncMotionLoop);
    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", syncMotionLoop);
    } else if (typeof reducedMotionQuery.addListener === "function") {
      reducedMotionQuery.addListener(syncMotionLoop);
    }
    syncMotionLoop();
  },

  drawDiamondFlare(ctx, cx, cy, size, fillStyle, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size);
    ctx.quadraticCurveTo(cx, cy, cx + size, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + size);
    ctx.quadraticCurveTo(cx, cy, cx - size, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  drawPolyline(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  },

  computeLightningAlpha(elapsedMs) {
    if (elapsedMs < 0) return 0;
    if (elapsedMs < 42) return (elapsedMs / 42) * 0.95;
    if (elapsedMs < 100) return 0.95 - ((elapsedMs - 42) / 58) * 0.75;
    if (elapsedMs < 144) return 0.2 + ((elapsedMs - 100) / 44) * 0.68;
    if (elapsedMs < 198) return 0.88 - ((elapsedMs - 144) / 54) * 0.72;
    if (elapsedMs < 250) return 0.16 + ((elapsedMs - 198) / 52) * 0.3;
    if (elapsedMs < 670) return Math.max(0, 0.46 * (1 - (elapsedMs - 250) / 420));
    return 0;
  },

  render(canvas, now = performance.now(), reduced = false) {
    const ctx = canvas.getContext("2d");
    const W = this.w || window.innerWidth;
    const H = this.h || window.innerHeight;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Calm neutral glow while initial telemetry resolves
    if (document.body.classList.contains("is-loading") || !state.weather) {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.38, Math.min(W, H) * 0.45);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.045)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      return;
    }

    const w = state.weather;
    const sky = state.skyAppearance || resolveSkyAppearanceForWeather(w);
    const t = reduced ? 0 : now;
    const triSin = (periodMs) => 0.5 - 0.5 * Math.cos((t / periodMs) * Math.PI * 2);

    // Solar coordinates
    const elNorm = Math.max(0, Math.min(1, (sky.solar.elevationDeg + 10) / 46));
    const sunX = sky.solar.isPM ? W * (0.56 + (1 - elNorm) * 0.24) : W * (0.44 - (1 - elNorm) * 0.24);
    const sunY = Math.max(H * 0.18, Math.min(H * 0.78, H * (0.76 - elNorm * 0.44)));

    // 1. Night Sky: Subtle Milky Way + 138-Star Astrophotography Field
    if (sky.starOpacity > 0.015) {
      const breath = triSin(4600);
      if (sky.starOpacity > 0.45 && sky.effectiveCloud < 30) {
        const milkyAlphaScale = 0.85 + breath * 0.15;
        const swayX = (triSin(5600) - 0.5) * 14;
        ctx.save();
        ctx.translate(W * 0.48 + swayX, H * 0.24);
        ctx.rotate((-21 * Math.PI) / 180);
        ctx.scale(W * 0.68, H * 0.14);
        const mwOut = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        mwOut.addColorStop(0, `rgba(148, 163, 184, ${(0.055 * sky.starOpacity * milkyAlphaScale).toFixed(4)})`);
        mwOut.addColorStop(0.48, `rgba(96, 165, 250, ${(0.028 * sky.starOpacity * milkyAlphaScale).toFixed(4)})`);
        mwOut.addColorStop(1, "rgba(59, 130, 246, 0)");
        ctx.fillStyle = mwOut;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(W * 0.52 + swayX, H * 0.22);
        ctx.rotate((-21 * Math.PI) / 180);
        ctx.scale(W * 0.44, H * 0.065);
        const mwCore = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        mwCore.addColorStop(0, `rgba(226, 232, 240, ${(0.048 * sky.starOpacity * milkyAlphaScale).toFixed(4)})`);
        mwCore.addColorStop(0.55, `rgba(203, 213, 225, ${(0.018 * sky.starOpacity * milkyAlphaScale).toFixed(4)})`);
        mwCore.addColorStop(1, "rgba(147, 197, 253, 0)");
        ctx.fillStyle = mwCore;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const groupOpacities = {
        steady: sky.starOpacity,
        0: sky.starOpacity * (0.28 + triSin(1700) * 0.72),
        1: sky.starOpacity * (0.38 + (1 - triSin(2300)) * 0.62),
        2: sky.starOpacity * (0.22 + triSin(2950) * 0.78),
        3: sky.starOpacity * (0.34 + (1 - triSin(3700)) * 0.66),
        4: sky.starOpacity * (0.24 + triSin(1450) * 0.76),
      };

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const gOp = groupOpacities[s.group] ?? sky.starOpacity;
        if (gOp <= 0.01) continue;
        const sx = (s.xPct / 100) * W;
        const sy = (s.yPct / 100) * H;

        if (s.tier !== "dust" && s.haloR > 0) {
          const isWarm = s.color === "#fff7e6" || s.color === "#ffe6c4";
          const psfGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.haloR);
          psfGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * s.mag * gOp).toFixed(3)})`);
          psfGrad.addColorStop(0.26, `${isWarm ? "rgba(254, 243, 199," : "rgba(219, 234, 254,"} ${(0.34 * s.mag * gOp).toFixed(3)})`);
          psfGrad.addColorStop(0.62, `${isWarm ? "rgba(253, 230, 138," : "rgba(147, 197, 253,"} ${(0.08 * s.mag * gOp).toFixed(3)})`);
          psfGrad.addColorStop(1, "rgba(147, 197, 253, 0)");
          ctx.fillStyle = psfGrad;
          ctx.beginPath();
          ctx.arc(sx, sy, s.haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.tier === "hero") {
          const flareGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 5.2);
          flareGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          flareGrad.addColorStop(0.35, "rgba(224, 242, 254, 0.45)");
          flareGrad.addColorStop(1, "rgba(224, 242, 254, 0)");
          this.drawDiamondFlare(ctx, sx, sy, 5.2, flareGrad, 0.58 * s.mag * gOp);
        }

        ctx.save();
        ctx.globalAlpha = Math.min(1, s.mag + (s.tier === "dust" ? 0 : 0.08)) * gOp;
        ctx.fillStyle = s.tier === "hero" || s.tier === "bright" ? "#ffffff" : s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Sunlit Sky: Mie Solar Corona, Dual Swaying Sunbeams & Rising Sunlit Motes
    const hasSun = sky.sunRayOpacity > 0.015 && !sky.isActiveRain && !sky.isFog;
    if (hasSun) {
      const pulseA = triSin(4400);
      const pulseB = triSin(5900);
      const sunMieRadius = Math.min(W, H) * 0.34 * (0.93 + pulseA * 0.15);
      const haloAlpha = (0.74 + pulseA * 0.26) * sky.sunRayOpacity;

      const mieGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunMieRadius);
      mieGrad.addColorStop(0, `rgba(255, 249, 235, ${(0.52 * haloAlpha).toFixed(3)})`);
      mieGrad.addColorStop(0.34, hexWithAlpha(sky.glow, 0.24 * haloAlpha));
      mieGrad.addColorStop(0.7, hexWithAlpha(sky.glow, 0.07 * haloAlpha));
      mieGrad.addColorStop(1, hexWithAlpha(sky.glow, 0));
      ctx.fillStyle = mieGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunMieRadius, 0, Math.PI * 2);
      ctx.fill();

      // Sunbeams Layer A (downward crepuscular fan)
      ctx.save();
      ctx.globalAlpha = (0.48 + pulseA * 0.42) * sky.sunRayOpacity;
      ctx.translate(sunX, sunY);
      ctx.rotate(((-5.2 + pulseA * 10.4) * Math.PI) / 180);
      [-32, -12, 8, 28].forEach((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const bx = Math.sin(rad) * H * 0.3;
        const by = Math.cos(rad) * H * 0.34;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-rad);
        ctx.scale(W * (0.045 + (idx % 2) * 0.015), H * 0.46);
        const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        bg.addColorStop(0, hexWithAlpha(sky.cloud, 0.15));
        bg.addColorStop(0.52, hexWithAlpha(sky.cloud, 0.055));
        bg.addColorStop(1, hexWithAlpha(sky.cloud, 0));
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();

      // Sunbeams Layer B (downward secondary shimmer)
      ctx.save();
      ctx.globalAlpha = (0.86 - pulseB * 0.45) * sky.sunRayOpacity;
      ctx.translate(sunX, sunY);
      ctx.rotate(((4.4 - pulseB * 8.8) * Math.PI) / 180);
      [-22, -2, 18].forEach((deg) => {
        const rad = (deg * Math.PI) / 180;
        const bx = Math.sin(rad) * H * 0.27;
        const by = Math.cos(rad) * H * 0.3;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-rad);
        ctx.scale(W * 0.055, H * 0.42);
        const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        bg.addColorStop(0, "rgba(255, 249, 235, 0.12)");
        bg.addColorStop(0.55, hexWithAlpha(sky.glow, 0.04));
        bg.addColorStop(1, hexWithAlpha(sky.glow, 0));
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();

      // Rising Sunlit Motes (18 delicate particles)
      const isWarmSun =
        sky.solar.dominantPhase === "eveningGolden" ||
        sky.solar.dominantPhase === "sunset" ||
        sky.solar.dominantPhase === "morningGolden";
      const moteRgb = isWarmSun ? "254, 243, 199" : "255, 251, 235";
      const moteYShift = ((t % 11000) / 11000) * H;
      const moteSway = (triSin(5600) - 0.5) * 22;
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        const mx = (m.xPct / 100) * W + moteSway;
        const my = (((m.yPct / 100) * H - moteYShift) % H + H) % H;
        const rad = m.r * 1.15;
        const mg = ctx.createRadialGradient(mx, my, 0, mx, my, rad);
        mg.addColorStop(0, `rgba(${moteRgb}, ${(0.48 * m.opacity * sky.sunRayOpacity).toFixed(3)})`);
        mg.addColorStop(0.42, `rgba(${moteRgb}, ${(0.16 * m.opacity * sky.sunRayOpacity).toFixed(3)})`);
        mg.addColorStop(1, `rgba(${moteRgb}, 0)`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Seamless 2-Tile Parallax Horizontal Cloud & Fog Sprite Flow
    const showStormDeck = sky.isActiveRain || sky.isHeavy || sky.atmosphere === "overcast";
    const showCumulus =
      !sky.isFog &&
      !showStormDeck &&
      (sky.effectiveCloud >= 18 || sky.atmosphere === "partlyCloudy" || sky.isSnow);
    const showCirrus = !sky.isFog && !sky.isActiveRain && !sky.isHeavy && sky.effectiveCloud >= 8;

    if (showCirrus || showCumulus || showStormDeck || sky.isFog) {
      const fastMs = sky.windMph > 16 ? 15000 : 26000;
      const slowMs = sky.windMph > 16 ? 24000 : 42000;
      const wrapW = Math.ceil(Math.max(W * 1.5, 920));
      const slowShift = ((t % slowMs) / slowMs) * wrapW;
      const fastShift = ((t % fastMs) / fastMs) * wrapW;
      const cloudOpacity = Math.max(0.18, Math.min(0.78, (sky.effectiveCloud / 100) * 0.76));
      const cirrusScale = sky.atmosphere === "clear" ? 0.34 : 0.5;
      const fogTint = lerpHexColor(sky.cloud, sky.glow, 0.24);

      const drawTiledSprite = (name, tintHex, tileLeft, top, wPx, hPx, alpha, shift) => {
        const sprite = this.getTintedSprite(name, tintHex);
        if (!sprite || alpha <= 0.005) return;
        ctx.save();
        ctx.globalAlpha = skyClamp(alpha, 0, 1);
        for (let pass = 0; pass < 2; pass++) {
          const x = tileLeft - shift + pass * wrapW;
          if (x + wPx >= -40 && x <= W + 40) {
            ctx.drawImage(sprite, x, top, wPx, hPx);
          }
        }
        ctx.restore();
      };

      if (showCirrus) {
        const cw = wrapW * 0.88;
        const ch = Math.min((cw * 84) / 240, H * 0.36);
        drawTiledSprite("cloud_cirrus_1", sky.rimColor, wrapW * 0.04, H * 0.07, cw, ch, Math.max(0.14, cloudOpacity * cirrusScale), slowShift);
      }
      if (showStormDeck) {
        const sw = wrapW * 0.94;
        const sh = Math.min((sw * 116) / 240, H * 0.44);
        drawTiledSprite("cloud_storm_1_shadow", sky.shadowColor, wrapW * 0.03, H * 0.08, sw, sh, cloudOpacity * 0.84, slowShift);
        drawTiledSprite("cloud_storm_1_rim", sky.rimColor, wrapW * 0.03, H * 0.08, sw, sh, cloudOpacity * 0.7, slowShift);
      }
      if (sky.isFog) {
        drawTiledSprite("fog_veil_2", fogTint, wrapW * 0.02, H * 0.35, wrapW * 0.96, 150, 0.56, slowShift);
      }

      if (showCumulus && !sky.isActiveRain && !sky.isHeavy) {
        const c1W = wrapW * 0.44;
        const c1H = Math.min((c1W * 110) / 200, H * 0.38);
        drawTiledSprite("cloud_cumulus_1_shadow", sky.shadowColor, wrapW * 0.04, H * 0.11, c1W, c1H, cloudOpacity * 0.78, fastShift);
        drawTiledSprite("cloud_cumulus_1_mid", sky.midColor, wrapW * 0.04, H * 0.11, c1W, c1H, cloudOpacity * 0.74, fastShift);
        drawTiledSprite("cloud_cumulus_1_rim", sky.rimColor, wrapW * 0.04, H * 0.11, c1W, c1H, cloudOpacity * 0.82, fastShift);

        const c2W = wrapW * 0.46;
        const c2H = Math.min((c2W * 110) / 200, H * 0.4);
        drawTiledSprite("cloud_cumulus_2_shadow", sky.shadowColor, wrapW * 0.5, H * 0.18, c2W, c2H, cloudOpacity * 0.76, fastShift);
        drawTiledSprite("cloud_cumulus_2_mid", sky.midColor, wrapW * 0.5, H * 0.18, c2W, c2H, cloudOpacity * 0.72, fastShift);
        drawTiledSprite("cloud_cumulus_2_rim", sky.rimColor, wrapW * 0.5, H * 0.18, c2W, c2H, cloudOpacity * 0.8, fastShift);
      }
      if (showStormDeck) {
        const sw2 = wrapW * 0.92;
        const sh2 = Math.min((sw2 * 116) / 240, H * 0.44);
        drawTiledSprite("cloud_storm_1_shadow", sky.shadowColor, wrapW * 0.04, H * 0.19, sw2, sh2, cloudOpacity * 0.78, fastShift);
        drawTiledSprite("cloud_storm_1_rim", sky.midColor, wrapW * 0.04, H * 0.19, sw2, sh2, cloudOpacity * 0.64, fastShift);
      }
      if (sky.isFog) {
        drawTiledSprite("fog_veil_1", fogTint, wrapW * 0.02, H * 0.21, wrapW * 0.96, 144, 0.62, fastShift);
        drawTiledSprite("fog_veil_2", fogTint, wrapW * 0.02, H * 0.5, wrapW * 0.96, 148, 0.52, fastShift);
      }
    }

    // 4. AQI Smoke Haze Veil (AQI > 100)
    if (sky.hazeOpacity > 0.01) {
      const hazeGrad = ctx.createLinearGradient(0, 0, 0, H);
      hazeGrad.addColorStop(0, hexWithAlpha("#d97706", sky.hazeOpacity * 0.35));
      hazeGrad.addColorStop(0.55, hexWithAlpha("#b45309", sky.hazeOpacity * 0.52));
      hazeGrad.addColorStop(1, hexWithAlpha("#78350f", sky.hazeOpacity * 0.38));
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, 0, W, H);
    }

    // 5. Seamless Diagonal Rain & Breathing Soft Rain Curtains
    if (sky.isActiveRain) {
      const isWarmRain =
        sky.solar.dominantPhase === "eveningGolden" ||
        sky.solar.dominantPhase === "sunset" ||
        sky.solar.dominantPhase === "morningGolden";
      const rainHead = isWarmRain ? "#fde0b9" : "#bae6fd";
      const rainTail = isWarmRain ? "#f59e0b" : "#7dd3fc";
      const clampedDeg = Math.max(4, Math.min(16, sky.rainAngleDeg * 0.55));
      const rainRad = (clampedDeg * Math.PI) / 180;
      const rainSlope = Math.tan(rainRad);
      const curtainBreath = 0.64 + triSin(4600) * 0.36;

      [0.22, 0.56, 0.84].forEach((xFrac, idx) => {
        const cx = W * xFrac;
        const cy = H * (0.36 + idx * 0.06);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rainRad);
        ctx.scale(W * 0.24, H * 0.34);
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        cg.addColorStop(0, hexWithAlpha(rainHead, (sky.isHeavy ? 0.075 : 0.045) * curtainBreath));
        cg.addColorStop(0.55, hexWithAlpha(rainHead, (sky.isHeavy ? 0.028 : 0.018) * curtainBreath));
        cg.addColorStop(1, hexWithAlpha(rainHead, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      const cycleMs = sky.isHeavy ? 820 : 1150;
      const tileH = Math.max(320, Math.round(H * 0.5));
      const shiftX = tileH * rainSlope;
      const p = (t % cycleMs) / cycleMs;
      const dy = p * tileH;
      const dxTile = p * shiftX;
      const pool = sky.isHeavy ? this.rainHeavyDrops : this.rainDrops;
      const wrapW = W + 320;

      ctx.lineCap = "round";
      for (let i = 0; i < pool.length; i++) {
        const d = pool[i];
        const lenDx = rainSlope * d.length;
        for (let k = -1; k <= 2; k++) {
          const x = (((d.baseX - k * shiftX - dxTile) % wrapW) + wrapW) % wrapW - 120;
          const y = d.baseY + k * tileH + dy;
          if (y + d.length < -20 || y > H + 20) continue;
          const grad = ctx.createLinearGradient(x, y, x - lenDx, y + d.length);
          grad.addColorStop(0, hexWithAlpha(rainTail, 0));
          grad.addColorStop(0.72, hexWithAlpha(rainHead, 0.76 * d.opacity));
          grad.addColorStop(1, hexWithAlpha("#f8fafc", d.opacity));
          ctx.strokeStyle = grad;
          ctx.lineWidth = d.width;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - lenDx, y + d.length);
          ctx.stroke();
        }
      }
    }

    // 6. 4-Depth Hexagonal Crystal Snowfall & Lens Bokeh
    if (sky.isSnow) {
      const snowP = (t % 5400) / 5400;
      const swayX = (triSin(5600) - 0.5) * 32;
      for (let i = 0; i < this.snowFlakes.length; i++) {
        const f = this.snowFlakes[i];
        const fx = (f.xPct / 100) * W + swayX;
        const fy = (((f.yPct / 100) * H + snowP * H) % H + H) % H;
        if (f.depth === 0) {
          ctx.save();
          ctx.globalAlpha = f.opacity;
          ctx.fillStyle = "#e0f2fe";
          ctx.beginPath();
          ctx.arc(fx, fy, f.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const spriteName =
            f.depth === 3 ? "snow_bokeh" : f.variant === 0 ? "snow_crystal_1" : "snow_crystal_2";
          const img = this.sprites[spriteName];
          if (img && img.complete && img.naturalWidth) {
            ctx.save();
            ctx.globalAlpha = f.opacity;
            ctx.translate(fx, fy);
            ctx.rotate((f.rotDeg * Math.PI) / 180);
            ctx.drawImage(img, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
            ctx.restore();
          }
        }
      }
    }

    // 7. Full-Screen 4-Pass Fractal Plasma Lightning (Thunderstorm ONLY)
    if (sky.hasLightning && !reduced) {
      if (now >= this.nextLightningAt) {
        this.boltSeed += 137;
        this.currentBolt = generateFractalBolt(this.boltSeed, Math.max(320, W), Math.max(540, H));
        this.boltStartAt = now;
        this.lightningActive = true;
        this.nextLightningAt = now + 5800;
      }

      if (this.lightningActive && this.currentBolt) {
        const flashOpacity = this.computeLightningAlpha(now - this.boltStartAt);
        if (flashOpacity > 0.005) {
          const bolt = this.currentBolt;
          ctx.save();
          ctx.globalAlpha = flashOpacity;

          // Atmospheric sheet flash
          ctx.fillStyle = "rgba(199, 210, 254, 0.13)";
          ctx.fillRect(0, 0, W, H);

          // Anvil cloud illumination
          const anvilRad = Math.min(W * 0.34, 240);
          const anvil = ctx.createRadialGradient(bolt.originX, bolt.originY + 14, 0, bolt.originX, bolt.originY + 14, anvilRad);
          anvil.addColorStop(0, "rgba(199, 210, 254, 0.62)");
          anvil.addColorStop(0.45, "rgba(129, 140, 248, 0.26)");
          anvil.addColorStop(1, "rgba(129, 140, 248, 0)");
          ctx.fillStyle = anvil;
          ctx.beginPath();
          ctx.arc(bolt.originX, bolt.originY + 14, anvilRad, 0, Math.PI * 2);
          ctx.fill();

          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          // Pass 1: Wide Violet Halo
          ctx.strokeStyle = "rgba(139, 92, 246, 0.18)";
          ctx.lineWidth = 8;
          this.drawPolyline(ctx, bolt.trunkTopPts);
          bolt.forkPolylines.forEach((fp) => { ctx.lineWidth = 7.5; this.drawPolyline(ctx, fp); });
          ctx.strokeStyle = "rgba(139, 92, 246, 0.22)";
          ctx.lineWidth = 15;
          this.drawPolyline(ctx, bolt.trunkMainPts);

          // Pass 2: Cyan Plasma Corona
          ctx.strokeStyle = "rgba(125, 211, 252, 0.34)";
          ctx.lineWidth = 3.5;
          this.drawPolyline(ctx, bolt.trunkTopPts);
          bolt.forkPolylines.forEach((fp) => { ctx.lineWidth = 3.2; this.drawPolyline(ctx, fp); });
          ctx.strokeStyle = "rgba(125, 211, 252, 0.42)";
          ctx.lineWidth = 6.5;
          this.drawPolyline(ctx, bolt.trunkMainPts);

          // Pass 3: Ice-Blue Sheath
          ctx.strokeStyle = "rgba(224, 242, 254, 0.78)";
          ctx.lineWidth = 1.6;
          this.drawPolyline(ctx, bolt.trunkTopPts);
          ctx.strokeStyle = "rgba(224, 242, 254, 0.86)";
          ctx.lineWidth = 2.6;
          this.drawPolyline(ctx, bolt.trunkMainPts);
          ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
          ctx.lineWidth = 1.2;
          bolt.forkPolylines.forEach((fp) => this.drawPolyline(ctx, fp));
          ctx.strokeStyle = "rgba(224, 242, 254, 0.72)";
          ctx.lineWidth = 0.7;
          bolt.twigPolylines.forEach((tp) => this.drawPolyline(ctx, tp));

          // Pass 4: White-Hot Core + Branch Knots
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.8;
          this.drawPolyline(ctx, bolt.trunkTopPts);
          ctx.lineWidth = 1.15;
          this.drawPolyline(ctx, bolt.trunkMainPts);
          ctx.fillStyle = "rgba(224, 242, 254, 0.36)";
          bolt.knots.forEach((k) => {
            ctx.beginPath();
            ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        } else if (now - this.boltStartAt > 700) {
          this.lightningActive = false;
        }
      }
    }
  },
};

/* Ambient Sky Refraction Controller (LG1 — Damped, Ultra-Subtle Ambient Drift) */
function setupLiquidGlassSheen() {
  let activeCard = null;
  let rafId = null;

  const updateSheen = (card, clientX, clientY) => {
    if (!card) return;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      const rawX = clientX - rect.left;
      const rawY = clientY - rect.top;
      // Heavily damp cursor offset toward natural top-center sky reflection (only 20% drift)
      const ambientX = rect.width * 0.5 + (rawX - rect.width * 0.5) * 0.2;
      const ambientY = rect.height * 0.14 + (rawY - rect.height * 0.14) * 0.2;
      card.style.setProperty("--sheen-x", `${ambientX.toFixed(0)}px`);
      card.style.setProperty("--sheen-y", `${ambientY.toFixed(0)}px`);
      card.style.setProperty("--sheen-opacity", "0.62");
    });
  };

  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target.closest(".liquid-glass");
      if (activeCard && activeCard !== card) {
        activeCard.style.setProperty("--sheen-opacity", "0.35");
      }
      activeCard = card;
      if (card) {
        updateSheen(card, e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  document.addEventListener(
    "pointerdown",
    (e) => {
      const card = e.target.closest(".liquid-glass");
      if (card) {
        if (activeCard && activeCard !== card) {
          activeCard.style.setProperty("--sheen-opacity", "0.35");
        }
        activeCard = card;
        updateSheen(card, e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  const clearActiveSheen = () => {
    if (activeCard) {
      activeCard.style.setProperty("--sheen-opacity", "0.35");
      activeCard = null;
    }
  };
  document.addEventListener("pointerup", clearActiveSheen, { passive: true });
  document.addEventListener("pointercancel", clearActiveSheen, { passive: true });
}

/* Native Mobile Bottom-Sheet Swipe-to-Dismiss Controller (M6) */
function bindSheetSwipeDismiss(sheetId, grabberId, closeFn) {
  const sheet = document.getElementById(sheetId);
  const grabber = document.getElementById(grabberId);
  if (!sheet) return;

  let startY = 0;
  let currentDY = 0;
  let dragging = false;

  const onTouchStart = (e) => {
    if (window.innerWidth > 640) return;
    const touch = e.touches?.[0];
    if (!touch) return;
    if (
      sheetId === "radar-modal-sheet" &&
      e.target.closest(
        "#radar-modal-map-slot, #radar-map-frame, #zus-doppler-map, .leaflet-container, .radar-controls-bar, .radar-map-controls, .radar-modal-hud-footer, #radar-modal-close"
      )
    ) {
      return;
    }
    const isGrabber =
      (grabber && grabber.contains(e.target)) ||
      Boolean(e.target.closest(".sheet-grabber-bar, .tile-modal-header"));
    if (!isGrabber && sheet.scrollTop > 2) return;
    startY = touch.clientY;
    currentDY = 0;
    dragging = true;
    sheet.style.transition = "none";
  };

  const onTouchMove = (e) => {
    if (!dragging) return;
    const touch = e.touches?.[0];
    if (!touch) return;
    const dy = touch.clientY - startY;
    if (dy <= 0) {
      currentDY = 0;
      sheet.style.transform = "";
      return;
    }
    // Prevent native pull-to-refresh while dragging the sheet down
    if (e.cancelable) e.preventDefault();
    currentDY = Math.pow(dy, 0.92);
    sheet.style.transform = `translate3d(0, ${currentDY.toFixed(1)}px, 0)`;
  };

  const onTouchEnd = () => {
    if (!dragging) return;
    dragging = false;
    if (currentDY > 82) {
      closeFn();
    } else {
      sheet.style.transition = "transform 0.32s cubic-bezier(0.22, 1.25, 0.36, 1)";
      sheet.style.transform = "translate3d(0, 0, 0)";
    }
    currentDY = 0;
  };

  sheet.addEventListener("touchstart", onTouchStart, { passive: true });
  sheet.addEventListener("touchmove", onTouchMove, { passive: false });
  sheet.addEventListener("touchend", onTouchEnd, { passive: true });
  sheet.addEventListener("touchcancel", onTouchEnd, { passive: true });
}

function setupMobileBottomSheetSwipe() {
  bindSheetSwipeDismiss("tile-modal-sheet", "sheet-grabber-bar", closeTileDetailModal);
  bindSheetSwipeDismiss("hour-modal-sheet", "hour-sheet-grabber-bar", closeHourDetailModal);
  bindSheetSwipeDismiss("radar-modal-sheet", "radar-sheet-grabber-bar", () =>
    dopplerRadarMap.closeModal()
  );
  bindSheetSwipeDismiss("alert-modal-sheet", "alert-sheet-grabber-bar", closeAlertDetailModal);
}

/* City Search (Compact Desktop Pill + On-Click Recents + Keyboard Navigation) */
function setupCitySearch() {
  const input = document.getElementById("city-search-input");
  const dropdown = document.getElementById("search-dropdown");
  if (!input || !dropdown) return;

  let debounceTimer = null;
  let currentItems = [];
  let activeIndex = -1;

  const closeDropdown = () => {
    dropdown.classList.remove("open");
    input.setAttribute("aria-expanded", "false");
    activeIndex = -1;
  };

  const updateHighlight = () => {
    const rows = dropdown.querySelectorAll(".search-result-item[data-index]");
    rows.forEach((row) => {
      const idx = Number(row.dataset.index);
      const isAct = idx === activeIndex;
      row.classList.toggle("is-active", isAct);
      row.setAttribute("aria-selected", isAct ? "true" : "false");
    });
  };

  const selectLocationItem = (loc) => {
    if (!loc) return;
    state.location = {
      name: loc.name,
      region: loc.region || "",
      latitude: loc.latitude,
      longitude: loc.longitude,
    };
    input.value = "";
    closeDropdown();
    toggleMobileSearch(false);
    input.blur();
    saveRecentSearch(state.location);
    loadWeatherForCurrentLocation();
  };

  const getFilteredRecents = () =>
    state.recentSearches
      .filter((loc) => {
        const sameCoords =
          Math.abs(loc.latitude - state.location.latitude) < 0.05 &&
          Math.abs(loc.longitude - state.location.longitude) < 0.05;
        const sameName =
          (loc.name || "").trim().toLowerCase() ===
          (state.location.name || "").trim().toLowerCase();
        return !sameCoords && !sameName;
      })
      .slice(0, 4);

  const renderRecentsDropdown = () => {
    const recents = getFilteredRecents();
    const pinned = state.pinnedCities || [];
    currentItems = [...pinned, ...recents];
    dropdown.innerHTML = "";
    if (!currentItems.length) {
      closeDropdown();
      return;
    }

    if (activeIndex >= currentItems.length) activeIndex = currentItems.length - 1;
    if (activeIndex < 0) activeIndex = 0;

    let itemIdx = 0;
    if (pinned.length > 0) {
      const pHead = document.createElement("div");
      pHead.className = "dropdown-section-header";
      pHead.innerHTML = `<span>Pinned Cities</span><span class="kbd-hint"><span class="kbd-badge">↑</span><span class="kbd-badge">↓</span> <span class="kbd-badge">↵</span></span>`;
      dropdown.appendChild(pHead);

      pinned.forEach((item) => {
        const idx = itemIdx++;
        const cached = state.batchWeatherCache.get(cityIdForLoc(item));
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item" + (idx === activeIndex ? " is-active" : "");
        btn.dataset.index = String(idx);
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", idx === activeIndex ? "true" : "false");
        btn.innerHTML = `
          <div class="result-left">
            <span class="search-pin-star" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            </span>
            <span class="search-result-name">${escapeHtml(item.name)}</span>
          </div>
          <div class="result-right">
            ${cached && Number.isFinite(cached.tempC) ? `<span class="search-pinned-temp">${formatTemp(cached.tempC)}</span>` : ""}
            <span class="search-result-meta">${escapeHtml(sanitizeRegionString(item.region))}</span>
            <span class="recent-remove-btn" data-unpin="1" title="Unpin city">&times;</span>
          </div>`;
        btn.addEventListener("mouseenter", () => { activeIndex = idx; updateHighlight(); });
        btn.addEventListener("mousedown", (e) => { e.preventDefault(); });
        btn.addEventListener("click", (e) => {
          if (e.target.closest("[data-unpin]")) {
            e.stopPropagation();
            savePinnedCities(state.pinnedCities.filter((p) => p.id !== item.id));
            renderRecentsDropdown();
            return;
          }
          selectLocationItem(item);
        });
        dropdown.appendChild(btn);
      });
    }

    if (recents.length > 0) {
      const header = document.createElement("div");
      header.className = "dropdown-section-header";
      header.innerHTML = `
        <span>Recent</span>
        ${pinned.length ? "" : '<span class="kbd-hint"><span class="kbd-badge">↑</span><span class="kbd-badge">↓</span> <span class="kbd-badge">↵</span></span>'}
      `;
      dropdown.appendChild(header);

      recents.forEach((item) => {
        const idx = itemIdx++;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item" + (idx === activeIndex ? " is-active" : "");
        btn.dataset.index = String(idx);
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", idx === activeIndex ? "true" : "false");

        btn.innerHTML = `
          <div class="result-left">
            <svg class="result-kind-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9"></circle>
              <polyline points="12 7 12 12 15 15"></polyline>
            </svg>
            <span class="search-result-name">${escapeHtml(item.name)}</span>
          </div>
          <div class="result-right">
            <span class="search-result-meta">${escapeHtml(sanitizeRegionString(item.region))}</span>
            <span class="recent-remove-btn" data-remove="1" title="Remove from recents" aria-label="Remove ${escapeHtml(item.name)} from recents">&times;</span>
          </div>
        `;

        btn.addEventListener("mouseenter", () => {
          activeIndex = idx;
          updateHighlight();
        });

        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
        });

        btn.addEventListener("click", (e) => {
          if (e.target.closest("[data-remove]")) {
            e.stopPropagation();
            removeRecentSearch(item.latitude, item.longitude);
            renderRecentsDropdown();
            return;
          }
          selectLocationItem(item);
        });

        dropdown.appendChild(btn);
      });
    }

    dropdown.classList.add("open");
    input.setAttribute("aria-expanded", "true");
    if (pinned.length > 0 && typeof fetchBatchWeatherForCities === "function") {
      fetchBatchWeatherForCities(pinned).then((updated) => {
        if (updated && dropdown.classList.contains("open") && !input.value.trim()) {
          renderRecentsDropdown();
        }
      });
    }
  };

  const renderSearchResultsDropdown = (results) => {
    dropdown.innerHTML = "";
    if (!results.length) {
      currentItems = [];
      activeIndex = -1;
      dropdown.innerHTML = `<div class="search-result-item"><span class="search-result-meta">No matching locations</span></div>`;
      dropdown.classList.add("open");
      input.setAttribute("aria-expanded", "true");
      return;
    }

    currentItems = results.map((item) => {
      const dropdownMeta = [item.admin1, item.country].filter(Boolean).join(", ");
      const rawAdmin = normalizeStateLabel(item.admin1);
      const countryLabel = cleanCountryName(item.country) || item.country_code || "";
      const stateCode =
        rawAdmin && rawAdmin.toLowerCase() !== String(item.name || "").trim().toLowerCase()
          ? rawAdmin
          : countryLabel || rawAdmin || "";
      const firstZip =
        Array.isArray(item.postcodes) && item.postcodes.length
          ? String(item.postcodes[0]).trim()
          : "";
      const kickerRegion = [stateCode, firstZip].filter(Boolean).join(" • ");
      return {
        name: item.name,
        region: kickerRegion || stateCode,
        meta: dropdownMeta,
        latitude: item.latitude,
        longitude: item.longitude,
      };
    });

    activeIndex = 0;

    const header = document.createElement("div");
    header.className = "dropdown-section-header";
    header.innerHTML = `
      <span>Locations</span>
      <span class="kbd-hint"><span class="kbd-badge">↑</span><span class="kbd-badge">↓</span> <span class="kbd-badge">↵</span></span>
    `;
    dropdown.appendChild(header);

    currentItems.forEach((loc, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "search-result-item" + (idx === activeIndex ? " is-active" : "");
      btn.dataset.index = String(idx);
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", idx === activeIndex ? "true" : "false");

      btn.innerHTML = `
        <div class="result-left">
          <svg class="result-kind-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span class="search-result-name">${loc.name}</span>
        </div>
        <div class="result-right">
          <span class="search-result-meta">${loc.meta}</span>
        </div>
      `;

      btn.addEventListener("mouseenter", () => {
        activeIndex = idx;
        updateHighlight();
      });

      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
      });

      btn.addEventListener("click", () => {
        selectLocationItem(loc);
      });

      dropdown.appendChild(btn);
    });

    dropdown.classList.add("open");
    input.setAttribute("aria-expanded", "true");
  };

  input.addEventListener("focus", () => {
    if (input.value.trim().length < 2) {
      renderRecentsDropdown();
    }
  });

  input.addEventListener("click", () => {
    if (!dropdown.classList.contains("open")) {
      if (input.value.trim().length < 2) {
        renderRecentsDropdown();
      }
    }
  });

  input.addEventListener("input", () => {
    const q = input.value.trim();
    clearTimeout(debounceTimer);
    if (q.length < 2) {
      activeIndex = 0;
      renderRecentsDropdown();
      return;
    }
    debounceTimer = setTimeout(async () => {
      try {
        const resp = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            q
          )}&count=6&language=en&format=json`
        );
        const data = await resp.json();
        renderSearchResultsDropdown(data.results || []);
      } catch (_) {
        closeDropdown();
      }
    }, 200);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!dropdown.classList.contains("open")) {
        if (input.value.trim().length < 2) {
          renderRecentsDropdown();
        }
        return;
      }
      if (currentItems.length > 0) {
        activeIndex = (activeIndex + 1) % currentItems.length;
        updateHighlight();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!dropdown.classList.contains("open")) {
        if (input.value.trim().length < 2) {
          renderRecentsDropdown();
        }
        return;
      }
      if (currentItems.length > 0) {
        activeIndex = (activeIndex - 1 + currentItems.length) % currentItems.length;
        updateHighlight();
      }
    } else if (e.key === "Enter") {
      if (dropdown.classList.contains("open") && currentItems.length > 0) {
        e.preventDefault();
        const chosen = currentItems[activeIndex >= 0 ? activeIndex : 0];
        if (chosen) selectLocationItem(chosen);
      }
    } else if (e.key === "Escape") {
      if (dropdown.classList.contains("open")) {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown();
      }
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrapper")) {
      closeDropdown();
    }
    if (
      window.innerWidth <= 640 &&
      !e.target.closest(".top-nav")
    ) {
      toggleMobileSearch(false);
    }
  });
}

/* Automatic & Manual GPS Location Acquisition */
function acquireUserLocation(isAutoStartup = false, onSettled = null) {
  if (!navigator.geolocation) {
    if (typeof onSettled === "function") onSettled(false);
    return;
  }

  const btn = document.getElementById("locate-me-btn");
  if (!isAutoStartup && btn) {
    btn.textContent = "Locating...";
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      const sameAsCurrent =
        Math.abs((state.location?.latitude ?? 999) - latitude) < 0.02 &&
        Math.abs((state.location?.longitude ?? 999) - longitude) < 0.02;
      const hasValidZip = /\b[A-Z0-9]{3,10}\b/i.test(
        (sanitizeRegionString(state.location?.region).split("•")[1] || "").trim()
      );
      const alreadyLoadingOrLoaded = bootWeatherLoaded || weatherLoadSeqId > 0;

      if (isAutoStartup && sameAsCurrent && hasValidZip) {
        if (!alreadyLoadingOrLoaded) {
          loadWeatherForCurrentLocation();
          if (typeof onSettled === "function") onSettled(true);
        } else if (typeof onSettled === "function") {
          onSettled(false);
        }
        return;
      }

      let cityName = "Current Location";
      let region = "";
      try {
        const rev = await fetchJsonWithTimeout(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
          4000
        );
        if (rev) {
          cityName = rev.city || rev.locality || "Current Location";
          region = resolveReverseGeocodeRegion(rev, cityName);
        }
      } catch (_) {}

      state.location = { name: cityName, region, latitude, longitude };
      if (btn) {
        btn.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
        </svg> GPS`;
      }
      saveRecentSearch(state.location);
      loadWeatherForCurrentLocation();
      if (typeof onSettled === "function") onSettled(true);
    },
    () => {
      if (btn) {
        btn.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
        </svg> GPS`;
      }
      if (typeof onSettled === "function") onSettled(false);
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
  );
}

/* Setup Interactive Controls */
function setupControls() {
  document
    .getElementById("locate-me-btn")
    .addEventListener("click", () => {
      toggleMobileSearch(false);
      acquireUserLocation(false);
    });

  const mobileSearchToggleBtn = document.getElementById("mobile-search-toggle-btn");
  const mobileSearchCloseBtn = document.getElementById("mobile-search-close-btn");
  if (mobileSearchToggleBtn) {
    mobileSearchToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMobileSearch();
    });
  }
  const mobileNavLocBtn = document.getElementById("mobile-nav-location");
  if (mobileNavLocBtn) {
    mobileNavLocBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMobileSearch();
    });
  }
  if (mobileSearchCloseBtn) {
    mobileSearchCloseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMobileSearch(false);
    });
  }

  const heroPinBtn = document.getElementById("hero-pin-btn");
  if (heroPinBtn) {
    heroPinBtn.addEventListener("click", () => {
      togglePinLocation(state.location);
    });
  }

  const unitBtn = document.getElementById("unit-toggle-btn");
  const updateUnitLabel = () => {
    const tSym = isTempCelsius() ? "°C" : "°F";
    unitBtn.textContent = `${tSym}, ${getWindUnitLabel(false)}`;
  };
  updateUnitLabel();

  unitBtn.addEventListener("click", () => {
    const nextIsImperial = state.settings?.tempUnit === "C";
    const presetKey = nextIsImperial ? "us" : "metric";
    const p = ZUS_UNIT_PRESETS[presetKey];
    saveWebSettings(
      {
        unitPreset: presetKey,
        tempUnit: p.tempUnit,
        windUnit: p.windUnit,
        pressureUnit: p.pressureUnit,
        precipUnit: p.precipUnit,
        distanceUnit: p.distanceUnit,
      },
      { touchSettings: true }
    );
    refreshAllDisplaysForUnits();
    scheduleCloudSync();
  });

  // 24-Hour Timeline Metric Dropdown (Top Chart)
  const topMetricDropdown = document.getElementById("hourly-metric-dropdown");
  bindMetricDropdown(topMetricDropdown, state.hourlyMode || "temp", (mode) => {
    state.hourlyMode = mode;
    if (state.weather) {
      renderHourlyTimeline(state.weather.hourly);
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".metric-selector-dropdown")) {
      closeAllMetricDropdowns();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllMetricDropdowns();
    }
  });

  window.addEventListener(
    "resize",
    () => {
      syncRadarCardHeight();
      const scroll = document.getElementById("hourly-scroll");
      const targetColW =
        window.innerWidth <= 640 ? getMobileHourlyColWidth(scroll) : 74;
      if (
        scroll &&
        scroll._curveState &&
        scroll._curveState.colW !== targetColW &&
        state.weather?.hourly
      ) {
        renderHourlyTimeline(state.weather.hourly);
      }
    },
    { passive: true }
  );

  setupLiquidGlassSheen();
  setupMobileBottomSheetSwipe();

  // App-Like Interactive Tiles -> Open Detail Modal Sheet
  document.querySelectorAll(".interactive-tile[data-tile]").forEach((tile) => {
    const tileType = tile.dataset.tile;
    tile.addEventListener("click", () => openTileDetailModal(tileType));
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openTileDetailModal(tileType);
      }
    });
  });

  // Modal Close Controls
  const modalCloseBtn = document.getElementById("tile-modal-close");
  const modalDoneBtn = document.getElementById("tile-modal-done-btn");
  const modalBackdrop = document.getElementById("tile-detail-modal");
  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeTileDetailModal);
  if (modalDoneBtn) modalDoneBtn.addEventListener("click", closeTileDetailModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeTileDetailModal();
    });
  }

  // Hourly All-Pills Detail Modal Controls (Prev / Next / Close / Keyboard)
  const hourModalBackdrop = document.getElementById("hour-detail-modal");
  const hourModalCloseBtn = document.getElementById("hour-modal-close");
  const hourModalDoneBtn = document.getElementById("hour-modal-done-btn");
  const hourPrevBtn = document.getElementById("hour-modal-prev");
  const hourNextBtn = document.getElementById("hour-modal-next");

  if (hourModalCloseBtn) hourModalCloseBtn.addEventListener("click", closeHourDetailModal);
  if (hourModalDoneBtn) hourModalDoneBtn.addEventListener("click", closeHourDetailModal);
  if (hourPrevBtn) hourPrevBtn.addEventListener("click", () => stepHourDetailModal(-1));
  if (hourNextBtn) hourNextBtn.addEventListener("click", () => stepHourDetailModal(1));
  if (hourModalBackdrop) {
    hourModalBackdrop.addEventListener("click", (e) => {
      if (e.target === hourModalBackdrop) closeHourDetailModal();
    });
  }

  // NWS Severe Weather Alerts Banner & Modal Controls
  const alertsBanner = document.getElementById("weather-alerts-banner");
  if (alertsBanner) {
    alertsBanner.addEventListener("click", openAlertDetailModal);
    alertsBanner.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openAlertDetailModal();
      }
    });
  }
  const alertModalBackdrop = document.getElementById("alert-detail-modal");
  const alertModalCloseBtn = document.getElementById("alert-modal-close");
  const alertModalDoneBtn = document.getElementById("alert-modal-done-btn");
  if (alertModalCloseBtn) alertModalCloseBtn.addEventListener("click", closeAlertDetailModal);
  if (alertModalDoneBtn) alertModalDoneBtn.addEventListener("click", closeAlertDetailModal);
  if (alertModalBackdrop) {
    alertModalBackdrop.addEventListener("click", (e) => {
      if (e.target === alertModalBackdrop) closeAlertDetailModal();
    });
  }

  document.addEventListener("keydown", (e) => {
    const alertModalOpen =
      alertModalBackdrop && !alertModalBackdrop.hidden && !alertModalBackdrop.hasAttribute("hidden");
    const hourModalOpen =
      hourModalBackdrop && !hourModalBackdrop.hasAttribute("hidden");
    const radarModalOpen = Boolean(dopplerRadarMap.isModalOpen);
    if (e.key === "Escape") {
      toggleMobileSearch(false);
      if (alertModalOpen) {
        closeAlertDetailModal();
      } else if (radarModalOpen) {
        dopplerRadarMap.closeModal();
      } else if (hourModalOpen) {
        closeHourDetailModal();
      } else {
        closeTileDetailModal();
      }
      return;
    }
    if (radarModalOpen) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        dopplerRadarMap.stopPlay();
        dopplerRadarMap.stepFrame(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        dopplerRadarMap.stopPlay();
        dopplerRadarMap.stepFrame(1);
      } else if (e.key === " ") {
        e.preventDefault();
        dopplerRadarMap.togglePlay();
      }
      return;
    }
    if (hourModalOpen) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepHourDetailModal(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepHourDetailModal(1);
      }
    }
  });
}

/* Live Build Version Watcher — Force Refresh on Production/Staging Updates */
function initVersionUpdateWatcher() {
  const metaEl = document.querySelector('meta[name="zus-build-version"]');
  const currentVersion = metaEl ? metaEl.getAttribute("content") : null;
  if (!currentVersion || window.location.protocol === "file:") return;

  let checking = false;
  const checkForUpdate = async () => {
    if (checking) return;
    checking = true;
    try {
      const resp = await fetch(`./version.json?_t=${Date.now()}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      });
      if (!resp.ok) return;
      const data = await resp.json();
      const remoteVersion = data && data.version ? String(data.version) : null;
      if (remoteVersion && remoteVersion !== currentVersion) {
        const lastForced = sessionStorage.getItem("zus_forced_reload_version");
        if (lastForced === remoteVersion) return;
        sessionStorage.setItem("zus_forced_reload_version", remoteVersion);

        // Revalidate the HTML document in browser HTTP cache before reloading
        try {
          await fetch(window.location.pathname || "/", {
            cache: "reload",
            headers: {
              "Cache-Control": "no-cache, no-store, must-revalidate",
              Pragma: "no-cache",
            },
          });
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch (_) {}

        window.location.reload();
      }
    } catch (_) {
      // Ignore transient offline errors
    } finally {
      checking = false;
    }
  };

  // Check immediately on boot, when returning to the tab, and every 60s
  checkForUpdate();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkForUpdate();
    }
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      checkForUpdate();
    }
  });
  setInterval(checkForUpdate, 60000);
}

/* Pro Custom Telemetry Bento Renderer (Zero-Clobber Additive Pattern) */
function getTelemetryIconSvg(tileId) {
  switch (tileId) {
    case "aqi":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>';
    case "uv":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 5.66-1.41 1.41m12.73-12.73-1.41 1.41"/></svg>';
    case "solar":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/></svg>';
    case "wind":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12.8 19.6A2 2 0 1 0 14 16H2m15.5-8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2"/></svg>';
    case "storm":
    case "lightning":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
    case "humidity":
    case "precip":
    case "dewpoint":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>';
    case "visibility":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    case "pressure":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>';
    case "pollen":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>';
    case "stargazing":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 3-1.9 5.8L4.3 10.7l5.8 1.9L12 18.4l1.9-5.8 5.8-1.9-5.8-1.9L12 3Z"/></svg>';
    case "moon":
      return getMoonSVG(getMoonView(state.weather));
    case "cloud_ceiling":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>';
    case "fire":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';
    case "stations":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>';
    case "feelslike":
    case "humidex":
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg>';
    default:
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/></svg>';
  }
}

function getEffectiveBentoTileIds() {
  const layout = state.settings?.nowcastLayout;
  if (!isProUserActive() || !layout || !Array.isArray(layout.tiles) || !layout.tiles.length) {
    return ZUS_DEFAULT_BENTO_ORDER;
  }
  const active = layout.tiles
    .filter((t) => t && t.enabled)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((t) => t.id)
    .filter((id) => Boolean(ZUS_TILE_META[id]));
  return active.length ? active : ZUS_DEFAULT_BENTO_ORDER;
}

function renderCustomBentoGridIfActive(w) {
  const grid = document.getElementById("details-grid");
  if (!grid || !w) return;
  const staticCards = Array.from(grid.querySelectorAll(".detail-card:not(.custom-pro-tile)"));
  grid.querySelectorAll(".custom-pro-tile").forEach((n) => n.remove());

  const ids = getEffectiveBentoTileIds();
  const isDefault = JSON.stringify(ids) === JSON.stringify(ZUS_DEFAULT_BENTO_ORDER);
  if (isDefault) {
    staticCards.forEach((c) => {
      c.removeAttribute("hidden");
      c.style.display = "";
    });
    return;
  }

  staticCards.forEach((c) => {
    c.setAttribute("hidden", "");
    c.style.display = "none";
  });
  ids.forEach((id) => {
    const s = computeTileSummary(id, w);
    const meta = ZUS_TILE_META[id] || { label: s.plainLabel || id, color: "#58c7ff" };
    const cardTitle = id === "solar" || id === "moon" ? s.label : meta.label;
    const card = document.createElement("article");
    card.className = `detail-card liquid-glass interactive-tile custom-pro-tile ${s.cardClass || ""}`;
    card.dataset.tile = s.tile;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.innerHTML = `
      <div class="detail-card-top">
        <span class="detail-card-title-group">
          <span class="detail-card-icon" style="color: ${meta.color};" aria-hidden="true">${getTelemetryIconSvg(id)}</span>
          <span class="detail-title">${escapeHtml(cardTitle)}</span>
        </span>
        <span class="detail-card-right">
          <span class="detail-status-pill ${s.pillClass}">${escapeHtml(s.badge)}</span>
          <svg class="detail-card-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 5l7 7-7 7"/></svg>
        </span>
      </div>
      <div class="detail-card-mid">
        <div class="detail-value">${escapeHtml(s.cardValue || s.value)}</div>
        <div class="meter-bar"><div class="meter-dot" style="left: ${Math.min(96, Math.max(4, Math.round(s.pct)))}%"></div></div>
      </div>
      <div class="detail-sub">${escapeHtml(s.sub)}</div>`;
    card.addEventListener("click", () => openTileDetailModal(s.tile));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openTileDetailModal(s.tile);
      }
    });
    grid.appendChild(card);
  });
}

function refreshAllDisplaysForUnits() {
  const unitBtn = document.getElementById("unit-toggle-btn");
  if (unitBtn) {
    const tSym = isTempCelsius() ? "°C" : "°F";
    unitBtn.textContent = `${tSym}, ${getWindUnitLabel(false)}`;
  }
  if (state.weather) renderDashboard();
  const hourModal = document.getElementById("hour-detail-modal");
  if (hourModal && !hourModal.hasAttribute("hidden")) {
    renderHourDetailModalContent();
  }
  const tileModal = document.getElementById("tile-detail-modal");
  if (tileModal && !tileModal.hasAttribute("hidden") && state.activeTileType) {
    openTileDetailModal(state.activeTileType);
  }
  dopplerRadarMap.renderTelemetryStrip(
    dopplerRadarMap.probedCoords ? dopplerRadarMap.probedTelemetry : dopplerRadarMap.telemetry
  );
  if (dopplerRadarMap.probedCoords) {
    dopplerRadarMap.updateProbeToastText(
      dopplerRadarMap.probedCoords.lat,
      dopplerRadarMap.probedCoords.lon,
      dopplerRadarMap.probedTelemetry
    );
  }
  if (dopplerRadarMap.lightningData) {
    dopplerRadarMap.renderLightningStrikes(dopplerRadarMap.lightningData);
  }
}

/* Supabase Configuration, Token Refresh, Entitlement Bootstrap & Cloud Account Sync v2 */
let accountModalCloseTimer = null;
let settingsModalCloseTimer = null;
let cloudSyncDebounceTimer = null;

function getAuthSession() {
  try {
    const raw = localStorage.getItem("zus_auth_session");
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.access_token) return null;
    return session;
  } catch (_) {
    return null;
  }
}

function saveAuthSession(session) {
  try {
    if (!session) {
      localStorage.removeItem("zus_auth_session");
      localStorage.removeItem("zus_last_synced_at");
      localStorage.removeItem("zus_user_tier");
      localStorage.removeItem("zus_entitlement_meta");
      state.entitlement = null;
    } else {
      if (!session.expires_at && session.expires_in) {
        session.expires_at = Math.floor(Date.now() / 1000) + Number(session.expires_in);
      }
      localStorage.setItem("zus_auth_session", JSON.stringify(session));
    }
  } catch (_) {}
}

async function ensureFreshAuthSession() {
  const session = getAuthSession();
  if (!session || !session.access_token) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  let expSec = Number(session.expires_at || 0);
  if (!expSec && session.access_token.includes(".")) {
    try {
      const payload = JSON.parse(atob(session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (payload?.exp) expSec = Number(payload.exp);
    } catch (_) {}
  }
  if (expSec > 0 && expSec - nowSec > 120) return session;
  if (!session.refresh_token || !ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) return session;

  try {
    const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
    const resp = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        "apikey": ZUS_SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (resp.ok) {
      const refreshed = await resp.json();
      if (refreshed?.access_token) {
        saveAuthSession(refreshed);
        return refreshed;
      }
    }
  } catch (err) {
    console.warn("[Account] JWT refresh failed:", err);
  }
  return session;
}

function maskEmailOrId(str) {
  if (!str) return "Account";
  if (str.includes("@")) {
    const [user, domain] = str.split("@");
    if (user.length <= 2) return `${user[0]}*@${domain}`;
    return `${user.slice(0, 2)}${"*".repeat(Math.max(1, user.length - 3))}${user.slice(-1)}@${domain}`;
  }
  if (str.length > 8) {
    return `${str.slice(0, 4)}...${str.slice(-4)}`;
  }
  return str;
}

function generatePkceVerifier(length = 64) {
  const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const array = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) array[i] = Math.floor(Math.random() * 256);
  }
  let res = "";
  for (let i = 0; i < length; i++) {
    res += charset[array[i] % charset.length];
  }
  return res;
}

async function generatePkceChallenge(verifier) {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return btoa(verifier).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256Hex(input) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const digest = await crypto.subtle.digest("SHA-256", data);
    const bytes = new Uint8Array(digest);
    let hex = "";
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, "0");
    }
    return hex;
  }
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(64, "0");
}

function getWebOAuthRedirectUrl() {
  if (typeof window === "undefined") return "https://zuscast.com/";
  const origin = window.location.origin;
  const path = window.location.pathname || "/";
  if (origin === "https://zuscast.com" && (path === "/" || path === "/index.html")) {
    return "https://zuscast.com/";
  }
  if (origin === "http://localhost:8080" || origin === "http://127.0.0.1:8080") {
    if (path !== "/zuscast-local.html") {
      try {
        sessionStorage.setItem("zus_oauth_return_path", path);
      } catch (_) {}
    }
    return "http://localhost:8080/zuscast-local.html";
  }
  return origin + path;
}

function surfaceOAuthError(message) {
  settingsState.feedback = String(message || "Sign-in could not be completed. Please try again.");
  settingsState.feedbackType = "error";
  openSettingsModal("account", { preserveFeedback: true });
}

async function initiateOAuth(provider) {
  if (!ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) {
    const notice = document.getElementById("account-config-notice");
    if (notice) notice.removeAttribute("hidden");
    return;
  }
  settingsState.feedback = "";
  settingsState.feedbackType = "info";
  try {
    const redirectUrl = getWebOAuthRedirectUrl();
    const isProdOrigin = window.location.origin === "https://zuscast.com";
    if (provider === "google" && isProdOrigin) {
      const rawNonce = generatePkceVerifier(32);
      const hashedNonce = await sha256Hex(rawNonce);
      const oauthState = generatePkceVerifier(24);
      sessionStorage.setItem("zus_google_raw_nonce", rawNonce);
      sessionStorage.setItem("zus_google_oauth_state", oauthState);
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(ZUS_GOOGLE_WEB_CLIENT_ID)}&redirect_uri=${encodeURIComponent(redirectUrl)}&response_type=id_token%20token&scope=openid%20email%20profile&nonce=${encodeURIComponent(hashedNonce)}&state=${encodeURIComponent(oauthState)}&prompt=select_account`;
      window.location.href = authUrl;
      return;
    }

    const verifier = generatePkceVerifier();
    sessionStorage.setItem("zus_pkce_verifier", verifier);
    const challenge = await generatePkceChallenge(verifier);
    const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
    const authUrl = `${base}/auth/v1/authorize?provider=${encodeURIComponent(provider)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=s256&redirect_to=${encodeURIComponent(redirectUrl)}`;

    if (provider === "apple") {
      try {
        const preflight = await fetch(authUrl, { method: "GET", redirect: "manual" });
        if (preflight.type !== "opaqueredirect" && preflight.status >= 400) {
          let errMsg = "Sign in with Apple is not configured for web yet.";
          try {
            const errJson = await preflight.json();
            if (errJson?.msg && String(errJson.msg).toLowerCase().includes("missing oauth secret")) {
              errMsg = "Web Sign in with Apple requires adding your Apple Web Services ID & OAuth Secret in Supabase Auth (iOS Sign in with Apple is unaffected). Use Continue with Google on web for now.";
            } else if (errJson?.msg) {
              errMsg = errJson.msg;
            }
          } catch (_) {}
          sessionStorage.removeItem("zus_pkce_verifier");
          surfaceOAuthError(errMsg);
          return;
        }
      } catch (_) {
        // Proceed with full-page navigation if preflight is blocked by network/CORS
      }
    }

    window.location.href = authUrl;
  } catch (err) {
    console.warn("[Account] OAuth initiation failed:", err);
    surfaceOAuthError(err?.message || "Unable to start sign-in flow.");
  }
}

async function handleOAuthCallback() {
  if (typeof window === "undefined") return false;
  const cleanUrl = window.location.origin + window.location.pathname;

  if (window.location.hash) {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const oauthError = hashParams.get("error_description") || hashParams.get("error");
    if (oauthError) {
      window.history.replaceState({}, document.title, cleanUrl);
      console.warn("[Account] OAuth hash error:", oauthError);
      surfaceOAuthError(oauthError);
      return false;
    }

    const idToken = hashParams.get("id_token");
    if (idToken) {
      const savedState = sessionStorage.getItem("zus_google_oauth_state");
      const rawNonce = sessionStorage.getItem("zus_google_raw_nonce");
      sessionStorage.removeItem("zus_google_oauth_state");
      sessionStorage.removeItem("zus_google_raw_nonce");
      window.history.replaceState({}, document.title, cleanUrl);

      if (savedState && hashParams.get("state") !== savedState) {
        console.warn("[Account] Google OAuth state mismatch");
        surfaceOAuthError("Sign-in security state did not match. Please try again.");
        return false;
      }
      if (!ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) return false;

      try {
        const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
        const resp = await fetch(`${base}/auth/v1/token?grant_type=id_token`, {
          method: "POST",
          headers: {
            "apikey": ZUS_SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            provider: "google",
            id_token: idToken,
            access_token: hashParams.get("access_token") || undefined,
            nonce: rawNonce || undefined,
          }),
        });
        if (resp.ok) {
          const session = await resp.json();
          saveAuthSession(session);
          updateAccountUI();
          await bootstrapAccount(session).catch(() => {});
          await syncAccountState(false, true).catch(() => {});
          await fetchEntitlements(session).catch(() => {});
          updateAccountUI();
          return true;
        }
        let errText = "Google sign-in token exchange failed.";
        try {
          const ej = await resp.json();
          errText = ej.error_description || ej.msg || ej.error || errText;
        } catch (_) {}
        surfaceOAuthError(errText);
      } catch (err) {
        console.warn("[Account] Google id_token exchange error:", err);
        surfaceOAuthError("Network error completing Google sign-in.");
      }
      return false;
    }

    const hashAccessToken = hashParams.get("access_token");
    if (hashAccessToken && ZUS_SUPABASE_URL && ZUS_SUPABASE_ANON_KEY) {
      window.history.replaceState({}, document.title, cleanUrl);
      try {
        const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
        const uResp = await fetch(`${base}/auth/v1/user`, {
          headers: {
            "apikey": ZUS_SUPABASE_ANON_KEY,
            "Authorization": `Bearer ${hashAccessToken}`,
          },
        });
        if (uResp.ok) {
          const user = await uResp.json();
          const expiresIn = Number(hashParams.get("expires_in") || 3600);
          const session = {
            access_token: hashAccessToken,
            refresh_token: hashParams.get("refresh_token") || "",
            expires_at: Math.floor(Date.now() / 1000) + expiresIn,
            user,
          };
          saveAuthSession(session);
          updateAccountUI();
          await bootstrapAccount(session).catch(() => {});
          await syncAccountState(false, true).catch(() => {});
          await fetchEntitlements(session).catch(() => {});
          updateAccountUI();
          return true;
        }
      } catch (err) {
        console.warn("[Account] Implicit hash fallback failed:", err);
      }
    }
  }

  if (!window.location.search) return false;
  const params = new URLSearchParams(window.location.search);
  const queryError = params.get("error_description") || params.get("error");
  if (queryError) {
    window.history.replaceState({}, document.title, cleanUrl);
    console.warn("[Account] OAuth query error:", queryError);
    surfaceOAuthError(queryError);
    return false;
  }

  const code = params.get("code");
  if (!code) return false;

  const verifier = sessionStorage.getItem("zus_pkce_verifier");
  sessionStorage.removeItem("zus_pkce_verifier");
  window.history.replaceState({}, document.title, cleanUrl);
  if (!verifier || !ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) {
    surfaceOAuthError("Sign-in session expired before completion. Please try again.");
    return false;
  }

  try {
    const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
    const resp = await fetch(`${base}/auth/v1/token?grant_type=pkce`, {
      method: "POST",
      headers: {
        "apikey": ZUS_SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    });
    if (resp.ok) {
      const session = await resp.json();
      saveAuthSession(session);
      updateAccountUI();
      await bootstrapAccount(session).catch(() => {});
      await syncAccountState(false, true).catch(() => {});
      await fetchEntitlements(session).catch(() => {});
      updateAccountUI();
      const returnPath = sessionStorage.getItem("zus_oauth_return_path");
      sessionStorage.removeItem("zus_oauth_return_path");
      if (returnPath && returnPath === "/" && window.location.pathname !== "/") {
        window.location.replace(window.location.origin + "/");
      }
      return true;
    }
    let errText = "Sign-in code exchange failed.";
    try {
      const ej = await resp.json();
      errText = ej.error_description || ej.msg || ej.error || errText;
    } catch (_) {}
    surfaceOAuthError(errText);
  } catch (err) {
    console.warn("[Account] PKCE callback exchange error:", err);
    surfaceOAuthError("Network error completing sign-in.");
  }
  return false;
}

async function bootstrapAccount(session = getAuthSession()) {
  if (!session?.access_token) return null;
  try {
    const res = await fetch(`${ZUS_API_HTTPS_HOST}/api/v1/accounts/bootstrap`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({ first_seen_version: "2.37.8" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.tier) {
        localStorage.setItem("zus_user_tier", data.tier);
        localStorage.setItem("zus_entitlement_meta", JSON.stringify(data));
        state.entitlement = data;
      }
      return data;
    }
  } catch (_) {}
  return null;
}

async function fetchEntitlements(session) {
  const fresh = (await ensureFreshAuthSession()) || session;
  if (!fresh?.access_token) return null;
  try {
    const res = await fetch(`${ZUS_API_HTTPS_HOST}/api/v1/accounts/entitlements`, {
      headers: {
        "Authorization": `Bearer ${fresh.access_token}`,
        "Accept": "application/json",
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.tier) {
        localStorage.setItem("zus_user_tier", data.tier);
        localStorage.setItem("zus_entitlement_meta", JSON.stringify(data));
        state.entitlement = data;
        return data;
      }
    }
  } catch (_) {}

  if (ZUS_SUPABASE_URL && ZUS_SUPABASE_ANON_KEY) {
    try {
      const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
      const res = await fetch(`${base}/rest/v1/user_entitlements?select=*`, {
        headers: {
          "apikey": ZUS_SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${fresh.access_token}`,
          "Accept": "application/json",
        },
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows[0]?.tier) {
          localStorage.setItem("zus_user_tier", rows[0].tier);
          localStorage.setItem("zus_entitlement_meta", JSON.stringify(rows[0]));
          state.entitlement = rows[0];
          return rows[0];
        }
      }
    } catch (_) {}
  }
  return null;
}

function buildCloudSyncEnvelope() {
  const s = state.settings || loadWebSettings();
  const nowIso = new Date().toISOString();
  const cities = (state.pinnedCities || []).slice(0, 12).map((c) => ({
    id: c.id || cityIdForLoc(c),
    name: c.name,
    region: c.region || "",
    latitude: Number(Number(c.latitude).toFixed(2)),
    longitude: Number(Number(c.longitude).toFixed(2)),
    ...(c.timezone ? { timezone: c.timezone } : {}),
  }));
  const prefs = {
    unitPreset: s.unitPreset || "us",
    tempUnit: s.tempUnit || "F",
    windUnit: s.windUnit || "mph",
    pressureUnit: s.pressureUnit || "inHg",
    precipUnit: s.precipUnit || "in",
    distanceUnit: s.distanceUnit || "mi",
    appearanceMode: s.appearanceMode || "solar",
    defaultLaunchScreen: s.defaultLaunchScreen || "gps",
    ...(s.nowcastLayout ? { nowcastLayout: s.nowcastLayout } : {}),
  };
  return {
    schemaVersion: 2,
    exportedAt: nowIso,
    settingsUpdatedAt: s.settingsUpdatedAt || nowIso,
    layoutUpdatedAt: s.layoutUpdatedAt || nowIso,
    locationsUpdatedAt: s.locationsUpdatedAt || nowIso,
    preferences: prefs,
    settings: { ...prefs, pinnedCities: cities },
    pinnedCities: cities,
  };
}

function applyRemoteSyncEnvelope(envelope, mode = "merge") {
  if (!envelope) return false;
  let changed = false;
  const srcPrefs = envelope.preferences || envelope.settings || {};
  const s = state.settings;
  const remoteSetTs = envelope.settingsUpdatedAt || envelope.exportedAt || null;
  const remoteLayTs = envelope.layoutUpdatedAt || envelope.exportedAt || null;

  const shouldApplySettings =
    mode === "replace" ||
    !s.settingsUpdatedAt ||
    (remoteSetTs && new Date(remoteSetTs) >= new Date(s.settingsUpdatedAt));

  if (shouldApplySettings) {
    const patch = {};
    ["unitPreset", "tempUnit", "windUnit", "pressureUnit", "precipUnit", "distanceUnit", "appearanceMode", "defaultLaunchScreen"].forEach((k) => {
      if (srcPrefs[k] !== undefined && srcPrefs[k] !== s[k]) {
        patch[k] = srcPrefs[k];
        changed = true;
      }
    });
    if (Object.keys(patch).length > 0) {
      patch.settingsUpdatedAt = remoteSetTs || new Date().toISOString();
      saveWebSettings(patch);
    }
  }

  const shouldApplyLayout =
    mode === "replace" ||
    !s.layoutUpdatedAt ||
    (remoteLayTs && new Date(remoteLayTs) >= new Date(s.layoutUpdatedAt));

  if (shouldApplyLayout && srcPrefs.nowcastLayout) {
    saveWebSettings({
      nowcastLayout: srcPrefs.nowcastLayout,
      layoutUpdatedAt: remoteLayTs || new Date().toISOString(),
    });
    changed = true;
  }

  const incomingCities = envelope.pinnedCities || envelope.settings?.pinnedCities;
  if (Array.isArray(incomingCities)) {
    const cleanRemote = incomingCities.slice(0, 12).map((item) => ({
      id: item.id || cityIdForLoc(item),
      name: item.name,
      region: sanitizeRegionString(item.region || ""),
      latitude: Number(Number(item.latitude).toFixed(2)),
      longitude: Number(Number(item.longitude).toFixed(2)),
      ...(item.timezone ? { timezone: item.timezone } : {}),
    }));
    if (mode === "replace") {
      savePinnedCities(cleanRemote, false);
      changed = true;
    } else if (cleanRemote.length > 0) {
      const merged = [...cleanRemote];
      (state.pinnedCities || []).forEach((localCity) => {
        const exists = merged.some(
          (m) =>
            (m.name || "").toLowerCase() === (localCity.name || "").toLowerCase() ||
            (Math.abs(m.latitude - localCity.latitude) < 0.08 && Math.abs(m.longitude - localCity.longitude) < 0.08)
        );
        if (!exists) merged.push(localCity);
      });
      savePinnedCities(merged, false);
      changed = true;
    }
  }

  if (changed) {
    applyLivingSkyTheme(state.weather);
    refreshAllDisplaysForUnits();
  }
  return changed;
}

function showSyncConflictPrompt(remoteEnvelope, remoteUpdatedAt) {
  return new Promise((resolve) => {
    const modal = document.getElementById("sync-conflict-modal");
    const cardsEl = document.getElementById("sync-conflict-cards");
    const mergeBtn = document.getElementById("sync-conflict-merge-btn");
    const replaceBtn = document.getElementById("sync-conflict-replace-btn");
    const closeBtn = document.getElementById("sync-conflict-close");
    if (!modal || !cardsEl || !mergeBtn || !replaceBtn) {
      resolve("merge");
      return;
    }

    const rPrefs = remoteEnvelope.preferences || remoteEnvelope.settings || {};
    const rCities = remoteEnvelope.pinnedCities || remoteEnvelope.settings?.pinnedCities || [];
    const rPreset = ZUS_UNIT_PRESETS[rPrefs.unitPreset]?.label || rPrefs.tempUnit || "Custom";
    const lPreset = ZUS_UNIT_PRESETS[state.settings?.unitPreset]?.label || state.settings?.tempUnit || "US Default";
    const rDate = remoteUpdatedAt ? new Date(remoteUpdatedAt).toLocaleDateString() : "Saved";

    cardsEl.innerHTML = `
      <div class="sync-conflict-card">
        <h4>Cloud Backup</h4>
        <ul>
          <li>Units: <strong>${escapeHtml(rPreset)}</strong></li>
          <li>Pinned Cities: <strong>${rCities.length}</strong></li>
          <li>Appearance: <strong>${escapeHtml(formatAppearanceModeLabel(rPrefs.appearanceMode || "solar"))}</strong></li>
          <li>Updated: <strong>${escapeHtml(rDate)}</strong></li>
        </ul>
      </div>
      <div class="sync-conflict-card">
        <h4>This Device</h4>
        <ul>
          <li>Units: <strong>${escapeHtml(lPreset)}</strong></li>
          <li>Pinned Cities: <strong>${(state.pinnedCities || []).length}</strong></li>
          <li>Appearance: <strong>${escapeHtml(formatAppearanceModeLabel(state.settings?.appearanceMode || "solar"))}</strong></li>
          <li>Status: <strong>Ready</strong></li>
        </ul>
      </div>`;

    const cleanup = (choice) => {
      modal.setAttribute("hidden", "");
      syncModalBodyOpenState("sync-conflict-modal");
      mergeBtn.onclick = null;
      replaceBtn.onclick = null;
      if (closeBtn) closeBtn.onclick = null;
      resolve(choice);
    };

    mergeBtn.onclick = () => cleanup("merge");
    replaceBtn.onclick = () => cleanup("replace");
    if (closeBtn) closeBtn.onclick = () => cleanup("merge");
    document.body.classList.add("modal-open");
    modal.removeAttribute("hidden");
  });
}

async function syncAccountState(manualTrigger = false, isFirstSignIn = false) {
  const session = await ensureFreshAuthSession();
  if (!session?.access_token || !ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) return;
  const userId = session.user?.id;
  if (!userId) return;

  const syncBtn = document.getElementById("account-sync-now-btn");
  if (syncBtn && manualTrigger) {
    syncBtn.disabled = true;
    syncBtn.innerHTML = `<span>Syncing...</span>`;
  }

  try {
    const base = ZUS_SUPABASE_URL.replace(/\/+$/, "");
    const pullUrl = `${base}/rest/v1/user_sync_state?user_id=eq.${encodeURIComponent(userId)}&select=*`;
    const pullResp = await fetch(pullUrl, {
      headers: {
        "apikey": ZUS_SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${session.access_token}`,
        "Accept": "application/json",
      },
    });

    let remoteEnvelope = null;
    let remoteUpdatedAt = null;
    if (pullResp.ok) {
      const rows = await pullResp.json();
      if (Array.isArray(rows) && rows.length > 0) {
        remoteEnvelope = rows[0].envelope;
        remoteUpdatedAt = rows[0].updated_at || rows[0].settings_updated_at;
      }
    }

    const promptedKey = `zus_sync_prompted_${userId}`;
    const localHasState = Boolean(state.pinnedCities?.length || state.settings?.settingsUpdatedAt);
    if (remoteEnvelope && isFirstSignIn && !localStorage.getItem(promptedKey) && localHasState) {
      const choice = await showSyncConflictPrompt(remoteEnvelope, remoteUpdatedAt);
      localStorage.setItem(promptedKey, "1");
      applyRemoteSyncEnvelope(remoteEnvelope, choice);
    } else if (remoteEnvelope) {
      localStorage.setItem(promptedKey, "1");
      applyRemoteSyncEnvelope(remoteEnvelope, "merge");
    }

    const envelope = buildCloudSyncEnvelope();
    const nowIso = new Date().toISOString();
    await fetch(`${base}/rest/v1/user_sync_state`, {
      method: "POST",
      headers: {
        "apikey": ZUS_SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        user_id: userId,
        schema_version: 2,
        envelope,
        settings_updated_at: envelope.settingsUpdatedAt,
        locations_updated_at: envelope.locationsUpdatedAt,
        updated_at: nowIso,
      }),
    });
    localStorage.setItem("zus_last_synced_at", nowIso);
    await fetchEntitlements(session);
    updateAccountUI();
  } catch (err) {
    console.warn("[Account] Cloud sync failed:", err);
  } finally {
    if (syncBtn && manualTrigger) {
      syncBtn.disabled = false;
      syncBtn.innerHTML = `<span>Sync Now</span>`;
    }
  }
}

function scheduleCloudSync() {
  const session = getAuthSession();
  if (!session?.access_token || !ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) return;
  clearTimeout(cloudSyncDebounceTimer);
  cloudSyncDebounceTimer = setTimeout(() => {
    syncAccountState();
  }, 1200);
}

function formatAppearanceModeLabel(mode) {
  switch (String(mode || "solar").toLowerCase()) {
    case "light":
      return "Daylight";
    case "dark":
      return "Storm Navy";
    case "system":
      return "System";
    case "solar":
    default:
      return "Solar";
  }
}

function formatLicenseSourceLabel(source) {
  switch (String(source || "").toLowerCase()) {
    case "founder_code":
      return "Founder Lifetime";
    case "app_store":
      return "App Store";
    case "play_store":
      return "Google Play";
    case "stripe":
      return "Web Subscription";
    case "promo":
      return "Complimentary Access";
    default:
      return "Verified";
  }
}

async function fetchBatchWeatherForCities(cities) {
  if (!Array.isArray(cities) || !cities.length) return false;
  const units = isTempCelsius() ? "metric" : "imperial";
  const bases = [ZUS_API_BASE];
  if (IS_LOCALHOST_DEV) bases.push(`${ZUS_API_HTTPS_HOST}/api/v1`);
  const payload = JSON.stringify({
    locations: cities.map((c) => ({
      id: c.id || cityIdForLoc(c),
      lat: Number(c.latitude),
      lon: Number(c.longitude),
      city: c.name,
    })),
    units,
  });

  let batchLoaded = false;
  for (let bIdx = 0; bIdx < bases.length; bIdx++) {
    const base = bases[bIdx];
    const ac = new AbortController();
    const tid = setTimeout(() => ac.abort(), bIdx === 0 && IS_LOCALHOST_DEV ? 2200 : 4500);
    try {
      const res = await fetch(`${base}/weather/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: ac.signal,
      });
      clearTimeout(tid);
      if (!res.ok) continue;
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      if (!items.length) continue;
      items.forEach((it, idx) => {
        const target = cities[idx];
        const key = it.id || (target ? cityIdForLoc(target) : null);
        if (!key) return;
        const toC = (val) =>
          val === null || val === undefined || !Number.isFinite(Number(val))
            ? null
            : units === "metric"
            ? Number(val)
            : ((Number(val) - 32) * 5) / 9;
        const rawTemp = it.temperatureCelsius ?? it.tempC ?? it.currentTempCelsius ?? toC(it.temperature ?? it.temp);
        const rawHigh = it.tempMaxCelsius ?? it.highC ?? toC(it.tempMax ?? it.high);
        const rawLow = it.tempMinCelsius ?? it.lowC ?? toC(it.tempMin ?? it.low);
        state.batchWeatherCache.set(key, {
          tempC: rawTemp !== null && rawTemp !== undefined ? Number(rawTemp) : null,
          highC: rawHigh !== null && rawHigh !== undefined ? Number(rawHigh) : null,
          lowC: rawLow !== null && rawLow !== undefined ? Number(rawLow) : null,
          wmoCode: Number(it.wmoCode ?? it.weatherCode ?? 0),
          conditionLabel: it.conditionLabel || it.condition || conditionFromWMO(it.wmoCode ?? 0).label,
          sunrise: it.sunrise || null,
          sunset: it.sunset || null,
          utcOffsetSeconds: it.utcOffsetSeconds ?? null,
        });
      });
      batchLoaded = true;
      break;
    } catch (_) {
      clearTimeout(tid);
    }
  }

  if (!batchLoaded) {
    const subset = cities.slice(0, 6);
    const results = await Promise.allSettled(
      subset.map(async (c) => {
        const key = cityIdForLoc(c);
        const raw = await fetchZusApiJson(
          `/weather?lat=${formatCacheGridCoord(c.latitude)}&lon=${formatCacheGridCoord(c.longitude)}&units=metric`,
          { timeoutMs: 3500 }
        );
        const cur = raw?.current || raw;
        if (!cur || !Number.isFinite(Number(cur.temperature ?? cur.temperatureCelsius ?? cur.tempC))) return false;
        const tempC = Number(cur.temperature ?? cur.temperatureCelsius ?? cur.tempC);
        const daily0 = Array.isArray(raw?.daily) ? raw.daily[0] : null;
        const highC = daily0 ? Number(daily0.tempMax ?? daily0.highC ?? tempC) : null;
        const lowC = daily0 ? Number(daily0.tempMin ?? daily0.lowC ?? tempC) : null;
        const wmo = Number(cur.weatherCode ?? cur.wmoCode ?? 0);
        state.batchWeatherCache.set(key, {
          tempC,
          highC: Number.isFinite(highC) ? highC : null,
          lowC: Number.isFinite(lowC) ? lowC : null,
          wmoCode: wmo,
          conditionLabel: cur.conditionLabel || conditionFromWMO(wmo).label,
          sunrise: raw?.astronomy?.sunrise || daily0?.sunrise || null,
          sunset: raw?.astronomy?.sunset || daily0?.sunset || null,
          utcOffsetSeconds: raw?.utcOffsetSeconds ?? raw?.timezoneOffsetSeconds ?? null,
        });
        return true;
      })
    );
    batchLoaded = results.some((r) => r.status === "fulfilled" && r.value);
  }

  if (batchLoaded && state.settingsScreen === "savedCities") {
    const modal = document.getElementById("settings-modal");
    if (modal && !modal.hasAttribute("hidden")) renderSpatialSettingsBody();
  }
  return batchLoaded;
}

async function redeemFounderCode(code) {
  const session = await ensureFreshAuthSession();
  if (!session?.access_token) {
    return { ok: false, error: "Please sign in to redeem a founder code." };
  }
  const cleanCode = (code || "").trim();
  if (!cleanCode) {
    return { ok: false, error: "Please enter a founder code." };
  }
  try {
    const resp = await fetch(`${ZUS_API_HTTPS_HOST}/api/v1/accounts/redeem-code`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code: cleanCode }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok) {
      await fetchEntitlements(session);
      await syncAccountState();
      return { ok: true, tier: data.tier || "founder" };
    } else {
      return { ok: false, error: data.detail || data.message || "Invalid or already-redeemed code." };
    }
  } catch (_) {
    return { ok: false, error: "Unable to reach redemption service. Please try again." };
  }
}

function updateAccountUI() {
  const session = getAuthSession();
  const signedOutView = document.getElementById("account-signed-out-view");
  const signedInView = document.getElementById("account-signed-in-view");
  const configNotice = document.getElementById("account-config-notice");
  const accountBtn = document.getElementById("account-btn");
  const navAccountBtn = document.getElementById("nav-account-btn");
  const navAccountLabel = document.getElementById("nav-account-label");
  const cachedTier = (localStorage.getItem("zus_user_tier") || "free").toLowerCase();

  if (!ZUS_SUPABASE_URL || !ZUS_SUPABASE_ANON_KEY) {
    if (configNotice) configNotice.removeAttribute("hidden");
  } else {
    if (configNotice) configNotice.setAttribute("hidden", "");
  }

  if (session && session.user) {
    if (signedOutView) signedOutView.setAttribute("hidden", "");
    if (signedInView) signedInView.removeAttribute("hidden");

    const tierTitle =
      cachedTier === "founder" ? "Founder" : cachedTier === "lifetime" ? "Lifetime" : cachedTier === "pro" ? "Pro" : "Synced";
    const userLabel = document.getElementById("account-user-label");
    if (userLabel) {
      userLabel.textContent = maskEmailOrId(session.user.email || session.user.id);
    }

    const tierPill = document.getElementById("account-tier-pill");
    if (tierPill) {
      tierPill.className = "account-tier-pill";
      if (cachedTier === "founder") {
        tierPill.textContent = "Founder";
        tierPill.classList.add("tier-founder");
      } else if (cachedTier === "lifetime") {
        tierPill.textContent = "Lifetime";
        tierPill.classList.add("tier-lifetime");
      } else if (cachedTier === "pro") {
        tierPill.textContent = "Pro";
        tierPill.classList.add("tier-pro");
      } else {
        tierPill.textContent = "Standard";
        tierPill.classList.add("tier-free");
      }
    }

    const meta = document.getElementById("account-profile-meta");
    const lastSync = localStorage.getItem("zus_last_synced_at");
    if (meta) {
      if (lastSync) {
        const d = new Date(lastSync);
        meta.textContent = `Sync active • Last synced ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
      } else {
        meta.textContent = "Sync active • Connected";
      }
    }

    if (accountBtn) accountBtn.textContent = `${tierTitle} • Synced`;
    if (navAccountBtn && navAccountLabel) {
      navAccountLabel.textContent = tierTitle;
      navAccountBtn.classList.add("is-signed-in");
      navAccountBtn.classList.toggle("is-pro", cachedTier === "pro" || cachedTier === "lifetime");
      navAccountBtn.classList.toggle("is-founder", cachedTier === "founder");
    }
  } else {
    if (signedOutView) signedOutView.removeAttribute("hidden");
    if (signedInView) signedInView.setAttribute("hidden", "");
    if (accountBtn) accountBtn.textContent = "Account";
    if (navAccountBtn && navAccountLabel) {
      navAccountLabel.textContent = "Sign In";
      navAccountBtn.classList.remove("is-signed-in", "is-pro", "is-founder");
    }
  }

  const settingsModal = document.getElementById("settings-modal");
  if (settingsModal && !settingsModal.hasAttribute("hidden")) {
    renderSpatialSettingsBody();
  }
}

/* Spatial Settings Modal Controller */
const settingsState = {
  screen: "root",
  selectedSlot: 0,
  resetArmed: false,
  deleteArmed: false,
  feedback: "",
  feedbackType: "",
};

function openSettingsModal(screen = "root", { preserveFeedback = false } = {}) {
  const modal = document.getElementById("settings-modal");
  const sheet = document.getElementById("settings-modal-sheet");
  if (!modal) return;
  clearTimeout(settingsModalCloseTimer);
  modal.classList.remove("closing");
  if (sheet) {
    sheet.style.transform = "";
    sheet.style.transition = "";
  }
  settingsState.screen = screen;
  settingsState.resetArmed = false;
  settingsState.deleteArmed = false;
  if (!preserveFeedback) settingsState.feedback = "";
  document.body.classList.add("modal-open");
  modal.removeAttribute("hidden");
  renderSpatialSettingsBody();
  if (screen === "savedCities" && state.pinnedCities.length) {
    fetchBatchWeatherForCities(state.pinnedCities).then((ok) => {
      if (ok && settingsState.screen === "savedCities") renderSpatialSettingsBody();
    });
  }
}

function closeSettingsModal() {
  const modal = document.getElementById("settings-modal");
  if (!modal || modal.hasAttribute("hidden")) return;
  modal.classList.add("closing");
  clearTimeout(settingsModalCloseTimer);
  settingsModalCloseTimer = setTimeout(() => {
    modal.classList.remove("closing");
    modal.setAttribute("hidden", "");
    syncModalBodyOpenState();
  }, 230);
}

function navigateSettings(screen) {
  settingsState.screen = screen;
  settingsState.resetArmed = false;
  settingsState.deleteArmed = false;
  settingsState.feedback = "";
  renderSpatialSettingsBody();
  if (screen === "savedCities" && state.pinnedCities.length) {
    fetchBatchWeatherForCities(state.pinnedCities).then((ok) => {
      if (ok && settingsState.screen === "savedCities") renderSpatialSettingsBody();
    });
  }
}

function renderSpatialSettingsBody() {
  const bodyEl = document.getElementById("settings-modal-body");
  const titleEl = document.getElementById("settings-modal-title");
  const kickerEl = document.getElementById("settings-modal-kicker");
  const backBtn = document.getElementById("settings-back-btn");
  if (!bodyEl) return;

  const scr = settingsState.screen;
  if (backBtn) {
    if (scr === "root") backBtn.setAttribute("hidden", "");
    else backBtn.removeAttribute("hidden");
  }

  const metaByScreen = {
    root: ["PREFERENCES & CLOUD SYNC", "Settings"],
    account: ["CLOUD ACCOUNT & LICENSE", "Account & Sync"],
    units: ["MEASUREMENT STANDARDS", "Units"],
    appearance: ["LIQUID GLASS & SKY THEME", "Appearance"],
    customize: ["PRO DASHBOARD BUILDER", "Customize View"],
    savedCities: ["PINNED LOCATIONS", "Saved Cities"],
    launchLocation: ["STARTUP BEHAVIOR", "Launch Location"],
    releaseNotes: ["WHAT'S NEW IN ZÜSCAST", "Release Notes"],
    privacy: ["ZERO-TRACKING ARCHITECTURE", "Privacy & Terms"],
  };
  const [kTxt, tTxt] = metaByScreen[scr] || metaByScreen.root;
  if (kickerEl) kickerEl.textContent = kTxt;
  if (titleEl) titleEl.textContent = tTxt;

  const session = getAuthSession();
  const tier = String(localStorage.getItem("zus_user_tier") || "free").toLowerCase();
  const proActive = isProUserActive();
  const s = state.settings;
  const chevronSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M9 5l7 7-7 7"/></svg>';

  if (scr === "root") {
    const presetLabel = ZUS_UNIT_PRESETS[s.unitPreset]?.label || "Custom";
    const appLabels = { solar: "Solar", light: "Daylight Sky", dark: "Storm Navy", system: "System" };
    const launchLabel =
      s.defaultLaunchScreen === "gps"
        ? "GPS Location"
        : s.defaultLaunchScreen === "last_viewed"
        ? "Last Viewed"
        : state.pinnedCities.find((c) => c.id === s.defaultLaunchScreen)?.name || "GPS Location";
    const acctSub = session?.user
      ? `${maskEmailOrId(session.user.email || session.user.id)} • ${tier === "founder" ? "Founder" : proActive ? "Pro" : "Synced"}`
      : "Sign in to sync settings & pinned cities";

    bodyEl.innerHTML = `
      <div class="settings-section">
        <div class="settings-group-label">Account</div>
        <div class="settings-card-group">
          <button type="button" class="settings-row-btn" data-nav="account">
            <span class="settings-row-left">
              <span class="settings-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>
              <span class="settings-row-copy">
                <span class="settings-row-title">${session?.user ? "Account & Cloud Sync" : "Sign In & Sync"}</span>
                <span class="settings-row-sub">${escapeHtml(acctSub)}</span>
              </span>
            </span>
            <span class="settings-row-right">${session?.user ? '<span class="nav-sync-dot" style="background:#34d399"></span>' : ""}${chevronSvg}</span>
          </button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-group-label">Customize</div>
        <div class="settings-card-group">
          <button type="button" class="settings-row-btn" data-nav="customize">
            <span class="settings-row-left">
              <span class="settings-row-icon" style="color:#fbbf24;background:rgba(251,191,36,0.14);border-color:rgba(251,191,36,0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg></span>
              <span class="settings-row-copy">
                <span class="settings-row-title">Customize View</span>
                <span class="settings-row-sub">Layout presets, Top 4 stats &amp; telemetry cards</span>
              </span>
            </span>
            <span class="settings-row-right"><span>${proActive ? "Unlocked" : "Pro"}</span>${chevronSvg}</span>
          </button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-group-label">Experience</div>
        <div class="settings-card-group">
          <button type="button" class="settings-row-btn" data-nav="units">
            <span class="settings-row-left">
              <span class="settings-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg></span>
              <span class="settings-row-copy"><span class="settings-row-title">Measurement Units</span><span class="settings-row-sub">${escapeHtml(ZUS_UNIT_PRESETS[s.unitPreset]?.desc || `${s.tempUnit} • ${s.windUnit}`)}</span></span>
            </span>
            <span class="settings-row-right"><span>${escapeHtml(presetLabel)}</span>${chevronSvg}</span>
          </button>
          <button type="button" class="settings-row-btn" data-nav="appearance">
            <span class="settings-row-left">
              <span class="settings-row-icon" style="color:#a78bfa;background:rgba(167,139,250,0.14);border-color:rgba(167,139,250,0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41"/></svg></span>
              <span class="settings-row-copy"><span class="settings-row-title">Appearance</span><span class="settings-row-sub">Liquid Glass &amp; living sky brightness</span></span>
            </span>
            <span class="settings-row-right"><span>${escapeHtml(appLabels[s.appearanceMode] || "Solar")}</span>${chevronSvg}</span>
          </button>
          <button type="button" class="settings-row-btn" data-nav="launchLocation">
            <span class="settings-row-left">
              <span class="settings-row-icon" style="color:#34d399;background:rgba(52,211,153,0.14);border-color:rgba(52,211,153,0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg></span>
              <span class="settings-row-copy"><span class="settings-row-title">Launch Location</span><span class="settings-row-sub">Where ZüsCast opens first</span></span>
            </span>
            <span class="settings-row-right"><span>${escapeHtml(launchLabel)}</span>${chevronSvg}</span>
          </button>
          <button type="button" class="settings-row-btn" data-nav="savedCities">
            <span class="settings-row-left">
              <span class="settings-row-icon" style="color:#fde047;background:rgba(250,204,21,0.14);border-color:rgba(250,204,21,0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>
              <span class="settings-row-copy"><span class="settings-row-title">Saved Cities</span><span class="settings-row-sub">Manage pinned cities &amp; mini-sky cards</span></span>
            </span>
            <span class="settings-row-right"><span>${state.pinnedCities.length} saved</span>${chevronSvg}</span>
          </button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-group-label">About &amp; Legal</div>
        <div class="settings-card-group">
          <button type="button" class="settings-row-btn" data-nav="releaseNotes">
            <span class="settings-row-left"><span class="settings-row-copy"><span class="settings-row-title">What's New</span><span class="settings-row-sub">Latest ZüsCast features &amp; polish</span></span></span>
            <span class="settings-row-right"><span>v1.11.0</span>${chevronSvg}</span>
          </button>
          <button type="button" class="settings-row-btn" data-nav="privacy">
            <span class="settings-row-left"><span class="settings-row-copy"><span class="settings-row-title">Privacy &amp; Terms</span><span class="settings-row-sub">Zero trackers • 7-point plain-English summary</span></span></span>
            <span class="settings-row-right">${chevronSvg}</span>
          </button>
          <a href="/support" target="_blank" rel="noopener" class="settings-row-btn" style="text-decoration:none;">
            <span class="settings-row-left"><span class="settings-row-copy"><span class="settings-row-title">Help &amp; Support</span><span class="settings-row-sub">Contact &amp; FAQ at zuscast.com/support</span></span></span>
            <span class="settings-row-right">${chevronSvg}</span>
          </a>
          <button type="button" class="settings-row-btn" id="settings-reset-btn">
            <span class="settings-row-left"><span class="settings-row-copy"><span class="settings-row-title" style="color:#fda4af;">${settingsState.resetArmed ? "Tap Again to Confirm Reset" : "Reset to Defaults"}</span><span class="settings-row-sub">Restore default units, theme &amp; layout</span></span></span>
          </button>
        </div>
      </div>`;

    bodyEl.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateSettings(btn.dataset.nav));
    });
    const resetBtn = document.getElementById("settings-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!settingsState.resetArmed) {
          settingsState.resetArmed = true;
          renderSpatialSettingsBody();
          return;
        }
        saveWebSettings(
          {
            ...ZUS_UNIT_PRESETS.us,
            unitPreset: "us",
            appearanceMode: "solar",
            defaultLaunchScreen: "gps",
            nowcastLayout: null,
          },
          { touchSettings: true, touchLayout: true }
        );
        applyLivingSkyTheme(state.weather);
        refreshAllDisplaysForUnits();
        scheduleCloudSync();
        settingsState.resetArmed = false;
        renderSpatialSettingsBody();
      });
    }
    return;
  }

  if (scr === "account") {
    if (!session?.user) {
      bodyEl.innerHTML = `
        <div class="account-hero-card">
          <div class="account-hero-icon"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#58c7ff" stroke-width="1.9"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg></div>
          <h3 class="account-hero-title">Sync Across Devices</h3>
          <p class="account-hero-desc">Optionally sync your measurement units, display preferences, Pro layouts, and pinned cities across iPhone, Android, and Web.</p>
          <div class="account-privacy-badge-row">
            <span class="account-feature-badge">Zero live GPS in cloud</span>
            <span class="account-feature-badge">Pins rounded to ~1 km</span>
            <span class="account-feature-badge">1-tap delete</span>
          </div>
        </div>
        <div class="account-oauth-buttons">
          <button type="button" class="account-oauth-btn account-apple-btn" id="s-apple-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 0.92-2.87-.9.04-2 .6-2.63 1.34-.56.64-1.05 1.71-.92 2.74 1.01.08 2.03-.5 2.63-1.21z"/></svg>
            <span>Continue with Apple</span>
          </button>
          <button type="button" class="account-oauth-btn account-google-btn" id="s-google-btn">
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
            <span>Continue with Google</span>
          </button>
        </div>
        ${settingsState.feedback ? `<div class="account-code-feedback ${settingsState.feedbackType}" id="s-oauth-feedback">${escapeHtml(settingsState.feedback)}</div>` : ""}`;
      document.getElementById("s-apple-btn")?.addEventListener("click", () => initiateOAuth("apple"));
      document.getElementById("s-google-btn")?.addEventListener("click", () => initiateOAuth("google"));
      return;
    }

    const providers = Array.isArray(session.user.app_metadata?.providers)
      ? session.user.app_metadata.providers
      : [session.user.app_metadata?.provider].filter(Boolean);
    const lastSync = localStorage.getItem("zus_last_synced_at");
    const syncText = lastSync ? `Last synced ${new Date(lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Sync active";
    const ent = state.entitlement || JSON.parse(localStorage.getItem("zus_entitlement_meta") || "null") || {};
    const tierClass = tier === "founder" ? "tier-founder" : tier === "lifetime" ? "tier-lifetime" : tier === "pro" ? "tier-pro" : "tier-free";
    const tierLabel = tier === "founder" ? "Founder" : tier === "lifetime" ? "Lifetime" : tier === "pro" ? "Pro" : "Standard";

    bodyEl.innerHTML = `
      <div class="account-profile-card">
        <div class="account-profile-header">
          <div class="account-avatar-circle" style="background:var(--glass-select-fill);border:1px solid var(--glass-select-edge);color:var(--glass-active-color);">Z</div>
          <div class="account-profile-info">
            <div class="account-profile-name-row">
              <span class="account-label">${escapeHtml(maskEmailOrId(session.user.email || session.user.id))}</span>
              <span class="account-tier-pill ${tierClass}">${tierLabel}</span>
            </div>
            <div class="account-profile-meta">${escapeHtml(syncText)}</div>
          </div>
        </div>
        <div class="account-actions-row">
          <button type="button" class="liquid-glass-pill account-sync-btn" id="s-sync-btn">Sync Now</button>
          <button type="button" class="liquid-glass-pill" id="s-refresh-lic-btn">Refresh License</button>
          <button type="button" class="liquid-glass-pill account-signout-btn" id="s-signout-btn">Sign Out</button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-group-label">Connected Logins</div>
        <div class="settings-card-group">
          <div class="settings-unit-row"><span>Apple ID</span><span class="detail-status-pill ${providers.includes("apple") ? "pill-emerald" : "pill-sky"}">${providers.includes("apple") ? "Connected" : "Link on iOS / Web"}</span></div>
          <div class="settings-unit-row"><span>Google Account</span><span class="detail-status-pill ${providers.includes("google") ? "pill-emerald" : "pill-sky"}">${providers.includes("google") ? "Connected" : "Link on iOS / Web"}</span></div>
        </div>
      </div>

      <div class="account-code-card">
        <div class="account-code-header">
          <span class="section-kicker">ZÜSCAST PRO &amp; FOUNDER ACCESS</span>
          <span class="account-code-subtitle">${proActive ? `Active ${tierLabel} license (${formatLicenseSourceLabel(ent.source)}). Custom layouts synced.` : "Redeem a founder access code or upgrade on iOS to unlock custom Pro layouts."}</span>
        </div>
        <form class="account-code-row" id="s-redeem-form" onsubmit="return false;">
          <input type="text" id="s-code-input" class="account-code-input" placeholder="Enter founder code" autocomplete="off" autocapitalize="characters" spellcheck="false" />
          <button type="submit" class="liquid-glass-pill account-code-submit-btn">Redeem</button>
        </form>
        ${settingsState.feedback ? `<div class="account-code-feedback ${settingsState.feedbackType}">${escapeHtml(settingsState.feedback)}</div>` : ""}
      </div>

      <div class="settings-section">
        <div class="settings-card-group">
          <button type="button" class="settings-row-btn" id="s-delete-acct-btn">
            <span class="settings-row-copy">
              <span class="settings-row-title" style="color:#fda4af;">${settingsState.deleteArmed ? "Tap Again to Permanently Delete Account" : "Delete Account"}</span>
              <span class="settings-row-sub">Permanently removes your cloud sync record and entitlements</span>
            </span>
          </button>
        </div>
      </div>`;

    document.getElementById("s-sync-btn")?.addEventListener("click", async () => {
      await syncAccountState(true);
      settingsState.feedback = "Cloud backup synced.";
      settingsState.feedbackType = "success";
      renderSpatialSettingsBody();
    });
    document.getElementById("s-refresh-lic-btn")?.addEventListener("click", async () => {
      await bootstrapAccount(session);
      await fetchEntitlements(session);
      updateAccountUI();
      settingsState.feedback = "License status refreshed.";
      settingsState.feedbackType = "success";
      renderSpatialSettingsBody();
    });
    document.getElementById("s-signout-btn")?.addEventListener("click", () => {
      saveAuthSession(null);
      updateAccountUI();
      if (state.weather) renderDashboard();
      renderSpatialSettingsBody();
    });
    document.getElementById("s-redeem-form")?.addEventListener("submit", async () => {
      const val = document.getElementById("s-code-input")?.value.trim();
      if (!val) return;
      const res = await redeemFounderCode(val);
      settingsState.feedback = res.ok ? `Success! ${(res.tier || "founder").toUpperCase()} unlocked.` : res.error || "Invalid code.";
      settingsState.feedbackType = res.ok ? "success" : "error";
      updateAccountUI();
      if (state.weather) renderDashboard();
      renderSpatialSettingsBody();
    });
    document.getElementById("s-delete-acct-btn")?.addEventListener("click", async () => {
      if (!settingsState.deleteArmed) {
        settingsState.deleteArmed = true;
        renderSpatialSettingsBody();
        return;
      }
      try {
        const res = await fetch(`${ZUS_API_HTTPS_HOST}/api/v1/accounts/me`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        });
        if (!res.ok) throw new Error(`Delete failed (${res.status})`);
        saveAuthSession(null);
        updateAccountUI();
        renderSpatialSettingsBody();
      } catch (err) {
        settingsState.feedback = err?.message || "Unable to delete account.";
        settingsState.feedbackType = "error";
        settingsState.deleteArmed = false;
        renderSpatialSettingsBody();
      }
    });
    return;
  }

  if (scr === "units") {
    const unitRows = [
      { key: "tempUnit", label: "Temperature", opts: [{ v: "F", l: "°F" }, { v: "C", l: "°C" }] },
      { key: "windUnit", label: "Wind Speed", opts: [{ v: "mph", l: "mph" }, { v: "kmh", l: "km/h" }, { v: "ms", l: "m/s" }, { v: "knots", l: "kn" }] },
      { key: "pressureUnit", label: "Pressure", opts: [{ v: "inHg", l: "inHg" }, { v: "hPa", l: "hPa" }, { v: "mmHg", l: "mmHg" }] },
      { key: "precipUnit", label: "Rain & Snow", opts: [{ v: "in", l: "in" }, { v: "mm", l: "mm" }] },
      { key: "distanceUnit", label: "Distance", opts: [{ v: "mi", l: "mi" }, { v: "km", l: "km" }] },
    ];
    bodyEl.innerHTML = `
      <div class="settings-section">
        <div class="settings-group-label">Regional Presets</div>
        <div class="settings-preset-grid">
          ${Object.entries(ZUS_UNIT_PRESETS).map(([k, p]) => `
            <button type="button" class="settings-preset-card ${s.unitPreset === k ? "is-active" : ""}" data-preset="${k}">
              <span class="settings-preset-title">${escapeHtml(p.label)}</span>
              <span class="settings-preset-sub">${escapeHtml(p.desc)}</span>
            </button>`).join("")}
        </div>
      </div>
      <div class="settings-section">
        <div class="settings-group-label">Custom Units</div>
        <div class="settings-card-group">
          ${unitRows.map((row) => `
            <div class="settings-unit-row">
              <span class="settings-row-title">${row.label}</span>
              <div class="settings-segmented">
                ${row.opts.map((o) => `
                  <button type="button" class="settings-seg-btn ${s[row.key] === o.v ? "is-active" : ""}" data-unit-key="${row.key}" data-unit-val="${o.v}">${o.l}</button>
                `).join("")}
              </div>
            </div>`).join("")}
        </div>
      </div>`;

    bodyEl.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.preset;
        const p = ZUS_UNIT_PRESETS[k];
        if (!p) return;
        saveWebSettings({
          unitPreset: k,
          tempUnit: p.tempUnit,
          windUnit: p.windUnit,
          pressureUnit: p.pressureUnit,
          precipUnit: p.precipUnit,
          distanceUnit: p.distanceUnit,
        }, { touchSettings: true });
        refreshAllDisplaysForUnits();
        scheduleCloudSync();
        renderSpatialSettingsBody();
      });
    });

    bodyEl.querySelectorAll("[data-unit-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.unitKey;
        const v = btn.dataset.unitVal;
        saveWebSettings({ [k]: v, unitPreset: "custom" }, { touchSettings: true });
        refreshAllDisplaysForUnits();
        scheduleCloudSync();
        renderSpatialSettingsBody();
      });
    });
    return;
  }

  if (scr === "appearance") {
    const swatches = [
      { id: "solar", title: "Solar (Default)", desc: "Follows local sunrise & sunset", cls: "swatch-solar" },
      { id: "light", title: "Daylight Sky", desc: "Bright Smoked Sky Glass", cls: "swatch-light" },
      { id: "dark", title: "Storm Navy", desc: "Deep nocturnal obsidian glass", cls: "swatch-dark" },
      { id: "system", title: "System", desc: "Matches OS color theme", cls: "swatch-system" },
    ];
    bodyEl.innerHTML = `
      <div class="settings-swatch-grid">
        ${swatches.map((sw) => `
          <button type="button" class="settings-swatch-card ${s.appearanceMode === sw.id ? "is-active" : ""}" data-appearance="${sw.id}">
            <div class="settings-swatch-preview ${sw.cls}"></div>
            <span class="settings-preset-title">${sw.title}</span>
            <span class="settings-preset-sub">${sw.desc}</span>
          </button>`).join("")}
      </div>`;
    bodyEl.querySelectorAll("[data-appearance]").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveWebSettings({ appearanceMode: btn.dataset.appearance }, { touchSettings: true });
        applyLivingSkyTheme(state.weather);
        scheduleCloudSync();
        renderSpatialSettingsBody();
      });
    });
    return;
  }

  if (scr === "savedCities") {
    const currentPinned = isLocationPinned(state.location);
    bodyEl.innerHTML = `
      <div class="settings-section">
        <button type="button" class="tile-modal-jump-btn" id="s-pin-current-btn" style="width:100%;">
          ${currentPinned ? `Pinned: ${escapeHtml(state.location.name)} (Tap to Unpin)` : `Pin ${escapeHtml(state.location.name)} to Saved Cities`}
        </button>
      </div>
      <div class="settings-section">
        <div class="settings-group-label">Pinned Locations (${state.pinnedCities.length})</div>
        <div class="settings-city-list" id="s-city-list">
          ${state.pinnedCities.length ? state.pinnedCities.map((c, idx) => {
            const cw = state.batchWeatherCache.get(cityIdForLoc(c));
            const atm = cw ? (cw.wmoCode >= 95 ? "thunderstorm" : [61, 63, 65, 80, 81, 82].includes(cw.wmoCode) ? "rain" : cw.wmoCode === 3 ? "overcast" : cw.wmoCode === 1 || cw.wmoCode === 2 ? "partlyCloudy" : "clear") : "clear";
            const nowMin = getCityMinutesFallback(cw?.utcOffsetSeconds ?? 0);
            const srMin = cw?.sunrise ? (parseClockParts(cw.sunrise)?.frac ?? 6.5) * 60 : 405;
            const ssMin = cw?.sunset ? (parseClockParts(cw.sunset)?.frac ?? 18.5) * 60 : 1095;
            const miniSky = resolveSkyAppearance({ nowMinutes: nowMin, sunriseMinutes: srMin, sunsetMinutes: ssMin, atmosphere: atm });
            const bgGrad = `linear-gradient(135deg, ${miniSky.stops[0]} 0%, ${miniSky.stops[2]} 55%, ${miniSky.stops[4]} 100%)`;
            return `
            <div class="settings-city-card" data-jump-city="${idx}" style="background:${bgGrad};">
              <div class="settings-city-info">
                <span class="settings-city-name">${escapeHtml(c.name)}</span>
                <span class="settings-city-meta">${escapeHtml(c.region || "Saved location")}${cw ? ` • ${escapeHtml(cw.conditionLabel)}` : ""}</span>
              </div>
              <div class="settings-city-right">
                <div class="settings-city-temp-col">
                  <div class="settings-city-temp">${cw && Number.isFinite(cw.tempC) ? formatTemp(cw.tempC) : "--°"}</div>
                  ${cw && Number.isFinite(cw.highC) ? `<div class="settings-city-hl">H ${formatTemp(cw.highC)} L ${formatTemp(cw.lowC)}</div>` : ""}
                </div>
                <div class="settings-city-actions">
                  ${idx > 0 ? `<button type="button" class="settings-city-mini-btn" data-move="${idx}" data-dir="-1" title="Move Up">↑</button>` : ""}
                  <button type="button" class="settings-city-mini-btn" data-unpin="${idx}" title="Unpin">&times;</button>
                </div>
              </div>
            </div>`;
          }).join("") : `<div class="settings-release-card"><p class="tile-modal-narrative">No pinned cities yet. Tap the star icon next to any city or tap the button above.</p></div>`}
        </div>
        <p class="account-legal-footnote">Saved coordinates are rounded to ~1 km (0.01°) before cloud sync for your privacy.</p>
      </div>`;

    document.getElementById("s-pin-current-btn")?.addEventListener("click", async () => {
      togglePinLocation(state.location);
      await fetchBatchWeatherForCities(state.pinnedCities);
      renderSpatialSettingsBody();
    });

    bodyEl.querySelectorAll("[data-move]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.move);
        const copy = [...state.pinnedCities];
        if (i > 0) {
          [copy[i - 1], copy[i]] = [copy[i], copy[i - 1]];
          savePinnedCities(copy, true);
          renderSpatialSettingsBody();
        }
      });
    });

    bodyEl.querySelectorAll("[data-unpin]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.unpin);
        const copy = state.pinnedCities.filter((_, idx) => idx !== i);
        savePinnedCities(copy, true);
        renderSpatialSettingsBody();
      });
    });

    bodyEl.querySelectorAll("[data-jump-city]").forEach((card) => {
      card.addEventListener("click", () => {
        const c = state.pinnedCities[Number(card.dataset.jumpCity)];
        if (!c) return;
        state.location = { name: c.name, region: c.region || "", latitude: c.latitude, longitude: c.longitude };
        saveRecentSearch(state.location);
        closeSettingsModal();
        loadWeatherForCurrentLocation();
      });
    });
    return;
  }

  if (scr === "launchLocation") {
    const opts = [
      { id: "gps", title: "Current Location (GPS)", sub: "Automatically detect local weather on open" },
      { id: "last_viewed", title: "Last Viewed City", sub: "Reopen your most recently viewed city" },
      ...state.pinnedCities.map((c) => ({ id: c.id, title: c.name, sub: c.region || "Pinned city" })),
    ];
    bodyEl.innerHTML = `
      <div class="settings-card-group">
        ${opts.map((o) => `
          <button type="button" class="settings-row-btn" data-launch-id="${escapeHtml(o.id)}">
            <span class="settings-row-copy"><span class="settings-row-title">${escapeHtml(o.title)}</span><span class="settings-row-sub">${escapeHtml(o.sub)}</span></span>
            <span class="settings-row-right">${s.defaultLaunchScreen === o.id ? '<span class="detail-status-pill pill-sky">Active</span>' : ""}</span>
          </button>`).join("")}
      </div>`;
    bodyEl.querySelectorAll("[data-launch-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveWebSettings({ defaultLaunchScreen: btn.dataset.launchId }, { touchSettings: true });
        scheduleCloudSync();
        renderSpatialSettingsBody();
      });
    });
    return;
  }

  if (scr === "customize") {
    const activeLayout = s.nowcastLayout || {
      presetId: "balanced",
      topRow: [...ZUS_LAYOUT_PRESETS.balanced.topRow],
      tiles: Object.keys(ZUS_TILE_META).map((id, idx) => ({ id, enabled: ZUS_DEFAULT_BENTO_ORDER.includes(id), order: idx })),
    };
    const topRow = Array.isArray(activeLayout.topRow) && activeLayout.topRow.length === 4 ? activeLayout.topRow : ZUS_LAYOUT_PRESETS.balanced.topRow;
    const enabledBentoIds = getEffectiveBentoTileIds();

    bodyEl.innerHTML = `
      ${!proActive ? `<div class="account-code-card"><div class="account-code-header"><span class="section-kicker" style="color:#fbbf24;">ZÜSCAST PRO CUSTOMIZATION</span><span class="account-code-subtitle">Preview Pro presets below. Sign in with ZüsCast Pro or Founder access to unlock live layout editing across devices.</span></div></div>` : ""}
      <div class="settings-section">
        <div class="settings-group-label">Layout Presets</div>
        <div class="settings-preset-grid">
          ${Object.values(ZUS_LAYOUT_PRESETS).map((p) => `
            <button type="button" class="settings-preset-card ${activeLayout.presetId === p.id ? "is-active" : ""}" data-lpreset="${p.id}" ${!proActive ? 'disabled style="opacity:0.65;cursor:not-allowed;"' : ""}>
              <span class="settings-preset-title">${escapeHtml(p.label)}</span>
              <span class="settings-preset-sub">${escapeHtml(p.desc)}</span>
            </button>`).join("")}
        </div>
      </div>
      <div class="settings-section">
        <div class="settings-group-label">Top 4 Hero Stats (Select Slot &amp; Pick Metric)</div>
        <div class="settings-slots-grid">
          ${topRow.map((mId, idx) => `
            <button type="button" class="settings-slot-pill ${settingsState.selectedSlot === idx ? "is-selected" : ""}" data-slot-idx="${idx}">
              <span class="settings-slot-num">Slot ${idx + 1}</span>
              <span class="settings-slot-name">${escapeHtml(ZUS_TILE_META[mId]?.short || mId)}</span>
            </button>`).join("")}
        </div>
        <div class="settings-customize-chip-grid" style="margin-top:6px;">
          ${Object.entries(ZUS_TILE_META).map(([mId, m]) => `
            <button type="button" class="settings-metric-chip ${topRow[settingsState.selectedSlot] === mId ? "is-active" : ""}" data-slot-metric="${mId}" ${!proActive ? 'disabled style="opacity:0.6;"' : ""}>${escapeHtml(m.short)}</button>`).join("")}
        </div>
      </div>
      <div class="settings-section">
        <div class="settings-group-label">Telemetry Bento Grid (${enabledBentoIds.length} active)</div>
        <div class="settings-card-group">
          ${Object.entries(ZUS_TILE_META).map(([id, m]) => {
            const on = enabledBentoIds.includes(id);
            return `
            <button type="button" class="settings-row-btn" data-toggle-tile="${id}" ${!proActive ? 'disabled style="opacity:0.65;"' : ""}>
              <span class="settings-row-left">
                <span class="detail-card-icon" style="color:${m.color};">${getTelemetryIconSvg(id)}</span>
                <span class="settings-row-title">${escapeHtml(m.label)}</span>
              </span>
              <span class="detail-status-pill ${on ? "pill-emerald" : "pill-sky"}">${on ? "Enabled" : "Hidden"}</span>
            </button>`;
          }).join("")}
        </div>
      </div>`;

    bodyEl.querySelectorAll("[data-slot-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        settingsState.selectedSlot = Number(btn.dataset.slotIdx);
        renderSpatialSettingsBody();
      });
    });

    if (proActive) {
      bodyEl.querySelectorAll("[data-lpreset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = ZUS_LAYOUT_PRESETS[btn.dataset.lpreset];
          if (!p) return;
          const tiles = Object.keys(ZUS_TILE_META).map((id, i) => ({
            id,
            enabled: p.bento.includes(id),
            order: p.bento.includes(id) ? p.bento.indexOf(id) : 100 + i,
          }));
          saveWebSettings({ nowcastLayout: { presetId: p.id, topRow: [...p.topRow], tiles } }, { touchLayout: true });
          if (state.weather) renderDashboard();
          scheduleCloudSync();
          renderSpatialSettingsBody();
        });
      });

      bodyEl.querySelectorAll("[data-slot-metric]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextTop = [...topRow];
          nextTop[settingsState.selectedSlot] = btn.dataset.slotMetric;
          const curTiles = Array.isArray(activeLayout.tiles) ? activeLayout.tiles : Object.keys(ZUS_TILE_META).map((id, i) => ({ id, enabled: ZUS_DEFAULT_BENTO_ORDER.includes(id), order: i }));
          saveWebSettings({ nowcastLayout: { ...activeLayout, presetId: "custom", topRow: nextTop, tiles: curTiles } }, { touchLayout: true });
          if (state.weather) renderDashboard();
          scheduleCloudSync();
          renderSpatialSettingsBody();
        });
      });

      bodyEl.querySelectorAll("[data-toggle-tile]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.toggleTile;
          const baseTiles = Array.isArray(activeLayout.tiles) && activeLayout.tiles.length
            ? activeLayout.tiles.map((t) => ({ ...t }))
            : Object.keys(ZUS_TILE_META).map((k, i) => ({ id: k, enabled: ZUS_DEFAULT_BENTO_ORDER.includes(k), order: i }));
          const idx = baseTiles.findIndex((t) => t.id === id);
          if (idx >= 0) {
            baseTiles[idx].enabled = !baseTiles[idx].enabled;
          } else {
            baseTiles.push({ id, enabled: true, order: baseTiles.length });
          }
          saveWebSettings({ nowcastLayout: { ...activeLayout, presetId: "custom", topRow, tiles: baseTiles } }, { touchLayout: true });
          if (state.weather) renderDashboard();
          scheduleCloudSync();
          renderSpatialSettingsBody();
        });
      });
    }
    return;
  }

  if (scr === "releaseNotes") {
    const notes = [
      {
        ver: "v1.11.0 • Platform Parity",
        title: "Full Brand & Living Sky Parity",
        items: [
          "Introduced the continuous 56-sky solar elevation engine with smooth 5-stop atmospheric gradients and layered cloud sprites.",
          "Added location-aware Smoked Sky Glass for bright daylight hours and Storm Navy Glass at night.",
          "Brought Spatial Settings, Saved Cities mini-sky previews, granular 5-unit customization, and Pro dashboard layouts to web.",
        ],
      },
      {
        ver: "v2.37.5",
        title: "Clean Night Sky Astrophotography",
        items: [
          "Refined the 138-star astrophotography field and subtle galactic band with gentle multi-group scintillation.",
          "Synchronized telemetry unit presets and saved location pins across iPhone, Android, and Web.",
        ],
      },
    ];
    bodyEl.innerHTML = notes.map((n) => `
      <div class="settings-release-card">
        <div class="settings-release-head">
          <strong>${escapeHtml(n.title)}</strong>
          <span class="settings-release-ver">${escapeHtml(n.ver)}</span>
        </div>
        <ul class="settings-release-list">${n.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>
      </div>`).join("");
    return;
  }

  if (scr === "privacy") {
    const clauses = [
      ["1. Zero Tracking & Zero Ad SDKs", "No ad networks, fingerprinting scripts, or data brokers—ever."],
      ["2. Ephemeral Forecast Lookups", "Only atmospheric grid coordinates are queried for forecasts; search history and current views stay private."],
      ["3. Privacy-Rounded Cloud Sync", "Pinned cities synced to your account are rounded to ~1 km (0.01°) precision and deleted on command."],
      ["4. One-Tap Account Deletion", "Delete your cloud sync backup and entitlements permanently right inside Account Settings."],
      ["5. Hyperlocal Station & Radar Integration", "Live precipitation, alerts, and model agreement update in real time without selling user telemetry."],
      ["6. Local-First Preferences", "ZüsCast works fully without an account; all settings save directly on your device."],
      ["7. Safety Advisory", "Always follow official local emergency alerts during severe weather events."],
    ];
    bodyEl.innerHTML = `
      ${clauses.map(([t, d]) => `
        <div class="settings-clause-card">
          <strong style="font-size:0.86rem;">${escapeHtml(t)}</strong>
          <p class="tile-modal-narrative">${escapeHtml(d)}</p>
        </div>`).join("")}
      <div class="account-footer-links">
        <a href="/privacy" class="account-text-link" target="_blank" rel="noopener">Full Privacy Policy</a>
        <span class="account-link-divider">&bull;</span>
        <a href="/terms" class="account-text-link" target="_blank" rel="noopener">Terms of Use</a>
        <span class="account-link-divider">&bull;</span>
        <a href="/support" class="account-text-link" target="_blank" rel="noopener">Support</a>
      </div>`;
  }
}

function getCityMinutesFallback(utcOffsetSeconds = 0) {
  const shifted = new Date(Date.now() + utcOffsetSeconds * 1000);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

function openAccountModal() {
  openSettingsModal("account");
}

function closeAccountModal() {
  closeSettingsModal();
  const modal = document.getElementById("account-modal");
  if (modal && !modal.hasAttribute("hidden")) {
    modal.setAttribute("hidden", "");
    syncModalBodyOpenState();
  }
}

function initAccountSync() {
  const navSettingsBtn = document.getElementById("nav-settings-btn");
  if (navSettingsBtn) navSettingsBtn.addEventListener("click", () => openSettingsModal("root"));

  const navAccountBtn = document.getElementById("nav-account-btn");
  if (navAccountBtn) navAccountBtn.addEventListener("click", () => openSettingsModal("account"));

  const accountBtn = document.getElementById("account-btn");
  if (accountBtn) accountBtn.addEventListener("click", () => openSettingsModal("account"));

  document.getElementById("settings-back-btn")?.addEventListener("click", () => navigateSettings("root"));
  document.getElementById("settings-modal-close")?.addEventListener("click", closeSettingsModal);
  const settingsBackdrop = document.getElementById("settings-modal");
  if (settingsBackdrop) {
    settingsBackdrop.addEventListener("click", (e) => {
      if (e.target === settingsBackdrop) closeSettingsModal();
    });
  }
  bindSheetSwipeDismiss("settings-modal-sheet", "settings-sheet-grabber-bar", closeSettingsModal);

  const closeBtn = document.getElementById("account-modal-close");
  if (closeBtn) closeBtn.addEventListener("click", closeAccountModal);
  const modalBackdrop = document.getElementById("account-modal");
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeAccountModal();
    });
  }

  document.getElementById("account-apple-login-btn")?.addEventListener("click", () => initiateOAuth("apple"));
  document.getElementById("account-google-login-btn")?.addEventListener("click", () => initiateOAuth("google"));
  document.getElementById("account-sync-now-btn")?.addEventListener("click", () => syncAccountState(true));
  document.getElementById("account-signout-btn")?.addEventListener("click", () => {
    saveAuthSession(null);
    updateAccountUI();
  });

  (async function () {
    const justSignedIn = await handleOAuthCallback();
    updateAccountUI();

    const session = await ensureFreshAuthSession();
    if (session?.access_token) {
      if (!justSignedIn) {
        await bootstrapAccount(session);
        await syncAccountState(false, false);
      }
      fetchEntitlements(session).then(() => {
        updateAccountUI();
        if (state.weather) renderDashboard();
      });
    }
  })();

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const sModal = document.getElementById("settings-modal");
      if (sModal && !sModal.hasAttribute("hidden")) closeSettingsModal();
      const aModal = document.getElementById("account-modal");
      if (aModal && !aModal.hasAttribute("hidden")) closeAccountModal();
    }
  });
}

/* Boot ZüsCast */
document.addEventListener("DOMContentLoaded", () => {
  initVersionUpdateWatcher();
  renderLocationsStrip();
  setupCitySearch();
  setupControls();
  initAccountSync();
  atmosphereCanvas.init();
  dopplerRadarMap.init();

  const launchMode = state.settings?.defaultLaunchScreen || "gps";
  if (launchMode && launchMode !== "gps" && launchMode !== "last_viewed") {
    const pinnedTarget = state.pinnedCities.find((c) => c.id === launchMode);
    if (pinnedTarget) {
      state.location = { ...pinnedTarget };
      loadWeatherForCurrentLocation();
      return;
    }
  }
  if (launchMode === "last_viewed" && state.recentSearches.length > 0) {
    state.location = { ...state.recentSearches[0] };
    loadWeatherForCurrentLocation();
    return;
  }

  let initialFallbackTimer = null;
  const triggerInitialLoad = () => {
    if (initialFallbackTimer) {
      clearTimeout(initialFallbackTimer);
      initialFallbackTimer = null;
    }
    if (!bootWeatherLoaded && weatherLoadSeqId === 0) {
      loadWeatherForCurrentLocation();
    }
  };

  if (navigator.permissions && typeof navigator.permissions.query === "function") {
    navigator.permissions
      .query({ name: "geolocation" })
      .then((perm) => {
        if (perm.state === "granted") {
          initialFallbackTimer = setTimeout(triggerInitialLoad, 650);
          acquireUserLocation(true, (didStartLoad) => {
            if (!didStartLoad) {
              triggerInitialLoad();
            } else if (initialFallbackTimer) {
              clearTimeout(initialFallbackTimer);
              initialFallbackTimer = null;
            }
          });
        } else if (perm.state === "denied") {
          loadWeatherForCurrentLocation();
        } else {
          loadWeatherForCurrentLocation();
          acquireUserLocation(true);
        }
      })
      .catch(() => {
        loadWeatherForCurrentLocation();
        acquireUserLocation(true);
      });
  } else {
    loadWeatherForCurrentLocation();
    acquireUserLocation(true);
  }
});
