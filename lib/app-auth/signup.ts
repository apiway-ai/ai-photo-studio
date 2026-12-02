/**
 * A new customer, told to the owner's Apiway (owner, 2026-10-02: the web app is linked with CRM and Email
 * Marketing from the first day): the person becomes a contact in the owner's email marketing — subscribed only
 * when they ticked «news and offers», otherwise stored and never mailed — and the event `customer.signed_up` goes
 * to the owner's other apps that asked for it (a CRM made in Apiway takes it with the integrations wizard).
 * Best effort: a sign-up never waits for it and never fails because of it.
 */
import { apiway } from "@/apiway-kit/sdk";
import { emit, registerEvent } from "@/lib/public-api";

registerEvent({
  name: "customer.signed_up",
  label: "A customer signed up",
  fields: [
    { name: "id", label: "Customer id" },
    { name: "email", label: "Email", type: "email" },
    { name: "name", label: "Name" },
  ],
});

export async function announceSignUp(user: { id: string; email: string; name: string }, news: boolean): Promise<void> {
  await apiway.email.subscribe({ email: user.email, name: user.name || undefined, source: "signup", marketingConsent: news }).catch(() => undefined);
  await Promise.resolve(emit("customer.signed_up", { id: user.id, email: user.email, name: user.name })).catch(() => undefined);
}
