import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./MenuSection.css";

// Images
import sizz from "../images/sizzling.jpg";
import shrimp from "../images/shrimptempura.jpg";
import sweet from "../images/sweet.jpg";
import butter from "../images/shrimpbutter.jpg";
import cala from "../images/calamares.jpg";
import aba from "../images/abalone.jpg";
import sea from "../images/seafoodboil.jpg";
import food from "../images/tray.jpg";
import pork from "../images/humba.jpg";
import steak from "../images/beefsteak.jpg";
import broccoli from "../images/beefwithbroccoli.jpg";
import breaded from "../images/breadedchicken.jpg";
import buttered from "../images/butteredchicken.jpg";
import beef from "../images/caldereta.jpg";
import chili from "../images/chiliwings.jpg";
import meat from "../images/meattray.jpg";

const SEAFOOD_MENU = [
  { id: "s1", image: sizz, name: "Sizzling Seafood Mix", desc: "Fresh squid, shrimp, and fish served on a hot plate.", price: 350 },
  { id: "s2", image: shrimp, name: "Shrimp Tempura", desc: "Fresh shrimp tempura coated with spices.", price: 320 },
  { id: "s3", image: sweet, name: "Fish Fillet Sweet and Sour", desc: "Seafood dish with a sweet and tangy sauce.", price: 280 },
  { id: "s4", image: butter, name: "Garlic Butter Shrimp", desc: "Shrimp sauteed in a rich garlic butter sauce.", price: 380 },
  { id: "s5", image: cala, name: "Calamares", desc: "Fresh calamari served with a tangy dipping sauce.", price: 250 },
  { id: "s6", image: aba, name: "Grilled Clams", desc: "Fresh grilled clams with a light, buttery sauce.", price: 300 },
  { id: "s7", image: sea, name: "Seafood Boil in Cajun Sauce", desc: "A hearty seafood boil with shrimp, crab, and fish.", price: 550 },
  { id: "s8", image: food, name: "Pukot's Seafood Tray", desc: "A generous platter of our best seafood dishes.", price: 1200 },
];

const MEAT_MENU = [
  { id: "m1", image: pork, name: "Pork Humba", desc: "Tender pork belly with a rich, savory sauce.", price: 280 },
  { id: "m2", image: steak, name: "Beef Steak", desc: "Tender beef steak with a rich, savory sauce.", price: 350 },
  { id: "m3", image: broccoli, name: "Beef with Broccoli", desc: "Tender beef with fresh broccoli in a savory sauce.", price: 320 },
  { id: "m4", image: breaded, name: "Breaded Chicken", desc: "Crispy breaded chicken with a tangy dipping sauce.", price: 250 },
  { id: "m5", image: buttered, name: "Buttered Chicken", desc: "Crispy buttered chicken with a rich savory glaze.", price: 260 },
  { id: "m6", image: beef, name: "Beef Caldereta", desc: "Tender beef in a rich, savory tomato-based sauce.", price: 340 },
  { id: "m7", image: chili, name: "Hot Chili Wings", desc: "Crispy chicken wings with a spicy chili sauce.", price: 240 },
  { id: "m8", image: meat, name: "Pukot's Meat Tray", desc: "A generous tray of our best meat dishes.", price: 1100 },
];

export default function MenuSection() {
  const navigate = useNavigate();
  const [selectedImage, setSelectedImage] = useState(null);
  const [cart, setCart] = useState({});
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const user = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (user) setIsLoggedIn(true);
  }, []);

  const addToCart = (item) => {
    setCart(prev => ({
      ...prev,
      [item.id]: { ...item, qty: prev[item.id] ? prev[item.id].qty + 1 : 1 }
    }));
  };

  const removeFromCart = (id, removeAll = false) => {
    setCart(prev => {
      const ex = prev[id];
      if (!ex) return prev;
      if (removeAll || ex.qty <= 1) {
        const n = { ...prev }; delete n[id]; return n;
      }
      return { ...prev, [id]: { ...ex, qty: ex.qty - 1 } };
    });
  };

  const cartArray = Object.values(cart);
  const cartCount = cartArray.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cartArray.reduce((s, i) => s + i.qty * i.price, 0);

  const handleCheckout = () => {
    if (cartCount === 0) return;
    
    if (!isLoggedIn) {
      alert("Please sign in first to place an order.");
      navigate("/login");
      return;
    }

    navigate("/customer/menu");
  };

  const formatCurrency = (n) => `₱${Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;

  return (
    <>
      <section className="menu-section">
        <div className="menu-section-header">
          <p className="menu-label">Our Specialties</p>
          <h2 className="menu-title">Pukot's Seafood Delight</h2>
          <p className="menu-subtitle">Freshly prepared seafood favorites</p>
          <div className="menu-title-line" />
        </div>
        <div className="menu-grid">
          {SEAFOOD_MENU.map(item => (
            <MenuCard key={item.id} item={item} cart={cart} onAdd={addToCart} onRemove={removeFromCart} onZoom={setSelectedImage} formatCurrency={formatCurrency} />
          ))}
        </div>
      </section>

      <section className="menu-section menu-section-alt">
        <div className="menu-section-header">
          <p className="menu-label">Also on the Menu</p>
          <h2 className="menu-title menu-title-orange">Pukot's All-Time Meaty Favorites</h2>
          <p className="menu-subtitle">Tasty meat dishes that are always a hit.</p>
          <div className="menu-title-line menu-title-line-orange" />
        </div>
        <div className="menu-grid">
          {MEAT_MENU.map(item => (
            <MenuCard key={item.id} item={item} cart={cart} onAdd={addToCart} onRemove={removeFromCart} onZoom={setSelectedImage} formatCurrency={formatCurrency} />
          ))}
        </div>
      </section>

      {/* Floating Cart Bar */}
      {cartCount > 0 && (
        <div className="floating-cart">
          <div className="floating-cart-info">
            <span className="floating-cart-count">{cartCount} items</span>
            <span className="floating-cart-total">{formatCurrency(cartTotal)}</span>
          </div>
          <button className="floating-cart-btn" onClick={handleCheckout}>
            Checkout
          </button>
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <div className="image-modal" onClick={() => setSelectedImage(null)}>
          <div className="image-modal-inner">
            <img src={selectedImage} alt="Food preview" />
            <p className="image-modal-hint">Click anywhere to close</p>
          </div>
        </div>
      )}
    </>
  );
}

function MenuCard({ item, cart, onAdd, onRemove, onZoom, formatCurrency }) {
  const inCart = cart[item.id];

  return (
    <div className="menu-card">
      <div className="menu-card-img-wrap" onClick={() => onZoom(item.image)}>
        <img src={item.image} alt={item.name} />
        <div className="menu-card-overlay">View</div>
      </div>
      
      <div className="menu-card-body">
        <div className="menu-card-header">
          <h4>{item.name}</h4>
          <span className="menu-card-price">{formatCurrency(item.price)}</span>
        </div>
        <p>{item.desc}</p>
        
        <div className="menu-card-actions">
          {inCart ? (
            <div className="qty-control">
              <button onClick={() => onRemove(item.id)}>−</button>
              <span>{inCart.qty}</span>
              <button onClick={() => onAdd(item)}>+</button>
            </div>
          ) : (
            <button className="add-btn" onClick={() => onAdd(item)}>Add to Order</button>
          )}
        </div>
      </div>
    </div>
  );
}