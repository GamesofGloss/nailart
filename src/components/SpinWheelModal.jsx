import React, { useEffect, useRef, useState } from "react";
import { X, AlertCircle, Check, Copy } from "lucide-react";
import { submitSpinLead } from "../services/api.js";
import { SpinWheel } from "./SpinWheel.jsx";
import { LOSS, STARTING_PRIZES, sliceNames } from "../../server/utils/wheel.js";
import "./SpinWheelModal.css";

const REQUEST_TIMEOUT_MS = 90000; // a sleeping server can take a minute to wake
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const STARTING_SLICES = sliceNames(STARTING_PRIZES);

/** The wheel can change between winning and looking, so a prize that isn't on it any more takes the last slice */
const withPrize = (slices, name) => (slices.includes(name) ? slices : [...slices.slice(0, -1), name]);

/** Some wheels have a prize, or "Better luck", on more than one slice */
const pickSlice = (slices, name) => {
  const matches = slices.flatMap((slice, index) => (slice === name ? [index] : []));
  return matches[Math.floor(Math.random() * matches.length)];
};

const withTimeout = (promise) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("This is taking too long. Check your connection and try again.")),
      REQUEST_TIMEOUT_MS
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const readSpunFlag = () => {
  try {
    return localStorage.getItem("gog_user_spun") === "true";
  } catch {
    return false;
  }
};

const rememberSpin = (email) => {
  try {
    localStorage.setItem("gog_user_spun", "true");
    localStorage.setItem("gog_spun_email", email);
    sessionStorage.setItem("gog_spin_completed", "true");
  } catch {
    // Storage can be unavailable in private browsing
  }
};

// Sent with every try, so if the answer gets lost, trying again brings back the same prize
let spinKey;
const getSpinKey = () => {
  try {
    spinKey ||= localStorage.getItem("gog_spin_key");
    spinKey ||= crypto.randomUUID();
    localStorage.setItem("gog_spin_key", spinKey);
  } catch {
    // Storage can be unavailable in private browsing; the key then lasts until the page closes
    spinKey ||= crypto.randomUUID?.();
  }
  return spinKey;
};

// The winner's code is kept on this device so reopening the popup shows it again
const readSavedPrize = () => {
  try {
    const prize = JSON.parse(localStorage.getItem("gog_spin_prize"));
    return prize && new Date(prize.couponExpiresAt) > new Date() ? prize : null;
  } catch {
    return null;
  }
};

const savePrize = (prize) => {
  try {
    localStorage.setItem("gog_spin_prize", JSON.stringify(prize));
  } catch {
    // Storage can be unavailable in private browsing
  }
};

const Coupon = ({ prize }) => {
  const [copied, setCopied] = useState(false);
  const expiry = new Date(prize.couponExpiresAt).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long"
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prize.couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the code is selectable text
    }
  };

  return (
    <div className="spin-coupon">
      <div className="spin-coupon__row">
        <span className="spin-coupon__code">{prize.couponCode}</span>
        <button type="button" className="spin-coupon__copy" onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p>
        {prize.condition}. Send this code with your WhatsApp order by {expiry}. One code per order,
        single use.
      </p>
    </div>
  );
};

