import { redirect } from "next/navigation";

/** The old address of «Customers». */
export default function UsersPage() {
  redirect("/admin/customers");
}
