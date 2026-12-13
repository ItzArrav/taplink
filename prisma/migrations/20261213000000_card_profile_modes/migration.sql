-- Card profile modes: vCard and social hub destinations are rendered by the
-- app instead of being redirected to an external URL.
ALTER TABLE "cards" ADD COLUMN "vcard_data" JSONB;
ALTER TABLE "cards" ADD COLUMN "hub_data" JSONB;
