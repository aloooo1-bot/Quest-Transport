import type { PrismaClient } from "@prisma/client";

// Adds a spread of UNPAID (sent) invoices across every aging bucket so the
// Invoicing page's bucketing, overdue flags, "who owes what", and factoring are
// all visible. Idempotent: marks its loads with notes "aging-demo" and skips if
// they already exist. Called from seed.ts and runnable standalone.

const day = 86400000;
const daysAgo = (n: number) => new Date(Date.now() - n * day);
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function addAgingInvoiceDemo(prisma: PrismaClient) {
  if ((await prisma.load.count({ where: { notes: "aging-demo" } })) > 0) return 0;

  const [trucks, brokers] = await Promise.all([
    prisma.truck.findMany({ orderBy: { unitNumber: "asc" } }),
    prisma.broker.findMany(),
  ]);
  if (trucks.length === 0 || brokers.length === 0) return 0;
  const byBroker = (name: string) => brokers.find((b) => b.companyName === name) ?? brokers[0];

  // [origin/dest, miles, rate, days-since-issued, broker terms, factored?]
  const rows = [
    { dc: "South Bend", ds: "IN", loaded: 95, rate: 480, issued: 8, terms: 30, broker: "Midwest Freight Solutions" }, // current, not overdue
    { dc: "Kalamazoo", ds: "MI", loaded: 140, rate: 720, issued: 26, terms: 30, broker: "RoadLink Brokerage" }, // current, due soon
    { dc: "Fort Wayne", ds: "IN", loaded: 160, rate: 760, issued: 42, terms: 30, broker: "Great Lakes Logistics" }, // 31–60, overdue
    { dc: "Grand Rapids", ds: "MI", loaded: 178, rate: 910, issued: 50, terms: 45, broker: "Apex Load Partners", factored: true }, // 31–60, overdue, factored
    { dc: "Indianapolis", ds: "IN", loaded: 185, rate: 880, issued: 72, terms: 30, broker: "Apex Load Partners" }, // 61–90, overdue
    { dc: "Lansing", ds: "MI", loaded: 215, rate: 1080, issued: 105, terms: 30, broker: "Great Lakes Logistics" }, // 90+, overdue
  ];

  const year = new Date().getFullYear();
  const prefix = `Q-${year}-`;
  let n = await prisma.load.count({ where: { loadNumber: { startsWith: prefix } } });

  for (let i = 0; i < rows.length; i++) {
    const d = rows[i];
    const truck = trucks[i % trucks.length];
    const broker = byBroker(d.broker);
    const tripMiles = d.loaded * 2;
    n++;
    const loadNumber = `${prefix}${String(n).padStart(4, "0")}`;
    const issueDate = daysAgo(d.issued);
    const dueDate = new Date(issueDate.getTime() + d.terms * day);

    const load = await prisma.load.create({
      data: {
        loadNumber,
        brokerId: broker.id,
        driverId: truck.assignedDriverId,
        truckId: truck.id,
        originCity: "Chicago",
        originState: "IL",
        destCity: d.dc,
        destState: d.ds,
        equipmentType: "DRY_VAN",
        weightLbs: 24000,
        loadedMiles: d.loaded,
        tripMiles,
        agreedRate: d.rate,
        ratePerMile: r2(d.rate / tripMiles),
        pickupStart: daysAgo(d.issued + 1),
        deliveryStart: daysAgo(d.issued + 1),
        status: "INVOICED",
        deliveredAt: daysAgo(d.issued + 1),
        podReceivedAt: daysAgo(d.issued),
        notes: "aging-demo",
        createdAt: daysAgo(d.issued + 2),
      },
    });

    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${loadNumber}`,
        loadId: load.id,
        brokerId: broker.id,
        amount: d.rate,
        issueDate,
        dueDate,
        status: "SENT",
        paidAt: null,
        factored: !!d.factored,
        factoringCompany: d.factored ? "RTS Financial" : null,
        factoringAdvancePct: d.factored ? 90 : null,
      },
    });

    await prisma.iftaMile.createMany({
      data: [
        { loadId: load.id, state: "IL", miles: r2(tripMiles * 0.45) },
        { loadId: load.id, state: d.ds, miles: r2(tripMiles * 0.55) },
      ],
    });
  }
  return rows.length;
}
