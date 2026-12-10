// src/admin/ForecastAdmin.js
import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

export default function ForecastAdmin() {
  const [forecastData, setForecastData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [peakAlert, setPeakAlert] = useState(null);
  const [isAlertDismissed, setIsAlertDismissed] = useState(false);

  const fetchForecast = async () => {
    setLoading(true); 
    setError("");
    setIsAlertDismissed(false); // Reset dismiss state on new fetch

    try {
      const response = await fetch("https://pukot.onrender.com/api/forecast");
      if (!response.ok) throw new Error("Failed to fetch forecast");
      
      const data = await response.json();
      
      // Format data for Recharts
      const formatted = data.dates.map((date, index) => ({
        date: new Date(date).toLocaleDateString("en-PH", { weekday: 'short', month: "short", day: "numeric" }),
        predicted: data.predicted_revenue[index],
        lower: data.lower_bound[index],
        upper: data.upper_bound[index],
        rawDate: date
      }));
      
      setForecastData(formatted);

      // 👇 PEAK ALERT LOGIC (Threshold: ₱60,000)
      // Find if any day in the next 7 days is predicted to be a massive spike
      const peakDay = formatted.find(day => day.predicted > 60000); 
      if (peakDay) {
        setPeakAlert(`High volume expected on ${peakDay.date}. Predicted Revenue: ₱${peakDay.predicted.toLocaleString()}. Ensure extra staff and ingredients are ready.`);
      } else {
        setPeakAlert(null);
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchForecast(); }, []);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: "#1C1917", border: "1px solid #44403C", padding: "12px 16px", borderRadius: 8 }}>
          <p style={{ margin: "0 0 8px", color: "#FFFFFF", fontWeight: 700 }}>{label}</p>
          <p style={{ margin: 0, color: "#FDE68A", fontSize: 14, fontWeight: 800 }}>
            ₱{payload[0].value.toLocaleString()}
          </p>
          <p style={{ margin: "4px 0 0", color: "#A8A29E", fontSize: 12 }}>
            Range: ₱{payload[0].payload.lower.toLocaleString()} - ₱{payload[0].payload.upper.toLocaleString()}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ padding: "40px 48px", maxWidth: 1100, margin: "0 auto", minHeight: "100vh", background: "#FAFAF9", fontFamily: "'Inter', sans-serif" }}>
      
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#1C1917", margin: "0 0 6px", letterSpacing: "-0.5px" }}>Predictive Analytics</h1>
        <p style={{ color: "#78716C", margin: 0, fontSize: 14 }}>AI-powered 7-day revenue and peak volume forecast.</p>
      </div>

      {/* PEAK HOUR NOTIFICATION BANNER */}
      {peakAlert && !isAlertDismissed && (
        <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 12, padding: "16px 20px", marginBottom: 24, display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#FEF3C7", color: "#B45309", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#92400E", marginBottom: 2 }}>Peak Hour Alert</div>
            <div style={{ fontSize: 13, color: "#B45309", fontWeight: 600 }}>{peakAlert}</div>
          </div>
          <button 
            onClick={() => setIsAlertDismissed(true)}
            style={{ background: "transparent", border: "none", color: "#B45309", cursor: "pointer", padding: 8, display: "flex", alignItems: "center", justifyContent: "center" }}
            title="Dismiss Alert"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      )}

      <div style={{ background: "#FFFFFF", border: "1px solid #E7E5E4", borderRadius: 16, padding: 32, boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
        {loading ? (
          <div style={{ height: 400, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
             <div style={{ width: 40, height: 40, border: "3px solid #F5F5F4", borderTopColor: "#1C1917", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
             <p style={{ color: "#78716C", fontWeight: 600, margin: 0 }}>Analyzing 3-year historical data...</p>
             <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          </div>
        ) : error ? (
          <div style={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", color: "#DC2626", fontWeight: 600 }}>{error}</div>
        ) : (
          <div style={{ height: 400 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5F5F4" vertical={false} />
                <XAxis dataKey="date" stroke="#A8A29E" tick={{ fill: "#78716C", fontSize: 13, fontWeight: 600 }} dy={10} />
                <YAxis stroke="#A8A29E" tick={{ fill: "#78716C", fontSize: 13, fontWeight: 600 }} tickFormatter={(val) => `₱${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ paddingTop: 20, fontSize: 13, fontWeight: 600 }} />
                <Line type="monotone" dataKey="predicted" stroke="#C8832A" strokeWidth={3} name="Expected Revenue" dot={{ r: 4, fill: "#C8832A", strokeWidth: 2, stroke: "#FFF" }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="lower" stroke="#A8A29E" strokeDasharray="4 4" strokeWidth={2} name="Low Confidence" dot={false} />
                <Line type="monotone" dataKey="upper" stroke="#A8A29E" strokeDasharray="4 4" strokeWidth={2} name="High Confidence" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}