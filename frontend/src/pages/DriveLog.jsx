import { useState, useCallback, useMemo, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { useCars } from "../context/CarContext";
import api from "../api";
import {
  parseCSV,
  DEF_BY_KEY,
  channelDisplayUnit,
  channelUnitOptions,
  channelConverter,
  computeChannelStats,
  COMPARE_SUGGESTIONS,
} from "../utils/driveLogParser";

/* ---------- Helpers ---------- */
function downsample(data, max = 800) {
  if (data.length <= max) return data;
  const step = data.length / max;
  return Array.from({ length: max }, (_, i) => data[Math.floor(i * step)]);
}

function formatTime(s) {
  if (s < 60) return `${s.toFixed(1)}s`;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

const fmt = (v) =>
  v == null || isNaN(v)
    ? ""
    : Number(v).toLocaleString("en-US", { maximumFractionDigits: 1 });

const nameWithUnit = (ch) => {
  const unit = channelDisplayUnit(ch);
  return unit ? `${ch.label} (${unit})` : ch.label;
};

const VIA_TEXT = {
  header: "logged unit read from the column header",
  source: "logged unit implied by the logger's format",
  range: "logged unit inferred from the value range",
  default: "assumed logged unit",
  ai: "column identified by AI",
};

/* ---------- Remembered AI column mappings (per header, in localStorage) ---------- */
const MAP_STORE_KEY = "carbuddy-csv-channel-map";

const headerKeyOf = (ch) =>
  (ch.unit ? `${ch.label} (${ch.unit})` : ch.label).toLowerCase();

function loadSavedMap() {
  try {
    return JSON.parse(localStorage.getItem(MAP_STORE_KEY)) || {};
  } catch {
    return {};
  }
}

function updateSavedMap(mutate) {
  const map = loadSavedMap();
  mutate(map);
  try {
    localStorage.setItem(MAP_STORE_KEY, JSON.stringify(map));
  } catch {
    /* storage full/blocked — mapping still applies this session */
  }
}

/* ---------- Chart constants ---------- */
const GRID = "#2a2a2a";
const TICK = "#6b7280";

/* ---------- Custom tooltips ---------- */
function ChartTooltip({ active, payload, label, timeFmt = formatTime }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm shadow-lg">
      <p className="text-gray-400 mb-1">{timeFmt(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
}

function CompareTooltip({
  active,
  payload,
  label,
  channels,
  normalized,
  timeFmt = formatTime,
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm shadow-lg">
      <p className="text-gray-400 mb-1">{timeFmt(label)}</p>
      {payload.map((p) => {
        const ch = channels.find((c) => c.id === p.dataKey);
        if (!ch) return null;
        const real = normalized ? p.payload[`raw_${p.dataKey}`] : p.value;
        const unit = channelDisplayUnit(ch);
        return (
          <p key={p.dataKey} style={{ color: p.color }}>
            {ch.label}: {fmt(real)}
            {unit ? ` ${unit}` : ""}
          </p>
        );
      })}
    </div>
  );
}

/* ---------- Stat card ---------- */
function StatCard({ label, value, unit }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="bg-surface border border-border rounded-xl p-4">
      <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className="text-2xl font-bold text-white">
        {fmt(value)}
        <span className="text-sm text-gray-400 ml-1 font-normal">{unit}</span>
      </p>
    </div>
  );
}

/* ---------- Main component ---------- */
export default function DriveLog() {
  const { cars } = useCars();
  const [parsed, setParsed] = useState(null);
  const [rawCsv, setRawCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [selectedCarId, setSelectedCarId] = useState("");
  const [savedLogs, setSavedLogs] = useState([]);
  const [activeLogId, setActiveLogId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [displayUnits, setDisplayUnits] = useState({});
  const [compareSel, setCompareSel] = useState([]);
  const [customMap, setCustomMap] = useState({});
  const [aiMapping, setAiMapping] = useState(false);

  /* Fetch saved logs when selected car changes */
  useEffect(() => {
    if (!selectedCarId) {
      setSavedLogs([]);
      return;
    }
    api.get(`/cars/${selectedCarId}/drive-logs`).then(setSavedLogs).catch(() => setSavedLogs([]));
  }, [selectedCarId]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const applyParsed = (text, name, logId) => {
    const result = parseCSV(text);
    if (!result) {
      showToast("Couldn't find numeric data columns in that CSV");
      return false;
    }
    // Re-apply remembered AI mappings to unrecognized columns by header
    const saved = loadSavedMap();
    const usedKeys = new Set(result.channels.filter((c) => c.key).map((c) => c.key));
    const initialMap = {};
    for (const ch of result.channels) {
      if (ch.key) continue;
      const entry = saved[headerKeyOf(ch)];
      if (entry && DEF_BY_KEY[entry.key] && !usedKeys.has(entry.key)) {
        initialMap[ch.id] = entry;
        usedKeys.add(entry.key);
      }
    }
    setRawCsv(text);
    setFileName(name);
    setActiveLogId(logId);
    setDisplayUnits({});
    setCompareSel([]);
    setCustomMap(initialMap);
    setParsed(result);
    return true;
  };

  const handleFile = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => applyParsed(e.target.result, file.name, null);
    reader.readAsText(file);
  }, []);

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file?.name.endsWith(".csv")) handleFile(file);
    },
    [handleFile],
  );

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback(() => setDragging(false), []);

  const handleSave = async () => {
    if (!selectedCarId || !rawCsv) return;
    setSaving(true);
    try {
      await api.post(`/cars/${selectedCarId}/drive-logs`, {
        file_name: fileName,
        csv_data: rawCsv,
      });
      const logs = await api.get(`/cars/${selectedCarId}/drive-logs`);
      setSavedLogs(logs);
      showToast("Drive log saved");
    } catch (err) {
      showToast(err.message || "Failed to save");
    }
    setSaving(false);
  };

  const handleLoadLog = async (carId, logId) => {
    try {
      const log = await api.get(`/cars/${carId}/drive-logs/${logId}`);
      if (applyParsed(log.csv_data, log.file_name, logId)) {
        setSelectedCarId(String(carId));
      }
    } catch (err) {
      showToast(err.message || "Failed to load");
    }
  };

  const handleDeleteLog = async (carId, logId) => {
    try {
      await api.delete(`/cars/${carId}/drive-logs/${logId}`);
      setSavedLogs((prev) => prev.filter((l) => l.id !== logId));
      if (activeLogId === logId) clearData();
      showToast("Log deleted");
    } catch (err) {
      showToast(err.message || "Failed to delete");
    }
  };

  const clearData = () => {
    setParsed(null);
    setRawCsv("");
    setFileName("");
    setActiveLogId(null);
    setDisplayUnits({});
    setCompareSel([]);
    setCustomMap({});
  };

  /* Channels with AI/saved mappings applied, plus the user's chosen DISPLAY
     unit. `unit` (the logged/source unit) is left untouched — only how we show
     the values changes, so a display pick can never corrupt the raw data. */
  const channels = useMemo(() => {
    if (!parsed) return [];
    return parsed.channels.map((ch) => {
      let c = ch;
      const m = customMap[ch.id];
      if (!c.key && m && DEF_BY_KEY[m.key]) {
        const def = DEF_BY_KEY[m.key];
        const unit =
          m.unit && def.units && def.units[m.unit] ? m.unit : def.displayUnit;
        c = {
          ...c,
          key: m.key,
          label: def.label,
          color: def.color,
          unit,
          via: "ai",
          mapped: true,
        };
      }
      if (c.key) {
        const def = DEF_BY_KEY[c.key];
        const chosen = displayUnits[c.id];
        const displayUnit =
          chosen && def.units && def.units[chosen] ? chosen : def.displayUnit;
        c = { ...c, displayUnit };
      }
      return c;
    });
  }, [parsed, customMap, displayUnits]);

  /* Rows converted from logged units to display units */
  const dataRows = useMemo(() => {
    if (!parsed) return [];
    const converters = channels.map((ch) => [ch.id, channelConverter(ch)]);
    return parsed.rows.map((r) => {
      const row = { time: r.time };
      for (const [id, fn] of converters) {
        const v = r[id];
        row[id] = v == null ? null : fn ? Math.round(fn(v) * 10) / 10 : v;
      }
      return row;
    });
  }, [parsed, channels]);

  const chartData = useMemo(() => downsample(dataRows), [dataRows]);

  /* First channel per known key — AI-mapped columns keep their original id */
  const chanByKey = useMemo(() => {
    const map = {};
    for (const c of channels) if (c.key && !map[c.key]) map[c.key] = c;
    return map;
  }, [channels]);

  const stats = useMemo(() => {
    const peak = (ch) => {
      if (!ch) return null;
      let m = -Infinity;
      for (const r of dataRows) if (r[ch.id] != null && r[ch.id] > m) m = r[ch.id];
      return m === -Infinity ? null : m;
    };
    return {
      peakPower: peak(chanByKey.power),
      peakBoost: peak(chanByKey.boost),
      maxSpeed: peak(chanByKey.speed),
      peakRpm: peak(chanByKey.rpm),
    };
  }, [dataRows, chanByKey]);

  const has = (key) => Boolean(chanByKey[key]);

  /* Min/max per known channel (display units) — feeds the suggestion checks */
  const channelStats = useMemo(
    () => computeChannelStats(dataRows, chanByKey),
    [dataRows, chanByKey],
  );

  /* Recipes whose channels exist AND whose data is interesting in this log */
  const suggestions = useMemo(
    () =>
      COMPARE_SUGGESTIONS.map((s) => {
        const chans = s.pick(chanByKey, channelStats);
        return chans
          ? { id: s.id, label: s.label, hint: s.hint, ids: chans.map((c) => c.id) }
          : null;
      }).filter(Boolean),
    [chanByKey, channelStats],
  );
  const showPower = has("rpm") || has("boost");
  const showDriving = has("speed") || has("pedal");
  const showThermal = has("coolant") || has("intake");

  const knownChans = channels.filter((c) => c.key);
  const extraChans = channels.filter((c) => !c.key);

  /* Display unit for a known channel key (used to label preset charts + stats) */
  const du = (key, fallback) =>
    chanByKey[key] ? channelDisplayUnit(chanByKey[key]) : fallback;

  const xFmt = parsed?.syntheticTime ? (v) => `#${v}` : formatTime;

  /* Compare chart: real dual-axis for 1-2 channels, min-max normalized for 3-4 */
  const compareChannels = compareSel
    .map((id) => channels.find((c) => c.id === id))
    .filter(Boolean);
  const normalized = compareChannels.length >= 3;

  const compareData = useMemo(() => {
    if (!normalized) return chartData;
    const ranges = {};
    for (const ch of compareChannels) {
      let mn = Infinity;
      let mx = -Infinity;
      for (const r of dataRows) {
        const v = r[ch.id];
        if (v == null) continue;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      ranges[ch.id] = { mn, span: mx - mn || 1 };
    }
    return chartData.map((r) => {
      const row = { time: r.time };
      for (const ch of compareChannels) {
        const v = r[ch.id];
        row[`raw_${ch.id}`] = v;
        row[ch.id] =
          v == null
            ? null
            : Math.round(((v - ranges[ch.id].mn) / ranges[ch.id].span) * 1000) / 10;
      }
      return row;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartData, dataRows, normalized, compareSel, channels]);

  const toggleCompare = (id) =>
    setCompareSel((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 4
          ? prev
          : [...prev, id],
    );

  const handleAiMap = async () => {
    const unmapped = channels.filter((c) => !c.key);
    if (!unmapped.length || aiMapping) return;
    setAiMapping(true);
    try {
      const columns = unmapped.slice(0, 30).map((ch) => ({
        header: (ch.unit ? `${ch.label} (${ch.unit})` : ch.label).slice(0, 120),
        samples: parsed.rows
          .filter((r) => r[ch.id] != null)
          .filter((_, i, arr) => i % Math.max(1, Math.floor(arr.length / 5)) === 0)
          .slice(0, 5)
          .map((r) => String(r[ch.id]).slice(0, 40)),
      }));
      const res = await api.post("/map-csv-channels", { columns });
      const usedKeys = new Set(channels.filter((c) => c.key).map((c) => c.key));
      const additions = {};
      const savedEntries = {};
      for (const m of res.mappings || []) {
        const ch = unmapped[m.index];
        if (!ch || !DEF_BY_KEY[m.key] || usedKeys.has(m.key)) continue;
        usedKeys.add(m.key);
        additions[ch.id] = { key: m.key, unit: m.unit };
        savedEntries[headerKeyOf(ch)] = { key: m.key, unit: m.unit };
      }
      const count = Object.keys(additions).length;
      if (count) {
        setCustomMap((prev) => ({ ...prev, ...additions }));
        updateSavedMap((map) => Object.assign(map, savedEntries));
        showToast(`AI mapped ${count} column${count > 1 ? "s" : ""}`);
      } else {
        showToast("No additional channels recognized");
      }
    } catch (err) {
      showToast(err.message || "AI mapping failed");
    }
    setAiMapping(false);
  };

  const removeMapping = (ch) => {
    setCustomMap((prev) => {
      const next = { ...prev };
      delete next[ch.id];
      return next;
    });
    updateSavedMap((map) => {
      // Original (pass-through) header key — recompute from the parsed channel
      const orig = parsed.channels.find((c) => c.id === ch.id);
      if (orig) delete map[headerKeyOf(orig)];
    });
  };

  const carLabel = (car) =>
    car.nickname || `${car.year} ${car.make} ${car.model}`;

  /* ---------- Upload screen ---------- */
  if (!parsed) {
    return (
      <div className="max-w-2xl mx-auto mt-12 space-y-8">
        <h1 className="text-2xl font-bold text-white">Drive Log</h1>
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".csv";
            input.onchange = (e) => handleFile(e.target.files[0]);
            input.click();
          }}
          className={`border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-colors ${
            dragging
              ? "border-accent bg-accent/10"
              : "border-border hover:border-gray-500"
          }`}
        >
          <svg
            className="w-12 h-12 mx-auto mb-4 text-gray-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
          <p className="text-white font-medium mb-1">
            Drag & drop an OBD2 CSV log
          </p>
          <p className="text-gray-500 text-sm">
            BimmerLink, Torque, Car Scanner & most other apps — or click to
            browse
          </p>
        </div>

        {/* Saved logs */}
        {cars.length > 0 && (
          <div>
            <h2 className="text-white font-semibold mb-3">Saved Logs</h2>
            <select
              value={selectedCarId}
              onChange={(e) => setSelectedCarId(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-white text-sm mb-3 focus:outline-none focus:border-accent"
            >
              <option value="">Select a car...</option>
              {cars.map((c) => (
                <option key={c.id} value={c.id}>
                  {carLabel(c)}
                </option>
              ))}
            </select>

            {selectedCarId && savedLogs.length === 0 && (
              <p className="text-gray-500 text-sm">No saved logs for this car.</p>
            )}

            {savedLogs.length > 0 && (
              <div className="space-y-2">
                {savedLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between bg-surface border border-border rounded-lg px-4 py-3 hover:border-gray-500 transition-colors"
                  >
                    <button
                      onClick={() => handleLoadLog(log.car_id, log.id)}
                      className="flex-1 text-left"
                    >
                      <p className="text-white text-sm font-medium">
                        {log.file_name}
                      </p>
                      <p className="text-gray-500 text-xs">
                        {new Date(log.created_at).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log.car_id, log.id)}
                      className="ml-3 text-gray-500 hover:text-red-400 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {toast && (
          <div className="fixed bottom-6 right-6 bg-surface border border-border rounded-lg px-4 py-3 text-sm text-white shadow-lg z-50">
            {toast}
          </div>
        )}
      </div>
    );
  }

  /* ---------- Data view ---------- */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Drive Log</h1>
          <p className="text-gray-400 text-sm mt-1">
            {fileName} &middot; {dataRows.length.toLocaleString()} data points
            &middot; {channels.length} channels
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!activeLogId && cars.length > 0 && (
            <>
              <select
                value={selectedCarId}
                onChange={(e) => setSelectedCarId(e.target.value)}
                className="bg-surface border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-accent"
              >
                <option value="">Save to...</option>
                {cars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {carLabel(c)}
                  </option>
                ))}
              </select>
              <button
                onClick={handleSave}
                disabled={!selectedCarId || saving}
                className="px-4 py-2 text-sm rounded-lg bg-accent text-white font-medium hover:bg-accent/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </>
          )}
          {activeLogId && (
            <span className="text-sm text-gray-400 bg-surface border border-border rounded-lg px-3 py-2">
              Saved to {carLabel(cars.find((c) => c.id === Number(selectedCarId)) || {})}
            </span>
          )}
          <button
            onClick={clearData}
            className="px-4 py-2 text-sm rounded-lg border border-border text-gray-400 hover:text-white hover:border-gray-500 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Detected channels + display-unit picker */}
      <div className="flex flex-wrap items-center gap-2">
        {knownChans.map((ch) => {
          const opts = channelUnitOptions(ch);
          const shown = channelDisplayUnit(ch);
          return (
            <div
              key={ch.id}
              className="flex items-center gap-1.5 bg-surface border border-border rounded-lg px-2.5 py-1.5 text-xs"
              title={`Logged in ${ch.unit} (${VIA_TEXT[ch.via] || "detected"})${
                shown !== ch.unit ? ` · shown in ${shown}` : ""
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: ch.color }}
              />
              <span className="text-gray-300">{ch.label}</span>
              {opts.length > 1 ? (
                <select
                  value={ch.displayUnit}
                  onChange={(e) =>
                    setDisplayUnits((p) => ({ ...p, [ch.id]: e.target.value }))
                  }
                  className="bg-transparent text-gray-500 focus:outline-none cursor-pointer"
                  title="Unit to display this channel in"
                >
                  {opts.map((u) => (
                    <option key={u} value={u} className="bg-surface">
                      {u}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-gray-500">{shown}</span>
              )}
              {ch.via === "range" && (
                <span className="text-accent" title={VIA_TEXT.range}>
                  ≈
                </span>
              )}
              {ch.mapped && (
                <>
                  <span className="text-accent" title={VIA_TEXT.ai}>
                    AI
                  </span>
                  <button
                    onClick={() => removeMapping(ch)}
                    className="text-gray-500 hover:text-red-400 transition-colors"
                    title="Remove this mapping"
                  >
                    ×
                  </button>
                </>
              )}
            </div>
          );
        })}
        {extraChans.length > 0 && (
          <>
            <span className="text-xs text-gray-500">
              +{extraChans.length} unrecognized column
              {extraChans.length > 1 ? "s" : ""} in Compare
            </span>
            <button
              onClick={handleAiMap}
              disabled={aiMapping}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-border text-gray-300 hover:border-accent hover:text-white transition-colors disabled:opacity-50 disabled:cursor-wait"
              title="Send the unrecognized column headers and a few sample values to AI to identify them"
            >
              {aiMapping ? "Mapping..." : "✨ AI-map columns"}
            </button>
          </>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.peakPower !== null && (
          <StatCard label="Peak Power" value={stats.peakPower} unit={du("power", "hp")} />
        )}
        {stats.peakBoost !== null && (
          <StatCard label="Peak Boost" value={stats.peakBoost} unit={du("boost", "psi")} />
        )}
        {stats.maxSpeed !== null && (
          <StatCard label="Max Speed" value={stats.maxSpeed} unit={du("speed", "mph")} />
        )}
        {stats.peakRpm !== null && (
          <StatCard label="Peak RPM" value={stats.peakRpm} unit="rpm" />
        )}
      </div>

      {/* Graph 1 — Power */}
      {showPower && (
        <div className="bg-surface border border-border rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4">Power</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis
                dataKey="time"
                tickFormatter={xFmt}
                stroke={TICK}
                tick={{ fontSize: 12 }}
              />
              {has("rpm") && (
                <YAxis
                  yAxisId="left"
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  tickFormatter={fmt}
                  label={{
                    value: "RPM",
                    angle: -90,
                    position: "insideLeft",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              {has("boost") && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  tickFormatter={fmt}
                  label={{
                    value: `Boost (${du("boost", "psi")})`,
                    angle: 90,
                    position: "insideRight",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              <Tooltip content={<ChartTooltip timeFmt={xFmt} />} />
              <Legend />
              {has("rpm") && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey={chanByKey.rpm.id}
                  name="RPM"
                  stroke={DEF_BY_KEY.rpm.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("boost") && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey={chanByKey.boost.id}
                  name={`Boost (${du("boost", "psi")})`}
                  stroke={DEF_BY_KEY.boost.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Graph 2 — Driving Dynamics */}
      {showDriving && (
        <div className="bg-surface border border-border rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4">Driving Dynamics</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis
                dataKey="time"
                tickFormatter={xFmt}
                stroke={TICK}
                tick={{ fontSize: 12 }}
              />
              {has("speed") && (
                <YAxis
                  yAxisId="left"
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  tickFormatter={fmt}
                  label={{
                    value: `Speed (${du("speed", "mph")})`,
                    angle: -90,
                    position: "insideLeft",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              {has("pedal") && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  domain={[0, 100]}
                  tickFormatter={fmt}
                  label={{
                    value: "Pedal (%)",
                    angle: 90,
                    position: "insideRight",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              <Tooltip content={<ChartTooltip timeFmt={xFmt} />} />
              <Legend />
              {has("speed") && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey={chanByKey.speed.id}
                  name={`Speed (${du("speed", "mph")})`}
                  stroke={DEF_BY_KEY.speed.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("pedal") && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey={chanByKey.pedal.id}
                  name="Pedal (%)"
                  stroke={DEF_BY_KEY.pedal.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Graph 3 — Thermal */}
      {showThermal && (
        <div className="bg-surface border border-border rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4">Thermal</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis
                dataKey="time"
                tickFormatter={xFmt}
                stroke={TICK}
                tick={{ fontSize: 12 }}
              />
              {has("coolant") && (
                <YAxis
                  yAxisId="left"
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  tickFormatter={fmt}
                  label={{
                    value: `Coolant (${du("coolant", "°F")})`,
                    angle: -90,
                    position: "insideLeft",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              {has("intake") && (
                <YAxis
                  yAxisId={has("coolant") ? "right" : "left"}
                  orientation={has("coolant") ? "right" : "left"}
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  tickFormatter={fmt}
                  label={{
                    value: `Intake (${du("intake", "°F")})`,
                    angle: has("coolant") ? 90 : -90,
                    position: has("coolant") ? "insideRight" : "insideLeft",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              <Tooltip content={<ChartTooltip timeFmt={xFmt} />} />
              <Legend />
              {has("coolant") && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey={chanByKey.coolant.id}
                  name={`Coolant (${du("coolant", "°F")})`}
                  stroke={DEF_BY_KEY.coolant.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("intake") && (
                <Line
                  yAxisId={has("coolant") ? "right" : "left"}
                  type="monotone"
                  dataKey={chanByKey.intake.id}
                  name={`Intake (${du("intake", "°F")})`}
                  stroke={DEF_BY_KEY.intake.color}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Compare — any channels together */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
          <h2 className="text-white font-semibold">Compare Channels</h2>
          {normalized && (
            <span className="text-xs text-gray-500">
              scaled to % of each channel&apos;s range &middot; hover for real
              values
            </span>
          )}
        </div>
        <p className="text-gray-500 text-xs mb-3">
          Pick up to 4 channels to plot together — 2 get real dual axes, 3+
          are overlaid by shape.
        </p>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-xs text-gray-500 uppercase tracking-wider">
              Suggested
            </span>
            {suggestions.map((s) => {
              const active =
                compareSel.length === s.ids.length &&
                s.ids.every((id, i) => compareSel[i] === id);
              return (
                <button
                  key={s.id}
                  onClick={() => setCompareSel(active ? [] : s.ids)}
                  title={s.hint}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                    active
                      ? "border-accent bg-accent/10 text-white"
                      : "border-border text-gray-300 hover:border-accent/60 hover:text-white"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex flex-wrap gap-2 mb-4">
          {channels.map((ch) => {
            const sel = compareSel.includes(ch.id);
            const disabled = !sel && compareSel.length >= 4;
            const unit = channelDisplayUnit(ch);
            return (
              <button
                key={ch.id}
                onClick={() => toggleCompare(ch.id)}
                disabled={disabled}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                  sel
                    ? "border-accent bg-accent/10 text-white"
                    : "border-border text-gray-400 hover:border-gray-500"
                } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: ch.color }}
                />
                {ch.label}
                {unit && <span className="text-gray-500">({unit})</span>}
              </button>
            );
          })}
        </div>
        {compareChannels.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">
            Select channels above to compare them.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={compareData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis
                dataKey="time"
                tickFormatter={xFmt}
                stroke={TICK}
                tick={{ fontSize: 12 }}
              />
              {normalized ? (
                <YAxis
                  domain={[0, 100]}
                  stroke={TICK}
                  tick={{ fontSize: 12 }}
                  label={{
                    value: "% of range",
                    angle: -90,
                    position: "insideLeft",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              ) : (
                compareChannels.map((ch, i) => (
                  <YAxis
                    key={ch.id}
                    yAxisId={i === 0 ? "left" : "right"}
                    orientation={i === 0 ? "left" : "right"}
                    stroke={TICK}
                    tick={{ fontSize: 12 }}
                    tickFormatter={fmt}
                    label={{
                      value: nameWithUnit(ch),
                      angle: i === 0 ? -90 : 90,
                      position: i === 0 ? "insideLeft" : "insideRight",
                      fill: TICK,
                      fontSize: 12,
                    }}
                  />
                ))
              )}
              <Tooltip
                content={
                  <CompareTooltip
                    channels={compareChannels}
                    normalized={normalized}
                    timeFmt={xFmt}
                  />
                }
              />
              <Legend />
              {compareChannels.map((ch, i) => (
                <Line
                  key={ch.id}
                  {...(normalized ? {} : { yAxisId: i === 0 ? "left" : "right" })}
                  type="monotone"
                  dataKey={ch.id}
                  name={nameWithUnit(ch)}
                  stroke={ch.color}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 bg-surface border border-border rounded-lg px-4 py-3 text-sm text-white shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
