import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Download, Lock, ArrowLeft, Coffee, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { api, getFingerprint } from "../lib/api";

export default function ScriptDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [script, setScript] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [unlocked, setUnlocked] = useState(false);
  const [checkout, setCheckout] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get(`/scripts/${id}`);
        if (!active) return;
        setScript(data);
        const sim = await api.get(`/scripts?category=${encodeURIComponent(data.category)}`);
        setSimilar(sim.data.filter((s) => s.id !== id).slice(0, 4));
        if (data.is_premium) {
          const acc = await api.get(`/scripts/${id}/access`, { params: { fingerprint: getFingerprint() } });
          setUnlocked(acc.data.unlocked);
        } else {
          setUnlocked(true);
        }
      } catch {
        toast.error("Script not found");
      }
    })();
    return () => { active = false; };
  }, [id]);

  const download = async () => {
    if (!script) return;
    if (script.is_premium && !unlocked) return;
    await api.post(`/scripts/${id}/download`).catch(() => {});
    const blob = new Blob([script.code], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const ext = script.category === "Python" ? "py" : script.category === "VBA" ? "bas" : "gs";
    a.download = `${script.title.toLowerCase().replace(/\s+/g, "_")}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded — happy automating.");
    setScript({ ...script, download_count: script.download_count + 1 });
  };

  const startCheckout = async () => {
    setCheckout(true);
    try {
      const { data } = await api.post("/payments/checkout", {
        script_id: id,
        fingerprint: getFingerprint(),
        origin_url: window.location.origin,
      });
      window.location.href = data.url;
    } catch (e) {
      toast.error("Payment init failed");
      setCheckout(false);
    }
  };

  if (!script) {
    return (
      <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-24 text-center">
        <Loader2 className="animate-spin mx-auto" strokeWidth={3} />
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-10">
      <button onClick={() => navigate(-1)} className="brut-btn mb-8" data-testid="detail-back">
        <ArrowLeft size={16} strokeWidth={3} /> Back
      </button>

      <div className="grid grid-cols-12 gap-8">
        <main className="col-span-12 lg:col-span-8 space-y-8">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <span className="brut-tag">{script.category}</span>
              {script.is_premium ? (
                <span className="brut-tag" style={{ background: "#00BFFF", color: "#000" }}>
                  <Lock size={11} strokeWidth={3} className="mr-1" /> Premium ₹{script.price}
                </span>
              ) : (
                <span className="brut-tag">Free</span>
              )}
              <span className="brut-tag" style={{ background: "#fff", color: "#000" }}>
                <Download size={11} strokeWidth={3} className="mr-1" /> {script.download_count}
              </span>
            </div>
            <h1 className="font-display text-4xl md:text-6xl uppercase leading-[1]" data-testid="detail-title">
              {script.title}
            </h1>
            <p className="mt-6 text-lg text-[#A1A1AA] font-body">{script.description}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              {script.tags.map((t) => <span key={t} className="brut-tag">#{t}</span>)}
            </div>
          </div>

          {script.what_it_solves?.length > 0 && (
            <section className="brut-card p-8">
              <div className="brut-section-label mb-4">// what this solves</div>
              <ul className="space-y-3">
                {script.what_it_solves.map((b, i) => (
                  <li key={i} className="flex gap-3 font-body text-[#F5F5F0]">
                    <CheckCircle2 className="text-[#00BFFF] shrink-0 mt-1" size={20} strokeWidth={3} /> {b}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="brut-section-label">// code preview</div>
              <span className="font-mono text-xs text-[#A1A1AA] uppercase">{script.category}</span>
            </div>
            <div className="relative">
              <pre className={`code-block scroll-thin ${script.is_premium && !unlocked ? "blur-locked" : ""}`} data-testid="detail-code">
{script.code}
              </pre>
              {script.is_premium && !unlocked && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="brut-card-accent p-8 text-center max-w-md">
                    <Lock className="text-[#00BFFF] mx-auto mb-3" strokeWidth={3} size={32} />
                    <div className="font-display text-2xl uppercase mb-2">Premium Script</div>
                    <div className="text-[#A1A1AA] mb-5 text-sm">Unlock the full source + README + sample data.</div>
                    <button
                      onClick={startCheckout}
                      disabled={checkout}
                      className="brut-btn brut-btn-primary w-full justify-center"
                      data-testid="detail-unlock"
                    >
                      {checkout ? <Loader2 className="animate-spin" /> : <>Unlock for ₹{script.price}</>}
                    </button>
                    <a
                      href="https://buymeacoffee.com"
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-2 font-mono text-xs uppercase text-[#00BFFF]"
                    >
                      <Coffee size={14} strokeWidth={3} /> or buy me a coffee
                    </a>
                  </div>
                </div>
              )}
            </div>
          </section>

          {script.readme && (
            <section className="brut-card p-8">
              <div className="brut-section-label mb-4">// readme / instructions</div>
              <div className="font-body whitespace-pre-wrap text-[#F5F5F0] leading-relaxed">{script.readme}</div>
            </section>
          )}

          {(!script.is_premium || unlocked) && (
            <button onClick={download} className="brut-btn brut-btn-primary w-full justify-center text-lg py-4" data-testid="detail-download">
              <Download strokeWidth={3} /> Download {script.is_premium ? "Script" : "ZIP"}
            </button>
          )}
        </main>

        <aside className="col-span-12 lg:col-span-4">
          <div className="brut-section-label mb-4">// similar scripts</div>
          <div className="space-y-4">
            {similar.length === 0 && <div className="text-[#A1A1AA] text-sm">No similar scripts yet.</div>}
            {similar.map((s) => (
              <Link key={s.id} to={`/script/${s.id}`} className="brut-card p-5 block hover:shadow-[6px_6px_0px_#00BFFF]" data-testid={`similar-${s.id}`}>
                <div className="font-display uppercase text-lg leading-tight">{s.title}</div>
                <div className="text-xs text-[#A1A1AA] mt-1 line-clamp-2">{s.description}</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="brut-tag">{s.category}</span>
                  <span className="font-mono text-xs text-[#A1A1AA]">↓ {s.download_count}</span>
                </div>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
