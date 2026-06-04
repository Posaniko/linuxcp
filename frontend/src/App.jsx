import { useEffect, useState } from "react"

const API = ""
const TOKEN_KEY = "linuxcp_token"
const USER_KEY = "linuxcp_user"

const C = {
  bg: "#060709",
  surface: "#0c0f14",
  surface2: "#111620",
  border: "#161d2e",
  border2: "#1e2840",
  accent: "#22d3ee",
  green: "#10b981",
  orange: "#f59e0b",
  red: "#ef4444",
  purple: "#8b5cf6",
  text: "#e2e8f0",
  muted: "#3d4f6e",
  muted2: "#5a7099",
}

const S = {
  input: {
    display: "block", width: "100%", padding: "9px 12px", marginBottom: 10,
    background: C.bg, border: `1px solid ${C.border2}`, borderRadius: 3,
    color: C.text, fontSize: 12, outline: "none",
  },
  btn: (bg = C.accent, fg = C.bg) => ({
    padding: "8px 18px", background: bg, color: fg, border: "none",
    borderRadius: 3, cursor: "pointer", fontWeight: 600, fontSize: 11, letterSpacing: "0.04em",
  }),
  ghost: (color = C.accent) => ({
    padding: "6px 14px", background: "transparent", border: `1px solid ${color}50`,
    color, borderRadius: 3, cursor: "pointer", fontSize: 11,
  }),
  card: (p = 20) => ({
    background: C.surface, border: `1px solid ${C.border}`, borderRadius: 4, padding: p,
  }),
  th: {
    textAlign: "left", padding: "9px 16px", fontSize: 10, color: C.muted2,
    textTransform: "uppercase", letterSpacing: "0.12em", background: C.surface2,
    borderBottom: `1px solid ${C.border}`,
  },
  td: {
    padding: "10px 16px", fontSize: 12, color: "#8899bb", borderBottom: `1px solid ${C.border}`,
  },
  label: {
    fontSize: 10, color: C.muted2, textTransform: "uppercase",
    letterSpacing: "0.12em", marginBottom: 6, display: "block",
  },
  h2: {
    fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 24, display: "flex",
    alignItems: "center", gap: 8, letterSpacing: "0.02em",
  },
  badge: (color) => ({
    display: "inline-block", padding: "2px 8px", borderRadius: 2, fontSize: 10,
    fontWeight: 600, letterSpacing: "0.06em", background: `${color}18`,
    color, border: `1px solid ${color}35`,
  }),
  msg: (ok) => ({
    fontSize: 11, color: ok ? C.green : C.red, marginTop: 10, display: "flex", alignItems: "center", gap: 6,
  }),
  pre: {
    background: C.bg, border: `1px solid ${C.border}`, borderRadius: 3, padding: 16,
    fontSize: 11, color: "#6b85aa", overflowX: "auto", maxHeight: 340, overflowY: "auto",
    whiteSpace: "pre-wrap", lineHeight: 1.6,
  },
  search: {
    padding: "7px 12px", background: C.bg, border: `1px solid ${C.border2}`,
    borderRadius: 3, color: C.text, fontSize: 12, outline: "none", width: 220,
  },
}

const TABS = ["dashboard", "apps", "users", "services", "firewall", "logs", "updates", "cron", "files"]
const TAB_HU = {
  dashboard: "Dashboard",
  apps: "App Store",
  users: "Felhasznalok",
  services: "Szolgaltatasok",
  firewall: "Tuzfal",
  logs: "Logok",
  updates: "Frissitesek",
  cron: "Cron",
  files: "Fajlok",
}

const gb = (b) => (b / 1024 ** 3).toFixed(1)

