"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertIcon, ArrowRightIcon, CheckCircleIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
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
};

function newItem(): DraftItem {
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: "",
    category: "Mains",
    price: "",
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
    items.push({
      id: Math.random().toString(36).slice(2, 9),
      name,
      category,
      price,
    });
  }
  return items;
}

export function NewRestaurantWizard() {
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
  const [menuMode, setMenuMode] = useState<"manual" | "paste">("manual");
  const [items, setItems] = useState<DraftItem[]>([newItem()]);
  const [pasteText, setPasteText] = useState("");
  const [copied, setCopied] = useState(false);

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

  function validItems() {
    return items
      .map((item) => ({
        name: item.name.trim(),
        category: item.category.trim() || "Mains",
        price: Number(item.price),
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
              {(["manual", "paste"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMenuMode(mode)}
                  aria-pressed={menuMode === mode}
                  className={cn(
                    "min-h-8 rounded-md px-3 text-xs font-medium transition",
                    menuMode === mode
                      ? "bg-forest-deep text-cream"
                      : "text-ink/55 hover:text-ink",
                  )}
                >
                  {mode === "manual" ? "Manual" : "Paste list"}
                </button>
              ))}
            </div>
          </div>

          {menuMode === "manual" ? (
            <div className="mt-3 space-y-2">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="grid gap-2 rounded-lg border border-ink/10 bg-cream/30 p-3 sm:grid-cols-[1.4fr_1fr_0.7fr_auto] sm:items-end"
                >
                  <div>
                    <label htmlFor={`item-name-${item.id}`} className={labelClass}>
                      Dish {index + 1}
                    </label>
                    <input
                      id={`item-name-${item.id}`}
                      value={item.name}
                      onChange={(event) =>
                        updateItem(item.id, { name: event.target.value })
                      }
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
              ))}
              <button
                type="button"
                onClick={() => setItems((previous) => [...previous, newItem()])}
                className={buttonClass("secondary", "sm")}
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add dish
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <label htmlFor="paste-menu" className={labelClass}>
                One dish per line: Name, Category, Price
              </label>
              <textarea
                id="paste-menu"
                value={pasteText}
                onChange={(event) => {
                  setPasteText(event.target.value);
                  setItems(parsePastedList(event.target.value));
                }}
                rows={6}
                placeholder={"Paneer Tikka Masala, Mains, 290\nGarlic Butter Naan, Breads, 75\nCold Coffee Frappe, Beverages, 160"}
                className={`${inputClass} font-mono text-xs`}
              />
              <p className="mt-1.5 text-xs text-ink/45">
                {itemCount} {itemCount === 1 ? "dish" : "dishes"} parsed from
                the list.
              </p>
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
