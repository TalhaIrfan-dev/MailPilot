import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [apiStatus, setApiStatus] = useState("checking");
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/health`)
      .then((response) => {
        if (!response.ok) throw new Error("API unavailable");
        return response.json();
      })
      .then(() => { if (active) setApiStatus("online"); })
      .catch(() => { if (active) setApiStatus("offline"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/"><span className="brand-mark">M</span><span>MailPilot</span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          <a className="nav-link active" href="#dashboard"><span>▦</span> Dashboard</a>
          <span className="nav-link disabled"><span>♙</span> Recipients</span>
          <span className="nav-link disabled"><span>◫</span> Groups</span>
          <span className="nav-link disabled"><span>✉</span> Compose</span>
          <span className="nav-link disabled"><span>⌁</span> Attachments</span>
          <span className="nav-link disabled"><span>◷</span> Email history</span>
        </nav>
        <div className="sidebar-bottom">
          <div className="api-indicator"><span className={`status-dot ${apiStatus}`} /> API {apiStatus}</div>
          <button className="theme-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
            {theme === "light" ? "☾  Dark theme" : "☀  Light theme"}
          </button>
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div><div className="eyebrow">OVERVIEW</div><h1>Dashboard</h1></div>
          <div className="local-badge"><span /> Local workspace</div>
        </header>

        <section className="welcome-panel">
          <div className="welcome-copy">
            <div className="welcome-kicker">YOUR EMAIL WORKSPACE</div>
            <h2>Your emails, organized<br />and delivered.</h2>
            <p>One place to organize recipients, prepare personalized messages, and manage your email workflow.</p>
            <div className="setup-note"><span className="setup-icon">✓</span><span><strong>Foundation is ready to build on</strong><br />Your local workspace has been initialized.</span></div>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <div className="mail-illustration"><div className="mail-flap" /><div className="mail-line line-one" /><div className="mail-line line-two" /><div className="mail-line line-three" /><div className="mail-check">✓</div></div>
            <span className="spark spark-one">✦</span><span className="spark spark-two">✧</span>
          </div>
        </section>

        <section className="section-heading">
          <div><div className="eyebrow">GETTING STARTED</div><h2>Workspace setup</h2></div>
          <span className="phase-tag">Phase 1 · Foundation</span>
        </section>
        <section className="setup-grid">
          <article className="setup-card"><div className="card-icon purple">⌘</div><div className="card-status">READY</div><h3>Application foundation</h3><p>React frontend and Express backend are connected through a REST API.</p></article>
          <article className="setup-card"><div className="card-icon orange">▤</div><div className="card-status">LOCAL</div><h3>JSON data storage</h3><p>Application records will be stored in local JSON files, not a database.</p></article>
          <article className="setup-card"><div className="card-icon green">⌁</div><div className="card-status">PRIVATE</div><h3>Document storage</h3><p>Uploaded files will remain in private local folders on this computer.</p></article>
        </section>
        <footer className="footer-note"><span>MailPilot</span><span>Local-first email management</span></footer>
      </main>
    </div>
  );
}
