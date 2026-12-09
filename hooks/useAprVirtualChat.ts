"use client";

import { useCallback, useRef, useState } from "react";
import type { AiChatHistoryItem, AiUiContext, AprChatMode } from "@/types/ai";
import { streamAprVirtualChatRequest } from "@/lib/ai/aprVirtualClient";

export interface ChatUiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  /** El usuario detuvo la generación de esta respuesta. */
  stopped?: boolean;
}

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function useAprVirtualChat(mode: AprChatMode, uiContext: AiUiContext) {
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<{ controller: AbortController; assistantId: string } | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isGenerating) return;

      const userMsg: ChatUiMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: nowLabel(),
      };

      const assistantId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: "assistant", content: "", timestamp: nowLabel() },
      ]);
      setIsGenerating(true);
      setError(null);

      const history: AiChatHistoryItem[] = messages
        .filter((m) => m.content)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const controller = new AbortController();
      abortRef.current = { controller, assistantId };

      await streamAprVirtualChatRequest({
        mode,
        message: trimmed,
        history,
        uiContext,
        signal: controller.signal,
        onToken: (token) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + token } : m
            )
          );
        },
        onDone: () => setIsGenerating(false),
        onError: (message) => {
          setError(message);
          setIsGenerating(false);
          // Sin texto parcial no hay respuesta que mostrar: el error se informa aparte.
          setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content));
        },
      });
      if (abortRef.current?.controller === controller) abortRef.current = null;
    },
    [isGenerating, messages, mode, uiContext]
  );

  const stopGenerating = useCallback(() => {
    const current = abortRef.current;
    if (!current) return;
    current.controller.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setMessages((prev) => prev.map((m) => (m.id === current.assistantId ? { ...m, stopped: true } : m)));
  }, []);

  const resetChat = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return { messages, isGenerating, error, sendMessage, stopGenerating, resetChat, setMessages };
}

export default useAprVirtualChat;
