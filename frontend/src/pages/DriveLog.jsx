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

/* ---------- CSV column mapping ---------- */
const COLUMNS = {
  time: "Time",
  rpm: "Engine speed",
  boost: "Boost pressure",
  speed: "Vehicle speed",
  pedal: "Normalized accelerator pedal angle",
  coolant: "Coolant temperature",
  intake: "Intake air temperature",
  power: "Effective engine power",
};

/* ---------- Parsing ---------- */
function parseCSV(text) {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return { data: [], available: new Set() };

  const headers = lines[0].split(",").map((h) => h.trim());
  const idx = {};
  for (const [key, name] of Object.entries(COLUMNS)) {
    const i = headers.indexOf(name);
    if (i !== -1) idx[key] = i;
  }
  const available = new Set(Object.keys(idx));
  const num = (s) => {
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  };

  const data = [];
  for (let i = 1; i < lines.length; i++) {
    const v = lines[i].split(",");
    if (v.length < 2) continue;

    const row = {};
    if (available.has("time")) row.time = num(v[idx.time]);
    if (available.has("rpm")) row.rpm = num(v[idx.rpm]);
    if (available.has("boost")) {
      row.boostPsi = Math.round(num(v[idx.boost]) * 14.504 * 10) / 10;
    }
    if (available.has("speed")) {
      row.speedMph = Math.round(num(v[idx.speed]) * 0.621371 * 10) / 10;
    }
    if (available.has("pedal")) row.pedal = num(v[idx.pedal]);
    if (available.has("coolant")) {
      row.coolantF = Math.round((num(v[idx.coolant]) * 9 / 5 + 32) * 10) / 10;
    }
    if (available.has("intake")) {
      row.intakeF = Math.round((num(v[idx.intake]) * 9 / 5 + 32) * 10) / 10;
    }
    if (available.has("power")) {
      row.powerHp = Math.round(num(v[idx.power]) * 1.341);
    }

    data.push(row);
  }

  return { data, available };
}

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

/* ---------- Chart constants ---------- */
const GRID = "#2a2a2a";
const TICK = "#6b7280";

/* ---------- Custom tooltip ---------- */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm shadow-lg">
      <p className="text-gray-400 mb-1">{formatTime(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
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

  const handleFile = useCallback((file) => {
    if (!file) return;
    setFileName(file.name);
    setActiveLogId(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      setRawCsv(text);
      setParsed(parseCSV(text));
    };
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
      setRawCsv(log.csv_data);
      setParsed(parseCSV(log.csv_data));
      setFileName(log.file_name);
      setActiveLogId(logId);
      setSelectedCarId(String(carId));
    } catch (err) {
      showToast(err.message || "Failed to load");
    }
  };

  const handleDeleteLog = async (carId, logId) => {
    try {
      await api.delete(`/cars/${carId}/drive-logs/${logId}`);
      setSavedLogs((prev) => prev.filter((l) => l.id !== logId));
      if (activeLogId === logId) {
        setParsed(null);
        setRawCsv("");
        setFileName("");
        setActiveLogId(null);
      }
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
  };

  const chartData = useMemo(
    () => (parsed ? downsample(parsed.data) : []),
    [parsed],
  );

  const stats = useMemo(() => {
    if (!parsed) return {};
    const d = parsed.data;
    const has = (k) => parsed.available.has(k);
    const peak = (key) =>
      d.reduce((m, r) => Math.max(m, r[key] ?? -Infinity), -Infinity);

    return {
      peakPower: has("power") ? peak("powerHp") : null,
      peakBoost: has("boost") ? peak("boostPsi") : null,
      maxSpeed: has("speed") ? peak("speedMph") : null,
      peakRpm: has("rpm") ? peak("rpm") : null,
    };
  }, [parsed]);

  const has = (k) => parsed?.available?.has(k);
  const showPower = has("rpm") || has("boost");
  const showDriving = has("speed") || has("pedal");
  const showThermal = has("coolant") || has("intake");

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
            Drag & drop a BimmerLink CSV
          </p>
          <p className="text-gray-500 text-sm">or click to browse</p>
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
            {fileName} &middot; {parsed.data.length.toLocaleString()} data
            points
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

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.peakPower !== null && (
          <StatCard label="Peak Power" value={stats.peakPower} unit="hp" />
        )}
        {stats.peakBoost !== null && (
          <StatCard label="Peak Boost" value={stats.peakBoost} unit="psi" />
        )}
        {stats.maxSpeed !== null && (
          <StatCard label="Max Speed" value={stats.maxSpeed} unit="mph" />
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
                tickFormatter={formatTime}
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
                    value: "Boost (psi)",
                    angle: 90,
                    position: "insideRight",
                    fill: TICK,
                    fontSize: 12,
                  }}
                />
              )}
              <Tooltip content={<ChartTooltip />} />
              <Legend />
              {has("rpm") && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="rpm"
                  name="RPM"
                  stroke="#f97316"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("boost") && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="boostPsi"
                  name="Boost (psi)"
                  stroke="#3b82f6"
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
                tickFormatter={formatTime}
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
                    value: "Speed (mph)",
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
              <Tooltip content={<ChartTooltip />} />
              <Legend />
              {has("speed") && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="speedMph"
                  name="Speed (mph)"
                  stroke="#10b981"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("pedal") && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="pedal"
                  name="Pedal (%)"
                  stroke="#f97316"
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
                tickFormatter={formatTime}
                stroke={TICK}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                stroke={TICK}
                tick={{ fontSize: 12 }}
                tickFormatter={fmt}
                label={{
                  value: "Temperature (°F)",
                  angle: -90,
                  position: "insideLeft",
                  fill: TICK,
                  fontSize: 12,
                }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend />
              {has("coolant") && (
                <Line
                  type="monotone"
                  dataKey="coolantF"
                  name="Coolant (°F)"
                  stroke="#ef4444"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {has("intake") && (
                <Line
                  type="monotone"
                  dataKey="intakeF"
                  name="Intake (°F)"
                  stroke="#3b82f6"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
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
