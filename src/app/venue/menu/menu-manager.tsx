"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SparklesIcon } from "@/components/icons";
import { DietaryMark, MenuTagList } from "@/components/menu/menu-badges";
import {
  buttonClass,
  inputClass,
  labelClass,
  selectClass,
  textareaClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { requestDishPhotos } from "@/lib/dish-photos-client";
import { formatMoney } from "@/lib/format";
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  normalizeDietary,
  normalizeMenuTags,
  type DietaryValue,
  type MenuTag,
} from "@/lib/menu-details";
import {
  deleteMenuCategory,
  deleteMenuItem,
  saveMenuCategory,
  saveMenuItem,
  setMenuItemAvailability,
} from "./actions";

export type ManagedCategory = {
  id: string;
  name: string;
  sort_order: number;
};

export type ManagedItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category_id: string | null;
  image_url: string | null;
  dietary: string | null;
  tags: string[];
  available: boolean;
  sort_order: number;
};

type Toast = { message: string; tone: "success" | "error" };

export function MenuManager({
  venueName,
  currency,
  categories,
  items,
}: {
  venueName: string;
  currency: string;
  categories: ManagedCategory[];
  items: ManagedItem[];
}) {
  const router = useRouter();
  const [categoryDraft, setCategoryDraft] = useState<
    ManagedCategory | "new" | null
  >(null);
  const [itemDraft, setItemDraft] = useState<ManagedItem | "new" | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const availableCount = items.filter((item) => item.available).length;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(message: string, tone: Toast["tone"] = "success") {
    setToast({ message, tone });
  }

  async function removeCategory(category: ManagedCategory) {
    if (
      !window.confirm(
        `Delete "${category.name}"? Items in it will become uncategorised.`,
      )
    ) {
      return;
    }

    setBusyKey(`category:${category.id}`);
    const result = await deleteMenuCategory(category.id);
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast("Category deleted.");
    router.refresh();
  }

  async function removeItem(item: ManagedItem) {
    if (!window.confirm(`Remove "${item.name}" from the menu?`)) return;

    setBusyKey(`item:${item.id}`);
    const result = await deleteMenuItem(item.id);
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast("Menu item removed.");
    router.refresh();
  }

  async function toggleAvailability(item: ManagedItem) {
    setBusyKey(`availability:${item.id}`);
    const result = await setMenuItemAvailability(item.id, !item.available);
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast(item.available ? "Item marked unavailable." : "Item is back on the menu.");
    router.refresh();
  }

  return (
    <main className="container-page py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            href="/venue"
            className="inline-flex min-h-9 items-center text-xs font-medium text-ink/50 transition hover:text-ink"
          >
            ← Back to orders
          </Link>
          <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
            Menu
          </h1>
          <p className="mt-2 text-sm text-ink/50">
            {venueName} · {items.length} items · {availableCount} available
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryDraft("new")}
            className={buttonClass("secondary", "sm")}
          >
            + Add category
          </button>
          <button
            type="button"
            onClick={() => setItemDraft("new")}
            className={buttonClass("lime", "sm")}
          >
            + Add menu item
          </button>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-ink/10 bg-paper p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <p className="font-mono text-xs text-ink/40">Categories</p>
            <h2 className="text-xl font-medium text-ink">
              Organise the menu
            </h2>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {categories.length === 0 && (
            <p className="rounded-lg border border-dashed border-ink/15 px-4 py-8 text-center text-xs text-ink/40 sm:col-span-2 xl:col-span-3">
              No categories yet. Add one to group your menu.
            </p>
          )}

          {categories.map((category) => {
            const key = `category:${category.id}`;
            return (
              <div
                key={category.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-ink/10 bg-cream/40 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {category.name}
                  </p>
                  <p className="text-[0.7rem] text-ink/45">
                    Sort {category.sort_order} ·{" "}
                    {items.filter((item) => item.category_id === category.id)
                      .length}{" "}
                    items
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryDraft(category)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void removeCategory(category)}
                    className={buttonClass("danger", "sm", "px-3")}
                  >
                    {busyKey === key ? "…" : "Delete"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-ink/10 bg-paper p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <p className="font-mono text-xs text-ink/40">Menu items</p>
            <h2 className="text-xl font-medium text-ink">
              Prices and availability
            </h2>
          </div>
        </div>

        <div className="mt-4 grid gap-2">
          {items.length === 0 && (
            <p className="rounded-lg border border-dashed border-ink/15 px-4 py-10 text-center text-xs text-ink/40">
              No menu items yet. Add your first item above.
            </p>
          )}

          {items.map((item) => {
            const availabilityKey = `availability:${item.id}`;
            const deleteKey = `item:${item.id}`;
            return (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border bg-cream/30 p-3 sm:flex-row sm:items-center sm:justify-between",
                  item.available ? "border-ink/10" : "border-coral/20 opacity-75",
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <DietaryMark dietary={item.dietary} size="sm" />
                    <p className="text-sm font-medium text-ink">{item.name}</p>
                    <span className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[0.66rem] text-ink/45">
                      {item.category_id
                        ? (categoryNames.get(item.category_id) ?? "Uncategorised")
                        : "Uncategorised"}
                    </span>
                    <MenuTagList tags={item.tags} />
                    {!item.available && (
                      <span className="stamp text-coral-deep">Sold out</span>
                    )}
                  </div>
                  {item.description && (
                    <p className="mt-0.5 max-w-xl text-[0.72rem] leading-relaxed text-ink/45">
                      {item.description}
                    </p>
                  )}
                  <p className="mt-1 font-mono text-xs text-ink/55">
                    {formatMoney(item.price, currency)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void toggleAvailability(item)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    {busyKey === availabilityKey
                      ? "…"
                      : item.available
                        ? "Mark sold out"
                        : "Mark available"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemDraft(item)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void removeItem(item)}
                    className={buttonClass("danger", "sm", "px-3")}
                  >
                    {busyKey === deleteKey ? "…" : "Delete"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {toast && (
        <div
          className={cn(
            "fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg",
            toast.tone === "success"
              ? "border-forest/20 bg-forest text-cream"
              : "border-coral/30 bg-coral text-white",
          )}
          role="status"
        >
          {toast.message}
        </div>
      )}

      {categoryDraft && (
        <CategoryModal
          category={categoryDraft === "new" ? null : categoryDraft}
          onClose={() => setCategoryDraft(null)}
          onSaved={() => {
            setCategoryDraft(null);
            showToast("Category saved.");
            router.refresh();
          }}
        />
      )}

      {itemDraft && (
        <ItemModal
          item={itemDraft === "new" ? null : itemDraft}
          categories={categories}
          onClose={() => setItemDraft(null)}
          onSaved={() => {
            setItemDraft(null);
            showToast("Menu item saved.");
            router.refresh();
          }}
        />
      )}
    </main>
  );
}

function CategoryModal({
  category,
  onClose,
  onSaved,
}: {
  category: ManagedCategory | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [sortOrder, setSortOrder] = useState(
    String(category?.sort_order ?? 0),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await saveMenuCategory({
      id: category?.id,
      name,
      sortOrder,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-ink/40">
              Category
            </p>
            <h2 className="mt-1 text-2xl text-ink">
              {category ? "Edit category" : "New category"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg border border-ink/10 bg-paper text-lg text-ink/50"
            aria-label="Close category"
          >
            ×
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div>
            <label htmlFor="category-name" className={labelClass}>
              Name
            </label>
            <input
              id="category-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
              maxLength={60}
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="category-sort" className={labelClass}>
              Sort order
            </label>
            <input
              id="category-sort"
              type="number"
              min="0"
              max="999"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-coral/25 bg-coral/[0.07] px-4 py-3 text-sm font-semibold text-coral-deep">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={saving || !name.trim()}
          onClick={() => void save()}
          className={buttonClass("primary", "lg", "mt-5 w-full")}
        >
          {saving ? "Saving…" : "Save category"}
        </button>
      </div>
    </div>
  );
}

function ItemModal({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item: ManagedItem | null;
  categories: ManagedCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(String(item?.price ?? 0));
  const [categoryId, setCategoryId] = useState(item?.category_id ?? "");
  const [imageUrl, setImageUrl] = useState(item?.image_url ?? "");
  const [dietary, setDietary] = useState<DietaryValue | "">(
    normalizeDietary(item?.dietary ?? undefined) ?? "",
  );
  const [tags, setTags] = useState<MenuTag[]>(
    normalizeMenuTags(item?.tags ?? []),
  );
  const [available, setAvailable] = useState(item?.available ?? true);
  const [sortOrder, setSortOrder] = useState(String(item?.sort_order ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const photoLookedUpRef = useRef("");
  const imageUrlRef = useRef(imageUrl);
  imageUrlRef.current = imageUrl;

  function toggleTag(tag: MenuTag) {
    setTags((previous) =>
      previous.includes(tag)
        ? previous.filter((entry) => entry !== tag)
        : [...previous, tag],
    );
  }

  async function findPhoto(rawName?: string) {
    const query = (rawName ?? name).replace(/\s+/g, " ").trim();
    if (query.length < 2 || photoBusy) return;
    setPhotoBusy(true);
    setPhotoNotice(null);
    const fast = await requestDishPhotos([query]);
    let url = fast[query] ?? null;
    if (!url) {
      setPhotoNotice("Searching with AI for a better match…");
      const deep = await requestDishPhotos([query], undefined, { deep: true });
      url = deep[query] ?? null;
    }
    setPhotoBusy(false);
    if (url) {
      if (!imageUrlRef.current.trim()) {
        setImageUrl(url);
        setPhotoNotice("Photo added automatically. You can replace it with your own link.");
      } else {
        setPhotoNotice(null);
      }
    } else {
      setPhotoNotice("No photo found for that name. Add your own URL or leave it blank.");
    }
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await saveMenuItem({
      id: item?.id,
      name,
      description,
      price,
      categoryId: categoryId || null,
      imageUrl,
      dietary: dietary || null,
      tags,
      available,
      sortOrder,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-y-auto overscroll-contain rounded-xl border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-ink/40">
              Menu item
            </p>
            <h2 className="mt-1 text-2xl text-ink">
              {item ? "Edit menu item" : "New menu item"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg border border-ink/10 bg-paper text-lg text-ink/50"
            aria-label="Close menu item"
          >
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="item-name" className={labelClass}>
              Name
            </label>
            <input
              id="item-name"
              value={name}
              onChange={(event) => {
                const value = event.target.value;
                setName(value);
                setPhotoNotice(null);
                if (imageUrl.startsWith("/dish-photo/")) setImageUrl("");
              }}
              onBlur={(event) => {
                const value = event.target.value.replace(/\s+/g, " ").trim();
                if (
                  value.length >= 2 &&
                  !imageUrl.trim() &&
                  value.toLowerCase() !== photoLookedUpRef.current
                ) {
                  photoLookedUpRef.current = value.toLowerCase();
                  void findPhoto(value);
                }
              }}
              className={inputClass}
              maxLength={100}
              autoFocus
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="item-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="item-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={textareaClass}
              rows={2}
              maxLength={500}
            />
          </div>

          <div>
            <label htmlFor="item-price" className={labelClass}>
              Price
            </label>
            <input
              id="item-price"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="item-category" className={labelClass}>
              Category
            </label>
            <select
              id="item-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={selectClass}
            >
              <option value="">Uncategorised</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="item-sort" className={labelClass}>
              Sort order
            </label>
            <input
              id="item-sort"
              type="number"
              min="0"
              max="999"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <span className={labelClass}>
              Food type <span className="font-normal normal-case">(optional)</span>
            </span>
            <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Food type">
              <button
                type="button"
                onClick={() => setDietary("")}
                aria-pressed={dietary === ""}
                className={cn(
                  "min-h-10 rounded-lg border px-3 text-xs font-medium transition",
                  dietary === ""
                    ? "border-forest bg-forest/[0.07] text-ink"
                    : "border-ink/10 bg-paper text-ink/55 hover:border-forest/30",
                )}
              >
                Not set
              </button>
              {DIETARY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDietary(option.value)}
                  aria-pressed={dietary === option.value}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition",
                    dietary === option.value
                      ? "border-forest bg-forest/[0.07] text-ink"
                      : "border-ink/10 bg-paper text-ink/55 hover:border-forest/30",
                  )}
                >
                  <DietaryMark dietary={option.value} />
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <span className={labelClass}>
              Tags <span className="font-normal normal-case">(optional)</span>
            </span>
            <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Item tags">
              {MENU_TAG_OPTIONS.map((option) => {
                const active = tags.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggleTag(option.value)}
                    aria-pressed={active}
                    className={cn(
                      "min-h-9 rounded-full border px-3 text-xs font-medium transition",
                      active
                        ? "border-forest bg-forest/[0.07] text-forest"
                        : "border-ink/10 bg-paper text-ink/50 hover:border-forest/30",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="item-image" className={labelClass}>
              Dish photo <span className="font-normal normal-case">(optional)</span>
            </label>
            <div className="mt-1 flex items-center gap-2">
              <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink/10 bg-paper">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : photoBusy ? (
                  <span
                    className="block h-full w-full animate-shimmer"
                    aria-hidden="true"
                  />
                ) : (
                  <SparklesIcon
                    className="h-4 w-4 text-ink/25"
                    aria-hidden="true"
                  />
                )}
              </div>
              <input
                id="item-image"
                value={imageUrl}
                onChange={(event) => {
                  setImageUrl(event.target.value);
                  setPhotoNotice(null);
                }}
                className={inputClass}
                maxLength={500}
                placeholder="Paste an image URL, or let TapLink find one"
              />
              <button
                type="button"
                onClick={() => void findPhoto()}
                disabled={photoBusy || name.trim().length < 2}
                className={buttonClass("secondary", "sm", "shrink-0 whitespace-nowrap")}
              >
                <SparklesIcon className="h-3.5 w-3.5" />
                {photoBusy ? "Finding…" : "Find photo"}
              </button>
            </div>
            {photoNotice && (
              <p className="mt-1.5 text-xs text-ink/45">{photoNotice}</p>
            )}
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl border border-ink/10 bg-paper/70 px-4 py-3 text-sm font-semibold text-ink/60 sm:col-span-2">
            <input
              type="checkbox"
              checked={available}
              onChange={(event) => setAvailable(event.target.checked)}
              className="h-4 w-4 accent-[#1f4d36]"
            />
            Available to order
          </label>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-coral/25 bg-coral/[0.07] px-4 py-3 text-sm font-semibold text-coral-deep">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={saving || !name.trim()}
          onClick={() => void save()}
          className={buttonClass("primary", "lg", "mt-5 w-full")}
        >
          {saving ? "Saving…" : "Save menu item"}
        </button>
      </div>
    </div>
  );
}
