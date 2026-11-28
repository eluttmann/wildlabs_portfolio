import type { Metadata } from "next";
import { GenieRide } from "@/components/genie/GenieRide";

export const metadata: Metadata = {
  title: "Live ride spike",
  robots: { index: false },
};

/** Free-roam ride through El Capitan Meadow on a live world model. Spike: 404s on production via the layout. */
export default function GenieSpike() {
  return <GenieRide />;
}
