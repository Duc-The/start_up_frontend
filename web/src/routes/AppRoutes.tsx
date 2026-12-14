import { lazy, Suspense } from "react"
import { Routes, Route, Link } from "react-router-dom"
import ProtectedRoute from "./ProtectedRoute"
import RailLayout from "@/layouts/RailLayout"
const LoginPage = lazy(() => import("@/pages/LoginPage"))
const RegisterPage = lazy(() => import("@/pages/RegisterPage"))
const OriginalDesignPage = lazy(() => import("@/pages/OriginalDesignPage"))
const HomePage = lazy(() => import("@/pages/HomePage"))
const ExplorePage = lazy(() => import("@/pages/ExplorePage"))
const PlaceMapPage = lazy(() => import("@/pages/PlaceMapPage"))
const ManagementPage = lazy(() => import("@/pages/ManagementPage"))
export default function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div role="status" style={{ padding: 40 }}>
          Đang tải trang…
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<OriginalDesignPage />} />
        {/* Map and tour pages share the Discovery / Tour rail on the left. */}
        <Route element={<RailLayout />}>
          <Route path="/map/*" element={<OriginalDesignPage map />} />
          <Route path="/tours" element={<HomePage />} />
          <Route path="/trip/new" element={<HomePage />} />
          <Route path="/trip/plan" element={<HomePage />} />
        </Route>
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/places/:poiId" element={<PlaceMapPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
          <Route path="/admin" element={<ManagementPage />} />
        </Route>
        <Route element={<ProtectedRoute roles={["PARTNER", "ADMIN"]} />}>
          <Route path="/partner" element={<ManagementPage />} />
          <Route path="/management" element={<ManagementPage />} />
        </Route>
        <Route
          path="*"
          element={
            <main>
              <h1>Không tìm thấy trang</h1>
              <Link to="/">Về trang chủ</Link>
            </main>
          }
        />
      </Routes>
    </Suspense>
  )
}
