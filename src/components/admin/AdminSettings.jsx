import React, { useState } from "react";
import {
  ChevronRight,
  Download,
  FileDown,
  Gem,
  Lock,
  LogOut,
  RefreshCw,
  ShoppingBag,
  Wrench
} from "lucide-react";
import { changeAdminPassword, exportSpinLeadsCsv } from "../../services/api.js";
import { ConfirmSheet, Sheet, SheetHead } from "./AdminUi.jsx";

const downloadBackup = (items) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `games-of-gloss-products-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

const PasswordSheet = ({ notify, onClose }) => {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [isShown, setIsShown] = useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const bind = (name) => ({
    type: isShown ? "text" : "password",
    value: form[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value });
      setError("");
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = form;
    const problem =
      !currentPassword || !newPassword || !confirmPassword
        ? "Fill in all three boxes"
        : newPassword.length < 12
          ? "The new password needs at least 12 characters"
          : newPassword !== confirmPassword
            ? "The new passwords don't match"
            : newPassword === currentPassword
              ? "Choose a password you're not using now"
              : "";
    if (problem) {
      setError(problem);
      return;
    }
    setIsSaving(true);
    try {
      await changeAdminPassword(form);
      onClose();
      notify("Password changed. Other devices were signed out");
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  };

  return (
    <Sheet label="Change password" onClose={onClose}>
      <SheetHead title="Change password" onClose={onClose} />
      <form className="stack" onSubmit={handleSubmit}>
        <label>Current password<input {...bind("currentPassword")} autoComplete="current-password" /></label>
        <label>New password<input {...bind("newPassword")} autoComplete="new-password" placeholder="At least 12 characters" /></label>
        <label>New password again<input {...bind("confirmPassword")} autoComplete="new-password" /></label>
        <label className="check"><input type="checkbox" checked={isShown} onChange={(e) => setIsShown(e.target.checked)} />Show passwords</label>
        <p className="error" aria-live="polite">{error}</p>
        <button className="btn" disabled={isSaving}>{isSaving ? "Saving…" : "Change password"}</button>
      </form>
    </Sheet>
  );
};

export const AdminSettings = ({ catalog, fail, notify, onViewShop, onViewJewellery, onSignOut, onClose }) => {
  const [open, setOpen] = useState(null); // 'password' | 'tools' | 'clear' | 'jewellery'
  const nailCount = catalog.items.nails.length;
  const jewelleryCount = catalog.items.jewellery.length;

  const run = (task, done) => async () => {
    onClose();
    try {
      await task();
      notify(done);
    } catch (err) {
      notify(fail(err), undefined, "error");
    }
  };

  const finish = (task, done) => async () => {
    await task();
    onClose();
    notify(done);
  };

  if (open === "password") return <PasswordSheet notify={notify} onClose={onClose} />;

  if (open === "clear") {
    return (
      <ConfirmSheet
        title="Clear all nail sets?"
        text={`This deletes all ${nailCount} nail sets from your shop and can't be undone. Download a product backup first.`}
        word="DELETE"
        action="Clear all nail sets"
        onConfirm={finish(catalog.clearNails, "All nail sets cleared")}
        onClose={() => setOpen("tools")}
      />
    );
  }

  if (open === "jewellery") {
    return (
      <ConfirmSheet
        title="Restore default jewellery?"
        text={`This deletes your ${jewelleryCount} jewellery pieces and puts the sample collection back. It can't be undone.`}
        word="RESTORE"
        action="Restore defaults"
        onConfirm={finish(catalog.resetJewellery, "Default jewellery restored")}
        onClose={() => setOpen("tools")}
      />
    );
  }

  if (open === "tools") {
    return (
      <Sheet label="Reset tools" onClose={onClose}>
        <SheetHead title="Reset tools" onClose={onClose} />
        <p>These change your real shop, so they're kept away from everyday buttons.</p>
        <div className="actions">
          <button type="button" className="btn soft" onClick={run(catalog.addSampleNail, "Sample nail set is in your shop")}>Add the sample nail set</button>
          <button type="button" className="btn soft is-danger" onClick={() => setOpen("jewellery")}>Restore default jewellery</button>
          <button type="button" className="btn soft is-danger" onClick={() => setOpen("clear")}>Clear all nail sets</button>
        </div>
      </Sheet>
    );
  }

  const groups = [
    ["Your shop", [
      [ShoppingBag, "View nail shop", "See it as a customer", onViewShop],
      [Gem, "View jewellery shop", "See it as a customer", onViewJewellery]
    ]],
    ["Your data", [
      [RefreshCw, "Refresh products", "Load the newest from the database", run(catalog.reload, "Products are up to date")],
      [Download, "Download spin list", "Opens in Excel or Sheets", run(exportSpinLeadsCsv, "Spin list downloaded")],
      [FileDown, "Download product backup", `All ${nailCount + jewelleryCount} products in one file`, run(async () => downloadBackup(catalog.items), "Backup downloaded")]
    ]],
    ["Your account", [
      [Lock, "Change password", "For this admin login", () => setOpen("password")],
      [Wrench, "Reset tools", "Samples, restore and clear", () => setOpen("tools")],
      [LogOut, "Sign out", "Goes back to the shop", onSignOut]
    ]]
  ];

  return (
    <Sheet label="Settings" className="settings" onClose={onClose}>
      <SheetHead title="Settings" onClose={onClose} />
      {groups.map(([title, rows]) => (
        <section key={title} className="menu">
          <h3>{title}</h3>
          <div>
            {rows.map(([Icon, text, hint, onClick]) => (
              <button key={text} type="button" onClick={onClick}>
                <i><Icon /></i><span><b>{text}</b><small>{hint}</small></span><ChevronRight />
              </button>
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  );
};
