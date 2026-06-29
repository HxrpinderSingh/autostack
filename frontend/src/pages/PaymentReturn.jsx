import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../lib/api";

export default function PaymentReturn() {
  const [params] = useSearchParams();
  const sid = params.get("session_id");
  const scriptId = params.get("script_id");
  const navigate = useNavigate();
  const [status, setStatus] = useState("polling");

  useEffect(() => {
    if (!sid) { setStatus("error"); return; }
    let attempts = 0;
    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      try {
        const { data } = await api.get(`/payments/status/${sid}`);
        if (data.payment_status === "paid") { setStatus("paid"); return; }
        if (data.status === "expired") { setStatus("expired"); return; }
      } catch {}
      attempts += 1;
      if (attempts >= 10) { setStatus("timeout"); return; }
      setTimeout(poll, 2000);
    };
    poll();
    return () => { cancelled = true; };
  }, [sid]);

  return (
    <div className="min-h-[calc(100vh-72px)] grid place-items-center px-5 py-16">
      <div className="brut-card p-10 text-center max-w-md w-full">
        {status === "polling" && (
          <>
            <Loader2 className="animate-spin mx-auto text-[#00BFFF]" strokeWidth={3} size={48} />
            <div className="font-display text-2xl uppercase mt-5">Confirming Payment...</div>
            <div className="text-[#A1A1AA] mt-2 text-sm">Hang tight — Stripe is responding.</div>
          </>
        )}
        {status === "paid" && (
          <>
            <CheckCircle2 className="mx-auto text-[#00BFFF]" strokeWidth={3} size={48} />
            <div className="font-display text-3xl uppercase mt-5">Unlocked.</div>
            <div className="text-[#A1A1AA] mt-2 text-sm">Your premium script is ready.</div>
            <button onClick={() => navigate(`/script/${scriptId}`)} className="brut-btn brut-btn-primary mt-6 w-full justify-center" data-testid="payment-success-go">
              Open Script
            </button>
          </>
        )}
        {(status === "expired" || status === "timeout" || status === "error") && (
          <>
            <XCircle className="mx-auto text-red-400" strokeWidth={3} size={48} />
            <div className="font-display text-2xl uppercase mt-5">Payment Issue</div>
            <div className="text-[#A1A1AA] mt-2 text-sm">We couldn't confirm your payment. Try again.</div>
            <button onClick={() => navigate(`/script/${scriptId}`)} className="brut-btn mt-6 w-full justify-center">
              Back to Script
            </button>
          </>
        )}
      </div>
    </div>
  );
}
