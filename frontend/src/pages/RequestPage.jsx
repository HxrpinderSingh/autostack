import React, { useEffect, useState } from "react";
import { ArrowUp, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, getFingerprint } from "../lib/api";

const TOOLS = ["Any", "Python", "VBA", "Google Apps Script"];

export default function RequestPage() {
  const [requests, setRequests] = useState([]);
  const [upvoted, setUpvoted] = useState(new Set());
  const [desc, setDesc] = useState("");
  const [tool, setTool] = useState("Any");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const [r1, r2] = await Promise.all([
      api.get("/requests"),
      api.get("/requests/upvoted", { params: { fingerprint: getFingerprint() } }),
    ]);
    setRequests(r1.data);
    setUpvoted(new Set(r2.data.ids));
  };

  useEffect(() => { load().catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!desc.trim()) return toast.error("Describe the problem first.");
    setSubmitting(true);
    try {
      await api.post("/requests", { description: desc, tool_preference: tool, email: email || null });
      setDesc(""); setTool("Any"); setEmail("");
      toast.success("Request submitted. The community can now upvote it.");
      load();
    } catch {
      toast.error("Something broke. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const upvote = async (rid) => {
    try {
      const { data } = await api.post(`/requests/${rid}/upvote`, { fingerprint: getFingerprint() });
      setUpvoted((prev) => {
        const n = new Set(prev);
        if (data.upvoted) n.add(rid); else n.delete(rid);
        return n;
      });
      setRequests((prev) =>
        prev.map((r) => r.id === rid ? { ...r, upvotes: r.upvotes + (data.upvoted ? 1 : -1) } : r)
          .sort((a, b) => b.upvotes - a.upvotes)
      );
    } catch {
      toast.error("Could not register vote.");
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-10 py-12">
      <div className="brut-section-label mb-3">// request a script</div>
      <h1 className="font-display text-5xl md:text-6xl uppercase leading-[1]">
        What's <span className="accent-underline">eating your time?</span>
      </h1>
      <p className="mt-4 text-[#A1A1AA] font-body max-w-2xl">
        Describe a manual task. If enough people upvote it, we build it. Free.
      </p>

      <form onSubmit={submit} className="brut-card p-6 md:p-8 mt-10 space-y-5">
        <div>
          <label className="brut-section-label mb-2 block">// the problem</label>
          <textarea
            rows={5}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="e.g. Every Monday I copy 12 sheets into a master Excel..."
            className="brut-input resize-none"
            data-testid="request-description"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="brut-section-label mb-2 block">// tool preference</label>
            <div className="flex flex-wrap gap-2">
              {TOOLS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTool(t)}
                  data-testid={`tool-${t.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`font-display uppercase text-sm px-4 py-2 border-[3px] border-black ${
                    tool === t ? "bg-[#00BFFF] text-black shadow-[4px_4px_0px_#000]" : "bg-[#1A1A1A] text-[#F5F5F0]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="brut-section-label mb-2 block">// email (optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="brut-input"
              data-testid="request-email"
            />
          </div>
        </div>
        <button type="submit" disabled={submitting} className="brut-btn brut-btn-primary" data-testid="request-submit">
          {submitting ? <Loader2 className="animate-spin" /> : <Send size={16} strokeWidth={3} />} Submit Request
        </button>
      </form>

      <section className="mt-16">
        <div className="brut-section-label mb-3">// community requests</div>
        <h2 className="font-display text-3xl md:text-4xl uppercase mb-6">Most Wanted</h2>
        <div className="space-y-4">
          {requests.length === 0 && (
            <div className="brut-card p-8 text-[#A1A1AA]">No requests yet. Be the first.</div>
          )}
          {requests.map((r) => (
            <div key={r.id} className="brut-card p-5 flex items-start gap-5" data-testid={`request-${r.id}`}>
              <button
                onClick={() => upvote(r.id)}
                className={`flex flex-col items-center justify-center min-w-[60px] py-3 px-2 border-[3px] border-black ${
                  upvoted.has(r.id) ? "bg-[#00BFFF] text-black" : "bg-[#0D0D0D] text-[#F5F5F0]"
                }`}
                data-testid={`upvote-${r.id}`}
              >
                <ArrowUp strokeWidth={3} size={20} />
                <span className="font-mono font-bold mt-1">{r.upvotes}</span>
              </button>
              <div className="flex-1">
                <div className="text-[#F5F5F0] font-body">{r.description}</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="brut-tag">{r.tool_preference}</span>
                  <span className="font-mono text-xs text-[#A1A1AA]">{new Date(r.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
