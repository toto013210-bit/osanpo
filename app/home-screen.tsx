"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

const tabs = [
  {
    id: "home",
    label: "ホーム",
    icon: "/IMG_7717.png",
    message: "今日のメッセージがここに表示されます。",
  },
  {
    id: "memo",
    label: "メモ",
    icon: "/IMG_7718.png",
    message: "メモはまだありません。",
  },
  {
    id: "sns",
    label: "SNS",
    icon: "/IMG_7716.png",
    message: "タイムラインはまだありません。",
  },
] as const;

const themes = [
  { id: "green", label: "緑" },
  { id: "red", label: "赤" },
  { id: "blue", label: "青" },
] as const;

const weekdays = ["日", "月", "火", "水", "木", "金", "土"] as const;
const MEMO_STORAGE_KEY = "osanpo-calendar-memos-v1";
const SNS_STORAGE_KEY = "osanpo-sns-posts-v1";

type TabId = (typeof tabs)[number]["id"];
type ThemeId = (typeof themes)[number]["id"];
type MemoMap = Record<string, string>;
type SnsPost = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
};
type ConfirmTarget =
  | { kind: "memo" }
  | { kind: "post"; id: string }
  | null;

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatPostTimestamp(date: Date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hh}:${mm}`;
}

function toDateKey(year: number, monthIndex: number, day: number) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function HomeScreen() {
  const [now, setNow] = useState<Date | null>(null);
  const [tab, setTab] = useState<TabId>("home");
  const [theme, setTheme] = useState<ThemeId>("green");

  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(0);
  const [selectedDateKey, setSelectedDateKey] = useState<string>("2026-01-01");
  const [hasInitializedDate, setHasInitializedDate] = useState<boolean>(false);
  const [memos, setMemos] = useState<MemoMap>({});
  const [draft, setDraft] = useState<string>("");
  const [isSaveFlashing, setIsSaveFlashing] = useState<boolean>(false);
  const saveTimerRef = useRef<number | null>(null);

  const [posts, setPosts] = useState<SnsPost[]>([]);
  const [postDraft, setPostDraft] = useState<string>("");
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget>(null);

  const current = tabs.find((item) => item.id === tab) ?? tabs[0];

  const { todayKey, tomorrowKey } = useMemo(() => {
    if (!now) {
      return { todayKey: "", tomorrowKey: "" };
    }
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );
    return {
      todayKey: toDateKey(now.getFullYear(), now.getMonth(), now.getDate()),
      tomorrowKey: toDateKey(
        tomorrow.getFullYear(),
        tomorrow.getMonth(),
        tomorrow.getDate()
      ),
    };
  }, [now]);

  const todayMemo = todayKey && memos[todayKey]?.trim() ? memos[todayKey] : null;
  const tomorrowMemo =
    tomorrowKey && memos[tomorrowKey]?.trim() ? memos[tomorrowKey] : null;

  useEffect(() => {
    const tick = () => {
      const currentNow = new Date();
      setNow(currentNow);
      if (!hasInitializedDate) {
        setViewYear(currentNow.getFullYear());
        setViewMonth(currentNow.getMonth());
        setSelectedDateKey(
          toDateKey(
            currentNow.getFullYear(),
            currentNow.getMonth(),
            currentNow.getDate()
          )
        );
        setHasInitializedDate(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [hasInitializedDate]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemoMap;
        setMemos(parsed);
        setDraft(parsed[selectedDateKey] ?? "");
      }
    } catch {
      // 読み込み失敗時は空の状態で開始
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SNS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SnsPost[];
        if (Array.isArray(parsed)) {
          setPosts(parsed);
        }
      }
    } catch {
      // 読み込み失敗時は空の状態で開始
    }
  }, []);

  useEffect(() => {
    setDraft(memos[selectedDateKey] ?? "");
    setConfirmTarget(null);
  }, [selectedDateKey, memos]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string | null }> = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ day: null, key: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        day,
        key: toDateKey(viewYear, viewMonth, day),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, key: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    setViewMonth((prevMonth) => {
      if (prevMonth === 0) {
        setViewYear((y) => y - 1);
        return 11;
      }
      return prevMonth - 1;
    });
  };

  const handleNextMonth = () => {
    setViewMonth((prevMonth) => {
      if (prevMonth === 11) {
        setViewYear((y) => y + 1);
        return 0;
      }
      return prevMonth + 1;
    });
  };

  const persistMemos = (next: MemoMap) => {
    setMemos(next);
    try {
      window.localStorage.setItem(MEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 保存失敗時は無視
    }
  };

  const persistPosts = (next: SnsPost[]) => {
    setPosts(next);
    try {
      window.localStorage.setItem(SNS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 保存失敗時は無視
    }
  };

  const triggerSaveFlash = () => {
    setIsSaveFlashing(true);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setIsSaveFlashing(false);
      saveTimerRef.current = null;
    }, 1000);
  };

  const handleSaveMemo = () => {
    const trimmed = draft.trim();
    const next = { ...memos };
    if (trimmed.length === 0) {
      delete next[selectedDateKey];
      persistMemos(next);
      setDraft("");
      triggerSaveFlash();
      return;
    }
    next[selectedDateKey] = draft;
    persistMemos(next);
    triggerSaveFlash();
  };

  const handleRequestDeleteMemo = () => {
    setConfirmTarget({ kind: "memo" });
  };

  const handleRequestDeletePost = (id: string) => {
    setConfirmTarget({ kind: "post", id });
  };

  const handleExecuteDelete = () => {
    if (!confirmTarget) return;

    if (confirmTarget.kind === "memo") {
      const next = { ...memos };
      delete next[selectedDateKey];
      persistMemos(next);
      setDraft("");
    } else if (confirmTarget.kind === "post") {
      persistPosts(posts.filter((item) => item.id !== confirmTarget.id));
    }

    setConfirmTarget(null);
  };

  const handleCancelDelete = () => {
    setConfirmTarget(null);
  };

  const handleCreatePost = () => {
    const trimmed = postDraft.trim();
    if (!trimmed) return;
    const timestamp = now ?? new Date();
    const newPost: SnsPost = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: "@me",
      body: postDraft.trim(),
      createdAt: formatPostTimestamp(timestamp),
    };
    persistPosts([newPost, ...posts]);
    setPostDraft("");
  };

  return (
    <div className="app" data-theme={theme}>
      <div className="stage">
        <section className="frame shell" aria-label={current.label}>
          <div className="frame-bar" aria-hidden="true">
            <span className="frame-x" />
          </div>

          {tab === "home" && (
            <>
              <div className="clock">
                <p className="clock-date">{now ? formatDate(now) : "----"}</p>
                <p className="clock-time">{now ? formatTime(now) : "--:--"}</p>
              </div>
              <section className="frame message" aria-label="今日の予定と明日の予定">
                <div className="frame-bar" aria-hidden="true">
                  <span className="frame-x" />
                </div>
                <div
                  className="message-body"
                  style={{
                    whiteSpace: "pre-wrap",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div>
                    <p style={{ margin: 0, fontWeight: 600 }}>【今日の予定】</p>
                    <p style={{ margin: "4px 0 0" }}>
                      {todayMemo ?? "予定はありません"}
                    </p>
                  </div>
                  <div
                    style={{
                      borderTop: "2px dashed var(--text-color)",
                      paddingTop: "10px",
                    }}
                  >
                    <p style={{ margin: 0, fontWeight: 600 }}>【明日の予定】</p>
                    <p style={{ margin: "4px 0 0" }}>
                      {tomorrowMemo ?? "予定はありません"}
                    </p>
                  </div>
                </div>
              </section>
              <div className="theme-switcher" role="group" aria-label="テーマカラー切り替え">
                <span className="theme-label">色:</span>
                {themes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="theme-btn"
                    aria-pressed={theme === item.id}
                    onClick={() => setTheme(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "memo" && (
            <div className="memo-panel">
              <div className="cal-header">
                <button
                  type="button"
                  className="theme-btn"
                  onClick={handlePrevMonth}
                  aria-label="前の月"
                >
                  &lt;
                </button>
                <span className="cal-title">
                  {viewYear}年 {viewMonth + 1}月
                </span>
                <button
                  type="button"
                  className="theme-btn"
                  onClick={handleNextMonth}
                  aria-label="次の月"
                >
                  &gt;
                </button>
              </div>

              <div className="cal-grid" role="grid" aria-label="カレンダー">
                {weekdays.map((wd) => (
                  <div key={wd} className="cal-weekday" role="columnheader">
                    {wd}
                  </div>
                ))}
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.key) {
                    return <div key={`empty-${idx}`} className="cal-empty" />;
                  }
                  const hasMemo = Boolean(memos[cell.key]?.trim());
                  const isSelected = selectedDateKey === cell.key;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className="cal-day"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDateKey(cell.key!)}
                    >
                      <span>{cell.day}</span>
                      {hasMemo && <span className="cal-dot" aria-label="メモあり" />}
                    </button>
                  );
                })}
              </div>

              {confirmTarget?.kind === "memo" && (
                <section className="frame" aria-label="メモ削除の確認">
                  <div className="frame-bar" aria-hidden="true">
                    <span className="frame-x" />
                  </div>
                  <div
                    style={{
                      padding: "10px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: "13px" }}>
                      {selectedDateKey} のメモを削除しますか？
                    </p>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        className="theme-btn"
                        aria-pressed="true"
                        onClick={handleExecuteDelete}
                      >
                        削除する
                      </button>
                      <button
                        type="button"
                        className="theme-btn"
                        onClick={handleCancelDelete}
                      >
                        やめる
                      </button>
                    </div>
                  </div>
                </section>
              )}

              <section className="frame memo-editor" aria-label="日付メモ">
                <div className="frame-bar" aria-hidden="true">
                  <span className="frame-x" />
                </div>
                <div className="memo-editor-inner">
                  <div className="memo-date-row">
                    <span className="memo-date-label">{selectedDateKey}</span>
                  </div>
                  <textarea
                    className="memo-textarea"
                    rows={4}
                    placeholder="この日のメモを入力..."
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <div className="memo-actions">
                    <button
                      type="button"
                      className="theme-btn"
                      aria-pressed={isSaveFlashing}
                      onClick={handleSaveMemo}
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      className="theme-btn"
                      onClick={handleRequestDeleteMemo}
                    >
                      削除
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === "sns" && (
            <div
              style={{
                padding: "14px 12px 16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <section className="frame" aria-label="新規投稿">
                <div className="frame-bar" aria-hidden="true">
                  <span className="frame-x" />
                </div>
                <div
                  style={{
                    padding: "12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <textarea
                    className="memo-textarea"
                    rows={3}
                    value={postDraft}
                    onChange={(e) => setPostDraft(e.target.value)}
                  />
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: "12px" }}>{postDraft.length}字</span>
                    <button
                      type="button"
                      className="theme-btn"
                      onClick={handleCreatePost}
                    >
                      投稿
                    </button>
                  </div>
                </div>
              </section>

              <div
                aria-label="タイムライン"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {posts.length === 0 ? (
                  <section className="frame" aria-label="空のタイムライン">
                    <div className="frame-bar" aria-hidden="true">
                      <span className="frame-x" />
                    </div>
                    <p className="message-body">{current.message}</p>
                  </section>
                ) : (
                  posts.map((post) => {
                    const isConfirmingThis =
                      confirmTarget?.kind === "post" &&
                      confirmTarget.id === post.id;

                    return (
                      <article
                        key={post.id}
                        className="frame"
                        style={{
                          padding: "10px 12px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: "12px",
                            borderBottom: "1px dashed var(--text-color)",
                            paddingBottom: "4px",
                          }}
                        >
                          <span style={{ fontWeight: 600 }}>
                            {post.author} ・ {post.createdAt}
                          </span>
                          <button
                            type="button"
                            className="theme-btn"
                            style={{ padding: "2px 6px", fontSize: "11px" }}
                            onClick={() => handleRequestDeletePost(post.id)}
                          >
                            削除
                          </button>
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "14px",
                            lineHeight: 1.6,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {post.body}
                        </p>

                        {isConfirmingThis && (
                          <div
                            style={{
                              marginTop: "4px",
                              paddingTop: "6px",
                              borderTop: "1px dashed var(--text-color)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span style={{ fontSize: "12px" }}>
                              この投稿を削除しますか？
                            </span>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                type="button"
                                className="theme-btn"
                                style={{ padding: "2px 8px", fontSize: "11px" }}
                                aria-pressed="true"
                                onClick={handleExecuteDelete}
                              >
                                削除する
                              </button>
                              <button
                                type="button"
                                className="theme-btn"
                                style={{ padding: "2px 8px", fontSize: "11px" }}
                                onClick={handleCancelDelete}
                              >
                                やめる
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <nav className="tabs" aria-label="メインメニュー">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className="tab"
            aria-pressed={tab === item.id}
            onClick={() => {
              setTab(item.id);
              setConfirmTarget(null);
            }}
          >
            <Image
              className="tab-icon"
              src={item.icon}
              alt=""
              width={52}
              height={52}
            />
            <span className="tab-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}