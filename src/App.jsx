import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AuthScreen from "./pages/AuthScreen";
import HomeScreen from "./pages/HomeScreen";
import CreateScreen from "./pages/CreateScreen";
import LibraryScreen from "./pages/LibraryScreen";
import ProfileScreen from "./pages/ProfileScreen";
import ReaderScreen from "./pages/ReaderScreen";
import StoryDetailScreen from "./pages/StoryDetailScreen";
import AdminStoryScreen from "./pages/AdminStoryScreen";
import ComicShell from "./components/ComicShell";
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

  return (
    <BrowserRouter>
      <ComicShell>
        <Routes>
          <Route path="/" element={<HomeScreen session={session} />} />
          <Route path="/create" element={<CreateScreen session={session} />} />
          <Route path="/library" element={<LibraryScreen session={session} />} />
          <Route path="/profile" element={<ProfileScreen session={session} onLogout={logout} />} />
          <Route path="/stories/:id" element={<StoryDetailScreen session={session} />} />
          <Route path="/stories/:id/baca/:no" element={<ReaderScreen session={session} />} />
          <Route path="/admin/stories/:id" element={<AdminStoryScreen session={session} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ComicShell>
    </BrowserRouter>
  );
}