function GlobalStyle() {
  useEffect(() => {
    const style = document.createElement("style")
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { height: 100%; }
      body { background: ${C.bg}; color: ${C.text}; font-family: 'Courier New', monospace; overflow-x: hidden; }
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track { background: ${C.bg}; }
      ::-webkit-scrollbar-thumb { background: ${C.border2}; border-radius: 2px; }
      input, textarea, button { font-family: 'IBM Plex Mono', monospace; }
      input:focus, textarea:focus { outline: 1px solid ${C.accent}40; }
      tr:hover td { background: ${C.surface2}; }
    `
    document.head.appendChild(style)
    return () => document.head.removeChild(style)
  }, [])
  return null
}

function authHeaders(extra = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra
}

function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: authHeaders(options.headers || {}),
  })
  const data = await response.json().catch(() => ({}))
  if (response.status === 401) {
    clearAuth()
    window.location.reload()
    throw new Error(data.detail || "A bejelentkezes lejart")
  }
  if (!response.ok) throw new Error(data.detail || "Hiba tortent")
  return data
}

function ProgressBar({ value, color = C.accent }) {
  return (
    <div style={{ height: 4, background: C.border2, borderRadius: 2, overflow: "hidden", marginTop: 8 }}>
      <div style={{ height: "100%", width: `${Math.min(value, 100)}%`, background: color, borderRadius: 2, transition: "width 0.6s ease" }} />
    </div>
  )
}

function Login({ onLogin }) {
  const [form, setForm] = useState({ username: "", password: "" })
  const [err, setErr] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = () => {
    if (!form.username || !form.password) return
    setLoading(true)
    setErr("")
    fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    })
      .then((r) => r.json())
      .then((d) => {
        setLoading(false)
        if (d.status === "ok" && d.token) onLogin(d)
        else setErr(d.detail || "Hibas bejelentkezes")
      })
      .catch(() => {
        setLoading(false)
        setErr("Szerver nem erheto el")
      })
  }

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: C.bg }}>
      <div style={{ position: "fixed", inset: 0, backgroundImage: `linear-gradient(${C.border}33 1px, transparent 1px), linear-gradient(90deg, ${C.border}33 1px, transparent 1px)`, backgroundSize: "48px 48px", pointerEvents: "none" }} />
      <div style={{ position: "relative", width: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em" }}>
            <span style={{ color: C.accent }}>Linux</span><span style={{ color: C.text }}>CP</span>
          </div>
          <div style={{ fontSize: 10, color: C.muted2, marginTop: 6, letterSpacing: "0.2em", textTransform: "uppercase" }}>Control Panel</div>
        </div>
        <div style={{ ...S.card(28) }}>
          <span style={S.label}>Bejelentkezes</span>
          <input placeholder="Felhasznalonev" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} style={S.input} autoFocus />
          <input placeholder="Jelszo" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} onKeyDown={(e) => e.key === "Enter" && submit()} style={{ ...S.input, marginBottom: err ? 8 : 18 }} />
          {err && <div style={{ fontSize: 11, color: C.red, marginBottom: 14 }}>{err}</div>}
          <button onClick={submit} disabled={loading} style={{ ...S.btn(), width: "100%", padding: "11px", fontSize: 12 }}>
            {loading ? "Ellenorzes..." : "Bejelentkezes"}
          </button>
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    const go = () => apiFetch("/api/dashboard").then(setData).catch(() => {})
    go()
    const i = setInterval(go, 2000)
    return () => clearInterval(i)
  }, [])

  if (!data) return <div style={{ color: C.muted, padding: 40, fontSize: 12 }}>Toltes...</div>

  const uh = Math.floor(data.uptime / 3600)
  const um = Math.floor((data.uptime % 3600) / 60)
  const stats = [
    { label: "CPU", value: `${data.cpu}%`, sub: "processzor terheles", color: data.cpu > 80 ? C.red : data.cpu > 60 ? C.orange : C.accent, bar: data.cpu },
    { label: "RAM", value: `${data.ram.percent}%`, sub: `${gb(data.ram.used)} / ${gb(data.ram.total)} GB`, color: data.ram.percent > 85 ? C.red : data.ram.percent > 65 ? C.orange : C.green, bar: data.ram.percent },
    { label: "Disk", value: `${data.disk.percent}%`, sub: `${gb(data.disk.used)} / ${gb(data.disk.total)} GB`, color: C.orange, bar: data.disk.percent },
    { label: "Uptime", value: `${uh}h`, sub: `${um} perc`, color: C.purple, bar: null },
  ]

  return (
    <div>
      <div style={S.h2}>Dashboard</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        {stats.map((st) => (
          <div key={st.label} style={{ ...S.card(20), position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, ${st.color}80, transparent)` }} />
            <span style={S.label}>{st.label}</span>
            <div style={{ fontSize: 28, fontWeight: 700, color: st.color, letterSpacing: "-0.03em" }}>{st.value}</div>
            <div style={{ fontSize: 11, color: C.muted2, marginTop: 4 }}>{st.sub}</div>
            {st.bar !== null && <ProgressBar value={st.bar} color={st.color} />}
          </div>
        ))}
      </div>
    </div>
  )
}

