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
  NfcIcon,
  PlusIcon,
  TrashIcon,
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
import { parseHubData, parseVcardData } from "@/lib/profiles";
import { cn } from "@/lib/cn";
import type { MyCardRow } from "@/types/database";

const initialState: SaveLinkState = { status: "idle" };

type Fields = {
  placeIdOrUrl: string;
  phone: string;
  message: string;
  username: string;
  url: string;
  vcardName: string;
  vcardTitle: string;
  vcardCompany: string;
  vcardPhone: string;
  vcardEmail: string;
  vcardWebsite: string;
  vcardAddress: string;
  hubTitle: string;
};

type HubLinkField = { label: string; url: string };

function initialFields(card: MyCardRow): Fields {
  const destination = card.destination_url ?? "";
  const whatsapp = parseWhatsAppDestination(destination);
  const vcard = parseVcardData(card.vcard_data);
  const hub = parseHubData(card.hub_data);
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
    vcardName: vcard?.name ?? "",
    vcardTitle: vcard?.title ?? "",
    vcardCompany: vcard?.company ?? "",
    vcardPhone: vcard?.phone ?? "",
    vcardEmail: vcard?.email ?? "",
    vcardWebsite: vcard?.website ?? "",
    vcardAddress: vcard?.address ?? "",
    hubTitle: hub?.title ?? "",
  };
}

