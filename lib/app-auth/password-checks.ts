/**
 * What a new password must have — one list for the form's live checklist (the browser) and for the server
 * action that saves it, so the two can never disagree. No imports: it runs on both sides.
 * The labels are English keys — pass them through `t()` where they are drawn.
 */
export const PASSWORD_CHECKS: { key: string; label: string; test: (pw: string) => boolean }[] = [
  { key: "length", label: "At least 8 characters", test: (pw) => pw.length >= 8 },
  { key: "upper", label: "An upper-case letter", test: (pw) => /\p{Lu}/u.test(pw) },
  { key: "lower", label: "A lower-case letter", test: (pw) => /\p{Ll}/u.test(pw) },
  { key: "digit", label: "A number", test: (pw) => /\d/.test(pw) },
  { key: "special", label: "A special character", test: (pw) => /[^\p{L}\p{N}\s]/u.test(pw) },
];

export function passwordStrong(pw: string): boolean {
  return pw.length <= 200 && PASSWORD_CHECKS.every((c) => c.test(pw));
}
