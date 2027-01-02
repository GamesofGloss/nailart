import React, { useRef, useState } from "react";
import { ArrowLeft, Camera, Check, Link2, Plus, Star, Trash2, X } from "lucide-react";
import { ART_LEVELS, COLORS, LOOKS, OCCASIONS, guessTags } from "../../utils/quizMatch.js";
import { allSets, autoCardLine, cardLineOf, isSameSet, matchOptions, readySets, splitLine } from "../../../server/utils/readyMade.js";
import { CardLine } from "../CardLine.jsx";
import { NailShapeIcon } from "../NailShapeIcon.jsx";
import {
  Photo,
  Segments,
  Sheet,
  SheetHead,
  Switch,
  discountText,
  hasUnusedLink,
  isLive,
  isPhotoLink,
  itemId,
  onlyDigits,
  rupees,
  uploadPhotos
} from "./AdminUi.jsx";
import {
  BADGE_IDEAS,
  COLLECTIONS,
  JEWELLERY_TYPES,
  LINE_IDEAS,
  NAIL_OPTIONS,
  NEW_PRODUCT,
  shortenDescription
} from "./productFields.js";

const startingValues = (kind, item) => {
  if (!item) return NEW_PRODUCT[kind];
  const longDescription = item.longDescription || "";
  const autoShort = [shortenDescription(longDescription), `${longDescription.slice(0, 90)}...`, `${longDescription.slice(0, 85)}...`];
  return {
    ...NEW_PRODUCT[kind],
    ...item,
    ...(kind === "nails" && { readySets: readySets(item) }),
    longDescription,
    // An automatic short line stays empty here, so it follows the description when that changes
    shortDescription: autoShort.includes(item.shortDescription) ? "" : item.shortDescription || "",
    badge: item.badge || "",
    originalPrice: item.originalPrice || "",
    image: item.image || item.gallery?.[0] || "",
    gallery: item.gallery?.length ? item.gallery : [item.image].filter(Boolean)
  };
};

const shortName = (value) => value.split(" / ")[0];

const Photos = ({ gallery, cover, isUploading, error, onUpload, onLink, onCover, onRemove }) => {
  const [selected, setSelected] = useState(() => Math.max(0, gallery.indexOf(cover)));
  const [link, setLink] = useState(null); // null while the link box is closed
  const [linkError, setLinkError] = useState("");
  const index = Math.min(selected, Math.max(0, gallery.length - 1));
  const photo = gallery[index];

  const handleFiles = async (e) => {
    const input = e.target;
    if (!input.files.length) return;
    const added = await onUpload(input.files);
    if (added) setSelected(gallery.length);
    input.value = "";
  };

  const addLink = () => {
    if (!isPhotoLink(link.trim())) {
      setLinkError("Paste a full link that starts with https://");
      return;
    }
    onLink(link.trim());
    setSelected(gallery.length);
    setLink(null);
  };

  const input = <input type="file" accept="image/*" multiple disabled={isUploading} onChange={handleFiles} aria-label="Add photos" />;

  return (
    <div className="photos" id="edit-photos">
      {photo ? (
        <div className="cover">
          <Photo src={photo} alt={`Photo ${index + 1}`} />
          <span className="tag">{photo === cover ? "Cover photo" : `Photo ${index + 1} of ${gallery.length}`}</span>
        </div>
      ) : (
        <label className="cover add-photo">
          <Camera />
          <b>{isUploading ? "Uploading…" : "Add photos"}</b>
          <small>Take one or choose several</small>
          {input}
        </label>
      )}
      {photo && (
        <div className="thumbs">
          {gallery.map((url, i) => (
            <button key={`${url}-${i}`} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === index} onClick={() => setSelected(i)}>
              <Photo src={url} />
              {url === cover && <Star />}
            </button>
          ))}
          <label className="add-photo">
            <Plus />
            {isUploading ? "Wait…" : "Add"}
            {input}
          </label>
        </div>
      )}
      <div className="photo-actions">
        {photo && photo !== cover && (
          <button type="button" className="btn soft small" onClick={() => onCover(photo)}><Star />Make cover</button>
        )}
        {photo && (
          <button type="button" className="btn soft small" onClick={() => { onRemove(index); setSelected(0); }}><Trash2 />Remove</button>
        )}
        {link === null && (
          <button type="button" className="btn soft small" onClick={() => { setLink(""); setLinkError(""); }}><Link2 />Paste link</button>
        )}
      </div>
      {link !== null && (
        <div className="link-box">
          <label>
            Photo link
            <span className="with-button">
              <input
                type="url"
                autoFocus
                value={link}
                placeholder="https://"
                onChange={(e) => { setLink(e.target.value); setLinkError(""); }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  addLink();
                }}
              />
              <button type="button" className="btn soft" onClick={addLink}>Add</button>
            </span>
          </label>
          <p className="error" aria-live="polite">{linkError}</p>
        </div>
      )}
      <p className="error" aria-live="polite">{error}</p>
    </div>
  );
};

