"use client";

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

type Mode = "chat" | "aigc";
type Role = "user" | "assistant";

type Message = {
  id: string;
  role: Role;
  content: string;
  time: string;
};

type Conversation = {
  id: string;
  mode: Mode;
  title: string;
  messages: Message[];
};

type WorkspaceState = {
  activeId: string | null;
  conversations: Conversation[];
};

type StoredWorkspaceState = {
  activeId?: unknown;
  conversations?: unknown;
};

const modeLabel: Record<Mode, string> = {
  aigc: "AIGC",
  chat: "Chat",
};

const modePlaceholder: Record<Mode, string> = {
  aigc: "描述你想生成的图片、视频或创意内容",
  chat: "给 AIGC App 发送消息",
};

const nowLabel = () =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

const createConversationDraft = (mode: Mode): Conversation => ({
  id: crypto.randomUUID(),
  messages: [],
  mode,
  title: mode === "chat" ? "新的聊天" : "新的 AIGC",
});

const createReply = (text: string, mode: Mode) =>
  mode === "chat"
    ? `收到：${text}\n\n这是模拟回复，后面可以接真实后端。`
    : `已创建 AIGC 模拟任务：${text}\n\n后面可以接图片生成、视频生成或其它生成能力。`;

const storageKey = "aigc-app-history";
const storageEvent = "aigc-app-history-change";
const emptyState: WorkspaceState = {
  activeId: null,
  conversations: [],
};
const emptySnapshot = JSON.stringify(emptyState);

const isMode = (mode: unknown): mode is Mode => mode === "chat" || mode === "aigc";

const isRole = (role: unknown): role is Role =>
  role === "user" || role === "assistant";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const normalizeMessage = (value: unknown): Message | null => {
  if (!isRecord(value) || !isRole(value.role) || typeof value.content !== "string") {
    return null;
  }

  return {
    content: value.content,
    id: typeof value.id === "string" ? value.id : crypto.randomUUID(),
    role: value.role,
    time: typeof value.time === "string" ? value.time : "",
  };
};

const normalizeConversation = (value: unknown): Conversation | null => {
  if (!isRecord(value) || !isMode(value.mode) || typeof value.id !== "string") {
    return null;
  }

  const fallbackTitle = value.mode === "chat" ? "新的聊天" : "新的 AIGC";

  return {
    id: value.id,
    messages: Array.isArray(value.messages)
      ? value.messages
          .map(normalizeMessage)
          .filter((message): message is Message => message !== null)
      : [],
    mode: value.mode,
    title:
      typeof value.title === "string" && value.title.trim()
        ? value.title
        : fallbackTitle,
  };
};

const normalizeState = (state: StoredWorkspaceState): WorkspaceState => {
  const conversations = Array.isArray(state.conversations)
    ? state.conversations
        .map(normalizeConversation)
        .filter((conversation): conversation is Conversation => conversation !== null)
    : [];
  const activeId = typeof state.activeId === "string" ? state.activeId : null;
  const activeExists = conversations.some(
    (conversation) => conversation.id === activeId,
  );

  return {
    activeId: activeExists ? activeId : conversations[0]?.id ?? null,
    conversations,
  };
};

const parseSnapshot = (snapshot: string): WorkspaceState => {
  try {
    return normalizeState(JSON.parse(snapshot) as StoredWorkspaceState);
  } catch {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(storageKey);
    }
  }

  return emptyState;
};

const getSnapshot = () => {
  if (typeof window === "undefined") {
    return emptySnapshot;
  }

  return window.localStorage.getItem(storageKey) ?? emptySnapshot;
};

const getServerSnapshot = () => emptySnapshot;

const subscribeStore = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(storageEvent, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(storageEvent, onStoreChange);
  };
};

const saveState = (state: WorkspaceState) => {
  window.localStorage.setItem(storageKey, JSON.stringify(normalizeState(state)));
  window.dispatchEvent(new Event(storageEvent));
};

