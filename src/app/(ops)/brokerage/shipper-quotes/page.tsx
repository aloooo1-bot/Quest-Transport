import { StubPage } from "@/components/StubPage";

export const metadata = { title: "Shipper Quote Portal" };

export default function ShipperQuotesStub() {
  return (
    <StubPage
      title="Shipper Quote Portal"
      summary="Direct-freight quoting for shippers, reusing the exact same rate engine that powers carrier-side triage."
      willDo={[
        "Let shippers request quotes on direct freight",
        "Price quotes through the shared rate engine and mileage modules",
        "Convert accepted quotes into posted loads on the board",
        "Capture shippers into their own CRM",
      ]}
      entities={["Shipper", "PostedLoad", "shared rate engine"]}
    />
  );
}
