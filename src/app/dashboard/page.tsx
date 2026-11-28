"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type CardData = {
  active: boolean;
  subscriptionActive: boolean;
  cardActive: boolean;
  student: { firstName: string | null; lastName: string | null; university: string | null };
  card: { cardPublicId: string; expiresAt: string | null } | null;
  subscription: { status: string; expiresAt: string | null; paymentStatus: string } | null;
  qrDataUrl: string | null;
};

export default function DashboardPage() {
  const [data, setData] = useState<CardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    try { setData(await api<CardData>("/api/card")); } catch (err) { setError(err instanceof Error ? err.message : "Ошибка"); }
  }

  useEffect(() => { load(); }, []);

  async function requestSubscription() {
    setError(""); setLoading(true);
    try { await api("/api/subscription/request", { method: "POST", body: JSON.stringify({}) }); setError("Оплата ожидает подтверждения администратора."); }
    catch (err) { setError(err instanceof Error ? err.message : "Ошибка"); }
    finally { setLoading(false); }
  }

  return (
    <main className="container">
      <Nav />
      <h1>Моя карта</h1>
      {error ? <p className="err">{error}</p> : null}
      {!data ? <p className="muted">Загрузка…</p> : null}
      {data ? (
        <section className="card">
          <p><strong>{[data.student.firstName, data.student.lastName].filter(Boolean).join(" ") || "Студент"}</strong></p>
          <p className="muted small">{data.student.university ?? ""}</p>
          <p>ID карты: <code>{data.card?.cardPublicId ?? "—"}</code></p>
          <p>Статус: <span className={`badge ${data.active ? "ok" : "err"}`}>{data.active ? "Активно" : "Не активно"}</span></p>
          <p className="small muted">Подписка до: {data.subscription?.expiresAt ? new Date(data.subscription.expiresAt).toLocaleDateString("ru-RU") : "—"}</p>
          {data.qrDataUrl ? (
            <div className="qr-wrap">
              <img className="qr-img" src={data.qrDataUrl} alt="QR карты" />
              <p className="small muted">QR проверяется в реальном времени на сервере. Статичный скриншот не подтверждает подписку.</p>
            </div>
          ) : (
            <div>
              <p className="muted">QR появится после подтверждения студента и активной подписки.</p>
              <button onClick={requestSubscription} disabled={loading}>Оформить подписку / продлить</button>
            </div>
          )}
        </section>
      ) : null}
    </main>
  );
}
