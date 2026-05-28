"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Trash2, Loader2, ImageOff } from "lucide-react";
import { toast } from "sonner";
import type { Product, ProductVariant } from "@/lib/types";
import { cn } from "@/lib/utils/cn";

interface ProductFormModalProps {
  mode: "create" | "edit";
  isOpen: boolean;
  initial?: Product | null;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}

interface MetaRow {
  key: string;
  value: string;
}

interface FormState {
  name: string;
  slug: string;
  description: string;
  category: string;
  price: string;
  compareAtPrice: string;
  stockQuantity: string;
  isActive: boolean;
  tags: string[];
  images: string[];
  variants: ProductVariant[];
  metadata: MetaRow[];
}

const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  description: "",
  category: "",
  price: "",
  compareAtPrice: "",
  stockQuantity: "0",
  isActive: true,
  tags: [],
  images: [""],
  variants: [],
  metadata: [],
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function metadataToRows(meta: Record<string, unknown> | null | undefined): MetaRow[] {
  if (!meta) return [];
  return Object.entries(meta).map(([key, value]) => ({
    key,
    value:
      typeof value === "string"
        ? value
        : value === null || value === undefined
        ? ""
        : JSON.stringify(value),
  }));
}

function rowsToMetadata(rows: MetaRow[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const { key, value } of rows) {
    const k = key.trim();
    if (!k) continue;
    out[k] = value;
  }
  return out;
}

function productToForm(p: Product): FormState {
  return {
    name: p.name ?? "",
    slug: p.slug ?? "",
    description: p.description ?? "",
    category: p.category ?? "",
    price: typeof p.price === "number" ? String(p.price) : "",
    compareAtPrice:
      typeof p.compare_at_price === "number" ? String(p.compare_at_price) : "",
    stockQuantity:
      typeof p.stock_quantity === "number" ? String(p.stock_quantity) : "0",
    isActive: p.is_active ?? true,
    tags: Array.isArray(p.tags) ? [...p.tags] : [],
    images: Array.isArray(p.images) && p.images.length > 0 ? [...p.images] : [""],
    variants: Array.isArray(p.variants)
      ? p.variants.map((v) => ({
          size: v.size ?? "",
          color: v.color ?? "",
          material: v.material ?? "",
          stock: typeof v.stock === "number" ? v.stock : 0,
        }))
      : [],
    metadata: metadataToRows(p.metadata),
  };
}

