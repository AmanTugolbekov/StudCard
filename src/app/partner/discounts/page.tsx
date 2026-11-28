"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type Discount = { id: string; title: string; percent: string; active: boolean; description: string | null };

export default function PartnerDiscountsPage() {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [title, setTitle] = useState("");
  const [percent, setPercent] = useState("10");
  const [error, setError] = useState("");

  async function load() { try { const r = await api<{ discounts: Discount[] }>("/api/partner/discounts"); setDiscounts(r.discounts); } catch (e) { setError(e instanceof Error ? e.message : "Ошибка"); } }
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try { await api("/api/partner/discounts", { method: "POST", body: JSON.stringify({ title, percent: Number(percent), active: true }) }); setTitle(""); setPercent("10"); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Ошибка"); }
  }

  return (
    <main className="container">
      <Nav />
      <h1>Скидки</h1>
      {error ? <p className="err">{error}</p> : null}
      <section className="card">
        <form onSubmit={add}>
          <div className="grid grid-2">
            <div className="field"><label>Название</label><input value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
            <div className="field"><label>Процент</label><input type="number" min="0" max="100" step="0.01" value={percent} onChange={(e) => setPercent(e.target.value)} required /></div>
          </div>
          <button type="submit">Добавить скидку</button>
        </form>
      </section>
      <section className="card">
        <table><thead><tr><th>Название</th><th>%</th><th>Активно</th></tr></thead>
          <tbody>{discounts.map((d) => <tr key={d.id}><td>{d.title}</td><td>{d.percent}</td><td>{d.active ? "да" : "нет"}</td></tr>)}</tbody>
        </table>
      </section>
    </main>
  );
}
