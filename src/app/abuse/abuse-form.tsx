"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertIcon, CheckCircleIcon } from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
  selectClass,
  textareaClass,
} from "@/components/ui/styles";
import { reportAbuse, type AbuseState } from "./actions";

const initialState: AbuseState = { status: "idle" };

const REASONS = [
  { value: "phishing", label: "Phishing or fake login" },
  { value: "malware", label: "Malware or malicious download" },
  { value: "spam", label: "Spam or scam offer" },
  { value: "impersonation", label: "Impersonating a brand or person" },
  { value: "other", label: "Something else" },
];

export function AbuseForm() {
  const [state, formAction] = useActionState(reportAbuse, initialState);

  if (state.status === "success") {
    return (
      <div className="rounded-[2rem] border border-forest/20 bg-paper p-6 text-center shadow-soft sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-forest/10 text-forest">
          <CheckCircleIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-4 font-display text-3xl text-ink">
          Report received.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/55">
          Thanks for flagging this. We review abuse reports and can block a
          destination at any time. If you shared personal details with the page,
          change those passwords and contact your bank.
        </p>
        <Link href="/" className={buttonClass("primary", "md", "mt-5")}>
          Back to TapLink
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="rounded-[2rem] border border-ink/10 bg-paper p-5 shadow-soft sm:p-7"
    >
      {state.status === "error" && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{state.message}</p>
        </div>
      )}

      <div>
        <label htmlFor="url" className={labelClass}>
          Link or destination
        </label>
        <input
          id="url"
          name="url"
          type="url"
          className={inputClass}
          placeholder="https://…"
          required
          maxLength={2048}
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reason" className={labelClass}>
            What is wrong?
          </label>
          <select id="reason" name="reason" className={selectClass} defaultValue="phishing">
            {REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="code" className={labelClass}>
            TapLink code{" "}
            <span className="normal-case tracking-normal text-ink/30">
              (optional)
            </span>
          </label>
          <input
            id="code"
            name="code"
            className={inputClass}
            placeholder="e.g. lumen"
            maxLength={24}
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="email" className={labelClass}>
          Your email{" "}
          <span className="normal-case tracking-normal text-ink/30">
            (optional)
          </span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className={inputClass}
          autoComplete="email"
          maxLength={254}
        />
      </div>

      <div className="mt-3">
        <label htmlFor="message" className={labelClass}>
          Details{" "}
          <span className="normal-case tracking-normal text-ink/30">
            (optional)
          </span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          className={textareaClass}
          maxLength={1000}
          placeholder="What happened when you opened it?"
        />
      </div>

      <SubmitButton
        variant="primary"
        size="lg"
        pendingLabel="Sending report…"
        className="mt-5 w-full"
      >
        Report abuse
      </SubmitButton>
      <p className={hintClass}>
        Reports are reviewed by the TapLink team. For emergencies, contact local
        authorities first.
      </p>
    </form>
  );
}
