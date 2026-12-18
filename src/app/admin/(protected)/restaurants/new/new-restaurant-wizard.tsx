"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
} from "@/components/icons";
import { DietaryMark } from "@/components/menu/menu-badges";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import {
  requestDishPhotos,
  type DishPhotoLookup,
} from "@/lib/dish-photos-client";
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  inferDietaryFromName,
  normalizeDietary,
  normalizeMenuTags,
  type DietaryValue,
  type MenuTag,
} from "@/lib/menu-details";
import { openRestaurantPanel } from "../actions";
import {
  createRestaurantAction,
  type CreateRestaurantState,
} from "./actions";

const initialState: CreateRestaurantState = { status: "idle" };

const STORE_CATEGORIES = [
  "Restaurant",
  "Cafe",
  "Bakery",
  "Bar",
  "Food Court",
  "Cloud Kitchen",
];

type DraftItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  dietary: DietaryValue | "";
  tags: MenuTag[];
  imageUrl?: string;
  imageStatus?: "idle" | "loading" | "done" | "none";
};

function normalizeDishName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function dishLookupKey(value: string) {
  return normalizeDishName(value).toLowerCase();
}

// Deterministic ids keep the first server render and client hydration in sync.
let draftItemSequence = 0;
function nextDraftItemId() {
  draftItemSequence += 1;
  return `dish-${draftItemSequence}`;
}

function newItem(): DraftItem {
  return {
    id: nextDraftItemId(),
    name: "",
    category: "Mains",
    price: "",
    dietary: "",
    tags: [],
    imageUrl: "",
    imageStatus: "idle",
  };
}

function parsePastedList(text: string): DraftItem[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const items: DraftItem[] = [];
  for (const row of rows) {
    const parts = row.split(/[,\t|]/).map((part) => part.trim());
    if (parts.length < 2 || !parts[0]) continue;
    const name = parts[0];
    let category = "Mains";
    let price = "0";
    if (parts.length >= 3) {
      category = parts[1] || "Mains";
      price = parts[2].replace(/[^\d.]/g, "") || "0";
    } else {
      const maybePrice = parts[1].replace(/[^\d.]/g, "");
      if (maybePrice) {
        price = maybePrice;
      } else {
        category = parts[1] || "Mains";
      }
    }
    let dietary: DietaryValue | "" = "";
    if (parts.length >= 4) {
      dietary = normalizeDietary(parts[3]) ?? "";
    }
    if (!dietary) {
      dietary = inferDietaryFromName(name) ?? "";
    }
    items.push({
      id: nextDraftItemId(),
      name,
      category,
      price,
      dietary,
      tags: [],
      imageUrl: "",
      imageStatus: "idle",
    });
  }
  return items;
}

type AiPhoto = {
  id: string;
  name: string;
  preview: string;
  base64: string;
};

async function compressMenuPhoto(file: File): Promise<AiPhoto> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: file.name,
    preview: dataUrl,
    base64: dataUrl.split(",")[1] ?? "",
  };
}

