import { useAuth } from "../context/AuthContext";
import { useCars } from "../context/CarContext";

export default function TopBar() {
  const { user, logout } = useAuth();
  const { activeCar } = useCars();

  const activeLabel = activeCar
    ? activeCar.nickname || `${activeCar.year} ${activeCar.make} ${activeCar.model}`
    : "No active car";

  return (
    <header className="h-14 border-b border-border bg-surface flex items-center px-4 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-accent font-bold text-lg tracking-tight">CarBuddy</span>
      </div>

      <div className="flex-1 flex justify-center">
        <span
          className={`text-sm truncate max-w-[200px] ${
            activeCar ? "text-white" : "text-gray-500"
          }`}
        >
          {activeLabel}
        </span>
      </div>

      <div className="flex items-center gap-3 min-w-0">
        <span className="text-sm text-gray-400 truncate hidden sm:block">
          {user?.email}
        </span>
        <button
          onClick={logout}
          className="text-sm text-gray-400 hover:text-white transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
