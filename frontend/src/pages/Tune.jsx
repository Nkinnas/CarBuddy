import { useState } from "react";
import { Link } from "react-router-dom";
import { useCars } from "../context/CarContext";
import api from "../api";

const GOALS = [
  "Performance",
  "Handling & Suspension",
  "Exhaust & Sound",
  "Reliability & Longevity",
  "Aesthetics & Exterior",
  "Interior & Tech",
];

const USE_CASES = ["Daily Driver", "Weekend Warrior", "Track / HPDE", "Show Car"];

const BUDGETS = [
  { label: "Starter", desc: "Under $500" },
  { label: "Enthusiast", desc: "$500 - $2,000" },
  { label: "Serious", desc: "$2,000 - $5,000" },
  { label: "Built", desc: "$5,000+" },
];

export default function Tune() {
  const { activeCar } = useCars();
  const [goals, setGoals] = useState([]);
  const [useCase, setUseCase] = useState("");
  const [budget, setBudget] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function toggleGoal(goal) {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  }

  function startOver() {
    setGoals([]);
    setUseCase("");
    setBudget("");
    setNotes("");
    setResult(null);
    setError("");
  }

  async function handleSubmit() {
    setError("");

    if (goals.length === 0) {
      setError("Select at least one tuning goal");
      return;
    }
    if (!useCase) {
      setError("Select a use case");
      return;
    }
    if (!budget) {
      setError("Select a budget");
      return;
    }

    setLoading(true);
    try {
      const data = await api.post("/tune-plan", {
        car_id: activeCar.id,
        goals,
        use_case: useCase,
        budget,
        notes: notes.trim() || null,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!activeCar) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center">
        <svg className="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-xl font-semibold text-gray-300 mb-2">
          No active car selected
        </h2>
        <p className="text-gray-500 mb-6">
          Go to your Garage and set a car as active to get tuning advice.
        </p>
        <Link
          to="/garage"
          className="inline-block px-6 py-2.5 bg-accent hover:bg-orange-600 text-white font-semibold rounded-lg transition-colors"
        >
          Go to Garage
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-20 md:pb-0">
      {/* Active car banner */}
      <div className="bg-surface border border-accent/30 rounded-xl p-4 mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <p className="text-white font-semibold">
            {activeCar.year} {activeCar.make} {activeCar.model}
            {activeCar.trim ? ` ${activeCar.trim}` : ""}
          </p>
          <p className="text-gray-400 text-sm">
            {activeCar.mileage?.toLocaleString()} mi
            {activeCar.engine ? ` · ${activeCar.engine}` : ""}
          </p>
        </div>
      </div>

      {!result ? (
        <>
          <h1 className="text-2xl font-bold mb-6">Tune Advisor</h1>

          {/* Goals */}
          <section className="mb-6">
            <h2 className="text-sm font-medium text-gray-400 mb-3 uppercase tracking-wider">
              Tuning Goals (select all that apply)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {GOALS.map((goal) => (
                <button
                  key={goal}
                  onClick={() => toggleGoal(goal)}
                  className={`p-3 rounded-xl border-2 text-sm font-medium text-left transition-all ${
                    goals.includes(goal)
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border bg-surface text-gray-300 hover:border-gray-600"
                  }`}
                >
                  {goal}
                </button>
              ))}
            </div>
          </section>

          {/* Use case */}
          <section className="mb-6">
            <h2 className="text-sm font-medium text-gray-400 mb-3 uppercase tracking-wider">
              Use Case
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {USE_CASES.map((uc) => (
                <button
                  key={uc}
                  onClick={() => setUseCase(uc)}
                  className={`p-3 rounded-xl border-2 text-sm font-medium text-center transition-all ${
                    useCase === uc
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border bg-surface text-gray-300 hover:border-gray-600"
                  }`}
                >
                  {uc}
                </button>
              ))}
            </div>
          </section>

          {/* Budget */}
          <section className="mb-6">
            <h2 className="text-sm font-medium text-gray-400 mb-3 uppercase tracking-wider">
              Budget
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BUDGETS.map((b) => (
                <button
                  key={b.label}
                  onClick={() => setBudget(b.label)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    budget === b.label
                      ? "border-accent bg-accent/10"
                      : "border-border bg-surface hover:border-gray-600"
                  }`}
                >
                  <span
                    className={`block text-sm font-semibold ${
                      budget === b.label ? "text-accent" : "text-gray-300"
                    }`}
                  >
                    {b.label}
                  </span>
                  <span className="text-xs text-gray-500">{b.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Notes */}
          <section className="mb-6">
            <h2 className="text-sm font-medium text-gray-400 mb-3 uppercase tracking-wider">
              Additional Notes
            </h2>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything specific you want or want to avoid?"
              rows={3}
              className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors resize-none"
            />
          </section>

          {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full py-3 bg-accent hover:bg-orange-600 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Generating your tune plan...
              </>
            ) : (
              "Get Tune Plan"
            )}
          </button>
        </>
      ) : (
        <TuneResults result={result} onStartOver={startOver} activeCar={activeCar} />
      )}
    </div>
  );
}

function TuneResults({ result, onStartOver, activeCar }) {
  const { sections } = result;
  const { mods, addMod } = useCars();
  const [savedNames, setSavedNames] = useState(new Set());

  const existingModNames = new Set(mods.map((m) => m.name.toLowerCase()));

  const [selectError, setSelectError] = useState("");

  async function handleSelect(modName) {
    if (!activeCar) return;
    setSelectError("");
    try {
      await addMod(activeCar.id, modName);
      setSavedNames((prev) => new Set([...prev, modName.toLowerCase()]));
    } catch (err) {
      setSelectError(`Failed to save "${modName}": ${err.message}`);
    }
  }

  function isAlreadySaved(name) {
    return existingModNames.has(name.toLowerCase()) || savedNames.has(name.toLowerCase());
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Your Tune Plan</h1>
        <button
          onClick={onStartOver}
          className="px-4 py-2 text-sm bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg transition-colors"
        >
          Start Over
        </button>
      </div>

      {selectError && (
        <p className="text-red-400 text-sm mb-4">{selectError}</p>
      )}

      {mods.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-4 mb-4">
          <p className="text-gray-400 text-xs mb-2 uppercase tracking-wider font-medium">Current Mods on this car</p>
          <div className="flex flex-wrap gap-2">
            {mods.map((m) => (
              <span
                key={m.id}
                className={`text-xs px-2.5 py-1 rounded-full ${
                  m.status === "installed"
                    ? "bg-green-500/10 text-green-400"
                    : "bg-accent/10 text-accent"
                }`}
              >
                {m.name} · {m.status}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Platform Overview */}
      {sections["PLATFORM OVERVIEW"] && (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4">
          <h2 className="text-accent font-semibold text-lg mb-3">Platform Overview</h2>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {sections["PLATFORM OVERVIEW"]}
          </p>
        </div>
      )}

      {/* Recommended Mods */}
      {sections["RECOMMENDED MODS_PARSED"] && sections["RECOMMENDED MODS_PARSED"].length > 0 ? (
        <div className="mb-4">
          <h2 className="text-accent font-semibold text-lg mb-3">Recommended Mods</h2>
          <div className="space-y-4">
            {sections["RECOMMENDED MODS_PARSED"].map((mod, idx) => (
              <div
                key={idx}
                className="bg-surface border border-border rounded-xl p-5"
              >
                <div className="flex items-start gap-3 mb-3">
                  <span className="flex-shrink-0 w-8 h-8 bg-accent/10 text-accent rounded-lg flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  <h3 className="text-white font-semibold text-lg pt-0.5 flex-1">{mod.name}</h3>
                  {isAlreadySaved(mod.name) ? (
                    <span className="text-xs text-green-400 bg-green-500/10 px-3 py-1.5 rounded-lg flex-shrink-0">
                      Saved
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSelect(mod.name)}
                      className="text-xs text-accent bg-accent/10 hover:bg-accent/20 px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
                    >
                      + Select
                    </button>
                  )}
                </div>

                {mod.why && (
                  <p className="text-gray-300 text-sm leading-relaxed mb-3 ml-11">
                    {mod.why}
                  </p>
                )}

                {(mod.cost || mod.difficulty || mod.dependencies) && (
                  <div className="flex flex-wrap gap-2 ml-11 mb-3">
                    {mod.cost && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-500/10 text-green-400 text-xs font-medium rounded-full">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                        {mod.cost}
                      </span>
                    )}
                    {mod.difficulty && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 text-blue-400 text-xs font-medium rounded-full">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {mod.difficulty}
                      </span>
                    )}
                    {mod.dependencies && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-yellow-500/10 text-yellow-400 text-xs font-medium rounded-full">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.172 13.828a4 4 0 015.656 0l4-4a4 4 0 00-5.656-5.656l-1.102 1.101" />
                        </svg>
                        {mod.dependencies}
                      </span>
                    )}
                  </div>
                )}

                {mod.description && mod.description.length > 0 && mod.description.some(l => l) && (
                  <div className="ml-11 text-gray-400 text-sm leading-relaxed space-y-1">
                    {mod.description.filter(l => l).map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : sections["RECOMMENDED MODS"] ? (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4">
          <h2 className="text-accent font-semibold text-lg mb-3">Recommended Mods</h2>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {sections["RECOMMENDED MODS"]}
          </p>
        </div>
      ) : null}

      {/* Warnings */}
      {sections["WARNINGS"] && (
        <div className="bg-surface border border-red-500/30 rounded-xl p-5 mb-4">
          <h2 className="text-red-400 font-semibold text-lg mb-3">Warnings</h2>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {sections["WARNINGS"]}
          </p>
        </div>
      )}

      {/* Cost Summary */}
      {sections["COST SUMMARY"] && (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4">
          <h2 className="text-accent font-semibold text-lg mb-3">Cost Summary</h2>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {sections["COST SUMMARY"]}
          </p>
        </div>
      )}

      {/* Realistic Expectations */}
      {sections["REALISTIC EXPECTATIONS"] && (
        <div className="bg-surface border border-border rounded-xl p-5 mb-4">
          <h2 className="text-accent font-semibold text-lg mb-3">Realistic Expectations</h2>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
            {sections["REALISTIC EXPECTATIONS"]}
          </p>
        </div>
      )}

      {/* Disclaimer */}
      <div className="mt-6 p-4 bg-white/5 rounded-xl text-center">
        <p className="text-gray-500 text-xs">
          CarBuddy provides AI-generated suggestions for informational purposes only.
          Always consult a professional tuner before making modifications.
        </p>
      </div>
    </div>
  );
}
