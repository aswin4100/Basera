import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import api from "../api/axios";
import { LISTING_CATEGORIES } from "../constants/categories";

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [aiMode, setAiMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [guests, setGuests] = useState("");
  const [page, setPage] = useState(1);

  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const paramSearch = searchParams.get("search") || "";
    setQuery(paramSearch);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    async function fetchListings() {
      setLoading(true);
      setError("");

      try {
        if (aiMode && query.trim()) {
          const res = await api.post("/api/ai/semantic-search", {
            query: query.trim(),
            limit: 12,
          });
          if (!active) return;
          const results = res.data.listings || [];
          setListings(results);
          setTotal(results.length);
          setTotalPages(1);
        } else {
          const params = { page, limit: 12 };
          if (query.trim()) params.search = query.trim();
          if (selectedCategory) params.category = selectedCategory;
          if (maxPrice !== "" && Number(maxPrice) > 0) params.maxPrice = maxPrice;
          if (guests !== "" && Number(guests) > 0) params.guests = guests;

          const res = await api.get("/api/listings", { params });
          if (!active) return;
          setListings(res.data.listings || []);
          setTotal(res.data.total || 0);
          setTotalPages(Math.max(1, res.data.totalPages || 1));
        }
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error || "Failed to load listings. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchListings();
    return () => {
      active = false;
    };
  }, [aiMode, query, selectedCategory, maxPrice, guests, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    if (query.trim()) {
      setSearchParams({ search: query.trim() });
    } else {
      setSearchParams({});
    }
  };

  const handleResetFilters = () => {
    setQuery("");
    setAiMode(false);
    setSelectedCategory("");
    setMaxPrice("");
    setGuests("");
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Search & Mode Toggle */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 lg:flex-row lg:items-center"
        >
          <div className="relative flex-1">
            {aiMode ? (
              <Sparkles className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-rose-500" />
            ) : (
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            )}
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                aiMode
                  ? 'Describe your ideal stay (e.g. "cozy cabin in snowy mountains")'
                  : "Search by title, city, or country..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-rose-400"
            />
          </div>

          {/* Standard vs AI Semantic Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setAiMode(false);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                !aiMode
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Standard Search
            </button>
            <button
              type="button"
              onClick={() => {
                setAiMode(true);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                aiMode
                  ? "bg-rose-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Semantic
            </button>
          </div>

          {!aiMode && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Max price (₹)"
                className="w-32 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-rose-400"
              />
              <input
                type="number"
                min="1"
                value={guests}
                onChange={(e) => {
                  setGuests(e.target.value);
                  setPage(1);
                }}
                placeholder="Guests"
                className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-rose-400"
              />
            </div>
          )}

          <button
            type="submit"
            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
          >
            Search
          </button>
        </form>

        {/* Horizontal Category Bar */}
        {!aiMode && (
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("");
                setPage(1);
              }}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === ""
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              All
            </button>
            {LISTING_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(
                    selectedCategory === category ? "" : category
                  );
                  setPage(1);
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCategory === category
                    ? "border-rose-600 bg-rose-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Results Header */}
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {loading
            ? "Searching stays..."
            : aiMode && query.trim()
            ? `Showing ${listings.length} semantic matches for "${query.trim()}"`
            : `${total} stay${total === 1 ? "" : "s"} available`}
        </p>
        {(query || selectedCategory || maxPrice || guests || aiMode) && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-rose-600 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Listing Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="space-y-2.5 p-4">
                <div className="h-4 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
                <div className="h-4 w-1/3 rounded bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-800">
            No stays matched your search
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {aiMode && !query.trim()
              ? "Enter a natural-language query above to run AI semantic search."
              : "Try widening your price range, guest count, or category."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {listings.map((listing) => (
            <Link
              key={listing._id}
              to={`/listings/${listing._id}`}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                <img
                  src={
                    listing.image?.url ||
                    "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=60"
                  }
                  alt={listing.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-800 backdrop-blur">
                  {listing.category || "Trending"}
                </span>
                {typeof listing.similarityScore === "number" && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2.5 py-1 text-[11px] font-semibold text-white">
                    <Sparkles className="h-3 w-3" />
                    {Math.round(listing.similarityScore * 100)}% match
                  </span>
                )}
              </div>

              <div className="p-4">
                <h3 className="truncate text-base font-semibold text-slate-900">
                  {listing.title}
                </h3>
                <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    {listing.location}, {listing.country}
                  </span>
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <p className="text-sm font-bold text-slate-900">
                    ₹{Number(listing.price || 0).toLocaleString("en-IN")}{" "}
                    <span className="font-normal text-slate-500">/ night</span>
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" />
                    {listing.maxGuests || 2}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {!aiMode && totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          <span className="text-sm font-medium text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
