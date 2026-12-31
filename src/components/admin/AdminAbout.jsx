import React, { useCallback, useState } from "react";
import { CircleHelp, Flag, Heart, Image, Layers, PackageOpen, Plus, Quote, Sparkles, Type } from "lucide-react";
import { DEFAULT_ABOUT, aboutFaqs, aboutText } from "../../data/aboutContent.js";
import { updateSiteSettings } from "../../services/api.js";
import { PhotoPicker, Photo, itemId } from "./AdminUi.jsx";
import { EditSheet, EditorHead, SitePreview, TextField, thisDevice } from "./SiteEditor.jsx";

const promise = (n) => ({
  title: `Promise card ${n}`,
  photo: `promise${n}Photo`,
  fields: [[`promise${n}Title`, "Title", 60], [`promise${n}Text`, "Text", 300], [`promise${n}Tag`, "Small gold line", 40]]
});

// Each part of the page: its fields are [key, label, longest it can be] and photo is a key too. The server checks the same lengths.
const SHEETS = {
  open: {
    title: "Opening words",
    fields: [["open1", "First line", 40], ["open2", "Second line (italic)", 40], ["open3", "Last word (handwritten)", 20], ["welcome", "Welcome", 500]]
  },
  openPhoto: { title: "Opening photo", hint: "On the page, this starts inside a nail and grows to fill the screen.", photo: "openPhoto", fields: [] },
  born: { title: "Words on the photo", fields: [["bornTitle", "Title", 80], ["bornText", "Text", 300]] },
  belief: { title: "What you believe", fields: [["belief", "Text", 300]] },
  made: { title: "Made by hand", photo: "madePhoto", fields: [["made1", "First paragraph", 400], ["made2", "Second paragraph", 400]] },
  promise: { title: "Promise title", fields: [["promiseTitle", "Title", 40], ["promiseScript", "Last word (handwritten)", 20]] },
  promise1: promise(1),
  promise2: promise(2),
  promise3: promise(3),
  layers: {
    title: "What goes into every nail",
    hint: "Customers rely on these, so only say what's true of your nails.",
    fields: [["layersTitle", "Title", 60], ...[1, 2, 3].flatMap((n) => [[`layer${n}Title`, `Layer ${n}`, 60], [`layer${n}Text`, `About layer ${n}`, 300]])]
  },
  box: {
    title: "What's in the box",
    hint: "This shows on the homepage too.",
    fields: [
      ["boxTitle", "Title", 60],
      ["boxIntro", "Line below it", 200],
      ...["Nails", "Tabs", "Glue", "Buffer", "Filer", "Cuticle pusher"].flatMap((name, i) => [[`box${i + 1}Title`, `${name}: name`, 40], [`box${i + 1}Text`, `${name}: what it's for`, 100]]),
      ["boxNote", "Line at the end", 200]
    ]
  },
  note: { title: "Love note", fields: [["noteText", "Note", 200], ["noteEm", "Second line (italic)", 200], ["noteLove", "Handwritten line", 30], ["noteSigned", "Signed by", 60]] },
  faqs: { title: "Questions title", fields: [["faqTitle", "Title", 60], ["faqIntro", "Line below it", 200]] },
  end: { title: "Last line", fields: [["endTitle", "Text", 60], ["endScript", "Last word (handwritten)", 20]] }
};

const SECTIONS = [
  ["open", "Opening", Type],
  ["openPhoto", "Opening photo", Image],
  ["born", "Words on photo", Type],
  ["belief", "Belief", Quote],
  ["made", "Made by hand", Image],
  ["promise", "Promise title", Sparkles],
  ["promise1", "Promise 1", Sparkles],
  ["promise2", "Promise 2", Sparkles],
  ["promise3", "Promise 3", Sparkles],
  ["layers", "What nails are made of", Layers],
  ["box", "What's in the box", PackageOpen],
  ["note", "Love note", Heart],
  ["faqs", "Questions title", CircleHelp],
  ["faq-new", "Add a question", Plus],
  ["end", "Last line", Flag]
];

