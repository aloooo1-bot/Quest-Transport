"use client";

import { EQUIPMENT_TYPES } from "@/lib/constants";

// Shared quote input fields, used by both the public broker form and the
// operator quote-entry page. Input `name`s match the QuoteDraft keys so the
// rate-con auto-fill can populate them directly.

export function QuoteFields({ errors }: { errors?: Record<string, string> }) {
  const err = (f: string) => errors?.[f];
  return (
    <div className="space-y-6">
      <fieldset className="card p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-slate-900">Broker details</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Company" name="brokerCompany" error={err("brokerCompany")} required />
          <Field label="Contact name" name="brokerContact" error={err("brokerContact")} required />
          <Field label="Email" name="brokerEmail" type="email" error={err("brokerEmail")} required />
          <Field label="Phone" name="brokerPhone" error={err("brokerPhone")} />
          <Field label="MC number" name="brokerMc" error={err("brokerMc")} placeholder="MC-123456" />
        </div>
      </fieldset>

      <fieldset className="card p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-slate-900">Pickup</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-3">
            <Field label="City" name="originCity" error={err("originCity")} required />
          </div>
          <div className="sm:col-span-1">
            <Field label="State" name="originState" maxLength={2} placeholder="IL" error={err("originState")} required />
          </div>
          <div className="sm:col-span-2">
            <Field label="ZIP" name="originZip" error={err("originZip")} />
          </div>
          <div className="sm:col-span-3">
            <Field label="Pickup window (date/time)" name="pickupStart" type="datetime-local" />
          </div>
        </div>
      </fieldset>

      <fieldset className="card p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-slate-900">Delivery</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-3">
            <Field label="City" name="destCity" error={err("destCity")} required />
          </div>
          <div className="sm:col-span-1">
            <Field label="State" name="destState" maxLength={2} placeholder="IN" error={err("destState")} required />
          </div>
          <div className="sm:col-span-2">
            <Field label="ZIP" name="destZip" error={err("destZip")} />
          </div>
          <div className="sm:col-span-3">
            <Field label="Delivery window (date/time)" name="deliveryStart" type="datetime-local" />
          </div>
        </div>
      </fieldset>

      <fieldset className="card p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-slate-900">Load &amp; rate</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="equipmentType">
              Equipment
            </label>
            <select id="equipmentType" name="equipmentType" className="input" defaultValue="DRY_VAN">
              {Object.entries(EQUIPMENT_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <Field label="Weight (lbs)" name="weightLbs" type="number" error={err("weightLbs")} />
          <Field label="Commodity" name="commodity" error={err("commodity")} />
          <Field
            label="Offered rate (total $)"
            name="offeredRate"
            type="number"
            step="1"
            error={err("offeredRate")}
            required
          />
        </div>
      </fieldset>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
  error,
  maxLength,
  step,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  error?: string;
  maxLength?: number;
  step?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label} {required && <span className="text-decline-500">*</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        maxLength={maxLength}
        step={step}
        className="input"
      />
      {error && <p className="mt-1 text-xs text-decline-600">{error}</p>}
    </div>
  );
}