function initialHubLinks(card: MyCardRow): HubLinkField[] {
  const hub = parseHubData(card.hub_data);
  return hub?.links.length ? hub.links : [{ label: "", url: "" }];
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
    ) : type === "vcard" ? (
      <NfcIcon className="h-4.5 w-4.5" />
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
  const [hubLinks, setHubLinks] = useState<HubLinkField[]>(() =>
    initialHubLinks(card),
  );

  function updateField<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function updateHubLink(
    index: number,
    key: keyof HubLinkField,
    value: string,
  ) {
    setHubLinks((current) =>
      current.map((link, linkIndex) =>
        linkIndex === index ? { ...link, [key]: value } : link,
      ),
    );
  }

  function removeHubLink(index: number) {
    setHubLinks((current) =>
      current.length === 1
        ? [{ label: "", url: "" }]
        : current.filter((_, linkIndex) => linkIndex !== index),
    );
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
      case "vcard":
        return fields.vcardName.trim()
          ? {
              linkType,
              name: fields.vcardName,
              title: fields.vcardTitle,
              company: fields.vcardCompany,
              phone: fields.vcardPhone,
              email: fields.vcardEmail,
              website: fields.vcardWebsite,
              address: fields.vcardAddress,
            }
          : null;
      case "hub":
        return fields.hubTitle.trim() &&
          hubLinks.some((link) => link.label.trim() && link.url.trim())
          ? { linkType, title: fields.hubTitle, links: hubLinks }
          : null;
      case "custom":
        return fields.url.trim() ? { linkType, url: fields.url } : null;
    }
  }, [linkType, fields, hubLinks]);

  const preview = useMemo(() => {
    if (linkType === "vcard" || linkType === "hub") {
      if (!input) {
        return { url: null as string | null, error: null as string | null };
      }
      return {
        url: `/${linkType === "vcard" ? "v" : "h"}/${card.code}`,
        error: null as string | null,
      };
    }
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
  }, [input, linkType, card.code]);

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
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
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

          {linkType === "vcard" && (
            <>
              <div>
                <label htmlFor="vcardName" className={labelClass}>
                  Name
                </label>
                <input
                  id="vcardName"
                  name="vcardName"
                  value={fields.vcardName}
                  onChange={(event) =>
                    updateField("vcardName", event.target.value)
                  }
                  placeholder="Aarav Sharma"
                  className={inputClass}
                  maxLength={80}
                  autoComplete="name"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vcardTitle" className={labelClass}>
                    Job title{" "}
                    <span className="normal-case tracking-normal text-ink/30">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="vcardTitle"
                    name="vcardTitle"
                    value={fields.vcardTitle}
                    onChange={(event) =>
                      updateField("vcardTitle", event.target.value)
                    }
                    placeholder="Founder"
                    className={inputClass}
                    maxLength={120}
                    autoComplete="organization-title"
                  />
                </div>
                <div>
                  <label htmlFor="vcardCompany" className={labelClass}>
                    Company{" "}
                    <span className="normal-case tracking-normal text-ink/30">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="vcardCompany"
                    name="vcardCompany"
                    value={fields.vcardCompany}
                    onChange={(event) =>
                      updateField("vcardCompany", event.target.value)
                    }
                    placeholder="Café Lumen"
                    className={inputClass}
                    maxLength={120}
                    autoComplete="organization"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vcardPhone" className={labelClass}>
                    Phone{" "}
                    <span className="normal-case tracking-normal text-ink/30">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="vcardPhone"
                    name="vcardPhone"
                    value={fields.vcardPhone}
                    onChange={(event) =>
                      updateField("vcardPhone", event.target.value)
                    }
                    placeholder="+91 98765 43210"
                    className={inputClass}
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={40}
                  />
                </div>
                <div>
                  <label htmlFor="vcardEmail" className={labelClass}>
                    Email{" "}
                    <span className="normal-case tracking-normal text-ink/30">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="vcardEmail"
                    name="vcardEmail"
                    type="email"
                    value={fields.vcardEmail}
                    onChange={(event) =>
                      updateField("vcardEmail", event.target.value)
                    }
                    placeholder="hello@cafelumen.com"
                    className={inputClass}
                    inputMode="email"
                    autoComplete="email"
                    maxLength={254}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="vcardWebsite" className={labelClass}>
                  Website{" "}
                  <span className="normal-case tracking-normal text-ink/30">
                    (optional)
                  </span>
                </label>
                <input
                  id="vcardWebsite"
                  name="vcardWebsite"
                  type="url"
                  value={fields.vcardWebsite}
                  onChange={(event) =>
                    updateField("vcardWebsite", event.target.value)
                  }
                  placeholder="https://cafelumen.com"
                  className={inputClass}
                  inputMode="url"
                  autoComplete="url"
                  maxLength={2048}
                />
              </div>
              <div>
                <label htmlFor="vcardAddress" className={labelClass}>
                  Address{" "}
                  <span className="normal-case tracking-normal text-ink/30">
                    (optional)
                  </span>
                </label>
                <input
                  id="vcardAddress"
                  name="vcardAddress"
                  value={fields.vcardAddress}
                  onChange={(event) =>
                    updateField("vcardAddress", event.target.value)
                  }
                  placeholder="12 Marine Drive, Mumbai"
                  className={inputClass}
                  autoComplete="street-address"
                  maxLength={300}
                />
              </div>
              <p className={hintClass}>
                Add at least one of phone, email, or website. The tap opens a
                contact page with call, email and save-contact buttons.
              </p>
            </>
          )}

          {linkType === "hub" && (
            <>
              <div>
                <label htmlFor="hubTitle" className={labelClass}>
                  Hub title
                </label>
                <input
                  id="hubTitle"
                  name="hubTitle"
                  value={fields.hubTitle}
                  onChange={(event) =>
                    updateField("hubTitle", event.target.value)
                  }
                  placeholder="Café Lumen"
                  className={inputClass}
                  maxLength={80}
                />
                <p className={hintClass}>
                  Shown at the top of the public links page.
                </p>
              </div>
              <div>
                <p className={labelClass}>Links</p>
                <div className="space-y-2.5">
                  {hubLinks.map((link, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-2xl border border-ink/10 bg-white/50 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-center"
                    >
                      <input
                        aria-label={`Link ${index + 1} label`}
                        value={link.label}
                        onChange={(event) =>
                          updateHubLink(index, "label", event.target.value)
                        }
                        placeholder="Instagram"
                        className={inputClass}
                        maxLength={60}
                      />
                      <input
                        aria-label={`Link ${index + 1} URL`}
                        type="url"
                        value={link.url}
                        onChange={(event) =>
                          updateHubLink(index, "url", event.target.value)
                        }
                        placeholder="https://instagram.com/cafelumen"
                        className={inputClass}
                        maxLength={2048}
                      />
                      <button
                        type="button"
                        onClick={() => removeHubLink(index)}
                        aria-label={`Remove link ${index + 1}`}
                        className="grid h-10 w-10 place-items-center rounded-full border border-ink/10 text-ink/40 transition hover:border-coral/30 hover:text-coral"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={hubLinks.length >= 12}
                    onClick={() =>
                      setHubLinks((current) => [
                        ...current,
                        { label: "", url: "" },
                      ])
                    }
                    className={buttonClass("secondary", "sm")}
                  >
                    <PlusIcon className="h-4 w-4" />
                    Add link
                  </button>
                  <span className="text-[0.68rem] text-ink/35">
                    {hubLinks.length}/12 links
                  </span>
                </div>
                <input
                  type="hidden"
                  name="hubLinks"
                  value={JSON.stringify(hubLinks)}
                />
                <p className={hintClass}>
                  Only http(s) links are accepted. Each opens in a new tab.
                </p>
              </div>
            </>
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
            {linkType === "vcard" || linkType === "hub"
              ? "Public page preview"
              : "Destination preview"}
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
