import { Navigate, useSearchParams } from "react-router-dom"
import TripWorkspace from "@/features/trips/components/TripWorkspace"
export default function HomePage() {
  const [url] = useSearchParams()
  if (url.has("view") || url.has("poi"))
    return <Navigate replace to={"/explore?" + url.toString()} />
  return <TripWorkspace />
}
