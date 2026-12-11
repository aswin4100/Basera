import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, MessageSquare, Send, Sparkles, X } from "lucide-react";
import api from "../api/axios";

export default function ConciergeWidget() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "model",
      content:
        "Hi! I'm Basera's AI Trip Concierge. Ask me to find stays, check availability for your dates, or summarize guest reviews.",
      listings: [],
    },
  ]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const historyPayload = messages
      .filter((m) => m.content && !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg = { role: "user", content: trimmed, listings: [] };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.post("/api/ai/concierge", {
        message: trimmed,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          content: res.data.reply || "Here is what I found for you.",
          listings: res.data.listings || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          content:
            err.response?.data?.error ||
            "Sorry, I couldn't reach the concierge right now.",
          listings: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed right-5 bottom-5 z-40">
      {open && (
        <div className="mb-3 flex h-[480px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-[390px]">
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-rose-400" />
              <div>
                <p className="text-sm font-semibold">Basera AI Concierge</p>
                <p className="text-[11px] text-slate-300">
                  Live search, dates & reviews
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close concierge"
              className="rounded-lg p-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3.5">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-rose-600 text-white"
                      : msg.isError
                      ? "border border-rose-200 bg-rose-50 text-rose-700"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.listings && msg.listings.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {msg.listings.map((item) => (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(`/listings/${item._id}`);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 text-left transition hover:border-rose-300 hover:shadow-xs"
                      >
                        <img
                          src={
                            item.image?.url ||
                            "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=200&q=60"
                          }
                          alt={item.title}
                          className="h-12 w-14 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {item.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {item.location}, {item.country}
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-rose-600">
                            ₹{Number(item.price || 0).toLocaleString("en-IN")} / night
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-block rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                Checking stays & availability...
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stays, dates, budget..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="ml-auto flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
      >
        <MessageSquare className="h-4 w-4 text-rose-400" />
        <span>AI Concierge</span>
      </button>
    </div>
  );
}
