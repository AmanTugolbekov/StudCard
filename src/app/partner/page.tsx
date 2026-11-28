"use client";

import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import Scanner from "@/components/Scanner";
import { api } from "@/lib/client";

type Discount = { id: string; title: string; percent: string };
type ScanResult = { ok: boolean; active: boolean; qrVerified: boolean; cardPublicId: string; discounts?: Discount[]; reason?: string };

export default function PartnerPage() {
  const [qrToken, setQrToken] = useState("");
  const [cardPublicId, setCardPublicId] = useState("");
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [discountId, setDiscountId] = useState("");
  const [originalAmount, setOriginalAmount] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    api<{ discounts: Discount[] }>("/api/partner/discounts").then((r) => setDiscounts(r.discounts)).catch(() => {});
  }, []);

  async function doScan(token?: string) {
    setError(""); setDone("");
    const body = token ? { qrToken: token } : cardPublicId ? { cardPublicId } : {};
    try {
      const res = await api<ScanResult>("/api/partner/scan", { method: "POST", body: JSON.stringify(body) });
      setScan(res);
      if (token) setQrToken(token);
      if (res.ok) setDiscounts(res.discounts ?? discounts);
    } catch (err) { setError(err instanceof Error ? err.message : "Ошибка сканирования"); }
  }

  async function confirmPurchase() {
    setError(""); setDone("");
    if (!qrToken) { setError("Нужен подписанный QR-токен."); return; }
    const amount = Number(originalAmount);
    if (!Number.isFinite(amount) || amount < 0) { setError("Введите сумму."); return; }
    const idempotencyKey = `scan-${scan?.cardPublicId ?? ""}-${amount}-${discountId}-${Date.now()}`;
    try {
      const res = await api<{ duplicate?: boolean; purchase?: { finalAmount: number; commissionAmount: number } }>("/api/partner/purchases", {
        method: "POST",
        body: JSON.stringify({ qrToken, originalAmount: amount, discountId: discountId || undefined, idempotencyKey, currency: "RUB" }),
      });
      setDone(res.duplicate ? "Транзакция уже существует (защита от повтора)." : `Покупка подтверждена. Итого: ${res.purchase?.finalAmount ?? ""}, комиссия: ${res.purchase?.commissionAmount ?? ""}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Ошибка подтверждения покупки"); }
  }

  return (
    <main className="container">
      <Nav />
      <h1>Кабинет партнёра</h1>
      <section className="card">
        <h2>Проверить карту</h2>
        <Scanner onScan={(t) => doScan(t)} />
        <div className="field" style={{ marginTop: 12 }}>
          <label>Или ввести ID карты вручную (проверка без QR-подписи)</label>
          <input value={cardPublicId} onChange={(e) => setCardPublicId(e.target.value)} placeholder="sc-..." />
        </div>
        <button type="button" className="secondary" onClick={() => doScan()}>Проверить</button>
        {scan ? <p className={scan.ok ? "ok" : "err"}>{scan.ok ? "Карта активна" : `Не активна: ${scan.reason ?? scan.active ? "" : "нет"}`}</p> : null}
      </section>

      {scan?.ok ? (
        <section className="card">
          <h2>Подтвердить покупку</h2>
          {error ? <p className="err">{error}</p> : null}
          {done ? <p className="ok">{done}</p> : null}
          <div className="field"><label>Сумма покупки</label><input type="number" min="0" step="0.01" value={originalAmount} onChange={(e) => setOriginalAmount(e.target.value)} /></div>
          <div className="field">
            <label>Скидка</label>
            <select value={discountId} onChange={(e) => setDiscountId(e.target.value)}>
              <option value="">Без скидки</option>
              {discounts.map((d) => <option key={d.id} value={d.id}>{d.title} — {d.percent}%</option>)}
            </select>
          </div>
          <button type="button" onClick={confirmPurchase} disabled={!qrToken}>Подтвердить покупку</button>
          {!qrToken ? <p className="small muted">Для подтверждения покупки нужен подписанный QR-токен (камера), не только ручной ID.</p> : null}
        </section>
      ) : null}

      <section className="card">
        <h2>Скидки</h2>
        <p className="muted small">Добавление/редактирование скидок доступно через API <code>/api/partner/discounts</code>. Минимальный UI для MVP не перегружаем.</p>
      </section>
    </main>
  );
}
