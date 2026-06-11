import { useState, useEffect, useMemo } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Area, AreaChart, RadarChart,
  PolarGrid, PolarAngleAxis, Radar, Legend
} from "recharts";

// ─── Utility helpers ────────────────────────────────────────────────────────
const today = () => new Date().toISOString().slice(0, 10);
const fmt = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtWeight = (v) => (v ? `${v} kg` : "—");
const LS = {
  get: (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ─── Initial seeds ───────────────────────────────────────────────────────────
const SEED_WORKOUTS = [];
const SEED_NUTRITION = {};
const SEED_MEASUREMENTS = [];
const SEED_PROFILE = { name: "Athlete", bodyWeight: "" };

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const C = {
  bg: "#0a0a0f",
  surface: "#12121a",
  card: "#1a1a26",
  border: "#2a2a3e",
  accent: "#3b82f6",
  accentG: "#10b981",
  accentP: "#8b5cf6",
  textPrimary: "#f1f5f9",
  textSecondary: "#94a3b8",
  textMuted: "#475569",
  danger: "#ef4444",
  warning: "#f59e0b",
};

// ─── CSS injected once ───────────────────────────────────────────────────────
const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Space+Grotesk:wght@400;500;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${C.bg}; color: ${C.textPrimary}; font-family: 'Inter', sans-serif; }
  ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: ${C.surface}; }
  ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 2px; }
  input, select, textarea { background: ${C.surface}; border: 1px solid ${C.border}; color: ${C.textPrimary}; border-radius: 10px; padding: 10px 14px; font-family: inherit; font-size: 14px; outline: none; width: 100%; transition: border-color .2s; }
  input:focus, select:focus, textarea:focus { border-color: ${C.accent}; box-shadow: 0 0 0 3px ${C.accent}22; }
  input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(1) opacity(.4); cursor: pointer; }
  select option { background: ${C.surface}; }
  label { font-size: 12px; font-weight: 500; color: ${C.textSecondary}; text-transform: uppercase; letter-spacing: .06em; margin-bottom: 6px; display: block; }
  @keyframes fadeIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
  @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:.5; } }
  @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
  @keyframes slideRight { from { width:0; } to { width:var(--w); } }
  .page-enter { animation: fadeIn .35s ease both; }
  .badge-glow { box-shadow: 0 0 12px currentColor; }
`;

// ─── Reusable components ─────────────────────────────────────────────────────
const Card = ({ children, style = {}, className = "" }) => (
  <div className={className} style={{
    background: C.card, border: `1px solid ${C.border}`, borderRadius: 16,
    padding: "20px 24px", ...style
  }}>{children}</div>
);

const Btn = ({ children, onClick, variant = "primary", size = "md", style = {}, disabled = false }) => {
  const base = { display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "inherit",
    fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", border: "none",
    borderRadius: 10, transition: "all .2s", opacity: disabled ? .5 : 1, fontSize: size === "sm" ? 13 : 14,
    padding: size === "sm" ? "7px 14px" : "11px 20px" };
  const variants = {
    primary: { background: `linear-gradient(135deg, ${C.accent}, #6366f1)`, color: "#fff" },
    success: { background: `linear-gradient(135deg, ${C.accentG}, #059669)`, color: "#fff" },
    danger: { background: `linear-gradient(135deg, ${C.danger}, #dc2626)`, color: "#fff" },
    ghost: { background: "transparent", color: C.textSecondary, border: `1px solid ${C.border}` },
    outline: { background: "transparent", color: C.accent, border: `1px solid ${C.accent}` },
  };
  return <button onClick={onClick} disabled={disabled} style={{ ...base, ...variants[variant], ...style }}>{children}</button>;
};

const StatCard = ({ label, value, sub, icon, color = C.accent, trend }) => (
  <Card style={{ position: "relative", overflow: "hidden" }}>
    <div style={{ position: "absolute", top: 0, right: 0, width: 80, height: 80,
      background: `radial-gradient(circle at top right, ${color}22, transparent 70%)`, borderRadius: "0 16px 0 0" }} />
    <div style={{ fontSize: 22, marginBottom: 8 }}>{icon}</div>
    <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif",
      background: `linear-gradient(135deg, ${color}, ${color}88)`, WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent", lineHeight: 1 }}>{value}</div>
    <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 4 }}>{label}</div>
    {sub && <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>{sub}</div>}
    {trend !== undefined && (
      <div style={{ fontSize: 12, color: trend >= 0 ? C.accentG : C.danger, marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
        {trend >= 0 ? "▲" : "▼"} {Math.abs(trend).toFixed(1)} from last week
      </div>
    )}
  </Card>
);

const SectionTitle = ({ title, sub }) => (
  <div style={{ marginBottom: 20 }}>
    <h2 style={{ fontSize: 22, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif" }}>{title}</h2>
    {sub && <p style={{ color: C.textSecondary, fontSize: 14, marginTop: 4 }}>{sub}</p>}
  </div>
);

const EmptyState = ({ icon, title, sub }) => (
  <div style={{ textAlign: "center", padding: "48px 24px", color: C.textMuted }}>
    <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
    <div style={{ fontSize: 16, fontWeight: 600, color: C.textSecondary, marginBottom: 4 }}>{title}</div>
    <div style={{ fontSize: 14 }}>{sub}</div>
  </div>
);

const ProgressBar = ({ value, max, color = C.accent, label, showVal = true }) => {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      {label && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: C.textSecondary }}>{label}</span>
        {showVal && <span style={{ fontSize: 13, fontWeight: 600 }}>{value}/{max}</span>}
      </div>}
      <div style={{ background: C.surface, borderRadius: 99, height: 8, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: `linear-gradient(90deg, ${color}, ${color}99)`,
          borderRadius: 99, transition: "width .6s ease" }} />
      </div>
    </div>
  );
};

