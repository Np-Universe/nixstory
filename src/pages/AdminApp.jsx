import { Navigate, Route, Routes } from "react-router-dom";
import AdminShell from "../components/AdminShell";
import AdminDashboard from "./admin/AdminDashboard";
import AdminUsers from "./admin/AdminUsers";
import AdminUserDetail from "./admin/AdminUserDetail";
import AdminStories from "./admin/AdminStories";
import AdminLogs from "./admin/AdminLogs";

export default function AdminApp({ session, onLogout }) {
  return (
    <Routes>
      <Route element={<AdminShell session={session} onLogout={onLogout} />}>
        <Route index element={<AdminDashboard session={session} />} />
        <Route path="users" element={<AdminUsers session={session} />} />
        <Route path="users/:id" element={<AdminUserDetail session={session} />} />
        <Route path="stories" element={<AdminStories session={session} />} />
        <Route path="logs" element={<AdminLogs session={session} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}