export function NewRestaurantWizard({
  aiScanEnabled = false,
}: {
  aiScanEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    createRestaurantAction,
    initialState,
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tableCount, setTableCount] = useState("6");
  const [address, setAddress] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [storeCategory, setStoreCategory] = useState("Restaurant");
  const [menuMode, setMenuMode] = useState<"manual" | "paste" | "ai">(
    "manual",
  );
  const [items, setItems] = useState<DraftItem[]>([newItem()]);
  const [pasteText, setPasteText] = useState("");
  const [copied, setCopied] = useState(false);
  const [aiPhotos, setAiPhotos] = useState<AiPhoto[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoCacheRef = useRef<Map<string, string | null>>(new Map());
  const deepRequestedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (menuMode !== "paste") return;
    const names = parsePastedList(pasteText).map((item) => item.name);
    if (names.length === 0) return;
    const fastTimer = window.setTimeout(() => {
      void fetchPhotosFor(names, { deep: false });
    }, 700);
    const deepTimer = window.setTimeout(() => {
      void deepLookupFor(names);
    }, 2600);
    return () => {
      window.clearTimeout(fastTimer);
      window.clearTimeout(deepTimer);
    };
    // fetchPhotosFor and deepLookupFor only read refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteText, menuMode]);

  if (state.status === "success") {
    const loginText = state.initialPassword
      ? `${state.ownerEmail} / ${state.initialPassword}`
      : state.ownerEmail;
    return (
      <div className="ticket rounded-2xl p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-lg bg-forest text-cream">
          <CheckCircleIcon className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-2xl font-medium text-ink">
          {state.venueName} is ready
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/55">
          {state.tableCount} table QR codes and {state.itemCount} menu items
          created. The owner account is provisioned on the Restaurant plan.
        </p>

        <dl className="mt-5 grid gap-3 rounded-xl border border-ink/10 bg-cream/40 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink/45">Owner login</dt>
            <dd className="mt-0.5 break-all font-medium text-ink">
              {state.ownerEmail}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink/45">Initial password</dt>
            <dd className="mt-0.5 font-mono text-ink">
              {state.initialPassword ?? "Existing password unchanged"}
            </dd>
          </div>
        </dl>
        {state.initialPassword && (
          <p className="mt-2 text-xs text-coral-deep">
            Copy this password now. It is shown once and cannot be recovered.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(loginText).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }}
            className={buttonClass("secondary", "sm")}
          >
            {copied ? "Login details copied" : "Copy login details"}
          </button>
          {state.firstTableCode && (
            <a
              href={`/t/${state.firstTableCode}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("secondary", "sm")}
            >
              Open customer menu
            </a>
          )}
          <Link
            href={`/admin/restaurants/${state.venueId}/qrs`}
            className={buttonClass("secondary", "sm")}
          >
            Download table QRs
          </Link>
          <form action={openRestaurantPanel}>
            <input type="hidden" name="venueId" value={state.venueId} />
            <button className={buttonClass("primary", "sm")}>
              Open owner panel
            </button>
          </form>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 text-[13px] font-medium">
          <Link href="/admin/restaurants" className="text-forest hover:underline">
            Back to restaurants
          </Link>
          <Link href="/admin/restaurants/new" className="text-ink/50 hover:text-ink">
            Add another restaurant
          </Link>
        </div>
      </div>
    );
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function applyPhotoResults(results: DishPhotoLookup) {
    const byKey = new Map<string, string | null>();
    for (const [name, url] of Object.entries(results)) {
      const key = dishLookupKey(name);
      const value = url || null;
      photoCacheRef.current.set(key, value);
      byKey.set(key, value);
    }
    if (byKey.size === 0) return;
    setItems((previous) =>
      previous.map((item) => {
        const key = dishLookupKey(item.name);
        if (!byKey.has(key)) return item;
        const url = byKey.get(key);
        return {
          ...item,
          imageUrl: url || "",
          imageStatus: url ? "done" : "none",
        };
      }),
    );
  }

  /**
   * Attach dish photos by name. Cached results apply instantly; new names are
   * looked up in small chunks and rows fill in as each chunk returns. The fast
   * pass never waits on an LLM. A background deep pass then asks the free LLM
   * chain for better search phrases and pops photos in when it finds them.
   */
  async function fetchPhotosFor(
    rawNames: string[],
    options: { deep?: boolean } = {},
  ) {
    const allowDeep = options.deep !== false;
    const names = [
      ...new Set(
        rawNames
          .map(normalizeDishName)
          .filter((name) => name.length >= 2),
      ),
    ];
    if (names.length === 0) return;

    const toFetch: string[] = [];
    const cachedNow: DishPhotoLookup = {};
    for (const name of names) {
      const key = dishLookupKey(name);
      if (photoCacheRef.current.has(key)) {
        cachedNow[name] = photoCacheRef.current.get(key) ?? null;
      } else {
        toFetch.push(name);
      }
    }
    // Re-apply known photos too: rows created later (like a pasted list) may
    // reuse a dish name that was already looked up earlier in this session.
    if (Object.keys(cachedNow).length > 0) applyPhotoResults(cachedNow);

    if (toFetch.length === 0) {
      if (allowDeep) void deepLookupFor(names);
      return;
    }

    const pendingKeys = new Set(toFetch.map(dishLookupKey));
    setItems((previous) =>
      previous.map((item) => {
        if (!pendingKeys.has(dishLookupKey(item.name))) return item;
        if (item.imageUrl) return item;
        return { ...item, imageStatus: "loading" };
      }),
    );

    await requestDishPhotos(toFetch, applyPhotoResults);

    // Anything still pending either resolved without a chunk or failed
    // transiently, so leave it ready for a retry.
    setItems((previous) =>
      previous.map((item) => {
        if (item.imageStatus !== "loading") return item;
        const key = dishLookupKey(item.name);
        if (!photoCacheRef.current.has(key)) {
          return { ...item, imageStatus: "idle" };
        }
        const url = photoCacheRef.current.get(key);
        return {
          ...item,
          imageUrl: url || "",
          imageStatus: url ? "done" : "none",
        };
      }),
    );

    if (allowDeep) void deepLookupFor(toFetch);
  }

  /** Background LLM-assisted pass for dishes the fast pass could not find. */
  async function deepLookupFor(rawNames: string[]) {
    const names = [
      ...new Set(
        rawNames
          .map(normalizeDishName)
          .filter((name) => name.length >= 2),
      ),
    ];
    const pending = names.filter((name) => {
      const key = dishLookupKey(name);
      if (photoCacheRef.current.get(key)) return false;
      if (deepRequestedRef.current.has(key)) return false;
      return true;
    });
    if (pending.length === 0) return;
    for (const name of pending) {
      deepRequestedRef.current.add(dishLookupKey(name));
    }

    await requestDishPhotos(
      pending,
      (chunk) => {
        const found: DishPhotoLookup = {};
        for (const [name, url] of Object.entries(chunk)) {
          if (url) found[name] = url;
        }
        if (Object.keys(found).length > 0) applyPhotoResults(found);
      },
      { deep: true },
    );
  }

  function updateDishName(id: string, value: string) {
    const cacheKey = dishLookupKey(value);
    const cached = photoCacheRef.current.get(cacheKey);
    setItems((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item;
        if (item.name === value) return item;
        const autoPhoto = item.imageUrl?.startsWith("/dish-photo/") ?? false;
        return {
          ...item,
          name: value,
          imageUrl: cached ?? (autoPhoto ? "" : item.imageUrl),
          imageStatus:
            cached === undefined
              ? autoPhoto
                ? "idle"
                : item.imageStatus
              : cached
                ? "done"
                : "none",
        };
      }),
    );
  }

  async function handleAiFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setAiError(null);
    setAiNotice(null);
    const files = Array.from(fileList);
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    const remaining = Math.max(0, 4 - aiPhotos.length);
    if (remaining === 0) {
      setAiError("You can add up to 4 photos at a time.");
      return;
    }
    const chosen = files.slice(0, remaining);
    if (files.length > remaining) {
      setAiError("Only the first 4 photos are kept.");
    }
    const bad = chosen.find((file) => !allowed.includes(file.type));
    if (bad) {
      setAiError("Use JPEG, PNG or WebP menu photos.");
      return;
    }
    const tooBig = chosen.find((file) => file.size > 15 * 1024 * 1024);
    if (tooBig) {
      setAiError("One photo is over 15 MB. Choose a smaller photo.");
      return;
    }
    setAiBusy(true);
    try {
      const compressed: AiPhoto[] = [];
      for (const file of chosen) {
        try {
          compressed.push(await compressMenuPhoto(file));
        } catch {
          setAiError(`Couldn't read ${file.name}. Try a different photo.`);
        }
      }
      if (compressed.length > 0) {
        setAiPhotos((previous) => [...previous, ...compressed].slice(0, 4));
      }
    } finally {
      setAiBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function runAiScan() {
    if (aiBusy || aiPhotos.length === 0) return;
    setAiError(null);
    setAiNotice(null);
    setAiBusy(true);
    try {
      const response = await fetch("/api/admin/menu-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: aiPhotos.map((photo) => ({
            mimeType: "image/jpeg",
            data: photo.base64,
          })),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        items?: Array<{
          name: string;
          category: string;
          price: number;
          dietary?: string | null;
          tags?: string[];
        }>;
        error?: string;
      } | null;
      if (!response.ok || !payload?.ok || !Array.isArray(payload.items)) {
        setAiError(
          payload?.error ??
            "AI photo scan failed. Try again or add items manually.",
        );
        return;
      }
      const detected: DraftItem[] = payload.items.map((item) => ({
        id: nextDraftItemId(),
        name: item.name,
        category: item.category || "Mains",
        price: String(item.price ?? 0),
        dietary:
          normalizeDietary(item.dietary) ??
          inferDietaryFromName(item.name) ??
          "",
        tags: normalizeMenuTags(item.tags),
        imageUrl: "",
        imageStatus: "loading",
      }));
      if (detected.length === 0) {
        setAiError(
          "No dishes were found in those photos. Try a clearer photo.",
        );
        return;
      }
      setItems(detected);
      setMenuMode("manual");
      setAiNotice(
        `Detected ${detected.length} ${detected.length === 1 ? "dish" : "dishes"} from ${aiPhotos.length} ${aiPhotos.length === 1 ? "photo" : "photos"}. Dish photos are being added below; review food types, tags and prices before continuing.`,
      );
      void fetchPhotosFor(detected.map((item) => item.name));
    } catch {
      setAiError("AI photo scan timed out. Check your connection and try again.");
    } finally {
      setAiBusy(false);
    }
  }

  function toggleItemTag(id: string, tag: MenuTag) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              tags: item.tags.includes(tag)
                ? item.tags.filter((entry) => entry !== tag)
                : [...item.tags, tag],
            }
          : item,
      ),
    );
  }

  function autoInferDietary(id: string, rawName: string) {
    const guessed = inferDietaryFromName(rawName);
    if (!guessed) return;
    setItems((previous) =>
      previous.map((item) =>
        item.id === id && !item.dietary ? { ...item, dietary: guessed } : item,
      ),
    );
  }

  function validItems() {
    return items
      .map((item) => ({
        name: item.name.trim(),
        category: item.category.trim() || "Mains",
        price: Number(item.price),
        dietary: item.dietary || undefined,
        tags: item.tags,
        imageUrl: item.imageUrl?.startsWith("/dish-photo/")
          ? item.imageUrl
          : undefined,
      }))
      .filter(
        (item) =>
          item.name.length > 0 &&
          Number.isFinite(item.price) &&
          item.price >= 0,
      );
  }

  function goNext() {
    setError(null);
    if (step === 1) {
      if (name.trim().length < 2) return setError("Enter the restaurant name.");
      if (phone.trim().length < 6) return setError("Enter a contact phone number.");
      const count = Number(tableCount);
      if (!Number.isInteger(count) || count < 1 || count > 60) {
        return setError("Tables must be a whole number between 1 and 60.");
      }
      if (address.trim().length < 3) return setError("Enter the location or address.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
        return setError("Enter a valid owner email for dashboard login.");
      }
      if (validItems().length === 0) {
        return setError("Add at least one menu item with a name and price.");
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  }

  const itemCount = validItems().length;
  const stepLabels = ["1. Details & Menu", "2. Store Category", "3. Login & QRs"];

  return (
    <form action={formAction} className="ticket rounded-2xl p-5 sm:p-7">
      <input type="hidden" name="itemsJson" value={JSON.stringify(validItems())} readOnly />

      <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {stepLabels.map((label, index) => {
          const number = (index + 1) as 1 | 2 | 3;
          return (
            <li
              key={label}
              className={cn(
                "font-mono",
                step === number ? "text-ink" : "text-ink/35",
              )}
            >
              {label}
              {index < stepLabels.length - 1 && (
                <span className="ml-3 text-ink/20">→</span>
              )}
            </li>
          );
        })}
      </ol>

      {(error || state.status === "error") && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm leading-relaxed text-coral-deep"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {error ?? (state.status === "error" ? state.message : "")}
        </p>
      )}

      <div className={cn("mt-5 space-y-5", step !== 1 && "hidden")}>
        <h2 className="text-xl font-medium text-ink">
          Restaurant details and menu
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="r-name" className={labelClass}>
              Restaurant name
            </label>
            <input
              id="r-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              placeholder="e.g. Spice & Co. Dining"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-phone" className={labelClass}>
              Contact / phone
            </label>
            <input
              id="r-phone"
              name="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={30}
              placeholder="+91 98200 11223"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-tables" className={labelClass}>
              Number of tables
            </label>
            <input
              id="r-tables"
              name="tableCount"
              type="number"
              min={1}
              max={60}
              value={tableCount}
              onChange={(event) => setTableCount(event.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="r-address" className={labelClass}>
              Location / address
            </label>
            <input
              id="r-address"
              name="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              maxLength={200}
              placeholder="e.g. MG Road, Bengaluru"
              className={inputClass}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="r-email" className={labelClass}>
              Owner email (for owner dashboard login)
            </label>
            <input
              id="r-email"
              name="ownerEmail"
              type="email"
              value={ownerEmail}
              onChange={(event) => setOwnerEmail(event.target.value)}
              maxLength={254}
              placeholder="owner@restaurant.com"
              className={inputClass}
              required
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink">Menu items</p>
            <div className="flex gap-1 rounded-lg border border-ink/10 bg-cream/50 p-1">
              {(["manual", "paste", "ai"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setMenuMode(mode);
                    setAiError(null);
                  }}
                  aria-pressed={menuMode === mode}
                  className={cn(
                    "min-h-8 rounded-md px-3 text-xs font-medium transition",
                    menuMode === mode
                      ? "bg-forest-deep text-cream"
                      : "text-ink/55 hover:text-ink",
                  )}
                >
                  {mode === "manual"
                    ? "Manual"
                    : mode === "paste"
                      ? "Paste list"
                      : "AI Photo Scan"}
                </button>
              ))}
            </div>
          </div>

          {aiNotice && (
            <p
              role="status"
              className="mt-3 flex items-start gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-3 py-2 text-xs leading-relaxed text-forest"
            >
              <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {aiNotice}
            </p>
          )}

          {menuMode === "manual" ? (
            <div className="mt-3 space-y-2">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-lg border border-ink/10 bg-cream/30 p-3"
                >
                  <div
                    className="mt-[1.65rem] grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink/10 bg-paper"
                    title={
                      item.imageUrl
                        ? "Dish photo added automatically"
                        : item.imageStatus === "loading"
                          ? "Finding dish photo"
                          : "No dish photo found"
                    }
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : item.imageStatus === "loading" ? (
                      <span
                        className="block h-full w-full animate-shimmer"
                        aria-hidden="true"
                      />
                    ) : (
                      <SparklesIcon
                        className="h-4 w-4 text-ink/20"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_0.7fr_auto] sm:items-end">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor={`item-name-${item.id}`}
                            className="text-[13px] font-medium text-ink/60"
                          >
                            Dish {index + 1}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <DietaryMark
                              dietary={item.dietary || undefined}
                              size="sm"
                            />
                            <select
                              aria-label={`Food type for dish ${index + 1}`}
                              value={item.dietary}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  dietary: event.target
                                    .value as DraftItem["dietary"],
                                })
                              }
                              className="h-6 rounded-md border border-ink/10 bg-paper px-1.5 text-[0.66rem] font-medium text-ink/60 outline-none transition focus:border-forest/40"
                            >
                              <option value="">Food type</option>
                              {DIETARY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <input
                          id={`item-name-${item.id}`}
                          value={item.name}
                          onChange={(event) =>
                            updateDishName(item.id, event.target.value)
                          }
                          onBlur={(event) => {
                            const value = event.target.value;
                            autoInferDietary(item.id, value);
                            if (normalizeDishName(value).length >= 2) {
                              void fetchPhotosFor([value]);
                            }
                          }}
                          maxLength={100}
                          placeholder="Dish name"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`item-cat-${item.id}`} className={labelClass}>
                          Category
                        </label>
                        <input
                          id={`item-cat-${item.id}`}
                          value={item.category}
                          onChange={(event) =>
                            updateItem(item.id, { category: event.target.value })
                          }
                          maxLength={60}
                          placeholder="Mains"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`item-price-${item.id}`} className={labelClass}>
                          Price
                        </label>
                        <input
                          id={`item-price-${item.id}`}
                          type="number"
                          min={0}
                          step="1"
                          value={item.price}
                          onChange={(event) =>
                            updateItem(item.id, { price: event.target.value })
                          }
                          placeholder="280"
                          className={inputClass}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((previous) =>
                            previous.length > 1
                              ? previous.filter((row) => row.id !== item.id)
                              : previous,
                          )
                        }
                        aria-label={`Remove dish ${index + 1}`}
                        className="grid h-10 w-10 place-items-center rounded-lg border border-ink/10 text-ink/40 transition hover:border-coral/30 hover:text-coral-deep"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="mr-0.5 text-[0.66rem] font-medium text-ink/35">
                        Tags
                      </span>
                      {MENU_TAG_OPTIONS.map((option) => {
                        const active = item.tags.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => toggleItemTag(item.id, option.value)}
                            aria-pressed={active}
                            className={cn(
                              "min-h-7 rounded-full border px-2.5 text-[0.68rem] font-medium transition",
                              active
                                ? "border-forest bg-forest/[0.07] text-forest"
                                : "border-ink/10 bg-paper text-ink/45 hover:border-forest/30",
                            )}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setItems((previous) => [...previous, newItem()])}
                  className={buttonClass("secondary", "sm")}
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Add dish
                </button>
                <span className="text-xs text-ink/40">
                  Dish photos and food types are filled automatically. Tags are
                  optional.
                </span>
              </div>
            </div>
          ) : menuMode === "paste" ? (
            <div className="mt-3">
              <label htmlFor="paste-menu" className={labelClass}>
                One dish per line: Name, Category, Price, Food type (optional)
              </label>
              <textarea
                id="paste-menu"
                value={pasteText}
                onChange={(event) => {
                  setPasteText(event.target.value);
                  setItems(parsePastedList(event.target.value));
                }}
                rows={6}
                placeholder={"Paneer Tikka Masala, Mains, 290, Veg\nGarlic Butter Naan, Breads, 75, Veg\nChicken Biryani, Mains, 340, Non-veg"}
                className={`${inputClass} font-mono text-xs`}
              />
              <p className="mt-1.5 text-xs text-ink/45">
                {itemCount} {itemCount === 1 ? "dish" : "dishes"} parsed from
                the list. Dish photos and food types are filled automatically.
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {!aiScanEnabled ? (
                <p className="rounded-lg border border-ink/10 bg-cream/40 px-3 py-3 text-xs leading-relaxed text-ink/55">
                  AI photo scan is not configured on this deployment yet. Add a{" "}
                  <span className="font-mono text-ink/70">GEMINI_API_KEY</span>{" "}
                  environment variable to enable one-click menu import from
                  photos. You can keep adding dishes manually or paste a list.
                </p>
              ) : (
                <>
                  <div className="rounded-xl border border-dashed border-ink/15 bg-cream/30 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={fileInputRef}
                        id="menu-photos"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(event) =>
                          void handleAiFiles(event.target.files)
                        }
                        className="sr-only"
                      />
                      <label
                        htmlFor="menu-photos"
                        className={buttonClass("secondary", "sm", "cursor-pointer")}
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Choose menu photos
                      </label>
                      <span className="text-xs text-ink/45">
                        Up to 4 photos (JPEG, PNG or WebP). Printed or
                        handwritten menus work best.
                      </span>
                    </div>

                    {aiPhotos.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {aiPhotos.map((photo) => (
                          <div
                            key={photo.id}
                            className="relative overflow-hidden rounded-lg border border-ink/10 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.preview}
                              alt={photo.name}
                              className="h-28 w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAiPhotos((previous) =>
                                  previous.filter((row) => row.id !== photo.id),
                                )
                              }
                              aria-label={`Remove ${photo.name}`}
                              className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-md border border-ink/15 bg-paper/95 text-ink/60 transition hover:text-coral-deep"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {aiError && (
                      <p
                        role="alert"
                        className="mt-3 flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs leading-relaxed text-coral-deep"
                      >
                        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        {aiError}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void runAiScan()}
                        disabled={aiBusy || aiPhotos.length === 0}
                        className={buttonClass("primary", "md")}
                      >
                        <SparklesIcon className="h-4 w-4" />
                        {aiBusy
                          ? "Reading menu photos…"
                          : "Detect menu items with AI"}
                      </button>
                      <span className="text-xs text-ink/45">
                        {aiPhotos.length} of 4 photos added
                      </span>
                    </div>
                    <p className="mt-3 text-[0.7rem] leading-relaxed text-ink/40">
                      Photos are sent to Google Gemini only to extract dish
                      names, categories, prices, food types and tags. Detected
                      dishes are shown as editable rows so you can fix anything
                      before saving.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={cn("mt-5 space-y-4", step !== 2 && "hidden")}>
        <h2 className="text-xl font-medium text-ink">Store category</h2>
        <p className="max-w-xl text-sm leading-relaxed text-ink/55">
          Pick the type of place for this menu. It is shown to you in the
          restaurant list and used as the venue badge.
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {STORE_CATEGORIES.map((option) => (
            <label
              key={option}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition",
                storeCategory === option
                  ? "border-forest bg-forest/[0.05] font-medium text-ink"
                  : "border-ink/10 text-ink/60 hover:border-ink/25",
              )}
            >
              <input
                type="radio"
                name="storeCategory"
                value={option}
                checked={storeCategory === option}
                onChange={() => setStoreCategory(option)}
                className="accent-[#16382b]"
              />
              {option}
            </label>
          ))}
        </div>
        <div className="rounded-xl border border-ink/10 bg-cream/40 p-4 text-sm">
          <p className="font-medium text-ink">{name || "New restaurant"}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink/55">
            {storeCategory} · {Number(tableCount) || 0} tables · {itemCount}{" "}
            menu items · {phone || "No phone"} · {address || "No address"}
          </p>
        </div>
      </div>

      <div className={cn("mt-5 space-y-4", step !== 3 && "hidden")}>
        <h2 className="text-xl font-medium text-ink">
          Owner login and table QRs
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-ink/55">
          The owner signs in at <span className="font-mono text-xs">/login</span>{" "}
          with this email (password, magic link or Google). Leave the password
          blank and we will generate one for you and show it once.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className={labelClass}>Owner email</p>
            <p className="flex min-h-10 items-center rounded-lg border border-ink/10 bg-cream/40 px-3.5 text-sm text-ink">
              {ownerEmail}
            </p>
          </div>
          <div>
            <label htmlFor="r-password" className={labelClass}>
              Owner password (optional)
            </label>
            <input
              id="r-password"
              name="ownerPassword"
              type="text"
              value={ownerPassword}
              onChange={(event) => setOwnerPassword(event.target.value)}
              maxLength={100}
              autoComplete="new-password"
              placeholder="Leave blank to generate"
              className={inputClass}
            />
          </div>
        </div>
        <div className="rounded-xl border border-ink/10 bg-cream/40 p-4 text-xs leading-relaxed text-ink/55">
          <p className="text-sm font-medium text-ink">
            {name || "New restaurant"}
          </p>
          <p className="mt-1">
            {storeCategory} · {Number(tableCount) || 0} tables · {itemCount}{" "}
            menu items · {address || "No address"}
          </p>
          <p className="mt-1">
            Creates the venue, {Number(tableCount) || 0} table QR codes, the
            menu and an active Restaurant plan workspace for the owner.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5">
        {step === 1 ? (
          <Link href="/admin/restaurants" className={buttonClass("secondary", "md")}>
            Cancel
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((current) => (current === 3 ? 2 : 1));
            }}
            className={buttonClass("secondary", "md")}
          >
            Back
          </button>
        )}

        <div className={step === 3 ? "hidden" : undefined}>
          <button
            type="button"
            onClick={goNext}
            className={buttonClass("primary", "md")}
          >
            {step === 1 ? "Proceed to store category" : "Proceed to login & QRs"}
            <ArrowRightIcon className="arrow-step h-4 w-4" />
          </button>
        </div>
        <div className={step === 3 ? undefined : "hidden"}>
          <button
            type="submit"
            disabled={pending}
            className={buttonClass("primary", "md")}
          >
            {pending
              ? "Creating restaurant…"
              : "Create restaurant & generate QRs"}
          </button>
        </div>
      </div>
    </form>
  );
}
