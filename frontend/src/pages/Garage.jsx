import { useState, useEffect, useRef } from "react";
import { useCars } from "../context/CarContext";
import CarCard from "../components/CarCard";
import { getCarLogoUrl } from "../utils/carLogos";

const MAKES = [
  "Acura", "Alfa Romeo", "Alpina", "Aston Martin", "Audi",
  "Bentley", "BMW", "Bugatti", "Buick", "BYD",
  "Cadillac", "Chevrolet", "Chrysler",
  "Dodge",
  "Ferrari", "Fiat", "Ford",
  "Genesis", "GMC",
  "Honda", "Hummer", "Hyundai",
  "Infiniti", "Isuzu",
  "Jaguar", "Jeep",
  "Kia", "Koenigsegg", "KTM",
  "Lamborghini", "Land Rover", "Lexus", "Lincoln", "Lotus", "Lucid",
  "Maserati", "Maybach", "Mazda", "McLaren", "Mercedes", "Mini", "Mitsubishi",
  "Nissan",
  "Polestar", "Pontiac", "Porsche",
  "Ram", "Rolls Royce",
  "Smart", "Subaru",
  "Tesla", "Toyota",
  "Volkswagen", "Volvo",
];

const YEARS = Array.from({ length: 36 }, (_, i) => 2025 - i);

const emptyForm = {
  make: "",
  model: "",
  year: 2024,
  trim: "",
  engine: "",
  mileage: "",
  nickname: "",
  color: "",
};

function MakeSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  const filtered = MAKES.filter((m) =>
    m.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleSelect(make) {
    onChange(make);
    setOpen(false);
    setSearch("");
  }

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-sm text-gray-400 mb-1">Make *</label>
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
        className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-left focus:outline-none focus:border-accent transition-colors flex items-center gap-3"
      >
        {value ? (
          <>
            {getCarLogoUrl(value) && (
              <img src={getCarLogoUrl(value)} alt="" className="w-6 h-6 object-contain" />
            )}
            <span className="text-white">{value}</span>
          </>
        ) : (
          <span className="text-gray-500">Select a make...</span>
        )}
        <svg className="w-4 h-4 text-gray-500 ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-[#1a1a1a] border border-border rounded-lg shadow-xl overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3 py-2 bg-[#0f0f0f] border border-border rounded-md text-white text-sm placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
              placeholder="Search brands..."
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-500">No matches</div>
            ) : (
              filtered.map((make) => (
                <button
                  key={make}
                  type="button"
                  onClick={() => handleSelect(make)}
                  className={`w-full px-4 py-2.5 flex items-center gap-3 text-left text-sm transition-colors hover:bg-white/5 ${
                    value === make ? "bg-accent/10 text-accent" : "text-gray-300"
                  }`}
                >
                  {getCarLogoUrl(make) ? (
                    <img src={getCarLogoUrl(make)} alt="" className="w-6 h-6 object-contain" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-accent/15 text-accent text-xs font-bold flex items-center justify-center">
                      {make.charAt(0)}
                    </div>
                  )}
                  {make}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Garage() {
  const { cars, loading, addCar, updateCar } = useCars();
  const [showModal, setShowModal] = useState(false);
  const [editingCar, setEditingCar] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  function openAdd() {
    setEditingCar(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  }

  function openEdit(car) {
    setEditingCar(car);
    setForm({
      make: car.make,
      model: car.model,
      year: car.year,
      trim: car.trim || "",
      engine: car.engine || "",
      mileage: car.mileage,
      nickname: car.nickname || "",
      color: car.color || "",
    });
    setFormError("");
    setShowModal(true);
  }

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    if (!form.make.trim()) {
      setFormError("Make is required");
      return;
    }
    if (!form.model.trim()) {
      setFormError("Model is required");
      return;
    }
    if (!form.mileage && form.mileage !== 0) {
      setFormError("Mileage is required");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        make: form.make.trim(),
        model: form.model.trim(),
        year: Number(form.year),
        trim: form.trim.trim() || null,
        engine: form.engine.trim() || null,
        mileage: Number(form.mileage),
        nickname: form.nickname.trim() || null,
        color: form.color.trim() || null,
      };

      if (editingCar) {
        await updateCar(editingCar.id, payload);
        setToast({ type: "success", message: "Car updated" });
      } else {
        await addCar(payload);
        setToast({ type: "success", message: "Car added" });
      }
      setShowModal(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto pb-20 md:pb-0">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">My Garage</h1>
        <button
          onClick={openAdd}
          className="px-5 py-2.5 bg-accent hover:bg-orange-600 text-white font-semibold rounded-lg transition-colors text-sm"
        >
          + Add Car
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-surface rounded-xl p-5 border border-border animate-pulse">
              <div className="h-6 bg-white/5 rounded w-3/4 mb-3" />
              <div className="h-4 bg-white/5 rounded w-1/2 mb-2" />
              <div className="h-4 bg-white/5 rounded w-1/3 mb-4" />
              <div className="h-9 bg-white/5 rounded" />
            </div>
          ))}
        </div>
      ) : cars.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <svg className="w-16 h-16 text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7h8m-8 4h4m-2 8H5a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v6" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-300 mb-2">No cars yet</h2>
          <p className="text-gray-500 mb-6">Add your first car to get started</p>
          <button
            onClick={openAdd}
            className="px-6 py-2.5 bg-accent hover:bg-orange-600 text-white font-semibold rounded-lg transition-colors"
          >
            + Add Car
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cars.map((car) => (
            <CarCard key={car.id} car={car} onEdit={openEdit} />
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-surface border border-border rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold">
                {editingCar ? "Edit Car" : "Add Car"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <MakeSelect value={form.make} onChange={(v) => setField("make", v)} />

              <div>
                <label className="block text-sm text-gray-400 mb-1">Model *</label>
                <input
                  value={form.model}
                  onChange={(e) => setField("model", e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                  placeholder="e.g. 335i"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Year *</label>
                <select
                  value={form.year}
                  onChange={(e) => setField("year", e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white focus:outline-none focus:border-accent transition-colors"
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Trim</label>
                  <input
                    value={form.trim}
                    onChange={(e) => setField("trim", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                    placeholder="e.g. Sport"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Engine</label>
                  <input
                    value={form.engine}
                    onChange={(e) => setField("engine", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                    placeholder="e.g. N55"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Current Mileage *</label>
                <input
                  type="number"
                  value={form.mileage}
                  onChange={(e) => setField("mileage", e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                  placeholder="e.g. 45000"
                  min="0"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Nickname</label>
                  <input
                    value={form.nickname}
                    onChange={(e) => setField("nickname", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                    placeholder="e.g. Midnight"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Color</label>
                  <input
                    value={form.color}
                    onChange={(e) => setField("color", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#0f0f0f] border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent transition-colors"
                    placeholder="e.g. Black"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-red-400 text-sm">{formError}</p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-accent hover:bg-orange-600 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors"
              >
                {saving
                  ? "Saving..."
                  : editingCar
                  ? "Update Car"
                  : "Add Car"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-6 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg ${
            toast.type === "success"
              ? "bg-green-600/90 text-white"
              : "bg-red-600/90 text-white"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
