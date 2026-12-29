"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency } from "@/utils/format";
import {
  Sun,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Users,
  Battery,
  Zap,
  Shield,
  Wrench,
  Cable,
  Upload,
} from "lucide-react";
import { ImportManager } from "./ImportManager";

type PanelRow = {
  id: string;
  brand: string;
  model: string;
  wattage: number;
  efficiency: number;
  pricePhp: number;
  sellingPrice: number;
  supplierPrice: number;
  isActive: boolean;
};

type InverterRow = {
  id: string;
  brand: string;
  model: string;
  type: string;
  powerKw: number;
  voltage: number;
  pricePhp: number;
  sellingPrice: number;
  supplierPrice: number;
  isActive: boolean;
};

type BatteryRow = {
  id: string;
  brand: string;
  model: string;
  capacityKwh: number;
  voltage: number;
  chemistry: string;
  pricePhp: number;
  sellingPrice: number;
  supplierPrice: number;
  isActive: boolean;
};

type AccessoryRow = {
  id: string;
  name: string;
  uom: string;
  kitType?: string | null;
  cableType?: string | null;
  sizeGauge?: string | null;
  description?: string;
  specs?: Record<string, unknown>;
  sellingPrice: number;
  supplierPrice: number;
  isActive: boolean;
};

type AdminUser = {
  id: string;
  username: string | null;
  email: string | null;
  name: string | null;
  role: string;
};

