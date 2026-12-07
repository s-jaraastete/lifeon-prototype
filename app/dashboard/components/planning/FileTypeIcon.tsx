import clsx from "clsx";

const TAGS: Record<string, { label: string; tone: string }> = {
  xlsx: { label: "XLSX", tone: "bg-green-500" },
  xls: { label: "XLS", tone: "bg-green-500" },
  pdf: { label: "PDF", tone: "bg-red-error-500" },
  png: { label: "PNG", tone: "bg-blue-500" },
  jpg: { label: "JPG", tone: "bg-blue-500" },
  jpeg: { label: "JPG", tone: "bg-blue-500" },
};

/** Document glyph with a colored extension tag, as in the Figma file rows. */
export default function FileTypeIcon({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const tag = TAGS[ext] ?? { label: ext.slice(0, 4).toUpperCase() || "FILE", tone: "bg-grey-600" };
  return (
    <span
      aria-hidden
      className={clsx(
        "relative shrink-0 rounded-[3px] bg-grey-300 [clip-path:polygon(0_0,70%_0,100%_25%,100%_100%,0_100%)]",
        size === "sm" ? "h-7 w-[22px]" : "h-10 w-8"
      )}
    >
      <span
        className={clsx(
          "absolute left-0.5 top-1/2 rounded-[2px] px-0.5 font-semibold leading-none text-white",
          size === "sm" ? "text-[6px]" : "text-[8px]",
          tag.tone
        )}
      >
        {tag.label}
      </span>
    </span>
  );
}
