"use client";

import { useCallback, useState } from "react";
import type { ChatUiMessage } from "@/hooks/useAprVirtualChat";

export const APR_CHATS_STORAGE_PREFIX = "lifeon_apr_chats_";
const MAX_CHATS = 50;

export interface AprChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatUiMessage[];
}

function readChats(key: string): AprChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? (parsed as AprChatSession[]) : [];
  } catch {
    return [];
  }
}

// shortcut: chats live in this browser's localStorage only; move to Supabase if they must sync across devices.
export function useAprChatHistory(userId: string) {
  const storageKey = `${APR_CHATS_STORAGE_PREFIX}${userId}`;
  const [state, setState] = useState(() => ({ key: storageKey, chats: readChats(storageKey) }));
  if (state.key !== storageKey) {
    setState({ key: storageKey, chats: readChats(storageKey) });
  }

  const persist = useCallback(
    (update: (prev: AprChatSession[]) => AprChatSession[]) => {
      setState((prev) => {
        const chats = update(prev.chats).slice(0, MAX_CHATS);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(chats));
        } catch {
          // Quota exceeded: keep the in-memory history for this session.
        }
        return { key: storageKey, chats };
      });
    },
    [storageKey]
  );

  const saveChat = useCallback(
    (chat: AprChatSession) =>
      persist((prev) => [chat, ...prev.filter((c) => c.id !== chat.id)]),
    [persist]
  );

  const deleteChat = useCallback(
    (id: string) => persist((prev) => prev.filter((c) => c.id !== id)),
    [persist]
  );

  return { chats: state.chats, saveChat, deleteChat };
}

export default useAprChatHistory;
