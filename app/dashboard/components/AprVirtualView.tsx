"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import {
  LuArrowRight,
  LuArrowUp,
  LuCheck,
  LuCopy,
  LuEllipsis,
  LuFilePenLine,
  LuMessageCircleQuestion,
  LuPanelLeft,
  LuPlus,
  LuSearch,
  LuSignpost,
  LuSparkles,
  LuTrash2,
  LuWandSparkles,
} from "react-icons/lu";
import useLifeOnPreferences from "@/hooks/useLifeOnPreferences";
import useAprVirtualChat, { type ChatUiMessage } from "@/hooks/useAprVirtualChat";
import useAprChatHistory, { type AprChatSession } from "@/hooks/useAprChatHistory";

const APR_ICON = "/images/apr-virtual/apr-icon.png";
const UI_CONTEXT = { module: "apr" } as const;

const CAPABILITIES = [
  {
    title: "Resuelve consultas preventivas",
    prompt: "¿Qué medidas aplican para trabajo en altura según el DS 594?",
    icon: LuMessageCircleQuestion,
    tone: "bg-lavender-100 text-lavender-600",
  },
  {
    title: "Redacta y mejora documentos",
    prompt: "Ayúdame a redactar el alcance de un PTS de soldadura",
    icon: LuFilePenLine,
    tone: "bg-mint-100 text-mint-700",
  },
  {
    title: "Te orienta según el módulo en que estás",
    prompt: "¿Cómo defino la frecuencia de exposición al evaluar un riesgo en la MIPER?",
    icon: LuSignpost,
    tone: "bg-sky-100 text-sky-600",
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function groupChats(chats: AprChatSession[]): { label: string; items: AprChatSession[] }[] {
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

function chatDateLabel(ts: number): string {
  const time = new Date(ts).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  const day = startOfDay(ts);
  const today = startOfDay(Date.now());
  if (day === today) return `Hoy · ${time}`;
  if (day === today - DAY_MS) return `Ayer · ${time}`;
  return `${new Date(ts).toLocaleDateString("es-CL")} · ${time}`;
}

function chatTitle(firstMessage: string): string {
  const clean = firstMessage.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean;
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
function AssistantContent({ content }: { content: string }) {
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

function CopyButton({ text }: { text: string }) {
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

function TypingIndicator() {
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

function MessageBubble({ message }: { message: ChatUiMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[440px] whitespace-pre-line rounded-lg bg-emerald-100 px-4 py-3 text-base text-neutral-primary">
          {message.content}
        </div>
      </div>
    );
  }
  if (!message.content) return null;
  return (
    <div className="flex items-start gap-3.5">
      <Image src={APR_ICON} alt="APR Virtual" width={32} height={32} className="size-8 shrink-0 rounded-lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-3.5 text-base text-neutral-primary">
        <AssistantContent content={message.content} />
        <div className="flex items-center gap-4">
          <CopyButton text={message.content} />
        </div>
      </div>
    </div>
  );
}

export default function AprVirtualView() {
  const { currentUser } = useLifeOnPreferences();
  const { chats, saveChat, deleteChat } = useAprChatHistory(currentUser.id);
  const { messages, isGenerating, error, sendMessage, resetChat, setMessages } = useAprVirtualChat(
    "apr_chat",
    UI_CONTEXT
  );

  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [historyOpen, setHistoryOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeChat = chats.find((c) => c.id === activeId) ?? null;

  // Persist the active conversation once a response has finished streaming.
  useEffect(() => {
    if (!activeId || isGenerating || messages.length === 0) return;
    const existing = chats.find((c) => c.id === activeId);
    if (existing && existing.messages.length === messages.length && existing.messages.at(-1)?.content === messages.at(-1)?.content) {
      return;
    }
    saveChat({
      id: activeId,
      title: existing?.title ?? chatTitle(messages[0].content),
      updatedAt: Date.now(),
      messages,
    });
  }, [activeId, chats, isGenerating, messages, saveChat]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isGenerating]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groupChats(q ? chats.filter((c) => c.title.toLowerCase().includes(q)) : chats);
  }, [chats, search]);

  const handleSend = (text: string) => {
    if (!text.trim() || isGenerating) return;
    if (!activeId) setActiveId(crypto.randomUUID());
    void sendMessage(text);
    setInput("");
  };

  const startNewChat = () => {
    if (isGenerating) return;
    resetChat();
    setActiveId(null);
    setMenuOpen(false);
  };

  const openChat = (chat: AprChatSession) => {
    if (isGenerating) return;
    setMessages(chat.messages);
    setActiveId(chat.id);
    setMenuOpen(false);
  };

  const handleDelete = () => {
    if (!activeId) return;
    deleteChat(activeId);
    startNewChat();
  };

  const lastMessage = messages.at(-1);
  const showTyping = isGenerating && lastMessage?.role === "assistant" && !lastMessage.content;
  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-[calc(100vh-130px)] min-h-[560px] flex-col gap-3 font-[family-name:var(--font-poppins)] animate-in fade-in duration-300">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white p-5 shadow-xs">
        <div className="flex max-w-[630px] items-start gap-4">
          <Image src={APR_ICON} alt="" width={53} height={53} className="size-[53px] shrink-0 rounded-xl" />
          <div>
            <h1 className="text-2xl font-semibold leading-8 text-neutral-primary">APR Virtual</h1>
            <p className="text-base text-neutral-secondary">
              Tu asistente experto en seguridad y salud ocupacional. Conoce la normativa chilena y el criterio de
              nuestros especialistas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startNewChat}
          disabled={isGenerating}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-azure-100 to-emerald-200 px-4 text-sm font-medium text-neutral-primary transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-[184px]"
        >
          <LuPlus className="size-4" />
          Nuevo chat
        </button>
      </section>

      <div className="flex min-h-0 flex-1 gap-3">
        {historyOpen && (
          <aside className="hidden w-[280px] shrink-0 flex-col gap-4 overflow-hidden rounded-2xl bg-white px-3 py-4 lg:flex">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-neutral-primary">Chats</h2>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                title="Ocultar historial"
                aria-label="Ocultar historial"
                className="cursor-pointer text-neutral-secondary hover:text-neutral-primary"
              >
                <LuPanelLeft className="size-[18px]" />
              </button>
            </div>
            <label className="flex h-[35px] items-center gap-2.5 rounded-lg border border-grey-300 px-4">
              <LuSearch className="size-5 shrink-0 text-neutral-tertiary" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en tus chats"
                className="min-w-0 flex-1 bg-transparent text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary"
              />
            </label>
            <nav className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto" aria-label="Historial de chats">
              {groups.length === 0 && (
                <p className="px-2 text-xs text-neutral-tertiary">
                  {search ? "Sin resultados." : "Tus conversaciones aparecerán aquí."}
                </p>
              )}
              {groups.map((group) => (
                <div key={group.label} className="flex flex-col gap-0.5">
                  <p className="pb-1 pl-2 text-xs font-medium text-neutral-tertiary">{group.label}</p>
                  {group.items.map((chat) => (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => openChat(chat)}
                      title={chat.title}
                      className={clsx(
                        "w-full cursor-pointer truncate rounded-lg px-3 py-1.5 text-left text-base transition",
                        chat.id === activeId
                          ? "bg-teal-50 text-neutral-primary"
                          : "text-neutral-secondary hover:bg-grey-100"
                      )}
                    >
                      {chat.title}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <div className="flex items-center gap-2.5 rounded-xl bg-grey-100 p-3">
              <LuSparkles className="size-4 shrink-0 text-secondary" />
              <p className="text-xs text-neutral-secondary">APR Virtual también te acompaña dentro de cada módulo</p>
            </div>
          </aside>
        )}

        <section className="relative flex min-w-0 flex-1 flex-col items-center rounded-2xl bg-white px-4 py-6 sm:px-10">
          {!historyOpen && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              title="Mostrar historial"
              aria-label="Mostrar historial"
              className="absolute left-4 top-4 hidden cursor-pointer text-neutral-secondary hover:text-neutral-primary lg:block"
            >
              <LuPanelLeft className="size-[18px]" />
            </button>
          )}

          {!isEmpty && (
            <header className="flex w-full items-center justify-between gap-4 border-b border-grey-300 pb-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-primary">
                  {activeChat?.title ?? chatTitle(messages[0].content)}
                </p>
                <p className="text-xs text-neutral-tertiary">
                  {activeChat ? chatDateLabel(activeChat.updatedAt) : `Hoy · ${messages[0].timestamp}`}
                </p>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  disabled={isGenerating}
                  aria-label="Opciones del chat"
                  aria-expanded={menuOpen}
                  className="cursor-pointer text-neutral-secondary hover:text-neutral-primary disabled:opacity-50"
                >
                  <LuEllipsis className="size-[18px]" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-7 z-10 w-44 rounded-lg border border-grey-300 bg-white p-1 shadow-md">
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      <LuTrash2 className="size-4" />
                      Eliminar chat
                    </button>
                  </div>
                )}
              </div>
            </header>
          )}

          {isEmpty ? (
            <div className="flex min-h-0 w-full max-w-[760px] flex-1 flex-col items-center justify-center gap-8 overflow-y-auto">
              <div className="flex flex-col items-center gap-3 text-center">
                <Image src={APR_ICON} alt="" width={56} height={56} className="size-14 rounded-xl" />
                <h2 className="text-2xl leading-10 text-neutral-primary sm:text-[32px]">¿Qué necesitas resolver hoy?</h2>
              </div>
              <div className="grid w-full gap-4 md:grid-cols-3">
                {CAPABILITIES.map(({ title, prompt, icon: Icon, tone }) => (
                  <button
                    key={title}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="group flex cursor-pointer flex-col items-start gap-3 rounded-2xl border border-grey-300 bg-white p-5 text-left transition hover:border-secondary"
                  >
                    <span className={clsx("flex size-10 items-center justify-center rounded-[10px]", tone)}>
                      <Icon className="size-5" />
                    </span>
                    <span className="text-sm font-medium text-neutral-primary">{title}</span>
                    <span className="w-full flex-1 rounded-[10px] bg-grey-100 px-3 py-2.5 text-xs text-neutral-secondary">
                      “{prompt}”
                    </span>
                    <span className="flex items-center gap-1 text-xs font-medium text-secondary">
                      Probar
                      <LuArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div ref={scrollRef} className="w-full min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto flex min-h-full max-w-[760px] flex-col justify-end gap-7 py-5">
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
                {showTyping && <TypingIndicator />}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mb-2 w-full max-w-[760px] rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {error}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="flex w-full max-w-[760px] shrink-0 flex-col gap-3 rounded-2xl border border-grey-300 bg-white pb-3.5 pl-4 pr-3.5 pt-4 shadow-[-1px_2px_5px_-0.5px_rgba(42,245,152,0.13),-3px_5px_15px_-1.5px_rgba(34,228,172,0.11),-5px_9px_25px_-2.5px_rgba(25,211,192,0.08)] focus-within:border-secondary"
          >
            <label className="flex items-start gap-2">
              <LuWandSparkles className="mt-1 size-4 shrink-0 text-neutral-tertiary" />
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(input);
                  }
                }}
                rows={1}
                placeholder="Pregúntame lo que necesites..."
                aria-label="Mensaje para APR Virtual"
                className="max-h-32 min-h-6 flex-1 resize-none bg-transparent text-base leading-6 text-neutral-primary outline-none [field-sizing:content] placeholder:text-neutral-tertiary"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!input.trim() || isGenerating}
                aria-label="Enviar mensaje"
                className="flex size-[35px] cursor-pointer items-center justify-center rounded-full bg-neutral-primary text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
              >
                <LuArrowUp className="size-5" />
              </button>
            </div>
          </form>
          <p className="pt-2.5 text-center text-xs text-neutral-tertiary">
            APR Virtual puede cometer errores. Verifica la información importante con tu equipo de prevención.
          </p>
        </section>
      </div>
    </div>
  );
}