const Field = ({ id, label, error, ...inputProps }) => (
  <div className={`spin-field spin-field--${id}`}>
    <div className={`spin-field__box${error ? " has-error" : ""}`}>
      <label htmlFor={`spin-${id}`}>{label}</label>
      <input
        id={`spin-${id}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `spin-${id}-error` : undefined}
        {...inputProps}
      />
    </div>
    {error && (
      <p className="spin-error" id={`spin-${id}-error`}>
        {error}
      </p>
    )}
  </div>
);

export const SpinWheelModal = ({ isOpen, slices: liveSlices, onClose, onExploreShop, onExploreJewellery }) => {
  // Step: 'form' | 'spinning' | 'result' | 'spun'
  const [step, setStep] = useState(() => (readSpunFlag() ? "spun" : "form"));
  const [form, setForm] = useState({ fullName: "", phoneNumber: "", email: "" });
  const [consent, setConsent] = useState(true);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [result, setResult] = useState(LOSS);
  const [slices, setSlices] = useState(null); // held still from the spin until the page is reloaded
  const [prize, setPrize] = useState(readSavedPrize);
  const [isSlow, setIsSlow] = useState(false);

  const dialogRef = useRef(null);
  const headingRef = useRef(null);
  const wheelRef = useRef(null);
  const isSpinning = step === "spinning";

  // A native modal dialog keeps focus inside and makes the page behind it inert
  useEffect(() => {
    if (!isOpen) return undefined;
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // Reassure people if the server is slow to answer while the wheel turns
  useEffect(() => {
    if (!isSpinning) return undefined;
    const timer = setTimeout(() => setIsSlow(true), 9000);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [isSpinning]);

  useEffect(() => {
    dialogRef.current?.scrollTo({ top: 0 });
    if (step === "result") headingRef.current?.focus();
  }, [step]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isSpinning) return;
    try {
      sessionStorage.setItem("gog_spin_completed", "true");
    } catch {
      // Storage can be unavailable in private browsing
    }
    onClose();
  };

  const updateField = (name) => (e) => {
    const { value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const validate = () => {
    const next = {};
    if (!/^(?:0091|91|0)?[6-9]\d{9}$/.test(form.phoneNumber.replace(/\D/g, ""))) {
      next.phoneNumber = "Enter a 10-digit number";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = "Enter an email like name@example.com";
    }
    if (!consent) {
      next.consent = "Please tick this box to spin";
    }
    setErrors(next);
    return Object.keys(next)[0];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    const firstInvalid = validate();
    if (firstInvalid) {
      document.getElementById(`spin-${firstInvalid}`)?.focus();
      return;
    }

    const email = form.email.trim().toLowerCase();
    document.activeElement?.blur(); // drops the phone keyboard so the wheel is in view
    setStep("spinning");
    const onWheel = liveSlices?.length ? liveSlices : STARTING_SLICES;
    setSlices(onWheel);
    wheelRef.current.start();

    try {
      // The server saves the lead and picks the result while the wheel is already turning
      const response = await withTimeout(
        submitSpinLead({
          fullName: form.fullName.trim(),
          phoneNumber: form.phoneNumber.trim(),
          email,
          consent,
          spinKey: getSpinKey()
        })
      );
      rememberSpin(email);

      const won = response.couponCode
        ? {
            result: response.result,
            condition: response.condition,
            couponCode: response.couponCode,
            couponExpiresAt: response.couponExpiresAt
          }
        : null;
      if (won) savePrize(won);
      setPrize(won);
      setResult(response.result);

      const landing = withPrize(onWheel, response.result);
      setSlices(landing);
      await wheelRef.current?.land(pickSlice(landing, response.result), { win: Boolean(won) });
      setStep("result");
    } catch (err) {
      await wheelRef.current?.abort();
      if (err.alreadySpun) {
        rememberSpin(email);
        setStep("spun");
      } else {
        // fetch reports network failures as a TypeError with a technical message
        const offline = err instanceof TypeError || !err.message;
        setApiError(offline ? "We couldn't reach the shop. Check your connection and try again." : err.message);
        setSlices(null);
        setStep("form");
      }
    }
  };

  const explore = (action) => () => {
    handleClose();
    action?.();
  };

  // Where the wheel sits when the popup opens: on this visitor's result, or a prize to aim for
  const waiting = slices || (liveSlices?.length ? liveSlices : STARTING_SLICES);
  const shownSlices = step === "spun" && prize ? withPrize(waiting, prize.result) : waiting;
  const firstPrize = shownSlices.find((name) => name.startsWith("₹")) || shownSlices.find((name) => name !== shownSlices[0]); // the no-win section comes first
  const restIndex = Math.max(0, shownSlices.indexOf(step === "form" || step === "spinning" ? firstPrize : prize?.result || result));

  const exploreButtons = (
    <div className="spin-actions">
      <button type="button" className="spin-button" onClick={explore(onExploreShop)}>
        Shop nail sets
      </button>
      <button type="button" className="spin-button spin-button--quiet" onClick={explore(onExploreJewellery)}>
        Explore jewellery
      </button>
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      className={`spin-dialog is-${step}`}
      aria-labelledby="spin-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      <div className="spin-sheet">
        {!isSpinning && (
          <button type="button" className="spin-close" onClick={handleClose} aria-label="Close">
            <X size={20} />
          </button>
        )}

        <SpinWheel ref={wheelRef} slices={shownSlices} restIndex={restIndex} />

        <div className="spin-panel" aria-live="polite">
          {step === "form" && (
            <>
              <h2 id="spin-title">Spin &amp; discover your luck</h2>
              <p className="spin-lead">One spin each. Some prizes are rarer than others.</p>

              <form className="spin-form" onSubmit={handleSubmit} noValidate>
                <Field
                  id="fullName"
                  label="Name (optional)"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  enterKeyHint="next"
                  value={form.fullName}
                  onChange={updateField("fullName")}
                />
                <Field
                  id="phoneNumber"
                  label="Mobile number"
                  type="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  required
                  value={form.phoneNumber}
                  onChange={updateField("phoneNumber")}
                  error={errors.phoneNumber}
                />
                <Field
                  id="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  enterKeyHint="go"
                  required
                  value={form.email}
                  onChange={updateField("email")}
                  error={errors.email}
                />

                <div className="spin-consent">
                  <label>
                    <input
                      id="spin-consent"
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => {
                        setConsent(e.target.checked);
                        setErrors((prev) => ({ ...prev, consent: null }));
                      }}
                    />
                    <span>Store my details and send me product updates and promotions.</span>
                  </label>
                  {errors.consent && <p className="spin-error">{errors.consent}</p>}
                </div>

                {apiError && (
                  <p className="spin-alert" role="alert">
                    <AlertCircle size={18} />
                    <span>{apiError}</span>
                  </p>
                )}

                <button type="submit" className="spin-button">
                  Spin the wheel
                </button>
              </form>
            </>
          )}

          {isSpinning && <h2 id="spin-title">{isSlow ? "Nearly there…" : "Good luck!"}</h2>}

          {step === "result" && (
            <>
              <h2 id="spin-title" ref={headingRef} tabIndex={-1}>
                {result}
              </h2>
              {prize ? (
                <Coupon prize={prize} />
              ) : (
                <p className="spin-lead">
                  Thank you for spinning. We&rsquo;ve still got plenty of gloss for you to browse.
                </p>
              )}
              {exploreButtons}
            </>
          )}

          {step === "spun" && (
            <>
              <h2 id="spin-title">
                {prize ? `Your prize: ${prize.result}` : "You\u2019ve already had your spin"}
              </h2>
              {prize ? (
                <Coupon prize={prize} />
              ) : (
                <p className="spin-lead">It&rsquo;s one spin each, but the shop is always open.</p>
              )}
              {exploreButtons}
              {!prize && (
                <button type="button" className="spin-link" onClick={() => setStep("form")}>
                  Use different details
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};

export default SpinWheelModal;
