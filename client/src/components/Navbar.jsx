import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Compass, LayoutDashboard, LogOut, PlusCircle, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/");
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-rose-600"
        >
          <Compass className="h-7 w-7 stroke-[2.2]" />
          <span>Basera</span>
        </Link>

        <form
          onSubmit={handleSearchSubmit}
          className="order-3 flex w-full items-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 pl-4 pr-1.5 py-1 shadow-xs transition focus-within:border-rose-400 focus-within:bg-white md:order-2 md:w-80 lg:w-96"
        >
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search destinations, cities..."
            className="w-full bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-700"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        <nav className="order-2 flex items-center gap-2 sm:gap-3 md:order-3">
          {user ? (
            <>
              <Link
                to="/listings/new"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <PlusCircle className="h-4 w-4 text-rose-600" />
                <span className="hidden sm:inline">Host your place</span>
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LayoutDashboard className="h-4 w-4 text-slate-500" />
                <span>Dashboard</span>
              </Link>
              <span className="hidden text-sm text-slate-500 lg:inline">
                Hi, <strong className="font-semibold text-slate-800">{user.username}</strong>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
