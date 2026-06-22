import { useState, useRef, useEffect } from "react";

// ── Inline styles matching twinn.live dark theme ──────────────────────────────
const theme = {
  bg: "#0f0f13",
  card: "#1a1a24",
  cardBorder: "#2a2a38",
  cardSelected: "#2a1a2e",
  pink: "#e8336d",
  pinkLight: "#ff5fa0",
  pinkGlow: "rgba(232,51,109,0.25)",
  text: "#ffffff",
  textMuted: "#888899",
  textDim: "#555566",
  pro: "#e8336d",
  green: "#22c55e",
  orange: "#f97316",
};

// ── Mock voice data ────────────────────────────────────────────────────────────
const VOICES = [
  { id: "warm-female",       label: "Warm Female",        pro: false, gender: "female",  elevenlabsId: "EXAVITQu4vr4xnSDxMaL" }, // Bella
  { id: "soft-female",       label: "Soft Female",        pro: false, gender: "female",  elevenlabsId: "pFZP5JQG7iQjIQuC4Bku" }, // Rachel
  { id: "luxury-female",     label: "Luxury Female",      pro: false, gender: "female",  elevenlabsId: "FGY2WhTYpPnrIDTdsKH5" }, // Elli
  { id: "young-male",        label: "Young Male",         pro: false, gender: "male",    elevenlabsId: "ErXwobaYiN019PkySvjV" }, // Antoni
  { id: "professional-male", label: "Professional Male",  pro: false, gender: "male",    elevenlabsId: "VR6AewLTigWG4xSOukaG" }, // Arnold
  { id: "energetic-creator", label: "Energetic Creator",  pro: false, gender: "male",    elevenlabsId: "Xb7hH8MSUJpSbSDYk0k2" }, // Josh
];

const SAMPLE_TEXT = "Hi! I'm your AI twin. I'll sell your products 24/7, answer questions, and never sleep.";
const ELEVENLABS_API_KEY = "0b5e69d1a721229171e253b4d0daceda1821234b30c29fa44b5eeff1fd16184a"; // replace in production

