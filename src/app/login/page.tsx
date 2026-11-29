"use client";

import { useState } from "react";
import Link from "next/link";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api<{ role: string }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      setDone(true);
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка входа");
    }
  }

  return (
    <main className="container">
      <Nav />
      <section className="card" style={{ maxWidth: 420, margin: "0 auto" }}>
        <h1>Войти</h1>
        {done ? <p className="ok">Вход выполнен.</p> : null}
        {error ? <p className="err">{error}</p> : null}
        <form onSubmit={onSubmit}>
          <div className="field">
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div className="field">
            <label>Пароль</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </div>
          <button type="submit">Войти</button>
        </form>
        <p className="small muted" style={{ marginTop: 12 }}>
          <Link href="/register/student">Регистрация студента</Link> · <Link href="/register/partner">Регистрация партнёра</Link>
        </p>
      </section>
    </main>
  );
}
