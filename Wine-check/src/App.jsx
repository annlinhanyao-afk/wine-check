import { useState, useRef, useEffect, useCallback } from "react";

const STORAGE_KEY = "wine_cellar_data";

const GRAPE_KEYWORDS = {
  "赤霞珠": ["Cabernet Sauvignon","Cabernet","赤霞珠","卡本内"],
  "梅洛": ["Merlot","梅洛","美乐"],
  "黑皮诺": ["Pinot Noir","Pinot","黑皮诺","黑品乐"],
  "西拉": ["Syrah","Shiraz","西拉","设拉子"],
  "霞多丽": ["Chardonnay","霞多丽","莎当妮"],
  "长相思": ["Sauvignon Blanc","长相思","白苏维翁"],
  "雷司令": ["Riesling","雷司令"],
  "马尔贝克": ["Malbec","马尔贝克","马贝克"],
  "桑娇维塞": ["Sangiovese","桑娇维塞","圣爵维赛"],
  "丹魄": ["Tempranillo","丹魄","添普兰尼洛"],
};

const REGION_KEYWORDS = [
  "Bordeaux","波尔多","Burgundy","勃艮第","Champagne","香槟","Tuscany","托斯卡纳",
  "Rioja","里奥哈","Napa","纳帕","Barossa","巴罗萨","Mosel","摩泽尔","Marlborough","马尔堡",
  "Rhône","罗纳河","Piedmont","皮埃蒙特","Mendoza","门多萨","Loire","卢瓦尔",
  "France","法国","Italy","意大利","Spain","西班牙","Australia","澳大利亚",
  "New Zealand","新西兰","USA","美国","Argentina","阿根廷","Germany","德国","Chile","智利",
];

function extractWineInfo(text) {
  let grape = "未知品种";
  let region = "未知产地";
  for (const [name, keywords] of Object.entries(GRAPE_KEYWORDS)) {
    if (keywords.some(k => text.includes(k))) { grape = name; break; }
  }
  for (const r of REGION_KEYWORDS) {
    if (text.includes(r)) { region = r; break; }
  }
  return { grape, region };
}

function generateWineColor(grape) {
  const colors = {
    "赤霞珠": "#722F37","梅洛": "#8B1A2B","黑皮诺": "#9B2335","西拉": "#5C0F2E",
    "霞多丽": "#F5D78E","长相思": "#E8F0A0","雷司令": "#F0E68C","马尔贝克": "#4B0020",
    "桑娇维塞": "#B22222","丹魄": "#A0143C",
  };
  return colors[grape] || "#8B0000";
}

