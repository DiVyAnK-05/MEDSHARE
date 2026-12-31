const webpush = require("web-push");
const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");
const PushSubscription = require("../models/PushSubscription");

let vapidConfigured = false;
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@medshare.in",
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    vapidConfigured = true;
  } catch (e) {
    console.warn("[MedShare Push] VAPID config skipped:", e.message);
  }
}

let mailTransporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function sendSmsViaProvider(phone, text) {
  if (!phone || !process.env.SMS_API_KEY) {
    return { sent: false, mode: "simulated_sms_log" };
  }
  const cleanPhone = String(phone).replace(/\D/g, "").slice(-10);
  if (cleanPhone.length < 10) return { sent: false, mode: "invalid_phone" };

  try {
    if (process.env.SMS_PROVIDER === "fast2sms") {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: process.env.SMS_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          route: "q",
          message: text,
          language: "english",
          flash: 0,
          numbers: cleanPhone
        })
      });
      return { sent: res.ok, mode: "fast2sms" };
    }
  } catch (err) {
    console.warn("[MedShare SMS Warning]", err.message);
  }
  return { sent: false, mode: "provider_fallback" };
}

async function dispatchNotification({
  userId = "",
  ngoId = "",
  role = "all",
  title,
  message,
  phone = "",
  email = "",
  channel = "in_app",
  url = "/dashboard.html"
}) {
  let smsResult = { sent: false, mode: "in_app_only" };
  if (phone && (channel === "sms" || channel === "recall")) {
    smsResult = await sendSmsViaProvider(phone, `MedShare: ${title} - ${message}`);
  }

  if (email && mailTransporter) {
    try {
      await mailTransporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: `[MedShare] ${title}`,
        text: message
      });
    } catch (e) {
      console.warn("[MedShare Mail Warning]", e.message);
    }
  }

  // Push Notification to subscribed mobile/desktop browsers
  if (vapidConfigured) {
    const query = [];
    if (userId) query.push({ userId });
    if (ngoId) query.push({ ngoId });
    if (role && role !== "all") query.push({ role });
    const subs = await PushSubscription.find(query.length ? { $or: query } : {});
    const payload = JSON.stringify({ title, body: message, url });
    await Promise.all(
      subs.map((sub) =>
        webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload).catch(async (err) => {
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id });
          }
        })
      )
    );
  }

  const created = await Notification.create({
    notifId: "ntf_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    userId,
    ngoId,
    role,
    channel: smsResult.sent ? "sms" : channel,
    title,
    message,
    phone: phone ? String(phone).slice(0, 20) : "",
    deliveryStatus: smsResult.sent ? `sms_${smsResult.mode}` : vapidConfigured ? "push_queued" : "in_app_logged"
  });

  return created.toJSON();
}

module.exports = {
  dispatchNotification,
  isVapidConfigured: () => vapidConfigured,
  getVapidPublicKey: () => process.env.VAPID_PUBLIC_KEY || ""
};