// ─── Tooltip for charts ───────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 14px" }}>
      <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ fontSize: 14, fontWeight: 600, color: p.color }}>{p.name}: {p.value}</div>
      ))}
    </div>
  );
};

// ─── Achievement badges ───────────────────────────────────────────────────────
const ACHIEVEMENTS = [
  { id: "first_workout", icon: "🏋️", title: "First Rep", desc: "Logged your first workout", color: C.accent },
  { id: "pr_achieved", icon: "🏆", title: "PR Crusher", desc: "Set a new personal record", color: C.warning },
  { id: "streak_7", icon: "🔥", title: "Week Warrior", desc: "7-day healthy eating streak", color: "#f97316" },
  { id: "streak_14", icon: "⚡", title: "Iron Discipline", desc: "14-day healthy eating streak", color: C.accentP },
  { id: "no_soda_7", icon: "🚫", title: "No Soda 7 Days", desc: "7 days without soda", color: C.accentG },
  { id: "workouts_30", icon: "💪", title: "30 Workouts", desc: "Completed 30 workouts", color: "#ec4899" },
  { id: "workouts_10", icon: "🎯", title: "10 Workouts", desc: "Completed 10 workouts", color: C.accent },
  { id: "hydrated_7", icon: "💧", title: "Hydration Hero", desc: "Drank enough water 7 days straight", color: "#38bdf8" },
];

// ─── MOTIVATIONAL QUOTES ──────────────────────────────────────────────────────
const QUOTES = [
  "Your body can stand almost anything. It's your mind you have to convince.",
  "The last three or four reps is what makes the muscle grow.",
  "Success usually comes to those who are too busy to be looking for it.",
  "All progress takes place outside the comfort zone.",
  "Discipline is doing what needs to be done, even when you don't want to.",
  "The only bad workout is the one that didn't happen.",
  "Strength does not come from physical capacity. It comes from an indomitable will.",
];

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════
function Dashboard({ workouts, nutrition, measurements, profile }) {
  const quote = QUOTES[new Date().getDay() % QUOTES.length];

  // Stats
  const thisWeekWorkouts = useMemo(() => {
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
    return workouts.filter(w => new Date(w.date) >= weekAgo).length;
  }, [workouts]);

  const { streak, noSodaStreak } = useMemo(() => {
    const sortedDays = Object.keys(nutrition).sort().reverse();
    let s = 0, noDrink = 0;
    for (const d of sortedDays) {
      const n = nutrition[d];
      const score = calcDayScore(n);
      if (score >= 50) s++; else break;
    }
    for (const d of sortedDays) {
      const n = nutrition[d];
      if (!n?.soda) noDrink++; else break;
    }
    return { streak: s, noSodaStreak: noDrink };
  }, [nutrition]);

  const prs = useMemo(() => {
    const byEx = {};
    for (const w of workouts) {
      const key = w.exercise.toLowerCase();
      const vol = (w.weight || 0) * (w.reps || 1);
      if (!byEx[key] || vol > byEx[key]) byEx[key] = vol;
    }
    return Object.keys(byEx).length;
  }, [workouts]);

  const lastWeight = measurements.length ? measurements[measurements.length - 1].weight : profile.bodyWeight;
  const prevWeight = measurements.length >= 2 ? measurements[measurements.length - 2].weight : null;
  const weightTrend = prevWeight && lastWeight ? parseFloat(lastWeight) - parseFloat(prevWeight) : undefined;

  // Recent 7 days nutrition chart
  const nutritionChart = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: fmt(key), score: calcDayScore(nutrition[key] || {}) });
    }
    return days;
  }, [nutrition]);

  return (
    <div className="page-enter">
      {/* Hero */}
      <div style={{ position: "relative", borderRadius: 20, overflow: "hidden", marginBottom: 24,
        background: `linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)`,
        border: `1px solid ${C.border}`, padding: "32px 28px" }}>
        <div style={{ position: "absolute", top: -40, right: -40, width: 200, height: 200,
          background: `radial-gradient(circle, ${C.accent}33, transparent 70%)`, borderRadius: "50%" }} />
        <div style={{ position: "absolute", bottom: -30, left: 100, width: 150, height: 150,
          background: `radial-gradient(circle, ${C.accentG}22, transparent 70%)`, borderRadius: "50%" }} />
        <div style={{ position: "relative" }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.accent, textTransform: "uppercase",
            letterSpacing: ".1em", marginBottom: 8 }}>
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 900, fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1.1, marginBottom: 12 }}>
            Welcome back,<br /><span style={{ background: `linear-gradient(135deg, ${C.accent}, ${C.accentP})`,
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{profile.name} 💪</span>
          </h1>
          <p style={{ color: C.textSecondary, fontSize: 15, maxWidth: 480, lineHeight: 1.6, fontStyle: "italic" }}>"{quote}"</p>
        </div>
      </div>

      {/* Stat grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 16, marginBottom: 24 }}>
        <StatCard icon="⚖️" label="Body Weight" value={lastWeight ? `${lastWeight}kg` : "—"} sub="Current weight" color={C.accent} trend={weightTrend} />
        <StatCard icon="🏋️" label="Workouts" value={thisWeekWorkouts} sub="This week" color={C.accentG} />
        <StatCard icon="🔥" label="Healthy Streak" value={`${streak}d`} sub="Days clean eating" color="#f97316" />
        <StatCard icon="🚫" label="No Soda" value={`${noSodaStreak}d`} sub="Days soda-free" color={C.accentP} />
        <StatCard icon="🏆" label="PRs Tracked" value={prs} sub="Exercises logged" color={C.warning} />
      </div>

      {/* Charts row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Nutrition Score</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Last 7 days</div>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={nutritionChart} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="ngGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.accentG} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={C.accentG} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
              <XAxis dataKey="date" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="score" name="Score" stroke={C.accentG} fill="url(#ngGrad)" strokeWidth={2} dot={{ fill: C.accentG, r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Weekly Workouts</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Last 4 weeks</div>
          <WeeklyWorkoutBar workouts={workouts} />
        </Card>
      </div>

      {/* Achievements preview */}
      <AchievementStrip workouts={workouts} nutrition={nutrition} noSodaStreak={noSodaStreak} streak={streak} />
    </div>
  );
}

