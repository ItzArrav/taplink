import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type HardwareProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  wholesalePrice: number | null;
  unit: string;
  imageUrl: string | null;
};

export async function listHardwareProducts(): Promise<HardwareProductRow[]> {
  const rows = await prisma.hardwareProduct.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    wholesalePrice: row.wholesalePrice ? Number(row.wholesalePrice) : null,
    unit: row.unit,
    imageUrl: row.imageUrl,
  }));
}

export type HardwareOrderItemInput = {
  productId: string;
  quantity: number;
};

export async function createHardwareOrder(input: {
  customerName: string;
  email: string;
  phone: string;
  company?: string;
  address: string;
  notes?: string;
  items: HardwareOrderItemInput[];
  resellerId?: string | null;
  useWholesale?: boolean;
}): Promise<{ orderNo: number; total: number }> {
  const cleaned = input.items
    .map((item) => ({
      productId: item.productId,
      quantity: Math.trunc(item.quantity),
    }))
    .filter((item) => item.quantity > 0);

  if (cleaned.length === 0) {
    throw new Error("Choose at least one item.");
  }

  const products = await prisma.hardwareProduct.findMany({
    where: {
      id: { in: cleaned.map((item) => item.productId) },
      active: true,
    },
  });
  const byId = new Map(products.map((product) => [product.id, product]));

  let total = 0;
  const snapshot = cleaned.map((item) => {
    const product = byId.get(item.productId);
    if (!product) throw new Error("One of the items is no longer available.");

    const unitPrice =
      input.useWholesale && product.wholesalePrice
        ? Number(product.wholesalePrice)
        : Number(product.price);
    const lineTotal = unitPrice * item.quantity;
    total += lineTotal;

    return {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
    };
  });

  const order = await prisma.hardwareOrder.create({
    data: {
      customerName: input.customerName,
      email: input.email,
      phone: input.phone,
      company: input.company || null,
      address: input.address,
      notes: input.notes || null,
      total: new Prisma.Decimal(total),
      items: snapshot as Prisma.InputJsonValue,
      resellerId: input.resellerId || null,
    },
    select: { orderNo: true },
  });

  return { orderNo: order.orderNo, total };
}

export type HardwareOrderRow = {
  id: string;
  orderNo: number;
  customerName: string;
  email: string;
  phone: string;
  company: string | null;
  address: string;
  notes: string | null;
  status: string;
  paymentStatus: string;
  total: number;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  createdAt: string;
};

export async function listHardwareOrders(): Promise<HardwareOrderRow[]> {
  const rows = await prisma.hardwareOrder.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return rows.map((row) => ({
    id: row.id,
    orderNo: row.orderNo,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    company: row.company,
    address: row.address,
    notes: row.notes,
    status: row.status,
    paymentStatus: row.paymentStatus,
    total: Number(row.total),
    items: Array.isArray(row.items)
      ? (row.items as HardwareOrderRow["items"])
      : [],
    createdAt: row.createdAt.toISOString(),
  }));
}
