// src/kitchen/KitchenLogin.js
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import pukotLogo from "../images/puk.jpg";

export default function KitchenLogin() {
  const navigate = useNavigate();
  const [isSignup, setIsSignup] = useState(false);
  
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [station, setStation] = useState("Food");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const cleanUsername = username.trim().toLowerCase();
    
    // 👇 FIXED: Changed the domain from .kitchen to .com so Supabase accepts it
    const hiddenEmail = `${cleanUsername}@pukot.com`; 

    // ═══════════════════════════════════════════════════════════════
    // SIGNUP FLOW
    // ═══════════════════════════════════════════════════════════════
    if (isSignup) {
      const { data: existing } = await supabase.from("users").select("id").eq("username", cleanUsername).maybeSingle();
      if (existing) {
        setError("Username is already taken.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: hiddenEmail,
        password: password,
        options: { data: { full_name: fullName.trim() || cleanUsername, role: "staff", station } },
      });

      if (authError) {
        setError(authError.message);
        setLoading(false);
        return;
      }

      if (authData.user) {
        const { error: insertError } = await supabase.from("users").insert([
          {
            id: authData.user.id,
            username: cleanUsername,
            email: hiddenEmail,
            full_name: fullName.trim() || cleanUsername,
            role: "staff",
            station: station, 
          },
        ]);

        if (insertError) {
          console.error(insertError);
          setError("Account created but profile failed. Contact Admin.");
        } else {
          setSuccess("Staff account created! You can now log in.");
          setIsSignup(false);
          setPassword("");
          setFullName("");
        }
      }
      setLoading(false);
      return;
    }

    // ═══════════════════════════════════════════════════════════════
    // LOGIN FLOW
    // ═══════════════════════════════════════════════════════════════
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("email, role, station")
      .eq("username", cleanUsername)
      .single();

    if (profileError || !profile) {
      setError("Invalid username or password.");
      setLoading(false);
      return;
    }

    if (profile.role !== "staff" && profile.role !== "admin") {
      setError("You do not have kitchen access.");
      setLoading(false);
      return;
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: password,
    });

    if (authError) {
      setError("Invalid username or password.");
      setLoading(false);
      return;
    }

    // Save station to localStorage
    localStorage.setItem("kitchen", JSON.stringify({
      id: authData.user.id,
      username: cleanUsername,
      role: profile.role,
      station: profile.station || "Food", 
    }));
    
    // Redirect based on station
    if (profile.station === "Dessert") {
      navigate("/dessert/dashboard");
    } else {
      navigate("/kitchen/dashboard");
    }
    setLoading(false);
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <img src={pukotLogo} alt="Pukot Logo" style={styles.logo} />
          <h1 style={styles.brandName}>PUKOT</h1>
          <p style={styles.brandSub}>Kitchen Display System</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {isSignup && (
            <>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Full Name</label>
                <input type="text" placeholder="e.g. Juan Dela Cruz" value={fullName} onChange={(e) => setFullName(e.target.value)} style={styles.input} required />
              </div>
              
              <div style={styles.inputGroup}>
                <label style={styles.label}>Station</label>
                <select value={station} onChange={(e) => setStation(e.target.value)} style={styles.input}>
                  <option value="Food">Food Kitchen</option>
                  <option value="Dessert">Dessert Kitchen</option>
                </select>
              </div>
            </>
          )}

          <div style={styles.inputGroup}>
            <label style={styles.label}>Staff Username</label>
            <input type="text" placeholder="e.g. kitchen1" value={username} onChange={(e) => setUsername(e.target.value)} style={styles.input} required />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Password</label>
            <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} style={styles.input} required />
          </div>

          {error && <div style={styles.error}>{error}</div>}
          {success && <div style={styles.success}>{success}</div>}

          <button type="submit" style={styles.button} disabled={loading}>
            {loading ? "Please wait..." : isSignup ? "Register Staff Account" : "Access Kitchen"}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>{isSignup ? "Already have an account?" : "Need to create a staff account?"}</span>
          <button type="button" onClick={() => { setIsSignup(!isSignup); setError(""); setSuccess(""); }} style={styles.toggleBtn}>
            {isSignup ? "Log In" : "Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ... Keep your existing styles object here ...
const styles = {
  page: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FAFAF9", fontFamily: "'Inter', sans-serif", padding: 20 },
  card: { background: "#FFFFFF", border: "1px solid #E7E5E4", borderRadius: 24, padding: "48px 40px", width: "100%", maxWidth: 420, boxShadow: "0 10px 40px rgba(10, 61, 71, 0.05)" },
  header: { textAlign: "center", marginBottom: 32, display: "flex", flexDirection: "column", alignItems: "center" },
  logo: { width: 90, height: 90, borderRadius: "50%", objectFit: "cover", border: "3px solid #E7E5E4", boxShadow: "0 4px 12px rgba(10, 61, 71, 0.08)", marginBottom: 16 },
  brandName: { fontFamily: "'Fredoka', sans-serif", fontSize: 28, fontWeight: 800, color: "#1C1917", letterSpacing: "2px", margin: 0, lineHeight: 1 },
  brandSub: { margin: "8px 0 0", fontSize: 12, color: "#78716C", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" },
  form: { display: "flex", flexDirection: "column", gap: 20 },
  inputGroup: { display: "flex", flexDirection: "column", gap: 8 },
  label: { fontSize: 13, fontWeight: 700, color: "#1C1917" },
  input: { padding: "14px 16px", background: "#FAFAF9", border: "1px solid #D6D3D1", borderRadius: 12, color: "#1C1917", fontSize: 14, outline: "none", fontFamily: "inherit" },
  error: { color: "#DC2626", fontSize: 13, textAlign: "center", background: "#FEF2F2", padding: "10px", borderRadius: 8, border: "1px solid #FECACA" },
  success: { color: "#059669", fontSize: 13, textAlign: "center", background: "#ECFDF5", padding: "10px", borderRadius: 8, border: "1px solid #A7F3D0" },
  button: { padding: "16px", background: "#1C1917", border: "none", borderRadius: 12, color: "#FFFFFF", fontSize: 15, fontWeight: 800, cursor: "pointer", marginTop: 8, fontFamily: "inherit" },
  footer: { marginTop: 24, textAlign: "center", display: "flex", flexDirection: "column", gap: 8 },
  footerText: { fontSize: 13, color: "#78716C" },
  toggleBtn: { background: "none", border: "none", color: "#1C1917", fontSize: 14, fontWeight: 700, cursor: "pointer", textDecoration: "underline", fontFamily: "inherit" },
};