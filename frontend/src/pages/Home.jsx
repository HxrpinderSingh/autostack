import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Zap } from "lucide-react";
import { api } from "../lib/api";
import ScriptCard from "../components/ScriptCard";

export default function Home() {
  const [stats, setStats] = useState({ total_scripts: 0, categories: 0, requests: 0 });
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    api.get("/scripts/stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/scripts").then((r) => setFeatured(r.data.slice(0, 6))).catch(() => {});
  }, []);

  const hotIds = new Set(
    [...featured].sort((a, b) => b.download_count - a.download_count).slice(0, 2).map((s) => s.id)
  );

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 pb-24">
      {/* Hero */}
      <section className="pt-16 md:pt-24 pb-20 grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8">
          <div className="brut-section-label mb-6" data-testid="hero-label">// READY-TO-RUN AUTOMATION</div>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl uppercase leading-[0.95]">
            Automate the<br />
            <span className="accent-underline">boring stuff.</span>
          </h1>
          <p className="mt-8 max-w-2xl text-lg text-[#A1A1AA] font-body">
            Copy-paste-ready scripts for Python, VBA &amp; Google Apps Script.
            Built for ops teams who are sick of doing it manually.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link to="/library" className="brut-btn brut-btn-primary" data-testid="hero-browse">
              Browse Scripts <ArrowRight size={18} strokeWidth={3} />
            </Link>
            <Link to="/request" className="brut-btn brut-btn-outline" data-testid="hero-request">
              Request a Script
            </Link>
          </div>
        </div>
        <div className="hidden lg:flex col-span-4 items-end justify-end">
          <div className="brut-card p-8 w-full">
            <div className="font-mono text-xs text-[#00BFFF] uppercase tracking-widest mb-3">// terminal</div>
            <pre className="font-mono text-sm leading-relaxed text-[#F5F5F0] whitespace-pre-wrap">
{`$ python clean.py leads.csv
> removing 3,412 duplicates...
> normalizing 18,221 emails...
> done in 1.2s
$ _`}
            </pre>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-24">
        <StatBox label="Total Scripts" value={stats.total_scripts} testId="stat-scripts" />
        <StatBox label="Categories" value={stats.categories} testId="stat-categories" />
        <StatBox label="Community Requests" value={stats.requests} testId="stat-requests" />
      </section>

      {/* Featured */}
      <section>
        <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
          <div>
            <div className="brut-section-label mb-3">// trending now</div>
            <h2 className="font-display text-4xl md:text-5xl uppercase">Featured Scripts</h2>
          </div>
          <Link to="/library" className="brut-btn" data-testid="featured-view-all">
            View All <ArrowRight size={16} strokeWidth={3} />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featured.map((s) => (
            <ScriptCard key={s.id} script={s} hot={hotIds.has(s.id)} />
          ))}
        </div>
      </section>

      {/* CTA strip */}
      <section className="mt-24">
        <div className="brut-card p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="brut-section-label mb-2">// your ops team will thank you</div>
            <h3 className="font-display text-3xl md:text-4xl uppercase">
              Need something custom? <span className="text-[#00BFFF]">Just ask.</span>
            </h3>
          </div>
          <Link to="/request" className="brut-btn brut-btn-primary" data-testid="cta-request">
            <Zap size={18} strokeWidth={3} /> Request a Script
          </Link>
        </div>
      </section>
    </div>
  );
}

function StatBox({ label, value, testId }) {
  return (
    <div className="brut-card p-8" data-testid={testId}>
      <div className="brut-section-label mb-2">// {label}</div>
      <div className="font-display text-6xl md:text-7xl text-[#00BFFF] leading-none">{String(value).padStart(2, "0")}</div>
    </div>
  );
}
