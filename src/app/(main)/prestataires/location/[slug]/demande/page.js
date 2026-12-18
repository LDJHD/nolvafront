import RentalCart from "@/components/nv/rental/RentalCart";

export const metadata = { title: "Ma demande de devis | NOLVA", robots: { index: false, follow: false } };

export default async function Page({ params }) {
  const { slug } = await params;
  return <RentalCart slug={slug} />;
}
