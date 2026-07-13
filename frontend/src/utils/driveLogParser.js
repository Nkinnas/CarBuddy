/* Universal OBD2 CSV drive-log parser.
   Known channels get friendly names, unit detection, and conversion to a fixed
   display unit. Every other numeric column passes through raw so it can still
   be plotted in the Compare chart. */

export const KNOWN_CHANNELS = [
  {
    key: "rpm",
    label: "RPM",
    color: "#f97316",
    displayUnit: "rpm",
    aliases: ["engine speed", "engine rpm", "rpm", "engine speed rpm"],
  },
  {
    key: "boost",
    label: "Boost",
    color: "#3b82f6",
    displayUnit: "psi",
    aliases: [
      "boost pressure",
      "boost",
      "manifold pressure",
      "charge air pressure",
      "relative boost pressure",
      "boost pressure gauge",
    ],
    metricAliases: ["boost pressure", "charge air pressure"],
    units: {
      psi: { to: (v) => v, from: (v) => v },
      bar: { to: (v) => v * 14.5038, from: (v) => v / 14.5038 },
      kPa: { to: (v) => v * 0.145038, from: (v) => v / 0.145038 },
    },
    metricUnit: "bar",
    guessUnit: (max) => (max <= 4 ? "bar" : max > 60 ? "kPa" : "psi"),
  },
  {
    key: "speed",
    label: "Speed",
    color: "#10b981",
    displayUnit: "mph",
    aliases: ["vehicle speed", "speed", "gps speed", "speed obd", "wheel speed"],
    metricAliases: ["vehicle speed"],
    units: {
      mph: { to: (v) => v, from: (v) => v },
      kph: { to: (v) => v * 0.621371, from: (v) => v / 0.621371 },
    },
    metricUnit: "kph",
    guessUnit: (max) => (max > 130 ? "kph" : "mph"),
  },
  {
    key: "pedal",
    label: "Pedal",
    color: "#eab308",
    displayUnit: "%",
    aliases: [
      "normalized accelerator pedal angle",
      "accelerator pedal position",
      "accelerator position",
      "accel pedal position",
      "pedal position",
      "throttle position",
      "throttle",
    ],
    units: {
      "%": { to: (v) => v, from: (v) => v },
      "0-1": { to: (v) => v * 100, from: (v) => v / 100 },
    },
    displayUnits: ["%"], // 0-1 is only a logging format; always shown as %
    guessUnit: (max) => (max <= 1.5 ? "0-1" : "%"),
  },
  {
    key: "coolant",
    label: "Coolant",
    color: "#ef4444",
    displayUnit: "°F",
    aliases: [
      "coolant temperature",
      "engine coolant temperature",
      "coolant temp",
      "engine coolant temp",
      "coolant",
      "water temperature",
      "water temp",
      "ect",
    ],
    metricAliases: ["coolant temperature", "engine coolant temperature"],
    units: {
      "°F": { to: (v) => v, from: (v) => v },
      "°C": { to: (v) => (v * 9) / 5 + 32, from: (v) => ((v - 32) * 5) / 9 },
    },
    metricUnit: "°C",
    guessUnit: (max) => (max <= 130 ? "°C" : "°F"),
  },
  {
    key: "intake",
    label: "Intake Air",
    color: "#06b6d4",
    displayUnit: "°F",
    aliases: [
      "intake air temperature",
      "intake air temp",
      "intake temp",
      "intake temperature",
      "air intake temperature",
      "charge air temperature",
      "iat",
    ],
    metricAliases: ["intake air temperature"],
    units: {
      "°F": { to: (v) => v, from: (v) => v },
      "°C": { to: (v) => (v * 9) / 5 + 32, from: (v) => ((v - 32) * 5) / 9 },
    },
    metricUnit: "°C",
    guessUnit: (max) => (max <= 90 ? "°C" : "°F"),
  },
  {
    key: "power",
    label: "Power",
    color: "#a855f7",
    displayUnit: "hp",
    aliases: [
      "effective engine power",
      "engine power",
      "power",
      "calculated power",
      "power at the wheels",
    ],
    metricAliases: ["effective engine power"],
    units: {
      hp: { to: (v) => v, from: (v) => v },
      kW: { to: (v) => v * 1.34102, from: (v) => v / 1.34102 },
      PS: { to: (v) => v * 0.98632, from: (v) => v / 0.98632 },
    },
    metricUnit: "kW",
    guessUnit: () => "hp",
  },
];

