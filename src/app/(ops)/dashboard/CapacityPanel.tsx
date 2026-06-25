"use client";

import { Truck as TruckIcon, MapPin } from "lucide-react";
import { setTruckStatus } from "./actions";
import { Badge } from "@/components/badges";

export interface CapacityTruck {
  truckId: number;
  unit: string;
  equipment: string;
  homeBase: string;
  status: "AVAILABLE" | "ON_LOAD" | "OUT_OF_SERVICE";
  onLoad: boolean;
  driverName: string | null;
}

export function CapacityPanel({ trucks }: { trucks: CapacityTruck[] }) {
  const available = trucks.filter((t) => t.status === "AVAILABLE" && !t.onLoad).length;
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Capacity today</h2>
        <Badge tone={available > 0 ? "green" : "red"}>
          {available} of {trucks.length} available
        </Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {trucks.map((t) => (
          <TruckCard key={t.truckId} t={t} />
        ))}
      </div>
    </section>
  );
}

function TruckCard({ t }: { t: CapacityTruck }) {
  const outOfService = t.status === "OUT_OF_SERVICE";
  const stateTone = t.onLoad ? "indigo" : outOfService ? "red" : "green";
  const stateLabel = t.onLoad ? "On a load" : outOfService ? "Out of service" : "Available";

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-slate-100 text-slate-600">
            <TruckIcon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Unit {t.unit}</p>
            <p className="text-xs text-slate-500">{t.driverName ?? "No driver"}</p>
          </div>
        </div>
        <Badge tone={stateTone}>{stateLabel}</Badge>
      </div>

      <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
        <MapPin className="h-3 w-3" /> {t.homeBase} · {t.equipment.replace("_", " ").toLowerCase()}
      </p>

      <form action={setTruckStatus} className="mt-2">
        <input type="hidden" name="truckId" value={t.truckId} />
        <input type="hidden" name="status" value={outOfService ? "AVAILABLE" : "OUT_OF_SERVICE"} />
        <button type="submit" className="text-xs font-medium text-brand-700 hover:underline">
          {outOfService ? "Mark available" : "Mark out of service"}
        </button>
      </form>
    </div>
  );
}
