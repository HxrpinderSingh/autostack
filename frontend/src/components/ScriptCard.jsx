import React from "react";
import { Link } from "react-router-dom";
import { Download, Lock, ArrowRight, Flame, Sparkles } from "lucide-react";

function isNew(iso) {
  const days = (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24);
  return days <= 7;
}

export default function ScriptCard({ script, hot = false }) {
  const newish = isNew(script.created_at);
  return (
    <Link
      to={`/script/${script.id}`}
      className="brut-card p-6 flex flex-col gap-4 hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[8px_8px_0px_#00BFFF] transition-transform"
      data-testid={`script-card-${script.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="brut-tag" data-testid={`script-category-${script.id}`}>{script.category}</span>
          {newish && (
            <span className="brut-tag" style={{ background: "#00BFFF", color: "#000", borderColor: "#000" }}>
              <Sparkles size={12} strokeWidth={3} className="mr-1" /> NEW
            </span>
          )}
          {hot && (
            <span className="brut-tag" style={{ background: "#fff", color: "#000", borderColor: "#000" }}>
              <Flame size={12} strokeWidth={3} className="mr-1" /> HOT
            </span>
          )}
        </div>
        {script.is_premium ? (
          <span className="brut-tag" style={{ background: "#00BFFF", color: "#000", borderColor: "#000" }}>
            <Lock size={11} strokeWidth={3} className="mr-1" /> Premium
          </span>
        ) : (
          <span className="brut-tag">Free</span>
        )}
      </div>

      <h3 className="font-display text-2xl uppercase leading-tight">{script.title}</h3>
      <p className="text-[#A1A1AA] text-sm font-body line-clamp-3">{script.description}</p>

      <div className="flex flex-wrap gap-2 mt-1">
        {script.tags.slice(0, 4).map((t) => (
          <span key={t} className="brut-tag">#{t}</span>
        ))}
      </div>

      <div className="flex items-center justify-between mt-2" style={{ borderTop: "3px solid #000", paddingTop: 12 }}>
        <span className="font-mono text-xs flex items-center gap-1 text-[#A1A1AA]">
          <Download size={14} strokeWidth={3} /> {script.download_count}
        </span>
        <span className="font-display uppercase text-sm text-[#00BFFF] flex items-center gap-1">
          View Script <ArrowRight size={16} strokeWidth={3} />
        </span>
      </div>
    </Link>
  );
}
