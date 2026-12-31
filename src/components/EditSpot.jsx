import React from "react";
import { Pencil } from "lucide-react";

// Covers one editable part of the homepage in the admin's editor (styled in HomePreview.css).
// The shop never passes onEdit, so customers don't get it.
export const EditSpot = ({ id, name, label = "Edit", kind = "", onEdit }) =>
  onEdit ? (
    <button type="button" className={`edit-spot ${kind}`} aria-label={`${label}: ${name}`} onClick={() => onEdit(id)}>
      <span><Pencil />{label}</span>
    </button>
  ) : null;
