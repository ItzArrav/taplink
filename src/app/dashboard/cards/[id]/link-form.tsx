"use client";

import { useActionState, useMemo, useState } from "react";
import {
  updateCardLink,
  type SaveLinkState,
} from "@/app/dashboard/cards/[id]/actions";
import {
  AlertIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
  GoogleIcon,
  InstagramIcon,
  LinkIcon,
  MenuIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/styles";
import {
  buildCardDestination,
  extractGooglePlaceId,
  LINK_TYPES,
  LINK_TYPE_META,
  LinkInputError,
  parseInstagramDestination,
  parseWhatsAppDestination,
  type CardLinkInput,
  type LinkType,
} from "@/lib/links";
import { cn } from "@/lib/cn";
import type { MyCardRow } from "@/types/database";

const initialState: SaveLinkState = { status: "idle" };

type Fields = {
  placeIdOrUrl: string;
  phone: string;
  message: string;
  username: string;
  url: string;
};

function initialFields(card: MyCardRow): Fields {
  const destination = card.destination_url ?? "";
  const whatsapp = parseWhatsAppDestination(destination);
  return {
    placeIdOrUrl:
      card.link_type === "google_review"
        ? extractGooglePlaceId(destination) ?? destination
        : "",
    phone: card.link_type === "whatsapp" ? whatsapp.phone : "",
    message: card.link_type === "whatsapp" ? whatsapp.message : "",
    username:
      card.link_type === "instagram"
        ? parseInstagramDestination(destination)
        : "",
    url:
      card.link_type === "menu" || card.link_type === "custom"
        ? destination
        : "",
  };
}

function LinkTypeOption({
  type,
  active,
  onClick,
}: {
  type: LinkType;
  active: boolean;
  onClick: () => void;
}) {
  const icon =
    type === "google_review" ? (
      <GoogleIcon className="h-4.5 w-4.5" />
    ) : type === "whatsapp" ? (
      <WhatsAppIcon className="h-4.5 w-4.5" />
    ) : type === "instagram" ? (
      <InstagramIcon className="h-4.5 w-4.5" />
    ) : type === "menu" ? (
      <MenuIcon className="h-4.5 w-4.5" />
    ) : (
      <LinkIcon className="h-4.5 w-4.5" />
    );

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition",
        active
          ? "border-forest-deep bg-forest-deep text-cream shadow-sm"
          : "border-ink/10 bg-white/50 text-ink/55 hover:border-ink/20 hover:bg-white/80",
      )}
    >
      <span className={active ? "text-lime" : "text-forest"}>{icon}</span>
      <span className="text-[0.7rem] font-bold leading-tight">
        {LINK_TYPE_META[type].shortLabel}
      </span>
    </button>
  );
}

