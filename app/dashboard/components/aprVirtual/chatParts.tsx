"use client";

import { Fragment, useState, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { LuCheck, LuCopy } from "react-icons/lu";
import type { AprChatSession } from "@/hooks/useAprChatHistory";

/** Piezas compartidas por APR Virtual (pantalla completa y drawer). */
export const APR_ICON = "/images/apr-virtual/apr-icon.png";

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function groupChats(chats: AprChatSession[]): { label: string; items: AprChatSession[] }[] {
  const today = startOfDay(Date.now());
  const groups = [
    { label: "Hoy", items: [] as AprChatSession[] },
    { label: "Últimos 7 días", items: [] as AprChatSession[] },
    { label: "Anteriores", items: [] as AprChatSession[] },
  ];
  for (const chat of chats) {
    if (chat.updatedAt >= today) groups[0].items.push(chat);
    else if (chat.updatedAt >= today - 7 * DAY_MS) groups[1].items.push(chat);
    else groups[2].items.push(chat);
  }
  return groups.filter((g) => g.items.length > 0);
}

export function chatDateLabel(ts: number): string {
  const time = new Date(ts).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  const day = startOfDay(ts);
  const today = startOfDay(Date.now());
  if (day === today) return `Hoy · ${time}`;
  if (day === today - DAY_MS) return `Ayer · ${time}`;
  return `${new Date(ts).toLocaleDateString("es-CL")} · ${time}`;
}

function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );
}

/** Minimal markdown: paragraphs, numbered/bulleted lists and **bold**. */
export function AssistantContent({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-3.5">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const isList = lines.length > 0 && lines.every((l) => /^\s*(\d+[.)]|[-*•])\s+/.test(l));
        if (!isList) {
          return (
            <p key={bi} className="whitespace-pre-line">
              {renderInline(block.replace(/^#+\s*/gm, ""))}
            </p>
          );
        }
        return (
          <ul key={bi} className="flex flex-col gap-2">
            {lines.map((line, li) => {
              const match = line.match(/^\s*(\d+[.)]|[-*•])\s+(.*)$/);
              const marker = match?.[1] ?? "";
              const ordered = /\d/.test(marker);
              return (
                <li key={li} className="flex items-start gap-2.5">
                  <span className="shrink-0 font-semibold text-secondary">{ordered ? marker : "•"}</span>
                  <span className="min-w-0 flex-1">{renderInline(match?.[2] ?? line)}</span>
                </li>
              );
            })}
          </ul>
        );
      })}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title="Copiar respuesta"
      aria-label="Copiar respuesta"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="cursor-pointer text-neutral-secondary transition hover:text-neutral-primary"
    >
      {copied ? <LuCheck className="size-4 text-secondary" /> : <LuCopy className="size-4" />}
    </button>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex items-center gap-3.5">
      <Image src={APR_ICON} alt="" width={32} height={32} className="size-8 rounded-lg" />
      <span className="flex items-center gap-1" aria-hidden>
        {["[animation-delay:0ms]", "[animation-delay:150ms]", "[animation-delay:300ms]"].map((delay) => (
          <span
            key={delay}
            className={clsx("size-1.5 animate-bounce rounded-full bg-secondary", delay)}
          />
        ))}
      </span>
      <p className="text-sm text-neutral-tertiary">APR Virtual está redactando...</p>
    </div>
  );
}