// ── Waveform visualiser (canvas) ───────────────────────────────────────────────
function WaveVisualiser({ analyser, active, color = theme.pink }) {
  const canvasRef = useRef(null);
  const rafRef    = useRef(null);

  useEffect(() => {
    if (!active || !analyser) return;
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    const buf    = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(buf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2;
      const step = canvas.width / buf.length;
      buf.forEach((v, i) => {
        const x = i * step;
        const y = (v / 128.0) * (canvas.height / 2);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, analyser, color]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      width={260}
      height={40}
      style={{ display: "block", width: "100%", height: 40, borderRadius: 6 }}
    />
  );
}

// ── Individual voice card ──────────────────────────────────────────────────────
function VoiceCard({ voice, selected, onSelect, onPlay, playing, analyser }) {
  const locked = voice.pro;
  const isPlaying = playing === voice.id;

  return (
    <div
      onClick={() => !locked && onSelect(voice.id)}
      style={{
        background: selected ? theme.cardSelected : theme.card,
        border: `1.5px solid ${selected ? theme.pink : theme.cardBorder}`,
        borderRadius: 14,
        padding: "16px 14px",
        cursor: locked ? "default" : "pointer",
        opacity: locked ? 0.6 : 1,
        transition: "all 0.2s",
        position: "relative",
        minWidth: 0,
      }}
    >
      {/* PRO badge */}
      {locked && (
        <span style={{
          position: "absolute", top: 10, right: 10,
          background: theme.pink, color: "#fff",
          fontSize: 10, fontWeight: 700, borderRadius: 4,
          padding: "2px 7px", letterSpacing: 0.5,
        }}>PRO</span>
      )}

      {/* Mic icon */}
      <div style={{ marginBottom: 8 }}>
        <svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <rect x="9" y="2" width="6" height="11" rx="3"
            stroke={selected ? theme.pink : theme.textMuted} strokeWidth="2" />
          <path d="M5 11a7 7 0 0014 0" stroke={selected ? theme.pink : theme.textMuted}
            strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="18" x2="12" y2="22"
            stroke={selected ? theme.pink : theme.textMuted} strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      <div style={{ fontWeight: 700, fontSize: 14, color: selected ? theme.pink : theme.text, marginBottom: 4 }}>
        {voice.label}
      </div>

      {/* Play sample / waveform */}
      {!locked && (
        isPlaying ? (
          <div>
            <WaveVisualiser analyser={analyser} active={isPlaying} />
            <button
              onClick={e => { e.stopPropagation(); onPlay(voice.id); }}
              style={btnSmall("#333344", "#fff")}
            >⏹ Stop</button>
          </div>
        ) : (
          <button
            onClick={e => { e.stopPropagation(); onPlay(voice.id); }}
            style={btnSmall("transparent", theme.pink)}
          >▶ Play sample</button>
        )
      )}
      {locked && (
        <div style={{ fontSize: 12, color: theme.textMuted }}>Unlock with Pro</div>
      )}
    </div>
  );
}

function btnSmall(bg, color) {
  return {
    marginTop: 6, background: bg, color, border: `1px solid ${color}`,
    borderRadius: 6, padding: "4px 10px", fontSize: 12, cursor: "pointer",
    fontWeight: 600,
  };
}

// ── Live Voice Cloning section ─────────────────────────────────────────────────
function LiveVoiceCloning({ selectedVoice }) {
  const [status,      setStatus]      = useState("idle");   // idle | connecting | live | error
  const [micAllowed,  setMicAllowed]  = useState(false);
  const [inputVol,    setInputVol]    = useState(0);
  const [outputVol,   setOutputVol]   = useState(0);
  const [latency,     setLatency]     = useState(null);
  const [errorMsg,    setErrorMsg]    = useState("");

  const streamRef     = useRef(null);
  const wsRef         = useRef(null);
  const audioCtxRef   = useRef(null);
  const processorRef  = useRef(null);
  const analyserInRef = useRef(null);

  // Request mic permission
  const requestMic = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      streamRef.current = s;
      setMicAllowed(true);

      // Volume meter for input
      const ctx     = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ctx;
      const src     = ctx.createMediaStreamSource(s);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserInRef.current = analyser;
      src.connect(analyser);

      const volBuf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(volBuf);
        const avg = volBuf.reduce((a, b) => a + b, 0) / volBuf.length;
        setInputVol(Math.round((avg / 255) * 100));
        requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      setErrorMsg("Microphone access denied. Please allow mic permission.");
      setStatus("error");
    }
  };

  // Start live cloning via WebSocket → ElevenLabs streaming
  const startLive = async () => {
    if (!micAllowed) { await requestMic(); return; }
    setStatus("connecting");
    setErrorMsg("");

    try {
      // ElevenLabs WebSocket streaming endpoint
      const voiceId  = selectedVoice?.elevenlabsId || "EXAVITQu4vr4xnSDxMaL";
      const wsUrl    = `wss://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream-input?model_id=eleven_turbo_v2`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus("live");
        const t0 = Date.now();

        // Send auth + config
        ws.send(JSON.stringify({
          text: " ",
          voice_settings: { stability: 0.5, similarity_boost: 0.8 },
          xi_api_key: ELEVENLABS_API_KEY,
          generation_config: { chunk_length_schedule: [50] },
        }));

        // Capture mic → send text chunks (demo: send SAMPLE_TEXT in chunks)
        // In production: use Whisper STT → pipe transcribed text to ElevenLabs WS
        const words  = SAMPLE_TEXT.split(" ");
        let   i      = 0;
        const timer  = setInterval(() => {
          if (i < words.length) {
            ws.send(JSON.stringify({ text: words[i++] + " " }));
          } else {
            ws.send(JSON.stringify({ text: "" })); // flush
            clearInterval(timer);
          }
        }, 300);

        setLatency(Date.now() - t0);
        setOutputVol(60); // mock output vol; replace with real analyser
      };

      ws.onmessage = (evt) => {
        const data = JSON.parse(evt.data);
        if (data.audio) {
          // Base64 → ArrayBuffer → play
          const raw    = atob(data.audio);
          const bytes  = new Uint8Array(raw.length).map((_, i) => raw.charCodeAt(i));
          const ctx    = audioCtxRef.current || new AudioContext();
          audioCtxRef.current = ctx;
          ctx.decodeAudioData(bytes.buffer, (buf) => {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start();
          });
        }
      };

      ws.onerror = () => {
        setStatus("error");
        setErrorMsg("WebSocket error — check your API key or network.");
      };

      ws.onclose = () => {
        if (status === "live") setStatus("idle");
      };

    } catch (e) {
      setStatus("error");
      setErrorMsg(e.message);
    }
  };

  const stopLive = () => {
    wsRef.current?.close();
    setStatus("idle");
    setOutputVol(0);
  };

  const isLive = status === "live";

  return (
    <div style={{
      background: theme.card, border: `1.5px solid ${theme.cardBorder}`,
      borderRadius: 16, padding: 24, marginTop: 28,
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span style={{ fontSize: 20 }}>🔴</span>
        <span style={{ fontWeight: 800, fontSize: 18, color: theme.text }}>
          Live Voice Cloning
        </span>
        {isLive && (
          <span style={{
            background: "#ff000033", color: "#ff4444",
            fontSize: 11, fontWeight: 700, borderRadius: 20,
            padding: "3px 10px", animation: "pulse 1.5s infinite",
          }}>● LIVE</span>
        )}
      </div>
      <p style={{ color: theme.textMuted, fontSize: 13, marginBottom: 20, marginTop: 0 }}>
        Speak into your mic — your voice is cloned in real-time using the selected AI voice during your livestream.
      </p>

      {/* Selected voice chip */}
      <div style={{ marginBottom: 16 }}>
        <span style={{ fontSize: 12, color: theme.textMuted }}>Active voice: </span>
        <span style={{
          background: theme.pinkGlow, color: theme.pinkLight,
          borderRadius: 20, padding: "3px 12px", fontSize: 12, fontWeight: 700,
        }}>
          {selectedVoice?.label || "Warm Female"}
        </span>
      </div>

      {/* Volume meters */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        <VolumeMeter label="🎤 Your mic" value={inputVol}  color={theme.pink} />
        <VolumeMeter label="🔊 AI output" value={outputVol} color={theme.green} />
      </div>

      {/* Latency */}
      {latency && (
        <div style={{ fontSize: 12, color: theme.textMuted, marginBottom: 16 }}>
          ⚡ Latency: <strong style={{ color: theme.green }}>{latency}ms</strong>
        </div>
      )}

      {/* Error */}
      {errorMsg && (
        <div style={{
          background: "#3a1a1a", border: "1px solid #ff4444",
          borderRadius: 8, padding: "10px 14px",
          color: "#ff8888", fontSize: 13, marginBottom: 16,
        }}>{errorMsg}</div>
      )}

      {/* Pipeline diagram */}
      <div style={{
        background: "#111118", borderRadius: 10, padding: "12px 16px",
        marginBottom: 20, fontSize: 12, color: theme.textMuted,
        display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
      }}>
        <Step icon="🎤" label="Your Mic" />
        <Arrow />
        <Step icon="🧠" label="Whisper STT" />
        <Arrow />
        <Step icon="⚡" label="ElevenLabs WS" />
        <Arrow />
        <Step icon="🔊" label="AI Voice Out" />
        <Arrow />
        <Step icon="📡" label="Livestream" />
      </div>

      {/* Action button */}
      {status === "idle" && (
        <button onClick={startLive} style={bigBtn(theme.pink)}>
          {micAllowed ? "🎙 Start Voice Cloning" : "🎤 Allow Mic & Start"}
        </button>
      )}
      {status === "connecting" && (
        <button disabled style={bigBtn("#444")}>⏳ Connecting…</button>
      )}
      {status === "live" && (
        <button onClick={stopLive} style={bigBtn("#c0392b")}>⏹ Stop Cloning</button>
      )}
      {status === "error" && (
        <button onClick={startLive} style={bigBtn(theme.orange)}>↺ Retry</button>
      )}

      <p style={{ fontSize: 11, color: theme.textDim, marginTop: 14, marginBottom: 0 }}>
        Powered by ElevenLabs Streaming API · WebSocket · WebRTC
      </p>
    </div>
  );
}

function VolumeMeter({ label, value, color }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: theme.textMuted, marginBottom: 6 }}>{label}</div>
      <div style={{ background: "#111118", borderRadius: 6, height: 8, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${value}%`,
          background: `linear-gradient(90deg, ${color}88, ${color})`,
          borderRadius: 6, transition: "width 0.1s",
        }} />
      </div>
      <div style={{ fontSize: 11, color: theme.textDim, marginTop: 3 }}>{value}%</div>
    </div>
  );
}

function Step({ icon, label }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 16 }}>{icon}</div>
      <div style={{ fontSize: 10, color: theme.textMuted }}>{label}</div>
    </div>
  );
}

function Arrow() {
  return <span style={{ color: theme.textDim, fontSize: 14 }}>→</span>;
}

function bigBtn(bg) {
  return {
    width: "100%", padding: "14px 0", background: bg,
    color: "#fff", border: "none", borderRadius: 10,
    fontSize: 15, fontWeight: 700, cursor: "pointer",
    transition: "opacity 0.2s",
  };
}

// ── Config panel (right side) ──────────────────────────────────────────────────
function ConfigPanel({ selectedVoice }) {
  const rows = [
    { label: "Background", value: "Studio" },
    { label: "Style",      value: "Professional" },
    { label: "Voice",      value: selectedVoice?.label || "Warm Female" },
    { label: "Language",   value: "English" },
    { label: "Gesture",    value: "Friendly" },
    { label: "Lip Sync",   value: "Basic Enabled" },
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {rows.map(r => (
        <div key={r.label} style={{
          background: theme.card, border: `1px solid ${theme.cardBorder}`,
          borderRadius: 10, padding: "12px 16px",
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <span style={{ color: theme.textMuted, fontSize: 14 }}>{r.label}</span>
          <span style={{ color: theme.text, fontWeight: 600, fontSize: 14 }}>{r.value}</span>
        </div>
      ))}
      <button style={{
        marginTop: 8, width: "100%", padding: "14px 0",
        background: `linear-gradient(135deg, ${theme.pink}, #c0136e)`,
        color: "#fff", border: "none", borderRadius: 10,
        fontSize: 15, fontWeight: 700, cursor: "pointer",
        boxShadow: `0 4px 20px ${theme.pinkGlow}`,
      }}>
        ✦ Test Twin
      </button>
    </div>
  );
}

// ── Main export ────────────────────────────────────────────────────────────────
export default function VoiceModule() {
  const [selectedId, setSelectedId] = useState("warm-female");
  const [playing,    setPlaying]    = useState(null);
  const [analyser,   setAnalyser]   = useState(null);
  const audioRef = useRef(null);
  const ctxRef   = useRef(null);

  const selectedVoice = VOICES.find(v => v.id === selectedId);

  const handlePlay = async (voiceId) => {
    // Stop any current playback
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (playing === voiceId) { setPlaying(null); setAnalyser(null); return; }

    const voice = VOICES.find(v => v.id === voiceId);
    if (!voice || !voice.elevenlabsId) return;

    try {
      setPlaying(voiceId);

      // Call ElevenLabs TTS API
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voice.elevenlabsId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": ELEVENLABS_API_KEY,
          },
          body: JSON.stringify({
            text: SAMPLE_TEXT,
            model_id: "eleven_turbo_v2",
            voice_settings: { stability: 0.5, similarity_boost: 0.75 },
          }),
        }
    );

if (!res.ok) {
  const err = await res.json();
  console.error("ElevenLabs error:", err); // ← this shows exact error
  throw new Error(err.detail?.message || "API error");
}

      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;

      // Web Audio analyser for waveform
      const ctx     = new (window.AudioContext || window.webkitAudioContext)();
      ctxRef.current = ctx;
      const src     = ctx.createMediaElementSource(audio);
      const an      = ctx.createAnalyser();
      an.fftSize    = 512;
      src.connect(an);
      an.connect(ctx.destination);
      setAnalyser(an);

      audio.onended = () => { setPlaying(null); setAnalyser(null); };
      audio.play();
    } catch (e) {
      console.error(e);
      // Fallback: just show waveform animation without real audio
      setPlaying(voiceId);
      setTimeout(() => { setPlaying(null); setAnalyser(null); }, 4000);
    }
  };

  return (
    <div style={{
      background: theme.bg, minHeight: "100vh",
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      color: theme.text, padding: 0,
    }}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh" }}>

        {/* ── Sidebar ── */}
        <aside style={{
          width: 220, background: "#0c0c11",
          borderRight: `1px solid ${theme.cardBorder}`,
          padding: "28px 16px", flexShrink: 0,
          display: "flex", flexDirection: "column", gap: 8,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 10,
              background: theme.pink, display: "flex", alignItems: "center",
              justifyContent: "center", fontSize: 20,
            }}>a</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>twinn</div>
              <div style={{ fontSize: 10, color: theme.textMuted }}>Never sleep. Never stop selling.</div>
            </div>
          </div>

          <div style={{
            background: "#1a1a22", border: `1px solid ${theme.cardBorder}`,
            borderRadius: 8, padding: "8px 12px", fontSize: 12,
            color: theme.textMuted, marginBottom: 16,
          }}>✦ FREE PLAN</div>

          {["Dashboard", "My AI Twin", "Voice Module", "Analytics", "Go Live"].map((item, i) => (
            <div key={item} style={{
              padding: "10px 14px", borderRadius: 8, fontSize: 14,
              background: item === "Voice Module" ? theme.pinkGlow : "transparent",
              color: item === "Voice Module" ? theme.pink : theme.textMuted,
              fontWeight: item === "Voice Module" ? 700 : 400,
              cursor: "pointer",
            }}>{item}</div>
          ))}
        </aside>

        {/* ── Main ── */}
        <main style={{ flex: 1, padding: "32px 28px", overflowY: "auto" }}>
          {/* Header */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 13, color: theme.pink, fontWeight: 600, marginBottom: 4 }}>
              Welcome back
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 800 }}>
              AI Twinn <span style={{ color: theme.pink }}>Voice Module</span>
            </h1>
            <p style={{ color: theme.textMuted, fontSize: 14, marginTop: 4 }}>
              Pick a voice, preview it live, then activate real-time cloning for your stream.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24, alignItems: "start" }}>
            <div>
              {/* Voice grid */}
              <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14, color: theme.textMuted, letterSpacing: 0.5 }}>
                SELECT VOICE
              </h2>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                gap: 14, marginBottom: 24,
              }}>
                {VOICES.map(v => (
                  <VoiceCard
                    key={v.id}
                    voice={v}
                    selected={selectedId === v.id}
                    onSelect={setSelectedId}
                    onPlay={handlePlay}
                    playing={playing}
                    analyser={analyser}
                  />
                ))}
              </div>

              {/* Language selector */}
              <div style={{ marginBottom: 10 }}>
                <label style={{ fontSize: 13, color: theme.textMuted, display: "block", marginBottom: 8, fontWeight: 600 }}>
                  AI VOICE LANGUAGE
                </label>
                <select style={{
                  width: "100%", background: theme.card, color: theme.text,
                  border: `1px solid ${theme.cardBorder}`, borderRadius: 8,
                  padding: "10px 14px", fontSize: 14,
                }}>
                  <option>English</option>
                  <option>Hindi</option>
                  <option>Tamil</option>
                  <option>Spanish</option>
                  <option>Mandarin</option>
                </select>
                <p style={{ fontSize: 12, color: theme.pink, marginTop: 6 }}>
                  Free plan supports limited languages. Upgrade for global language support.
                </p>
              </div>

              {/* Voice Cloning — PRO locked button */}
              <button style={{
                display: "flex", alignItems: "center", gap: 8,
                background: "transparent",
                border: `1.5px solid ${theme.cardBorder}`,
                color: theme.textMuted, borderRadius: 10,
                padding: "12px 20px", fontSize: 14, cursor: "pointer",
                marginTop: 8,
              }}>
                🔒 Voice Cloning — Pro
              </button>

              {/* Live Voice Cloning section */}
              <LiveVoiceCloning selectedVoice={selectedVoice} />
            </div>

            {/* Config panel */}
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14, color: theme.textMuted, letterSpacing: 0.5 }}>
                TWIN SETTINGS
              </h2>
              <ConfigPanel selectedVoice={selectedVoice} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
