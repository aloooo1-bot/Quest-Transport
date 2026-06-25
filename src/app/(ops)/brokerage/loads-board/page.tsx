import { StubPage } from "@/components/StubPage";

export const metadata = { title: "Loads Board" };

export default function LoadsBoardStub() {
  return (
    <StubPage
      title="Loads Board"
      summary="Direct-from-shipper freight your trucks can't cover, posted to vetted carriers and owner-ops for a broker fee."
      willDo={[
        "Post excess direct freight with a target carrier rate and your broker margin",
        "Tiered access: vetted carriers self-serve; new carriers gated behind vetting",
        "Reuse the rate engine to price posted loads",
        "Track cover status through delivery, invoicing, and carrier payment",
      ]}
      entities={["PostedLoad", "ExternalCarrier", "Shipper", "broker margin"]}
    />
  );
}