const OptionTiles = ({ option, form, onChange }) => {
  const [message, setMessage] = useState("");
  const offered = form[option.list];
  const first = form[option.first];

  const toggle = (value) => {
    if (offered.includes(value) && offered.length === 1) {
      setMessage(`Keep at least one ${option.one} on`);
      return;
    }
    setMessage("");
    const next = option.values.filter((v) => (v === value ? !offered.includes(v) : offered.includes(v)));
    onChange({ [option.list]: next, [option.first]: next.includes(first) ? first : next[0] });
  };

  return (
    <div className="options">
      <div className="options-head">
        <h3>{option.title}</h3>
        <small>Picked first: {shortName(first)}</small>
      </div>
      <div className={`tiles ${option.list}`}>
        {option.values.map((value) => {
          const isOn = offered.includes(value);
          return (
            <div key={value} className={`tile${isOn ? " is-on" : ""}`}>
              <button type="button" aria-pressed={isOn} onClick={() => toggle(value)}>
                {option.one === "shape" && <NailShapeIcon shape={value} className="nail" />}
                {shortName(value)}
              </button>
              {isOn ? (
                <button type="button" className="first" aria-pressed={value === first} onClick={() => onChange({ [option.first]: value })}>
                  {value === first ? "Default" : "Set default"}
                </button>
              ) : (
                <span className="first">Off</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="error" aria-live="polite">{message}</p>
    </div>
  );
};

const withoutCustom = (option) => ({ ...option, values: option.values.filter((value) => value !== "Custom") });

/** Every mix of what's ticked above. She turns off the ones she doesn't have. */
const SetsInStock = ({ form, onChange }) => {
  const [message, setMessage] = useState("");
  const rows = form.availableShapes.flatMap((shape) => form.availableLengths.map((length) => ({ shape, length })));
  const has = (set) => form.readySets.some((other) => isSameSet(other, set));

  const toggle = (set) => {
    const next = allSets(form).filter((other) => has(other) !== isSameSet(other, set));
    setMessage(next.length ? "" : "Keep at least one on");
    if (next.length) onChange({ readySets: next });
  };

  return (
    <div className="sets">
      <h3>Which of these do you have?</h3>
      <p className="quiet">Tap a size to turn off any you haven't made. Customers can only order the ones with a tick.</p>
      <ul>
        {rows.map(({ shape, length }) => (
          <li key={`${shape} ${length}`}>
            <b>{shortName(shape)}, {length.toLowerCase()}</b>
            <span>
              {form.availableSizes.map((size) => {
                const set = { shape, length, size };
                return (
                  <button key={size} type="button" aria-pressed={has(set)} aria-label={`${shortName(shape)}, ${length}, size ${size}`} onClick={() => toggle(set)}>
                    {has(set) ? <Check /> : <X />}{size}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="error" aria-live="polite">{message}</p>
    </div>
  );
};

const OPTION_KEYS = [...NAIL_OPTIONS.flatMap(({ list, first }) => [list, first]), "readySets"];

const NailOptions = ({ form, onChange }) => {
  const isReady = form.readySets.length > 0;
  const other = useRef(null); // the choices on the other side of the switch, so going back and forth loses nothing

  const switchTo = (next) => {
    if ((next === "ready") === isReady) return;
    const back = other.current;
    other.current = Object.fromEntries(OPTION_KEYS.map((key) => [key, form[key]]));
    if (back) {
      onChange(back);
    } else if (isReady) {
      onChange({ readySets: [], ...Object.fromEntries(NAIL_OPTIONS.map(({ list, values }) => [list, values])) });
    } else {
      const set = { shape: form.shape, length: form.defaultLength, size: form.defaultSize === "Custom" ? "M" : form.defaultSize };
      onChange(matchOptions({ ...set, defaultLength: set.length, defaultSize: set.size, readySets: [set] }));
    }
  };

  // A newly ticked value comes with all its mixes on; ones she turned off stay off
  const changeReady = (values) => {
    const next = { ...form, ...values };
    const before = allSets(form);
    const sets = allSets(next).filter((set) => !before.some((old) => isSameSet(old, set)) || form.readySets.some((old) => isSameSet(old, set)));
    onChange({ ...values, readySets: sets.length ? sets : allSets(next) });
  };

  return (
    <section id="edit-options">
      <h2>Shapes and sizes</h2>
      <Segments label="How this set is sold" value={isReady ? "ready" : "choose"} options={[["choose", "Made to order"], ["ready", "Pre-made"]]} onChange={switchTo} />
      <p className="quiet">
        {isReady
          ? "For sets you've already made. Turn on every shape, length and size you have. Customers see a \"Pre-made nail set\" tag."
          : "For sets you make after someone orders. Tap to turn an option on or off. The default is already picked when a customer opens this set."}
      </p>
      {NAIL_OPTIONS.map((option) => (
        <OptionTiles key={option.list} option={isReady ? withoutCustom(option) : option} form={form} onChange={isReady ? changeReady : onChange} />
      ))}
      {isReady && allSets(form).length > 1 && <SetsInStock form={form} onChange={onChange} />}
    </section>
  );
};

/** What she wrote that this set doesn't come in any more, like "Size M" after changing the size */
const notOffered = (parts, form) => parts.filter((part) => NAIL_OPTIONS.some(({ one, list, values }) => {
  const named = values.find((value) => [value, shortName(value)].some((name) => (one === "size" ? `size ${name}` : name).toLowerCase() === part.toLowerCase()));
  return named && !form[list].includes(named);
}));

const LineUnderName = ({ form, onChange }) => {
  const set = matchOptions(form);
  const auto = autoCardLine(set);
  const own = splitLine(form.cardLine);
  const parts = own.length ? own : auto;
  const isShown = form.showCardLine !== false;
  const wrong = notOffered(own, set);

  const toggle = (part) => {
    const next = (parts.includes(part) ? parts.filter((other) => other !== part) : [...parts, part]).join(", ");
    onChange({ cardLine: next === auto.join(", ") ? "" : next });
  };

  return (
    <section id="edit-line">
      <h2>Line under the name</h2>
      <p className="quiet">The small line customers see on the shop card.</p>
      <div className="line-preview" aria-live="polite">
        <b>{form.name || "Product name"}</b>
        {isShown ? <CardLine parts={parts} /> : <small>No line will show</small>}
      </div>
      <div className="setting">
        <span><b>Show this line</b></span>
        <Switch checked={isShown} label="Show this line" onChange={(showCardLine) => onChange({ showCardLine })} />
      </div>
      {isShown && (
        <>
          <label>
            Words
            <input value={form.cardLine} maxLength={60} placeholder={auto.join(", ")} autoComplete="off" onChange={(e) => onChange({ cardLine: e.target.value })} />
          </label>
          <div className="ideas" role="group" aria-label="Add or remove words">
            {[...new Set([...auto, ...LINE_IDEAS])].map((part) => {
              const isOn = parts.includes(part);
              const isStuck = isOn ? parts.length === 1 : [...parts, part].join(", ").length > 60;
              return <button key={part} type="button" aria-pressed={isOn} disabled={isStuck} onClick={() => toggle(part)}>{part}</button>;
            })}
          </div>
          <p className="quiet">
            {own.length
              ? "You wrote this yourself, so it stays the same when you change shapes and sizes."
              : "This follows your shapes and sizes by itself. To change it, type your own words with commas between them, or tap the words above."}
          </p>
          {wrong.length > 0 && <p className="error">This set doesn't come in: {wrong.join(", ")}. Check the words above.</p>}
          {own.length > 0 && <button type="button" className="btn soft small" onClick={() => onChange({ cardLine: "" })}>Follow shapes and sizes again</button>}
        </>
      )}
    </section>
  );
};

const QUIZ_GROUPS = [["Look", "looks", LOOKS], ["Colours", "colors", COLORS], ["Good for", "occasions", OCCASIONS]];

// Which quiz answers lead to this set. Follows the name, collection and description until the admin changes something.
const QuizTags = ({ form, onChange }) => {
  const tags = form.quizTags || guessTags(form);
  const set = (values) => onChange({ quizTags: { looks: tags.looks, colors: tags.colors, occasions: tags.occasions, art: tags.art, ...values } });
  const toggle = (key, id) => set({ [key]: tags[key].includes(id) ? tags[key].filter((other) => other !== id) : [...tags[key], id] });

  return (
    <section id="edit-quiz">
      <h2>Quiz and filters</h2>
      <p className="quiet">
        {form.quizTags ? "You chose these yourself." : "Picked for you from the collection, name and description."} Customers find this set with these in the nail quiz and the Shop page filters.
      </p>
      {QUIZ_GROUPS.map(([title, key, list]) => (
        <div key={key}>
          <span className="field-label">{title}</span>
          <div className="ideas" role="group" aria-label={title}>
            {list.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={tags[key].includes(id)} onClick={() => toggle(key, id)}>{label}</button>
            ))}
          </div>
        </div>
      ))}
      <div>
        <span className="field-label">Nail art</span>
        <div className="ideas" role="group" aria-label="Nail art">
          {ART_LEVELS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tags.art === id} onClick={() => set({ art: id })}>{label}</button>
          ))}
        </div>
      </div>
      {form.quizTags && <button type="button" className="btn soft small" onClick={() => onChange({ quizTags: null })}>Pick for me again</button>}
    </section>
  );
};

const CustomerPreview = ({ kind, form: draft, onClose, form = matchOptions(draft) }) => (
  <Sheet label="Customer preview" onClose={onClose} className="preview">
    <SheetHead title="What customers see" onClose={onClose} />
    {form.image ? (
      <div className="cover">
        <Photo src={form.image} />
        {form.badge && <span className="tag">{form.badge}</span>}
      </div>
    ) : (
      <p className="empty">Your cover photo will appear here.</p>
    )}
    <small>{kind === "nails" ? form.collection : form.category}</small>
    <h2>{form.name || "Product name"}</h2>
    {kind === "nails" && <CardLine parts={cardLineOf(form)} />}
    <p className="preview-price">
      <strong>{rupees(form.price)}</strong>
      {discountText(form.price, form.originalPrice) && (
        <>
          <s>{rupees(form.originalPrice)}</s>
          <span className="pill good">{discountText(form.price, form.originalPrice)}</span>
        </>
      )}
    </p>
    <p>{form.longDescription || form.shortDescription || "Your description will appear here."}</p>
    {kind === "nails" && form.readySets.length > 0 && <p><b>Pre-made nail set.</b> Customers can only order what you have:</p>}
    {kind === "nails" ? (
      NAIL_OPTIONS.map((option) => (
        <div key={option.list} className="preview-options">
          <b>{option.title}</b>
          <div>
            {form[option.list].map((value) => (
              <span key={value} className={value === form[option.first] ? "is-first" : ""}>{shortName(value)}</span>
            ))}
          </div>
        </div>
      ))
    ) : (
      <dl>
        <div><dt>Material</dt><dd>{form.material}</dd></div>
        <div><dt>Colour</dt><dd>{form.color}</dd></div>
        <div><dt>Size</dt><dd>{form.size}</dd></div>
      </dl>
    )}
    <p className="included"><b>In the box</b>{form.inclusions}</p>
    <div className="actions">
      <button type="button" className="btn soft" onClick={onClose}>Back to editing</button>
    </div>
  </Sheet>
);

export const ProductEditor = ({ kind, item, catalog, fail, onClose, onSaved }) => {
  const [initial] = useState(() => startingValues(kind, item));
  const [newId] = useState(() => crypto.randomUUID?.()); // the same on every try, so saving twice can't add it twice
  const [form, setForm] = useState(initial);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [open, setOpen] = useState(null); // 'preview' | 'leave'
  const bodyRef = useRef(null);

  const isNails = kind === "nails";
  const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const change = (values) => {
    setForm((prev) => ({ ...prev, ...values }));
    setError("");
  };
  const bind = (name) => ({ value: form[name], onChange: (e) => change({ [name]: e.target.value }) });
  const bindPrice = (name) => ({
    value: form[name],
    inputMode: "numeric",
    onChange: (e) => change({ [name]: onlyDigits(e.target.value) })
  });

  const addPhotos = (urls) => {
    setForm((prev) => ({ ...prev, gallery: [...prev.gallery, ...urls], image: prev.image || urls[0] }));
    setError("");
  };

  const handleUpload = async (files) => {
    setIsUploading(true);
    setUploadError("");
    try {
      addPhotos(await uploadPhotos(files));
      return true;
    } catch (err) {
      setUploadError(fail(err));
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const removePhoto = (index) =>
    setForm((prev) => {
      const gallery = prev.gallery.filter((_, i) => i !== index);
      return { ...prev, gallery, image: gallery.includes(prev.image) ? prev.image : gallery[0] || "" };
    });

  const handleLeave = () => (isDirty ? setOpen("leave") : onClose());

  const jumpTo = (id) =>
    bodyRef.current.querySelector(`#${id}`).scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const price = Number(form.price);
    const originalPrice = Number(form.originalPrice) || null;
    const problem = hasUnusedLink(e.target)
      ? ["Tap Add to use the photo link you pasted, or clear it", "edit-photos"]
      : !form.image
      ? ["Add a photo first", "edit-photos"]
      : !form.name.trim()
        ? ["Give it a name", "edit-details"]
        : !(price > 0)
          ? ["Enter a price", "edit-details"]
          : originalPrice && originalPrice <= price
            ? ["The old price must be higher than the price, or left empty", "edit-details"]
            : isNails && !form.longDescription.trim()
              ? ["Write a description", "edit-description"]
              : null;
    if (problem) {
      setError(problem[0]);
      jumpTo(problem[1]);
      return;
    }

    const longDescription = form.longDescription.trim();
    const data = {
      ...matchOptions(form),
      name: form.name.trim(),
      badge: form.badge.trim(),
      ...(isNails && { cardLine: splitLine(form.cardLine).join(", ") }),
      price,
      originalPrice,
      longDescription,
      shortDescription: form.shortDescription.trim() || shortenDescription(longDescription)
    };

    setIsSaving(true);
    try {
      const saved = item ? await catalog.update(kind, itemId(item), data) : await catalog.create(kind, { ...data, customId: newId });
      onSaved(kind, saved, !item);
    } catch (err) {
      setError(`Not saved. ${fail(err)}`);
      setIsSaving(false);
    }
  };

  const choices = isNails ? COLLECTIONS : JEWELLERY_TYPES;
  const choiceField = isNails ? "collection" : "category";

  return (
    <Sheet full label={item ? `Edit ${item.name}` : "New product"} onClose={handleLeave}>
      <form className="editor" onSubmit={handleSubmit} noValidate>
        <header>
          <button type="button" className="icon-btn" onClick={handleLeave} aria-label="Back"><ArrowLeft /></button>
          <h2>{item ? "Edit" : "New"} {isNails ? "nail set" : "jewellery"}</h2>
          <button type="button" className="text-btn" onClick={() => setOpen("preview")}>Preview</button>
        </header>
        <nav className="strip" aria-label="Jump to">
          <button type="button" onClick={() => jumpTo("edit-photos")}>Photos</button>
          <button type="button" onClick={() => jumpTo("edit-details")}>Details</button>
          {isNails && <button type="button" onClick={() => jumpTo("edit-options")}>Shapes and sizes</button>}
          {isNails && <button type="button" onClick={() => jumpTo("edit-line")}>Line under name</button>}
          <button type="button" onClick={() => jumpTo("edit-description")}>Description</button>
          {isNails && <button type="button" onClick={() => jumpTo("edit-quiz")}>Quiz and filters</button>}
        </nav>

        <div className="editor-body" ref={bodyRef}>
          <Photos
            gallery={form.gallery}
            cover={form.image}
            isUploading={isUploading}
            error={uploadError}
            onUpload={handleUpload}
            onLink={(url) => addPhotos([url])}
            onCover={(image) => change({ image })}
            onRemove={removePhoto}
          />

          <div className="editor-fields">
            <section id="edit-details">
              <h2>Details</h2>
              <label>Name<input {...bind("name")} placeholder={isNails ? "Glazed Goddess" : "Celestial Starburst Ring"} autoComplete="off" /></label>
              <div className="two">
                <label>Price (₹)<input {...bindPrice("price")} placeholder="749" /></label>
                <label>Old price (₹)<input {...bindPrice("originalPrice")} placeholder="Optional" /></label>
              </div>
              <p className="saving">{discountText(form.price, form.originalPrice) || "No discount will show"}</p>
              <label>
                {isNails ? "Collection" : "Type"}
                <select {...bind(choiceField)}>
                  {!choices.includes(form[choiceField]) && <option>{form[choiceField]}</option>}
                  {choices.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <div>
                <label>Badge on the photo<input {...bind("badge")} placeholder="Leave empty for none" autoComplete="off" /></label>
                <div className="ideas">
                  {BADGE_IDEAS[kind].map((badge) => (
                    <button key={badge} type="button" aria-pressed={form.badge === badge} onClick={() => change({ badge })}>{badge}</button>
                  ))}
                </div>
              </div>
              {!isNails && (
                <>
                  <label>Material<input {...bind("material")} /></label>
                  <label>Colour<input {...bind("color")} /></label>
                  <label>Size<input {...bind("size")} /></label>
                </>
              )}
              <div className="setting">
                <span><b>Show in shop</b><small>Turn off to hide it from customers</small></span>
                <Switch checked={isLive(form)} label="Show in shop" onChange={(isAvailable) => change({ isAvailable })} />
              </div>
            </section>

            {isNails && <NailOptions form={form} onChange={change} />}
            {isNails && <LineUnderName form={form} onChange={change} />}

            <section id="edit-description">
              <h2>Description</h2>
              <label>
                Full description
                <textarea {...bind("longDescription")} rows="5" placeholder="Finish, art details, charms, the vibe" />
              </label>
              <label>
                Short line for the shop card
                <input {...bind("shortDescription")} placeholder="Empty uses the start of the description" autoComplete="off" />
              </label>
            </section>

            {isNails && <QuizTags form={form} onChange={change} />}
          </div>
        </div>

        <footer>
          <p className="error" aria-live="polite">{error}</p>
          <button className="btn" disabled={isSaving || isUploading}>
            {isSaving ? "Saving…" : isUploading ? "Uploading photos…" : item ? "Save changes" : "Add product"}
          </button>
        </footer>
      </form>

      {open === "preview" && <CustomerPreview kind={kind} form={form} onClose={() => setOpen(null)} />}
      {open === "leave" && (
        <Sheet label="Leave without saving?" onClose={() => setOpen(null)}>
          <SheetHead title="Leave without saving?" onClose={() => setOpen(null)} />
          <p>Your changes will be lost.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setOpen(null)}>Keep editing</button>
            <button type="button" className="btn soft is-danger" onClick={onClose}>Leave</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
};