export const DEF_BY_KEY = Object.fromEntries(
  KNOWN_CHANNELS.map((d) => [d.key, d]),
);

const TIME_ALIASES = [
  "time",
  "time s",
  "time sec",
  "time seconds",
  "device time",
  "timestamp",
  "elapsed time",
];

const EXTRA_COLORS = [
  "#ec4899",
  "#14b8a6",
  "#6366f1",
  "#84cc16",
  "#f43f5e",
  "#f59e0b",
  "#8b5cf6",
  "#22d3ee",
  "#d946ef",
  "#4ade80",
];

/* Canonical names for unit tokens found in headers like "Boost (kPa)" */
const UNIT_TOKENS = {
  c: "°C",
  celsius: "°C",
  f: "°F",
  fahrenheit: "°F",
  psi: "psi",
  bar: "bar",
  kpa: "kPa",
  "km/h": "kph",
  kph: "kph",
  kmh: "kph",
  mph: "mph",
  kw: "kW",
  hp: "hp",
  bhp: "hp",
  whp: "hp",
  ps: "PS",
  "%": "%",
  pct: "%",
};

/* Header name with all parenthesized/bracketed parts removed, lowercased,
   punctuation collapsed — the form aliases are matched against. */
export function normalizeName(header) {
  return header
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
}

/* Pull a unit out of the last (...) or [...] in a header.
   Returns { canonical, raw } — canonical is "" if the token isn't a known unit. */
export function extractUnit(header) {
  const matches = [...header.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)];
  if (!matches.length) return { canonical: "", raw: "" };
  const last = matches[matches.length - 1];
  const raw = (last[1] ?? last[2] ?? "").trim();
  const cleaned = raw.toLowerCase().replace(/degrees?\s*|deg\s*|°/g, "").trim();
  return { canonical: UNIT_TOKENS[cleaned] || "", raw };
}

