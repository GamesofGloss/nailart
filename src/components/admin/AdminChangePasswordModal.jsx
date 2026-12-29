import React, { useState } from "react";
import { Lock, X, Eye, EyeOff, Check, AlertCircle, RefreshCw } from "lucide-react";
import { changeAdminPassword } from "../../services/api.js";

export const AdminChangePasswordModal = ({ isOpen, onClose, notify }) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!isOpen) return null;

  const handleResetAndClose = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setSuccess("");
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all three password fields.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await changeAdminPassword({
        currentPassword,
        newPassword,
        confirmPassword
      });
      const msg = res.message || "Password updated successfully!";
      setSuccess(msg);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (notify) notify("Admin password updated securely in database!");
      setTimeout(() => {
        handleResetAndClose();
      }, 1200);
    } catch (err) {
      const msg = err.message || "Failed to update password.";
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleResetAndClose}>
      <div
        className="relative w-full max-w-md bg-[#FFF9F5] rounded-3xl border border-pink-200 shadow-2xl overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 border-b border-pink-200 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: "#FCE7F0", color: "#64263C" }}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-[#64263C] leading-tight">
                Change Password
              </h3>
              <p className="text-[11px] text-[#5A5255]">
                Securely hashed & saved in MongoDB
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            className="p-2 rounded-full hover:bg-pink-100 text-[#64263C] transition-colors"
            aria-label="Close Change Password"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div
              className="p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2"
              style={{ backgroundColor: "#FFF1F2", borderColor: "#FDA4AF", color: "#9F1239" }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" style={{ color: "#E11D48" }} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              className="p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2"
              style={{ backgroundColor: "#ECFDF5", borderColor: "#6EE7B7", color: "#065F46" }}
            >
              <Check className="w-4 h-4 shrink-0" style={{ color: "#059669" }} />
              <span>{success}</span>
            </div>
          )}

          {/* 1. Current Password */}
          <div>
            <label className="block text-xs font-bold text-[#242124] uppercase tracking-wider mb-1">
              Current Password *
            </label>
            <div className="relative">
              <input
                type={showCurrent ? "text" : "password"}
                required
                disabled={isSaving}
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-pink-200 text-sm text-[#242124] bg-white focus:outline-none focus:border-[#64263C]"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#64263C]"
                aria-label={showCurrent ? "Hide current password" : "Show current password"}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 2. New Password */}
          <div>
            <label className="block text-xs font-bold text-[#242124] uppercase tracking-wider mb-1">
              New Password *
            </label>
            <div className="relative">
              <input
                type={showNew ? "text" : "password"}
                required
                disabled={isSaving}
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-pink-200 text-sm text-[#242124] bg-white focus:outline-none focus:border-[#64263C]"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#64263C]"
                aria-label={showNew ? "Hide new password" : "Show new password"}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 3. Confirm New Password */}
          <div>
            <label className="block text-xs font-bold text-[#242124] uppercase tracking-wider mb-1">
              Confirm New Password *
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                required
                disabled={isSaving}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-pink-200 text-sm text-[#242124] bg-white focus:outline-none focus:border-[#64263C]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#64263C]"
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleResetAndClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-full border border-pink-200 text-xs font-bold text-[#5A5255] hover:bg-pink-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5"
              style={{
                backgroundColor: "#64263C",
                color: "#FFFFFF",
                opacity: isSaving ? 0.7 : 1
              }}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-[#D6B477]" />
                  <span>Save Password</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminChangePasswordModal;
