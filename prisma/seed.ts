import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PASSWORD = "TapLink-Test-2026!";

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // --- Users ---------------------------------------------------------------
  // Never update an existing password hash. Re-seeding a live database must
  // not reset credentials that an owner or staff member has changed.
  const admin =
    (await prisma.user.findUnique({
      where: { email: "admin@taplink.test" },
    })) ??
    (await prisma.user.create({
      data: {
        email: "admin@taplink.test",
        passwordHash,
        role: "superadmin",
      },
    }));

  const owner =
    (await prisma.user.findUnique({
      where: { email: "owner@cafelumen.test" },
    })) ??
    (await prisma.user.create({
      data: {
        email: "owner@cafelumen.test",
        passwordHash,
        role: "owner",
      },
    }));

  await prisma.user.findUnique({ where: { email: "reseller@taplink.test" } }).then(
    (existing) =>
      existing ??
      prisma.user.create({
        data: {
          email: "reseller@taplink.test",
          passwordHash,
          role: "reseller",
        },
      }),
  );

  // --- Organization & branches --------------------------------------------
  const organization = await prisma.organization.upsert({
    where: { slug: "grand-hospitality" },
    create: {
      ownerId: owner.id,
      name: "Grand Hospitality",
      slug: "grand-hospitality",
    },
    update: {
      ownerId: owner.id,
      name: "Grand Hospitality",
    },
  });

  const mainBranch = await prisma.branch.upsert({
    where: { slug: "grand-hotel" },
    create: {
      organizationId: organization.id,
      name: "The Grand Hotel",
      slug: "grand-hotel",
      address: "12 Marine Drive",
    },
    update: {
      organizationId: organization.id,
      name: "The Grand Hotel",
      address: "12 Marine Drive",
    },
  });

  const terraceBranch = await prisma.branch.upsert({
    where: { slug: "grand-hotel-terrace" },
    create: {
      organizationId: organization.id,
      name: "The Grand Hotel · Terrace",
      slug: "grand-hotel-terrace",
      address: "Rooftop, 12 Marine Drive",
    },
    update: {
      organizationId: organization.id,
      name: "The Grand Hotel · Terrace",
      address: "Rooftop, 12 Marine Drive",
    },
  });

  const venue = await prisma.venue.upsert({
    where: { slug: "grand-hotel" },
    create: {
      ownerId: owner.id,
      organizationId: organization.id,
      branchId: mainBranch.id,
      name: "The Grand Hotel",
      slug: "grand-hotel",
      tagline: "Hotel order | Google Review Stands | Smart Tap",
      bannerUrl:
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=80",
      upiVpa: "thegrandhotel@upi",
    },
    update: {
      ownerId: owner.id,
      organizationId: organization.id,
      branchId: mainBranch.id,
      name: "The Grand Hotel",
      tagline: "Hotel order | Google Review Stands | Smart Tap",
    },
  });

  // The restaurant module is a separate plan. Keep the seeded demo usable by
  // giving the demo owner an active Restaurant workspace.
  const demoWorkspace = await prisma.workspace.upsert({
    where: { slug: "grand-hotel-workspace" },
    create: {
      ownerId: owner.id,
      name: "The Grand Hotel",
      slug: "grand-hotel-workspace",
    },
    update: { ownerId: owner.id, name: "The Grand Hotel" },
  });
  await prisma.subscription.upsert({
    where: { workspaceId: demoWorkspace.id },
    create: {
      workspaceId: demoWorkspace.id,
      planTier: "restaurant",
      billingCycle: "monthly",
      status: "active",
      linkLimit: 3,
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
    update: {
      planTier: "restaurant",
      status: "active",
      linkLimit: 3,
    },
  });

  // Hardware catalogue. Prices are indicative and editable from the database
  // until the client finalises hardware pricing.
  const hardwareProducts = [
    {
      slug: "nfc-card",
      name: "NFC Tap Card",
      description: "PVC card with a permanent TapLink code.",
      price: 149,
      wholesalePrice: 89,
      unit: "card",
      imageUrl: "/hardware/nfc-card.jpg",
      sortOrder: 1,
    },
    {
      slug: "table-standee",
      name: "Table Standee",
      description: "Acrylic standee for tables and counters.",
      price: 249,
      wholesalePrice: 159,
      unit: "standee",
      imageUrl: "/hardware/table-standee.jpg",
      sortOrder: 2,
    },
    {
      slug: "keychain-tag",
      name: "Keychain Tap Tag",
      description: "Pocket-sized NFC tag for keys and bags.",
      price: 99,
      wholesalePrice: 59,
      unit: "tag",
      imageUrl: "/hardware/keychain-tag.jpg",
      sortOrder: 3,
    },
    {
      slug: "bulk-pack-25",
      name: "Bulk pack · 25 cards",
      description: "25 NFC cards for teams, print shops and resellers.",
      price: 2999,
      wholesalePrice: 1999,
      unit: "pack",
      imageUrl: "/hardware/bulk-pack-25.jpg",
      sortOrder: 4,
    },
  ];

  for (const product of hardwareProducts) {
    await prisma.hardwareProduct.upsert({
      where: { slug: product.slug },
      create: product,
      update: product,
    });
  }

  // A second branch keeps the branch switcher useful in local demos without
  // changing the primary venue that all existing flows depend on.
  const terraceVenue = await prisma.venue.upsert({
    where: { slug: "grand-hotel-terrace" },
    create: {
      ownerId: owner.id,
      organizationId: organization.id,
      branchId: terraceBranch.id,
      name: "The Grand Hotel · Terrace",
      slug: "grand-hotel-terrace",
      tagline: "Rooftop dining | Smart Tap",
      currency: "INR",
      upiVpa: "thegrandhotel@upi",
    },
    update: {
      ownerId: owner.id,
      organizationId: organization.id,
      branchId: terraceBranch.id,
      name: "The Grand Hotel · Terrace",
    },
  });

  const tables = [
    { name: "Table 1", code: "grand01", zone: "Ground floor" },
    { name: "Table 2", code: "grand02", zone: "Ground floor" },
    { name: "Table 3", code: "grand03", zone: "Terrace" },
  ];

  for (const table of tables) {
    await prisma.venueTable.upsert({
      where: { code: table.code },
      create: {
        venueId: venue.id,
        name: table.name,
        code: table.code,
        zone: table.zone,
      },
      update: {
        venueId: venue.id,
        name: table.name,
        zone: table.zone,
      },
    });
  }

  await prisma.venueTable.upsert({
    where: { code: "terrace01" },
    create: {
      venueId: terraceVenue.id,
      name: "Terrace 1",
      code: "terrace01",
      zone: "Rooftop",
    },
    update: {
      venueId: terraceVenue.id,
      name: "Terrace 1",
      zone: "Rooftop",
    },
  });

  const drinks = await prisma.menuCategory.upsert({
    where: {
      venueId_name: {
        venueId: venue.id,
        name: "Drinks",
      },
    },
    create: {
      venueId: venue.id,
      name: "Drinks",
      sortOrder: 1,
    },
    update: {
      sortOrder: 1,
    },
  });

  const meals = await prisma.menuCategory.upsert({
    where: {
      venueId_name: {
        venueId: venue.id,
        name: "Meals",
      },
    },
    create: {
      venueId: venue.id,
      name: "Meals",
      sortOrder: 2,
    },
    update: {
      sortOrder: 2,
    },
  });

  const desserts = await prisma.menuCategory.upsert({
    where: {
      venueId_name: {
        venueId: venue.id,
        name: "Desserts",
      },
    },
    create: {
      venueId: venue.id,
      name: "Desserts",
      sortOrder: 3,
    },
    update: {
      sortOrder: 3,
    },
  });

  const menuItems: Array<{
    categoryId: string;
    name: string;
    description: string;
    price: number;
    imageUrl: string;
    sortOrder: number;
  }> = [
    {
      categoryId: drinks.id,
      name: "Fresh Mint Mojito",
      description: "Fresh mint leaves & lime with sparkling soda.",
      price: 140,
      imageUrl:
        "https://images.unsplash.com/photo-1551538827-9c037cb4f32a?auto=format&fit=crop&w=400&q=80",
      sortOrder: 1,
    },
    {
      categoryId: drinks.id,
      name: "Cold Coffee with Ice Cream",
      description: "Espresso blended with vanilla gelato and ice.",
      price: 140,
      imageUrl:
        "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=400&q=80",
      sortOrder: 2,
    },
    {
      categoryId: drinks.id,
      name: "Fresh Lime Soda",
      description: "Sweet or salted, served over crushed ice.",
      price: 90,
      imageUrl:
        "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80",
      sortOrder: 3,
    },
    {
      categoryId: drinks.id,
      name: "Masala Chai",
      description: "Assam tea brewed with ginger and cardamom.",
      price: 50,
      imageUrl:
        "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=400&q=80",
      sortOrder: 4,
    },
    {
      categoryId: meals.id,
      name: "Classic Veg Burger",
      description: "Crispy patty, cheddar, lettuce and house sauce.",
      price: 180,
      imageUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80",
      sortOrder: 1,
    },
    {
      categoryId: meals.id,
      name: "Paneer Tikka",
      description: "Charred paneer with peppers, onion and mint chutney.",
      price: 220,
      imageUrl:
        "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=400&q=80",
      sortOrder: 2,
    },
    {
      categoryId: meals.id,
      name: "Margherita Pizza",
      description: "San Marzano tomato, fresh mozzarella and basil.",
      price: 260,
      imageUrl:
        "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=400&q=80",
      sortOrder: 3,
    },
    {
      categoryId: meals.id,
      name: "Creamy Alfredo Pasta",
      description: "Fettuccine tossed in parmesan cream sauce.",
      price: 240,
      imageUrl:
        "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=400&q=80",
      sortOrder: 4,
    },
    {
      categoryId: desserts.id,
      name: "Chocolate Brownie",
      description: "Warm brownie with a fudge centre.",
      price: 120,
      imageUrl:
        "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=400&q=80",
      sortOrder: 1,
    },
    {
      categoryId: desserts.id,
      name: "Vanilla Bean Ice Cream",
      description: "Two scoops of slow-churned vanilla.",
      price: 80,
      imageUrl:
        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=400&q=80",
      sortOrder: 2,
    },
  ];

  // Create-only for availability: a re-seed must not put sold-out items back
  // on the menu or overwrite other live edits.
  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: {
        venueId_name: {
          venueId: venue.id,
          name: item.name,
        },
      },
      create: {
        venueId: venue.id,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl,
        sortOrder: item.sortOrder,
        available: true,
      },
      update: {
        categoryId: item.categoryId,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl,
        sortOrder: item.sortOrder,
      },
    });
  }

  const staffSeeds = [
    {
      name: "Riya Sharma",
      email: "waiter@cafelumen.test",
      phone: "+919876500001",
      role: "waiter",
      permissions: ["orders", "billing"],
      pin: "4821",
    },
    {
      name: "Arjun Mehta",
      email: "chef@cafelumen.test",
      phone: "+919876500002",
      role: "chef",
      permissions: ["kitchen"],
      pin: "5732",
    },
    {
      name: "Neha Kapoor",
      email: "cashier@cafelumen.test",
      phone: "+919876500003",
      role: "cashier",
      permissions: ["billing"],
      pin: "6943",
    },
    {
      name: "Vikram Rao",
      email: "manager@cafelumen.test",
      phone: "+919876500004",
      role: "manager",
      permissions: ["orders", "kitchen", "billing", "menu", "team"],
      pin: "7185",
    },
  ];

  for (const seed of staffSeeds) {
    // Never touch an existing staff record or its PIN/password hash.
    const existingStaff = await prisma.venueStaff.findUnique({
      where: { email: seed.email },
    });
    if (existingStaff) continue;

    let staffUser = await prisma.user.findUnique({
      where: { email: seed.email },
    });

    if (!staffUser) {
      staffUser = await prisma.user.create({
        data: {
          email: seed.email,
          passwordHash,
          role: "staff",
        },
      });
    }

    const pinHash = await bcrypt.hash(seed.pin, 10);

    await prisma.venueStaff.create({
      data: {
        venueId: venue.id,
        userId: staffUser.id,
        name: seed.name,
        email: seed.email,
        phone: seed.phone,
        role: seed.role,
        permissions: seed.permissions,
        pinHash,
        active: true,
      },
    });
  }

  console.log("Seed complete.");
  console.log(`Admin: ${admin.email}`);
  console.log(`Owner: ${owner.email}`);
  console.log(`Organization: ${organization.name}`);
  console.log(`Branch: ${mainBranch.name}`);
  console.log(`Venue: ${venue.name}`);
  console.log(`Second branch: ${terraceBranch.name}`);
  console.log("Staff: waiter@cafelumen.test PIN 4821");
  console.log("Staff: chef@cafelumen.test PIN 5732");
  console.log("Staff: cashier@cafelumen.test PIN 6943");
  console.log("Staff: manager@cafelumen.test PIN 7185");
  console.log("Reseller: reseller@taplink.test");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
