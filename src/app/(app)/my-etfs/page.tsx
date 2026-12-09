import { redirect } from "next/navigation";

/** My ETFs now lives on the Watchlist page, with your stocks. Old links land there. */
export default function MyEtfsPage() {
  redirect("/watchlist#etfs");
}
