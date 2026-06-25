import { PrismaClient } from "@prisma/client";
import { addAgingInvoiceDemo } from "./aging-demo";

// Seed data for the zero-key MVP. Everything here is editable in Settings — the
// fleet names/trucks are realistic PLACEHOLDERS for Quest Transport; replace them
// with your real roster. Quotes/loads are sample data to demonstrate the flow.

const prisma = new PrismaClient();

const r2 = (n: number) => Math.round(n * 100) / 100;
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86400000);

// Mirror of the rate engine's logic (inlined so the seed has no path-alias deps).
function evaluate(
  offered: number,
  tripMiles: number,
  accept = 2.3,
  counterFloor = 1.9,
  counterRate = 2.4,
) {
  const rpm = offered / tripMiles;
  if (rpm >= accept)
    return { evaluation: "ACCEPT", offeredRpm: r2(rpm), recommendedCounterRate: null as number | null };
  if (rpm >= counterFloor)
    return { evaluation: "COUNTER", offeredRpm: r2(rpm), recommendedCounterRate: r2(counterRate * tripMiles) };
  return { evaluation: "DECLINE", offeredRpm: r2(rpm), recommendedCounterRate: null as number | null };
}

async function main() {
  console.log("Seeding Quest Transport…");

  // ── Clear sample data (idempotent re-seed). Order respects FKs. ──────────────
  await prisma.settlementItem.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.iftaMile.deleteMany();
  await prisma.document.deleteMany();
  await prisma.maintenanceRecord.deleteMany();
  await prisma.load.deleteMany();
  await prisma.quote.deleteMany();
  await prisma.postedLoad.deleteMany();
  await prisma.externalCarrier.deleteMany();
  await prisma.shipper.deleteMany();
  await prisma.broker.deleteMany();
  await prisma.truck.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.complianceDoc.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.dowAdjustment.deleteMany();
  await prisma.laneRule.deleteMany();

  // ── Company profile (singleton) ─────────────────────────────────────────────
  await prisma.companyProfile.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      legalName: "Quest Transport LLC",
      dba: "Quest Transport",
      mcNumber: "MC-1234567",
      dotNumber: "3456789",
      phone: "(312) 555-0142",
      email: "dispatch@questtransport.example",
      addressLine1: "4200 W Industrial Dr",
      city: "Chicago",
      state: "IL",
      zip: "60632",
      insuranceCarrier: "Great West Casualty",
      insurancePolicyNo: "GW-998877",
      cargoCoverage: 100000,
      liabilityCoverage: 1000000,
      insuranceExpiresAt: daysFromNow(120),
      safetyRating: "Satisfactory",
      emailEnabled: true,
      smsEnabled: false,
      notifyEmail: "dispatch@questtransport.example",
      notifyPhone: "+13125550142",
    },
  });

  // ── Pricing settings (singleton) ────────────────────────────────────────────
  await prisma.pricingSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      acceptFloorRpm: 2.3,
      counterFloorRpm: 1.9,
      counterRate: 2.4,
      rpmBasis: "ROUND_TRIP",
      repositionFactor: 1.0,
      driveHoursLimit: 11,
      dutyHoursLimit: 14,
      avgSpeedMph: 50,
      appointmentDwellHours: 2,
      declineSendsCounter: false,
    },
  });

  // Weekend pickups command a premium (example day-of-week adjustment).
  await prisma.dowAdjustment.createMany({
    data: [
      { settingsId: 1, dayOfWeek: 0, acceptAdjustmentRpm: 0.15, counterFloorAdjRpm: 0.15, counterRateAdjRpm: 0.2 }, // Sun
      { settingsId: 1, dayOfWeek: 6, acceptAdjustmentRpm: 0.1, counterFloorAdjRpm: 0.1, counterRateAdjRpm: 0.15 }, // Sat
    ],
  });

  // ── Lane rules (overrides for our core lanes) ───────────────────────────────
  await prisma.laneRule.createMany({
    data: [
      {
        label: "Chicago → Indiana",
        originState: "IL",
        destState: "IN",
        acceptFloorRpm: 2.25,
        counterFloorRpm: 1.85,
        counterRate: 2.35,
        priority: 1,
      },
      {
        label: "Chicago → Michigan",
        originState: "IL",
        destState: "MI",
        acceptFloorRpm: 2.4,
        counterFloorRpm: 2.0,
        counterRate: 2.5,
        priority: 1,
      },
    ],
  });

  // ── Drivers (PLACEHOLDER roster — edit in Settings) ─────────────────────────
  const owners = [
    { name: "Marcus Bell", home: ["Chicago", "IL"], phone: "(312) 555-0111" },
    { name: "Diego Ramirez", home: ["Cicero", "IL"], phone: "(708) 555-0122" },
    { name: "Tomasz Kowalski", home: ["Joliet", "IL"], phone: "(815) 555-0133" },
    { name: "Andre Johnson", home: ["Gary-bound / Hammond", "IL"], phone: "(219) 555-0144" },
  ];

  const driverRecords: { id: number; name: string; split: number }[] = [];

  for (const o of owners) {
    const d = await prisma.driver.create({
      data: {
        name: o.name,
        payType: "OWNER_OP_80_20",
        driverSplitPct: 80,
        homeCity: o.home[0],
        homeState: o.home[1],
        phone: o.phone,
        cdlExpiresAt: daysFromNow(200),
        medCardExpiresAt: daysFromNow(90),
        hoursUsedToday: 0,
      },
    });
    driverRecords.push({ id: d.id, name: d.name, split: 80 });
  }

  const companyDriver = await prisma.driver.create({
    data: {
      name: "Kevin Pierce",
      payType: "COMPANY_60_40",
      driverSplitPct: 60,
      homeCity: "Aurora",
      homeState: "IL",
      phone: "(630) 555-0155",
      cdlExpiresAt: daysFromNow(40), // expiring soon — surfaces on Compliance
      medCardExpiresAt: daysFromNow(15),
      hoursUsedToday: 4, // already worked part of a shift today
    },
  });
  driverRecords.push({ id: companyDriver.id, name: companyDriver.name, split: 60 });

  const ownerSelf = await prisma.driver.create({
    data: {
      name: "J. Orellana (Owner)",
      payType: "OWNER_SELF",
      driverSplitPct: 100,
      homeCity: "Chicago",
      homeState: "IL",
      phone: "(312) 555-0100",
      hoursUsedToday: 0,
    },
  });
  driverRecords.push({ id: ownerSelf.id, name: ownerSelf.name, split: 100 });

  // ── Trucks (one per driver) ─────────────────────────────────────────────────
  const truckSeed = [
    { unit: "101", driverId: driverRecords[0].id, equip: "DRY_VAN", make: "Freightliner", model: "Cascadia", year: 2021 },
    { unit: "102", driverId: driverRecords[1].id, equip: "DRY_VAN", make: "Kenworth", model: "T680", year: 2020 },
    { unit: "103", driverId: driverRecords[2].id, equip: "REEFER", make: "Volvo", model: "VNL", year: 2022 },
    { unit: "104", driverId: driverRecords[3].id, equip: "DRY_VAN", make: "International", model: "LT", year: 2019 },
    { unit: "105", driverId: companyDriver.id, equip: "DRY_VAN", make: "Freightliner", model: "Cascadia", year: 2023 },
    { unit: "106", driverId: ownerSelf.id, equip: "FLATBED", make: "Peterbilt", model: "579", year: 2018 },
  ];

  const trucks: { id: number; unit: string; driverId: number }[] = [];
  for (const t of truckSeed) {
    const truck = await prisma.truck.create({
      data: {
        unitNumber: t.unit,
        label: `Unit ${t.unit}`,
        make: t.make,
        model: t.model,
        year: t.year,
        equipmentType: t.equip,
        homeCity: "Chicago",
        homeState: "IL",
        status: "AVAILABLE",
        monthlyFinancing: 2200,
        fixedMonthlyCost: 1450,
        costPerMile: 0.68,
        assignedDriverId: t.driverId,
      },
    });
    trucks.push({ id: truck.id, unit: t.unit, driverId: t.driverId });
  }

  // ── Brokers ─────────────────────────────────────────────────────────────────
  const brokerData = [
    { companyName: "Midwest Freight Solutions", mc: "MC-445566", contact: "Sarah Kline", email: "sarah@midwestfreight.example", phone: "(312) 555-0201", terms: 30, rating: "PREFERRED" },
    { companyName: "Great Lakes Logistics", mc: "MC-778899", contact: "Tony Marino", email: "tony@gllogistics.example", phone: "(313) 555-0202", terms: 45, rating: "NEUTRAL" },
    { companyName: "RoadLink Brokerage", mc: "MC-112233", contact: "Priya Nair", email: "priya@roadlink.example", phone: "(773) 555-0203", terms: 30, rating: "PREFERRED" },
    { companyName: "Apex Load Partners", mc: "MC-667788", contact: "Greg Olsen", email: "greg@apexload.example", phone: "(630) 555-0204", terms: 60, rating: "CAUTION" },
  ];
  const brokers: { id: number; companyName: string }[] = [];
  for (const b of brokerData) {
    const broker = await prisma.broker.create({
      data: {
        companyName: b.companyName,
        mcNumber: b.mc,
        contactName: b.contact,
        contactEmail: b.email,
        contactPhone: b.phone,
        paymentTermsDays: b.terms,
        rating: b.rating,
        authorityStatus: "UNKNOWN",
        state: "IL",
      },
    });
    brokers.push({ id: broker.id, companyName: broker.companyName });
  }

  // ── Incoming quotes (drive the Dashboard triage) ────────────────────────────
  // Each: [origin, dest, loadedMiles, offeredRate]. tripMiles = loaded * 2.
  const quoteSeed = [
    { broker: 0, oc: "Chicago", os: "IL", dc: "South Bend", ds: "IN", loaded: 95, rate: 480, equip: "DRY_VAN", wt: 24000, commodity: "Packaged goods" },
    { broker: 2, oc: "Chicago", os: "IL", dc: "Kalamazoo", ds: "MI", loaded: 140, rate: 720, equip: "DRY_VAN", wt: 18000, commodity: "Auto parts" },
    { broker: 1, oc: "Chicago", os: "IL", dc: "Fort Wayne", ds: "IN", loaded: 160, rate: 690, equip: "DRY_VAN", wt: 30000, commodity: "Building materials" },
    { broker: 3, oc: "Chicago", os: "IL", dc: "Indianapolis", ds: "IN", loaded: 185, rate: 620, equip: "DRY_VAN", wt: 22000, commodity: "Retail freight" },
    { broker: 1, oc: "Chicago", os: "IL", dc: "Detroit", ds: "MI", loaded: 280, rate: 1450, equip: "DRY_VAN", wt: 26000, commodity: "Appliances" }, // good rate but ~11.2h drive RT -> not home-feasible
    { broker: 2, oc: "Chicago", os: "IL", dc: "Grand Rapids", ds: "MI", loaded: 178, rate: 905, equip: "REEFER", wt: 28000, commodity: "Produce (reefer)" },
  ];

  for (const q of quoteSeed) {
    const tripMiles = q.loaded * 2;
    // Use lane-specific floors so seed evaluations match the lane rules above.
    const floors =
      q.ds === "MI"
        ? { a: 2.4, cf: 2.0, cr: 2.5 }
        : { a: 2.25, cf: 1.85, cr: 2.35 };
    const ev = evaluate(q.rate, tripMiles, floors.a, floors.cf, floors.cr);
    const broker = brokers[q.broker];
    await prisma.quote.create({
      data: {
        source: "PUBLIC_FORM",
        brokerId: broker.id,
        brokerCompany: broker.companyName,
        brokerContact: brokerData[q.broker].contact,
        brokerEmail: brokerData[q.broker].email,
        brokerPhone: brokerData[q.broker].phone,
        brokerMc: brokerData[q.broker].mc,
        originCity: q.oc,
        originState: q.os,
        destCity: q.dc,
        destState: q.ds,
        equipmentType: q.equip,
        weightLbs: q.wt,
        commodity: q.commodity,
        pickupStart: daysFromNow(1),
        pickupEnd: daysFromNow(1),
        deliveryStart: daysFromNow(1),
        deliveryEnd: daysFromNow(1),
        offeredRate: q.rate,
        loadedMiles: q.loaded,
        tripMiles,
        mileageSource: "MANUAL",
        evaluation: ev.evaluation,
        offeredRpm: ev.offeredRpm,
        recommendedCounterRate: ev.recommendedCounterRate,
        evaluationReason: `Offered $${ev.offeredRpm.toFixed(2)}/mi vs accept floor $${floors.a.toFixed(2)}/mi`,
        status: "NEW",
      },
    });
  }

  // ── Historical loads (populate Active Loads, Settlements, Reports, Invoicing) ─
  // [unitIndex, brokerIndex, origin, dest, loadedMiles, rate, status, ageDays]
  const loadSeed: Array<{
    unit: number;
    broker: number;
    oc: string; os: string; dc: string; ds: string;
    loaded: number; rate: number;
    status: string; age: number; equip: string;
  }> = [
    { unit: 0, broker: 0, oc: "Chicago", os: "IL", dc: "South Bend", ds: "IN", loaded: 95, rate: 470, status: "PAID", age: 40, equip: "DRY_VAN" },
    { unit: 0, broker: 2, oc: "Chicago", os: "IL", dc: "Lafayette", ds: "IN", loaded: 130, rate: 640, status: "PAID", age: 33, equip: "DRY_VAN" },
    { unit: 1, broker: 1, oc: "Chicago", os: "IL", dc: "Kalamazoo", ds: "MI", loaded: 140, rate: 715, status: "PAID", age: 30, equip: "DRY_VAN" },
    { unit: 2, broker: 2, oc: "Chicago", os: "IL", dc: "Grand Rapids", ds: "MI", loaded: 178, rate: 920, status: "PAID", age: 27, equip: "REEFER" },
    { unit: 3, broker: 0, oc: "Chicago", os: "IL", dc: "Fort Wayne", ds: "IN", loaded: 160, rate: 765, status: "PAID", age: 22, equip: "DRY_VAN" },
    { unit: 4, broker: 1, oc: "Chicago", os: "IL", dc: "Benton Harbor", ds: "MI", loaded: 100, rate: 540, status: "PAID", age: 18, equip: "DRY_VAN" },
    { unit: 1, broker: 2, oc: "Chicago", os: "IL", dc: "South Bend", ds: "IN", loaded: 95, rate: 460, status: "INVOICED", age: 9, equip: "DRY_VAN" },
    { unit: 0, broker: 0, oc: "Chicago", os: "IL", dc: "Kalamazoo", ds: "MI", loaded: 140, rate: 735, status: "POD_RECEIVED", age: 4, equip: "DRY_VAN" },
    { unit: 3, broker: 1, oc: "Chicago", os: "IL", dc: "Lansing", ds: "MI", loaded: 215, rate: 1120, status: "IN_TRANSIT", age: 0, equip: "DRY_VAN" },
  ];

  let loadCounter = 1;
  const year = new Date().getFullYear();
  for (const l of loadSeed) {
    const tripMiles = l.loaded * 2;
    const truck = trucks[l.unit];
    const broker = brokers[l.broker];
    const loadNumber = `Q-${year}-${String(loadCounter).padStart(4, "0")}`;
    loadCounter++;

    const delivered = ["DELIVERED", "POD_RECEIVED", "INVOICED", "PAID"].includes(l.status);
    const podReceived = ["POD_RECEIVED", "INVOICED", "PAID"].includes(l.status);

    const load = await prisma.load.create({
      data: {
        loadNumber,
        brokerId: broker.id,
        driverId: truck.driverId,
        truckId: truck.id,
        originCity: l.oc,
        originState: l.os,
        destCity: l.dc,
        destState: l.ds,
        equipmentType: l.equip,
        weightLbs: 24000,
        loadedMiles: l.loaded,
        tripMiles,
        agreedRate: l.rate,
        ratePerMile: r2(l.rate / tripMiles),
        pickupStart: daysAgo(l.age),
        deliveryStart: daysAgo(l.age),
        status: l.status,
        deliveredAt: delivered ? daysAgo(l.age) : null,
        podReceivedAt: podReceived ? daysAgo(l.age) : null,
        createdAt: daysAgo(l.age + 1),
      },
    });

    // Mark the truck currently running as ON_LOAD (for capacity demo).
    if (l.status === "IN_TRANSIT" || l.status === "ASSIGNED") {
      await prisma.truck.update({ where: { id: truck.id }, data: { status: "ON_LOAD" } });
    }

    // IFTA miles: simple IL/IN or IL/MI split for the round trip.
    const second = l.ds;
    await prisma.iftaMile.createMany({
      data: [
        { loadId: load.id, state: "IL", miles: r2(tripMiles * 0.45) },
        { loadId: load.id, state: second, miles: r2(tripMiles * 0.55) },
      ],
    });

    // Invoice for delivered+ loads.
    if (["INVOICED", "PAID"].includes(l.status)) {
      await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-${loadNumber}`,
          loadId: load.id,
          brokerId: broker.id,
          amount: l.rate,
          issueDate: daysAgo(l.age),
          dueDate: daysAgo(l.age - brokerData[l.broker].terms),
          status: l.status === "PAID" ? "PAID" : "SENT",
          paidAt: l.status === "PAID" ? daysAgo(Math.max(0, l.age - 25)) : null,
        },
      });
    }
  }

  // ── Settlement for the last pay period (covers the PAID loads) ──────────────
  // Group PAID loads by driver and build one finalized settlement each.
  const paidLoads = await prisma.load.findMany({ where: { status: "PAID" } });
  const byDriver = new Map<number, typeof paidLoads>();
  for (const load of paidLoads) {
    if (!load.driverId) continue;
    const arr = byDriver.get(load.driverId) ?? [];
    arr.push(load);
    byDriver.set(load.driverId, arr);
  }
  for (const [driverId, loads] of byDriver) {
    const driver = driverRecords.find((d) => d.id === driverId);
    const split = driver?.split ?? 80;
    let gross = 0,
      driverPay = 0,
      companyKeep = 0;
    const items = loads.map((load) => {
      const dp = r2((load.agreedRate * split) / 100);
      const ck = r2(load.agreedRate - dp);
      gross += load.agreedRate;
      driverPay += dp;
      companyKeep += ck;
      return { loadId: load.id, grossRate: load.agreedRate, splitPct: split, driverPay: dp, companyKeep: ck };
    });
    await prisma.settlement.create({
      data: {
        driverId,
        periodStart: daysAgo(45),
        periodEnd: daysAgo(15),
        status: "FINALIZED",
        totalGross: r2(gross),
        totalDriverPay: r2(driverPay),
        totalCompanyKeep: r2(companyKeep),
        items: { create: items },
      },
    });
  }

  // ── Unpaid invoices spread across aging buckets (demo of invoicing/aging) ────
  await addAgingInvoiceDemo(prisma);

  // ── Maintenance ─────────────────────────────────────────────────────────────
  await prisma.maintenanceRecord.createMany({
    data: [
      { truckId: trucks[0].id, type: "PM", description: "PM service — oil, filters", serviceDate: daysAgo(20), odometer: 412000, cost: 480, nextDueDate: daysFromNow(70), nextDueOdometer: 437000 },
      { truckId: trucks[2].id, type: "REPAIR", description: "Reefer unit belt replacement", serviceDate: daysAgo(12), odometer: 298000, cost: 340 },
      { truckId: trucks[3].id, type: "TIRE", description: "2 steer tires", serviceDate: daysAgo(5), odometer: 510000, cost: 920, nextDueDate: daysFromNow(160) },
    ],
  });

  // ── Compliance docs (extra expirations beyond CDL/med-card on drivers) ──────
  await prisma.complianceDoc.createMany({
    data: [
      { entityType: "COMPANY", docType: "INSURANCE", label: "Auto liability policy", expiresAt: daysFromNow(120), reminderDays: 30 },
      { entityType: "TRUCK", entityId: trucks[3].id, docType: "REGISTRATION", label: "Unit 104 plate", expiresAt: daysFromNow(25), reminderDays: 30 },
      { entityType: "TRUCK", entityId: trucks[0].id, docType: "IFTA", label: "IFTA decal", expiresAt: daysFromNow(200), reminderDays: 45 },
    ],
  });

  // ── Notifications (on-screen examples) ──────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { channel: "ONSCREEN", status: "LOGGED", subject: "New quote received", body: "Midwest Freight Solutions — Chicago, IL → South Bend, IN at $480.", relatedType: "QUOTE" },
      { channel: "ONSCREEN", status: "LOGGED", subject: "Load delivered", body: "Q-2026-0008 marked POD Received — ready to invoice.", relatedType: "LOAD" },
    ],
  });

  // ── FUTURE BROKERAGE placeholders (schema demonstration only; no UI yet) ─────
  const shipper = await prisma.shipper.create({
    data: { companyName: "Lakeshore Manufacturing", contactName: "Dana White", city: "Chicago", state: "IL" },
  });
  const carrier = await prisma.externalCarrier.create({
    data: { companyName: "Pronto Owner-Ops LLC", mcNumber: "MC-909090", vettingStatus: "VETTED", accessTier: "SELF_SERVE", insuranceOnFile: true },
  });
  await prisma.postedLoad.create({
    data: {
      shipperId: shipper.id,
      carrierId: carrier.id,
      originCity: "Chicago",
      originState: "IL",
      destCity: "Toledo",
      destState: "OH",
      shipperRate: 850,
      postedRate: 720,
      brokerMargin: 130,
      status: "POSTED",
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