export default function Home() {
  const snapshot = useSyncExternalStore(subscribeStore, getSnapshot, getServerSnapshot);
  const { activeId, conversations } = useMemo(() => parseSnapshot(snapshot), [snapshot]);
  const [input, setInput] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeId) ?? null;
  const pendingDeleteConversation =
    conversations.find((conversation) => conversation.id === pendingDeleteId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeId, conversations, isReplying]);

  const createConversation = (mode: Mode) => {
    const conversation = createConversationDraft(mode);

    saveState({
      activeId: conversation.id,
      conversations: [conversation, ...conversations],
    });
    setInput("");
    setShowCreateMenu(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const deleteConversation = (conversationId: string) => {
    const nextConversations = conversations.filter(
      (conversation) => conversation.id !== conversationId,
    );

    saveState({
      activeId: conversationId === activeId ? nextConversations[0]?.id ?? null : activeId,
      conversations: nextConversations,
    });
    setPendingDeleteId(null);

    if (conversationId === activeId) {
      setInput("");
    }
  };

  const updateConversation = (
    conversationId: string,
    updater: (conversation: Conversation) => Conversation,
  ) => {
    const currentState = parseSnapshot(getSnapshot());

    saveState({
      ...currentState,
      conversations: currentState.conversations.map((conversation) =>
        conversation.id === conversationId ? updater(conversation) : conversation,
      ),
    });
  };

  const sendMessage = (messageText = input.trim()) => {
    if (!messageText || !activeConversation || isReplying) return;

    const conversationId = activeConversation.id;
    const mode = activeConversation.mode;
    const userMessage: Message = {
      content: messageText,
      id: crypto.randomUUID(),
      role: "user",
      time: nowLabel(),
    };

    updateConversation(conversationId, (conversation) => ({
      ...conversation,
      messages: [...conversation.messages, userMessage],
      title:
        conversation.messages.length === 0
          ? messageText.slice(0, 18)
          : conversation.title,
    }));

    setInput("");
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
    setIsReplying(true);

    window.setTimeout(() => {
      const assistantMessage: Message = {
        content: createReply(messageText, mode),
        id: crypto.randomUUID(),
        role: "assistant",
        time: nowLabel(),
      };

      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: [...conversation.messages, assistantMessage],
      }));
      setIsReplying(false);
    }, 450);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const handleInputChange = (value: string) => {
    setInput(value);
    const target = inputRef.current;
    if (!target) return;

    target.style.height = "auto";
    target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
  };

  return (
    <main className="flex h-screen overflow-hidden bg-white text-[#202123]">
      <aside className="flex w-[292px] shrink-0 flex-col border-r border-[#e5e5e5] bg-[#f9f9f9]">
        <div className="relative p-3">
          <button
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition hover:bg-[#ececec]"
            onClick={() => setShowCreateMenu((value) => !value)}
            type="button"
          >
            <span className="grid size-7 place-items-center rounded-lg border border-[#d7d7d7] bg-white text-base">
              +
            </span>
            新聊天
          </button>

          {showCreateMenu ? (
            <div className="absolute left-3 right-3 top-16 z-10 rounded-2xl border border-[#e5e5e5] bg-white p-1 shadow-xl">
              {(["chat", "aigc"] as Mode[]).map((mode) => (
                <button
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition hover:bg-[#f5f5f5]"
                  key={mode}
                  onClick={() => createConversation(mode)}
                  type="button"
                >
                  <span>{modeLabel[mode]}</span>
                  <span className="text-xs text-[#8a8a8a]">
                    {mode === "chat" ? "对话" : "生成"}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <nav className="flex-1 overflow-y-auto px-2 pb-3">
          {conversations.length === 0 ? (
            <p className="px-3 py-4 text-sm leading-6 text-[#777]">
              暂无聊天。点击上方 + 创建一个新会话。
            </p>
          ) : (
            <div className="space-y-1">
              {conversations.map((conversation) => (
                <div
                  className={`group rounded-xl transition ${
                    conversation.id === activeId ? "bg-[#ececec]" : "hover:bg-[#f0f0f0]"
                  }`}
                  key={conversation.id}
                >
                  <button
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
                    onClick={() =>
                      saveState({
                        activeId: conversation.id,
                        conversations,
                      })
                    }
                    type="button"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white text-xs text-[#666]">
                      {conversation.mode === "chat" ? "C" : "A"}
                    </span>
                    <span className="line-clamp-1 min-w-0 flex-1 text-sm">
                      {conversation.title}
                    </span>
                  </button>
                  <div className="px-2 pb-2 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                    <button
                      className="rounded-lg px-2 py-1 text-xs text-[#b42318] transition hover:bg-white"
                      onClick={() => setPendingDeleteId(conversation.id)}
                      type="button"
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </nav>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        {activeConversation ? (
          <>
            <header className="flex h-14 shrink-0 items-center justify-between px-5">
              <div>
                <p className="text-sm font-semibold">{modeLabel[activeConversation.mode]}</p>
                <p className="text-xs text-[#777]">{activeConversation.title}</p>
              </div>
              <button
                className="rounded-xl px-3 py-2 text-sm text-[#b42318] transition hover:bg-[#f7f7f7]"
                onClick={() => setPendingDeleteId(activeConversation.id)}
                type="button"
              >
                删除
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4">
              <div className="mx-auto flex min-h-full max-w-3xl flex-col">
                <div className="flex-1 pt-12">
                  {activeConversation.messages.length === 0 ? (
                    <section className="pt-20 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-[#e3e3e3] bg-[#f7f7f7] text-sm font-semibold text-[#555]">
                        {activeConversation.mode === "chat" ? "C" : "A"}
                      </div>
                      <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                        {activeConversation.mode === "chat"
                          ? "开始一个对话"
                          : "开始一个 AIGC 任务"}
                      </h1>
                    </section>
                  ) : null}

                  <div className="space-y-7">
                    {activeConversation.messages.map((message) => (
                      <article
                        className={`flex gap-3 ${
                          message.role === "user" ? "justify-end" : "justify-start"
                        }`}
                        key={message.id}
                      >
                        {message.role === "assistant" ? (
                          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#10a37f] text-xs font-semibold text-white">
                            AI
                          </div>
                        ) : null}
                        <div
                          className={`max-w-[82%] rounded-3xl px-4 py-3 text-sm leading-7 ${
                            message.role === "user" ? "bg-[#f4f4f4]" : ""
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{message.content}</p>
                          <p className="mt-2 text-xs text-[#8a8a8a]">{message.time}</p>
                        </div>
                      </article>
                    ))}

                    {isReplying ? (
                      <article className="flex gap-3">
                        <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#10a37f] text-xs font-semibold text-white">
                          AI
                        </div>
                        <div className="flex items-center gap-1 rounded-3xl px-4 py-3">
                          <span className="size-2 animate-bounce rounded-full bg-[#9b9b9b]" />
                          <span className="size-2 animate-bounce rounded-full bg-[#9b9b9b] [animation-delay:120ms]" />
                          <span className="size-2 animate-bounce rounded-full bg-[#9b9b9b] [animation-delay:240ms]" />
                        </div>
                      </article>
                    ) : null}
                    <div ref={bottomRef} />
                  </div>
                </div>

                <form className="sticky bottom-0 bg-white pb-4 pt-3" onSubmit={handleSubmit}>
                  <div className="rounded-[28px] border border-[#d9d9d9] bg-white p-2 shadow-[0_6px_24px_rgba(0,0,0,0.08)]">
                    <div className="flex items-end gap-2">
                      <textarea
                        className="max-h-40 min-h-14 flex-1 resize-none bg-transparent px-3 py-3 text-sm leading-6 outline-none placeholder:text-[#9b9b9b]"
                        onChange={(event) => handleInputChange(event.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={modePlaceholder[activeConversation.mode]}
                        ref={inputRef}
                        rows={1}
                        value={input}
                      />
                      <button
                        className="mb-2 grid size-9 place-items-center rounded-full bg-[#202123] text-white transition hover:bg-black disabled:bg-[#d7d7d7]"
                        disabled={!input.trim() || isReplying}
                        type="submit"
                      >
                        ↑
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </>
        ) : (
          <div className="grid flex-1 place-items-center px-6 text-center">
            <section>
              <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-[#e3e3e3] bg-[#f7f7f7] text-lg">
                +
              </div>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">创建一个新聊天</h1>
              <p className="mt-2 text-sm text-[#777]">选择 Chat 或 AIGC 开始。</p>
              <div className="mt-6 flex justify-center gap-2">
                {(["chat", "aigc"] as Mode[]).map((mode) => (
                  <button
                    className="rounded-2xl border border-[#dedede] px-5 py-3 text-sm font-medium transition hover:bg-[#f7f7f7]"
                    key={mode}
                    onClick={() => createConversation(mode)}
                    type="button"
                  >
                    {modeLabel[mode]}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </section>

      {pendingDeleteConversation ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/25 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <p className="text-base font-semibold">删除这个会话？</p>
            <p className="mt-2 text-sm leading-6 text-[#6b6b6b]">
              「{pendingDeleteConversation.title}」会被删除。
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="rounded-xl px-4 py-2 text-sm transition hover:bg-[#f4f4f4]"
                onClick={() => setPendingDeleteId(null)}
                type="button"
              >
                取消
              </button>
              <button
                className="rounded-xl bg-[#202123] px-4 py-2 text-sm font-medium text-white transition hover:bg-black"
                onClick={() => deleteConversation(pendingDeleteConversation.id)}
                type="button"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
