import { StubPage } from "@/components/StubPage";

export const metadata = { title: "Carriers" };

export default function CarriersStub() {
  return (
    <StubPage
      title="Carriers"
      summary="Vetted external carriers and owner-ops with authority and insurance on file — the pool your posted loads go to."
      willDo={[
        "Onboard and vet external carriers (authority + insurance verification)",
        "Set access tier: self-serve for vetted, gated for new",
        "Track each carrier's authority status and insurance expiration",
        "Build a performance history per carrier",
      ]}
      entities={["ExternalCarrier", "vettingStatus", "accessTier", "insuranceOnFile"]}
    />
  );
}
