import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import ClientsPage from "./pages/ClientsPage";
import InvoicesPage from "./pages/InvoicesPage";
import InvoiceFormPage from "./pages/InvoiceFormPage";
import InvoiceDetailPage from "./pages/InvoiceDetailPage";
import "./index.css";

export default function App() {
  return (
    <BrowserRouter>
      <nav>
        <span className="brand">InvoiceApp</span>
        <Link to="/invoices">Invoices</Link>
        <Link to="/clients">Clients</Link>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<InvoicesPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/invoices/new" element={<InvoiceFormPage />} />
          <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
          <Route path="/clients" element={<ClientsPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
