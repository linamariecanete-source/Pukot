// src/admin/ForecastAdmin.js
import { useState, useEffect } from "react";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area 
} from "recharts";

export default function ForecastAdmin() {
  const [forecastData, setForecastData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const fetchForecast = async () => {
    setLoading(true);
    setError("");
    
    try {
      // 👇 LIVE RENDER API URL
      const response = await fetch("https://pukot.onrender.com/api/forecast");
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Failed to fetch forecast");
      }
      
      const data = await response.json();
      
      // Format data for Recharts
      const chartData = data.dates.map((date, index) => ({
        date: new Date(date).toLocaleDateString("en-PH", { month: "short", day: "numeric" }),
        predicted: data.predicted_revenue[index],
        lower: data.lower_bound[index],
        upper: data.upper_bound[index],
      }));
      
      setForecastData(chartData);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForecast();
  }, []);

  // Custom tooltip to format currency properly
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: "#1C1917", border: "1px solid #44403C", padding: "12px 16px", borderRadius: 8 }}>
          <p style={{ margin: "0 0 8px", color: "#FFFFFF", fontWeight: 700 }}>{label}</p>
          <p style={{ margin: 0, color: "#FDE68A", fontSize: 13, fontWeight: 600 }}>
            Expected: ₱{payload[0].value.toLocaleString()}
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
    <div style={{ padding: "40px 48px", maxWidth: 1200, margin: "0 auto", minHeight: "100vh", background: "#FAFAF9", fontFamily: "'Inter', sans-serif" }}>
      
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#1C1917", margin: "0 0 8px", letterSpacing: "-0.7px" }}>
          Peak Hour & Revenue Forecast
        </h1>
        <p style={{ color: "#78716C", margin: 0, fontSize: 14 }}>
          AI-powered 7-day forecast using SARIMAX (Python Backend)
        </p>
      </div>

      {/* Chart Card */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E7E5E4", borderRadius: 16, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.02)" }}>
        
        {loading ? (
          <div style={{ height: 400, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
            <div style={{ width: 40, height: 40, border: "4px solid #F5F5F4", borderTopColor: "#1C1917", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
            <p style={{ color: "#78716C", fontWeight: 600, margin: 0 }}>Waking up AI server... (Free tier takes ~30s)</p>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          </div>
        ) : error ? (
          <div style={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
            <p style={{ color: "#DC2626", fontWeight: 700, fontSize: 15, margin: 0 }}>{error}</p>
            <button onClick={fetchForecast} style={{ background: "#1C1917", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer" }}>
              Try Again
            </button>
          </div>
        ) : (
          <div style={{ height: 400 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5F5F4" />
                <XAxis dataKey="date" stroke="#A8A29E" tick={{ fill: "#78716C", fontSize: 12, fontWeight: 600 }} />
                <YAxis stroke="#A8A29E" tick={{ fill: "#78716C", fontSize: 12, fontWeight: 600 }} tickFormatter={(val) => `₱${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 13, fontWeight: 600, paddingTop: 16 }} />
                <Line type="monotone" dataKey="predicted" stroke="#C8832A" strokeWidth={3} name="Expected Revenue" dot={{ r: 5, fill: "#C8832A" }} activeDot={{ r: 7 }} />
                <Line type="monotone" dataKey="lower" stroke="#A8A29E" strokeDasharray="5 5" strokeWidth={1.5} name="Lower Confidence" dot={false} />
                <Line type="monotone" dataKey="upper" stroke="#A8A29E" strokeDasharray="5 5" strokeWidth={1.5} name="Upper Confidence" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        
        {/* Footer */}
        {!loading && !error && (
          <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #F5F5F4", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p style={{ margin: 0, fontSize: 12, color: "#A8A29E", fontWeight: 600 }}>
              Last updated: {lastUpdated}
            </p>
            <button onClick={fetchForecast} style={{ background: "#FAFAF9", border: "1px solid #E7E5E4", color: "#44403C", borderRadius: 8, padding: "8px 16px", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>
              Refresh Forecast
            </button>
          </div>
        )}
      </div>
    </div>
  );
}