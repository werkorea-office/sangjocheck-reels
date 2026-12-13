import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-extrabold text-ink" aria-label="누가해 처음 화면">
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-lg text-[1.35rem] text-ink"
        style={{ background: "linear-gradient(135deg, var(--brand-from), var(--brand-to))" }}
      >
        ?
      </span>
      <span className="text-lg">누가해</span>
    </Link>
  );
}
