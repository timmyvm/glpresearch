import type { Prisma } from "@/generated/prisma/client";
import { isOrderStatus } from "@/lib/orders";

export type OrderFilters = { q?: string; status?: string; claimed?: string };

/** Shared filter logic for the orders table and the CSV export. */
export function orderWhere({ q, status, claimed }: OrderFilters): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (claimed === "1") {
    where.status = "PENDING_PAYMENT";
    where.paymentClaimedAt = { not: null };
  } else if (status && isOrderStatus(status)) {
    where.status = status;
  }
  const term = q?.trim();
  if (term) {
    where.OR = [
      { number: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { shipFirstName: { contains: term, mode: "insensitive" } },
      { shipLastName: { contains: term, mode: "insensitive" } },
      { user: { is: { firstName: { contains: term, mode: "insensitive" } } } },
      { user: { is: { lastName: { contains: term, mode: "insensitive" } } } },
    ];
  }
  return where;
}
