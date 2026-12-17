import { useCallback, useEffect, useRef, useState } from 'react';
import type { Diagram } from '../../../domain/meeting';
import type { ChatMessage, NotebookItem, StudioKind } from '../../../domain/notebook';
import { errorMessage } from '../../errors';
import { useServices } from '../../services';

export interface MeetingChat {
  /** null mientras se carga la conversación guardada. */
  messages: ChatMessage[] | null;
  /** La pregunta que la IA está contestando ahora. */
  pending: string | null;
  error: string | null;
  /** La última pregunta que falló, para poder repetirla. */
  failedQuestion: string | null;
  ask: (question: string) => Promise<void>;
  clear: () => Promise<void>;
}

export function useMeetingChat(meetingId: string): MeetingChat {
  const { askMeeting } = useServices();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    askMeeting
      .history(meetingId)
      .then((history) => !cancelled && setMessages(history))
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setMessages([]);
        setError(errorMessage(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, [askMeeting, meetingId]);

  const ask = useCallback(
    async (question: string) => {
      const clean = question.trim();
      if (!clean || busy.current) return;
      busy.current = true;
      setError(null);
      setFailedQuestion(null);
      setPending(clean);
      try {
        const result = await askMeeting.execute(meetingId, clean);
        setMessages((previous) => [...(previous ?? []), result.question, result.answer]);
      } catch (askError) {
        setError(errorMessage(askError));
        setFailedQuestion(clean);
      } finally {
        busy.current = false;
        setPending(null);
      }
    },
    [askMeeting, meetingId],
  );

  const clear = useCallback(async () => {
    setError(null);
    try {
      await askMeeting.clear(meetingId);
      setMessages([]);
    } catch (clearError) {
      setError(errorMessage(clearError));
    }
  }, [askMeeting, meetingId]);

  return { messages, pending, error, failedQuestion, ask, clear };
}

export interface NotebookItems {
  items: NotebookItem[] | null;
  /** Los materiales que la IA está escribiendo ahora. */
  generating: StudioKind[];
  error: string | null;
  create: (kind: StudioKind) => Promise<NotebookItem | null>;
  remove: (itemId: string) => Promise<void>;
  /** Para las notas, que se guardan desde el chat. */
  add: (item: NotebookItem) => void;
}

export function useNotebookItems(meetingId: string): NotebookItems {
  const { createStudioItem } = useServices();
  const [items, setItems] = useState<NotebookItem[] | null>(null);
  const [generating, setGenerating] = useState<StudioKind[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    createStudioItem
      .list(meetingId)
      .then((list) => !cancelled && setItems(list))
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setItems([]);
        setError(errorMessage(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, [createStudioItem, meetingId]);

  const create = useCallback(
    async (kind: StudioKind) => {
      setError(null);
      setGenerating((kinds) => [...kinds, kind]);
      try {
        const item = await createStudioItem.execute(meetingId, kind);
        setItems((previous) => [item, ...(previous ?? [])]);
        return item;
      } catch (createError) {
        setError(errorMessage(createError));
        return null;
      } finally {
        setGenerating((kinds) => kinds.filter((other) => other !== kind));
      }
    },
    [createStudioItem, meetingId],
  );

  const remove = useCallback(
    async (itemId: string) => {
      setError(null);
      try {
        await createStudioItem.delete(meetingId, itemId);
        setItems((previous) => (previous ?? []).filter((item) => item.id !== itemId));
      } catch (deleteError) {
        setError(errorMessage(deleteError));
      }
    },
    [createStudioItem, meetingId],
  );

  const add = useCallback((item: NotebookItem) => setItems((previous) => [item, ...(previous ?? [])]), []);

  return { items, generating, error, create, remove, add };
}

export interface Mindmap {
  diagram: Diagram | null;
  creating: boolean;
  error: string | null;
  /** La IA lo dibuja a partir del resumen (si ya había uno, lo sustituye). Devuelve si ha ido bien. */
  create: () => Promise<boolean>;
}

/**
 * El mapa mental de la reunión. saved es el que venía con la reunión; onCreated avisa de que ha
 * cambiado, para que la página vuelva a pedirla (lo incluye la descarga en Markdown).
 */
export function useMindmap(meetingId: string, saved: Diagram | null, onCreated: () => void): Mindmap {
  const { createMindmap } = useServices();
  const [created, setCreated] = useState<Diagram | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async () => {
    setCreating(true);
    setError(null);
    try {
      setCreated(await createMindmap.execute(meetingId));
      onCreated();
      return true;
    } catch (createError) {
      setError(errorMessage(createError));
      return false;
    } finally {
      setCreating(false);
    }
  }, [createMindmap, meetingId, onCreated]);

  return { diagram: created ?? saved, creating, error, create };
}
