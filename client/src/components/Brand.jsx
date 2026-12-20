import { Brain } from "lucide-react";

function Brand({ compact = false }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={`flex shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground ${
          compact ? "h-10 w-10" : "h-14 w-14"
        }`}
      >
        <Brain size={compact ? 23 : 30} aria-hidden="true" />
      </span>
      <span className="truncate text-xl font-bold tracking-tight text-heading">
        Second <span className="text-primary">Brain</span>
      </span>
    </div>
  );
}

export default Brand;