export function AdminPortal() {
  const { data: session, status, update } = useSession();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [panels, setPanels] = useState<PanelRow[]>([]);
  const [inverters, setInverters] = useState<InverterRow[]>([]);
  const [batteries, setBatteries] = useState<BatteryRow[]>([]);
  const [kits, setKits] = useState<AccessoryRow[]>([]);
  const [cables, setCables] = useState<AccessoryRow[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);

  const isAdmin = session?.user?.role === "ADMIN";

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [p, i, b, k, c, u] = await Promise.all([
        fetch("/api/v1/admin/panels").then((r) => r.json()),
        fetch("/api/v1/admin/inverters").then((r) => r.json()),
        fetch("/api/v1/admin/batteries").then((r) => r.json()),
        fetch("/api/v1/admin/mounting-kits").then((r) => r.json()),
        fetch("/api/v1/admin/cables").then((r) => r.json()),
        fetch("/api/v1/admin/users").then((r) => r.json()),
      ]);
      if (Array.isArray(p)) setPanels(p);
      if (Array.isArray(i)) setInverters(i);
      if (Array.isArray(b)) setBatteries(b);
      if (Array.isArray(k)) setKits(k);
      if (Array.isArray(c)) setCables(c);
      if (Array.isArray(u)) setUsers(u);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });
    setLoggingIn(false);
    if (res?.error) {
      setLoginError("Invalid username or password");
      return;
    }
    await update();
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-solar" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mesh-gradient px-4">
        <GlassCard className="p-8 w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-solar text-solar-foreground mb-4">
              <Shield className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold">SolarWeb Admin</h1>
            <p className="text-sm text-muted-foreground mt-1">Sign in to manage catalog &amp; users</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {loginError && <p className="text-sm text-destructive">{loginError}</p>}
            <Button type="submit" variant="solar" className="w-full" disabled={loggingIn}>
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
            </Button>
          </form>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mesh-gradient">
      <header className="border-b bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="h-5 w-5 text-solar" />
            <span className="font-semibold">SolarWeb Admin</span>
            <Badge variant="outline" className="text-xs">/adminpage</Badge>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground hidden sm:inline">
              {session.user.name ?? session.user.email}
            </span>
            <Button variant="outline" size="sm" onClick={() => signOut({ callbackUrl: "/adminpage" })}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {loading && (
          <p className="text-sm text-muted-foreground mb-4 flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading catalog…
          </p>
        )}

        <Tabs defaultValue="panels" className="space-y-6">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="panels">Panels ({panels.length})</TabsTrigger>
            <TabsTrigger value="inverters">Inverters ({inverters.length})</TabsTrigger>
            <TabsTrigger value="batteries">Batteries ({batteries.length})</TabsTrigger>
            <TabsTrigger value="kits">Mounting ({kits.length})</TabsTrigger>
            <TabsTrigger value="cables">Cables ({cables.length})</TabsTrigger>
            <TabsTrigger value="users">
              <Users className="h-4 w-4 mr-1" /> Accounts ({users.length})
            </TabsTrigger>
            <TabsTrigger value="import">
              <Upload className="h-4 w-4 mr-1" /> Import
            </TabsTrigger>
            <TabsTrigger value="account">My account</TabsTrigger>
          </TabsList>

          <TabsContent value="panels">
            <ProductSection
              title="Solar Panels"
              icon={Sun}
              rows={panels}
              columns={["brand", "model", "wattage", "efficiency", "sellingPrice", "supplierPrice", "isActive"]}
              onRefresh={loadAll}
              endpoint="/api/v1/admin/panels"
              emptyForm={{ brand: "", model: "", wattage: 550, efficiency: 22.5, sellingPrice: 7500, supplierPrice: 0 }}
              renderRow={(p) => (
                <>
                  <td className="p-3">{p.brand}</td>
                  <td className="p-3">{p.model}</td>
                  <td className="p-3">{p.wattage}W</td>
                  <td className="p-3">{p.efficiency}%</td>
                  <td className="p-3">{formatCurrency(p.sellingPrice ?? p.pricePhp)}</td>
                  <td className="p-3">{formatCurrency(p.supplierPrice ?? 0)}</td>
                  <td className="p-3">
                    <Badge variant={p.isActive ? "savings" : "outline"}>
                      {p.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </>
              )}
            />
          </TabsContent>

          <TabsContent value="inverters">
            <ProductSection
              title="Inverters"
              icon={Zap}
              rows={inverters}
              columns={["brand", "model", "type", "powerKw", "voltage", "sellingPrice", "supplierPrice", "isActive"]}
              onRefresh={loadAll}
              endpoint="/api/v1/admin/inverters"
              emptyForm={{
                brand: "",
                model: "",
                type: "hybrid",
                powerKw: 5,
                voltage: 48,
                sellingPrice: 45000,
                supplierPrice: 0,
              }}
              renderRow={(i) => (
                <>
                  <td className="p-3">{i.brand}</td>
                  <td className="p-3">{i.model}</td>
                  <td className="p-3">{i.type}</td>
                  <td className="p-3">{i.powerKw} kW</td>
                  <td className="p-3">{i.voltage}V</td>
                  <td className="p-3">{formatCurrency(i.sellingPrice ?? i.pricePhp)}</td>
                  <td className="p-3">{formatCurrency(i.supplierPrice ?? 0)}</td>
                  <td className="p-3">
                    <Badge variant={i.isActive ? "savings" : "outline"}>
                      {i.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </>
              )}
            />
          </TabsContent>

          <TabsContent value="batteries">
            <ProductSection
              title="Batteries"
              icon={Battery}
              rows={batteries}
              columns={["brand", "model", "capacityKwh", "voltage", "chemistry", "sellingPrice", "supplierPrice", "isActive"]}
              onRefresh={loadAll}
              endpoint="/api/v1/admin/batteries"
              emptyForm={{
                brand: "",
                model: "",
                capacityKwh: 5,
                voltage: 48,
                chemistry: "LiFePO4",
                sellingPrice: 65000,
                supplierPrice: 0,
              }}
              renderRow={(b) => (
                <>
                  <td className="p-3">{b.brand}</td>
                  <td className="p-3">{b.model}</td>
                  <td className="p-3">{b.capacityKwh} kWh</td>
                  <td className="p-3">{b.voltage}V</td>
                  <td className="p-3">{b.chemistry}</td>
                  <td className="p-3">{formatCurrency(b.sellingPrice ?? b.pricePhp)}</td>
                  <td className="p-3">{formatCurrency(b.supplierPrice ?? 0)}</td>
                  <td className="p-3">
                    <Badge variant={b.isActive ? "savings" : "outline"}>
                      {b.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </>
              )}
            />
          </TabsContent>

          <TabsContent value="kits">
            <ProductSection
              title="Mounting Kits"
              icon={Wrench}
              rows={kits}
              columns={["name", "uom", "sellingPrice", "supplierPrice", "isActive"]}
              onRefresh={loadAll}
              endpoint="/api/v1/admin/mounting-kits"
              emptyForm={{
                name: "",
                uom: "pcs",
                kitType: "accessory",
                description: "",
                specsJson: "{}",
                sellingPrice: 100,
                supplierPrice: 0,
              }}
              renderRow={(k) => (
                <>
                  <td className="p-3">{k.name}</td>
                  <td className="p-3">{k.uom}</td>
                  <td className="p-3">{formatCurrency(k.sellingPrice)}</td>
                  <td className="p-3">{formatCurrency(k.supplierPrice)}</td>
                  <td className="p-3">
                    <Badge variant={k.isActive ? "savings" : "outline"}>
                      {k.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </>
              )}
            />
          </TabsContent>

          <TabsContent value="cables">
            <ProductSection
              title="Cables & Electrical"
              icon={Cable}
              rows={cables}
              columns={["name", "uom", "sellingPrice", "supplierPrice", "isActive"]}
              onRefresh={loadAll}
              endpoint="/api/v1/admin/cables"
              emptyForm={{
                name: "",
                uom: "pcs",
                cableType: "accessory",
                sizeGauge: "",
                description: "",
                specsJson: "{}",
                sellingPrice: 100,
                supplierPrice: 0,
              }}
              renderRow={(k) => (
                <>
                  <td className="p-3">{k.name}</td>
                  <td className="p-3">{k.uom}</td>
                  <td className="p-3">{formatCurrency(k.sellingPrice)}</td>
                  <td className="p-3">{formatCurrency(k.supplierPrice)}</td>
                  <td className="p-3">
                    <Badge variant={k.isActive ? "savings" : "outline"}>
                      {k.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                </>
              )}
            />
          </TabsContent>

          <TabsContent value="users">
            <UserManager users={users} currentUserId={session.user.id} onRefresh={loadAll} />
          </TabsContent>

          <TabsContent value="import">
            <ImportManager onImported={loadAll} />
          </TabsContent>

          <TabsContent value="account">
            <AccountSettings userId={session.user.id} username={users.find((u) => u.id === session.user.id)?.username ?? "admin"} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function columnLabel(key: string) {
  const labels: Record<string, string> = {
    sellingPrice: "Selling Price",
    supplierPrice: "Supplier Price",
    pricePhp: "Selling Price",
    capacityKwh: "Capacity (kWh)",
    powerKw: "Power (kW)",
    isActive: "Status",
  };
  return labels[key] ?? key.replace(/([A-Z])/g, " $1");
}

function ProductSection<T extends { id: string }>({
  title,
  icon: Icon,
  rows,
  columns,
  onRefresh,
  endpoint,
  emptyForm,
  renderRow,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  rows: T[];
  columns: string[];
  onRefresh: () => void;
  endpoint: string;
  emptyForm: Record<string, string | number>;
  renderRow: (row: T) => React.ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const url = editId ? `${endpoint}/${editId}` : endpoint;
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error ?? "Save failed");
        return;
      }
      setAdding(false);
      setEditId(null);
      setForm(emptyForm);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    const res = await fetch(`${endpoint}/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error ?? "Delete failed");
      return;
    }
    onRefresh();
  };

  const startEdit = (row: T) => {
    setEditId(row.id);
    setAdding(true);
    const next: Record<string, string | number> = {};
    for (const key of Object.keys(emptyForm)) {
      if (key === "specsJson") {
        next[key] = JSON.stringify((row as { specs?: unknown }).specs ?? {});
        continue;
      }
      next[key] = (row as Record<string, unknown>)[key] as string | number;
    }
    setForm(next);
  };

  return (
    <GlassCard className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Icon className="h-5 w-5 text-solar" /> {title}
        </h2>
        <Button
          size="sm"
          variant="solar"
          onClick={() => {
            setAdding(true);
            setEditId(null);
            setForm(emptyForm);
          }}
        >
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {adding && (
        <div className="rounded-lg border p-4 space-y-3 bg-background/50">
          <p className="text-sm font-medium">{editId ? "Edit item" : "New item"}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(form).map(([key, val]) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs capitalize">{columnLabel(key)}</Label>
                <Input
                  value={String(val)}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      [key]:
                        typeof val === "number"
                          ? Number(e.target.value) || 0
                          : e.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="solar" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setAdding(false);
                setEditId(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              {columns.map((col) => (
                <th key={col} className="p-3 font-medium">
                  {columnLabel(col)}
                </th>
              ))}
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-0 hover:bg-muted/30">
                {renderRow(row)}
                <td className="p-3 text-right whitespace-nowrap">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(row)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => remove(row.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-6 text-center text-muted-foreground text-sm">No items yet. Click Add to create one.</p>
        )}
      </div>
    </GlassCard>
  );
}

function UserManager({
  users,
  currentUserId,
  onRefresh,
}: {
  users: AdminUser[];
  currentUserId: string;
  onRefresh: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [saving, setSaving] = useState(false);

  const create = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, name: name || username, role }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error ?? "Create failed");
        return;
      }
      setAdding(false);
      setUsername("");
      setPassword("");
      setName("");
      setRole("USER");
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this account?")) return;
    const res = await fetch(`/api/v1/admin/users/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error ?? "Delete failed");
      return;
    }
    onRefresh();
  };

  return (
    <GlassCard className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Users className="h-5 w-5 text-solar" /> User accounts
        </h2>
        <Button size="sm" variant="solar" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Add account
        </Button>
      </div>

      {adding && (
        <div className="rounded-lg border p-4 space-y-3 bg-background/50">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>Username</Label>
              <Input value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Password</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Display name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Role</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={role}
                onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
              >
                <option value="USER">user</option>
                <option value="ADMIN">admin</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="solar" onClick={create} disabled={saving || !username || password.length < 8}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <p className="font-medium">{u.username ?? u.email}</p>
              <p className="text-sm text-muted-foreground">{u.name} · {u.role}</p>
            </div>
            {u.id !== currentUserId && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(u.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function AccountSettings({ userId, username }: { userId: string; username: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const updatePassword = async () => {
    if (newPassword.length < 8) {
      setMessage("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirm) {
      setMessage("Passwords do not match");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(`/api/v1/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword }),
      });
      if (!res.ok) {
        const err = await res.json();
        setMessage(err.error ?? "Update failed");
        return;
      }
      setMessage("Password updated successfully");
      setNewPassword("");
      setConfirm("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassCard className="p-6 space-y-4 max-w-md">
      <h2 className="text-lg font-semibold">My Account</h2>
      <p className="text-sm text-muted-foreground">
        Signed in as <strong>{username}</strong>. Update your admin password below.
      </p>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>New password</Label>
          <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Confirm password</Label>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {message && (
          <p className={`text-sm ${message.includes("success") ? "text-solar" : "text-destructive"}`}>
            {message}
          </p>
        )}
        <Button variant="solar" onClick={updatePassword} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
        </Button>
      </div>
    </GlassCard>
  );
}