function detectDelimiter(line) {
  let best = ",";
  let bestCount = 0;
  for (const d of [",", ";", "\t"]) {
    const count = line.split(d).length - 1;
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

function splitLine(line, delim) {
  if (!line.includes('"')) return line.split(delim);
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delim && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/* Parse a messy OBD2 CSV export. Returns null if no usable data was found,
   otherwise { channels, rows, syntheticTime }:
   - channels: [{ id, key, label, color, unit, via, colIdx }] — key is a
     KNOWN_CHANNELS key or null for pass-through columns. `unit` is the unit
     the values were LOGGED in (convert at display time); `via` says how it
     was detected: "header" | "source" | "range" | "default" | null.
   - rows: [{ time, [id]: rawNumber|null }] — unconverted values.
   - syntheticTime: true when no time column existed and row index is used. */
export function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return null;

  const delim = detectDelimiter(lines[0]);
  const decimalComma = delim === ";";
  const num = (s) => {
    if (s == null) return NaN;
    let t = String(s).trim().replace(/^"+|"+$/g, "");
    if (t === "") return NaN;
    if (decimalComma) t = t.replace(",", ".");
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  };

  const headers = splitLine(lines[0], delim).map((h) =>
    h.trim().replace(/^"+|"+$/g, ""),
  );
  if (headers.length < 2) return null;

  const raw = [];
  for (let i = 1; i < lines.length; i++) {
    const v = splitLine(lines[i], delim);
    if (v.length < 2) continue;
    raw.push(v);
  }
  if (!raw.length) return null;

  /* Per-column stats to decide numeric-ness, unit guesses, and zero columns */
  const cols = headers.map((header, idx) => {
    let numeric = 0;
    let nonEmpty = 0;
    let max = -Infinity;
    let min = Infinity;
    for (const r of raw) {
      const cell = r[idx] == null ? "" : String(r[idx]).trim();
      if (cell === "") continue;
      nonEmpty++;
      const n = num(cell);
      if (!Number.isNaN(n)) {
        numeric++;
        if (n > max) max = n;
        if (n < min) min = n;
      }
    }
    return {
      idx,
      header,
      nonEmpty,
      max,
      min,
      isNumeric: nonEmpty > 0 && numeric >= nonEmpty * 0.6,
    };
  });

  /* Time: numeric seconds (or ms), a parseable date string, or row index */
  const timeCol = cols.find((c) => TIME_ALIASES.includes(normalizeName(c.header)));
  let timeAt;
  let syntheticTime = false;
  if (timeCol && timeCol.isNumeric) {
    // ms vs s: decide by span (log duration), not magnitude — epoch-seconds
    // timestamps are huge numbers but span only minutes
    const scale = timeCol.max - timeCol.min > 50000 ? 0.001 : 1;
    let t0 = null;
    for (const r of raw) {
      const n = num(r[timeCol.idx]);
      if (!Number.isNaN(n)) {
        t0 = n;
        break;
      }
    }
    timeAt = (r) => {
      const n = num(r[timeCol.idx]);
      return Number.isNaN(n) ? NaN : Math.round((n - t0) * scale * 100) / 100;
    };
  } else if (
    timeCol &&
    Number.isFinite(Date.parse(String(raw[0][timeCol.idx]).trim()))
  ) {
    const t0 = Date.parse(String(raw[0][timeCol.idx]).trim());
    timeAt = (r) => {
      const t = Date.parse(String(r[timeCol.idx] ?? "").trim());
      return Number.isFinite(t) ? Math.round((t - t0) / 10) / 100 : NaN;
    };
  } else {
    syntheticTime = true;
    timeAt = (_r, i) => i;
  }

  /* Build the channel list */
  const usedKeys = new Set();
  const channels = [];
  let extraColor = 0;
  for (const c of cols) {
    if (c === timeCol || !c.isNumeric) continue;
    if (c.max === 0 && c.min === 0) continue; // all zeros — noise
    const name = normalizeName(c.header);
    const def = KNOWN_CHANNELS.find(
      (d) => !usedKeys.has(d.key) && d.aliases.includes(name),
    );
    if (def) {
      usedKeys.add(def.key);
      let unit = def.displayUnit;
      let via = "default";
      if (def.units) {
        const { canonical } = extractUnit(c.header);
        if (canonical && def.units[canonical]) {
          unit = canonical;
          via = "header";
        } else if (def.metricAliases && def.metricAliases.includes(name)) {
          unit = def.metricUnit;
          via = "source";
        } else if (def.guessUnit) {
          unit = def.guessUnit(c.max);
          via = "range";
        }
      }
      channels.push({
        id: def.key,
        key: def.key,
        label: def.label,
        color: def.color,
        unit,
        via,
        colIdx: c.idx,
      });
    } else {
      const { canonical, raw: rawUnit } = extractUnit(c.header);
      const unit = canonical || rawUnit;
      let label = c.header;
      if (unit) {
        label = c.header
          .replace(/\s*(\(([^)]*)\)|\[([^\]]*)\])\s*$/, "")
          .trim();
      }
      channels.push({
        id: `col${c.idx}`,
        key: null,
        label: label || `Column ${c.idx + 1}`,
        color: EXTRA_COLORS[extraColor++ % EXTRA_COLORS.length],
        unit,
        via: null,
        colIdx: c.idx,
      });
    }
  }
  if (!channels.length) return null;

  const rows = [];
  for (let i = 0; i < raw.length; i++) {
    const t = timeAt(raw[i], i);
    if (!Number.isFinite(t)) continue;
    const row = { time: t };
    for (const ch of channels) {
      const n = num(raw[i][ch.colIdx]);
      row[ch.id] = Number.isNaN(n) ? null : n;
    }
    rows.push(row);
  }
  if (!rows.length) return null;

  return { channels, rows, syntheticTime };
}

