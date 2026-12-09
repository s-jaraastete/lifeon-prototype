"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiUiContext, AprChatMode } from "@/types/ai";
import useLifeOnPreferences from "@/hooks/useLifeOnPreferences";
import useAprVirtualChat from "@/hooks/useAprVirtualChat";
import useAprChatHistory, { type AprChatSession } from "@/hooks/useAprChatHistory";

export function chatTitle(firstMessage: string): string {
  const clean = firstMessage.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean;
}

/** Conversación de APR Virtual unida a su historial: guarda cada respuesta terminada y permite retomar, renombrar o eliminar chats. */
export function useAprChatSession(mode: AprChatMode, uiContext: AiUiContext) {
  const { currentUser } = useLifeOnPreferences();
  const { chats, saveChat, deleteChat } = useAprChatHistory(currentUser.id);
  const { messages, isGenerating, error, sendMessage, stopGenerating, resetChat, setMessages } = useAprVirtualChat(
    mode,
    uiContext
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeChat = chats.find((c) => c.id === activeId) ?? null;

  // Persist the active conversation once a response has finished streaming.
  useEffect(() => {
    if (!activeId || isGenerating || messages.length === 0) return;
    const existing = chats.find((c) => c.id === activeId);
    const last = messages.at(-1);
    const prevLast = existing?.messages.at(-1);
    if (
      existing &&
      existing.messages.length === messages.length &&
      prevLast?.content === last?.content &&
      prevLast?.stopped === last?.stopped
    ) {
      return;
    }
    saveChat({
      id: activeId,
      title: existing?.title ?? chatTitle(messages[0].content),
      updatedAt: Date.now(),
      messages,
    });
  }, [activeId, chats, isGenerating, messages, saveChat]);

  const send = (text: string) => {
    if (!text.trim() || isGenerating) return;
    if (!activeId) setActiveId(crypto.randomUUID());
    void sendMessage(text);
  };

  const startNewChat = useCallback(() => {
    if (isGenerating) return;
    resetChat();
    setActiveId(null);
  }, [isGenerating, resetChat]);

  const openChat = useCallback(
    (chat: AprChatSession) => {
      if (isGenerating) return;
      resetChat();
      setMessages(chat.messages);
      setActiveId(chat.id);
    },
    [isGenerating, resetChat, setMessages]
  );

  const removeChat = (id: string) => {
    deleteChat(id);
    if (id === activeId) startNewChat();
  };

  const renameChat = (id: string, title: string) => {
    const chat = chats.find((c) => c.id === id);
    const clean = title.trim();
    if (chat && clean) saveChat({ ...chat, title: clean });
  };

  return {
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
  };
}

export default useAprChatSession;
