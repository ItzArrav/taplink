"use client";

import { useActionState, useEffect, useState } from "react";
import {
  updateAdminCard,
  type AdminCardState,
} from "@/app/admin/(protected)/cards/[id]/actions";
import {
  AlertIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
} from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  hintClass,
  inputClass,
  labelClass,
  selectClass,
} from "@/components/ui/styles";
import { REDIRECT_LINK_TYPES, LINK_TYPE_META } from "@/lib/links";
import type { AdminCardDetailRow } from "@/types/database";

const initialState: AdminCardState = { status: "idle" };

type FormFields = {
  label: string;
  ownerEmail: string;
  status: "unassigned" | "active" | "disabled";
  linkType: string;
  destinationUrl: string;
};

function fieldsFromCard(card: AdminCardDetailRow): FormFields {
  return {
    label: card.label ?? "",
    ownerEmail: card.owner_email ?? "",
    status: card.status,
    linkType: card.link_type ?? "",
    destinationUrl: card.destination_url ?? "",
  };
}

export function AdminCardForm({ card }: { card: AdminCardDetailRow }) {
  const [state, formAction] = useActionState(updateAdminCard, initialState);
  const [fields, setFields] = useState<FormFields>(() => fieldsFromCard(card));

  // Revalidated server data replaces the form values after a save.
  useEffect(() => {
    setFields(fieldsFromCard(card));
  }, [card]);

  function update<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="cardId" value={card.id} />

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="label" className={labelClass}>
            Card label
          </label>
          <input
            id="label"
            name="label"
            value={fields.label}
            onChange={(event) => update("label", event.target.value)}
            maxLength={80}
            placeholder="Google review â€” CafÃ© Lumen"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="ownerEmail" className={labelClass}>
            Owner email
          </label>
          <input
            id="ownerEmail"
            name="ownerEmail"
            type="email"
            value={fields.ownerEmail}
            onChange={(event) => update("ownerEmail", event.target.value)}
            placeholder="owner@example.com"
            className={inputClass}
            maxLength={254}
          />
          <p className={hintClass}>
            The owner must have signed in once so a profile exists.
          </p>
        </div>
        <div>
          <label htmlFor="status" className={labelClass}>
            Status
          </label>
          <select
            id="status"
            name="status"
            value={fields.status}
            onChange={(event) =>
              update("status", event.target.value as FormFields["status"])
            }
            className={selectClass}
          >
            <option value="unassigned">Unassigned</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
          <p className={hintClass}>
            Unassigning clears the owner, label, type and destination.
          </p>
        </div>
        <div>
          <label htmlFor="linkType" className={labelClass}>
            Link type
          </label>
          <select
            id="linkType"
            name="linkType"
            value={fields.linkType}
            onChange={(event) => update("linkType", event.target.value)}
            className={selectClass}
          >
            <option value="">No type / raw URL</option>
            {REDIRECT_LINK_TYPES.map((type) => (
              <option key={type} value={type}>
                {LINK_TYPE_META[type].label}
              </option>
            ))}
          </select>
          <p className={hintClass}>
            Metadata only; the destination URL is what redirects.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="destinationUrl" className={labelClass}>
          Destination URL
        </label>
        <input
          id="destinationUrl"
          name="destinationUrl"
          type="url"
          value={fields.destinationUrl}
          onChange={(event) => update("destinationUrl", event.target.value)}
          placeholder="https://g.page/r/.../review, https://maps.google.com/..., or ChIJ..."
          className={inputClass}
          maxLength={2048}
          inputMode="url"
        />
        <p className={hintClass}>
          For Google Review, paste a direct review/Maps link or a Place ID
          (ChIJ...). Direct links are used as-is; Place IDs become Google&apos;s
          official write-review URL. Other link types accept only http(s) URLs.
          Leave empty to show the setup page.
        </p>
        {card.destination_url && (
          <a
            href={card.destination_url}
            target="_blank"
            rel="noreferrer nofollow"
            className="mt-2 inline-flex items-center gap-1 break-all text-[0.68rem] font-semibold text-forest underline decoration-forest/25 underline-offset-2"
          >
            <ExternalLinkIcon className="h-3 w-3 shrink-0" />
            Current destination
          </a>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-ink/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-[0.68rem] leading-relaxed text-ink/35">
          Setting status to Disabled stops the redirect immediately and shows a
          friendly page to visitors.
        </p>
        <SubmitButton variant="primary" size="md" pendingLabel="Savingâ€¦">
          Save card
        </SubmitButton>
      </div>
    </form>
  );
}
