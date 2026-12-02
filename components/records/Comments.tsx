"use client";

/**
 * Notes under a card (`comments: true` in records.config.ts / boards.config.ts): who wrote it and when, the
 * newest last. A comment is saved at once — it does not wait for the card's «Save».
 */
import { useEffect, useState, useTransition } from "react";

import { btnCard, sectionTitle, textarea, useToast } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { addComment, listComments, type Comment } from "@/lib/records/actions";
import { t } from "@/lib/records/t";

const when = (at: string) => {
  try {
    return new Intl.DateTimeFormat(appConfig.locale || "en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(at));
  } catch {
    return "";
  }
};

/** `target` = "record:<id>" or "card:<id>". */
export function Comments({ target }: { target: string }) {
  const [items, setItems] = useState<Comment[] | null>(null);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();

  useEffect(() => {
    let live = true;
    setItems(null);
    listComments(target).then((list) => live && setItems(list), () => live && setItems([]));
    return () => {
      live = false;
    };
  }, [target]);

  const send = () =>
    start(async () => {
      const res = await addComment(target, text).catch(() => null);
      if (!res?.ok) return toast(res?.message ?? t("Something went wrong — try again."), "error");
      setItems(res.comments);
      setText("");
    });

  return (
    <section>
      <h3 className={sectionTitle}>{t("Comments")}</h3>
      <div className="flex flex-col gap-3">
        {(items ?? []).map((c) => (
          <div key={c.id} className="text-[14px] leading-5">
            <p className="text-[12px] text-app-ink-muted" suppressHydrationWarning>
              <span className="font-medium text-app-foreground [overflow-wrap:anywhere]">{c.author}</span> · {when(c.at)}
            </p>
            <p className="mt-0.5 whitespace-pre-wrap text-pretty text-app-foreground [overflow-wrap:anywhere]">{c.body}</p>
          </div>
        ))}
        <textarea
          className={textarea + " min-h-[72px] max-sm:text-[16px]"}
          aria-label={t("Write a comment")}
          placeholder={t("Write a comment")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) send();
          }}
        />
        <div>
          <button type="button" className={btnCard} disabled={pending || !text.trim()} onClick={send}>
            {t("Send")}
          </button>
        </div>
      </div>
    </section>
  );
}
