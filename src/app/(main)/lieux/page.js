import { redirect } from "next/navigation";

// L'ancienne rubrique « Lieux » devient « Salles ».
export default async function LieuxPage({ searchParams }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp || {})) if (typeof v === "string") qs.set(k, v);
  redirect(`/salles${qs.toString() ? `?${qs}` : ""}`);
}
