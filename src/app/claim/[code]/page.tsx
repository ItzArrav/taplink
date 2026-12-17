import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { TapCardVisual } from "@/components/tap-card";
import { LoginForm } from "@/components/auth/login-form";
import { isEmailDeliveryConfigured } from "@/lib/notifications";
import { isGoogleAuthConfigured } from "@/lib/google-auth";
import { ClaimForm } from "@/app/claim/[code]/claim-form";
import {
  ArrowRightIcon,
  CheckIcon,
  GoogleIcon,
  LockIcon,
  NfcIcon,
  QrCodeIcon,
} from "@/components/icons";
import { buttonClass } from "@/components/ui/styles";
import { getAuthUser, getCurrentProfile } from "@/lib/auth";
import { buildShortUrl, getBaseUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Claim your card",
  robots: { index: false, follow: false },
};

export default async function ClaimPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toLowerCase();
  const query = await searchParams;
  const emailEnabled = isEmailDeliveryConfigured();

  if (!/^(?:\d{1,12}|[a-z0-9]{6,8})$/.test(code)) {
    redirect("/unavailable?reason=unknown");
  }

  let card: { id: string; ownerId: string | null; status: string } | null =
    null;

  try {
    card = await prisma.card.findUnique({
      where: { code },
      select: { id: true, ownerId: true, status: true },
    });
  } catch (error) {
    console.error("Claim page lookup failed", error);
    redirect("/unavailable?reason=error");
  }

  if (!card) {
    redirect("/unavailable?reason=unknown&code=" + encodeURIComponent(code));
  }
  if (card.status === "disabled") {
    redirect("/unavailable?reason=disabled&code=" + encodeURIComponent(code));
  }

  const user = await getAuthUser();
  const profile = await getCurrentProfile();

  // Already owned by this user: take them to the card editor.
  if (user && card.ownerId === user.id) {
    redirect(`/dashboard/cards/${card.id}`);
  }

  const baseUrl = await getBaseUrl();
  const shortUrl = buildShortUrl(baseUrl, code);
  const isUnassigned = card.status === "unassigned";

  if (!isUnassigned) {
    return (
      <div className="flex min-h-screen flex-col bg-cream">
        <header className="container-page flex h-20 items-center justify-between">
          <Logo />
          <Link
            href="/"
            className="text-xs font-semibold text-ink/40 transition hover:text-ink"
          >
            Back to home
          </Link>
        </header>
        <main
          id="main"
          className="container-page flex flex-1 items-center justify-center py-12"
        >
          <div className="w-full max-w-lg rounded-xl border border-ink/10 bg-paper/85 p-7 text-center shadow-sm sm:p-10">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest/10 text-forest">
              <LockIcon className="h-6 w-6" />
            </span>
            <p className="mt-5 text-[0.66rem] font-semibold text-ink/40">
              Card {code}
            </p>
            <h1 className="mt-2 text-3xl text-ink">
              This card is already claimed.
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink/50">
              It belongs to another TapLink owner. If you think this is a
              mistake, contact the business that gave you the card.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href="/" className={buttonClass("primary", "md")}>
                Go to TapLink
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=/dashboard"
                className={buttonClass("secondary", "md")}
              >
                Owner sign in
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="container-page flex h-[4.5rem] items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="text-xs font-semibold text-ink/40 transition hover:text-ink"
        >
          Back to home
        </Link>
      </header>

      <main id="main" className="container-page flex flex-1 items-center py-8 sm:py-12">
        <div className="grid w-full overflow-hidden rounded-xl border border-ink/10 bg-paper/80 shadow-sm lg:grid-cols-[1fr_0.9fr]">
          <div className="flex items-center p-6 sm:p-10 lg:p-12">
            <div className="mx-auto w-full max-w-md">
              <div className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-forest/[0.06] px-3 py-1.5 text-[0.64rem] font-semibold text-forest">
                <span className="h-1.5 w-1.5 rounded-full bg-forest" />
                Unclaimed card · {code}
              </div>
              <h1 className="mt-4 text-balance text-[2.6rem] leading-[1.02] text-ink sm:text-[3.2rem]">
                This card is ready to be yours.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-ink/55">
                Claim it once and it&apos;s linked to your account. Then set a
                destination — starting with your Google review page — and change
                it whenever you like.
              </p>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
                {[
                  { icon: <QrCodeIcon className="h-4 w-4" />, label: "Scan" },
                  { icon: <NfcIcon className="h-4 w-4" />, label: "Tap" },
                  { icon: <GoogleIcon className="h-4 w-4" />, label: "Review" },
                ].map((item, index) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 rounded-2xl border border-ink/10 bg-white/50 px-3 py-2.5 text-xs font-semibold text-ink/55"
                  >
                    <span className="text-forest">{item.icon}</span>
                    <span>
                      <span className="mr-1 font-mono text-[0.7rem] text-ink/30">
                        0{index + 1}
                      </span>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-7">
                {user && profile ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-forest/15 bg-forest/[0.04] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-forest">
                        <CheckIcon className="h-4 w-4" />
                        You&apos;re signed in
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink/45">
                        Claiming is instant and free. Your card will stay on this
                        account unless a superadmin moves it.
                      </p>
                    </div>
                    <ClaimForm code={code} email={profile.email} />
                    <form action="/auth/signout?next=/" method="post">
                      <button
                        type="submit"
                        className="w-full text-center text-xs font-semibold text-ink/35 transition hover:text-ink/60"
                      >
                        Not you? Sign out
                      </button>
                    </form>
                  </div>
                ) : (
                  <div>
                    <h2 className=" text-2xl text-ink">
                      Claim with a magic link.
                    </h2>
                    <p className="mt-1.5 text-sm text-ink/45">
                      {emailEnabled
                        ? "No password. We'll email you a link that signs you in and brings you straight back here."
                        : "Sign in with your account password to claim this card."}
                    </p>
                    <div className="mt-5">
                      <LoginForm
                        next={`/claim/${code}`}
                        initialError={query.error?.slice(0, 240)}
                        emailEnabled={emailEnabled}
                        passwordEnabled={
                          process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN ===
                          "true"
                        }
                        googleEnabled={isGoogleAuthConfigured()}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <aside className="relative hidden overflow-hidden bg-forest-deep p-8 text-cream lg:flex lg:flex-col lg:justify-center xl:p-10">
            <div className="relative">
              <TapCardVisual
                code={code}
                qrValue={shortUrl}
                label="This card. Your next link."
                status="waiting"
                statusLabel="Waiting to be claimed"
              />
              <div className="mt-6 rounded-2xl border border-cream/10 bg-cream/[0.06] p-4">
                <p className="text-[0.7rem] font-semibold text-cream/35">
                  Permanent short link
                </p>
                <p className="mt-1.5 break-all font-mono text-xs text-cream/65">
                  {shortUrl.replace(/^https?:\/\//, "")}
                </p>
              </div>
              <p className="mt-5 max-w-xs text-sm leading-relaxed text-cream/45">
                The QR code and NFC tag already point here. Claiming changes the
                account behind it — not the card in your hand.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
