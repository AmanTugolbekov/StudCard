import Link from "next/link";
import Nav from "@/components/Nav";

export default function Home() {
  return (
    <main className="container">
      <Nav />
      <section className="card">
        <h1>Student Card</h1>
        <p className="muted">Цифровая платформа студенческих скидок. Минималистичный дизайн.</p>
        <p>
          Регистрация бесплатно. Просмотр проекта и партнёров бесплатно. После подтверждения аккаунта и оплаты подписки — активная цифровая карта.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <Link className="button" href="/register/student">Регистрация студента</Link>
          <Link className="button secondary" href="/register/partner">Регистрация партнёра</Link>
          <Link className="button secondary" href="/partners">Партнёры</Link>
        </div>
      </section>

      <section className="grid grid-2">
        <div className="card">
          <h2>Студент</h2>
          <p>Цифровая карта, QR, скидки, история покупок, подписка.</p>
          <Link href="/dashboard">Моя карта</Link>
        </div>
        <div className="card">
          <h2>Бизнес-партнёр</h2>
          <p>Скидки, проверка QR, подтверждение покупок, отчёты, комиссия.</p>
          <Link href="/partner">Кабинет партнёра</Link>
        </div>
      </section>
    </main>
  );
}
