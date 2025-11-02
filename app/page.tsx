"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type SessionType = "focus" | "break";

type SessionRecord = {
  id: string;
  type: SessionType;
  completedAt: string;
  durationSeconds: number;
};

type DailyStats = {
  date: string;
  focusSessions: number;
  breakSessions: number;
  totalFocusSeconds: number;
  sessionHistory: SessionRecord[];
};

const FOCUS_DURATION_SECONDS = 25 * 60;
const BREAK_DURATION_SECONDS = 5 * 60;
const STORAGE_KEY = "pomodoro-daily-stats";

const createEmptyStats = (date: Date): DailyStats => {
  const dateKey = date.toISOString().slice(0, 10);
  return {
    date: dateKey,
    focusSessions: 0,
    breakSessions: 0,
    totalFocusSeconds: 0,
    sessionHistory: [],
  };
};

const formatSeconds = (value: number) => {
  const minutes = Math.floor(value / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(value % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
};

const formatTimeLabel = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export default function HomePage() {
  const [mode, setMode] = useState<SessionType>("focus");
  const [secondsRemaining, setSecondsRemaining] = useState(FOCUS_DURATION_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const [stats, setStats] = useState<DailyStats>(createEmptyStats(new Date()));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      setStats(createEmptyStats(now));
      setHydrated(true);
      return;
    }

    try {
      const parsed: DailyStats = JSON.parse(raw);
      if (parsed.date === todayKey) {
        setStats(parsed);
      } else {
        setStats(createEmptyStats(now));
      }
    } catch (error) {
      console.error("Failed to parse saved stats", error);
      setStats(createEmptyStats(now));
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  }, [stats, hydrated]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const interval = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  const handleSessionCompletion = useCallback((completedMode: SessionType) => {
    setIsRunning(false);

    setStats((prev) => {
      const now = new Date();
      const record: SessionRecord = {
        id: `${now.getTime()}-${completedMode}`,
        type: completedMode,
        completedAt: now.toISOString(),
        durationSeconds:
          completedMode === "focus" ? FOCUS_DURATION_SECONDS : BREAK_DURATION_SECONDS,
      };

      const base: DailyStats = {
        ...prev,
        sessionHistory: [record, ...prev.sessionHistory].slice(0, 12),
      };

      if (completedMode === "focus") {
        return {
          ...base,
          focusSessions: prev.focusSessions + 1,
          totalFocusSeconds: prev.totalFocusSeconds + FOCUS_DURATION_SECONDS,
        };
      }

      return {
        ...base,
        breakSessions: prev.breakSessions + 1,
      };
    });

    if (completedMode === "focus") {
      setMode("break");
      setSecondsRemaining(BREAK_DURATION_SECONDS);
    } else {
      setMode("focus");
      setSecondsRemaining(FOCUS_DURATION_SECONDS);
    }
  }, []);

  useEffect(() => {
    if (!isRunning || secondsRemaining > 0) {
      return;
    }
    handleSessionCompletion(mode);
  }, [isRunning, secondsRemaining, mode, handleSessionCompletion]);

  const handleStartPause = () => {
    setIsRunning((prev) => !prev);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    setSecondsRemaining(mode === "focus" ? FOCUS_DURATION_SECONDS : BREAK_DURATION_SECONDS);
  };

  const handleSkipSession = () => {
    setIsRunning(false);
    if (mode === "focus") {
      setMode("break");
      setSecondsRemaining(BREAK_DURATION_SECONDS);
    } else {
      setMode("focus");
      setSecondsRemaining(FOCUS_DURATION_SECONDS);
    }
  };

  const handleResetStats = () => {
    const empty = createEmptyStats(new Date());
    setStats(empty);
    setMode("focus");
    setIsRunning(false);
    setSecondsRemaining(FOCUS_DURATION_SECONDS);
  };

  const dailyFocusMinutes = useMemo(
    () => Math.round(stats.totalFocusSeconds / 60),
    [stats.totalFocusSeconds]
  );

  const todaysLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      }).format(new Date(stats.date)),
    [stats.date]
  );

  const cyclesCompleted = stats.focusSessions;

  const nextModeLabel = mode === "focus" ? "Break" : "Focus";

  return (
    <main>
      <div className="container">
        <header className="header">
          <h1 className="title">Pomodoro Focus Coach</h1>
          <span className="badge">Stay in flow</span>
        </header>

        <section className="timer-surface">
          <div className="mode-label">{mode === "focus" ? "Focus Sprint" : "Recovery"}</div>
          <div className="time-display">{formatSeconds(secondsRemaining)}</div>
          <div className="timer-controls">
            <button
              type="button"
              className="action-primary"
              onClick={handleStartPause}
            >
              {isRunning ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              className="action-secondary"
              onClick={handleResetTimer}
            >
              Reset
            </button>
            <button
              type="button"
              className="action-secondary"
              onClick={handleSkipSession}
            >
              Skip to {nextModeLabel}
            </button>
          </div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-title">Cycles Completed</div>
            <div className="stat-value">{cyclesCompleted}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">Focus Minutes Today</div>
            <div className="stat-value">{dailyFocusMinutes}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">Break Sessions</div>
            <div className="stat-value">{stats.breakSessions}</div>
          </div>
        </section>

        <section className="daily-summary">
          <div className="summary-header">
            <h2 className="summary-title">Today · {todaysLabel}</h2>
            <button className="reset-button" type="button" onClick={handleResetStats}>
              Reset Stats
            </button>
          </div>
          {stats.sessionHistory.length === 0 ? (
            <p className="session-meta">No sessions logged yet. Start a focus sprint!</p>
          ) : (
            <ul className="session-history">
              {stats.sessionHistory.map((record) => (
                <li key={record.id}>
                  <div className="session-header">
                    <span>{record.type === "focus" ? "Focus cycle" : "Break"}</span>
                    <span>{formatTimeLabel(record.completedAt)}</span>
                  </div>
                  <div className="session-meta">
                    {Math.round(record.durationSeconds / 60)} minutes · {record.type}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
