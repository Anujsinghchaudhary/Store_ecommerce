import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import ProductDetailClient from "./ProductDetailClient";
import type { Product } from "@/lib/types";
import type { Metadata } from "next";

interface Props {
  params: { slug: string };
}

// Project columns explicitly. Detail view needs the full row (description,
// metadata, variants), but related-products is just a card grid — no need
// to ship description / metadata for those.
const RELATED_COLUMNS =
  "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const supabase = createServerSupabaseClient();
  const { data: product } = await supabase
    .from("products")
    .select("name, description")
    .eq("slug", params.slug)
    .single();

  if (!product) return { title: "Product Not Found | Grablt" };

  return {
    title: `${product.name} | Grablt`,
    description: product.description || `Shop ${product.name} at Grablt.`,
  };
}

export default async function ProductPage({ params }: Props) {
  const supabase = createServerSupabaseClient();

  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", params.slug)
    .eq("is_active", true)
    .single();

  if (!product) {
    notFound();
  }

  // Get related products
  const { data: related } = await supabase
    .from("products")
    .select(RELATED_COLUMNS)
    .eq("category", product.category)
    .eq("is_active", true)
    .neq("id", product.id)
    .limit(4);

  return (
    <ProductDetailClient
      product={product as Product}
      relatedProducts={(related as Product[]) || []}
    />
  );
}
