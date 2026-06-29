import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Plus, Save, Trash2, LogOut, Edit3, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

const EMPTY = {
  title: "",
  description: "",
  category: "Python",
  tags: "",
  code: "",
  readme: "",
  what_it_solves: "",
  is_premium: false,
  price: 99,
  is_published: true,
};

export default function Admin() {
  const { admin, loading, logout } = useAuth();
  const [scripts, setScripts] = useState([]);
  const [editing, setEditing] = useState(null); // id | "new" | null
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await api.get("/admin/scripts");
    setScripts(data);
  };

  useEffect(() => {
    if (admin) load().catch(() => toast.error("Failed to load"));
  }, [admin]);

  if (loading) return <div className="p-10"><Loader2 className="animate-spin" /></div>;
  if (!admin) return <Navigate to="/admin/login" replace />;

  const startNew = () => { setEditing("new"); setForm(EMPTY); };
  const startEdit = (s) => {
    setEditing(s.id);
    setForm({
      title: s.title, description: s.description, category: s.category,
      tags: s.tags.join(", "), code: s.code, readme: s.readme || "",
      what_it_solves: (s.what_it_solves || []).join("\n"),
      is_premium: s.is_premium, price: s.price, is_published: s.is_published,
    });
  };

  const handleFile = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    setForm((f) => ({ ...f, [field]: txt }));
    toast.success(`Loaded ${file.name}`);
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        what_it_solves: form.what_it_solves.split("\n").map((t) => t.trim()).filter(Boolean),
      };
      if (editing === "new") {
        await api.post("/admin/scripts", payload);
        toast.success("Script created.");
      } else {
        await api.put(`/admin/scripts/${editing}`, payload);
        toast.success("Saved.");
      }
      setEditing(null);
      load();
    } catch (e) {
      toast.error("Save failed.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this script?")) return;
    await api.delete(`/admin/scripts/${id}`);
    toast.success("Deleted.");
    load();
  };

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-10">
      <div className="flex items-center justify-between mb-10 flex-wrap gap-4">
        <div>
          <div className="brut-section-label mb-2">// admin panel</div>
          <h1 className="font-display text-4xl md:text-5xl uppercase">Manage Scripts</h1>
          <div className="text-[#A1A1AA] text-sm font-mono mt-2">{admin.email}</div>
        </div>
        <div className="flex gap-3">
          <button onClick={startNew} className="brut-btn brut-btn-primary" data-testid="admin-new">
            <Plus strokeWidth={3} size={16} /> New Script
          </button>
          <button onClick={logout} className="brut-btn" data-testid="admin-logout">
            <LogOut strokeWidth={3} size={16} /> Logout
          </button>
        </div>
      </div>

      {editing && (
        <div className="brut-card p-6 md:p-8 mb-10 space-y-5">
          <div className="font-display text-2xl uppercase">
            {editing === "new" ? "New Script" : "Edit Script"}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="title">
              <input className="brut-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="admin-title" />
            </Field>
            <Field label="category">
              <select className="brut-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} data-testid="admin-category">
                {["Python", "VBA", "Google Apps Script"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Field label="description (1-liner)">
            <input className="brut-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} data-testid="admin-description" />
          </Field>
          <Field label="tags (comma separated)">
            <input className="brut-input" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} data-testid="admin-tags" />
          </Field>
          <Field label="what it solves (one bullet per line)">
            <textarea rows={3} className="brut-input resize-none" value={form.what_it_solves} onChange={(e) => setForm({ ...form, what_it_solves: e.target.value })} data-testid="admin-solves" />
          </Field>

          <Field label="code">
            <div className="flex items-center gap-3 mb-2">
              <label className="brut-btn cursor-pointer text-sm">
                <FileText size={14} strokeWidth={3} /> Upload .py / .vba / .gs
                <input type="file" className="hidden" accept=".py,.txt,.bas,.gs,.js,.vba" onChange={(e) => handleFile(e, "code")} />
              </label>
            </div>
            <textarea rows={10} className="brut-input resize-none font-mono" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} data-testid="admin-code" />
          </Field>

          <Field label="readme / instructions (markdown supported as plain text)">
            <div className="flex items-center gap-3 mb-2">
              <label className="brut-btn cursor-pointer text-sm">
                <FileText size={14} strokeWidth={3} /> Upload README.md
                <input type="file" className="hidden" accept=".md,.txt" onChange={(e) => handleFile(e, "readme")} />
              </label>
            </div>
            <textarea rows={6} className="brut-input resize-none" value={form.readme} onChange={(e) => setForm({ ...form, readme: e.target.value })} data-testid="admin-readme" />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.is_premium} onChange={(e) => setForm({ ...form, is_premium: e.target.checked })} className="w-5 h-5" data-testid="admin-premium" />
              <span className="font-display uppercase text-sm">Premium</span>
            </label>
            <Field label="price (₹)">
              <input type="number" className="brut-input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} data-testid="admin-price" />
            </Field>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} className="w-5 h-5" data-testid="admin-published" />
              <span className="font-display uppercase text-sm">Published</span>
            </label>
          </div>

          <div className="flex gap-3 flex-wrap">
            <button onClick={save} disabled={busy} className="brut-btn brut-btn-primary" data-testid="admin-save">
              {busy ? <Loader2 className="animate-spin" /> : <Save strokeWidth={3} size={16} />} Save & Publish
            </button>
            <button onClick={() => setEditing(null)} className="brut-btn">Cancel</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {scripts.map((s) => (
          <div key={s.id} className="brut-card p-5 flex items-center justify-between gap-4 flex-wrap" data-testid={`admin-row-${s.id}`}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="brut-tag">{s.category}</span>
                {s.is_premium && <span className="brut-tag" style={{ background: "#00BFFF", color: "#000" }}>Premium ₹{s.price}</span>}
                {!s.is_published && <span className="brut-tag" style={{ background: "#fff", color: "#000" }}>Draft</span>}
              </div>
              <div className="font-display text-xl uppercase truncate">{s.title}</div>
              <div className="text-[#A1A1AA] text-sm font-mono">↓ {s.download_count}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => startEdit(s)} className="brut-btn" data-testid={`admin-edit-${s.id}`}>
                <Edit3 size={14} strokeWidth={3} /> Edit
              </button>
              <button onClick={() => remove(s.id)} className="brut-btn" data-testid={`admin-delete-${s.id}`}>
                <Trash2 size={14} strokeWidth={3} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="brut-section-label mb-2 block">// {label}</label>
      {children}
    </div>
  );
}
