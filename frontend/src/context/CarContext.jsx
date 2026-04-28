import { createContext, useContext, useState, useEffect } from "react";
import { useAuth } from "./AuthContext";
import api from "../api";

const CarContext = createContext(null);

export function CarProvider({ children }) {
  const { token } = useAuth();
  const [cars, setCars] = useState([]);
  const [activeCar, setActiveCarState] = useState(() => {
    const stored = localStorage.getItem("activeCar");
    return stored ? JSON.parse(stored) : null;
  });
  const [loading, setLoading] = useState(false);
  const [mods, setMods] = useState([]);

  useEffect(() => {
    if (token) {
      fetchCars();
    } else {
      setCars([]);
      setActiveCarState(null);
      setMods([]);
    }
  }, [token]);

  useEffect(() => {
    if (activeCar) {
      fetchMods(activeCar.id);
    } else {
      setMods([]);
    }
  }, [activeCar?.id]);

  async function fetchCars() {
    setLoading(true);
    try {
      const data = await api.get("/cars/");
      setCars(data);
      if (activeCar) {
        const stillExists = data.find((c) => c.id === activeCar.id);
        if (!stillExists) {
          setActiveCarState(null);
          localStorage.removeItem("activeCar");
        } else {
          setActiveCarState(stillExists);
          localStorage.setItem("activeCar", JSON.stringify(stillExists));
        }
      }
    } catch {
      setCars([]);
    } finally {
      setLoading(false);
    }
  }

  function setActiveCar(car) {
    setActiveCarState(car);
    if (car) {
      localStorage.setItem("activeCar", JSON.stringify(car));
    } else {
      localStorage.removeItem("activeCar");
    }
  }

  async function addCar(carData) {
    const newCar = await api.post("/cars/", carData);
    setCars((prev) => [newCar, ...prev]);
    return newCar;
  }

  async function updateCar(id, carData) {
    const updated = await api.put(`/cars/${id}`, carData);
    setCars((prev) => prev.map((c) => (c.id === id ? updated : c)));
    if (activeCar?.id === id) {
      setActiveCar(updated);
    }
    return updated;
  }

  async function deleteCar(id) {
    await api.delete(`/cars/${id}`);
    setCars((prev) => prev.filter((c) => c.id !== id));
    if (activeCar?.id === id) {
      setActiveCar(null);
    }
  }

  async function fetchMods(carId) {
    try {
      const data = await api.get(`/cars/${carId}/mods`);
      setMods(data);
    } catch {
      setMods([]);
    }
  }

  async function addMod(carId, name) {
    const mod = await api.post(`/cars/${carId}/mods`, { name });
    setMods((prev) => [mod, ...prev]);
    return mod;
  }

  async function toggleModStatus(carId, modId) {
    const updated = await api.patch(`/cars/${carId}/mods/${modId}`);
    setMods((prev) => prev.map((m) => (m.id === modId ? updated : m)));
    return updated;
  }

  async function deleteMod(carId, modId) {
    await api.delete(`/cars/${carId}/mods/${modId}`);
    setMods((prev) => prev.filter((m) => m.id !== modId));
  }

  return (
    <CarContext.Provider
      value={{
        cars,
        activeCar,
        loading,
        mods,
        setActiveCar,
        fetchCars,
        addCar,
        updateCar,
        deleteCar,
        fetchMods,
        addMod,
        toggleModStatus,
        deleteMod,
      }}
    >
      {children}
    </CarContext.Provider>
  );
}

export function useCars() {
  const ctx = useContext(CarContext);
  if (!ctx) throw new Error("useCars must be used within CarProvider");
  return ctx;
}