/* Unit a channel is displayed in. Known channels default to their preferred
   display unit but honor a user-picked `displayUnit`; pass-through channels
   show whatever the file logged. The logged (source) unit — `ch.unit` — is
   never changed here, so values are only ever re-expressed, never corrupted. */
export function channelDisplayUnit(ch) {
  if (!ch.key) return ch.unit;
  return ch.displayUnit || DEF_BY_KEY[ch.key].displayUnit || "";
}

/* Units offered in the display-unit picker for a channel (falls back to every
   convertible unit when a channel doesn't restrict the list). */
export function channelUnitOptions(ch) {
  if (!ch.key) return [];
  const def = DEF_BY_KEY[ch.key];
  if (!def.units) return [];
  return def.displayUnits || Object.keys(def.units);
}

/* Conversion fn from a channel's logged (source) unit to its display unit,
   routed through the canonical base unit: source -> base -> display. */
export function channelConverter(ch) {
  if (!ch.key) return null;
  const def = DEF_BY_KEY[ch.key];
  if (!def.units) return null;
  const src = def.units[ch.unit];
  const dst = def.units[ch.displayUnit || def.displayUnit];
  if (!src || !dst) return null;
  return (v) => dst.from(src.to(v));
}

/* Min/max per known channel key over converted (display-unit) rows. */
export function computeChannelStats(dataRows, chanByKey) {
  const out = {};
  for (const [key, ch] of Object.entries(chanByKey)) {
    let mn = Infinity;
    let mx = -Infinity;
    for (const r of dataRows) {
      const v = r[ch.id];
      if (v == null) continue;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (mx !== -Infinity) out[key] = { min: mn, max: mx, range: mx - mn };
  }
  return out;
}

/* ---------- Suggested comparisons ----------
   Each recipe returns the channels to plot (ordered: first = left axis) or
   null when its channels are missing OR the data is too flat to be worth
   looking at. Stats are in display units (°F, mph, psi, %). */
export const COMPARE_SUGGESTIONS = [
  {
    id: "full-pull",
    label: "Full pull",
    hint: "RPM, boost and pedal together — the classic tuner view",
    pick: (by, st) =>
      by.rpm && by.boost && by.pedal && st.pedal && st.pedal.max >= 60
        ? [by.rpm, by.boost, by.pedal]
        : null,
  },
  {
    id: "boost-response",
    label: "Boost response",
    hint: "Does boost track pedal demand? Spool lag shows as the gap between the lines",
    pick: (by, st) =>
      by.boost && by.pedal && st.pedal && st.pedal.max >= 60
        ? [by.pedal, by.boost]
        : null,
  },
  {
    id: "power-curve",
    label: "Power curve",
    hint: "Where power builds and falls off across the rev range",
    pick: (by, st) =>
      by.power && by.rpm && st.rpm && st.rpm.range > 2000
        ? [by.rpm, by.power]
        : null,
  },
  {
    id: "gearing",
    label: "Gearing",
    hint: "Shift points — the RPM sawtooth against road speed",
    pick: (by, st) =>
      by.rpm && by.speed && st.speed && st.speed.max > 30
        ? [by.speed, by.rpm]
        : null,
  },
  {
    id: "heat-soak",
    label: "Heat soak",
    hint: "Intake temps climbing — watch for rises when airflow drops",
    pick: (by, st) => {
      if (!by.intake || !st.intake || st.intake.range < 15) return null;
      const airflow = by.speed || by.pedal;
      return airflow ? [airflow, by.intake] : null;
    },
  },
  {
    id: "cooling",
    label: "Cooling under load",
    hint: "Coolant temperature against engine load",
    pick: (by, st) =>
      by.coolant && by.rpm && st.coolant && st.coolant.range >= 10
        ? [by.rpm, by.coolant]
        : null,
  },
];
