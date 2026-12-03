import { redirect } from "next/navigation";

// A antiga demonstração usava números estáticos.
export default function DashboardPreview() {
  redirect("/admin");
}
