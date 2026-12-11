import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Pencil,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
} from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // AI Insights state
  const [insights, setInsights] = useState(null);
  const [insightsMessage, setInsightsMessage] = useState("");
  const [insightsLoading, setInsightsLoading] = useState(true);

  // Booking widget state
  const todayStr = new Date().toISOString().split("T")[0];
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");

  // Reviews form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const fetchListing = async () => {
    try {
      const res = await api.get(`/api/listings/${id}`);
      setListing(res.data.listing);
      setError("");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load listing");
    } finally {
      setLoading(false);
    }
  };

  const fetchInsights = async () => {
    setInsightsLoading(true);
    try {
      const res = await api.get(`/api/listings/${id}/insights`);
      setInsights(res.data.summary || null);
      setInsightsMessage(res.data.message || "");
    } catch {
      setInsights(null);
      setInsightsMessage("AI insights are temporarily unavailable.");
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchListing();
    fetchInsights();
  }, [id]);

  const isOwner = useMemo(() => {
    if (!user || !listing?.owner) return false;
    const ownerId = listing.owner._id || listing.owner;
    return String(ownerId) === String(user._id);
  }, [user, listing]);

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 0;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      return 0;
    }
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }, [checkIn, checkOut]);

  const handleDeleteListing = async () => {
    if (!window.confirm("Delete this listing permanently?")) return;
    try {
      await api.delete(`/api/listings/${id}`);
      navigate("/");
    } catch (err) {
      alert(err.response?.data?.error || "Failed to delete listing");
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingError("");
    setBookingSuccess("");

    if (!user) {
      navigate("/login");
      return;
    }

    if (!checkIn || !checkOut || nights <= 0) {
      setBookingError("Please select valid check-in and check-out dates.");
      return;
    }

    setBookingLoading(true);
    try {
      await api.post("/api/bookings", {
        listingId: id,
        checkIn,
        checkOut,
        guests: Number(guests),
      });
      setBookingSuccess("Booking confirmed! View it anytime in your Dashboard.");
      setCheckIn("");
      setCheckOut("");
    } catch (err) {
      setBookingError(
        err.response?.data?.error || "Unable to complete booking."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    setReviewError("");
    if (!comment.trim()) {
      setReviewError("Please write a review comment.");
      return;
    }

    setReviewLoading(true);
    try {
      await api.post(`/api/listings/${id}/reviews`, {
        rating: Number(rating),
        comment: comment.trim(),
      });
      setComment("");
      setRating(5);
      await fetchListing();
      await fetchInsights();
    } catch (err) {
      setReviewError(err.response?.data?.error || "Failed to submit review.");
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await api.delete(`/api/listings/${id}/reviews/${reviewId}`);
      await fetchListing();
      await fetchInsights();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to delete review");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-lg font-semibold text-slate-800">
          {error || "Listing not found"}
        </p>
        <Link
          to="/"
          className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to stays
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
            {listing.category || "Trending"}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {listing.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4 text-rose-500" />
              {listing.location}, {listing.country}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-4 w-4 text-slate-400" />
              Up to {listing.maxGuests || 2} guests
            </span>
            {listing.owner?.username && (
              <span>
                Hosted by{" "}
                <strong className="font-semibold text-slate-800">
                  {listing.owner.username}
                </strong>
              </span>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="flex items-center gap-2.5">
            <Link
              to={`/listings/${id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
            <button
              type="button"
              onClick={handleDeleteListing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Hero Image */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <img
          src={
            listing.image?.url ||
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
          }
          alt={listing.title}
          className="h-72 w-full object-cover sm:h-[420px]"
        />
      </div>

      {/* Main Content + Booking Widget */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* Description */}
          <section className="border-b border-slate-200 pb-6">
            <h2 className="text-lg font-semibold text-slate-900">
              About this place
            </h2>
            <p className="mt-2.5 leading-relaxed text-slate-600">
              {listing.description}
            </p>
          </section>

          {/* AI Review Insights Card */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-rose-600" />
              <h2 className="text-base font-semibold text-slate-900">
                AI Review Insights
              </h2>
            </div>

            {insightsLoading ? (
              <p className="mt-3 text-sm text-slate-500">
                Analyzing guest reviews...
              </p>
            ) : !insights ? (
              <p className="mt-3 text-sm text-slate-500">
                {insightsMessage || "Not enough reviews for AI summary yet."}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {insights.vibe && (
                  <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">Vibe: </span>
                    {insights.vibe}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Pros
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-emerald-900">
                      {(insights.pros || []).length > 0 ? (
                        insights.pros.map((item, idx) => <li key={idx}>{item}</li>)
                      ) : (
                        <li>No specific highlights noted</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Cons
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-amber-900">
                      {(insights.cons || []).length > 0 ? (
                        insights.cons.map((item, idx) => <li key={idx}>{item}</li>)
                      ) : (
                        <li>No common drawbacks noted</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Reviews Section */}
          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Guest Reviews ({listing.reviews?.length || 0})
            </h2>

            {user && (
              <form
                onSubmit={handleAddReview}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">
                    Leave a review
                  </label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 outline-none"
                  >
                    {[5, 4, 3, 2, 1].map((val) => (
                      <option key={val} value={val}>
                        {val} Star{val > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience staying here..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-rose-400"
                />

                {reviewError && (
                  <p className="text-xs text-rose-600">{reviewError}</p>
                )}

                <button
                  type="submit"
                  disabled={reviewLoading}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {reviewLoading ? "Submitting..." : "Post Review"}
                </button>
              </form>
            )}

            {(listing.reviews || []).length === 0 ? (
              <p className="text-sm text-slate-500">
                No reviews yet. Be the first to review!
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {listing.reviews.map((rev) => {
                  const isReviewAuthor =
                    user &&
                    rev.author &&
                    String(rev.author._id || rev.author) === String(user._id);

                  return (
                    <div
                      key={rev._id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-900">
                            {rev.author?.username || "Guest"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {rev.rating}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {rev.comment}
                        </p>
                      </div>

                      {isReviewAuthor && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev._id)}
                          className="mt-3 self-start text-xs font-medium text-rose-600 hover:underline"
                        >
                          Delete review
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Interactive Booking Widget */}
        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <p className="text-xl font-bold text-slate-900">
                ₹{Number(listing.price || 0).toLocaleString("en-IN")}
                <span className="text-sm font-normal text-slate-500">
                  {" "}
                  / night
                </span>
              </p>
              <span className="text-xs text-slate-500">
                Max {listing.maxGuests || 2} guests
              </span>
            </div>

            <form onSubmit={handleBook} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                    <Calendar className="h-3.5 w-3.5" />
                    Check-in
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-rose-400"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                    <Calendar className="h-3.5 w-3.5" />
                    Check-out
                  </label>
                  <input
                    type="date"
                    min={checkIn || todayStr}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-rose-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Guests
                </label>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-rose-400"
                >
                  {Array.from(
                    { length: Math.max(1, listing.maxGuests || 2) },
                    (_, i) => i + 1
                  ).map((num) => (
                    <option key={num} value={num}>
                      {num} Guest{num > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {nights > 0 && (
                <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      ₹{Number(listing.price).toLocaleString("en-IN")} × {nights}{" "}
                      night{nights > 1 ? "s" : ""}
                    </span>
                    <span>
                      ₹{(nights * listing.price).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                    <span>Total</span>
                    <span>
                      ₹{(nights * listing.price).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              )}

              {bookingError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {bookingError}
                </div>
              )}

              {bookingSuccess && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{bookingSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={bookingLoading || isOwner}
                className="w-full rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isOwner
                  ? "You own this listing"
                  : bookingLoading
                  ? "Booking..."
                  : user
                  ? "Book Now"
                  : "Log in to Book"}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
