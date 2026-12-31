"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import type { CustomerProfile } from "@/lib/customer-auth";
import { formatINR, formatTime12h } from "@/lib/format";

interface OrderItemSummary {
  id: number;
  slug: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface CustomerOrderRecord {
  id: number;
  orderCode: string;
  businessDate: string;
  fulfillmentType: "delivery" | "pickup";
  deliveryAddress: string | null;
  scheduledDate: string | null;
  scheduledTime: string | null;
  spicePreference: string | null;
  totalAmount: number;
  status: string;
  createdAt: string;
  totalPlates: number;
  items: OrderItemSummary[];
}

interface OrdersSummary {
  orderCount: number;
  totalPlates: number;
  totalSpent: number;
}

interface CustomerAccountModalProps {
  open: boolean;
  customer: CustomerProfile | null;
  refreshKey: number;
  onClose: () => void;
  onAuthChange: (customer: CustomerProfile | null) => void;
  onReorder: (items: { slug: string; quantity: number }[]) => void;
  onGoToMenu: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  packed: "Packed",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
};

function formatIstDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CustomerAccountModal({
  open,
  customer,
  refreshKey,
  onClose,
  onAuthChange,
  onReorder,
  onGoToMenu,
}: CustomerAccountModalProps) {
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [accountTab, setAccountTab] = useState<"orders" | "profile">("orders");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login form state
  const [loginMobile, setLoginMobile] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form state
  const [regName, setRegName] = useState("");
  const [regMobile, setRegMobile] = useState("");
  const [regPlace, setRegPlace] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regWhatsapp, setRegWhatsapp] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");

  // Profile edit state
  const [profName, setProfName] = useState("");
  const [profPlace, setProfPlace] = useState("");
  const [profEmail, setProfEmail] = useState("");
  const [profWhatsapp, setProfWhatsapp] = useState("");
  const [profAddress, setProfAddress] = useState("");

