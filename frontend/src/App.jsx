import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Landing from "./pages/Landing";
import Garage from "./pages/Garage";
import Tune from "./pages/Tune";
import Recalls from "./pages/Recalls";
import DriveLog from "./pages/DriveLog";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";

function ProtectedLayout({ children }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/" replace />;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/garage"
        element={
          <ProtectedLayout>
            <Garage />
          </ProtectedLayout>
        }
      />
      <Route
        path="/tune"
        element={
          <ProtectedLayout>
            <Tune />
          </ProtectedLayout>
        }
      />
      <Route
        path="/recalls"
        element={
          <ProtectedLayout>
            <Recalls />
          </ProtectedLayout>
        }
      />
      <Route
        path="/drive-log"
        element={
          <ProtectedLayout>
            <DriveLog />
          </ProtectedLayout>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
