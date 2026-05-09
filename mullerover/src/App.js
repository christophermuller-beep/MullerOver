import { useState, useRef, useEffect, useCallback } from "react";

const TAGS = ["General", "Work", "Idea", "Prayer", "Follow Up", "Personal", "Shopping"];

const TAG_COLORS = {
  General:      "#4D9FFF",
  Work:         "#3B82F6",
  Idea:         "#F59E0B",
  Prayer:       "#8B5CF6",
  "Follow Up":  "#EF4444",
  Personal:     "#10B981",
  Shopping:     "#F97316",
};

const STORAGE_KEY = "mullerover_notes";

function formatTimestamp(date = new Date()) {
  return date.toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  });
}

function getFileName(tag, date = new Date()) {
  const ts = date.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `MullerOver_${tag.replace(/\s+/g, "-")}_${ts}.txt`;
}

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveNotesToStorage(notes) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

export default function App() {
  const [activeNote, setActiveNote] = useState({ text: "", tag: "General" });
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState(null);
  const [savedNotes, setSavedNotes] = useState(loadNotes);
  const [view, setView] = useState("compose");
  const [pulse, setPulse] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const recognitionRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!isRecording) return;
    const interval = setInterval(() => setPulse(p => !p), 600);
    return () => clearInterval(interval);
  }, [isRecording]);

  const startRecording = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus({ type: "error", message: "Voice not supported in this browser. Try Chrome or Safari." });
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    let finalTranscript = activeNote.text;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += (finalTranscript ? " " : "") + event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      setActiveNote(n => ({ ...n, text: finalTranscript + (interim ? ` ${interim}` : "") }));
    };

    recognition.onerror = (e) => {
      setStatus({ type: "error", message: `Mic error: ${e.error}` });
      setIsRecording(false);
    };

    recognition.onend = () => {
      setActiveNote(n => ({ ...n, text: finalTranscript }));
      setIsRecording(false);
    };

    recognition.start();
    recognitionRef.current = recognition;
    setIsRecording(true);
    setStatus(null);
  }, [activeNote.text]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const saveNote = useCallback(() => {
    if (!activeNote.text.trim()) {
      setStatus({ type: "error", message: "Nothing to save! Add some text first." });
      return;
    }
    const now = new Date();
    const newNote = {
      id: Date.now(),
      text: activeNote.text.trim(),
      tag: activeNote.tag,
      timestamp: formatTimestamp(now),
      isoDate: now.toISOString(),
      fileName: getFileName(activeNote.tag, now),
    };
    const updated = [newNote, ...savedNotes];
    setSavedNotes(updated);
    saveNotesToStorage(updated);
    setActiveNote({ text: "", tag: "General" });
    setStatus({ type: "success", message: "Saved to your notes!" });
    setTimeout(() => setStatus(null), 3000);
  }, [activeNote, savedNotes]);

  const downloadNote = useCallback((note) => {
    const content = `[${note.tag}] ${note.timestamp}\n${"─".repeat(40)}\n\n${note.text}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = note.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const downloadAndSaveCurrent = useCallback(() => {
    if (!activeNote.text.trim()) {
      setStatus({ type: "error", message: "Nothing to save! Add some text first." });
      return;
    }
    const now = new Date();
    const newNote = {
      id: Date.now(),
      text: activeNote.text.trim(),
      tag: activeNote.tag,
      timestamp: formatTimestamp(now),
      isoDate: now.toISOString(),
      fileName: getFileName(activeNote.tag, now),
    };
    const updated = [newNote, ...savedNotes];
    setSavedNotes(updated);
    saveNotesToStorage(updated);
    downloadNote(newNote);
    setActiveNote({ text: "", tag: "General" });
    setStatus({ type: "success", message: "Saved and downloaded to Files!" });
    setTimeout(() => setStatus(null), 3000);
  }, [activeNote, savedNotes, downloadNote]);

  const copyNote = useCallback((note) => {
    navigator.clipboard.writeText(note.text).then(() => {
      setStatus({ type: "success", message: "Copied to clipboard!" });
      setTimeout(() => setStatus(null), 2500);
    });
  }, []);

  const deleteNote = useCallback((id) => {
    const updated = savedNotes.filter(n => n.id !== id);
    setSavedNotes(updated);
    saveNotesToStorage(updated);
    setDeleteConfirm(null);
  }, [savedNotes]);

  const clearNote = () => {
    if (isRecording) stopRecording();
    setActiveNote({ text: "", tag: "General" });
    setStatus(null);
  };

  const s = styles;

  return (
    <div style={s.root}>
      <div style={s.bg} />

      <header style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}>
            <span style={s.logoIcon}>◉</span>
            <span style={s.logoText}>MULLEROVER</span>
          </div>
          <nav style={s.nav}>
            {["compose", "saved"].map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{ ...s.navBtn, ...(view === v ? s.navBtnActive : {}) }}
              >
                {v === "compose" ? "New Note" : `Saved (${savedNotes.length})`}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={s.main}>
        {view === "compose" ? (
          <div style={s.composeArea}>
            <div style={s.tagRow}>
              {TAGS.map(tag => (
                <button
                  key={tag}
                  onClick={() => setActiveNote(n => ({ ...n, tag }))}
                  style={{
                    ...s.tagBtn,
                    ...(activeNote.tag === tag ? {
                      background: TAG_COLORS[tag],
                      color: "#fff",
                      borderColor: TAG_COLORS[tag],
                    } : {}),
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div style={s.noteCard}>
              <div style={s.noteHeader}>
                <span style={{ ...s.tagPill, background: TAG_COLORS[activeNote.tag] }}>
                  {activeNote.tag}
                </span>
                <span style={s.timestamp}>{formatTimestamp()}</span>
              </div>
              <textarea
                ref={textareaRef}
                value={activeNote.text}
                onChange={e => setActiveNote(n => ({ ...n, text: e.target.value }))}
                placeholder={isRecording ? "Listening..." : "Tap the mic or type your note here..."}
                style={{ ...s.textarea, ...(isRecording ? s.textareaRecording : {}) }}
              />
              <div style={s.charCount}>{activeNote.text.length} chars</div>
            </div>

            <div style={s.controls}>
              <button
                onClick={isRecording ? stopRecording : startRecording}
                style={{
                  ...s.micBtn,
                  ...(isRecording ? s.micBtnActive : {}),
                  ...(isRecording && pulse ? s.micBtnPulse : {}),
                }}
              >
                <span style={s.micIcon}>{isRecording ? "⏹" : "🎤"}</span>
                <span style={s.micLabel}>{isRecording ? "Stop" : "Voice"}</span>
              </button>

              <div style={s.actionBtns}>
                <button onClick={clearNote} style={s.clearBtn}>Clear</button>
                <button onClick={saveNote} style={s.saveBtn}>Save Note</button>
                <button onClick={downloadAndSaveCurrent} style={s.downloadBtn}>
                  ↓ Save to Files
                </button>
              </div>
            </div>

            {status && (
              <div style={{
                ...s.statusBanner,
                ...(status.type === "success" ? s.statusSuccess : {}),
                ...(status.type === "error" ? s.statusError : {}),
              }}>
                {status.type === "success" ? "✓ " : "✗ "}{status.message}
              </div>
            )}
          </div>
        ) : (
          <div style={s.savedList}>
            {status && (
              <div style={{ ...s.statusBanner, ...s.statusSuccess, marginBottom: "8px" }}>
                ✓ {status.message}
              </div>
            )}
            {savedNotes.length === 0 ? (
              <div style={s.emptyState}>
                <div style={s.emptyIcon}>◎</div>
                <p style={s.emptyText}>No saved notes yet.</p>
                <p style={s.emptySubtext}>Tap "New Note" to get started.</p>
              </div>
            ) : (
              savedNotes.map(note => (
                <div key={note.id} style={s.savedCard}>
                  <div style={s.savedCardHeader}>
                    <span style={{ ...s.tagPill, background: TAG_COLORS[note.tag], fontSize: "11px" }}>
                      {note.tag}
                    </span>
                    <span style={s.savedTimestamp}>{note.timestamp}</span>
                  </div>
                  <p style={s.savedText}>{note.text}</p>
                  <div style={s.savedActions}>
                    <button onClick={() => copyNote(note)} style={s.iconBtn} title="Copy">
                      📋 Copy
                    </button>
                    <button onClick={() => downloadNote(note)} style={s.iconBtn} title="Download">
                      ↓ Download
                    </button>
                    {deleteConfirm === note.id ? (
                      <div style={s.deleteConfirmRow}>
                        <span style={s.deleteConfirmText}>Delete?</span>
                        <button onClick={() => deleteNote(note.id)} style={s.deleteYes}>Yes</button>
                        <button onClick={() => setDeleteConfirm(null)} style={s.deleteNo}>No</button>
                      </div>
                    ) : (
                      <button onClick={() => setDeleteConfirm(note.id)} style={s.iconBtnDanger}>
                        🗑 Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <footer style={s.footer}>
        MullerOver · Notes saved on this device · Download to sync with OneDrive
      </footer>
    </div>
  );
}

const styles = {
  root: {
    minHeight: "100vh",
    minHeight: "100dvh",
    background: "#03091A",
    color: "#C8D8F0",
    fontFamily: "'Georgia', 'Times New Roman', serif",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  bg: {
    position: "fixed",
    inset: 0,
    background: [
      "radial-gradient(ellipse 90% 70% at 15% 5%, #0A2050 0%, transparent 55%)",
      "radial-gradient(ellipse 70% 90% at 85% 95%, #061535 0%, transparent 55%)",
      "radial-gradient(ellipse 50% 50% at 50% 50%, #071428 0%, transparent 80%)",
    ].join(", "),
    zIndex: 0,
    pointerEvents: "none",
  },
  header: {
    position: "relative",
    zIndex: 10,
    borderBottom: "1px solid rgba(100, 160, 255, 0.12)",
    padding: "env(safe-area-inset-top, 16px) 24px 16px",
    paddingTop: "max(env(safe-area-inset-top), 16px)",
    background: "rgba(3, 9, 26, 0.7)",
    backdropFilter: "blur(12px)",
  },
  headerInner: {
    maxWidth: "720px",
    margin: "0 auto",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { display: "flex", alignItems: "center", gap: "10px" },
  logoIcon: { fontSize: "22px", color: "#4D9FFF", lineHeight: 1 },
  logoText: {
    fontSize: "13px",
    fontWeight: "bold",
    letterSpacing: "0.25em",
    color: "#4D9FFF",
  },
  nav: { display: "flex", gap: "8px" },
  navBtn: {
    background: "transparent",
    border: "1px solid rgba(100, 160, 255, 0.2)",
    color: "rgba(200, 216, 240, 0.45)",
    padding: "6px 14px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
    letterSpacing: "0.05em",
    transition: "all 0.2s",
  },
  navBtnActive: {
    background: "rgba(77, 159, 255, 0.15)",
    borderColor: "#4D9FFF",
    color: "#4D9FFF",
  },
  main: {
    flex: 1,
    position: "relative",
    zIndex: 10,
    padding: "24px 16px",
    maxWidth: "720px",
    margin: "0 auto",
    width: "100%",
    boxSizing: "border-box",
    paddingBottom: "max(env(safe-area-inset-bottom), 24px)",
  },
  composeArea: { display: "flex", flexDirection: "column", gap: "16px" },
  tagRow: { display: "flex", gap: "8px", flexWrap: "wrap" },
  tagBtn: {
    background: "transparent",
    border: "1px solid rgba(100, 160, 255, 0.2)",
    color: "rgba(200, 216, 240, 0.55)",
    padding: "5px 12px",
    borderRadius: "20px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
    transition: "all 0.15s",
  },
  noteCard: {
    background: "rgba(10, 32, 80, 0.35)",
    border: "1px solid rgba(77, 159, 255, 0.15)",
    borderRadius: "10px",
    padding: "16px",
    backdropFilter: "blur(16px)",
    boxShadow: "0 4px 32px rgba(0, 60, 180, 0.15), inset 0 1px 0 rgba(100, 160, 255, 0.08)",
  },
  noteHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
  },
  tagPill: {
    display: "inline-block",
    padding: "3px 10px",
    borderRadius: "12px",
    fontSize: "11px",
    fontFamily: "'Georgia', serif",
    letterSpacing: "0.08em",
    color: "#fff",
    fontWeight: "bold",
  },
  timestamp: {
    fontSize: "11px",
    color: "rgba(200, 216, 240, 0.3)",
    fontFamily: "monospace",
  },
  textarea: {
    width: "100%",
    minHeight: "180px",
    background: "transparent",
    border: "none",
    outline: "none",
    color: "#C8D8F0",
    fontSize: "16px",
    fontFamily: "'Georgia', serif",
    lineHeight: "1.7",
    resize: "vertical",
    boxSizing: "border-box",
    WebkitAppearance: "none",
  },
  textareaRecording: { color: "#7EC8FF" },
  charCount: {
    textAlign: "right",
    fontSize: "11px",
    color: "rgba(200, 216, 240, 0.2)",
    marginTop: "8px",
    fontFamily: "monospace",
  },
  controls: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    flexWrap: "wrap",
  },
  micBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "4px",
    background: "rgba(77, 159, 255, 0.1)",
    border: "2px solid rgba(77, 159, 255, 0.35)",
    borderRadius: "12px",
    padding: "14px 18px",
    cursor: "pointer",
    transition: "all 0.2s",
    minWidth: "72px",
    flexShrink: 0,
  },
  micBtnActive: {
    background: "rgba(77, 159, 255, 0.22)",
    borderColor: "#4D9FFF",
    boxShadow: "0 0 22px rgba(77, 159, 255, 0.35)",
  },
  micBtnPulse: {
    boxShadow: "0 0 36px rgba(77, 159, 255, 0.55)",
    transform: "scale(1.04)",
  },
  micIcon: { fontSize: "26px", lineHeight: 1 },
  micLabel: {
    fontSize: "11px",
    color: "#4D9FFF",
    fontFamily: "'Georgia', serif",
    letterSpacing: "0.1em",
  },
  actionBtns: {
    display: "flex",
    gap: "8px",
    flex: 1,
    flexWrap: "wrap",
    flexDirection: "column",
  },
  clearBtn: {
    background: "transparent",
    border: "1px solid rgba(100, 160, 255, 0.2)",
    color: "rgba(200, 216, 240, 0.45)",
    padding: "10px 16px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "13px",
    fontFamily: "'Georgia', serif",
    width: "100%",
  },
  saveBtn: {
    background: "linear-gradient(135deg, #1A5FBF 0%, #0D3D8C 100%)",
    border: "1px solid rgba(77, 159, 255, 0.5)",
    color: "#E0EEFF",
    padding: "10px 16px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "13px",
    fontFamily: "'Georgia', serif",
    fontWeight: "bold",
    letterSpacing: "0.05em",
    width: "100%",
    boxShadow: "0 2px 12px rgba(0, 60, 180, 0.35)",
  },
  downloadBtn: {
    background: "rgba(77, 159, 255, 0.08)",
    border: "1px solid rgba(77, 159, 255, 0.3)",
    color: "#7EC8FF",
    padding: "10px 16px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "13px",
    fontFamily: "'Georgia', serif",
    width: "100%",
    letterSpacing: "0.03em",
  },
  statusBanner: {
    padding: "12px 16px",
    borderRadius: "6px",
    fontSize: "13px",
    fontFamily: "'Georgia', serif",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  statusSuccess: {
    background: "rgba(16, 185, 129, 0.12)",
    border: "1px solid rgba(16, 185, 129, 0.3)",
    color: "#34D399",
  },
  statusError: {
    background: "rgba(239, 68, 68, 0.12)",
    border: "1px solid rgba(239, 68, 68, 0.3)",
    color: "#F87171",
  },
  savedList: { display: "flex", flexDirection: "column", gap: "14px" },
  emptyState: { textAlign: "center", padding: "80px 20px", opacity: 0.45 },
  emptyIcon: { fontSize: "48px", marginBottom: "16px", color: "rgba(77, 159, 255, 0.25)" },
  emptyText: { fontSize: "16px", margin: "0 0 8px", fontFamily: "'Georgia', serif" },
  emptySubtext: {
    fontSize: "13px",
    margin: 0,
    color: "rgba(200, 216, 240, 0.35)",
    fontFamily: "'Georgia', serif",
  },
  savedCard: {
    background: "rgba(10, 32, 80, 0.3)",
    border: "1px solid rgba(77, 159, 255, 0.12)",
    borderRadius: "8px",
    padding: "14px 16px",
    backdropFilter: "blur(10px)",
  },
  savedCardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px",
  },
  savedTimestamp: {
    fontSize: "11px",
    color: "rgba(200, 216, 240, 0.25)",
    fontFamily: "monospace",
  },
  savedText: {
    margin: "0 0 12px",
    fontSize: "14px",
    lineHeight: "1.65",
    fontFamily: "'Georgia', serif",
    color: "rgba(200, 216, 240, 0.75)",
  },
  savedActions: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    alignItems: "center",
  },
  iconBtn: {
    background: "transparent",
    border: "1px solid rgba(77, 159, 255, 0.2)",
    color: "rgba(200, 216, 240, 0.5)",
    padding: "5px 10px",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
  },
  iconBtnDanger: {
    background: "transparent",
    border: "1px solid rgba(239, 68, 68, 0.2)",
    color: "rgba(248, 113, 113, 0.5)",
    padding: "5px 10px",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
  },
  deleteConfirmRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  deleteConfirmText: {
    fontSize: "12px",
    color: "#F87171",
    fontFamily: "'Georgia', serif",
  },
  deleteYes: {
    background: "rgba(239, 68, 68, 0.2)",
    border: "1px solid rgba(239, 68, 68, 0.4)",
    color: "#F87171",
    padding: "4px 10px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
  },
  deleteNo: {
    background: "transparent",
    border: "1px solid rgba(100, 160, 255, 0.2)",
    color: "rgba(200, 216, 240, 0.4)",
    padding: "4px 10px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "12px",
    fontFamily: "'Georgia', serif",
  },
  footer: {
    position: "relative",
    zIndex: 10,
    textAlign: "center",
    padding: "14px 24px",
    paddingBottom: "max(env(safe-area-inset-bottom), 14px)",
    fontSize: "11px",
    color: "rgba(200, 216, 240, 0.18)",
    fontFamily: "'Georgia', serif",
    letterSpacing: "0.05em",
    borderTop: "1px solid rgba(77, 159, 255, 0.07)",
  },
};