// ---------- Layout helpers (used by section components) ----------

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-3 pb-2 border-b border-line">
        <h3 className="font-sans text-xs uppercase tracking-widest text-text-muted">
          {title}
        </h3>
        {hint && <span className="text-[11px] text-text-muted">{hint}</span>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="font-sans text-[11px] uppercase tracking-widest text-text-secondary">
          {label}
          {required && <span className="text-cta ml-1">*</span>}
        </span>
        {hint && <span className="text-[10px] text-text-muted">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

// ---------- Memoized section components ----------
//
// Each section receives only the slice of FormState it edits plus stable
// setter callbacks (memoized via useCallback in the parent). React.memo
// short-circuits re-renders when the slice and callbacks are referentially
// equal, which keeps a keystroke in one section from re-rendering the rest
// of the form tree.

interface BasicsSectionProps {
  name: string;
  slug: string;
  category: string;
  description: string;
  categoryOptions: string[];
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onNameBlur: () => void;
}

const BasicsSection = React.memo(function BasicsSection({
  name,
  slug,
  category,
  description,
  categoryOptions,
  setField,
  onNameBlur,
}: BasicsSectionProps) {
  return (
    <Section title="Basics">
      <Field label="Name" required>
        <input
          type="text"
          value={name}
          onChange={(e) => setField("name", e.target.value)}
          onBlur={onNameBlur}
          required
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
        />
      </Field>

      <Field label="Slug" required hint="URL-safe identifier">
        <input
          type="text"
          value={slug}
          onChange={(e) => setField("slug", e.target.value)}
          required
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors font-mono"
        />
      </Field>

      <Field label="Category">
        <input
          type="text"
          list="admin-product-categories"
          value={category}
          onChange={(e) => setField("category", e.target.value)}
          placeholder="uncategorized"
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
        />
        <datalist id="admin-product-categories">
          {categoryOptions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>

      <Field label="Description">
        <textarea
          value={description}
          onChange={(e) => setField("description", e.target.value)}
          rows={4}
          className="form-input resize-y"
        />
      </Field>
    </Section>
  );
});

interface PricingSectionProps {
  price: string;
  compareAtPrice: string;
  stockQuantity: string;
  isActive: boolean;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}

const PricingSection = React.memo(function PricingSection({
  price,
  compareAtPrice,
  stockQuantity,
  isActive,
  setField,
}: PricingSectionProps) {
  return (
    <Section title="Pricing & stock">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Price" required>
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setField("price", e.target.value)}
            required
            className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
          />
        </Field>
        <Field label="Compare-at price" hint="Optional, for sale display">
          <input
            type="number"
            min={0}
            step="0.01"
            value={compareAtPrice}
            onChange={(e) => setField("compareAtPrice", e.target.value)}
            className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4 items-end">
        <Field label="Stock quantity">
          <input
            type="number"
            min={0}
            step="1"
            value={stockQuantity}
            onChange={(e) => setField("stockQuantity", e.target.value)}
            className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
          />
        </Field>
        <label className="flex items-center gap-3 px-3 py-2 border border-line rounded-md bg-surface cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setField("isActive", e.target.checked)}
            className="accent-cta w-4 h-4"
          />
          <span className="text-sm text-text">Active (visible to shoppers)</span>
        </label>
      </div>
    </Section>
  );
});

interface TagsSectionProps {
  tags: string[];
  tagInput: string;
  setTagInput: (value: string) => void;
  addTag: () => void;
  removeTag: (tag: string) => void;
}

const TagsSection = React.memo(function TagsSection({
  tags,
  tagInput,
  setTagInput,
  addTag,
  removeTag,
}: TagsSectionProps) {
  return (
    <Section title="Tags" hint="Press Enter or click Add">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface-100 border border-line rounded-full text-xs text-text"
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="text-text-muted hover:text-cta"
              aria-label={`Remove tag ${tag}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        {tags.length === 0 && (
          <span className="text-text-muted text-xs italic">No tags yet</span>
        )}
      </div>
      <div className="flex gap-2 mt-1">
        <input
          type="text"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder="Add a tag..."
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors flex-1"
        />
        <button
          type="button"
          onClick={addTag}
          className="px-3 py-2 border border-line bg-surface-100 text-text text-sm font-medium rounded-md hover:bg-surface-200 transition-colors inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>
    </Section>
  );
});

interface ImagesSectionProps {
  images: string[];
  setImage: (idx: number, url: string) => void;
  addImage: () => void;
  removeImage: (idx: number) => void;
}

const ImagesSection = React.memo(function ImagesSection({
  images,
  setImage,
  addImage,
  removeImage,
}: ImagesSectionProps) {
  return (
    <Section title="Images" hint="First image is the primary thumbnail">
      <div className="space-y-2">
        {images.map((url, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="w-12 h-12 rounded-md overflow-hidden border border-line bg-surface-100 shrink-0 relative">
              {url.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-text-muted">
                  <ImageOff className="w-4 h-4" />
                </div>
              )}
            </div>
            <input
              type="url"
              value={url}
              onChange={(e) => setImage(i, e.target.value)}
              placeholder="https://..."
              className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors flex-1"
            />
            <button
              type="button"
              onClick={() => removeImage(i)}
              className="p-2 text-text-muted hover:text-cta transition-colors"
              aria-label="Remove image"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addImage}
        className="mt-1 px-3 py-2 border border-dashed border-line text-text-secondary text-sm rounded-md hover:border-accent/50 hover:text-text transition-colors inline-flex items-center gap-1.5"
      >
        <Plus className="w-4 h-4" />
        Add image
      </button>
    </Section>
  );
});

interface VariantsSectionProps {
  variants: ProductVariant[];
  setVariantField: <K extends keyof ProductVariant>(
    idx: number,
    key: K,
    value: ProductVariant[K]
  ) => void;
  addVariant: () => void;
  removeVariant: (idx: number) => void;
}

const VariantsSection = React.memo(function VariantsSection({
  variants,
  setVariantField,
  addVariant,
  removeVariant,
}: VariantsSectionProps) {
  return (
    <Section title="Variants" hint="Each row is a sellable SKU variant">
      {variants.length > 0 && (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-text-muted text-[11px] uppercase tracking-wider">
                <th className="pb-1.5 px-1 font-medium">Size</th>
                <th className="pb-1.5 px-1 font-medium">Color</th>
                <th className="pb-1.5 px-1 font-medium">Material</th>
                <th className="pb-1.5 px-1 font-medium w-20">Stock</th>
                <th className="pb-1.5 px-1 w-8"></th>
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={i}>
                  <td className="py-1 px-1">
                    <input
                      type="text"
                      value={v.size ?? ""}
                      onChange={(e) =>
                        setVariantField(i, "size", e.target.value)
                      }
                      className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
                    />
                  </td>
                  <td className="py-1 px-1">
                    <input
                      type="text"
                      value={v.color ?? ""}
                      onChange={(e) =>
                        setVariantField(i, "color", e.target.value)
                      }
                      className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
                    />
                  </td>
                  <td className="py-1 px-1">
                    <input
                      type="text"
                      value={v.material ?? ""}
                      onChange={(e) =>
                        setVariantField(i, "material", e.target.value)
                      }
                      className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
                    />
                  </td>
                  <td className="py-1 px-1">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={v.stock}
                      onChange={(e) =>
                        setVariantField(i, "stock", Number(e.target.value))
                      }
                      className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors"
                    />
                  </td>
                  <td className="py-1 px-1 text-center">
                    <button
                      type="button"
                      onClick={() => removeVariant(i)}
                      className="p-1.5 text-text-muted hover:text-cta transition-colors"
                      aria-label="Remove variant"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button
        type="button"
        onClick={addVariant}
        className="mt-1 px-3 py-2 border border-dashed border-line text-text-secondary text-sm rounded-md hover:border-accent/50 hover:text-text transition-colors inline-flex items-center gap-1.5"
      >
        <Plus className="w-4 h-4" />
        Add variant
      </button>
    </Section>
  );
});

interface MetadataSectionProps {
  metadata: MetaRow[];
  setMetaField: (idx: number, key: keyof MetaRow, value: string) => void;
  addMetaRow: () => void;
  removeMetaRow: (idx: number) => void;
}

const MetadataSection = React.memo(function MetadataSection({
  metadata,
  setMetaField,
  addMetaRow,
  removeMetaRow,
}: MetadataSectionProps) {
  return (
    <Section title="Metadata" hint="Free-form key/value pairs">
      {metadata.length > 0 && (
        <div className="space-y-2">
          {metadata.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="text"
                value={row.key}
                onChange={(e) => setMetaField(i, "key", e.target.value)}
                placeholder="key"
                className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors w-1/3 font-mono"
              />
              <input
                type="text"
                value={row.value}
                onChange={(e) => setMetaField(i, "value", e.target.value)}
                placeholder="value"
                className="w-full bg-surface border border-line rounded-md px-2 py-1.5 text-text text-[13px] placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors flex-1"
              />
              <button
                type="button"
                onClick={() => removeMetaRow(i)}
                className="p-2 text-text-muted hover:text-cta transition-colors"
                aria-label="Remove metadata row"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={addMetaRow}
        className="mt-1 px-3 py-2 border border-dashed border-line text-text-secondary text-sm rounded-md hover:border-accent/50 hover:text-text transition-colors inline-flex items-center gap-1.5"
      >
        <Plus className="w-4 h-4" />
        Add field
      </button>
    </Section>
  );
});

// ---------- Main modal ----------

export default function ProductFormModal({
  mode,
  isOpen,
  initial,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset / hydrate form whenever the modal opens or the `initial` payload changes.
  useEffect(() => {
    if (!isOpen) return;
    if (mode === "edit" && initial) {
      setForm(productToForm(initial));
    } else {
      setForm(EMPTY_FORM);
    }
    setTagInput("");
  }, [isOpen, mode, initial]);

  // Body scroll lock + Escape close.
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, saving, onClose]);

  const title = mode === "create" ? "New product" : "Edit product";

  // Stable setter callbacks — referential identity preserved across renders so
  // memoized section components only re-render when their own slice changes.

  const setField = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) => {
      setForm((f) => ({ ...f, [key]: value }));
    },
    []
  );

  // Auto-fill slug if empty when name loses focus.
  const handleNameBlur = useCallback(() => {
    setForm((f) =>
      !f.slug.trim() && f.name.trim() ? { ...f, slug: slugify(f.name) } : f
    );
  }, []);

  // Tag chip helpers.
  const addTag = useCallback(() => {
    const next = tagInput.trim();
    if (!next) return;
    setForm((f) =>
      f.tags.includes(next) ? f : { ...f, tags: [...f.tags, next] }
    );
    setTagInput("");
  }, [tagInput]);

  const removeTag = useCallback((tag: string) => {
    setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));
  }, []);

  // Image helpers.
  const setImage = useCallback((idx: number, url: string) => {
    setForm((f) => ({
      ...f,
      images: f.images.map((u, i) => (i === idx ? url : u)),
    }));
  }, []);

  const addImage = useCallback(() => {
    setForm((f) => ({ ...f, images: [...f.images, ""] }));
  }, []);

  const removeImage = useCallback((idx: number) => {
    setForm((f) => ({
      ...f,
      images:
        f.images.length === 1 ? [""] : f.images.filter((_, i) => i !== idx),
    }));
  }, []);

  // Variant helpers.
  const setVariantField = useCallback(
    <K extends keyof ProductVariant>(
      idx: number,
      key: K,
      value: ProductVariant[K]
    ) => {
      setForm((f) => ({
        ...f,
        variants: f.variants.map((v, i) =>
          i === idx ? { ...v, [key]: value } : v
        ),
      }));
    },
    []
  );

  const addVariant = useCallback(() => {
    setForm((f) => ({
      ...f,
      variants: [
        ...f.variants,
        { size: "", color: "", material: "", stock: 0 },
      ],
    }));
  }, []);

  const removeVariant = useCallback((idx: number) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.filter((_, i) => i !== idx),
    }));
  }, []);

  // Metadata helpers.
  const setMetaField = useCallback(
    (idx: number, key: keyof MetaRow, value: string) => {
      setForm((f) => ({
        ...f,
        metadata: f.metadata.map((row, i) =>
          i === idx ? { ...row, [key]: value } : row
        ),
      }));
    },
    []
  );

  const addMetaRow = useCallback(() => {
    setForm((f) => ({
      ...f,
      metadata: [...f.metadata, { key: "", value: "" }],
    }));
  }, []);

  const removeMetaRow = useCallback((idx: number) => {
    setForm((f) => ({
      ...f,
      metadata: f.metadata.filter((_, i) => i !== idx),
    }));
  }, []);

  // Datalist of category suggestions, sorted unique. Memoized so the array
  // reference is stable across renders that don't change `categories`.
  const categoryOptions = useMemo(() => {
    const set = new Set(categories.filter(Boolean));
    return Array.from(set).sort();
  }, [categories]);

  // ----- Submit -----
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    // Client-side validation.
    const name = form.name.trim();
    const slug = form.slug.trim() || slugify(form.name);
    const priceNum = Number(form.price);
    const compareNum =
      form.compareAtPrice.trim() === "" ? null : Number(form.compareAtPrice);
    const stockNum = Number(form.stockQuantity);

    if (!name) {
      toast.error("Name is required");
      return;
    }
    if (!slug) {
      toast.error("Slug is required");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      toast.error("Price must be a number ≥ 0");
      return;
    }
    if (compareNum !== null && (!Number.isFinite(compareNum) || compareNum < 0)) {
      toast.error("Compare-at price must be a number ≥ 0");
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      toast.error("Stock must be a number ≥ 0");
      return;
    }

    // Clean variants: drop empty rows where every field is blank/0.
    const cleanedVariants = form.variants
      .map((v) => ({
        size: v.size?.trim() || undefined,
        color: v.color?.trim() || undefined,
        material: v.material?.trim() || undefined,
        stock: Number.isFinite(v.stock) ? Number(v.stock) : 0,
      }))
      .filter((v) => v.size || v.color || v.material || v.stock > 0);

    // Clean images: trim, drop blanks.
    const cleanedImages = form.images.map((u) => u.trim()).filter(Boolean);

    const payload = {
      name,
      slug,
      description: form.description.trim() || null,
      category: form.category.trim() || "uncategorized",
      price: priceNum,
      compare_at_price: compareNum,
      stock_quantity: stockNum,
      is_active: form.isActive,
      tags: form.tags,
      images: cleanedImages,
      variants: cleanedVariants,
      metadata: rowsToMetadata(form.metadata),
    };

    setSaving(true);
    try {
      const url =
        mode === "create"
          ? "/api/admin/products"
          : `/api/admin/products/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        toast.error(data.error || "Save failed", {
          description: `${method} ${url} returned ${res.status}`,
        });
        return;
      }

      toast.success(mode === "create" ? "Product created" : "Product updated");
      onSaved();
      onClose();
    } catch (err) {
      toast.error("Network error", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !saving && onClose()}
            className="fixed inset-0 bg-text/50 backdrop-blur-sm z-[200]"
          />

          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="fixed top-0 right-0 bottom-0 z-[201] w-full sm:w-[560px] bg-surface border-l border-line shadow-2xl flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            {/* Sticky header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-50 shrink-0">
              <h2 className="font-serif text-xl text-text">{title}</h2>
              <button
                type="button"
                onClick={() => !saving && onClose()}
                className="p-2 text-text-muted hover:text-text transition-colors disabled:opacity-50"
                disabled={saving}
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <form
              id="product-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-6 space-y-8"
            >
              <BasicsSection
                name={form.name}
                slug={form.slug}
                category={form.category}
                description={form.description}
                categoryOptions={categoryOptions}
                setField={setField}
                onNameBlur={handleNameBlur}
              />

              <PricingSection
                price={form.price}
                compareAtPrice={form.compareAtPrice}
                stockQuantity={form.stockQuantity}
                isActive={form.isActive}
                setField={setField}
              />

              <TagsSection
                tags={form.tags}
                tagInput={tagInput}
                setTagInput={setTagInput}
                addTag={addTag}
                removeTag={removeTag}
              />

              <ImagesSection
                images={form.images}
                setImage={setImage}
                addImage={addImage}
                removeImage={removeImage}
              />

              <VariantsSection
                variants={form.variants}
                setVariantField={setVariantField}
                addVariant={addVariant}
                removeVariant={removeVariant}
              />

              <MetadataSection
                metadata={form.metadata}
                setMetaField={setMetaField}
                addMetaRow={addMetaRow}
                removeMetaRow={removeMetaRow}
              />
            </form>

            {/* Sticky footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-line bg-surface-50 shrink-0">
              <button
                type="button"
                onClick={() => !saving && onClose()}
                disabled={saving}
                className="px-4 py-2 text-sm text-text-secondary hover:text-text transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="product-form"
                disabled={saving}
                className={cn(
                  "inline-flex items-center gap-2 px-5 py-2 bg-cta text-white text-sm font-semibold rounded-md transition-colors",
                  saving ? "opacity-70 cursor-not-allowed" : "hover:bg-cta-dark"
                )}
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === "create" ? "Create product" : "Save changes"}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
