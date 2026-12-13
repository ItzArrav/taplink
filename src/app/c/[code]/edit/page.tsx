import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Triple-tapping a card lands here. The editor is gated by the owner's normal
 * session (magic link or password), matching the "password-protected editor"
 * behaviour in the product plan.
 */
export default async function CardEditorEntry({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = code.toLowerCase();

  const user = await getAuthUser();
  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(`/c/${normalized}/edit`)}`,
    );
  }

  const card = await prisma.card.findUnique({
    where: { code: normalized },
    select: { id: true, ownerId: true },
  });

  if (card && card.ownerId === user.id) {
    redirect(`/dashboard/cards/${card.id}`);
  }

  redirect("/dashboard");
}
