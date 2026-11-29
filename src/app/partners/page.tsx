"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { api } from "@/lib/client";

type Partner = { id: string; company_name: string; city: string | null; category: string | null };
type Product = { id: string; partner_id: string; name: string; description: string | null; price: string; currency: string; category: string | null };
type Discount = { id: string; partner_id: string; product_id: string | null; title: string; percent: string; description: string | null; terms: string | null };

export default function PartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);

  useEffect(() => {
    api<{ partners: Partner[]; products: Product[]; discounts: Discount[] }>("/api/partners")
      .then((r) => { setPartners(r.partners); setProducts(r.products); setDiscounts(r.discounts); })
      .catch(() => {});
  }, []);

  return (
    <main className="container">
      <Nav />
      <h1>Партнёры</h1>
      <p className="muted small">Demo-данные для показа; не реальные предложения партнёров. Нужно подтверждать скидки с компанией.</p>
      {partners.length === 0 ? <p className="muted">Пока нет подтверждённых партнёров.</p> : null}
      <div className="grid">
        {partners.map((p) => (
          <section key={p.id} className="card">
            <h2>{p.company_name}</h2>
            <p className="muted small">{[p.city, p.category].filter(Boolean).join(" · ")}</p>

            <h3 style={{ fontSize: "1rem", margin: "14px 0 6px" }}>Продукты</h3>
            <ul>
              {products.filter((pr) => pr.partner_id === p.id).map((pr) => (
                <li key={pr.id}>
                  <strong>{pr.name}</strong> — {pr.price} {pr.currency}
                  {pr.category ? <span className="muted small"> · {pr.category}</span> : null}
                  {pr.description ? <span className="muted small"> · {pr.description}</span> : null}
                </li>
              ))}
            </ul>

            <h3 style={{ fontSize: "1rem", margin: "14px 0 6px" }}>Скидки</h3>
            <ul>
              {discounts.filter((d) => d.partner_id === p.id).map((d) => (
                <li key={d.id}>
                  <strong>{d.percent}%</strong> — {d.title}
                  {d.description ? `: ${d.description}` : ""}
                  {d.terms ? <span className="muted small"> · {d.terms}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
