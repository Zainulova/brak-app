import { useState, useEffect, useRef, useCallback } from "react";
import { db } from "../firebase";
import { ref, onValue, set } from "firebase/database";

// ─── ICONS ───────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 22, color = "currentColor", style = {} }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={style}>
    <path d={d} />
  </svg>
);
const IcoScan = () => <Icon d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" />;
const IcoBox = () => <Icon d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />;
const IcoPkg = () => <Icon d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />;
const IcoList = () => <Icon d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />;
const IcoPlus = () => <Icon d="M12 5v14M5 12h14" />;
const IcoCheck = () => <Icon d="M20 6L9 17l-5-5" />;
const IcoBack = () => <Icon d="M19 12H5M12 19l-7-7 7-7" />;
const IcoPrint = () => <Icon d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z" />;
const IcoClose = () => <Icon d="M18 6L6 18M6 6l12 12" />;
const IcoSearch = () => <Icon d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />;
const IcoTag = () => <Icon d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82zM7 7h.01" />;

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(6, "0");
const genBoxCode = (num) => `BOX${new Date().getFullYear().toString().slice(-2)}${pad(num)}`;
const nowISO = () => new Date().toISOString();

const DB_PATH = "warehouse";

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [state, setState] = useState({ boxes: [], nextBoxNum: 1 });
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState("home");
  const [activeBox, setActiveBox] = useState(null);
  const [scanInput, setScanInput] = useState("");
  const [flash, setFlash] = useState(null);
  const [searchBox, setSearchBox] = useState("");
  const [openBoxCode, setOpenBoxCode] = useState("");
  const [articleQuery, setArticleQuery] = useState("");
  const [articleResults, setArticleResults] = useState(null);
  const [showPackType, setShowPackType] = useState("total");
  const [toast, setToast] = useState(null);
  const scanRef = useRef(null);

  // ─── FIREBASE SYNC ────────────────────────────────────────────────────────
  useEffect(() => {
    const dbRef = ref(db, DB_PATH);
    const unsub = onValue(dbRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setState(data);
        // Обновляем activeBox если он открыт
        setActiveBox(prev => {
          if (!prev) return null;
          return data.boxes?.find(b => b.id === prev.id) || null;
        });
      }
      setLoaded(true);
    });
    return () => unsub();
  }, []);

  const persist = useCallback((newState) => {
    setState(newState);
    set(ref(db, DB_PATH), newState);
  }, []);

  const showToast = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2200);
  };

  // ─── BOX ACTIONS ──────────────────────────────────────────────────────────
  const createBox = () => {
    const num = state.nextBoxNum;
    const box = {
      id: genBoxCode(num),
      name: `Коробка ${num}`,
      created: nowISO(),
      closed: null,
      status: "open",
      items: [],
    };
    const ns = { ...state, boxes: [box, ...(state.boxes || [])], nextBoxNum: num + 1 };
    persist(ns);
    setActiveBox(box);
    setScreen("scan");
    showToast(`Создана ${box.name}`, "ok");
  };

  const openBox = (box) => {
    const fresh = (state.boxes || []).find(b => b.id === box.id);
    setActiveBox(fresh || box);
    setScreen("scan");
  };

  const closeBox = () => {
    const ns = {
      ...state,
      boxes: (state.boxes || []).map(b =>
        b.id === activeBox.id ? { ...b, status: "closed", closed: nowISO() } : b
      )
    };
    persist(ns);
    showToast("Коробка закрыта ✓", "ok");
    setActiveBox(null);
    setScreen("boxes");
  };

  const openByCode = () => {
    const box = (state.boxes || []).find(b => b.id === openBoxCode.trim());
    if (!box) { showToast("Коробка не найдена", "err"); return; }
    if (box.status === "closed") { showToast("Коробка закрыта", "err"); return; }
    setOpenBoxCode("");
    openBox(box);
  };

  // ─── SCAN LOGIC ───────────────────────────────────────────────────────────
  const handleScan = (e) => {
    e.preventDefault();
    const code = scanInput.trim();
    if (!code || !activeBox) return;
    setScanInput("");

    const items = [...(activeBox.items || [])];
    const idx = items.findIndex(i => i.barcode === code);
    let newFlash;
    if (idx >= 0) {
      items[idx] = { ...items[idx], qty: items[idx].qty + 1, updated: nowISO() };
      newFlash = { msg: `+1 → ${code} (всего: ${items[idx].qty})`, type: "ok" };
    } else {
      items.push({ barcode: code, qty: 1, added: nowISO(), updated: nowISO() });
      newFlash = { msg: `Добавлен: ${code}`, type: "new" };
    }
    setFlash(newFlash);
    setTimeout(() => setFlash(null), 1500);

    const updatedBox = { ...activeBox, items };
    const ns = { ...state, boxes: (state.boxes || []).map(b => b.id === activeBox.id ? updatedBox : b) };
    persist(ns);
    setActiveBox(updatedBox);
    if (scanRef.current) scanRef.current.focus();
  };

  const removeItem = (barcode) => {
    const items = activeBox.items.filter(i => i.barcode !== barcode);
    const updatedBox = { ...activeBox, items };
    const ns = { ...state, boxes: (state.boxes || []).map(b => b.id === activeBox.id ? updatedBox : b) };
    persist(ns);
    setActiveBox(updatedBox);
  };

  const changeQty = (barcode, delta) => {
    let items = activeBox.items
      .map(i => i.barcode === barcode ? { ...i, qty: Math.max(0, i.qty + delta), updated: nowISO() } : i)
      .filter(i => i.qty > 0);
    const updatedBox = { ...activeBox, items };
    const ns = { ...state, boxes: (state.boxes || []).map(b => b.id === activeBox.id ? updatedBox : b) };
    persist(ns);
    setActiveBox(updatedBox);
  };

  // ─── ARTICLE SEARCH ───────────────────────────────────────────────────────
  const searchArticle = () => {
    const q = articleQuery.trim().toLowerCase();
    if (!q) return;
    const map = {};
    (state.boxes || []).forEach(box => {
      (box.items || []).forEach(item => {
        const key = item.barcode;
        if (!key.toLowerCase().includes(q)) return;
        if (!map[key]) map[key] = { barcode: key, total: 0, boxes: [] };
        map[key].total += item.qty;
        map[key].boxes.push({ boxName: box.name, boxId: box.id, qty: item.qty, status: box.status });
      });
    });
    setArticleResults(Object.values(map));
    setScreen("article");
  };

  // ─── STATS ────────────────────────────────────────────────────────────────
  const boxes = state.boxes || [];
  const openBoxes = boxes.filter(b => b.status === "open");
  const closedBoxes = boxes.filter(b => b.status === "closed");
  const totalItems = boxes.reduce((s, b) => s + (b.items || []).reduce((a, i) => a + i.qty, 0), 0);

  const box = activeBox ? boxes.find(b => b.id === activeBox.id) || activeBox : null;
  const boxTotal = box ? (box.items || []).reduce((s, i) => s + i.qty, 0) : 0;
  const boxLines = box ? (box.items || []).length : 0;

  const filteredBoxes = boxes.filter(b =>
    b.name.toLowerCase().includes(searchBox.toLowerCase()) ||
    b.id.toLowerCase().includes(searchBox.toLowerCase())
  );

  // ─── PRINT ────────────────────────────────────────────────────────────────
  const printLabel = (b) => {
    const w = window.open("", "_blank", "width=400,height=300");
    w.document.write(`<html><head><title>Этикетка</title>
    <style>body{font-family:monospace;padding:24px;text-align:center}
    h2{font-size:28px;margin:4px}p{font-size:14px;margin:2px}
    .brak{font-size:36px;font-weight:900;color:#c00;margin:8px 0}
    .code{font-size:18px;letter-spacing:2px;border:2px solid #000;padding:4px 12px;display:inline-block;margin:8px 0}
    </style></head><body>
    <p>${b.name}</p>
    <div class="brak">БРАК</div>
    <div class="code">${b.id}</div>
    <p>Создана: ${new Date(b.created).toLocaleString("ru-RU")}</p>
    <p>Позиций: ${(b.items||[]).length} | Шт: ${(b.items||[]).reduce((s,i)=>s+i.qty,0)}</p>
    <script>window.print();window.close();</script>
    </body></html>`);
  };

  const printPacking = (b) => {
    const rows = (b.items || []).map((item, i) =>
      `<tr><td>${i+1}</td><td>${item.barcode}</td><td>${item.qty}</td></tr>`
    ).join("");
    const total = (b.items || []).reduce((s, i) => s + i.qty, 0);
    const w = window.open("", "_blank", "width=700,height=500");
    w.document.write(`<html><head><title>Упаковочный лист</title>
    <style>body{font-family:Arial,sans-serif;padding:20px}
    h2{margin-bottom:4px}p{margin:2px;font-size:13px}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    th,td{border:1px solid #999;padding:6px 10px;text-align:left}
    th{background:#f0f0f0;font-size:13px}td{font-size:13px}
    .foot{margin-top:10px;font-weight:bold}
    </style></head><body>
    <h2>Упаковочный лист</h2>
    <p><b>${b.name}</b> · ШК: ${b.id}</p>
    <p>Дата: ${new Date().toLocaleString("ru-RU")}</p>
    <table><thead><tr><th>№</th><th>ШК / Артикул</th><th>Кол-во</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="foot">Итого позиций: ${(b.items||[]).length} | Итого шт: ${total}</div>
    <p style="margin-top:20px">Подпись: _______________ Дата: _______________</p>
    <script>window.print();window.close();</script>
    </body></html>`);
  };

  // ─── LOADING ──────────────────────────────────────────────────────────────
  const styles = {
    app: { minHeight: "100vh", background: "#F2F4F7", fontFamily: "'Segoe UI', system-ui, sans-serif", color: "#1a1a2e", maxWidth: 480, margin: "0 auto" },
    header: { background: "#1a1a2e", color: "#fff", padding: "14px 16px 10px", display: "flex", alignItems: "center", gap: 10, position: "sticky", top: 0, zIndex: 10 },
    headerTitle: { fontSize: 17, fontWeight: 700, flex: 1 },
    body: { padding: 16, paddingBottom: 90 },
    card: { background: "#fff", borderRadius: 14, padding: 16, marginBottom: 12, boxShadow: "0 1px 4px rgba(0,0,0,0.07)" },
    bigBtn: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "14px 16px", borderRadius: 12, border: "none", fontWeight: 600, fontSize: 15, cursor: "pointer", marginBottom: 10, transition: "all .15s" },
    pill: { display: "inline-block", borderRadius: 99, padding: "2px 10px", fontSize: 12, fontWeight: 700 },
    input: { width: "100%", padding: "12px 14px", borderRadius: 10, border: "2px solid #e0e0e0", fontSize: 16, background: "#f8f9fa", outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
    label: { fontSize: 12, fontWeight: 700, color: "#666", marginBottom: 4, display: "block", textTransform: "uppercase", letterSpacing: .5 },
    row: { display: "flex", alignItems: "center", gap: 8 },
    iconBtn: { border: "none", background: "none", cursor: "pointer", borderRadius: 8, padding: 6, display: "flex", alignItems: "center", justifyContent: "center" },
    itemRow: { display: "flex", alignItems: "center", gap: 6, padding: "10px 0", borderBottom: "1px solid #f0f0f0" },
    qtyBtn: { width: 32, height: 32, borderRadius: 8, border: "2px solid #e0e0e0", background: "#f4f4f4", fontWeight: 700, fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" },
    statBox: { textAlign: "center", flex: 1 },
    statNum: { fontSize: 28, fontWeight: 800, color: "#1a1a2e" },
    statLabel: { fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: .5 },
    nav: { position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 480, background: "#fff", borderTop: "1px solid #eee", display: "flex", zIndex: 20 },
    navBtn: { flex: 1, padding: "10px 4px 8px", border: "none", background: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, fontSize: 11, fontWeight: 600 },
  };

  if (!loaded) return (
    <div style={{ ...styles.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <div style={{ textAlign: "center", color: "#888" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>📦</div>
        <div>Загрузка...</div>
      </div>
    </div>
  );

  // HOME SCREEN
  if (screen === "home") return (
    <div style={styles.app}>
      <div style={styles.header}>
        <IcoBox />
        <span style={styles.headerTitle}>Учёт брака · Склад</span>
      </div>
      <div style={styles.body}>
        <div style={{ ...styles.card, display: "flex", gap: 0, padding: "14px 0" }}>
          <div style={styles.statBox}>
            <div style={styles.statNum}>{openBoxes.length}</div>
            <div style={styles.statLabel}>Открыто</div>
          </div>
          <div style={{ width: 1, background: "#f0f0f0" }} />
          <div style={styles.statBox}>
            <div style={styles.statNum}>{closedBoxes.length}</div>
            <div style={styles.statLabel}>Закрыто</div>
          </div>
          <div style={{ width: 1, background: "#f0f0f0" }} />
          <div style={styles.statBox}>
            <div style={styles.statNum}>{totalItems}</div>
            <div style={styles.statLabel}>Всего шт.</div>
          </div>
        </div>

        <button style={{ ...styles.bigBtn, background: "#1a1a2e", color: "#fff" }} onClick={createBox}>
          <IcoPlus /> Создать новую коробку
        </button>

        <div style={styles.card}>
          <div style={styles.label}>Открыть существующую по ШК</div>
          <div style={styles.row}>
            <input
              style={{ ...styles.input, flex: 1 }}
              placeholder="Сканируй или введи BOX..."
              value={openBoxCode}
              onChange={e => setOpenBoxCode(e.target.value)}
              onKeyDown={e => e.key === "Enter" && openByCode()}
            />
            <button style={{ ...styles.bigBtn, width: "auto", marginBottom: 0, background: "#f0f4ff", color: "#1a1a2e", padding: "12px 14px" }} onClick={openByCode}>
              <IcoScan />
            </button>
          </div>
          <div style={{ marginTop: 10 }}>
            <div style={styles.label}>Или выбери из списка</div>
            {openBoxes.length === 0 && <div style={{ color: "#aaa", fontSize: 14 }}>Нет открытых коробок</div>}
            {openBoxes.map(b => (
              <button key={b.id} onClick={() => openBox(b)} style={{ ...styles.bigBtn, background: "#f8f9fa", color: "#1a1a2e", marginBottom: 6, padding: "10px 14px" }}>
                <IcoBox />
                <span style={{ flex: 1, textAlign: "left" }}>
                  <span style={{ fontWeight: 700 }}>{b.name}</span>
                  <span style={{ fontSize: 12, color: "#888", marginLeft: 8 }}>{b.id}</span>
                </span>
                <span style={{ fontSize: 13, color: "#888" }}>{(b.items||[]).reduce((s,i)=>s+i.qty,0)} шт.</span>
              </button>
            ))}
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.label}>Поиск по артикулу / ШК товара</div>
          <div style={styles.row}>
            <input
              style={{ ...styles.input, flex: 1 }}
              placeholder="Введи артикул или ШК..."
              value={articleQuery}
              onChange={e => setArticleQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && searchArticle()}
            />
            <button style={{ ...styles.bigBtn, width: "auto", marginBottom: 0, background: "#f0f4ff", color: "#1a1a2e", padding: "12px 14px" }} onClick={searchArticle}>
              <IcoSearch />
            </button>
          </div>
        </div>
      </div>

      <div style={styles.nav}>
        <button style={{ ...styles.navBtn, color: "#1a1a2e" }} onClick={() => setScreen("home")}>
          <IcoBox size={20} color="#1a1a2e" />Главная
        </button>
        <button style={{ ...styles.navBtn, color: "#888" }} onClick={() => setScreen("boxes")}>
          <IcoList size={20} color="#888" />Коробки
        </button>
      </div>
      {toast && <Toast toast={toast} />}
    </div>
  );

  // SCAN SCREEN
  if (screen === "scan" && box) return (
    <div style={styles.app}>
      <div style={{ ...styles.header, background: box.status === "closed" ? "#555" : "#1a1a2e" }}>
        <button style={{ ...styles.iconBtn, color: "#fff" }} onClick={() => { setActiveBox(null); setScreen("home"); }}>
          <IcoBack />
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{box.name}</div>
          <div style={{ fontSize: 12, opacity: .7 }}>{box.id}</div>
        </div>
        <span style={{ ...styles.pill, background: box.status === "open" ? "#22c55e22" : "#88888822", color: box.status === "open" ? "#15803d" : "#fff", border: `1px solid ${box.status === "open" ? "#22c55e" : "#888"}` }}>
          {box.status === "open" ? "Открыта" : "Закрыта"}
        </span>
      </div>

      <div style={styles.body}>
        <div style={{ ...styles.card, display: "flex", gap: 0, padding: "12px 0", marginBottom: 12 }}>
          <div style={styles.statBox}>
            <div style={{ ...styles.statNum, fontSize: 22 }}>{boxLines}</div>
            <div style={styles.statLabel}>Позиций</div>
          </div>
          <div style={{ width: 1, background: "#f0f0f0" }} />
          <div style={styles.statBox}>
            <div style={{ ...styles.statNum, fontSize: 22 }}>{boxTotal}</div>
            <div style={styles.statLabel}>Всего шт.</div>
          </div>
        </div>

        {box.status === "open" && (
          <form onSubmit={handleScan} style={styles.card}>
            <div style={styles.label}>Сканируй ШК товара</div>
            <div style={styles.row}>
              <input
                ref={scanRef}
                style={{ ...styles.input, flex: 1, fontSize: 18, border: flash ? (flash.type === "ok" ? "2px solid #22c55e" : "2px solid #3b82f6") : "2px solid #e0e0e0", transition: "border .2s", background: flash ? (flash.type === "ok" ? "#f0fdf4" : "#eff6ff") : "#f8f9fa" }}
                placeholder="Наведи сканер или введи..."
                value={scanInput}
                onChange={e => setScanInput(e.target.value)}
                autoFocus
                autoComplete="off"
                inputMode="none"
              />
              <button type="submit" style={{ ...styles.bigBtn, width: "auto", marginBottom: 0, background: "#1a1a2e", color: "#fff", padding: "12px 14px" }}>
                <IcoCheck />
              </button>
            </div>
            {flash && (
              <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 8, background: flash.type === "ok" ? "#f0fdf4" : "#eff6ff", color: flash.type === "ok" ? "#166534" : "#1e40af", fontWeight: 600, fontSize: 14 }}>
                {flash.msg}
              </div>
            )}
          </form>
        )}

        <div style={styles.card}>
          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 14 }}>Содержимое</div>
          {(box.items || []).length === 0 && <div style={{ color: "#aaa", fontSize: 14, textAlign: "center", padding: 12 }}>Нет позиций — начни сканировать</div>}
          {(box.items || []).map(item => (
            <div key={item.barcode} style={styles.itemRow}>
              <IcoTag size={16} color="#888" />
              <span style={{ flex: 1, fontWeight: 600, fontSize: 14, wordBreak: "break-all" }}>{item.barcode}</span>
              {box.status === "open" && (
                <>
                  <button style={styles.qtyBtn} onClick={() => changeQty(item.barcode, -1)}>−</button>
                  <span style={{ minWidth: 28, textAlign: "center", fontWeight: 700, fontSize: 16 }}>{item.qty}</span>
                  <button style={styles.qtyBtn} onClick={() => changeQty(item.barcode, +1)}>+</button>
                  <button style={{ ...styles.iconBtn, color: "#e53e3e" }} onClick={() => removeItem(item.barcode)}>
                    <IcoClose size={16} color="#e53e3e" />
                  </button>
                </>
              )}
              {box.status === "closed" && (
                <span style={{ fontWeight: 700, fontSize: 16, color: "#1a1a2e", minWidth: 28, textAlign: "center" }}>{item.qty}</span>
              )}
            </div>
          ))}
        </div>

        <div style={styles.card}>
          <button style={{ ...styles.bigBtn, background: "#f0f4ff", color: "#1a1a2e", marginBottom: 8 }} onClick={() => printLabel(box)}>
            <IcoPrint /> Этикетка
          </button>
          <button style={{ ...styles.bigBtn, background: "#f0f4ff", color: "#1a1a2e", marginBottom: 8 }} onClick={() => printPacking(box)}>
            <IcoPkg /> Упаковочный лист
          </button>
          {box.status === "open" && (
            <button style={{ ...styles.bigBtn, background: "#fef2f2", color: "#c00", border: "1px solid #fecaca" }} onClick={closeBox}>
              <IcoCheck /> Закрыть коробку
            </button>
          )}
        </div>
      </div>
      {toast && <Toast toast={toast} />}
    </div>
  );

  // BOXES LIST SCREEN
  if (screen === "boxes") return (
    <div style={styles.app}>
      <div style={styles.header}>
        <button style={{ ...styles.iconBtn, color: "#fff" }} onClick={() => setScreen("home")}>
          <IcoBack />
        </button>
        <span style={styles.headerTitle}>Все коробки</span>
      </div>
      <div style={styles.body}>
        <div style={{ ...styles.card, marginBottom: 12 }}>
          <input
            style={styles.input}
            placeholder="Поиск по названию или ШК..."
            value={searchBox}
            onChange={e => setSearchBox(e.target.value)}
          />
        </div>
        {filteredBoxes.length === 0 && (
          <div style={{ textAlign: "center", color: "#aaa", padding: 32 }}>Коробок нет</div>
        )}
        {filteredBoxes.map(b => {
          const total = (b.items || []).reduce((s, i) => s + i.qty, 0);
          const lines = (b.items || []).length;
          return (
            <div key={b.id} style={{ ...styles.card, cursor: "pointer" }} onClick={() => { setActiveBox(b); setScreen("scan"); }}>
              <div style={styles.row}>
                <IcoBox color={b.status === "open" ? "#22c55e" : "#888"} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{b.name}</div>
                  <div style={{ fontSize: 12, color: "#888" }}>{b.id}</div>
                </div>
                <span style={{ ...styles.pill, background: b.status === "open" ? "#dcfce7" : "#f3f4f6", color: b.status === "open" ? "#166534" : "#555" }}>
                  {b.status === "open" ? "Открыта" : "Закрыта"}
                </span>
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 13, color: "#555" }}>
                <span>📦 {lines} позиций</span>
                <span>🔢 {total} шт.</span>
                <span>📅 {new Date(b.created).toLocaleDateString("ru-RU")}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={styles.nav}>
        <button style={{ ...styles.navBtn, color: "#888" }} onClick={() => setScreen("home")}>
          <IcoBox size={20} color="#888" />Главная
        </button>
        <button style={{ ...styles.navBtn, color: "#1a1a2e" }} onClick={() => setScreen("boxes")}>
          <IcoList size={20} color="#1a1a2e" />Коробки
        </button>
      </div>
    </div>
  );

  // ARTICLE SEARCH RESULTS
  if (screen === "article") return (
    <div style={styles.app}>
      <div style={styles.header}>
        <button style={{ ...styles.iconBtn, color: "#fff" }} onClick={() => setScreen("home")}>
          <IcoBack />
        </button>
        <span style={styles.headerTitle}>Поиск: «{articleQuery}»</span>
      </div>
      <div style={styles.body}>
        <div style={{ display: "flex", background: "#fff", borderRadius: 10, padding: 4, marginBottom: 12, boxShadow: "0 1px 4px rgba(0,0,0,0.07)" }}>
          {[{ k: "total", l: "Общее кол-во" }, { k: "packs", l: "По коробкам" }].map(t => (
            <button key={t.k} onClick={() => setShowPackType(t.k)} style={{ flex: 1, padding: "9px 0", borderRadius: 8, border: "none", fontWeight: 700, fontSize: 13, cursor: "pointer", background: showPackType === t.k ? "#1a1a2e" : "transparent", color: showPackType === t.k ? "#fff" : "#888", transition: "all .15s" }}>
              {t.l}
            </button>
          ))}
        </div>
        {articleResults && articleResults.length === 0 && (
          <div style={{ textAlign: "center", color: "#aaa", padding: 32 }}>Ничего не найдено</div>
        )}
        {articleResults && articleResults.map(r => (
          <div key={r.barcode} style={styles.card}>
            <div style={{ fontWeight: 700, fontSize: 16, wordBreak: "break-all" }}>{r.barcode}</div>
            {showPackType === "total" ? (
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 900, color: "#1a1a2e" }}>
                {r.total} <span style={{ fontSize: 14, fontWeight: 400, color: "#888" }}>шт. всего</span>
              </div>
            ) : (
              <div style={{ marginTop: 8 }}>
                {r.boxes.map((bx, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #f0f0f0", fontSize: 14 }}>
                    <span style={{ color: "#555" }}>
                      {bx.boxName}
                      <span style={{ ...styles.pill, background: bx.status === "open" ? "#dcfce7" : "#f3f4f6", color: bx.status === "open" ? "#166534" : "#555", marginLeft: 6 }}>
                        {bx.status === "open" ? "открыта" : "закрыта"}
                      </span>
                    </span>
                    <span style={{ fontWeight: 700 }}>{bx.qty} шт.</span>
                  </div>
                ))}
                <div style={{ marginTop: 6, fontWeight: 700, color: "#1a1a2e" }}>Итого: {r.total} шт.</div>
              </div>
            )}
          </div>
        ))}
        {articleResults && articleResults.length > 0 && (
          <button style={{ ...styles.bigBtn, background: "#f0f4ff", color: "#1a1a2e" }}
            onClick={() => {
              const rows = articleResults.map((r, i) =>
                `<tr><td>${i+1}</td><td>${r.barcode}</td><td>${r.total}</td></tr>`
              ).join("");
              const total = articleResults.reduce((s, r) => s + r.total, 0);
              const w = window.open("", "_blank");
              w.document.write(`<html><head><title>Упаковочный лист</title>
              <style>body{font-family:Arial;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px 10px}th{background:#f0f0f0}</style></head><body>
              <h2>Упаковочный лист по артикулу: ${articleQuery}</h2>
              <table><thead><tr><th>№</th><th>ШК / Артикул</th><th>Кол-во</th></tr></thead>
              <tbody>${rows}</tbody></table>
              <p><b>Итого: ${total} шт.</b></p>
              <script>window.print();window.close();</script></body></html>`);
            }}>
            <IcoPrint /> Упаковочный лист
          </button>
        )}
      </div>
    </div>
  );

  return null;
}

function Toast({ toast }) {
  return (
    <div style={{
      position: "fixed", bottom: 80, left: "50%", transform: "translateX(-50%)",
      background: toast.type === "err" ? "#c00" : "#1a1a2e",
      color: "#fff", padding: "10px 20px", borderRadius: 99,
      fontWeight: 600, fontSize: 14, zIndex: 100, whiteSpace: "nowrap",
      boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
      animation: "fadeIn .2s ease"
    }}>
      {toast.msg}
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`}</style>
    </div>
  );
}
