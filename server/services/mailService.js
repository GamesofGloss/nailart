import nodemailer from "nodemailer";

const WHATSAPP_DISPLAY = "+91 81781 87385";
const SHOP_URL = "https://www.gamesofgloss.com";

let cachedTransporter = null;

/**
 * Returns the mail transporter for the configured provider, or null when none is configured
 */
function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  // 1. Standard custom SMTP configuration
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT) || 587;
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    return cachedTransporter;
  }

  // 2. Gmail / Google Workspace SMTP (using App Password)
  const emailUser = process.env.EMAIL_USER || process.env.GMAIL_USER;
  const emailPass = process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD;

  if (emailUser && emailPass) {
    cachedTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: emailUser,
        pass: emailPass
      }
    });
  }

  return cachedTransporter;
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
  );

function buildSpinResultEmail({ fullName, result, condition, couponCode, couponExpiresAt }) {
  // Anyone can enter someone else's email, so a "name" holding a link or a message is left out
  const name = /^[\p{L}\p{M}' -]{1,40}$/u.test(fullName.trim()) ? fullName.trim() : "Gloss Babe";
  const isWin = Boolean(couponCode);

  const expiry =
    couponExpiresAt &&
    couponExpiresAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
  const terms = `${condition}. Valid until ${expiry}. One code per order, single use.`;

  const subject = isWin
    ? `Your Games of Gloss reward: ${result}`
    : "Your Games of Gloss spin result";
  const heading = isWin ? `Hey ${name}, you've won! ✨` : `Hey ${name}, thank you for spinning! 💖`;
  const intro = isWin
    ? "Here is the reward you unlocked on our lucky wheel:"
    : "Luck wasn't on this spin, but we're so glad you stopped by. Here is your result:";
  const closing = isWin
    ? `To redeem, send us this code on WhatsApp at ${WHATSAPP_DISPLAY} when you place your order.`
    : "Our handcrafted press-on nails and jewellery are waiting whenever you're ready for a little gloss.";

  const text = [
    heading,
    "",
    intro,
    result,
    ...(isWin ? [`Code: ${couponCode}`, terms] : []),
    "",
    closing,
    "",
    `Visit the shop: ${SHOP_URL}`
  ].join("\n");

  const couponHtml = isWin
    ? `
                <div style="background-color: #FFFFFF; border: 1px solid #F8D7DA; border-radius: 10px; display: inline-block; padding: 10px 24px; margin-top: 12px;">
                  <span style="font-size: 11px; color: #6F676A; display: block; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 2px;">Your Code</span>
                  <span style="font-size: 20px; font-weight: bold; color: #7A1426; letter-spacing: 3px; font-family: monospace;">${escapeHtml(couponCode)}</span>
                </div>
                <p style="margin: 12px 0 0 0; color: #5A5255; font-size: 13px; line-height: 1.5;">${escapeHtml(terms)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FDF1F3; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #242124;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FDF1F3; padding: 30px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 540px; background-color: #FFFFFF; border-radius: 24px; overflow: hidden; border: 1px solid #F8D7DA;">
          <tr>
            <td align="center" style="background-color: #FFF8F1; padding: 24px 24px 20px;">
              <h1 style="margin: 0; color: #7A1426; font-family: Georgia, serif; font-size: 26px; font-weight: bold; letter-spacing: 2px;"><img src="${SHOP_URL}/images/logo/email.png" alt="GAMES OF GLOSS" width="140" height="140" style="display: block; border: 0;"></h1>
              <p style="margin: 6px 0 0 0; color: #7A1426; font-size: 12px; letter-spacing: 1px; text-transform: uppercase;">A Little Gloss. A Lot of Glam.</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 28px; text-align: center;">
              <h2 style="margin: 0 0 10px 0; color: #7A1426; font-family: Georgia, serif; font-size: 22px; font-weight: bold;">${escapeHtml(heading)}</h2>
              <p style="margin: 0 0 24px 0; color: #5A5255; font-size: 14px; line-height: 1.5;">${escapeHtml(intro)}</p>
              <div style="background-color: #FFF6F7; border: 2px dashed #7A1426; border-radius: 16px; padding: 22px 16px; margin: 0 auto 24px auto;">
                <div style="font-size: 13px; color: #7A1426; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px;">Your Spin Result</div>
                <div style="font-size: 24px; font-family: Georgia, serif; color: #7A1426; font-weight: bold;">${escapeHtml(result)}</div>${couponHtml}
              </div>
              <p style="margin: 0 0 26px 0; color: #5A5255; font-size: 14px; line-height: 1.6;">${escapeHtml(closing)}</p>
              <a href="${SHOP_URL}" target="_blank" style="display: inline-block; background-color: #7A1426; color: #FFFFFF; font-weight: bold; font-size: 14px; text-decoration: none; padding: 14px 34px; border-radius: 30px;">Visit the Shop 💅🏻</a>
            </td>
          </tr>
          <tr>
            <td style="background-color: #FDF1F3; padding: 20px; text-align: center; border-top: 1px solid #F8D7DA;">
              <p style="margin: 0 0 6px 0; color: #7A1426; font-size: 12px; font-weight: 600;">Games of Gloss • Handcrafted Press-On Nails & Jewellery</p>
              <p style="margin: 0; color: #6F676A; font-size: 11px;">WhatsApp: ${WHATSAPP_DISPLAY} | Instagram: @games_of_gloss</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

/**
 * Emails a visitor their spin result. A coupon code marks the result as a win.
 * Never throws: a mail failure must not fail the spin itself.
 */
export async function sendSpinResultEmail({ email, fullName = "", result, condition, couponCode, couponExpiresAt }) {
  try {
    const transporter = getTransporter();
    if (!transporter) {
      console.warn("Spin result email skipped: no mail provider configured (set EMAIL_USER and EMAIL_PASS, or SMTP_*).");
      return { success: false, error: "No mail provider configured" };
    }

    const info = await transporter.sendMail({
      from:
        process.env.EMAIL_FROM ||
        process.env.EMAIL_USER ||
        process.env.GMAIL_USER ||
        '"Games of Gloss" <noreply@gamesofgloss.com>',
      to: { name: "", address: email },
      ...buildSpinResultEmail({ fullName, result, condition, couponCode, couponExpiresAt })
    });

    console.log(`Spin result email sent (MessageId: ${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Error sending spin result email:", error.message);
    return { success: false, error: error.message };
  }
}
