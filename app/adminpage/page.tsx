import { AdminPortal } from "@/features/admin/components/AdminPortal";

export const metadata = {
  title: "Admin | SolarWeb",
  robots: { index: false, follow: false },
};

export default function AdminPageRoute() {
  return <AdminPortal />;
}
