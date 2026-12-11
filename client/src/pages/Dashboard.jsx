import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, MapPin, Users } from "lucide-react";
import api from "../api/axios";

function formatDate(dateValue) {
  if (!dateValue) return "—";
  return new Date(dateValue).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("trips");
  const [myBookings, setMyBookings] = useState([]);
  const [hostBookings, setHostBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState("");

  const fetchBookings = async () => {
    setLoading(true);
    setError("");
    try {
      const [myRes, hostRes] = await Promise.all([
        api.get("/api/bookings/my"),
        api.get("/api/bookings/host"),
      ]);
      setMyBookings(myRes.data.bookings || []);
      setHostBookings(hostRes.data.bookings || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      await api.patch(`/api/bookings/${bookingId}/cancel`);
      await fetchBookings();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to cancel booking.");
    } finally {
      setCancellingId("");
    }
  };

  const displayedBookings = activeTab === "trips" ? myBookings : hostBookings;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your upcoming stays and guest reservations.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("trips")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "trips"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            My Trips ({myBookings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("host")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "host"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Host Bookings ({hostBookings.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : displayedBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-800">
            {activeTab === "trips"
              ? "No trips booked yet"
              : "No guest bookings yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab === "trips"
              ? "Explore stays on Basera to plan your next trip."
              : "Reservations for properties you host will appear here."}
          </p>
          <Link
            to={activeTab === "trips" ? "/" : "/listings/new"}
            className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
          >
            {activeTab === "trips" ? "Explore stays" : "Host your place"}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedBookings.map((booking) => {
            const listing = booking.listing;
            const isConfirmed = booking.status === "confirmed";

            return (
              <div
                key={booking._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <div className="flex items-start gap-4">
                  {listing && (
                    <Link
                      to={`/listings/${listing._id}`}
                      className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100"
                    >
                      <img
                        src={
                          listing.image?.url ||
                          "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=60"
                        }
                        alt={listing.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {listing ? (
                        <Link
                          to={`/listings/${listing._id}`}
                          className="text-base font-semibold text-slate-900 hover:underline"
                        >
                          {listing.title}
                        </Link>
                      ) : (
                        <span className="text-base font-semibold text-slate-700">
                          Listing unavailable
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          isConfirmed
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    {listing && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {listing.location}, {listing.country}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatDate(booking.checkIn)} →{" "}
                        {formatDate(booking.checkOut)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {booking.guests} guest{booking.guests > 1 ? "s" : ""}
                      </span>
                      {activeTab === "host" && booking.user && (
                        <span>
                          Guest:{" "}
                          <strong className="font-semibold text-slate-800">
                            {booking.user.username}
                          </strong>{" "}
                          ({booking.user.email})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <p className="text-base font-bold text-slate-900">
                    ₹{Number(booking.totalPrice || 0).toLocaleString("en-IN")}
                  </p>
                  {isConfirmed && (
                    <button
                      type="button"
                      disabled={cancellingId === booking._id}
                      onClick={() => handleCancel(booking._id)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      {cancellingId === booking._id
                        ? "Cancelling..."
                        : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
