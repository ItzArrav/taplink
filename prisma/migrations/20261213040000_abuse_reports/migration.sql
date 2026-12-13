-- Abuse reports for the trust & safety form.
CREATE TABLE "abuse_reports" (
    "id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "code" TEXT,
    "reason" TEXT NOT NULL,
    "email" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "abuse_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "abuse_reports_status_created_at_idx" ON "abuse_reports"("status", "created_at" DESC);
