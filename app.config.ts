// The app in one file: names, stages, fields and the switched-on parts. Change it to fit a business.
import type { AppConfig } from "@/lib/app-config";

export const appConfig: AppConfig = {
  "name": "AI Photo Studio",
  "locale": "en",
  "home": "/admin",
  "clientNoun": {
    "one": "Client",
    "many": "Clients"
  },
  "dealNoun": {
    "one": "Deal",
    "many": "Deals"
  },
  "currency": "USD",
  "stages": [],
  "fields": [],
  "features": {
    "site-core": true,
    "app-auth": true,
    "app-billing": true,
    "saas-admin": true,
    "records": true,
    "board": true,
    "photoshoot": true,
    "reel": true,
    "notifications": false
  },
  "team": "solo",
  "brand": null
};
