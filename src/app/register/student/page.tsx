"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type University = { id: string; name: string };

export default function RegisterStudentPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", universityId: "", faculty: "", course: "", language: "ru", consent: false });
  const [doc, setDoc] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    api<{ universities: University[] }>("/api/universities").then((r) => setUniversities(r.universities)).catch(() => {});
  }, []);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function startGoogleRegistration() {
    setError("");
    if (!form.consent) {
      setError("Нужно согласие на обработку персональных данных.");
      return;
    }
    window.location.assign(`/api/auth/google?intent=student&consent=1&next=${encodeURIComponent("/dashboard")}`);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/auth/register-student", { method: "POST", body: JSON.stringify({ ...form, consent: true }) });
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) });
      if (doc) {
        const fd = new FormData();
        fd.append("document", doc);
        const res = await fetch("/api/student/document", {
          method: "POST",
          body: fd,
          credentials: "include",
          headers: { "x-csrf-token": document.cookie.match(/(?:^|; )sc_csrf=([^;]*)/)?.[1] ?? "" },
        });
        if (!res.ok) throw new Error("Не удалось загрузить документ");
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка регистрации");
    }
  }

  return (
    <main className="container">
      <Nav />
      <section className="card" style={{ maxWidth: 560, margin: "0 auto" }}>
        <h1>Регистрация студента</h1>
        <p className="muted small">Регистрация бесплатно. После подтверждения аккаунта и оплаты подписки карта становится активной.</p>
        {done ? <p className="ok">Готово. Дождитесь подтверждения администратора.</p> : null}
        {error ? <p className="err">{error}</p> : null}
        <form onSubmit={onSubmit}>
          <div className="grid grid-2">
            <div className="field"><label>Имя</label><input value={form.firstName} onChange={(e) => set("firstName", e.target.value)} required /></div>
            <div className="field"><label>Фамилия</label><input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} required /></div>
          </div>
          <div className="field"><label>Email</label><input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} required /></div>
          <div className="field"><label>Телефон (если нет email)</label><input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="field"><label>Пароль (мин. 8)</label><input type="password" value={form.password} onChange={(e) => set("password", e.target.value)} required minLength={8} autoComplete="new-password" /></div>
          <div className="field">
            <label>Университет</label>
            <select value={form.universityId} onChange={(e) => set("universityId", e.target.value)}>
              <option value="">—</option>
              {universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div className="grid grid-2">
            <div className="field"><label>Факультет</label><input value={form.faculty} onChange={(e) => set("faculty", e.target.value)} /></div>
            <div className="field"><label>Курс</label><input value={form.course} onChange={(e) => set("course", e.target.value)} /></div>
          </div>
          <div className="field"><label>Язык</label><select value={form.language} onChange={(e) => set("language", e.target.value)}><option value="ru">Русский</option><option value="ky">Кыргызский</option><option value="en">English</option></select></div>
          <div className="field"><label>Студенческий билет / справка (JPEG, PNG, PDF, до 5 МБ)</label><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setDoc(e.target.files?.[0] ?? null)} /></div>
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
