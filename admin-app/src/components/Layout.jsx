import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/movies", label: "Movies" },
  { to: "/series", label: "Series" },
  { to: "/episodes", label: "Episodes" },
  { to: "/cast", label: "Cast" },
  { to: "/genres", label: "Genres" },
  { to: "/magnets", label: "Magnets" },
  { to: "/users", label: "Users" },
];

export default function Layout() {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <nav
        style={{
          width: 220,
          background: "#1a1a2e",
          padding: "20px 0",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <h2 style={{ color: "#e94560", textAlign: "center", margin: "0 0 30px" }}>
          BitFlix Admin
        </h2>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            style={({ isActive }) => ({
              padding: "12px 24px",
              color: isActive ? "#e94560" : "#ccc",
              textDecoration: "none",
              background: isActive ? "rgba(233,69,96,0.1)" : "transparent",
              borderLeft: isActive ? "3px solid #e94560" : "3px solid transparent",
              fontSize: 14,
            })}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main style={{ flex: 1, padding: 30, background: "#16213e", color: "#eee" }}>
        <Outlet />
      </main>
    </div>
  );
}
