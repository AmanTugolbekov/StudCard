import Link from "next/link";

export default function Nav() {
  return (
    <nav className="nav glass" aria-label="Основная навигация">
      <Link className="nav-brand" href="/" style={{ fontWeight: 600 }}>Student Card</Link>

      <details className="nav-menu">
        <summary className="nav-toggle" aria-label="Открыть меню">Меню</summary>
        <div className="nav-links">
          <Link href="/partners">Партнёры</Link>
          <Link href="/dashboard">Карта</Link>
          <Link href="/partner">Партнёр</Link>
          <Link href="/admin">Админ</Link>
          <Link href="/login">Войти</Link>
        </div>
      </details>
    </nav>
  );
}
