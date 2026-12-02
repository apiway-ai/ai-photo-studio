/**
 * What the website offers the owner's other Apiway apps (lib/public-api.ts): its requests as a
 * resource and "a request came from the site" as an event — a CRM app subscribes to it through the
 * integrations wizard and makes a client out of every request.
 */
import { registerEvent, registerResource, type ApiField } from "@/lib/public-api";

import { listRequests } from "./requests";

const FIELDS: ApiField[] = [
  { name: "name", label: "Name" },
  { name: "phone", label: "Phone", type: "phone" },
  { name: "email", label: "Email", type: "email" },
  { name: "message", label: "Message" },
  { name: "page", label: "Page" },
];

registerEvent({ name: "site.request", label: "A request from the website", fields: FIELDS });

registerResource({
  name: "requests",
  label: "Website requests",
  fields: FIELDS,
  list: async () => (await listRequests(100)).filter((r) => !r.is_example),
});
