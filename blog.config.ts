// EXAMPLE ARTICLES — three short ones for the fictional service, so the blog is never empty. The agent
// replaces them with three articles on the questions THIS product's buyers really ask (how to choose, how to
// start, a common mistake), in the site's language. No prices here — the plans are on
// /pricing. The blog is linked from the footer (not from the header's menu). `body`: paragraphs split by an empty line; a line starting with "## " is a subheading.
export type BlogPost = { slug: string; title: string; date: string; summary: string; body: string };

export const blog: { posts: BlogPost[] } = {
  posts: [
    {
      slug: "why-meeting-notes-get-lost",
      title: "Why meeting notes get lost — and what to write down instead",
      date: "2026-09-22",
      summary: "Most notes record what was said. The team needs what was decided, who owns it and by when.",
      body: `A page of notes after a call feels like work done. A week later nobody opens it: it retells the talk, and the talk is over.

## Three lines that are read

Write the decision, the owner and the date. «We move the launch to the 14th — Dana — tell the clients by Friday» is read; a transcript is not.

## Send it while it is warm

Notes sent an hour after the call are acted on. Notes sent the next morning are archived. Whatever tool you use, make the summary leave the room with the people.`,
    },
    {
      slug: "how-to-run-a-30-minute-meeting",
      title: "How to run a 30-minute meeting that ends with decisions",
      date: "2026-09-15",
      summary: "One question per meeting, the answer written before the end, and the last five minutes for owners.",
      body: `A meeting without a question is a conversation. Put the one question into the invite — the people who cannot answer it will tell you before the call, not during it.

## Keep the last five minutes

Stop at minute 25. Read the decisions aloud and name an owner for each. If nobody takes one, it was not a decision.

## Fewer people, shorter notes

Everyone invited «just in case» makes the meeting longer and the notes vaguer. Invite the ones who decide; send the summary to the rest.`,
    },
    {
      slug: "choosing-a-notes-tool-for-a-small-team",
      title: "Choosing a notes tool for a small team: five questions",
      date: "2026-09-08",
      summary: "What to check before you pay: where the summary goes, who can read it, and how you leave.",
      body: `Small teams do not need the tool with the longest feature list. They need the one the whole team will still use in three months.

## The five questions

Does the summary reach the team by itself? Can a new colleague find last month's decision in a minute? Who can read a recording? Can you try it on real calls before paying? Can you take your notes with you if you leave?

## Try it on one real week

A demo shows the best case. Run one ordinary week of calls through the trial and ask the team on Friday whether they read the summaries.`,
    },
  ],
};