function AppCatalog() {
  const [apps, setApps] = useState([])
  const [msg, setMsg] = useState({ text: "", ok: true })
  const [busy, setBusy] = useState("")

  const load = () => apiFetch("/api/apps")
    .then((d) => setApps(d.apps || []))
    .catch((e) => setMsg({ text: e.message, ok: false }))

  useEffect(() => { load() }, [])

  const install = (pkg) => {
    setBusy(pkg)
    setMsg({ text: "", ok: true })
    apiFetch("/api/apps/install", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ package: pkg }),
    }).then((d) => {
      setMsg({ text: d.message || "Telepites kesz", ok: true })
      setBusy("")
      load()
    }).catch((e) => {
      setMsg({ text: e.message, ok: false })
      setBusy("")
    })
  }

  return (
    <div>
      <div style={S.h2}>Szolgaltatas katalgus</div>
      <div style={{ ...S.card(16), marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, color: C.text, marginBottom: 4 }}>Elore beallitott szolgaltatasok</div>
          <div style={{ fontSize: 11, color: C.muted2 }}>Egy kattintassal telepitheted a gyakori szervercsomagokat.</div>
        </div>
        <button onClick={load} style={S.ghost(C.accent)}>Frissites</button>
      </div>
      {msg.text && <div style={{ ...S.msg(msg.ok), marginBottom: 14 }}>{msg.text}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
        {apps.map((app) => (
          <div key={app.id} style={{ ...S.card(18), position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, ${app.installed ? C.green : C.accent}80, transparent)` }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{app.name}</div>
              <span style={S.badge(app.installed ? C.green : C.orange)}>{app.installed ? "telepitve" : "elerheto"}</span>
            </div>
            <div style={{ fontSize: 11, color: C.muted2, marginBottom: 10 }}>{app.description}</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16 }}>
              <span style={S.badge(C.muted2)}>{app.category}</span>
              <span style={{ fontSize: 10, color: C.muted }}>{app.package}</span>
            </div>
            <button
              onClick={() => install(app.package)}
              disabled={app.installed || busy === app.package}
              style={S.btn(app.installed ? C.muted : C.accent, C.bg)}
            >
              {app.installed ? "Telepitve" : busy === app.package ? "Telepites..." : "Telepites"}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Users() {
  const [users, setUsers] = useState([])
  const [form, setForm] = useState({ username: "", password: "", sudo: false })
  const [msg, setMsg] = useState({ text: "", ok: true })

  const load = () => apiFetch("/api/users").then(setUsers).catch((e) => setMsg({ text: e.message, ok: false }))
  useEffect(() => { load() }, [])

  const create = () => {
    apiFetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).then((d) => {
      setMsg({ text: d.status === "created" ? `${form.username} letrehozva` : "Hiba", ok: d.status === "created" })
      if (d.status === "created") {
        setForm({ username: "", password: "", sudo: false })
        load()
      }
    }).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  const remove = (username) => {
    if (!confirm(`Torlod: ${username}?`)) return
    apiFetch(`/api/users/${username}`, { method: "DELETE" })
      .then(() => {
        setMsg({ text: `${username} torolve`, ok: true })
        load()
      })
      .catch((e) => setMsg({ text: e.message, ok: false }))
  }

  return (
    <div>
      <div style={S.h2}>Felhasznalok</div>
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
        <div style={S.card(20)}>
          <span style={{ ...S.label, marginBottom: 14 }}>Uj felhasznalo</span>
          <input placeholder="Felhasznalonev" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} style={S.input} />
          <input placeholder="Jelszo" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={S.input} />
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 11, color: C.muted2, cursor: "pointer" }}>
            <input type="checkbox" checked={form.sudo} onChange={(e) => setForm({ ...form, sudo: e.target.checked })} />
            sudo jogosultsag
          </label>
          <button onClick={create} style={S.btn()}>Letrehozas</button>
          {msg.text && <div style={S.msg(msg.ok)}>{msg.text}</div>}
        </div>
        <div style={{ ...S.card(0), overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Felhasznalo", "UID", "Home", "Shell", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.username}>
                <td style={{ ...S.td, color: C.text, fontWeight: 600 }}>{u.username}</td>
                <td style={S.td}><span style={S.badge(C.muted2)}>{u.uid}</span></td>
                <td style={{ ...S.td, fontSize: 11 }}>{u.home}</td>
                <td style={{ ...S.td, fontSize: 11 }}>{u.shell}</td>
                <td style={S.td}><button onClick={() => remove(u.username)} style={S.ghost(C.red)}>Torles</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Services() {
  const [services, setServices] = useState([])
  const [logs, setLogs] = useState("")
  const [msg, setMsg] = useState("")

  const load = () => apiFetch("/api/services").then(setServices).catch((e) => setMsg(e.message))
  useEffect(() => { load() }, [])

  const action = (name, act) => {
    apiFetch(`/api/services/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: act }),
    }).then((d) => {
      setMsg(`${name} -> ${act}: ${d.status}`)
      load()
    }).catch((e) => setMsg(e.message))
  }

  const showLogs = (name) => {
    apiFetch(`/api/services/${name}/logs`).then((d) => setLogs(d.logs)).catch((e) => setMsg(e.message))
  }

  return (
    <div>
      <div style={S.h2}>Szolgaltatasok</div>
      {msg && <div style={{ ...S.msg(true), marginBottom: 14 }}>{msg}</div>}
      {logs && <pre style={{ ...S.pre, marginBottom: 16 }}>{logs}</pre>}
      <div style={{ ...S.card(0), overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Szolgaltatas", "Allapot", "Sub", "Leiras", "Muveletek"].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr></thead>
          <tbody>{services.map((sv) => (
            <tr key={sv.name}>
              <td style={{ ...S.td, color: C.text, fontWeight: 600, fontSize: 11 }}>{sv.name}</td>
              <td style={S.td}><span style={S.badge(sv.active === "active" ? C.green : sv.active === "failed" ? C.red : C.muted2)}>{sv.active}</span></td>
              <td style={{ ...S.td, fontSize: 11 }}>{sv.sub}</td>
              <td style={{ ...S.td, fontSize: 11 }}>{sv.description}</td>
              <td style={S.td}>
                <div style={{ display: "flex", gap: 5 }}>
                  <button onClick={() => action(sv.name, "start")} style={S.ghost(C.green)}>start</button>
                  <button onClick={() => action(sv.name, "stop")} style={S.ghost(C.red)}>stop</button>
                  <button onClick={() => action(sv.name, "restart")} style={S.ghost(C.accent)}>restart</button>
                  <button onClick={() => showLogs(sv.name)} style={S.ghost(C.purple)}>log</button>
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

function Firewall() {
  const [status, setStatus] = useState("")
  const [form, setForm] = useState({ action: "allow", port: "", proto: "tcp" })
  const [msg, setMsg] = useState({ text: "", ok: true })

  const load = () => apiFetch("/api/firewall").then((d) => setStatus(d.output)).catch((e) => setMsg({ text: e.message, ok: false }))
  useEffect(() => { load() }, [])

  const addRule = () => {
    apiFetch("/api/firewall/rule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).then((d) => {
      setMsg({ text: d.output || d.status, ok: d.status === "ok" })
      load()
    }).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  return (
    <div>
      <div style={S.h2}>Tuzfal</div>
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
        <div style={S.card(20)}>
          <input placeholder="Port" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} style={S.input} />
          <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
            {["allow", "deny"].map((a) => <button key={a} onClick={() => setForm({ ...form, action: a })} style={{ ...S.ghost(form.action === a ? C.accent : C.muted), flex: 1 }}>{a}</button>)}
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
            {["tcp", "udp"].map((p) => <button key={p} onClick={() => setForm({ ...form, proto: p })} style={{ ...S.ghost(form.proto === p ? C.accent : C.muted), flex: 1 }}>{p}</button>)}
          </div>
          <button onClick={addRule} style={S.btn()}>Hozzaadas</button>
          {msg.text && <div style={S.msg(msg.ok)}>{msg.text}</div>}
        </div>
        <div style={S.card(20)}>
          <pre style={{ ...S.pre, maxHeight: 400 }}>{status}</pre>
        </div>
      </div>
    </div>
  )
}

function Logs() {
  const [logs, setLogs] = useState("")
  const [unit, setUnit] = useState("")
  const [lines, setLines] = useState("100")

  const load = () => apiFetch(`/api/logs?unit=${unit}&lines=${lines}`).then((d) => setLogs(d.logs)).catch((e) => setLogs(e.message))

  return (
    <div>
      <div style={S.h2}>Logok</div>
      <div style={S.card(20)}>
        <div style={{ display: "flex", gap: 10, marginBottom: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <span style={S.label}>Service</span>
            <input placeholder="pl. nginx, ssh, linuxcp" value={unit} onChange={(e) => setUnit(e.target.value)} style={{ ...S.input, marginBottom: 0 }} />
          </div>
          <div style={{ width: 90 }}>
            <span style={S.label}>Sorok</span>
            <input value={lines} onChange={(e) => setLines(e.target.value)} style={{ ...S.input, marginBottom: 0 }} />
          </div>
          <button onClick={load} style={S.btn()}>Lekeres</button>
        </div>
        <pre style={{ ...S.pre, maxHeight: 540 }}>{logs || "Nincs log..."}</pre>
      </div>
    </div>
  )
}

function Updates() {
  const [packages, setPackages] = useState([])
  const [output, setOutput] = useState("")
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState({ text: "", ok: true })

  const check = () => apiFetch("/api/updates").then((d) => setPackages(d.packages)).catch((e) => setMsg({ text: e.message, ok: false }))
  useEffect(() => { check() }, [])

  const upgrade = () => {
    setLoading(true)
    apiFetch("/api/updates/upgrade", { method: "POST" }).then((d) => {
      setOutput(d.output)
      setLoading(false)
      setMsg({ text: d.status === "ok" ? "Frissites kesz" : "Hiba", ok: d.status === "ok" })
      check()
    }).catch((e) => {
      setLoading(false)
      setMsg({ text: e.message, ok: false })
    })
  }

  return (
    <div>
      <div style={S.h2}>Frissitesek</div>
      <div style={{ ...S.card(0), marginBottom: 14, overflow: "hidden" }}>
        <div style={{ padding: "14px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={S.badge(packages.length > 0 ? C.orange : C.green)}>{packages.length} csomag</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={check} style={S.ghost(C.accent)}>Ellenorzes</button>
            <button onClick={upgrade} disabled={loading} style={S.btn(C.green)}>{loading ? "Folyamatban..." : "Osszes frissitese"}</button>
          </div>
        </div>
        {msg.text && <div style={{ ...S.msg(msg.ok), padding: "10px 20px" }}>{msg.text}</div>}
      </div>
      {packages.length > 0 && <pre style={S.pre}>{packages.join("\n")}</pre>}
      {output && <pre style={{ ...S.pre, marginTop: 14 }}>{output}</pre>}
    </div>
  )
}

function Cron() {
  const [jobs, setJobs] = useState([])
  const [form, setForm] = useState({ schedule: "0 * * * *", command: "" })
  const [msg, setMsg] = useState({ text: "", ok: true })

  const load = () => apiFetch("/api/cron").then((d) => setJobs(d.jobs)).catch((e) => setMsg({ text: e.message, ok: false }))
  useEffect(() => { load() }, [])

  const add = () => {
    apiFetch("/api/cron", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).then(() => {
      setMsg({ text: "Feladat hozzaadva", ok: true })
      setForm({ ...form, command: "" })
      load()
    }).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  const remove = (i) => {
    if (!confirm("Torlod ezt a feladatot?")) return
    apiFetch(`/api/cron/${i}`, { method: "DELETE" }).then(() => {
      setMsg({ text: "Torolve", ok: true })
      load()
    }).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  return (
    <div>
      <div style={S.h2}>Cron feladatok</div>
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
        <div style={S.card(20)}>
          <input placeholder="Cron kifejezes" value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} style={S.input} />
          <input placeholder="Parancs" value={form.command} onChange={(e) => setForm({ ...form, command: e.target.value })} style={S.input} />
          <button onClick={add} style={S.btn()}>Hozzaadas</button>
          {msg.text && <div style={S.msg(msg.ok)}>{msg.text}</div>}
        </div>
        <div style={{ ...S.card(0), overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Utemezes", "Parancs", ""].map((h) => <th key={h} style={S.th}>{h}</th>)}</tr></thead>
            <tbody>{jobs.map((j, i) => {
              const parts = j.split(" ")
              return (
                <tr key={i}>
                  <td style={{ ...S.td, color: C.accent, fontSize: 11 }}>{parts.slice(0, 5).join(" ")}</td>
                  <td style={{ ...S.td, fontSize: 11 }}>{parts.slice(5).join(" ")}</td>
                  <td style={S.td}><button onClick={() => remove(i)} style={S.ghost(C.red)}>Torles</button></td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Files() {
  const [path, setPath] = useState("/etc")
  const [entries, setEntries] = useState([])
  const [file, setFile] = useState(null)
  const [content, setContent] = useState("")
  const [msg, setMsg] = useState({ text: "", ok: true })

  const browse = (p) => {
    setFile(null)
    setMsg({ text: "", ok: true })
    apiFetch(`/api/files?path=${encodeURIComponent(p)}`).then((d) => {
      setEntries(d.entries || [])
      setPath(p)
    }).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  useEffect(() => { browse("/etc") }, [])

  const openFile = (p) => {
    setFile(p)
    apiFetch(`/api/files/content?path=${encodeURIComponent(p)}`).then((d) => setContent(d.content || "")).catch((e) => setMsg({ text: e.message, ok: false }))
  }

  const save = () => {
    apiFetch("/api/files/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: file, content }),
    }).then((d) => setMsg({ text: d.status === "saved" ? `Mentve (backup: ${d.backup})` : "Hiba", ok: d.status === "saved" }))
      .catch((e) => setMsg({ text: e.message, ok: false }))
  }

  return (
    <div>
      <div style={S.h2}>Fajlok</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button onClick={() => browse("/etc")} style={S.ghost(path.startsWith("/etc") ? C.accent : C.muted)}>/etc</button>
        <button onClick={() => browse("/var/log")} style={S.ghost(path.startsWith("/var/log") ? C.accent : C.muted)}>/var/log</button>
      </div>
      {file ? (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, background: C.surface, border: `1px solid ${C.border}`, padding: "10px 16px", borderRadius: 3 }}>
            <span style={{ fontSize: 11, color: C.accent }}>{file}</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setFile(null); browse(path) }} style={S.ghost(C.muted2)}>Vissza</button>
              <button onClick={save} style={S.btn(C.green)}>Mentes</button>
            </div>
          </div>
          {msg.text && <div style={{ ...S.msg(msg.ok), marginBottom: 10 }}>{msg.text}</div>}
          <textarea value={content} onChange={(e) => setContent(e.target.value)} style={{ ...S.input, height: 480, resize: "vertical", fontSize: 12, lineHeight: 1.7, marginBottom: 0 }} />
        </div>
      ) : (
        <div style={{ ...S.card(0), overflow: "hidden" }}>
          {entries.map((e) => (
            <div key={e.path} onClick={() => e.is_dir ? browse(e.path) : openFile(e.path)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 16px", cursor: "pointer", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 12, color: e.is_dir ? C.accent : C.text }}>{e.name}</span>
              <span style={{ marginLeft: "auto", fontSize: 10, color: C.muted }}>{e.is_dir ? "mappa" : "fajl"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState("dashboard")
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const handleLogin = (data) => {
    const nextUser = { username: data.username, role: data.role }
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
  }

  const handleLogout = () => {
    apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {})
    clearAuth()
    setUser(null)
  }

  if (!user) return <><GlobalStyle /><Login onLogin={handleLogin} /></>

  return (
    <>
      <GlobalStyle />
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: C.bg }}>
        <nav style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "0 24px", display: "flex", alignItems: "center", position: "sticky", top: 0, zIndex: 100, flexShrink: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.01em", marginRight: 20, padding: "16px 0" }}>
            <span style={{ color: C.accent }}>Linux</span><span style={{ color: C.text }}>CP</span>
          </div>
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{
              background: "none", border: "none",
              borderBottom: tab === t ? `2px solid ${C.accent}` : "2px solid transparent",
              color: tab === t ? C.accent : C.muted2,
              padding: "17px 13px", cursor: "pointer", fontSize: 11, letterSpacing: "0.04em",
            }}>{TAB_HU[t]}</button>
          ))}
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={S.badge(user.role === "admin" ? C.green : C.muted2)}>{user.role}</span>
            <span style={{ fontSize: 11, color: C.muted2 }}>{user.username}</span>
            <button onClick={handleLogout} style={S.ghost(C.muted)}>Kilepes</button>
          </div>
        </nav>
        <main style={{ flex: 1, padding: "28px 32px" }}>
          {tab === "dashboard" && <Dashboard />}
          {tab === "apps" && <AppCatalog />}
          {tab === "users" && <Users />}
          {tab === "services" && <Services />}
          {tab === "firewall" && <Firewall />}
          {tab === "logs" && <Logs />}
          {tab === "updates" && <Updates />}
          {tab === "cron" && <Cron />}
          {tab === "files" && <Files />}
        </main>
      </div>
    </>
  )
}
