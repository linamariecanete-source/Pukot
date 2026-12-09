// src/kitchen/KitchenDashboard.js
import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

function formatTime(timeStr) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${period}`;
}

// ── Icons ─────────────────────────────────────────────────────────────
const Icon = {
  Utensils: (p) => (
    <svg width={p?.size || 16} height={p?.size || 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/>
      <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3z"/>
    </svg>
  ),
  Cake: (p) => (
    <svg width={p?.size || 16} height={p?.size || 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/>
      <path d="M2 21h20"/><path d="M7 8v3M12 8v3M17 8v3"/><path d="M7 4h.01M12 4h.01M17 4h.01"/>
    </svg>
  ),
  Refresh: (p) => (
    <svg width={p?.size || 14} height={p?.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  ),
  Check: (p) => (
    <svg width={p?.size || 18} height={p?.size || 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  LogOut: (p) => (
    <svg width={p?.size || 16} height={p?.size || 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
};

export default function KitchenDashboard() {
  const navigate = useNavigate();
  const [station, setStation] = useState("Food"); // "Food" | "Dessert"
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);

  // Get logged-in staff info
  const staff = JSON.parse(localStorage.getItem("kitchen") || "{}");

  // Log out if no staff session
  useEffect(() => {
    if (!staff?.username) {
      navigate("/kitchen");
    }
  }, [staff, navigate]);

  // Fetch confirmed/cooking orders
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .in("status", ["Confirmed", "Cooking", "Preparing", "Ready"])
      .order("created_at", { ascending: true });

    if (!error) setOrders(data || []);
    else console.error("Fetch error:", error.message);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchOrders();

    // Real-time updates for new orders
    const channel = supabase.channel("kitchen-display-" + station)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        fetchOrders();
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [fetchOrders, station]);

  const handleLogout = () => {
    localStorage.removeItem("kitchen");
    navigate("/kitchen");
  };

  // Mark the specific station as Done
  const markStationDone = async (orderId) => {
    setUpdating(orderId);
    
    // If it's the food station, update food_status. Otherwise update dessert_status.
    const updateField = station === "Food" ? "food_status" : "dessert_status";
    
    await supabase
      .from("orders")
      .update({ [updateField]: "Ready" })
      .eq("id", orderId);
      
    setUpdating(null);
    fetchOrders();
  };

  // Filter orders based on the selected station
  const stationOrders = useMemo(() => {
    return orders.filter(order => {
      const cart = order.cart || [];
      // Only show orders that actually have items for this station
      return cart.some(item => (item.kitchen_station || "Food") === station);
    });
  }, [orders, station]);

  return (
    <div style={styles.page}>
      {/* Top Navigation */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.title}>Kitchen Display</h1>
          <p style={styles.subtitle}>
            Logged in as: <strong>{staff?.username || "Staff"}</strong>
          </p>
        </div>

        <div style={styles.headerActions}>
          {/* Station Toggle */}
          <div style={styles.stationToggle}>
            <button
              onClick={() => setStation("Food")}
              style={{ ...styles.stationBtn, ...(station === "Food" ? styles.stationBtnActive : {}) }}
            >
              <Icon.Utensils size={16} /> Food Kitchen
            </button>
            <button
              onClick={() => setStation("Dessert")}
              style={{ ...styles.stationBtn, ...(station === "Dessert" ? styles.stationBtnActive : {}) }}
            >
              <Icon.Cake size={16} /> Dessert Kitchen
            </button>
          </div>

          <button style={styles.refreshBtn} onClick={fetchOrders}>
            <Icon.Refresh size={14} /> Refresh
          </button>

          <button style={styles.logoutBtn} onClick={handleLogout}>
            <Icon.LogOut size={14} /> Log Out
          </button>
        </div>
      </div>

      {/* Order Grid */}
      {loading && orders.length === 0 ? (
        <div style={styles.stateBox}>Loading orders...</div>
      ) : stationOrders.length === 0 ? (
        <div style={styles.stateBox}>No active orders for the {station} Kitchen.</div>
      ) : (
        <div style={styles.grid}>
          {stationOrders.map(order => {
            const isBusy = updating === order.id;
            const isFood = station === "Food";
            const stationStatus = isFood ? order.food_status : order.dessert_status;
            const isDone = stationStatus === "Ready";
            
            // Filter items for this specific station
            const items = (order.cart || []).filter(
              item => (item.kitchen_station || "Food") === station
            );

            return (
              <div key={order.id} style={{ ...styles.card, ...(isDone ? styles.cardDone : {}) }}>
                {/* Card Header */}
                <div style={styles.cardHeader}>
                  <div style={styles.ref}>#{String(order.id).padStart(4, "0")}</div>
                  <div style={styles.tableInfo}>
                    {order.table_number ? `Table ${order.table_number}` : order.reservation_type}
                  </div>
                </div>

                <div style={styles.timeRow}>
                  <span>{formatTime(order.reservation_time)}</span>
                  <span style={styles.pax}>{order.pax} pax</span>
                </div>

                {/* Items for this Station Only */}
                <div style={styles.itemsBox}>
                  {items.map((item, idx) => (
                    <div key={idx} style={styles.itemRow}>
                      <span style={styles.itemQty}>{item.qty}×</span>
                      <span style={styles.itemName}>{item.name}</span>
                    </div>
                  ))}
                </div>

                {/* Notes */}
                {order.notes && (
                  <div style={styles.notesBox}>
                    <strong>Note:</strong> {order.notes}
                  </div>
                )}

                {/* Action Button */}
                <div style={styles.cardFooter}>
                  {isDone ? (
                    <div style={styles.doneBadge}>
                      <Icon.Check size={18} /> Done
                    </div>
                  ) : (
                    <button
                      onClick={() => markStationDone(order.id)}
                      disabled={isBusy}
                      style={styles.doneBtn}
                    >
                      {isBusy ? "Updating..." : `Mark ${station} Done`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    padding: "24px 32px",
    minHeight: "100vh",
    background: "#FAFAF9",
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: "#1C1917",
  },
  header: {
    display: "flex", justifyContent: "space-between",
    alignItems: "flex-end", flexWrap: "wrap", gap: 16,
    maxWidth: 1400, margin: "0 auto 24px",
  },
  headerLeft: { display: "flex", flexDirection: "column", gap: 4 },
  title: { margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: "-0.5px" },
  subtitle: { margin: 0, fontSize: 13, color: "#78716C" },
  headerActions: {
    display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
  },
  stationToggle: {
    display: "flex", background: "#FFFFFF",
    border: "1px solid #E7E5E4", borderRadius: 10, padding: 4, gap: 4,
  },
  stationBtn: {
    display: "flex", alignItems: "center", gap: 6,
    padding: "8px 16px", background: "transparent",
    border: "none", borderRadius: 8,
    color: "#78716C", fontSize: 13, fontWeight: 700,
    cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
  },
  stationBtnActive: {
    background: "#1C1917", color: "#FFFFFF",
  },
  refreshBtn: {
    display: "flex", alignItems: "center", gap: 6,
    padding: "10px 16px", background: "#FFFFFF",
    border: "1px solid #D6D3D1", borderRadius: 10,
    color: "#44403C", fontSize: 13, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit",
  },
  logoutBtn: {
    display: "flex", alignItems: "center", gap: 6,
    padding: "10px 16px", background: "#FEF2F2",
    border: "1px solid #FECACA", borderRadius: 10,
    color: "#DC2626", fontSize: 13, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit",
  },
  stateBox: {
    display: "flex", justifyContent: "center", alignItems: "center",
    padding: 80, fontSize: 15, color: "#78716C", fontWeight: 600,
    maxWidth: 1400, margin: "0 auto",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
    gap: 20,
    maxWidth: 1400,
    margin: "0 auto",
    alignItems: "start",
  },
  card: {
    background: "#FFFFFF",
    border: "1px solid #E7E5E4",
    borderRadius: 16,
    overflow: "hidden",
    boxShadow: "0 2px 8px rgba(0,0,0,0.02)",
    display: "flex", flexDirection: "column",
  },
  cardDone: {
    opacity: 0.6,
    borderColor: "#10B981",
  },
  cardHeader: {
    display: "flex", justifyContent: "space-between",
    alignItems: "center", padding: "16px 20px",
    background: "#FAFAF9", borderBottom: "1px solid #F5F5F4",
  },
  ref: {
    background: "#1C1917", color: "#FDE68A",
    padding: "6px 10px", borderRadius: 8,
    fontSize: 14, fontWeight: 800,
  },
  tableInfo: {
    fontSize: 14, fontWeight: 800, color: "#1C1917",
  },
  timeRow: {
    display: "flex", justifyContent: "space-between",
    alignItems: "center", padding: "12px 20px 0",
    fontSize: 13, fontWeight: 600, color: "#78716C",
  },
  pax: { color: "#1C1917" },
  itemsBox: {
    padding: "16px 20px",
    display: "flex", flexDirection: "column", gap: 10,
    flex: 1,
  },
  itemRow: {
    display: "flex", alignItems: "flex-start", gap: 12,
  },
  itemQty: {
    fontSize: 15, fontWeight: 800, color: "#1C1917",
    background: "#F5F5F4", padding: "2px 8px", borderRadius: 6,
    minWidth: 28, textAlign: "center",
  },
  itemName: {
    fontSize: 15, fontWeight: 600, color: "#44403C",
    lineHeight: 1.4, paddingTop: 2,
  },
  notesBox: {
    margin: "0 20px 16px",
    padding: "10px 14px",
    background: "#FFFBEB", border: "1px solid #FDE68A",
    borderRadius: 8, fontSize: 13, color: "#92400E",
  },
  cardFooter: {
    padding: "16px 20px",
    borderTop: "1px solid #F5F5F4",
    background: "#FFFFFF",
  },
  doneBtn: {
    width: "100%", padding: "14px",
    background: "#1C1917", color: "#FFFFFF",
    border: "none", borderRadius: 10,
    fontSize: 15, fontWeight: 800, cursor: "pointer",
    fontFamily: "inherit", transition: "background 0.15s",
  },
  doneBadge: {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    width: "100%", padding: "12px",
    background: "#ECFDF5", color: "#059669",
    border: "1px solid #A7F3D0", borderRadius: 10,
    fontSize: 15, fontWeight: 800,
  },
};