-- The package price the customer agreed to. A later change of the package does not change it.
ALTER TABLE "Order"
  ADD COLUMN "agreed_price" DOUBLE PRECISION,
  ADD COLUMN "agreed_currency" TEXT;

-- What was agreed earlier is not known any more: bookings that exist already keep the price of today.
UPDATE "Order" o
SET "agreed_price" = p."finalPrice", "agreed_currency" = p."currency"
FROM "ProviderServicePackage" p
WHERE p."id" = o."matchedPackageId"
  AND o."status" IN ('contracted', 'paid', 'in_progress', 'completed', 'disputed', 'closed');
