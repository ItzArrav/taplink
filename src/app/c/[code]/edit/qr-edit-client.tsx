"use client";

import { useActionState } from "react";
import { AlertIcon, CheckCircleIcon, LockIcon } from "@/components/icons";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import {
  saveQrDestination,
  unlockQrEdit,
  type QrEditState,
} from "./actions";

const idle: QrEditState = { status: "idle" };

export function QrPinForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(unlockQrEdit, idle);

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="code" value={code} />
      {state.status === "error" && <ErrorNote message={state.message} />}
      <div>
        <label htmlFor="pin" className={labelClass}>
          Edit PIN
        </label>
        <input
          id="pin"
          name="pin"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{4,8}"
          required
          maxLength={8}
          placeholder="4-digit PIN"
          className={`${inputClass} font-mono tracking-[0.3em]`}
        />
        <p className="mt-1.5 text-xs leading-relaxed text-ink/45">
          Enter the PIN printed with this QR to change where it points.
        </p>
      </div>
      <button
        type="submit"
        disabled={pending}
        className={buttonClass("primary", "md", "w-full")}
      >
        <LockIcon className="h-4 w-4" />
        {pending ? "Checking…" : "Unlock QR editor"}
      </button>
    </form>
  );
}

export function QrDestinationForm({
  code,
  categoryLabel,
  inputLabel,
  placeholder,
  initialDestination,
  initialLabel,
}: {
  code: string;
  categoryLabel: string;
  inputLabel: string;
  placeholder: string;
  initialDestination: string;
  initialLabel: string;
}) {
  const [state, action, pending] = useActionState(saveQrDestination, idle);

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="code" value={code} />
      {state.status === "error" && <ErrorNote message={state.message} />}
      {state.status === "success" && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg border border-forest/20 bg-forest/[0.05] px-3 py-2 text-sm leading-relaxed text-forest"
        >
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {state.message}
        </p>
      )}

      <div>
        <label htmlFor="destination" className={labelClass}>
          {inputLabel}
        </label>
        <input
          id="destination"
          name="destination"
          type="text"
          required
          maxLength={1024}
          defaultValue={initialDestination}
          placeholder={placeholder}
          className={inputClass}
        />
        <p className="mt-1.5 text-xs leading-relaxed text-ink/45">
          Changes go live as soon as you save. The printed QR stays the same.
        </p>
      </div>

      <div>
        <label htmlFor="qr-label" className={labelClass}>
          Label <span className="font-normal text-ink/35">(optional)</span>
        </label>
        <input
          id="qr-label"
          name="label"
          type="text"
          maxLength={60}
          defaultValue={initialLabel}
          placeholder={`e.g. Counter pack · ${categoryLabel}`}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={buttonClass("primary", "md", "w-full")}
      >
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-sm leading-relaxed text-coral-deep"
    >
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      {message}
    </p>
  );
}
