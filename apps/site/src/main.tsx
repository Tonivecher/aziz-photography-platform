import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import AdminApp from "./AdminApp";
import { LegalPage } from "./LegalPage";
import "./styles.css";

const isAdmin = window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/");
const legalKind = window.location.pathname === "/privacy" ? "privacy" : window.location.pathname === "/terms" ? "terms" : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>{isAdmin ? <AdminApp /> : legalKind ? <LegalPage kind={legalKind} /> : <App />}</StrictMode>,
);
