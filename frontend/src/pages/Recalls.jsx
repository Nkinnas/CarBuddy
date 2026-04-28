import { useState } from "react";
import { Link } from "react-router-dom";
import { useCars } from "../context/CarContext";
import api from "../api";

export default function Recalls() {
  const { cars, activeCar, setActiveCar } = useCars();
  const [recalls, setRecalls] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchRecalls(car) {
    setError("");
    setLoading(true);
    setRecalls(null);
    try {
      const data = await api.get(`/recalls/${car.id}`);
      setRecalls(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCarSelect(car) {
    setActiveCar(car);
    fetchRecalls(car);
  }

  if (cars.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center">
        <svg className="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-xl font-semibold text-gray-300 mb-2">No cars in your garage</h2>
        <p className="text-gray-500 mb-6">Add a car first to check for recalls.</p>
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
      <h1 className="text-2xl font-bold mb-6">Recall Lookup</h1>

      {/* Car selector */}
      <section className="mb-6">
        <h2 className="text-sm font-medium text-gray-400 mb-3 uppercase tracking-wider">
          Select a car
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cars.map((car) => (
            <button
              key={car.id}
              onClick={() => handleCarSelect(car)}
              className={`p-4 rounded-xl border-2 text-left transition-all ${
                activeCar?.id === car.id && recalls
                  ? "border-accent bg-accent/10"
                  : "border-border bg-surface hover:border-gray-600"
              }`}
            >
              <p className={`font-semibold ${activeCar?.id === car.id && recalls ? "text-accent" : "text-white"}`}>
                {car.year} {car.make} {car.model}
              </p>
              <p className="text-gray-500 text-sm">
                {car.trim || ""}{car.trim && car.engine ? " · " : ""}{car.engine || ""}
                {!car.trim && !car.engine ? `${car.mileage?.toLocaleString()} mi` : ""}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <svg className="animate-spin w-8 h-8 text-accent" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="ml-3 text-gray-400">Checking NHTSA database...</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-surface border border-red-500/30 rounded-xl p-4 mb-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Results */}
      {recalls && !loading && (
        <div>
          {/* Summary bar */}
          <div className={`rounded-xl p-4 mb-6 flex items-center gap-3 border ${
            recalls.count === 0
              ? "bg-green-500/5 border-green-500/30"
              : "bg-surface border-accent/30"
          }`}>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              recalls.count === 0 ? "bg-green-500/10" : "bg-accent/10"
            }`}>
              {recalls.count === 0 ? (
                <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <div>
              <p className="text-white font-semibold">{recalls.car}</p>
              <p className={`text-sm ${recalls.count === 0 ? "text-green-400" : "text-gray-400"}`}>
                {recalls.count === 0
                  ? "No recalls found"
                  : `${recalls.count} recall${recalls.count !== 1 ? "s" : ""} found`
                }
              </p>
            </div>
          </div>

          {/* Recall cards */}
          <div className="space-y-4">
            {recalls.recalls.map((recall, idx) => (
              <div key={idx} className="bg-surface border border-border rounded-xl p-5">
                <div className="flex items-start gap-3 mb-3">
                  <span className="flex-shrink-0 w-8 h-8 bg-accent/10 text-accent rounded-lg flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-semibold">{recall.component}</h3>
                    <p className="text-gray-500 text-xs mt-0.5">
                      Campaign #{recall.campaign_number}
                      {recall.report_date && ` · Reported ${formatNHTSADate(recall.report_date)}`}
                    </p>
                  </div>
                  {recall.ota_update && (
                    <span className="flex-shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400">
                      OTA Fix Available
                    </span>
                  )}
                  {(recall.park_it || recall.park_outside) && (
                    <span className="flex-shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-500/10 text-red-400">
                      {recall.park_it ? "Do Not Drive" : "Park Outside"}
                    </span>
                  )}
                </div>

                {recall.summary && (
                  <div className="ml-11 mb-3">
                    <p className="text-gray-400 text-xs uppercase tracking-wider font-medium mb-1">Summary</p>
                    <p className="text-gray-300 text-sm leading-relaxed">{recall.summary}</p>
                  </div>
                )}

                {recall.consequence && (
                  <div className="ml-11 mb-3">
                    <p className="text-red-400/80 text-xs uppercase tracking-wider font-medium mb-1">Consequence</p>
                    <p className="text-gray-300 text-sm leading-relaxed">{recall.consequence}</p>
                  </div>
                )}

                {recall.remedy && (
                  <div className="ml-11">
                    <p className="text-green-400/80 text-xs uppercase tracking-wider font-medium mb-1">Remedy</p>
                    <p className="text-gray-300 text-sm leading-relaxed">{recall.remedy}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Disclaimer */}
          <div className="mt-6 p-4 bg-white/5 rounded-xl text-center">
            <p className="text-gray-500 text-xs">
              Recall data provided by the National Highway Traffic Safety Administration (NHTSA).
              Contact your dealer to verify recall status and schedule repairs.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function formatNHTSADate(dateStr) {
  const match = dateStr.match(/\/Date\((\d+)\)\//);
  if (match) {
    return new Date(parseInt(match[1])).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  return dateStr;
}
