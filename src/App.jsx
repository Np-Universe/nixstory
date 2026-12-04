import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AuthScreen from "./pages/AuthScreen";
import HomeScreen from "./pages/HomeScreen";
import CreateScreen from "./pages/CreateScreen";
import LibraryScreen from "./pages/LibraryScreen";
import ProfileScreen from "./pages/ProfileScreen";
import ReaderScreen from "./pages/ReaderScreen";
import StoryDetailScreen from "./pages/StoryDetailScreen";
import AdminApp from "./pages/AdminApp";
import ComicShell from "./components/ComicShell";
import { RunProvider } from "./lib/run";
import { loadSession, saveSession, clearSession } from "./lib/nixApi";

export default function App() {
  const [session, setSession] = useState(() => loadSession());

  if (!session) {
    return <AuthScreen onLogin={(s) => { saveSession(s); setSession(s); }} />;
  }

  const logout = () => {
    clearSession();
    setSession(null);
  };

  const isAdmin = session.user.role === "admin";

  return (
    <RunProvider session={session}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/admin/*"
            element={isAdmin ? <AdminApp session={session} onLogout={logout} /> : <Navigate to="/" replace />}
          />
          <Route
            path="*"
            element={
              <ComicShell>
                <Routes>
                  <Route path="/" element={<HomeScreen session={session} />} />
                  <Route path="/create" element={<CreateScreen session={session} />} />
                  <Route path="/library" element={<LibraryScreen session={session} />} />
                  <Route path="/profile" element={<ProfileScreen session={session} onLogout={logout} />} />
                  <Route path="/stories/:id" element={<StoryDetailScreen session={session} />} />
                  <Route path="/stories/:id/baca/:no" element={<ReaderScreen session={session} />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ComicShell>
            }
          />
        </Routes>
      </BrowserRouter>
    </RunProvider>
  );
}