function WineLabel({ wine, size = 80 }) {
  const color = generateWineColor(wine.grape);
  const isWhite = ["霞多丽","长相思","雷司令"].includes(wine.grape);
  return (
    <div style={{
      width: size, height: size * 1.3, borderRadius: 8, overflow: "hidden",
      background: isWhite ? `linear-gradient(160deg, #fffff0, #f5d78e)` : `linear-gradient(160deg, ${color}, #1a0008)`,
      border: `2px solid ${isWhite ? "#d4b44a" : "#8B0000"}`,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
      padding: "6px 4px", boxShadow: "0 4px 12px rgba(0,0,0,0.4)", cursor: "pointer",
      position: "relative", userSelect: "none",
    }}>
      <div style={{
        width: "90%", height: 2,
        background: isWhite ? "rgba(180,140,40,0.5)" : "rgba(255,255,255,0.2)",
        borderRadius: 2,
      }} />
      <div style={{ textAlign: "center", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
        <div style={{
          fontSize: size * 0.11, fontFamily: "'Playfair Display', serif", fontWeight: 700,
          color: isWhite ? "#4a3000" : "#fff", lineHeight: 1.1,
          textShadow: isWhite ? "none" : "0 1px 3px rgba(0,0,0,0.5)",
          wordBreak: "break-all", padding: "0 2px",
        }}>
          {wine.name.length > 14 ? wine.name.slice(0, 14) + "…" : wine.name}
        </div>
        <div style={{
          fontSize: size * 0.09, color: isWhite ? "#7a5c10" : "rgba(255,220,180,0.9)",
          fontFamily: "serif",
        }}>
          {wine.grape}
        </div>
      </div>
      <div style={{
        fontSize: size * 0.09, color: isWhite ? "#7a5c10" : "rgba(255,200,150,0.8)",
        fontFamily: "serif", textAlign: "center",
      }}>
        {wine.region}
      </div>
      <div style={{
        width: "90%", height: 2,
        background: isWhite ? "rgba(180,140,40,0.5)" : "rgba(255,255,255,0.2)",
        borderRadius: 2,
      }} />
      {wine.count > 1 && (
        <div style={{
          position: "absolute", top: -6, right: -6,
          background: "#C41E3A", color: "#fff", borderRadius: "50%",
          width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 700, border: "2px solid #fff",
          boxShadow: "0 2px 6px rgba(0,0,0,0.4)",
        }}>
          {wine.count}
        </div>
      )}
    </div>
  );
}

function ScanModal({ onClose, onSave }) {
  const [step, setStep] = useState("intro");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [wineName, setWineName] = useState("");
  const [imageData, setImageData] = useState(null);
  const fileRef = useRef();

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target.result;
      setImageData(base64);
      setStep("analyzing");
      setAnalyzing(true);
      try {
        const b64Data = base64.split(",")[1];
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 800,
            messages: [{
              role: "user",
              content: [
                { type: "image", source: { type: "base64", media_type: file.type || "image/jpeg", data: b64Data } },
                { type: "text", text: `请仔细识别这张葡萄酒酒标图片，提取以下信息并以JSON格式返回（只返回JSON，不要其他文字）：
{
  "wineName": "酒庄名称或酒名（中文或英文，越完整越好）",
  "grape": "葡萄品种（中文名）",
  "region": "产区/产地（尽量详细，国家+地区）",
  "vintage": "年份（如2019，没有则null）",
  "type": "酒的类型（红葡萄酒/白葡萄酒/起泡酒/桃红葡萄酒/甜葡萄酒）",
  "notes": "其他有趣信息（简短）"
}
如果图片不清晰或不是酒标，wineName填"未知酒款"，其余填"未知"。` }
              ]
            }]
          })
        });
        const data = await res.json();
        const text = data.content?.map(c => c.text || "").join("") || "";
        const clean = text.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(clean);
        setResult(parsed);
        setWineName(parsed.wineName || "");
      } catch {
        const fallback = extractWineInfo("unknown");
        setResult({ wineName: "未识别酒款", ...fallback, vintage: null, type: "红葡萄酒", notes: "" });
        setWineName("未识别酒款");
      }
      setAnalyzing(false);
      setStep("confirm");
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    onSave({
      name: wineName || result?.wineName || "未知酒款",
      grape: result?.grape || "未知品种",
      region: result?.region || "未知产地",
      vintage: result?.vintage,
      type: result?.type || "红葡萄酒",
      notes: result?.notes || "",
      image: imageData,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now(),
    });
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
    }}>
      <div style={{
        background: "#1a0a10", border: "1px solid #5a1a28", borderRadius: 20,
        width: "100%", maxWidth: 420, padding: 28, position: "relative",
        maxHeight: "90vh", overflowY: "auto",
      }}>
        <button onClick={onClose} style={{
          position: "absolute", top: 16, right: 16,
          background: "rgba(255,255,255,0.1)", border: "none", borderRadius: "50%",
          width: 32, height: 32, color: "#ccc", cursor: "pointer", fontSize: 18,
        }}>×</button>

        {step === "intro" && (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📸</div>
            <h2 style={{ color: "#f5c6a0", fontFamily: "'Playfair Display', serif", marginBottom: 8 }}>扫描酒标</h2>
            <p style={{ color: "#a07080", fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
              拍摄酒瓶正面标签<br />AI 将自动识别葡萄品种、产区等信息
            </p>
            <input ref={fileRef} type="file" accept="image/*" capture="environment"
              style={{ display: "none" }} onChange={handleFile} />
            <button onClick={() => fileRef.current.click()} style={{
              background: "linear-gradient(135deg, #8B0000, #C41E3A)",
              border: "none", borderRadius: 12, color: "#fff",
              padding: "14px 32px", fontSize: 16, cursor: "pointer",
              fontFamily: "'Playfair Display', serif", width: "100%",
              boxShadow: "0 4px 16px rgba(196,30,58,0.4)",
            }}>
              📷 拍摄 / 选择照片
            </button>
            <button onClick={() => {
              const mock = { wineName: "手动录入酒款", grape: "赤霞珠", region: "Bordeaux, France", vintage: "2020", type: "红葡萄酒", notes: "" };
              setResult(mock); setWineName(mock.wineName); setStep("confirm");
            }} style={{
              marginTop: 12, background: "transparent", border: "1px solid #5a1a28",
              borderRadius: 12, color: "#a07080", padding: "10px 24px",
              fontSize: 14, cursor: "pointer", width: "100%",
            }}>
              ✍️ 手动录入
            </button>
          </div>
        )}

        {step === "analyzing" && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            {imageData && <img src={imageData} alt="酒标" style={{ width: 120, height: 150, objectFit: "cover", borderRadius: 8, marginBottom: 20, opacity: 0.6 }} />}
            <div style={{ fontSize: 36, marginBottom: 16 }}>🍷</div>
            <div style={{ color: "#f5c6a0", fontSize: 16, fontFamily: "'Playfair Display', serif" }}>AI 正在识别酒标…</div>
            <div style={{ color: "#a07080", fontSize: 13, marginTop: 8 }}>分析葡萄品种与产区信息</div>
            <div style={{ marginTop: 20, display: "flex", justifyContent: "center", gap: 6 }}>
              {[0,1,2].map(i => (
                <div key={i} style={{
                  width: 8, height: 8, borderRadius: "50%", background: "#C41E3A",
                  animation: `pulse 1.2s ${i*0.2}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}

        {step === "confirm" && result && (
          <div>
            <h2 style={{ color: "#f5c6a0", fontFamily: "'Playfair Display', serif", marginBottom: 20, textAlign: "center" }}>
              确认信息
            </h2>
            {imageData && (
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
                <img src={imageData} alt="酒标" style={{ width: 100, height: 130, objectFit: "cover", borderRadius: 8, border: "2px solid #5a1a28" }} />
              </div>
            )}
            {[
              { label: "酒名", key: "name", val: wineName, setter: setWineName },
            ].map(({ label, val, setter }) => (
              <div key={label} style={{ marginBottom: 14 }}>
                <label style={{ color: "#a07080", fontSize: 12, display: "block", marginBottom: 4 }}>{label}</label>
                <input value={val} onChange={e => setter(e.target.value)} style={{
                  width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid #5a1a28",
                  borderRadius: 8, padding: "8px 12px", color: "#f5c6a0", fontSize: 14,
                  outline: "none", boxSizing: "border-box",
                }} />
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              {[
                { label: "葡萄品种", val: result.grape },
                { label: "产区", val: result.region },
                { label: "年份", val: result.vintage || "未知" },
                { label: "类型", val: result.type },
              ].map(({ label, val }) => (
                <div key={label} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 8, padding: "8px 12px" }}>
                  <div style={{ color: "#a07080", fontSize: 11 }}>{label}</div>
                  <div style={{ color: "#f5c6a0", fontSize: 13, marginTop: 2 }}>{val}</div>
                </div>
              ))}
            </div>
            <button onClick={handleSave} style={{
              width: "100%", background: "linear-gradient(135deg, #8B0000, #C41E3A)",
              border: "none", borderRadius: 12, color: "#fff", padding: "14px",
              fontSize: 16, cursor: "pointer", fontFamily: "'Playfair Display', serif",
              boxShadow: "0 4px 16px rgba(196,30,58,0.4)",
            }}>
              🍷 记录这瓶酒
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:0.3;transform:scale(0.8)} 50%{opacity:1;transform:scale(1)} }`}</style>
    </div>
  );
}

function DuplicateModal({ wine, history, onClose, onConfirm }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 110,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
    }}>
      <div style={{
        background: "#1a0a10", border: "1px solid #8B6914", borderRadius: 20,
        width: "100%", maxWidth: 380, padding: 28, textAlign: "center",
      }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🔄</div>
        <h2 style={{ color: "#f5d78e", fontFamily: "'Playfair Display', serif", marginBottom: 8 }}>
          你喝过这瓶酒！
        </h2>
        <div style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
          <WineLabel wine={wine} size={80} />
        </div>
        <p style={{ color: "#a09060", fontSize: 14, marginBottom: 16 }}>
          你已经喝过 <span style={{ color: "#f5d78e", fontWeight: 700 }}>{wine.count} 次</span>
        </p>
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 20, textAlign: "left" }}>
          <div style={{ color: "#a07080", fontSize: 12, marginBottom: 8 }}>历史记录</div>
          {history.slice(0, 3).map((h, i) => (
            <div key={i} style={{ color: "#f5c6a0", fontSize: 13, padding: "4px 0", borderBottom: i < Math.min(history.length, 3) - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
              🗓 {h.date}
            </div>
          ))}
          {history.length > 3 && <div style={{ color: "#a07080", fontSize: 12, marginTop: 4 }}>…及 {history.length - 3} 次更早记录</div>}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onClose} style={{
            flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid #5a1a28",
            borderRadius: 10, color: "#a07080", padding: "12px", cursor: "pointer", fontSize: 14,
          }}>取消</button>
          <button onClick={onConfirm} style={{
            flex: 1, background: "linear-gradient(135deg, #8B6914, #C4A020)",
            border: "none", borderRadius: 10, color: "#fff", padding: "12px",
            cursor: "pointer", fontSize: 14, fontWeight: 600,
          }}>再喝一次！</button>
        </div>
      </div>
    </div>
  );
}

export default function WineApp() {
  const [tab, setTab] = useState("checkin");
  const [records, setRecords] = useState([]);
  const [showScan, setShowScan] = useState(false);
  const [duplicate, setDuplicate] = useState(null);
  const [pendingWine, setPendingWine] = useState(null);
  const [toast, setToast] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  // Load data
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setRecords(JSON.parse(saved));
    } catch {}
  }, []);

  const save = useCallback((newRecords) => {
    setRecords(newRecords);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newRecords));
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleSaveWine = (wineData) => {
    setShowScan(false);
    // Check duplicate
    const existing = records.filter(r =>
      r.name.toLowerCase() === wineData.name.toLowerCase() ||
      (r.grape === wineData.grape && r.region === wineData.region && r.vintage === wineData.vintage)
    );
    if (existing.length > 0) {
      setPendingWine(wineData);
      setDuplicate({ wine: { ...wineData, count: existing.length }, history: existing });
    } else {
      commitWine(wineData);
    }
  };

  const commitWine = (wineData) => {
    const newRecord = { ...wineData, id: Date.now() + Math.random() };
    save([...records, newRecord]);
    setDuplicate(null);
    setPendingWine(null);
    showToast(`🍷 已记录：${newRecord.name}`);
  };

  // Stats
  const wineMap = {};
  records.forEach(r => {
    const key = r.name;
    if (!wineMap[key]) wineMap[key] = { ...r, count: 0, history: [] };
    wineMap[key].count++;
    wineMap[key].history.push({ date: r.date });
  });
  const uniqueWines = Object.values(wineMap);
  const grapeStats = {};
  records.forEach(r => { grapeStats[r.grape] = (grapeStats[r.grape] || 0) + 1; });
  const regionStats = {};
  records.forEach(r => { regionStats[r.region] = (regionStats[r.region] || 0) + 1; });

  // Calendar
  const today = new Date();
  const [calMonth, setCalMonth] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const firstDay = new Date(calMonth.year, calMonth.month, 1).getDay();
  const wineDates = {};
  records.forEach(r => { if (!wineDates[r.date]) wineDates[r.date] = []; wineDates[r.date].push(r); });

  const duplicateCount = uniqueWines.filter(w => w.count > 1).length;

  const tabs = [
    { id: "checkin", icon: "🗓", label: "打卡" },
    { id: "stats", icon: "📊", label: "统计", badge: duplicateCount > 0 ? duplicateCount : null },
    { id: "cellar", icon: "🏆", label: "酒窖" },
  ];

  return (
    <div style={{
      minHeight: "100vh", background: "#0d0308",
      fontFamily: "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
      color: "#f5c6a0", maxWidth: 480, margin: "0 auto", position: "relative",
      paddingBottom: 80,
    }}>
      {/* Header */}
      <div style={{
        padding: "24px 20px 16px",
        background: "linear-gradient(180deg, #1a0510 0%, transparent 100%)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: 1, color: "#f5c6a0" }}>
            🍷 酒窖日记
          </h1>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#7a4060" }}>
            已记录 {records.length} 瓶 · {uniqueWines.length} 种
          </p>
        </div>
        <button onClick={() => setShowScan(true)} style={{
          background: "linear-gradient(135deg, #8B0000, #C41E3A)",
          border: "none", borderRadius: 50, width: 48, height: 48,
          color: "#fff", fontSize: 22, cursor: "pointer",
          boxShadow: "0 4px 16px rgba(196,30,58,0.5)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>+</button>
      </div>

      {/* Tab: Check-in Calendar */}
      {tab === "checkin" && (
        <div style={{ padding: "0 16px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <button onClick={() => setCalMonth(m => {
              const d = new Date(m.year, m.month - 1);
              return { year: d.getFullYear(), month: d.getMonth() };
            })} style={{ background: "none", border: "none", color: "#a07080", fontSize: 20, cursor: "pointer" }}>‹</button>
            <span style={{ fontSize: 18, color: "#f5c6a0" }}>
              {calMonth.year}年 {calMonth.month + 1}月
            </span>
            <button onClick={() => setCalMonth(m => {
              const d = new Date(m.year, m.month + 1);
              return { year: d.getFullYear(), month: d.getMonth() };
            })} style={{ background: "none", border: "none", color: "#a07080", fontSize: 20, cursor: "pointer" }}>›</button>
          </div>

          {/* Day labels */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
            {["日","一","二","三","四","五","六"].map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: 11, color: "#7a4060", padding: "4px 0" }}>{d}</div>
            ))}
          </div>

          {/* Calendar grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
            {Array(firstDay).fill(null).map((_, i) => <div key={`e${i}`} />)}
            {Array(daysInMonth).fill(null).map((_, i) => {
              const day = i + 1;
              const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayWines = wineDates[dateStr] || [];
              const isToday = dateStr === new Date().toISOString().slice(0, 10);
              const isSelected = dateStr === selectedDate;
              return (
                <div key={day} onClick={() => setSelectedDate(dateStr)} style={{
                  aspectRatio: "1", borderRadius: 8, cursor: "pointer",
                  background: isSelected ? "rgba(196,30,58,0.25)" : dayWines.length > 0 ? "rgba(139,0,0,0.15)" : "rgba(255,255,255,0.03)",
                  border: isToday ? "1px solid #C41E3A" : isSelected ? "1px solid rgba(196,30,58,0.6)" : "1px solid rgba(255,255,255,0.05)",
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  position: "relative", overflow: "hidden",
                  transition: "all 0.15s",
                }}>
                  <span style={{ fontSize: 13, color: isToday ? "#C41E3A" : dayWines.length > 0 ? "#f5c6a0" : "#7a4060", fontWeight: isToday ? 700 : 400 }}>
                    {day}
                  </span>
                  {dayWines.length > 0 && (
                    <div style={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center", marginTop: 2 }}>
                      {dayWines.slice(0, 3).map((_, wi) => (
                        <div key={wi} style={{ width: 4, height: 4, borderRadius: "50%", background: "#C41E3A" }} />
                      ))}
                      {dayWines.length > 3 && <div style={{ width: 4, height: 4, borderRadius: "50%", background: "#a07080" }} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected day wines */}
          {selectedDate && (
            <div style={{ marginTop: 20 }}>
              <div style={{ color: "#a07080", fontSize: 13, marginBottom: 10 }}>
                {selectedDate} {wineDates[selectedDate] ? `— ${wineDates[selectedDate].length} 瓶` : "— 无记录"}
              </div>
              {(wineDates[selectedDate] || []).map((w, i) => (
                <div key={i} style={{
                  background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "12px 14px",
                  marginBottom: 8, border: "1px solid rgba(255,255,255,0.06)",
                  display: "flex", alignItems: "center", gap: 12,
                }}>
                  <WineLabel wine={{ ...w, count: 1 }} size={44} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, color: "#f5c6a0", marginBottom: 2 }}>{w.name}</div>
                    <div style={{ fontSize: 12, color: "#a07080" }}>{w.grape} · {w.region}</div>
                    {w.vintage && <div style={{ fontSize: 11, color: "#7a4060" }}>{w.vintage}年份</div>}
                  </div>
                </div>
              ))}
              {!wineDates[selectedDate] && (
                <button onClick={() => setShowScan(true)} style={{
                  width: "100%", background: "rgba(139,0,0,0.1)", border: "1px dashed #5a1a28",
                  borderRadius: 12, color: "#7a4060", padding: "16px", cursor: "pointer", fontSize: 14,
                }}>
                  + 记录今天喝的酒
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: Stats */}
      {tab === "stats" && (
        <div style={{ padding: "0 16px" }}>
          {/* Summary cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
            {[
              { val: records.length, label: "总记录" },
              { val: uniqueWines.length, label: "种类" },
              { val: duplicateCount, label: "回购款", badge: true },
            ].map(({ val, label, badge }) => (
              <div key={label} style={{
                background: "rgba(255,255,255,0.04)", borderRadius: 14, padding: "16px 10px",
                textAlign: "center", border: "1px solid rgba(255,255,255,0.06)", position: "relative",
              }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: badge && val > 0 ? "#f5d78e" : "#C41E3A" }}>{val}</div>
                <div style={{ fontSize: 11, color: "#7a4060", marginTop: 2 }}>{label}</div>
                {badge && val > 0 && (
                  <div style={{
                    position: "absolute", top: -6, right: -6,
                    background: "#C41E3A", color: "#fff", borderRadius: "50%",
                    width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 10, fontWeight: 700,
                  }}>{val}</div>
                )}
              </div>
            ))}
          </div>

          {/* Grape chart */}
          <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 16, padding: 16, marginBottom: 16, border: "1px solid rgba(255,255,255,0.06)" }}>
            <h3 style={{ margin: "0 0 14px", fontSize: 15, color: "#f5c6a0" }}>🍇 品种分布</h3>
            {Object.entries(grapeStats).sort((a, b) => b[1] - a[1]).map(([grape, count]) => (
              <div key={grape} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 13, color: "#f5c6a0" }}>{grape}</span>
                  <span style={{ fontSize: 13, color: "#a07080" }}>{count} 瓶</span>
                </div>
                <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 3,
                    background: `linear-gradient(90deg, ${generateWineColor(grape)}, #C41E3A)`,
                    width: `${(count / records.length) * 100}%`,
                    transition: "width 0.5s ease",
                  }} />
                </div>
              </div>
            ))}
            {Object.keys(grapeStats).length === 0 && <p style={{ color: "#7a4060", fontSize: 13 }}>暂无数据</p>}
          </div>

          {/* Region chart */}
          <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 16, padding: 16, border: "1px solid rgba(255,255,255,0.06)" }}>
            <h3 style={{ margin: "0 0 14px", fontSize: 15, color: "#f5c6a0" }}>🌍 产区分布</h3>
            {Object.entries(regionStats).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([region, count]) => (
              <div key={region} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 13, color: "#f5c6a0" }}>{region}</span>
                  <span style={{ fontSize: 13, color: "#a07080" }}>{count} 瓶</span>
                </div>
                <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 3,
                    background: "linear-gradient(90deg, #2a4a8a, #4a7ac4)",
                    width: `${(count / records.length) * 100}%`,
                  }} />
                </div>
              </div>
            ))}
            {Object.keys(regionStats).length === 0 && <p style={{ color: "#7a4060", fontSize: 13 }}>暂无数据</p>}
          </div>
        </div>
      )}

      {/* Tab: Cellar / Achievement Wall */}
      {tab === "cellar" && (
        <div style={{ padding: "0 16px" }}>
          <div style={{ marginBottom: 16 }}>
            <p style={{ color: "#7a4060", fontSize: 13, margin: 0 }}>
              收集了 {uniqueWines.length} 款不同的酒标贴纸 🏷️
            </p>
          </div>

          {uniqueWines.length === 0 ? (
            <div style={{
              textAlign: "center", padding: "60px 20px",
              background: "rgba(255,255,255,0.02)", borderRadius: 20, border: "1px dashed #3a1020",
            }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🫙</div>
              <p style={{ color: "#7a4060" }}>酒窖还是空的<br />扫描你的第一瓶酒开始收藏！</p>
            </div>
          ) : (
            <>
              {/* Achievement milestones */}
              <div style={{ display: "flex", gap: 8, marginBottom: 20, overflowX: "auto", paddingBottom: 4 }}>
                {[
                  { count: 1, label: "初学者", icon: "🌱" },
                  { count: 5, label: "爱好者", icon: "🍷" },
                  { count: 10, label: "行家", icon: "🥂" },
                  { count: 20, label: "达人", icon: "🏆" },
                  { count: 50, label: "大师", icon: "👑" },
                ].map(({ count, label, icon }) => (
                  <div key={count} style={{
                    flexShrink: 0, background: uniqueWines.length >= count
                      ? "linear-gradient(135deg, rgba(196,30,58,0.2), rgba(139,0,0,0.1))"
                      : "rgba(255,255,255,0.03)",
                    border: `1px solid ${uniqueWines.length >= count ? "#C41E3A" : "rgba(255,255,255,0.06)"}`,
                    borderRadius: 10, padding: "8px 12px", textAlign: "center", minWidth: 72,
                  }}>
                    <div style={{ fontSize: 18, filter: uniqueWines.length >= count ? "none" : "grayscale(1) opacity(0.4)" }}>{icon}</div>
                    <div style={{ fontSize: 10, color: uniqueWines.length >= count ? "#f5c6a0" : "#5a3040", marginTop: 2 }}>{label}</div>
                    <div style={{ fontSize: 9, color: uniqueWines.length >= count ? "#C41E3A" : "#3a2030" }}>{count}款</div>
                  </div>
                ))}
              </div>

              {/* Sticker wall */}
              <div style={{
                display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12,
                background: "rgba(255,255,255,0.02)", borderRadius: 20, padding: 16,
                border: "1px solid rgba(255,255,255,0.05)",
              }}>
                {uniqueWines.map((wine, i) => (
                  <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <div style={{
                      transform: `rotate(${(i % 5 - 2) * 2}deg)`,
                      transition: "transform 0.2s",
                      filter: "drop-shadow(0 3px 8px rgba(0,0,0,0.5))",
                    }}>
                      <WineLabel wine={wine} size={68} />
                    </div>
                    <div style={{ fontSize: 10, color: "#7a4060", textAlign: "center", lineHeight: 1.2 }}>
                      {wine.count > 1 && <span style={{ color: "#f5d78e" }}>×{wine.count} </span>}
                      {wine.name.length > 8 ? wine.name.slice(0, 8) + "…" : wine.name}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Bottom Navigation */}
      <div style={{
        position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
        width: "100%", maxWidth: 480,
        background: "rgba(13,3,8,0.95)", backdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        display: "flex", padding: "8px 0 16px",
      }}>
        {tabs.map(({ id, icon, label, badge }) => (
          <button key={id} onClick={() => setTab(id)} style={{
            flex: 1, background: "none", border: "none", cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
            padding: "6px 0", position: "relative",
          }}>
            <span style={{ fontSize: 22, filter: tab === id ? "none" : "grayscale(0.6) opacity(0.5)" }}>{icon}</span>
            <span style={{ fontSize: 11, color: tab === id ? "#C41E3A" : "#5a3040" }}>{label}</span>
            {badge && (
              <div style={{
                position: "absolute", top: 2, right: "25%",
                background: "#C41E3A", color: "#fff", borderRadius: "50%",
                width: 16, height: 16, display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 9, fontWeight: 700,
              }}>{badge}</div>
            )}
          </button>
        ))}
      </div>

      {/* Modals */}
      {showScan && <ScanModal onClose={() => setShowScan(false)} onSave={handleSaveWine} />}
      {duplicate && <DuplicateModal
        wine={duplicate.wine}
        history={duplicate.history}
        onClose={() => { setDuplicate(null); setPendingWine(null); }}
        onConfirm={() => commitWine(pendingWine)}
      />}

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)",
          background: "rgba(26,10,16,0.95)", border: "1px solid #5a1a28",
          borderRadius: 12, padding: "10px 20px", color: "#f5c6a0", fontSize: 14,
          zIndex: 200, boxShadow: "0 4px 16px rgba(0,0,0,0.5)", whiteSpace: "nowrap",
        }}>
          {toast}
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Cormorant+Garamond:wght@400;600&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; } 
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #3a1020; border-radius: 4px; }
      `}</style>
    </div>
  );
}
