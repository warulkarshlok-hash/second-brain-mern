import { BookOpen, FileText, Inbox, Layers, Link, NotebookPen, Star, Video } from "lucide-react";

const summary = [
  { label: "Resources", value: "24", Icon: Layers },
  { label: "Inbox", value: "5", Icon: Inbox },
  { label: "Favourites", value: "8", Icon: Star },
  { label: "Notes", value: "11", Icon: FileText },
];

const resources = [
  {
    label: "Note",
    title: "System Design Fundamentals",
    detail: "Key concepts and interview preparation notes.",
    Icon: NotebookPen,
    tone: "text-resource-note bg-resource-note/10",
  },
  {
    label: "Link / Profile",
    title: "GitHub Portfolio",
    detail: "github.com",
    Icon: Link,
    tone: "text-resource-bookmark bg-resource-bookmark/10",
  },
  {
    label: "Article",
    title: "Building Better Habits",
    detail: "jamesclear.com",
    Icon: BookOpen,
    tone: "text-resource-article bg-resource-article/10",
  },
  {
    label: "YouTube",
    title: "React Hooks Explained",
    detail: "youtube.com",
    Icon: Video,
    tone: "text-resource-youtube bg-resource-youtube/10",
  },
];

function LandingPreview() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full min-w-0 max-w-2xl rounded-2xl border border-border bg-surface p-3 shadow-lg shadow-heading/5"
    >
      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Layers size={18} />
            </span>
            <span className="truncate text-sm font-semibold text-heading">Your workspace</span>
          </div>
          <span className="shrink-0 rounded-full border border-border px-3 py-1 text-[10px] font-medium text-muted sm:text-xs">
            Sample preview
          </span>
        </div>

        <div className="p-3 sm:p-4">
          <div>
            <p className="text-xs font-medium text-primary">Personal library</p>
            <p className="mt-1 text-lg font-semibold tracking-tight text-heading sm:text-xl">
              A space for what matters
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {summary.map(({ label, value, Icon }) => (
              <div
                className="flex h-24 min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4"
                key={label}
              >
                <div className="flex min-w-0 items-center gap-2 text-muted">
                  <Icon className="shrink-0 text-primary" size={16} />
                  <span className="truncate text-xs font-medium">{label}</span>
                </div>
                <p className="text-2xl font-semibold leading-none tabular-nums text-heading">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-heading">Recently saved</p>
              <span className="text-xs text-muted">4 resources</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {resources.map(({ label, title, detail, Icon, tone }) => (
                <article
                  className="flex h-28 min-w-0 flex-col items-start rounded-xl border border-border bg-surface p-3"
                  key={title}
                >
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}
                  >
                    <Icon size={14} />
                    {label}
                  </span>
                  <p className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-heading">
                    {title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-4 text-muted">{detail}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LandingPreview;
