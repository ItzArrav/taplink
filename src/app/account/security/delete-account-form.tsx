"use client";

import { useActionState, useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { deleteAccountAction, type DeleteAccountState } from "./actions";

const initialState: DeleteAccountState = { status: "idle" };

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(
    deleteAccountAction,
    initialState,
  );
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-xl border border-coral/20 bg-coral/[0.03] p-5">
      <p className="text-xs font-medium text-coral-deep">Danger zone</p>
      <h2 className="mt-1 text-lg font-semibold text-ink">Delete account</h2>
      <p className="mt-2 text-xs leading-relaxed text-ink/50">
        Your venues stop taking orders, open guest sessions close, and every
        card you own is permanently disabled. Invoices, bills and billing
        history are retained for tax and audit.
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={buttonClass("danger", "sm", "mt-4")}
        >
          Delete my account
        </button>
      ) : (
        <form action={action} className="mt-4 space-y-3">
          {state.status === "error" && (
            <p
              role="alert"
              className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-xs text-coral-deep"
            >
              {state.message}
            </p>
          )}

          <div>
            <label htmlFor="delete-password" className={labelClass}>
              Confirm your password
            </label>
            <input
              id="delete-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="delete-confirmation" className={labelClass}>
              Type DELETE
            </label>
            <input
              id="delete-confirmation"
              name="confirmation"
              type="text"
              autoComplete="off"
              required
              maxLength={6}
              placeholder="DELETE"
              className={`${inputClass} font-mono tracking-widest`}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className={buttonClass("accent", "sm")}
            >
              {pending ? "Deleting…" : "Permanently delete account"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className={buttonClass("secondary", "sm")}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
