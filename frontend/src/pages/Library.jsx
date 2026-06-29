import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { api } from "../lib/api";
import ScriptCard from "../components/ScriptCard";

const CATEGORIES = ["All", "Python", "VBA", "Google Apps Script"];
const PRICE = ["All", "Free", "Premium"];

export default function Library() {
  const [params, setParams] = useSearchParams();
  const [scripts, setScripts] = useState([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [price, setPrice] = useState(params.get("filter") === "premium" ? "Premium" : "All");
  const [activeTag, setActiveTag] = useState(null);

  useEffect(() => {
    api.get("/scripts").then((r) => setScripts(r.data)).catch(() => {});
  }, []);

  const allTags = useMemo(() => {
    const s = new Set();
    scripts.forEach((x) => x.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [scripts]);

  const filtered = useMemo(() => {
    return scripts.filter((s) => {
      if (category !== "All" && s.category !== category) return false;
      if (price === "Free" && s.is_premium) return false;
      if (price === "Premium" && !s.is_premium) return false;
      if (activeTag && !s.tags.includes(activeTag)) return false;
      if (q) {
        const needle = q.toLowerCase();
        const haystack = (s.title + " " + s.description + " " + s.tags.join(" ")).toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [scripts, q, category, price, activeTag]);

  const hotIds = useMemo(
    () => new Set([...scripts].sort((a, b) => b.download_count - a.download_count).slice(0, 3).map((x) => x.id)),
    [scripts]
  );

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-12">
      <div className="mb-10">
        <div className="brut-section-label mb-3">// the library</div>
        <h1 className="font-display text-5xl md:text-6xl uppercase">Script <span className="text-[#00BFFF]">Library</span></h1>
        <p className="mt-3 text-[#A1A1AA] font-body max-w-2xl">Stop doing it manually. Pick a script, copy, run.</p>
      </div>

      {/* Search */}
      <div className="relative mb-10">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#00BFFF]" strokeWidth={3} size={20} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="search scripts, tags, descriptions..."
          className="brut-input pl-12"
          data-testid="library-search"
        />
      </div>

      <div className="grid grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="col-span-12 lg:col-span-3 space-y-8">
          <FilterGroup label="Category" options={CATEGORIES} value={category} onChange={setCategory} testIdPrefix="filter-cat" />
          <FilterGroup label="Price" options={PRICE} value={price} onChange={setPrice} testIdPrefix="filter-price" />

          {allTags.length > 0 && (
            <div>
              <div className="brut-section-label mb-3">// Tags</div>
              <div className="flex flex-wrap gap-2">
                {allTags.map((t) => (
                  <button
                    key={t}
                    className="brut-tag cursor-pointer"
                    style={activeTag === t ? { background: "#00BFFF", color: "#000" } : {}}
                    onClick={() => setActiveTag(activeTag === t ? null : t)}
                    data-testid={`filter-tag-${t}`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
              {activeTag && (
                <button
                  onClick={() => setActiveTag(null)}
                  className="mt-3 font-mono text-xs uppercase flex items-center gap-1 text-[#00BFFF]"
                  data-testid="filter-tag-clear"
                >
                  <X size={12} strokeWidth={3} /> clear tag
                </button>
              )}
            </div>
          )}
        </aside>

        {/* Grid */}
        <main className="col-span-12 lg:col-span-9">
          <div className="font-mono text-xs uppercase text-[#A1A1AA] mb-4" data-testid="library-count">
            {filtered.length} script{filtered.length === 1 ? "" : "s"} found
          </div>
          {filtered.length === 0 ? (
            <div className="brut-card p-12 text-center">
              <div className="font-display text-2xl uppercase mb-2">Nothing matches.</div>
              <div className="text-[#A1A1AA]">Try clearing some filters.</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filtered.map((s) => (
                <ScriptCard key={s.id} script={s} hot={hotIds.has(s.id)} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function FilterGroup({ label, options, value, onChange, testIdPrefix }) {
  return (
    <div>
      <div className="brut-section-label mb-3">// {label}</div>
      <div className="flex flex-col gap-2">
        {options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            data-testid={`${testIdPrefix}-${o.toLowerCase().replace(/\s+/g, "-")}`}
            className={`text-left font-display uppercase text-sm px-3 py-2 border-[3px] border-black ${
              value === o ? "bg-[#00BFFF] text-black shadow-[4px_4px_0px_#000]" : "bg-[#1A1A1A] text-[#F5F5F0] hover:bg-[#000]"
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
