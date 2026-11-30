import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { companies } from "@/lib/workspace-data";
import {
  ACCESS_FEATURES,
  defaultFeaturesForRole,
  featureLabel,
  featuresCreatorCanAssign,
  FIXED_STAFF_ROLES,
  isFixedStaffRole,
  ROLE_NAMES,
  rolesCreatorCanAssign,
  type RoleType,
} from "@/lib/auth-service";
import {
  approveStaffLogin,
  canManageStaff,
  canProposeStaff,
  createStaffLogin,
  deleteStaffLogin,
  listStaffDocuments,
  listStaffLogins,
  openStaffDocument,
  rejectStaffLogin,
  updateStaffLogin,
  uploadStaffDocument,
  type StaffLogin,
  type StaffStatus,
} from "@/lib/login-admin";
import { useWorkspace } from "./workspace-provider";
import { isDemoAuthEnabled } from "@/lib/security";

function fileBase64(file: File) {
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  });
}

function StaffCard({
  user,
  owner,
  onChanged,
  onError,
  onNotice,
}: {
  user: StaffLogin;
  owner: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const [features, setFeatures] = useState<string[]>(user.features || []);
  const [role, setRole] = useState<RoleType>(
    isFixedStaffRole(user.role) ? user.role : "sales",
  );
  const [status, setStatus] = useState<StaffStatus>(user.status || "Active");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const isPending = user.status === "Pending approval";
  const roleLabel = ROLE_NAMES[role] || user.role;

  useEffect(() => {
    setStatus(user.status || "Active");
    setFeatures(user.features || []);
    setRole(isFixedStaffRole(user.role) ? user.role : "sales");
  }, [user.status, user.features, user.role]);

  useEffect(() => {
    if (!owner || isPending) return;
    listStaffDocuments({ data: { actorRole: "super_admin", userId: user.id } })
      .then((res) => {
        if (res.ok) setFiles(res.files);
      })
      .catch(() => undefined);
  }, [owner, user.id, isPending]);

  const run = async (work: () => Promise<{ ok: boolean; error?: string }>, done: string) => {
    setBusy(true);
    onError("");
    try {
      const res = await work();
      if (!res.ok) {
        onError(res.error || "Could not update this employee.");
        return false;
      }
      if (done) onNotice(done);
      return true;
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Could not update this employee.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="module-item flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="min-w-0 flex-1 text-sm font-bold text-foreground break-words">
          {user.name}
        </h4>
        {owner && !isPending ? (
          <select
            value={status}
            disabled={busy}
            aria-label={`Status for ${user.name}`}
            className={`staff-status-select shrink-0 ${
              status === "Active" ? "is-active" : "is-inactive"
            }`}
            onChange={(e) => {
              const next = e.target.value as StaffStatus;
              const prev = status;
              setStatus(next);
              void run(
                () =>
                  updateStaffLogin({
                    data: { actorRole: "super_admin", userId: user.id, status: next },
                  }),
                `${user.name} is now ${next}.`,
              ).then((ok) => {
                if (ok) onChanged();
                else setStatus(prev);
              });
            }}
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        ) : (
          <span
            className={`status shrink-0 ${
              isPending ? "warning" : status === "Active" ? "success" : ""
            }`}
          >
            {status}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground break-all">{user.email}</p>
      <p className="text-[11px] font-medium text-foreground/80">
        {roleLabel}
        {user.features?.length ? ` · ${featureLabel(user.features)}` : ""}
        {user.phone ? ` · ${user.phone}` : ""}
      </p>
      {isPending && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          Proposed by {user.proposedByName || "Supervisor"}
          {user.proposedByRole ? ` (${user.proposedByRole})` : ""}. Waiting for Super Admin
          approval — login stays locked until approved.
        </p>
      )}

      {owner && isPending && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button
            type="button"
            size="sm"
            disabled={busy}
            className="h-8 text-xs font-semibold"
            onClick={() =>
              void run(
                () => approveStaffLogin({ data: { actorRole: "super_admin", userId: user.id } }),
                `${user.name} approved — they can sign in now.`,
              ).then((ok) => ok && onChanged())
            }
          >
            Approve login
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            className="h-8 text-xs text-destructive"
            onClick={() => {
              if (!window.confirm(`Reject and delete the request for ${user.name}?`)) return;
              void run(
                () => rejectStaffLogin({ data: { actorRole: "super_admin", userId: user.id } }),
                `${user.name} request rejected.`,
              ).then((ok) => ok && onChanged());
            }}
          >
            Reject
          </Button>
        </div>
      )}

      {owner && !isPending && (
        <details className="border-t border-border pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground">
            Manage access
          </summary>
          <div className="mt-3 grid gap-2">
            <label className="drawer-field !gap-1">
              Base role (stays fixed)
              <select
                value={role}
                disabled={busy}
                aria-label={`Base role for ${user.name}`}
                onChange={(e) => setRole(e.target.value as RoleType)}
              >
                {FIXED_STAFF_ROLES.filter((r) => r !== "accounts").map((r) => (
                  <option key={r} value={r}>
                    {ROLE_NAMES[r]}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="grid gap-1.5">
              <legend className="text-xs font-semibold mb-1">
                Permission matrix (does not change role)
              </legend>
              {ACCESS_FEATURES.map((feature) => (
                <label
                  key={feature.id}
                  className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-card/60 px-2.5 py-2 text-xs hover:bg-muted/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 !w-4 !h-4 accent-primary cursor-pointer"
                    checked={features.includes(feature.id)}
                    aria-label={`${feature.name} for ${user.name}`}
                    onChange={(e) =>
                      setFeatures((current) =>
                        e.target.checked
                          ? [...current, feature.id]
                          : current.filter((id) => id !== feature.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block font-semibold text-foreground">{feature.name}</span>
                    <span className="block text-muted-foreground leading-snug">
                      {feature.description}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Button
              type="button"
              size="sm"
              disabled={busy || features.length === 0}
              className="staff-action-btn h-8 w-full text-xs font-semibold"
              onClick={() =>
                void run(
                  () =>
                    updateStaffLogin({
                      data: {
                        actorRole: "super_admin",
                        userId: user.id,
                        role,
                        features,
                      },
                    }),
                  `${user.name} stays ${ROLE_NAMES[role]} with ${featureLabel(features)}.`,
                ).then((ok) => ok && onChanged())
              }
            >
              Save role & features
            </Button>

            <label className="drawer-field !gap-1">
              New password
              <span className="login-password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  minLength={6}
                  placeholder="At least 6 characters"
                  aria-label={`New password for ${user.name}`}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </label>
            <Button
              type="button"
              size="sm"
              disabled={busy || password.length < 6}
              className="staff-action-btn h-8 w-full text-xs font-semibold"
              onClick={() =>
                run(
                  () =>
                    updateStaffLogin({
                      data: { actorRole: "super_admin", userId: user.id, password },
                    }),
                  `Password updated for ${user.name}.`,
                ).then(() => setPassword(""))
              }
            >
              Set password
            </Button>

            <label className="drawer-field !gap-1">
              PDF documents
              <input
                type="file"
                accept="application/pdf,.pdf"
                aria-label={`Upload PDF for ${user.name}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.type && file.type !== "application/pdf") {
                    onError("Only PDF files can be stored.");
                    return;
                  }
                  void run(async () => {
                    const base64 = await fileBase64(file);
                    const res = await uploadStaffDocument({
                      data: {
                        actorRole: "super_admin",
                        userId: user.id,
                        fileName: file.name,
                        base64,
                      },
                    });
                    if (res.ok) setFiles((current) => [...new Set([...current, res.name])]);
                    return res;
                  }, `${file.name} stored.`);
                }}
              />
            </label>
            {files.length > 0 && (
              <ul className="grid gap-1">
                {files.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      className="truncate text-left text-xs font-medium text-primary"
                      onClick={() =>
                        void run(async () => {
                          const res = await openStaffDocument({
                            data: { actorRole: "super_admin", userId: user.id, fileName: name },
                          });
                          if (res.ok) window.open(res.url, "_blank", "noopener");
                          return res;
                        }, "")
                      }
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              className="h-8 text-xs text-destructive"
              onClick={() => {
                if (!window.confirm(`Delete ${user.name}? Their login will stop working.`)) return;
                void run(
                  () => deleteStaffLogin({ data: { actorRole: "super_admin", userId: user.id } }),
                  `${user.name} deleted.`,
                ).then((ok) => ok && onChanged());
              }}
            >
              Delete employee
            </Button>
          </div>
        </details>
      )}
    </div>
  );
}

export function TeamLogins() {
  const { currentUser } = useWorkspace();
  const owner = canManageStaff(currentUser?.role);
  const canPropose = canProposeStaff(currentUser?.role);
  const allowed = featuresCreatorCanAssign(currentUser?.role);
  const assignableRoles = rolesCreatorCanAssign(currentUser?.role);
  const [users, setUsers] = useState<StaffLogin[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<RoleType>(assignableRoles[0] || "sales");
  const [features, setFeatures] = useState<string[]>(() =>
    defaultFeaturesForRole(assignableRoles[0] || "sales").filter((id) =>
      featuresCreatorCanAssign(currentUser?.role).includes(id),
    ),
  );
  const [companyId, setCompanyId] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const pickRole = (next: RoleType) => {
    setRole(next);
    setFeatures(defaultFeaturesForRole(next).filter((id) => allowed.includes(id)));
  };

  const load = () => {
    listStaffLogins()
      .then((res) => {
        if (res.ok) setUsers(res.users);
        else setError(res.error);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load logins.");
      });
  };

  useEffect(() => {
    load();
  }, []);

  if (!canPropose || allowed.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Only the owner or a supervisor can create team login requests.
      </p>
    );
  }

  const pendingUsers = users.filter((u) => u.status === "Pending approval");
  const activeUsers = users.filter((u) => u.status !== "Pending approval");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await createStaffLogin({
        data: {
          creatorRole: currentUser.role,
          creatorName: currentUser.name,
          name,
          email,
          password,
          phone,
          role,
          features,
          companyId,
        },
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setNotice(
          res.pending
            ? `${res.email} (${ROLE_NAMES[role]}) sent to Super Admin for approval. They cannot sign in until approved.`
            : `${res.email} can sign in now as ${ROLE_NAMES[role]}.`,
        );
        setName("");
        setEmail("");
        setPassword("");
        setPhone("");
        pickRole(assignableRoles[0] || "sales");
        load();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create login.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-bold">Team logins</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {owner
            ? "Create Sales, Logistics / Driver, or Supervisor logins, then tweak permissions. Active Logistics / Driver accounts appear in Order Desk assign so trips go to that login."
            : "Propose Sales, Logistics / Driver, or Supervisor. Super Admin must approve before they can sign in."}
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <label className="drawer-field">
          Full name
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Suresh Driver"
          />
        </label>
        <label className="drawer-field">
          Email
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="suresh.driver@avighna.com"
          />
        </label>
        <label className="drawer-field">
          Password
          <input
            required
            minLength={6}
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
        </label>
        <label className="drawer-field">
          Phone
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98450 33445"
          />
        </label>
        <label className="drawer-field sm:col-span-2">
          Base role
          <select
            required
            value={role}
            onChange={(e) => pickRole(e.target.value as RoleType)}
          >
            {assignableRoles.map((r) => (
              <option key={r} value={r}>
                {ROLE_NAMES[r]}
                {r === "logistics" ? " — trips, POD, driver app" : ""}
              </option>
            ))}
          </select>
          {role === "logistics" ? (
            <span className="text-[11px] text-muted-foreground">
              After creating this login, open Administration → Vehicles and assign the driver, or
              allot them when dispatching an order.
            </span>
          ) : null}
        </label>
        <fieldset className="sm:col-span-2 grid gap-2 sm:grid-cols-2">
          <legend className="text-xs font-semibold mb-1">
            Permission matrix (optional extras — role stays {ROLE_NAMES[role]})
          </legend>
          {ACCESS_FEATURES.filter((feature) => allowed.includes(feature.id)).map((feature) => (
            <label
              key={feature.id}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-2.5 text-xs hover:bg-muted/40 cursor-pointer"
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 !w-4 !h-4 accent-primary cursor-pointer"
                checked={features.includes(feature.id)}
                onChange={(e) =>
                  setFeatures((current) =>
                    e.target.checked
                      ? [...current, feature.id]
                      : current.filter((id) => id !== feature.id),
                  )
                }
              />
              <span className="min-w-0 flex-1 text-left">
                <span className="block font-semibold text-foreground">{feature.name}</span>
                <span className="block text-muted-foreground leading-snug">
                  {feature.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="drawer-field">
          Company
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="all">All companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <Button
            type="submit"
            disabled={saving || features.length === 0}
            className="h-9 text-xs font-semibold"
          >
            {saving
              ? owner
                ? "Creating..."
                : "Submitting..."
              : owner
                ? "Create login ID"
                : "Submit for Super Admin approval"}
          </Button>
        </div>
      </form>

      {error && <p className="text-xs text-destructive">{error}</p>}
      {notice && <p className="text-xs text-success">{notice}</p>}

      {pendingUsers.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground">
              {owner ? "Awaiting your approval" : "Pending Super Admin approval"}
            </h4>
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {pendingUsers.length} request{pendingUsers.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="module-grid">
            {pendingUsers.map((user) => (
              <StaffCard
                key={user.id}
                user={user}
                owner={owner}
                onChanged={load}
                onError={setError}
                onNotice={setNotice}
              />
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {owner || activeUsers.length > 0 ? (
          <h4 className="text-sm font-bold text-foreground">
            {owner ? "Active & inactive logins" : "Team logins (view)"}
          </h4>
        ) : null}
        <div className="module-grid">
          {activeUsers.map((user) => (
            <StaffCard
              key={user.id}
              user={user}
              owner={owner}
              onChanged={load}
              onError={setError}
              onNotice={setNotice}
            />
          ))}
        </div>
        {activeUsers.length === 0 && pendingUsers.length === 0 && (
          <p className="text-xs text-muted-foreground">No extra logins yet.</p>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        On Logistics → Order Desk, select this login when assigning a trip — it then appears on their Overview and My deliveries.
        {isDemoAuthEnabled()
          ? " Demo local logins are enabled in this environment only."
          : " Use Supabase Auth logins created above."}
      </p>
    </div>
  );
}
