"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";

/** Submit button that disables + shows a pending label while its form is posting. */
export function SubmitButton({
  children,
  pendingLabel,
  className,
  variant = "primary",
  ...rest
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  variant?: "primary" | "secondary" | "accept" | "counter" | "decline";
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  const variantClass = {
    primary: "btn-primary",
    secondary: "btn-secondary",
    accept: "btn-accept",
    counter: "btn-counter",
    decline: "btn-decline",
  }[variant];
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(variantClass, className)}
      {...rest}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