function WeeklyWorkoutBar({ workouts }) {
  const data = useMemo(() => {
    const weeks = [];
    for (let i = 3; i >= 0; i--) {
      const start = new Date(); start.setDate(start.getDate() - (i + 1) * 7);
      const end = new Date(); end.setDate(end.getDate() - i * 7);
      weeks.push({
        week: `W${4 - i}`,
        count: workouts.filter(w => { const d = new Date(w.date); return d >= start && d < end; }).length
      });
    }
    return weeks;
  }, [workouts]);

  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
        <XAxis dataKey="week" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip />} />
        <Bar dataKey="count" name="Workouts" fill={C.accent} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function AchievementStrip({ workouts, nutrition, noSodaStreak, streak }) {
  const unlocked = useMemo(() => computeAchievements(workouts, nutrition, noSodaStreak, streak), [workouts, nutrition, noSodaStreak, streak]);
  const shown = ACHIEVEMENTS.slice(0, 4);
  return (
    <Card>
      <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Achievements</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
        {shown.map(a => {
          const earned = unlocked.includes(a.id);
          return (
            <div key={a.id} style={{ textAlign: "center", padding: "16px 12px", borderRadius: 12,
              background: earned ? `${a.color}15` : C.surface,
              border: `1px solid ${earned ? a.color + "44" : C.border}`,
              opacity: earned ? 1 : .4, transition: "all .3s" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{a.icon}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: earned ? a.color : C.textMuted }}>{a.title}</div>
              <div style={{ fontSize: 11, color: C.textMuted, marginTop: 3 }}>{a.desc}</div>
              {earned && <div style={{ fontSize: 10, color: a.color, marginTop: 6, fontWeight: 700 }}>✓ EARNED</div>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: WORKOUT TRACKER
// ═══════════════════════════════════════════════════════════════════════════════
const EMPTY_WORKOUT = { exercise: "", weight: "", reps: "", sets: "", notes: "", date: today() };

function WorkoutTracker({ workouts, setWorkouts }) {
  const [form, setForm] = useState(EMPTY_WORKOUT);
  const [filter, setFilter] = useState("");
  const [view, setView] = useState("log"); // log | history | chart
  const [selectedEx, setSelectedEx] = useState("");
  const [errors, setErrors] = useState({});

  const exercises = useMemo(() => [...new Set(workouts.map(w => w.exercise))].sort(), [workouts]);

  const validate = () => {
    const e = {};
    if (!form.exercise.trim()) e.exercise = "Required";
    if (!form.date) e.date = "Required";
    return e;
  };

  const handleSubmit = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    const entry = { ...form, id: Date.now(), weight: parseFloat(form.weight) || 0, reps: parseInt(form.reps) || 0, sets: parseInt(form.sets) || 0 };

    // PR detection
    const sameEx = workouts.filter(w => w.exercise.toLowerCase() === entry.exercise.toLowerCase());
    const bestVol = Math.max(0, ...sameEx.map(w => w.weight * w.reps));
    entry.isPR = entry.weight * entry.reps > bestVol && entry.weight > 0 && entry.reps > 0;

    setWorkouts(prev => [...prev, entry]);
    setForm(EMPTY_WORKOUT);
    setErrors({});
  };

  const deleteWorkout = (id) => setWorkouts(prev => prev.filter(w => w.id !== id));

  const filtered = useMemo(() => [...workouts].filter(w =>
    !filter || w.exercise.toLowerCase().includes(filter.toLowerCase())
  ).reverse(), [workouts, filter]);

  // Chart data for selected exercise
  const chartData = useMemo(() => {
    if (!selectedEx) return [];
    return workouts.filter(w => w.exercise === selectedEx).map(w => ({
      date: fmt(w.date), volume: w.weight * w.reps, weight: w.weight, reps: w.reps,
    }));
  }, [workouts, selectedEx]);

  return (
    <div className="page-enter">
      <SectionTitle title="Workout Tracker" sub="Log sets, track PRs, and watch yourself grow stronger." />
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {["log", "history", "chart"].map(v => (
          <Btn key={v} variant={view === v ? "primary" : "ghost"} size="sm" onClick={() => setView(v)}>
            {v === "log" ? "➕ Log Set" : v === "history" ? "📋 History" : "📈 Progress"}
          </Btn>
        ))}
      </div>

      {view === "log" && (
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Log a Set</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ gridColumn: "1/-1" }}>
              <label>Exercise Name *</label>
              <input value={form.exercise} onChange={e => setForm(p => ({ ...p, exercise: e.target.value }))}
                list="ex-list" placeholder="e.g. Bench Press" style={errors.exercise ? { borderColor: C.danger } : {}} />
              <datalist id="ex-list">{exercises.map(ex => <option key={ex} value={ex} />)}</datalist>
              {errors.exercise && <div style={{ color: C.danger, fontSize: 12, marginTop: 4 }}>{errors.exercise}</div>}
            </div>
            <div>
              <label>Weight (kg)</label>
              <input type="number" value={form.weight} onChange={e => setForm(p => ({ ...p, weight: e.target.value }))} placeholder="0" min="0" />
            </div>
            <div>
              <label>Reps</label>
              <input type="number" value={form.reps} onChange={e => setForm(p => ({ ...p, reps: e.target.value }))} placeholder="0" min="0" />
            </div>
            <div>
              <label>Sets</label>
              <input type="number" value={form.sets} onChange={e => setForm(p => ({ ...p, sets: e.target.value }))} placeholder="1" min="1" />
            </div>
            <div>
              <label>Date *</label>
              <input type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} />
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <label>Notes</label>
              <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
                placeholder="How did it feel?" rows={2} style={{ resize: "vertical" }} />
            </div>
          </div>
          <div style={{ marginTop: 20 }}>
            <Btn onClick={handleSubmit} variant="primary">💾 Save Set</Btn>
          </div>
        </Card>
      )}

      {view === "history" && (
        <div>
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="🔍 Filter by exercise..." style={{ marginBottom: 16 }} />
          {filtered.length === 0
            ? <EmptyState icon="🏋️" title="No workouts logged yet" sub="Start tracking your sets above." />
            : filtered.map(w => <WorkoutCard key={w.id} w={w} onDelete={deleteWorkout} />)
          }
        </div>
      )}

      {view === "chart" && (
        <div>
          <div style={{ marginBottom: 16 }}>
            <label>Select Exercise to Chart</label>
            <select value={selectedEx} onChange={e => setSelectedEx(e.target.value)}>
              <option value="">— Choose exercise —</option>
              {exercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
          {selectedEx && chartData.length > 0 ? (
            <Card>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{selectedEx} — Volume Over Time</div>
              <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Weight × Reps per session</div>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="volume" name="Volume" stroke={C.accent} strokeWidth={2.5} dot={{ fill: C.accent, r: 4 }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke={C.accentG} strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          ) : selectedEx ? (
            <EmptyState icon="📈" title="Not enough data" sub="Log more sessions for this exercise." />
          ) : null}
        </div>
      )}
    </div>
  );
}

function WorkoutCard({ w, onDelete }) {
  const vol = w.weight * w.reps;
  return (
    <Card style={{ marginBottom: 10, padding: "14px 18px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>{w.exercise}</span>
            {w.isPR && <span style={{ fontSize: 11, background: `${C.warning}22`, color: C.warning,
              border: `1px solid ${C.warning}44`, borderRadius: 99, padding: "2px 8px", fontWeight: 700 }}>🏆 PR</span>}
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {w.weight > 0 && <Chip label="Weight" value={`${w.weight} kg`} />}
            {w.reps > 0 && <Chip label="Reps" value={w.reps} />}
            {w.sets > 0 && <Chip label="Sets" value={w.sets} />}
            {vol > 0 && <Chip label="Volume" value={`${vol} kg`} color={C.accentG} />}
          </div>
          {w.notes && <div style={{ fontSize: 12, color: C.textMuted, marginTop: 6, fontStyle: "italic" }}>"{w.notes}"</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          <div style={{ fontSize: 11, color: C.textMuted }}>{fmt(w.date)}</div>
          <button onClick={() => onDelete(w.id)} style={{ background: "none", border: "none", cursor: "pointer",
            color: C.textMuted, fontSize: 16, padding: 4, borderRadius: 6,
            transition: "color .2s" }}
            onMouseEnter={e => e.target.style.color = C.danger}
            onMouseLeave={e => e.target.style.color = C.textMuted}>✕</button>
        </div>
      </div>
    </Card>
  );
}

const Chip = ({ label, value, color = C.textSecondary }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
    <span style={{ fontSize: 10, color: C.textMuted, textTransform: "uppercase", letterSpacing: ".06em" }}>{label}</span>
    <span style={{ fontSize: 13, fontWeight: 700, color }}>{value}</span>
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: NUTRITION TRACKER
// ═══════════════════════════════════════════════════════════════════════════════
const UNHEALTHY_HABITS = [
  { key: "instantNoodles", label: "Ate instant noodles", icon: "🍜", bad: true },
  { key: "whiteBread", label: "Ate white bread", icon: "🍞", bad: true },
  { key: "sugar", label: "Excessive sugar", icon: "🍬", bad: true },
  { key: "soda", label: "Drank soda", icon: "🥤", bad: true },
];
const HEALTHY_HABITS = [
  { key: "water", label: "Drank enough water (2L+)", icon: "💧" },
  { key: "protein", label: "Hit protein goal", icon: "🥩" },
  { key: "veggies", label: "Ate vegetables", icon: "🥦" },
];

function calcDayScore(n) {
  if (!n) return 0;
  let score = 50;
  if (n.instantNoodles) score -= 15;
  if (n.whiteBread) score -= 10;
  if (n.sugar) score -= 15;
  if (n.soda) score -= 20;
  if (n.water) score += 15;
  if (n.protein) score += 15;
  if (n.veggies) score += 20;
  return Math.max(0, Math.min(100, score));
}

function NutritionTracker({ nutrition, setNutrition }) {
  const [date, setDate] = useState(today());
  const dayData = nutrition[date] || {};

  const toggle = (key) => {
    setNutrition(prev => ({
      ...prev,
      [date]: { ...(prev[date] || {}), [key]: !(prev[date] || {})[key] }
    }));
  };

  const score = calcDayScore(dayData);
  const scoreColor = score >= 70 ? C.accentG : score >= 40 ? C.warning : C.danger;

  // 14-day chart
  const chartData = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: fmt(key), score: calcDayScore(nutrition[key] || {}) });
    }
    return days;
  }, [nutrition]);

  const streak = useMemo(() => {
    const sortedDays = Object.keys(nutrition).sort().reverse();
    let s = 0;
    for (const d of sortedDays) {
      if (calcDayScore(nutrition[d]) >= 50) s++; else break;
    }
    return s;
  }, [nutrition]);

  return (
    <div className="page-enter">
      <SectionTitle title="Nutrition Habits" sub="Track what you eat daily. Small choices, massive results." />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 24 }}>
        <StatCard icon="📅" label="Streak" value={`${streak}d`} sub="Clean days in a row" color={C.accentG} />
        <StatCard icon="🎯" label="Today's Score" value={`${score}/100`} sub={score >= 70 ? "Great day!" : score >= 40 ? "Could be better" : "Needs work"} color={scoreColor} />
        <StatCard icon="📊" label="Days Tracked" value={Object.keys(nutrition).length} sub="Total log entries" color={C.accent} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        {/* Daily checklist */}
        <Card>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Daily Log</div>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              style={{ width: "auto", fontSize: 12, padding: "6px 10px" }} />
          </div>

          <div style={{ fontSize: 12, fontWeight: 600, color: C.danger, textTransform: "uppercase",
            letterSpacing: ".07em", marginBottom: 10 }}>⚠️ Unhealthy — Avoid</div>
          {UNHEALTHY_HABITS.map(h => (
            <HabitToggle key={h.key} habit={h} checked={!!dayData[h.key]} onToggle={() => toggle(h.key)} isUnhealthy />
          ))}

          <div style={{ fontSize: 12, fontWeight: 600, color: C.accentG, textTransform: "uppercase",
            letterSpacing: ".07em", margin: "16px 0 10px" }}>✅ Healthy — Aim For</div>
          {HEALTHY_HABITS.map(h => (
            <HabitToggle key={h.key} habit={h} checked={!!dayData[h.key]} onToggle={() => toggle(h.key)} />
          ))}

          {/* Score bar */}
          <div style={{ marginTop: 20 }}>
            <ProgressBar value={score} max={100} color={scoreColor} label={`Day Score: ${score}/100`} showVal={false} />
          </div>
        </Card>

        {/* 14-day chart */}
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>14-Day Trend</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Nutrition score per day</div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={C.accentG} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={C.accentG} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
              <XAxis dataKey="date" tick={{ fill: C.textMuted, fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
              <YAxis domain={[0, 100]} tick={{ fill: C.textMuted, fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="score" name="Score" stroke={C.accentG} fill="url(#scoreGrad)" strokeWidth={2.5} dot={{ fill: C.accentG, r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function HabitToggle({ habit, checked, onToggle, isUnhealthy }) {
  const checkedColor = isUnhealthy ? C.danger : C.accentG;
  const isActive = isUnhealthy ? checked : checked;
  const borderColor = isActive ? checkedColor : C.border;
  const bg = isActive ? `${checkedColor}15` : "transparent";

  return (
    <div onClick={onToggle} style={{
      display: "flex", alignItems: "center", gap: 12, padding: "10px 12px",
      borderRadius: 10, cursor: "pointer", marginBottom: 6,
      background: bg, border: `1px solid ${borderColor}`,
      transition: "all .2s", userSelect: "none"
    }}>
      <div style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${checked ? checkedColor : C.border}`,
        background: checked ? checkedColor : "transparent", display: "flex", alignItems: "center", justifyContent: "center",
        transition: "all .2s", flexShrink: 0, fontSize: 12, color: "#fff" }}>
        {checked ? "✓" : ""}
      </div>
      <span style={{ fontSize: 15, flexShrink: 0 }}>{habit.icon}</span>
      <span style={{ fontSize: 14, color: checked ? C.textPrimary : C.textSecondary }}>{habit.label}</span>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: BODY MEASUREMENTS
// ═══════════════════════════════════════════════════════════════════════════════
const EMPTY_MEAS = { date: today(), weight: "", waist: "", chest: "", arms: "" };

function Measurements({ measurements, setMeasurements }) {
  const [form, setForm] = useState(EMPTY_MEAS);

  const handleSave = () => {
    if (!form.date) return;
    const entry = { ...form, id: Date.now(), weight: parseFloat(form.weight) || 0,
      waist: parseFloat(form.waist) || 0, chest: parseFloat(form.chest) || 0, arms: parseFloat(form.arms) || 0 };
    setMeasurements(prev => [...prev, entry]);
    setForm(EMPTY_MEAS);
  };

  const sorted = [...measurements].sort((a, b) => a.date.localeCompare(b.date));

  const chartData = sorted.map(m => ({
    date: fmt(m.date), weight: m.weight, waist: m.waist, chest: m.chest, arms: m.arms
  }));

  const latest = sorted[sorted.length - 1] || {};
  const prev = sorted[sorted.length - 2] || {};

  return (
    <div className="page-enter">
      <SectionTitle title="Body Measurements" sub="Track your physical progress with precision." />

      {sorted.length >= 1 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px,1fr))", gap: 12, marginBottom: 24 }}>
          <StatCard icon="⚖️" label="Weight" value={latest.weight ? `${latest.weight}kg` : "—"} color={C.accent}
            trend={prev.weight && latest.weight ? latest.weight - prev.weight : undefined} />
          <StatCard icon="📏" label="Waist" value={latest.waist ? `${latest.waist}cm` : "—"} color={C.accentP}
            trend={prev.waist && latest.waist ? latest.waist - prev.waist : undefined} />
          <StatCard icon="💪" label="Chest" value={latest.chest ? `${latest.chest}cm` : "—"} color={C.accentG}
            trend={prev.chest && latest.chest ? latest.chest - prev.chest : undefined} />
          <StatCard icon="🦾" label="Arms" value={latest.arms ? `${latest.arms}cm` : "—"} color={C.warning}
            trend={prev.arms && latest.arms ? latest.arms - prev.arms : undefined} />
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Add Entry</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div><label>Date</label><input type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} /></div>
            <div><label>Weight (kg)</label><input type="number" value={form.weight} onChange={e => setForm(p => ({ ...p, weight: e.target.value }))} placeholder="75.5" /></div>
            <div><label>Waist (cm)</label><input type="number" value={form.waist} onChange={e => setForm(p => ({ ...p, waist: e.target.value }))} placeholder="80" /></div>
            <div><label>Chest (cm)</label><input type="number" value={form.chest} onChange={e => setForm(p => ({ ...p, chest: e.target.value }))} placeholder="100" /></div>
            <div><label>Arms (cm)</label><input type="number" value={form.arms} onChange={e => setForm(p => ({ ...p, arms: e.target.value }))} placeholder="35" /></div>
          </div>
          <Btn onClick={handleSave} variant="success" style={{ marginTop: 20, width: "100%" }}>📏 Save Measurements</Btn>
        </Card>

        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Weight Trend</div>
          {chartData.length === 0
            ? <EmptyState icon="📊" title="No data yet" sub="Log your first measurement." />
            : <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: C.textSecondary }} />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke={C.accent} strokeWidth={2.5} dot={{ fill: C.accent, r: 3 }} />
                  <Line type="monotone" dataKey="waist" name="Waist (cm)" stroke={C.accentP} strokeWidth={2} strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="chest" name="Chest (cm)" stroke={C.accentG} strokeWidth={2} strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="arms" name="Arms (cm)" stroke={C.warning} strokeWidth={2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
          }
        </Card>
      </div>

      {/* History table */}
      {sorted.length > 0 && (
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>History</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                  {["Date", "Weight", "Waist", "Chest", "Arms", ""].map(h => (
                    <th key={h} style={{ textAlign: "left", padding: "8px 12px", color: C.textMuted, fontWeight: 600, fontSize: 11 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...sorted].reverse().map(m => (
                  <tr key={m.id} style={{ borderBottom: `1px solid ${C.border}22` }}>
                    <td style={{ padding: "10px 12px", color: C.textSecondary }}>{fmt(m.date)}</td>
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>{m.weight ? `${m.weight}kg` : "—"}</td>
                    <td style={{ padding: "10px 12px" }}>{m.waist ? `${m.waist}cm` : "—"}</td>
                    <td style={{ padding: "10px 12px" }}>{m.chest ? `${m.chest}cm` : "—"}</td>
                    <td style={{ padding: "10px 12px" }}>{m.arms ? `${m.arms}cm` : "—"}</td>
                    <td style={{ padding: "10px 12px" }}>
                      <button onClick={() => setMeasurements(prev => prev.filter(x => x.id !== m.id))}
                        style={{ background: "none", border: "none", cursor: "pointer", color: C.textMuted, fontSize: 14 }}
                        onMouseEnter={e => e.target.style.color = C.danger}
                        onMouseLeave={e => e.target.style.color = C.textMuted}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: ANALYTICS
// ═══════════════════════════════════════════════════════════════════════════════
function Analytics({ workouts, nutrition, measurements }) {
  // Monthly workout count
  const monthlyWorkouts = useMemo(() => {
    const months = {};
    for (const w of workouts) {
      const key = w.date.slice(0, 7);
      months[key] = (months[key] || 0) + 1;
    }
    return Object.entries(months).sort().slice(-6).map(([k, v]) => ({
      month: new Date(k + "-01").toLocaleDateString("en-US", { month: "short", year: "2-digit" }), workouts: v
    }));
  }, [workouts]);

  // Weight trend last 8 weeks
  const weightTrend = useMemo(() => {
    return [...measurements].sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10).map(m => ({ date: fmt(m.date), weight: m.weight }));
  }, [measurements]);

  // Exercise PR radar (top 5 exercises)
  const prData = useMemo(() => {
    const byEx = {};
    for (const w of workouts) {
      const key = w.exercise;
      const vol = (w.weight || 0) * (w.reps || 1);
      if (!byEx[key] || vol > byEx[key]) byEx[key] = vol;
    }
    return Object.entries(byEx).slice(0, 6).map(([ex, vol]) => ({ subject: ex.slice(0, 12), A: vol }));
  }, [workouts]);

  // Achievements
  const noSodaStreak = useMemo(() => {
    const days = Object.keys(nutrition).sort().reverse();
    let n = 0; for (const d of days) { if (!nutrition[d]?.soda) n++; else break; } return n;
  }, [nutrition]);
  const streak = useMemo(() => {
    const days = Object.keys(nutrition).sort().reverse();
    let s = 0; for (const d of days) { if (calcDayScore(nutrition[d]) >= 50) s++; else break; } return s;
  }, [nutrition]);
  const earned = useMemo(() => computeAchievements(workouts, nutrition, noSodaStreak, streak), [workouts, nutrition, noSodaStreak, streak]);

  // Monthly nutrition average
  const monthlyNutrition = useMemo(() => {
    const months = {};
    for (const [date, val] of Object.entries(nutrition)) {
      const key = date.slice(0, 7);
      if (!months[key]) months[key] = [];
      months[key].push(calcDayScore(val));
    }
    return Object.entries(months).sort().slice(-6).map(([k, scores]) => ({
      month: new Date(k + "-01").toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    }));
  }, [nutrition]);

  return (
    <div className="page-enter">
      <SectionTitle title="Analytics" sub="Your complete fitness picture at a glance." />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Monthly Workouts</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Last 6 months</div>
          {monthlyWorkouts.length === 0
            ? <EmptyState icon="🏋️" title="No data" sub="Start logging workouts." />
            : <ResponsiveContainer width="100%" height={200}>
                <BarChart data={monthlyWorkouts} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="month" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="workouts" name="Workouts" fill={C.accent} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
          }
        </Card>

        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Weight Trend</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Last 10 measurements</div>
          {weightTrend.length === 0
            ? <EmptyState icon="⚖️" title="No measurements" sub="Log body weight to see trend." />
            : <ResponsiveContainer width="100%" height={200}>
                <LineChart data={weightTrend} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke={C.accentG} strokeWidth={2.5} dot={{ fill: C.accentG, r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
          }
        </Card>

        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Nutrition Consistency</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Average score per month</div>
          {monthlyNutrition.length === 0
            ? <EmptyState icon="🥦" title="No nutrition data" sub="Start logging daily habits." />
            : <ResponsiveContainer width="100%" height={200}>
                <BarChart data={monthlyNutrition} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="month" tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="avg" name="Avg Score" fill={C.accentG} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
          }
        </Card>

        <Card>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Exercise Volume Radar</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>Best volume per exercise</div>
          {prData.length === 0
            ? <EmptyState icon="📡" title="No exercise data" sub="Log workouts to see radar." />
            : <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={prData}>
                  <PolarGrid stroke={C.border} />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: C.textMuted, fontSize: 10 }} />
                  <Radar name="Volume" dataKey="A" stroke={C.accentP} fill={C.accentP} fillOpacity={0.3} />
                </RadarChart>
              </ResponsiveContainer>
          }
        </Card>
      </div>

      {/* All achievements */}
      <Card>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>All Achievements</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          {ACHIEVEMENTS.map(a => {
            const e = earned.includes(a.id);
            return (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
                borderRadius: 12, background: e ? `${a.color}15` : C.surface,
                border: `1px solid ${e ? a.color + "44" : C.border}`, opacity: e ? 1 : .4, transition: "all .3s" }}>
                <span style={{ fontSize: 24 }}>{a.icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: e ? a.color : C.textMuted }}>{a.title}</div>
                  <div style={{ fontSize: 11, color: C.textMuted }}>{a.desc}</div>
                </div>
                {e && <span style={{ marginLeft: "auto", fontSize: 14, color: a.color }}>✓</span>}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE: PROFILE
// ═══════════════════════════════════════════════════════════════════════════════
function ProfileSettings({ profile, setProfile, workouts, nutrition, measurements, setWorkouts, setNutrition, setMeasurements }) {
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const save = () => {
    setProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const reset = () => {
    setWorkouts([]); setNutrition({}); setMeasurements({});
    setConfirm(false);
  };

  const total = workouts.length + Object.keys(nutrition).length + measurements.length;

  return (
    <div className="page-enter">
      <SectionTitle title="Profile & Settings" sub="Customize your experience." />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Your Profile</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label>Display Name</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Athlete" />
            </div>
            <div>
              <label>Starting Body Weight (kg)</label>
              <input type="number" value={form.bodyWeight} onChange={e => setForm(p => ({ ...p, bodyWeight: e.target.value }))} placeholder="75" />
            </div>
          </div>
          <Btn onClick={save} variant={saved ? "success" : "primary"} style={{ marginTop: 20 }}>
            {saved ? "✓ Saved!" : "💾 Save Profile"}
          </Btn>
        </Card>

        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Data Summary</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
            <DataRow label="Workout entries" value={workouts.length} />
            <DataRow label="Nutrition days tracked" value={Object.keys(nutrition).length} />
            <DataRow label="Measurement entries" value={measurements.length} />
            <DataRow label="Total data points" value={total} color={C.accent} />
          </div>
          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
            <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 12 }}>⚠️ Danger zone — this cannot be undone.</div>
            {!confirm
              ? <Btn variant="ghost" size="sm" onClick={() => setConfirm(true)}>🗑️ Reset All Data</Btn>
              : <div style={{ display: "flex", gap: 8 }}>
                  <Btn variant="danger" size="sm" onClick={reset}>Yes, delete everything</Btn>
                  <Btn variant="ghost" size="sm" onClick={() => setConfirm(false)}>Cancel</Btn>
                </div>
            }
          </div>
        </Card>
      </div>
    </div>
  );
}

const DataRow = ({ label, value, color = C.textPrimary }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "8px 0", borderBottom: `1px solid ${C.border}22` }}>
    <span style={{ fontSize: 13, color: C.textSecondary }}>{label}</span>
    <span style={{ fontSize: 15, fontWeight: 700, color }}>{value}</span>
  </div>
);

// ─── Achievement computation ──────────────────────────────────────────────────
function computeAchievements(workouts, nutrition, noSodaStreak, streak) {
  const earned = [];
  if (workouts.length >= 1) earned.push("first_workout");
  if (workouts.some(w => w.isPR)) earned.push("pr_achieved");
  if (streak >= 7) earned.push("streak_7");
  if (streak >= 14) earned.push("streak_14");
  if (noSodaStreak >= 7) earned.push("no_soda_7");
  if (workouts.length >= 30) earned.push("workouts_30");
  if (workouts.length >= 10) earned.push("workouts_10");
  const days = Object.keys(nutrition).sort().reverse();
  let water = 0; for (const d of days) { if (nutrition[d]?.water) water++; else break; }
  if (water >= 7) earned.push("hydrated_7");
  return earned;
}

// ─── NAV CONFIG ───────────────────────────────────────────────────────────────
const TABS = [
  { id: "dashboard", label: "Dashboard", icon: "🏠" },
  { id: "workout", label: "Workout", icon: "🏋️" },
  { id: "nutrition", label: "Nutrition", icon: "🥗" },
  { id: "measurements", label: "Body", icon: "📏" },
  { id: "analytics", label: "Analytics", icon: "📈" },
  { id: "profile", label: "Settings", icon: "⚙️" },
];

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [workouts, setWorkoutsRaw] = useState(() => LS.get("ft_workouts", SEED_WORKOUTS));
  const [nutrition, setNutritionRaw] = useState(() => LS.get("ft_nutrition", SEED_NUTRITION));
  const [measurements, setMeasurementsRaw] = useState(() => LS.get("ft_measurements", SEED_MEASUREMENTS));
  const [profile, setProfileRaw] = useState(() => LS.get("ft_profile", SEED_PROFILE));

  const setWorkouts = (v) => { const val = typeof v === "function" ? v(workouts) : v; LS.set("ft_workouts", val); setWorkoutsRaw(val); };
  const setNutrition = (v) => { const val = typeof v === "function" ? v(nutrition) : v; LS.set("ft_nutrition", val); setNutritionRaw(val); };
  const setMeasurements = (v) => { const val = typeof v === "function" ? v(measurements) : v; LS.set("ft_measurements", val); setMeasurementsRaw(val); };
  const setProfile = (v) => { const val = typeof v === "function" ? v(profile) : v; LS.set("ft_profile", val); setProfileRaw(val); };

  // Notification count
  const unread = useMemo(() => {
    const days = Object.keys(nutrition).sort().reverse();
    let s = 0; for (const d of days) { if (calcDayScore(nutrition[d]) >= 50) s++; else break; }
    let noSoda = 0; for (const d of days) { if (!nutrition[d]?.soda) noSoda++; else break; }
    return computeAchievements(workouts, nutrition, noSoda, s).length;
  }, [workouts, nutrition]);

  return (
    <>
      <style>{globalCSS}</style>
      <div style={{ display: "flex", minHeight: "100vh", background: C.bg }}>
        {/* Sidebar */}
        <nav style={{ width: 220, background: C.surface, borderRight: `1px solid ${C.border}`,
          display: "flex", flexDirection: "column", padding: "24px 0", position: "sticky", top: 0, height: "100vh",
          flexShrink: 0 }}>
          {/* Logo */}
          <div style={{ padding: "0 20px 28px", borderBottom: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10,
                background: `linear-gradient(135deg, ${C.accent}, ${C.accentP})`,
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>💪</div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif",
                  background: `linear-gradient(135deg, ${C.accent}, ${C.accentP})`,
                  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>FitTrack</div>
                <div style={{ fontSize: 10, color: C.textMuted, letterSpacing: ".06em" }}>PREMIUM</div>
              </div>
            </div>
          </div>
          {/* Nav links */}
          <div style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
            {TABS.map(t => {
              const active = tab === t.id;
              return (
                <button key={t.id} onClick={() => setTab(t.id)} style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
                  borderRadius: 10, cursor: "pointer", border: "none", textAlign: "left", width: "100%",
                  background: active ? `linear-gradient(135deg, ${C.accent}22, ${C.accentP}22)` : "transparent",
                  color: active ? C.textPrimary : C.textSecondary,
                  borderLeft: active ? `3px solid ${C.accent}` : "3px solid transparent",
                  fontFamily: "inherit", fontSize: 14, fontWeight: active ? 700 : 400, transition: "all .2s"
                }}>
                  <span style={{ fontSize: 16 }}>{t.icon}</span>
                  {t.label}
                  {t.id === "analytics" && unread > 0 && (
                    <span style={{ marginLeft: "auto", fontSize: 10, background: C.accent, color: "#fff",
                      borderRadius: 99, padding: "2px 6px", fontWeight: 700 }}>{unread}</span>
                  )}
                </button>
              );
            })}
          </div>
          {/* Bottom profile */}
          <div style={{ padding: "16px 20px", borderTop: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%",
                background: `linear-gradient(135deg, ${C.accent}, ${C.accentP})`,
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#fff" }}>
                {profile.name?.[0]?.toUpperCase() || "A"}
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{profile.name}</div>
                <div style={{ fontSize: 11, color: C.textMuted }}>All data local</div>
              </div>
            </div>
          </div>
        </nav>

        {/* Main content */}
        <main style={{ flex: 1, padding: "32px 36px", maxWidth: 1100, overflowY: "auto" }}>
          {tab === "dashboard" && <Dashboard workouts={workouts} nutrition={nutrition} measurements={measurements} profile={profile} />}
          {tab === "workout" && <WorkoutTracker workouts={workouts} setWorkouts={setWorkouts} />}
          {tab === "nutrition" && <NutritionTracker nutrition={nutrition} setNutrition={setNutrition} />}
          {tab === "measurements" && <Measurements measurements={measurements} setMeasurements={setMeasurements} />}
          {tab === "analytics" && <Analytics workouts={workouts} nutrition={nutrition} measurements={measurements} />}
          {tab === "profile" && <ProfileSettings profile={profile} setProfile={setProfile}
            workouts={workouts} nutrition={nutrition} measurements={measurements}
            setWorkouts={setWorkouts} setNutrition={setNutrition} setMeasurements={setMeasurements} />}
        </main>
      </div>
    </>
  );
}