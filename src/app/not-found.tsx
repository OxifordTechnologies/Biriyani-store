import Link from "next/link";
import "@/styles/classic-storefront.css";

export default function NotFound() {
  return (
    <main className="not-found">
      <Link className="logo" href="/" aria-label="Chankile Biriyani home">
        <img src="/assets/images/logo.webp" alt="" />
        <span>
          <b>Chankile</b>
          <small>Kerala biriyani</small>
        </span>
      </Link>
      <p className="eyebrow">A little off the menu</p>
      <h1>We couldn&apos;t find that page.</h1>
      <p>
        It may have moved, or the link might be out of date. Let&apos;s get you
        back to something delicious.
      </p>
      <Link className="btn btn-primary" href="/">
        Back to the home page <span aria-hidden="true">→</span>
      </Link>
    </main>
  );
}
