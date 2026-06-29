import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";

import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Library from "./pages/Library";
import ScriptDetail from "./pages/ScriptDetail";
import RequestPage from "./pages/RequestPage";
import About from "./pages/About";
import AdminLogin from "./pages/AdminLogin";
import Admin from "./pages/Admin";
import PaymentReturn from "./pages/PaymentReturn";
import { AuthProvider } from "./contexts/AuthContext";

function Layout({ children }) {
  return (
    <>
      <Navbar />
      {children}
      <footer className="border-t-[3px] border-black mt-20 py-10 px-5 md:px-10">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xl text-[#00BFFF]">&gt;</span>
            <span className="font-mono font-bold">AutoStack</span>
            <span className="font-mono text-xs text-[#A1A1AA] ml-3">// copy. paste. done.</span>
          </div>
          <div className="font-mono text-xs text-[#A1A1AA]">© 2026 AutoStack — built for ops people.</div>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#1A1A1A",
                color: "#F5F5F0",
                border: "3px solid #000",
                borderRadius: 0,
                boxShadow: "4px 4px 0px #00BFFF",
                fontFamily: "Space Mono, monospace",
              },
            }}
          />
          <Routes>
            <Route path="/" element={<Layout><Home /></Layout>} />
            <Route path="/library" element={<Layout><Library /></Layout>} />
            <Route path="/script/:id" element={<Layout><ScriptDetail /></Layout>} />
            <Route path="/request" element={<Layout><RequestPage /></Layout>} />
            <Route path="/about" element={<Layout><About /></Layout>} />
            <Route path="/payment/return" element={<Layout><PaymentReturn /></Layout>} />
            <Route path="/admin/login" element={<Layout><AdminLogin /></Layout>} />
            <Route path="/admin" element={<Layout><Admin /></Layout>} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}
