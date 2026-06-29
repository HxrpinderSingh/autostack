import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Terminal } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";

function fmtError(detail) {
  if (!detail) return "Login failed";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => e?.msg || "").filter(Boolean).join(" ");
  return String(detail);
}

export default function AdminLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      toast.success("Welcome back, admin.");
      navigate("/admin");
    } catch (err) {
      toast.error(fmtError(err?.response?.data?.detail));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] grid place-items-center px-5">
      <form onSubmit={submit} className="brut-card p-8 w-full max-w-md space-y-5">
        <div className="flex items-center gap-2 mb-2">
          <Terminal className="text-[#00BFFF]" strokeWidth={3} />
          <div className="font-display text-2xl uppercase">Admin Login</div>
        </div>
        <div>
          <label className="brut-section-label mb-2 block">// email</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            required
            className="brut-input"
            data-testid="admin-login-email"
          />
        </div>
        <div>
          <label className="brut-section-label mb-2 block">// password</label>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
            className="brut-input"
            data-testid="admin-login-password"
          />
        </div>
        <button type="submit" disabled={busy} className="brut-btn brut-btn-primary w-full justify-center" data-testid="admin-login-submit">
          {busy ? <Loader2 className="animate-spin" /> : "Sign In"}
        </button>
      </form>
    </div>
  );
}
