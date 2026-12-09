"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  LuArrowDown,
  LuArrowUp,
  LuAtom,
  LuBookOpen,
  LuChevronRight,
  LuEllipsis,
  LuHistory,
  LuInfo,
  LuMaximize2,
  LuMessageCircleQuestion,
  LuPencil,
  LuSearch,
  LuShieldCheck,
  LuSquare,
  LuSquarePen,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import type { DashboardMenuKey } from "@/types/dashboardNav";
import type { ChatUiMessage } from "@/hooks/useAprVirtualChat";
import type { AprChatSession } from "@/hooks/useAprChatHistory";
import useAprChatSession, { chatTitle } from "@/hooks/useAprChatSession";
import { ActionMenu, ConfirmDialog, ModalHeader, buttonClass } from "../shared/ui";
import { APR_ICON, AssistantContent, CopyButton, TypingIndicator, chatDateLabel, groupChats } from "./chatParts";

const CAPABILITIES = [
  {
    title: "Resuelve dudas de normativa",
    prompt: "¿Qué medidas aplican para trabajo en altura según el DS 594?",
    icon: LuMessageCircleQuestion,
    tone: "bg-lavender-100 text-lavender-600",
  },
  {
    title: "Explica conceptos y criterios",
    prompt: "Explícame cómo se calcula el nivel de riesgo (NR)",
    icon: LuBookOpen,
    tone: "bg-mint-100 text-mint-700",
  },
  {
    title: "Responde citando sus fuentes",
    prompt: "¿Qué dice la Ley 16.744 sobre los accidentes del trabajo?",
    icon: LuShieldCheck,
    tone: "bg-sky-100 text-sky-600",
  },
];

const SUGGESTIONS = [
  "Medidas para trabajo en altura según el DS 594",
  "Explícame cómo se calcula el nivel de riesgo (NR)",
  "¿Qué obligaciones tiene el Comité Paritario?",
];

interface AprVirtualDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Módulo desde el que se abre: APR Virtual orienta sus respuestas según él. */
  activeModule: DashboardMenuKey;
  /** «Abrir en APR Virtual»: continúa el chat activo en la pantalla completa. */
  onOpenInApr: (chatId: string | null) => void;
}

function IconButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={clsx(
        "flex size-[35px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary transition hover:bg-grey-100 disabled:cursor-not-allowed disabled:opacity-40 [&>svg]:size-5",
        active && "bg-grey-200"
      )}
    >
      {children}
    </button>
  );
}

function DrawerMessage({ message }: { message: ChatUiMessage }) {
  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[440px] whitespace-pre-line rounded-lg bg-grey-200 px-4 py-3 text-base text-neutral-primary">
        {message.content}
      </div>
    );
  }
  if (!message.content && !message.stopped) return null;
  return (
    <div className="flex flex-col gap-3.5 text-base text-neutral-primary">
      {message.content && <AssistantContent content={message.content} />}
      {message.stopped && <p className="-mt-1.5 text-xs text-neutral-tertiary">Detuviste esta respuesta</p>}
      {message.content && (
        <div className="flex items-center gap-4">
          <CopyButton text={message.content} />
        </div>
      )}
    </div>
  );
}

