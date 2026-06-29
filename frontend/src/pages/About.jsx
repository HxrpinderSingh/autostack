import React from "react";

export default function About() {
  return (
    <div className="max-w-[900px] mx-auto px-5 md:px-10 py-16">
      <div className="brut-section-label mb-3">// about</div>
      <h1 className="font-display text-5xl md:text-6xl uppercase leading-[1]">
        Built for people <span className="accent-underline">who'd rather not.</span>
      </h1>
      <div className="brut-card p-8 mt-10 space-y-4 text-[#F5F5F0] font-body leading-relaxed">
        <p>
          AutoStack is a small, opinionated library of scripts that solve the boring parts of corporate work —
          spreadsheets you re-build every Monday, inboxes that need triage, reports that copy themselves
          half-correctly.
        </p>
        <p>
          Every script is human-written, dropped into a copy-paste-ready file, and tested on real data.
          No SaaS lock-in. No 20-step onboarding. Just <span className="text-[#00BFFF] font-mono">copy. paste. done.</span>
        </p>
        <p>
          Got a problem worth automating? <span className="text-[#00BFFF]">Request a script</span> and the community votes it up.
        </p>
      </div>
    </div>
  );
}