export const AdminAbout = ({ nails, siteSettings, onUpdateSiteSettings, notify, onViewAbout, onPage, startAt = null }) => {
  const [editing, setEditing] = useState(startAt); // an id from SHEETS, or faq-<id>
  const [draft, setDraft] = useState(null); // unsaved changes, shown in the preview only
  const [device, setDevice] = useState(thisDevice);
  const savedText = siteSettings?.aboutText || {};
  const text = aboutText(siteSettings);
  const faqs = aboutFaqs(siteSettings);
  const suggestions = nails
    .filter((item) => item.image)
    .map((item) => ({ id: itemId(item), name: item.name, image: item.image }))
    .filter((photo, i, list) => list.findIndex((other) => other.image === photo.image) === i);

  const sheet = SHEETS[editing];
  const isNewFaq = editing === "faq-new";
  const faq = isNewFaq ? { id: "new", question: "", answer: "" } : faqs.find((item) => `faq-${item.id}` === editing);
  const places = faqs.length + (isNewFaq ? 1 : 0);

  const withFaq = ({ place, ...values }) => {
    const list = faqs.filter((item) => item.id !== values.id);
    list.splice(place, 0, values);
    return list;
  };

  const shown = { ...siteSettings };
  if (draft && sheet) shown.aboutText = { ...savedText, ...draft };
  if (draft && faq) shown.faqs = withFaq(draft);

  const open = useCallback((id) => setEditing(id), []);
  const close = () => {
    setEditing(null);
    setDraft(null);
  };

  const save = async (settings) => onUpdateSiteSettings(await updateSiteSettings(settings));
  const saveAndClose = async (message, settings, before) => {
    await save(settings);
    close();
    notify(message, () => save(before));
  };

  // Blank tells the server to go back to the original
  const saveText = (form) => {
    const before = Object.fromEntries(Object.keys(form).map((key) => [key, savedText[key] || ""]));
    const changed = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim() === DEFAULT_ABOUT[key] ? "" : value]));
    return saveAndClose("About page updated", { aboutText: changed }, { aboutText: before });
  };
  const saveFaqs = (message, list) => saveAndClose(message, { faqs: list }, { faqs: siteSettings?.faqs || null });

  const keys = sheet ? [...sheet.fields.map(([key]) => key), ...(sheet.photo ? [sheet.photo] : [])] : [];
  const pick = (from) => Object.fromEntries(keys.map((key) => [key, from[key]]));
  const sheetProps = { saveLabel: "Update About page", deleteLabel: "Delete question", onDraft: setDraft, onClose: close };

  return (
    <div className={`home-editor ${editing ? "is-editing" : ""}`}>
      <EditorHead page="about" onPage={onPage} device={device} onDevice={setDevice} onView={onViewAbout} />

      <div className="strip photo-strip" role="group" aria-label="Parts of the About page">
        {SECTIONS.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => open(id)}>
            {SHEETS[id]?.photo ? <Photo src={text[SHEETS[id].photo]} /> : <i><Icon /></i>}
            {label}
          </button>
        ))}
      </div>

      <SitePreview page="about" device={device} settings={shown} showSpot={editing} onEdit={open} />

      {sheet && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title={sheet.title}
          start={pick(text)}
          onSave={saveText}
          onReset={keys.some((key) => savedText[key]) ? () => saveText(pick(DEFAULT_ABOUT)) : null}
        >
          {(form, change, setIsUploading) => (
            <>
              {sheet.hint && <p className="quiet">{sheet.hint}</p>}
              {sheet.fields.map(([key, label, maxLength]) => (
                <TextField
                  key={key}
                  label={label}
                  value={form[key]}
                  maxLength={maxLength}
                  isLong={maxLength > 100}
                  placeholder={DEFAULT_ABOUT[key]}
                  onChange={(value) => change({ [key]: value })}
                />
              ))}
              {sheet.photo && (
                <PhotoPicker
                  value={form[sheet.photo]}
                  suggestions={suggestions}
                  onBusyChange={setIsUploading}
                  onPick={({ image }) => change({ [sheet.photo]: image })}
                />
              )}
              {sheet.fields.length > 0 && <p className="quiet">Leave a box empty to use the original words.</p>}
            </>
          )}
        </EditSheet>
      )}

      {faq && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title={isNewFaq ? "Add a question" : "Edit question"}
          start={{ ...faq, place: isNewFaq ? faqs.length : faqs.indexOf(faq) }}
          check={(form) => (!form.question.trim() ? "Add the question" : !form.answer.trim() ? "Add the answer" : "")}
          onSave={(form) =>
            saveFaqs(isNewFaq ? "Question added" : "Question updated", withFaq(isNewFaq ? { ...form, id: Date.now().toString(36) } : form))
          }
          onDelete={isNewFaq ? null : () => saveFaqs("Question deleted", faqs.filter((item) => item.id !== faq.id))}
        >
          {(form, change) => (
            <>
              <TextField label="Question" value={form.question} maxLength={160} isLong onChange={(question) => change({ question })} />
              <TextField label="Answer" value={form.answer} maxLength={1500} isLong onChange={(answer) => change({ answer })} />
              <p className="quiet">Start a line with "- " to show it as a small label.</p>
              {places > 1 && (
                <label>
                  Place in the list
                  <select value={form.place} onChange={(e) => change({ place: Number(e.target.value) })}>
                    {Array.from({ length: places }, (_, i) => <option key={i} value={i}>{i === 0 ? "1 (shown first)" : i + 1}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
        </EditSheet>
      )}
    </div>
  );
};
