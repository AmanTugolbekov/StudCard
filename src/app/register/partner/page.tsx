"use client";

import { useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

export default function RegisterPartnerPage() {
  const [form, setForm] = useState({
    companyName: "", taxId: "", contactName: "", contactPhone: "", contactEmail: "", address: "", city: "", category: "",
    email: "", phone: "", password: "", language: "ru", consent: false,
  });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) { setForm((f) => ({ ...f, [k]: v })); }

  function startGoogleRegistration() {
    setError("");
    if (!form.consent) {
      setError("Нужно согласие на обработку персональных данных.");
      return;
    }
    window.location.assign(`/api/auth/google?intent=partner&consent=1&next=${encodeURIComponent("/partner")}`);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/auth/register-partner", { method: "POST", body: JSON.stringify({ ...form, consent: true }) });
      setDone(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Ошибка регистрации"); }
  }

  return (
    <main className="container">
      <Nav />
      <section className="card" style={{ maxWidth: 560, margin: "0 auto" }}>
        <h1>Регистрация бизнес-партнёра</h1>
        {done ? <p className="ok">Готово. Дождитесь подтверждения администратора.</p> : null}
        {error ? <p className="err">{error}</p> : null}
        <form onSubmit={onSubmit}>
          <div className="field"><label>Название компании</label><input value={form.companyName} onChange={(e) => set("companyName", e.target.value)} required /></div>
          <div className="field"><label>ИНН / БИН</label><input value={form.taxId} onChange={(e) => set("taxId", e.target.value)} /></div>
          <div className="field"><label>Контактное лицо</label><input value={form.contactName} onChange={(e) => set("contactName", e.target.value)} /></div>
          <div className="grid grid-2">
            <div className="field"><label>Телефон</label><input value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} /></div>
            <div className="field"><label>Email</label><input type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></div>
          </div>
          <div className="field"><label>Адрес</label><input value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="grid grid-2">
            <div className="field"><label>Город</label><input value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
            <div className="field"><label>Категория</label><input value={form.category} onChange={(e) => set("category", e.target.value)} /></div>
          </div>
          <div className="field"><label>Email для входа</label><input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} required /></div>
          <div className="field"><label>Пароль (мин. 8)</label><input type="password" value={form.password} onChange={(e) => set("password", e.target.value)} required minLength={8} autoComplete="new-password" /></div>
          <div className="field"><label>Язык</label><select value={form.language} onChange={(e) => set("language", e.target.value)}><option value="ru">Русский</option><option value="ky">Кыргызский</option><option value="en">English</option></select></div>
          <div className="field"><label><input type="checkbox" required onChange={(e) => set("consent", e.target.checked)} /> Согласен(а) на обработку персональных данных</label></div>
          <button type="submit">Зарегистрироваться</button>
        </form>
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0" }}>
          <span style={{ height: 1, flex: 1, background: "var(--border)" }} />
          <span className="small muted">или</span>
          <span style={{ height: 1, flex: 1, background: "var(--border)" }} />
        </div>
        <button type="button" className="secondary" style={{ width: "100%" }} onClick={startGoogleRegistration}>Continue with Google</button>
      </section>
    </main>
  );
}
