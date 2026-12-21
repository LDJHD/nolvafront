/**
 * Données structurées schema.org rendues côté serveur (lisibles par Google
 * sans exécuter le JavaScript). « < » est échappé pour rester dans la balise.
 */
export default function JsonLd({ data }: { data: unknown }) {
  if (!data) return null;
  const json = JSON.stringify(data, (_k, v) => (v === undefined || (Array.isArray(v) && v.length === 0) ? undefined : v)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
