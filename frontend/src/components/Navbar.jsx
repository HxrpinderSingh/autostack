import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";

const links = [
  { to: "/library", label: "Library" },
  { to: "/request", label: "Request" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header
      className="sticky top-0 z-50 bg-[#0D0D0D]"
      style={{ borderBottom: "3px solid #000" }}
      data-testid="navbar"
    >
      <div className="max-w-[1400px] mx-auto px-5 md:px-10 h-[72px] flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2" data-testid="navbar-logo">
          <span className="font-mono text-2xl font-bold text-[#00BFFF] leading-none">&gt;</span>
          <span className="font-mono text-2xl font-bold tracking-tight">AutoStack</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              data-testid={`nav-link-${l.label.toLowerCase()}`}
              className={({ isActive }) =>
                `font-display uppercase text-sm tracking-wider transition-none ${
                  isActive ? "text-[#00BFFF] underline decoration-[3px] underline-offset-8" : "text-[#F5F5F0] hover:text-[#00BFFF]"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <button
            className="brut-btn brut-btn-outline"
            onClick={() => navigate("/library?filter=premium")}
            data-testid="navbar-go-premium"
          >
            Go Premium
          </button>
        </div>

        <button
          className="md:hidden p-2 border-[3px] border-black bg-[#1A1A1A]"
          onClick={() => setOpen(true)}
          data-testid="navbar-mobile-open"
          aria-label="Open menu"
        >
          <Menu strokeWidth={3} />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] bg-[#0D0D0D] flex flex-col" data-testid="mobile-nav-overlay">
          <div className="flex items-center justify-between p-5" style={{ borderBottom: "3px solid #000" }}>
            <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2">
              <span className="font-mono text-2xl font-bold text-[#00BFFF]">&gt;</span>
              <span className="font-mono text-2xl font-bold">AutoStack</span>
            </Link>
            <button
              onClick={() => setOpen(false)}
              className="p-2 border-[3px] border-black bg-[#1A1A1A]"
              data-testid="navbar-mobile-close"
              aria-label="Close menu"
            >
              <X strokeWidth={3} />
            </button>
          </div>
          <div className="flex-1 flex flex-col items-start justify-start gap-8 p-8">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="font-display text-5xl uppercase hover:text-[#00BFFF]"
                data-testid={`nav-mobile-${l.label.toLowerCase()}`}
              >
                {l.label}
              </NavLink>
            ))}
            <button
              className="brut-btn brut-btn-outline mt-6 text-2xl px-8 py-4"
              onClick={() => { setOpen(false); navigate("/library?filter=premium"); }}
              data-testid="navbar-mobile-go-premium"
            >
              Go Premium
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
