import { useState, useEffect } from "react";
import { useCars } from "../context/CarContext";
import api from "../api";
import { getCarLogoUrl, isDarkLogo } from "../utils/carLogos";

export default function CarCard({ car, onEdit }) {
  const { activeCar, setActiveCar, deleteCar, toggleModStatus, deleteMod } = useCars();
  const isActive = activeCar?.id === car.id;
  const displayName =
    car.nickname || `${car.year} ${car.make} ${car.model}`;

  const [carMods, setCarMods] = useState([]);
  const [showMods, setShowMods] = useState(false);

  useEffect(() => {
    api.get(`/cars/${car.id}/mods`).then(setCarMods).catch(() => setCarMods([]));
  }, [car.id]);

  function handleDelete() {
    if (window.confirm(`Delete ${displayName}? This cannot be undone.`)) {
      deleteCar(car.id);
    }
  }

  async function handleToggle(modId) {
    const updated = await toggleModStatus(car.id, modId);
    setCarMods((prev) => prev.map((m) => (m.id === modId ? updated : m)));
  }

  async function handleDeleteMod(modId) {
    await deleteMod(car.id, modId);
    setCarMods((prev) => prev.filter((m) => m.id !== modId));
  }

  return (
    <div
      className={`bg-surface rounded-xl p-6 border-2 transition-all ${
        isActive ? "border-accent" : "border-border hover:border-gray-600"
      }`}
    >
      {/* Logo + Header */}
      <div className="flex flex-col items-center text-center mb-4">
        {(() => {
          const logoUrl = getCarLogoUrl(car.make);
          return logoUrl ? (
            <img
              src={logoUrl}
              alt={car.make}
              className={`w-40 h-40 object-contain mb-3 ${isDarkLogo(car.make) ? "bg-white/30 rounded-full p-5" : ""}`}
              onError={(e) => {
                e.target.style.display = "none";
                e.target.nextElementSibling.style.display = "flex";
              }}
            />
          ) : null;
        })()}
        <div
          className="w-40 h-40 rounded-full bg-accent/15 text-accent font-bold text-6xl flex items-center justify-center mb-3"
          style={{ display: getCarLogoUrl(car.make) ? "none" : "flex" }}
        >
          {car.make?.charAt(0).toUpperCase()}
        </div>
        <h3 className="text-white font-bold text-xl truncate w-full">
          {displayName}
        </h3>
        <p className="text-gray-400 text-sm mt-0.5">
          {car.year} {car.make} {car.model}
          {car.trim ? ` ${car.trim}` : ""}
        </p>
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-center gap-3 mb-4">
        <span className="text-sm text-gray-400 bg-white/5 px-3 py-1 rounded-full">
          {car.mileage?.toLocaleString()} mi
        </span>
        {car.engine && (
          <span className="text-sm text-gray-400 bg-white/5 px-3 py-1 rounded-full">
            {car.engine}
          </span>
        )}
        {car.color && (
          <span className="text-sm text-gray-400 bg-white/5 px-3 py-1 rounded-full">
            {car.color}
          </span>
        )}
      </div>

      {/* Mods */}
      {carMods.length > 0 && (
        <div className="mb-4">
          <button
            onClick={() => setShowMods(!showMods)}
            className="text-xs text-gray-400 hover:text-white transition-colors flex items-center gap-1"
          >
            <svg
              className={`w-3 h-3 transition-transform ${showMods ? "rotate-90" : ""}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            {carMods.length} mod{carMods.length !== 1 ? "s" : ""}
          </button>
          {showMods && (
            <div className="mt-2 space-y-1.5">
              {carMods.map((m) => (
                <div key={m.id} className="flex items-center gap-2 group">
                  <button
                    onClick={() => handleToggle(m.id)}
                    className={`text-xs px-2 py-0.5 rounded-full transition-colors ${
                      m.status === "installed"
                        ? "bg-green-500/10 text-green-400 hover:bg-green-500/20"
                        : "bg-accent/10 text-accent hover:bg-accent/20"
                    }`}
                  >
                    {m.status}
                  </button>
                  <span className="text-sm text-gray-300 flex-1 truncate">{m.name}</span>
                  <button
                    onClick={() => handleDeleteMod(m.id)}
                    className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveCar(isActive ? null : car)}
          className={`flex-1 text-sm font-medium py-2.5 rounded-lg transition-colors ${
            isActive
              ? "bg-accent text-white"
              : "bg-white/5 text-gray-300 hover:bg-white/10"
          }`}
        >
          {isActive ? "Active" : "Set Active"}
        </button>
        <button
          onClick={() => onEdit(car)}
          className="px-4 py-2.5 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
        >
          Edit
        </button>
        <button
          onClick={handleDelete}
          className="px-4 py-2.5 text-sm text-red-400 hover:text-red-300 bg-white/5 hover:bg-red-500/10 rounded-lg transition-colors"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