export default function AprVirtualDrawer({ open, onClose, activeModule, onOpenInApr }: AprVirtualDrawerProps) {
  const uiContext = useMemo(() => ({ module: activeModule }), [activeModule]);
  const {
    chats,
    activeId,
    activeChat,
    messages,
    isGenerating,
    error,
    send,
    stopGenerating,
    startNewChat,
    openChat,
    removeChat,
    renameChat,
  } = useAprChatSession("module_assistant", uiContext);

  const [view, setView] = useState<"chat" | "history">("chat");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<AprChatSession | null>(null);
  const [deleting, setDeleting] = useState<AprChatSession | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") =>
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior });

  // Sigue la respuesta mientras se escribe, salvo que el usuario haya subido a leer.
  useEffect(() => {
    if (atBottom) scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar el contenido
  }, [messages, isGenerating, open, view]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groupChats(q ? chats.filter((c) => c.title.toLowerCase().includes(q)) : chats);
  }, [chats, search]);

  const handleSend = (text: string) => {
    if (!text.trim() || isGenerating) return;
    send(text);
    setInput("");
    setAtBottom(true);
  };

  const handleNewChat = () => {
    startNewChat();
    setView("chat");
  };

  const handleOpenChat = (chat: AprChatSession) => {
    openChat(chat);
    setView("chat");
    setAtBottom(true);
  };

  const chatMenu = (chat: AprChatSession) => [
    { label: "Renombrar chat", icon: <LuPencil />, onClick: () => setRenaming(chat) },
    { label: "Eliminar chat", icon: <LuTrash2 />, onClick: () => setDeleting(chat), danger: true },
  ];

  const lastMessage = messages.at(-1);
  const showTyping = isGenerating && lastMessage?.role === "assistant" && !lastMessage.content;
  const title = activeChat?.title ?? (messages[0] ? chatTitle(messages[0].content) : "");
  const dateLabel = activeChat ? chatDateLabel(activeChat.updatedAt) : messages[0] ? `Hoy · ${messages[0].timestamp}` : "";

  return (
    <Dialog open={open} onClose={onClose} className="relative z-40">
      <DialogBackdrop transition className="fixed inset-0 bg-gray-950/20 duration-300 ease-out data-closed:opacity-0" />
      <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full">
        <DialogPanel
          transition
          className="pointer-events-auto flex h-full w-screen max-w-[600px] flex-col bg-white font-[family-name:var(--font-poppins)] shadow-[0_0_30px_-4px_rgba(0,0,0,0.15)] duration-300 ease-out data-closed:translate-x-full"
        >
          <header className="flex items-center justify-between gap-3 border-b border-grey-300 p-4 sm:p-[25px]">
            <DialogTitle className="flex min-w-0 items-center gap-2.5 text-lg font-medium text-neutral-primary [&>svg]:size-5 [&>svg]:shrink-0">
              {view === "history" ? <LuHistory /> : <LuAtom />}
              {view === "history" ? "Chats" : "APR Virtual"}
            </DialogTitle>
            <div className="flex items-center gap-1">
              <IconButton label="Nuevo chat" onClick={handleNewChat} disabled={isGenerating}>
                <LuSquarePen />
              </IconButton>
              <IconButton
                label={view === "history" ? "Volver al chat" : "Historial de chats"}
                onClick={() => setView((v) => (v === "history" ? "chat" : "history"))}
                active={view === "history"}
              >
                <LuHistory />
              </IconButton>
              <IconButton label="Abrir en APR Virtual" onClick={() => onOpenInApr(activeId)} disabled={isGenerating}>
                <LuMaximize2 />
              </IconButton>
              {activeChat && !isGenerating ? (
                <ActionMenu
                  trigger={({ toggle, open: menuOpen }) => (
                    <button
                      type="button"
                      onClick={toggle}
                      title="Más opciones"
                      aria-label="Más opciones"
                      aria-expanded={menuOpen}
                      className="flex size-[35px] cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary transition hover:bg-grey-100"
                    >
                      <LuEllipsis className="size-5" />
                    </button>
                  )}
                  items={chatMenu(activeChat)}
                />
              ) : (
                <IconButton label="Más opciones" disabled>
                  <LuEllipsis />
                </IconButton>
              )}
              <IconButton label="Cerrar" onClick={onClose}>
                <LuX />
              </IconButton>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4 pt-5 sm:px-6">
            {view === "history" ? (
              <div className="flex min-h-0 flex-1 flex-col gap-4 px-3 py-4">
                <label className="flex items-center gap-2.5 rounded-lg border border-grey-500 px-4 py-3 focus-within:border-secondary">
                  <LuSearch className="size-6 shrink-0 text-neutral-tertiary" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar en tus chats"
                    aria-label="Buscar en tus chats"
                    className="min-w-0 flex-1 bg-transparent text-lg leading-[26px] text-neutral-primary outline-none placeholder:text-neutral-tertiary"
                  />
                </label>
                <nav className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto" aria-label="Historial de chats">
                  {groups.length === 0 && (
                    <p className="px-2 text-sm text-neutral-tertiary">
                      {search.trim() ? `No encontramos chats para «${search.trim()}».` : "Tus conversaciones aparecerán aquí."}
                    </p>
                  )}
                  {groups.map((group) => (
                    <div key={group.label} className="flex flex-col gap-0.5">
                      <p className="pb-1 pl-2 text-xs font-medium text-neutral-tertiary">{group.label}</p>
                      {group.items.map((chat) => (
                        <div
                          key={chat.id}
                          className={clsx(
                            "group flex items-center gap-1.5 rounded-lg pr-1.5 transition",
                            chat.id === activeId ? "bg-teal-50" : "hover:bg-grey-100"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => handleOpenChat(chat)}
                            disabled={isGenerating}
                            title={chat.title}
                            className={clsx(
                              "min-w-0 flex-1 cursor-pointer truncate px-3 py-1.5 text-left text-base disabled:cursor-not-allowed",
                              chat.id === activeId ? "text-neutral-primary" : "text-neutral-secondary"
                            )}
                          >
                            {chat.title}
                          </button>
                          <div className="opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
                            <ActionMenu
                              trigger={({ toggle, open: menuOpen }) => (
                                <button
                                  type="button"
                                  onClick={toggle}
                                  aria-label={`Opciones de ${chat.title}`}
                                  aria-expanded={menuOpen}
                                  className="flex size-6 cursor-pointer items-center justify-center text-neutral-secondary hover:text-neutral-primary"
                                >
                                  <LuEllipsis className="size-[18px]" />
                                </button>
                              )}
                              items={chatMenu(chat)}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </nav>
              </div>
            ) : messages.length === 0 ? (
              chats.length === 0 ? (
                <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <Image src={APR_ICON} alt="" width={56} height={56} className="size-14 rounded-xl" />
                    <h2 className="text-balance text-2xl text-neutral-primary sm:text-[32px] sm:leading-10">
                      Te damos la bienvenida a APR Virtual
                    </h2>
                    <p className="text-base text-neutral-tertiary">Pregunta lo que necesites o empieza con un ejemplo.</p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {CAPABILITIES.map(({ title: capTitle, prompt, icon: Icon, tone }) => (
                      <button
                        key={capTitle}
                        type="button"
                        onClick={() => handleSend(prompt)}
                        className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-grey-300 bg-white px-5 py-4 text-left transition hover:border-secondary"
                      >
                        <span className={clsx("flex size-10 shrink-0 items-center justify-center rounded-[10px]", tone)}>
                          <Icon className="size-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-2">
                          <span className="text-sm font-medium text-neutral-primary">{capTitle}</span>
                          <span className="rounded-[10px] bg-grey-100 px-3 py-2.5 text-xs text-neutral-secondary">“{prompt}”</span>
                          <span className="flex items-center gap-1 text-xs font-medium text-secondary">
                            Probar
                            <LuChevronRight className="size-3.5 transition group-hover:translate-x-0.5" />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                    <Image src={APR_ICON} alt="" width={56} height={56} className="size-14 rounded-xl" />
                    <h2 className="max-w-[260px] text-2xl text-neutral-primary sm:text-[32px] sm:leading-10">
                      ¿Qué necesitas resolver hoy?
                    </h2>
                  </div>
                  <div className="flex flex-col gap-2">
                    {SUGGESTIONS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleSend(prompt)}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-grey-300 bg-white px-3 py-2.5 text-left text-sm text-neutral-primary transition hover:border-secondary"
                      >
                        {prompt}
                        <LuChevronRight className="size-4 shrink-0 text-secondary" />
                      </button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-neutral-primary">{title}</p>
                  <p className="text-xs text-neutral-tertiary">{dateLabel}</p>
                </div>
                <div className="relative flex min-h-0 flex-1 flex-col">
                  <div
                    ref={scrollRef}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
                    }}
                    className="min-h-0 flex-1 overflow-y-auto"
                  >
                    <div className="flex min-h-full flex-col justify-end gap-7 pb-5">
                      {messages.map((msg) => (
                        <DrawerMessage key={msg.id} message={msg} />
                      ))}
                      {showTyping && <TypingIndicator />}
                      {error && (
                        <div role="alert" className="flex gap-2 rounded-lg bg-grey-100 p-3">
                          <LuInfo className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden />
                          <div className="text-xs">
                            <p className="font-medium text-neutral-primary">No pudimos generar la respuesta</p>
                            <p className="text-neutral-secondary">{error}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  {!atBottom && (
                    <button
                      type="button"
                      onClick={() => scrollToBottom()}
                      aria-label="Bajar al final"
                      title="Bajar al final"
                      className="absolute bottom-3 left-1/2 flex size-10 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-grey-300 bg-white text-neutral-primary shadow-[0_6px_16px_-4px_rgba(0,0,0,0.12)] transition hover:bg-grey-100"
                    >
                      <LuArrowDown className="size-5" />
                    </button>
                  )}
                </div>
              </>
            )}

            {view === "chat" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(input);
                }}
                className="flex shrink-0 flex-col gap-3"
              >
                <div className="flex items-center gap-3 rounded-2xl border border-grey-300 bg-white py-2.5 pl-4 pr-2.5 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.02)] focus-within:border-secondary">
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
                  {isGenerating ? (
                    <button
                      type="button"
                      onClick={stopGenerating}
                      aria-label="Detener generación"
                      title="Detener generación"
                      className="flex size-[35px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-primary text-white transition hover:bg-black"
                    >
                      <LuSquare className="size-5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Enviar mensaje"
                      className="flex size-[35px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-primary text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <LuArrowUp className="size-5" />
                    </button>
                  )}
                </div>
                <p className="px-1 text-center text-xs text-neutral-tertiary">
                  APR Virtual puede cometer errores. Verifica la información.
                </p>
              </form>
            )}
          </div>

          <Modal open={renaming !== null} onClose={() => setRenaming(null)} size="xs">
            <ModalHeader icon={<LuPencil />} title="Renombrar chat" onClose={() => setRenaming(null)} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(new FormData(e.currentTarget).get("title") ?? "");
                if (renaming) renameChat(renaming.id, value);
                setRenaming(null);
              }}
              className="flex flex-col gap-6 p-6"
            >
              <label className="flex flex-col gap-1.5 text-sm text-neutral-secondary">
                Nombre del chat
                <input
                  name="title"
                  required
                  maxLength={80}
                  defaultValue={renaming?.title}
                  autoFocus
                  className="h-11 rounded-lg border border-grey-300 px-4 text-base text-neutral-primary outline-none focus:border-secondary"
                />
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button type="button" onClick={() => setRenaming(null)} className={buttonClass("outline", "lg")}>
                  Cancelar
                </button>
                <button type="submit" className={buttonClass("teal", "lg")}>
                  Guardar
                </button>
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            open={deleting !== null}
            title="Eliminar chat"
            description={`Se eliminará «${deleting?.title ?? ""}» junto con todos sus mensajes. Esta acción no se puede deshacer.`}
            confirmLabel="Eliminar"
            onConfirm={() => {
              if (deleting) removeChat(deleting.id);
              setDeleting(null);
            }}
            onCancel={() => setDeleting(null)}
          />
        </DialogPanel>
      </div>
    </Dialog>
  );
}
