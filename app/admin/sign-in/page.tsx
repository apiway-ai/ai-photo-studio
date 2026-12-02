import { redirect } from "next/navigation";

/** «Sign-in» is no longer a section of its own: the team and Google sign-in live in Settings. */
export default function SignInSettingsPage() {
  redirect("/admin/settings");
}
