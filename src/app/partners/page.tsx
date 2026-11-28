"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type Partner = { id: string; company_name: string; city: string | null; category: string | null };
type Discount = { id: string; partner_id: string; title: string; percent: string; description: string | null };

export default function PartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);

  useEffect(() => {
    api<{ partners: Partner[]; discounts: Discount[] }>("/api/partners").then((r) => { setPartners(r.partners); setDiscounts(r.discounts); }).catch(() => {});
  }, []);

  return (
    <main className="container">
      <Nav />
      <h1>Партнёры</h1>
      {partners.length === 0 ? <p className="muted">Пока нет подтверждённых партнёров.</p> : null}
      <div className="grid">
        {partners.map((p) => (
          <section key={p.id} className="card">
            <h2>{p.company_name}</h2>
            <p className="muted small">{[p.city, p.category].filter(Boolean).join(" · ")}</p>
            <ul>
              {discounts.filter((d) => d.partner_id === p.id).map((d) => (
                <li key={d.id}><strong>{d.percent}%</strong> — {d.title}{d.description ? `: ${d.description}` : ""}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
