"use client";

import { useActionState, useState } from "react";
import {
  sendMagicLink,
  signInWithPassword,
  type LoginState,
} from "@/app/login/actions";
import {
  MailIcon,
  CheckCircleIcon,
  ArrowRightIcon,
  AlertIcon,
  LockIcon,
  GoogleIcon,
} from "@/components/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass, inputClass, labelClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";

const initialState: LoginState = { status: "idle" };

function EmailField({ id }: { id: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        Email address
      </label>
      <div className="relative">
        <MailIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink/30" />
        <input
          id={id}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@cafelumen.com"
          className={`${inputClass} pl-11`}
        />
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-coral/20 bg-coral/[0.06] px-4 py-3 text-sm text-coral-deep">
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

export function LoginForm({
  next,
  initialError,
  admin = false,
  passwordEnabled = false,
  emailEnabled = true,
  googleEnabled = false,
}: {
  next: string;
  initialError?: string | null;
  admin?: boolean;
  passwordEnabled?: boolean;
  emailEnabled?: boolean;
  googleEnabled?: boolean;
}) {
  const [mode, setMode] = useState<"magic" | "password">(
    emailEnabled || !passwordEnabled ? "magic" : "password",
  );
  const [magicState, magicAction] = useActionState(
    sendMagicLink,
    initialState,
  );
  const [passwordState, passwordAction] = useActionState(
    signInWithPassword,
    initialState,
  );

  const activeState = mode === "password" ? passwordState : magicState;
  const errorMessage =
    activeState.status === "error"
      ? activeState.message
      : mode === "magic"
        ? initialError || null
        : null;

  const methodToggle = passwordEnabled && emailEnabled ? (
    <div
      role="group"
      aria-label="Sign-in method"
      className="mb-6 grid grid-cols-2 gap-1 rounded-2xl border border-ink/10 bg-cream/70 p-1 text-sm font-semibold"
    >
      <button
        type="button"
        onClick={() => setMode("magic")}
        aria-pressed={mode === "magic"}
        className={cn(
          "rounded-xl px-3 py-2 transition",
          mode === "magic"
            ? "bg-white text-ink shadow-sm"
            : "text-ink/45 hover:text-ink",
        )}
      >
        Magic link
      </button>
      <button
        type="button"
        onClick={() => setMode("password")}
        aria-pressed={mode === "password"}
        className={cn(
          "rounded-xl px-3 py-2 transition",
          mode === "password"
            ? "bg-white text-ink shadow-sm"
            : "text-ink/45 hover:text-ink",
        )}
      >
        Password
      </button>
    </div>
  ) : null;

  if (mode === "magic" && magicState.status === "sent") {
    return (
      <div>
        {methodToggle}
        <div className="rounded-lg border border-forest/20 bg-forest/[0.04] p-6 sm:p-7">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest text-lime">
            <CheckCircleIcon className="h-6 w-6" />
          </span>
          <h2 className="mt-5 text-2xl text-ink">
            Check your inbox.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/55">
            We sent a magic link to{" "}
            <span className="font-semibold text-ink">{magicState.email}</span>. Open
            it on this device to{" "}
            {admin ? "enter the admin panel" : "manage your cards"}.
          </p>
          <div className="mt-5 rounded-2xl border border-ink/10 bg-white/50 p-4 text-xs leading-relaxed text-ink/45">
            <p className="font-semibold text-ink/65">Can&apos;t find it?</p>
            <p className="mt-1">
              Check spam, or make sure the email is exactly right. Links expire
              after a short while for security.
            </p>
          </div>
          <a
            href={admin ? "/admin/login?new=1" : "/login?new=1"}
            className={buttonClass("secondary", "md", "mt-5 w-full")}
          >
            Use a different email
          </a>
        </div>
      </div>
    );
  }

  return (
    <div>
      {googleEnabled && (
        <div className="mb-6">
          <a
            href={`/auth/google/start?next=${encodeURIComponent(next)}`}
            className={buttonClass("secondary", "lg", "w-full")}
          >
            <GoogleIcon className="h-[18px] w-[18px]" />
            Continue with Google
          </a>
          <div className="mt-5 flex items-center gap-3 text-[11px] text-ink/40">
            <span className="h-px flex-1 bg-ink/10" />
            or
            <span className="h-px flex-1 bg-ink/10" />
          </div>
        </div>
      )}

      {methodToggle}

      {!emailEnabled && passwordEnabled && (
        <p className="mb-4 rounded-lg border border-ink/10 bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink/50">
          Email sign-in isn&apos;t configured on this deployment. Use your
          password to continue.
        </p>
      )}

      {mode === "password" ? (
        <form action={passwordAction} className="space-y-5">
          <input type="hidden" name="next" value={next} />

          {errorMessage && <ErrorBanner message={errorMessage} />}

          <EmailField id="password-email" />

          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <div className="relative">
              <LockIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink/30" />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={256}
                placeholder="Your password"
                className={`${inputClass} pl-11`}
              />
            </div>
          </div>

          <SubmitButton
            variant="primary"
            size="lg"
            pendingLabel="Signing in…"
            className="w-full"
          >
            Sign in with password
            <ArrowRightIcon className="h-4 w-4" />
          </SubmitButton>

          <p className="text-center text-xs leading-relaxed text-ink/35">
            Use the password for your TapLink account.
          </p>
        </form>
      ) : (
        <form action={magicAction} className="space-y-5">
          <input type="hidden" name="next" value={next} />

          {errorMessage && <ErrorBanner message={errorMessage} />}

          <EmailField id="email" />

          <SubmitButton
            variant="primary"
            size="lg"
            pendingLabel="Sending the link…"
            className="w-full"
          >
            Email me a magic link
            <ArrowRightIcon className="h-4 w-4" />
          </SubmitButton>

          <p className="text-center text-xs leading-relaxed text-ink/35">
            {admin ? (
              "Superadmin sign-in only. New accounts are not created from this page."
            ) : (
              <>
                No password to remember. First time here? We&apos;ll create your
                account automatically.
              </>
            )}
          </p>
        </form>
      )}
    </div>
  );
}
