-- Phase 7: emails are case-insensitive. New sign-ups are lower-cased by the API;
-- this converts any existing mixed-case emails so they can still log in.
-- Fails safely (unique index) if two accounts differ only by case.
UPDATE "User" SET "email" = LOWER("email") WHERE "email" <> LOWER("email");