  // Orders history state
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [summary, setSummary] = useState<OrdersSummary>({
    orderCount: 0,
    totalPlates: 0,
    totalSpent: 0,
  });
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Sync profile form when customer changes
  useEffect(() => {
    if (!customer) return;
    setProfName(customer.name);
    setProfPlace(customer.place ?? "");
    setProfEmail(customer.email ?? "");
    setProfWhatsapp(customer.whatsapp ?? customer.mobile);
    setProfAddress(customer.addresses[0] ?? "");
  }, [customer]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const loadOrders = useCallback(async () => {
    if (!customer) return;
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await fetch("/api/customer/orders", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not load orders.");
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Could not load orders.",
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [customer]);

  useEffect(() => {
    if (open && customer) {
      loadOrders();
    }
  }, [open, customer, refreshKey, loadOrders]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/customer/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: loginMobile.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Login failed.");
      }
      if (data.adminRedirect) {
        onClose();
        window.location.href = data.adminRedirect;
        return;
      }
      onAuthChange(data.customer);
      setAccountTab("orders");
      setLoginPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/customer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          mobile: regMobile.trim(),
          place: regPlace.trim(),
          email: regEmail.trim() || undefined,
          whatsapp: regWhatsapp.trim() || undefined,
          address: regAddress.trim() || undefined,
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not create account.");
      }
      onAuthChange(data.customer);
      setAccountTab("orders");
      setRegPassword("");
      setRegConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    try {
      await fetch("/api/customer/logout", { method: "POST" });
      onAuthChange(null);
      setOrders([]);
      setAuthTab("login");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/customer/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profName.trim(),
          place: profPlace.trim(),
          email: profEmail.trim() || undefined,
          whatsapp: profWhatsapp.trim() || undefined,
          address: profAddress.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not update profile.");
      }
      onAuthChange(data.customer);
      setNotice("Profile updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSubmitting(false);
    }
  };

  const initial = customer?.name?.trim()?.charAt(0).toUpperCase() || "C";

  return (
    <div
      className="customer-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account"
      onClick={onClose}
    >
      <div
        className="customer-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="customer-modal-header">
          {customer ? (
            <div className="customer-head-id">
              <span className="customer-head-avatar">{initial}</span>
              <div>
                <h3>{customer.name}</h3>
                <p>
                  +91 {customer.mobile}
                  {customer.place ? ` · ${customer.place}` : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="customer-head-id">
              <span className="customer-head-avatar">
                <User size={19} aria-hidden="true" />
              </span>
              <div>
                <h3>
                  {authTab === "login" ? "Customer Login" : "Create Account"}
                </h3>
                <p>
                  {authTab === "login"
                    ? "Track your orders & reorder quickly"
                    : "Save your details for faster biriyani orders"}
                </p>
              </div>
            </div>
          )}

          <div className="customer-head-actions">
            {customer ? (
              <button
                type="button"
                className="customer-logout-btn"
                onClick={handleLogout}
                disabled={submitting}
                title="Logout"
              >
                <LogOut size={15} aria-hidden="true" />
                <span>Logout</span>
              </button>
            ) : null}
            <button
              type="button"
              className="customer-close-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="customer-modal-body">
          {!customer ? (
            <>
              <div className="customer-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === "login"}
                  className={authTab === "login" ? "active" : undefined}
                  onClick={() => {
                    setAuthTab("login");
                    setError(null);
                  }}
                >
                  Login (ലോഗിൻ)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === "register"}
                  className={authTab === "register" ? "active" : undefined}
                  onClick={() => {
                    setAuthTab("register");
                    setError(null);
                  }}
                >
                  Create Account
                </button>
              </div>

              <p className="customer-note">
                Login is optional — you can still order as a guest anytime.
              </p>

              {error ? <p className="customer-error">{error}</p> : null}

              {authTab === "login" ? (
                <form className="customer-form" onSubmit={handleLogin}>
                  <label>
                    Mobile Number or Email *
                    <input
                      type="text"
                      autoComplete="username"
                      placeholder="10-digit mobile or email"
                      value={loginMobile}
                      onChange={(e) => setLoginMobile(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Password *
                    <div className="customer-password-wrap">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </label>
                  <button
                    type="submit"
                    className="btn btn-primary customer-submit"
                    disabled={submitting}
                  >
                    {submitting ? "Logging in..." : "Login"}
                  </button>
                </form>
              ) : (
                <form className="customer-form" onSubmit={handleRegister}>
                  <label>
                    Full Name *
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </label>
                  <div className="customer-form-row">
                    <label>
                      Mobile Number *
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        placeholder="10-digit number"
                        value={regMobile}
                        onChange={(e) => setRegMobile(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Place / Locality * (സ്ഥലം)
                      <input
                        type="text"
                        placeholder="e.g. Kaloor, Ernakulam"
                        value={regPlace}
                        onChange={(e) => setRegPlace(e.target.value)}
                        required
                      />
                    </label>
                  </div>
                  <div className="customer-form-row">
                    <label>
                      Email (Optional)
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      WhatsApp (Optional)
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="Same as mobile if blank"
                        value={regWhatsapp}
                        onChange={(e) => setRegWhatsapp(e.target.value)}
                      />
                    </label>
                  </div>
                  <label>
                    Default Delivery Address (Optional)
                    <input
                      type="text"
                      autoComplete="street-address"
                      placeholder="House name, landmark, PIN code"
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                    />
                  </label>
                  <div className="customer-form-row">
                    <label>
                      Password * (min 6 chars)
                      <div className="customer-password-wrap">
                        <input
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          minLength={6}
                          placeholder="Create password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>
                    </label>
                    <label>
                      Confirm Password *
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={6}
                        placeholder="Re-enter password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        required
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary customer-submit"
                    disabled={submitting}
                  >
                    {submitting ? "Creating account..." : "Create Account"}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <div className="customer-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={accountTab === "orders"}
                  className={accountTab === "orders" ? "active" : undefined}
                  onClick={() => {
                    setAccountTab("orders");
                    setError(null);
                    setNotice(null);
                  }}
                >
                  My Orders ({summary.orderCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={accountTab === "profile"}
                  className={accountTab === "profile" ? "active" : undefined}
                  onClick={() => {
                    setAccountTab("profile");
                    setError(null);
                    setNotice(null);
                  }}
                >
                  Profile
                </button>
              </div>

              {accountTab === "orders" ? (
                <div className="orders-tab">
                  <div className="customer-stats">
                    <div className="customer-stat-card">
                      <span>Total Orders</span>
                      <b>{summary.orderCount}</b>
                    </div>
                    <div className="customer-stat-card">
                      <span>Total Plates</span>
                      <b>{summary.totalPlates}</b>
                    </div>
                    <div className="customer-stat-card">
                      <span>Total Spent</span>
                      <b>{formatINR(summary.totalSpent)}</b>
                    </div>
                  </div>

                  <div className="orders-toolbar">
                    <span>Your order history</span>
                    <button
                      type="button"
                      className="orders-refresh-btn"
                      onClick={loadOrders}
                      disabled={ordersLoading}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {ordersError ? (
                    <p className="customer-error">{ordersError}</p>
                  ) : null}

                  {ordersLoading ? (
                    <div className="orders-empty">Loading your orders...</div>
                  ) : orders.length === 0 ? (
                    <div className="orders-empty">
                      <Package size={30} aria-hidden="true" />
                      <b>No orders yet</b>
                      <p>
                        Your biriyani orders will appear here with plate counts,
                        dates, and quick reorder.
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          onClose();
                          onGoToMenu();
                        }}
                      >
                        <ShoppingBag size={15} aria-hidden="true" />
                        <span>Order Biriyani Now</span>
                      </button>
                    </div>
                  ) : (
                    <div className="order-history-list">
                      {orders.map((order) => {
                        const reorderItems = order.items
                          .filter((i): i is OrderItemSummary & { slug: string } =>
                            Boolean(i.slug),
                          )
                          .map((i) => ({ slug: i.slug, quantity: i.quantity }));

                        return (
                          <article
                            key={order.id}
                            className="order-history-card"
                          >
                            <div className="order-card-top">
                              <div>
                                <b className="order-code">{order.orderCode}</b>
                                <span className="order-date">
                                  <Clock size={12} aria-hidden="true" />
                                  {formatIstDateTime(order.createdAt)}
                                </span>
                              </div>
                              <span
                                className={`order-status-pill status-${order.status}`}
                              >
                                {STATUS_LABELS[order.status] ?? order.status}
                              </span>
                            </div>

                            <ul className="order-items-list">
                              {order.items.map((item) => (
                                <li key={item.id}>
                                  <span>
                                    {item.productName}{" "}
                                    <b>× {item.quantity}</b>
                                  </span>
                                  <span>{formatINR(item.lineTotal)}</span>
                                </li>
                              ))}
                            </ul>

                            <div className="order-card-meta">
                              <span className="order-chip">
                                {order.totalPlates}{" "}
                                {order.totalPlates === 1 ? "Plate" : "Plates"}
                              </span>
                              <span className="order-chip">
                                {order.fulfillmentType === "pickup"
                                  ? "Pickup"
                                  : "Home Delivery"}
                              </span>
                              {order.spicePreference ? (
                                <span className="order-chip">
                                  {order.spicePreference}
                                </span>
                              ) : null}
                              {order.scheduledDate ? (
                                <span className="order-chip">
                                  {order.scheduledDate}
                                  {order.scheduledTime
                                    ? ` · ${formatTime12h(order.scheduledTime)}`
                                    : ""}
                                </span>
                              ) : null}
                            </div>

                            {order.deliveryAddress ? (
                              <p className="order-addr">
                                <MapPin size={12} aria-hidden="true" />
                                <span>{order.deliveryAddress}</span>
                              </p>
                            ) : null}

                            <div className="order-card-footer">
                              <strong>
                                Total: {formatINR(order.totalAmount)}
                              </strong>
                              {reorderItems.length > 0 ? (
                                <button
                                  type="button"
                                  className="order-reorder-btn"
                                  onClick={() => {
                                    onReorder(reorderItems);
                                    onClose();
                                  }}
                                >
                                  <RotateCcw size={13} aria-hidden="true" />
                                  <span>Reorder</span>
                                </button>
                              ) : null}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <form className="customer-form" onSubmit={handleProfileSave}>
                  {error ? <p className="customer-error">{error}</p> : null}
                  {notice ? (
                    <p className="customer-success">
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{notice}</span>
                    </p>
                  ) : null}
                  <label>
                    Full Name *
                    <input
                      type="text"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Mobile Number (login ID)
                    <input type="tel" value={customer.mobile} disabled />
                  </label>
                  <label>
                    Place / Locality * (സ്ഥലം)
                    <input
                      type="text"
                      value={profPlace}
                      onChange={(e) => setProfPlace(e.target.value)}
                      required
                    />
                  </label>
                  <div className="customer-form-row">
                    <label>
                      Email (Optional)
                      <input
                        type="email"
                        value={profEmail}
                        onChange={(e) => setProfEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      WhatsApp Number
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={profWhatsapp}
                        onChange={(e) => setProfWhatsapp(e.target.value)}
                      />
                    </label>
                  </div>
                  <label>
                    Default Delivery Address
                    <input
                      type="text"
                      placeholder="House name, landmark, PIN code"
                      value={profAddress}
                      onChange={(e) => setProfAddress(e.target.value)}
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn btn-primary customer-submit"
                    disabled={submitting}
                  >
                    {submitting ? "Saving..." : "Save Profile"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
