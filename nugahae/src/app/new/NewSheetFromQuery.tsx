"use client";
import { useSearchParams } from "next/navigation";
import { NewSheet } from "./NewSheet";
import type { GenreKey } from "@/lib/genres";

const KEYS = new Set(["church", "family", "club", "school", "welfare", "free"]);

export function NewSheetFromQuery() {
  const sp = useSearchParams();
  const g = sp.get("genre");
  const ref = sp.get("ref");
  const group = sp.get("group");
  const text = (sp.get("text") ?? "").slice(0, 200);
  return (
    <NewSheet
      initialGenre={g && KEYS.has(g) ? (g as GenreKey) : null}
      refSlug={ref && /^[A-Za-z0-9]{10}$/.test(ref) ? ref : null}
      initialText={text}
      groupSlug={group && /^[A-Za-z0-9]{10}$/.test(group) ? group : null}
    />
  );
}