export function LinkForm({ card }: { card: MyCardRow }) {
  const [state, formAction] = useActionState(updateCardLink, initialState);
  const [linkType, setLinkType] = useState<LinkType>(
    (card.link_type as LinkType | null) ?? "google_review",
  );
  const [label, setLabel] = useState(card.label ?? "");
  const [fields, setFields] = useState<Fields>(() => initialFields(card));

  function updateField<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  const input = useMemo<CardLinkInput | null>(() => {
    switch (linkType) {
      case "google_review":
        return fields.placeIdOrUrl.trim()
          ? { linkType, placeIdOrUrl: fields.placeIdOrUrl }
          : null;
      case "whatsapp":
        return fields.phone.trim()
          ? { linkType, phone: fields.phone, message: fields.message }
          : null;
      case "instagram":
        return fields.username.trim()
          ? { linkType, username: fields.username }
          : null;
      case "menu":
        return fields.url.trim() ? { linkType, url: fields.url } : null;
      case "custom":
        return fields.url.trim() ? { linkType, url: fields.url } : null;
    }
  }, [linkType, fields]);

  const preview = useMemo(() => {
    if (!input) return { url: null as string | null, error: null as string | null };
    try {
      return {
        url: buildCardDestination(input).destinationUrl,
        error: null as string | null,
      };
    } catch (error) {
      return {
        url: null as string | null,
        error:
          error instanceof LinkInputError
            ? error.message
            : "This destination isn't valid yet.",
      };
    }
  }, [input]);

  const destinationLabel = LINK_TYPE_META[linkType].label;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="cardId" value={card.id} />
      <input type="hidden" name="linkType" value={linkType} />

      {state.status === "error" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{state.message}</p>
        </div>
      )}
      {state.status === "success" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-forest/20 bg-forest/[0.06] px-4 py-3 text-sm text-forest">
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{state.message}</p>
        </div>
      )}

      <div>
        <p className={labelClass}>Destination type</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {LINK_TYPES.map((type) => (
            <LinkTypeOption
              key={type}
              type={type}
              active={linkType === type}
              onClick={() => setLinkType(type)}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-ink/10 bg-cream/40 p-4 sm:p-5">
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-ink/40">
          {destinationLabel} details
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink/40">
          {LINK_TYPE_META[linkType].description}
        </p>

        <div className="mt-4 space-y-4">
          {linkType === "google_review" && (
            <div>
              <label htmlFor="placeIdOrUrl" className={labelClass}>
                Google Review link or Place ID
              </label>
              <input
                id="placeIdOrUrl"
                name="placeIdOrUrl"
                value={fields.placeIdOrUrl}
                onChange={(event) =>
                  updateField("placeIdOrUrl", event.target.value)
                }
                placeholder={LINK_TYPE_META.google_review.placeholder}
                className={inputClass}
                maxLength={2048}
                autoComplete="off"
                spellCheck={false}
              />
              <p className={hintClass}>
                Paste a direct Google review link (like{" "}
                <span className="font-mono text-[0.68rem]">g.page/.../review</span>
                ), a Google Maps link, or a Place ID like{" "}
                <span className="font-mono text-[0.68rem]">ChIJ...</span>. Direct
                links are used as-is; Place IDs become Google&apos;s official
                write-review URL.{" "}
                <a
                  href="https://developers.google.com/maps/documentation/places/web-service/place-id"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-forest underline decoration-forest/25 underline-offset-2"
                >
                  Find your Place ID
                </a>
                .
              </p>
            </div>
          )}

          {linkType === "whatsapp" && (
            <>
              <div>
                <label htmlFor="phone" className={labelClass}>
                  WhatsApp number
                </label>
                <input
                  id="phone"
                  name="phone"
                  value={fields.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder={LINK_TYPE_META.whatsapp.placeholder}
                  className={inputClass}
                  inputMode="tel"
                  autoComplete="tel"
                />
                <p className={hintClass}>
                  Include the country code. We&apos;ll create a wa.me link
                  automatically.
                </p>
              </div>
              <div>
                <label htmlFor="message" className={labelClass}>
                  Pre-filled message{" "}
                  <span className="normal-case tracking-normal text-ink/30">
                    (optional)
                  </span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  value={fields.message}
                  onChange={(event) => updateField("message", event.target.value)}
                  placeholder="Hi! I'd like to book a table for…"
                  className={textareaClass}
                  rows={3}
                  maxLength={1000}
                />
                <p className={hintClass}>
                  {fields.message.length}/1,000 characters
                </p>
              </div>
            </>
          )}

          {linkType === "instagram" && (
            <div>
              <label htmlFor="username" className={labelClass}>
                Instagram username
              </label>
              <input
                id="username"
                name="username"
                value={fields.username}
                onChange={(event) => updateField("username", event.target.value)}
                placeholder={LINK_TYPE_META.instagram.placeholder}
                className={inputClass}
                autoComplete="off"
                spellCheck={false}
                maxLength={60}
              />
              <p className={hintClass}>
                Letters, numbers, periods and underscores. We&apos;ll add
                instagram.com/ for you.
              </p>
            </div>
          )}

          {(linkType === "menu" || linkType === "custom") && (
            <div>
              <label htmlFor="url" className={labelClass}>
                {linkType === "menu" ? "Menu URL or PDF" : "Destination URL"}
              </label>
              <input
                id="url"
                name="url"
                type="url"
                value={fields.url}
                onChange={(event) => updateField("url", event.target.value)}
                placeholder={LINK_TYPE_META[linkType].placeholder}
                className={inputClass}
                inputMode="url"
                autoComplete="url"
                maxLength={2048}
              />
              <p className={hintClass}>
                Only http(s) links are accepted. javascript: and other unsafe
                schemes are blocked.
              </p>
            </div>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="label" className={labelClass}>
          Card label{" "}
          <span className="normal-case tracking-normal text-ink/30">
            (optional)
          </span>
        </label>
        <input
          id="label"
          name="label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Google review — Café Lumen"
          className={inputClass}
          maxLength={80}
        />
        <p className={hintClass}>
          A private name to help you recognize this card. Not shown to guests.
        </p>
      </div>

      <div className="rounded-2xl bg-forest-deep p-4 text-cream sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-cream/40">
            Destination preview
          </p>
          {preview.url && (
            <a
              href={preview.url}
              target="_blank"
              rel="noreferrer nofollow"
              className={buttonClass(
                "dark-outline",
                "sm",
                "h-8 px-3 text-[0.65rem]",
              )}
            >
              Test
              <ExternalLinkIcon className="h-3 w-3" />
            </a>
          )}
        </div>
        <p className="mt-2 min-h-[1.5rem] break-all font-mono text-[0.7rem] leading-relaxed text-lime/90">
          {preview.url ??
            (preview.error
              ? preview.error
              : "Your safe, permanent destination will appear here.")}
        </p>
        {linkType === "google_review" && preview.url && (
          <p className="mt-2 flex items-center gap-1.5 text-[0.65rem] text-cream/40">
            <GoogleIcon className="h-3.5 w-3.5" />
            {extractGooglePlaceId(fields.placeIdOrUrl)
              ? "Place ID converted to Google's official review form."
              : "Direct review or Maps link will be used as-is."}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[0.68rem] text-ink/35">
          Changes apply instantly. The printed card stays the same.
        </p>
        <SubmitButton
          variant="primary"
          size="md"
          pendingLabel="Saving destination…"
        >
          Save destination
        </SubmitButton>
      </div>
    </form>
  );
}
