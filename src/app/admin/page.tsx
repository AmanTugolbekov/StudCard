"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type Stats = { students: number; verified_students: number; active_partners: number; active_subscriptions: number; purchases: number; total_final_amount: string; total_commission: string };

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ stats: Stats }>("/api/admin/stats").then((r) => setStats(r.stats)).catch((e) => setError(e instanceof Error ? e.message : "Ошибка"));
  }, []);

  return (
    <main className="container">
      <Nav />
      <h1>Администратор</h1>
      {error ? <p className="err">{error}</p> : null}
      {!stats ? <p className="muted">Загрузка…</p> : (
        <section className="grid grid-2">
          <div className="card"><h2>Студенты</h2><p>{stats.students}</p><p className="muted small">подтверждено: {stats.verified_students}</p></div>
          <div className="card"><h2>Партнёры</h2><p>{stats.active_partners}</p><p className="muted small">активных</p></div>
          <div className="card"><h2>Подписки</h2><p>{stats.active_subscriptions}</p><p className="muted small">активных</p></div>
          <div className="card"><h2>Покупки</h2><p>{stats.purchases}</p><p className="muted small">сумма: {stats.total_final_amount}; комиссия: {stats.total_commission}</p></div>
        </section>
      )}
      <p className="small muted" style={{ marginTop: 12 }}>
        API: <code>/api/admin/students</code>, <code>/api/admin/partners</code>, <code>/api/admin/subscriptions</code>, <code>/api/admin/transactions</code>, <code>/api/admin/settings</code>. Подтверждение студента: <code>POST /api/admin/students/:id/verify</code>. Подтверждение партнёра: <code>POST /api/admin/partners/:id/verify</code>. Оплата подписки: <code>POST /api/admin/subscriptions/:id/confirm-payment</code>.
      </p>
    </main>
  );
}
