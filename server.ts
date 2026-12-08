import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse incoming JSON payloads
  app.use(express.json());

  // Allow search engine indexing (Google, Bing, etc.) while blocking AI crawlers (GPTBot, ClaudeBot, etc.)
  app.get("/robots.txt", (req, res) => {
    res.type("text/plain");
    res.send(
      "User-agent: Googlebot\n" +
      "Allow: /\n\n" +
      "User-agent: Bingbot\n" +
      "Allow: /\n\n" +
      "User-agent: DuckDuckBot\n" +
      "Allow: /\n\n" +
      "User-agent: GPTBot\n" +
      "Disallow: /\n\n" +
      "User-agent: ChatGPT-User\n" +
      "Disallow: /\n\n" +
      "User-agent: ClaudeBot\n" +
      "Disallow: /\n\n" +
      "User-agent: CCBot\n" +
      "Disallow: /\n\n" +
      "User-agent: Google-Extended\n" +
      "Disallow: /\n\n" +
      "User-agent: PerplexityBot\n" +
      "Disallow: /\n\n" +
      "User-agent: *\n" +
      "Allow: /"
    );
  });

  const escapeHtml = (value: string): string =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const sanitizeHeader = (value: string): string =>
    value.replace(/[\r\n]+/g, " ").trim();

  // API endpoint for submitting contact form requests
  app.post("/api/contact", async (req, res) => {
    try {
      const { name, email, phone, company, projectType, budget, message } = req.body ?? {};

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof message !== "string" ||
        !name.trim() ||
        !email.trim() ||
        !message.trim()
      ) {
        return res.status(400).json({
          success: false,
          error: "Name, email, and message are required fields.",
        });
      }

      const trimmedName = sanitizeHeader(name).slice(0, 150);
      const trimmedEmail = sanitizeHeader(email).slice(0, 254);
      const trimmedPhone = typeof phone === "string" ? phone.trim().slice(0, 50) : "";
      const trimmedCompany = typeof company === "string" ? company.trim().slice(0, 150) : "";
      const trimmedProjectType =
        typeof projectType === "string" ? sanitizeHeader(projectType).slice(0, 200) : "";
      const trimmedBudget = typeof budget === "string" ? budget.trim().slice(0, 100) : "";
      const trimmedMessage = message.trim().slice(0, 5000);

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return res.status(400).json({
          success: false,
          error: "Please provide a valid email address.",
        });
      }

      // Configure Nodemailer with SMTP credentials from environment variables
      const stripWrappingQuotes = (val?: string) =>
        (val || "").trim().replace(/^["']|["']$/g, "").trim();

      const smtpHost = stripWrappingQuotes(process.env.SMTP_HOST) || "smtp.gmail.com";
      const smtpPort = Number.parseInt(stripWrappingQuotes(process.env.SMTP_PORT) || "587", 10);
      const smtpUser = stripWrappingQuotes(process.env.SMTP_USER);
      const rawSmtpPass = stripWrappingQuotes(process.env.SMTP_PASS);
      // Gmail App Passwords are displayed with spaces (e.g. "abcd efgh ijkl mnop")
      const smtpPass = smtpHost.toLowerCase().includes("gmail.com")
        ? rawSmtpPass.replace(/\s+/g, "")
        : rawSmtpPass;
      const recipient = stripWrappingQuotes(process.env.CONTACT_RECIPIENT) || "info@techninja.co.ke";

      if (!smtpUser || !smtpPass || smtpPass === smtpUser) {
        return res.status(500).json({
          success: false,
          code: "SMTP_NOT_CONFIGURED",
          error:
            "Email sending is not configured with a valid password yet. Set SMTP_USER and SMTP_PASS (use a 16-character Google App Password for Gmail) in your environment secrets, or email info@techninja.co.ke directly.",
        });
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isNaN(smtpPort) ? 587 : smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const safeName = escapeHtml(trimmedName);
      const safeEmail = escapeHtml(trimmedEmail);
      const safePhone = escapeHtml(trimmedPhone || "Not specified");
      const safeCompany = escapeHtml(trimmedCompany || "Not specified");
      const safeProjectType = escapeHtml(trimmedProjectType || "General Consultation");
      const safeBudget = escapeHtml(trimmedBudget || "Not specified");
      const safeMessage = escapeHtml(trimmedMessage);

      // Prepare an elegant HTML layout for the email
      const mailOptions = {
        from: `"${trimmedName.replace(/"/g, "")}" <${smtpUser}>`,
        replyTo: trimmedEmail,
        to: recipient,
        subject: `New Enterprise Inquiry: ${trimmedProjectType || "General Consultation"} from ${trimmedName}`,
        text: `
Name: ${trimmedName}
Email: ${trimmedEmail}
Phone: ${trimmedPhone || "N/A"}
Company: ${trimmedCompany || "N/A"}
Project Type: ${trimmedProjectType || "N/A"}
Budget Range: ${trimmedBudget || "N/A"}

Message:
${trimmedMessage}
        `,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
            <h2 style="color: #4f46e5; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">New Contact Inquiry</h2>
            
            <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569; width: 150px;">Name:</td>
                <td style="padding: 8px 0; color: #0f172a;">${safeName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569;">Email:</td>
                <td style="padding: 8px 0; color: #0f172a;"><a href="mailto:${encodeURIComponent(trimmedEmail)}" style="color: #4f46e5; text-decoration: none;">${safeEmail}</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569;">Phone:</td>
                <td style="padding: 8px 0; color: #0f172a;">${safePhone}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569;">Company:</td>
                <td style="padding: 8px 0; color: #0f172a;">${safeCompany}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569;">Project Type:</td>
                <td style="padding: 8px 0; color: #0f172a; font-weight: bold;">${safeProjectType}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #475569;">Est. Budget:</td>
                <td style="padding: 8px 0; color: #059669; font-weight: bold;">${safeBudget}</td>
              </tr>
            </table>

            <div style="margin-top: 20px; padding: 15px; background-color: #ffffff; border-left: 4px solid #4f46e5; border-radius: 4px;">
              <h4 style="margin-top: 0; margin-bottom: 10px; color: #1e293b;">Inquiry Message:</h4>
              <p style="color: #334155; line-height: 1.6; white-space: pre-wrap; margin: 0;">${safeMessage}</p>
            </div>

            <p style="font-size: 11px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 15px; text-align: center;">
              This notification was generated automatically by the Tech Ninja portal custom backend.
            </p>
          </div>
        `,
      };

      // Send mail
      await transporter.sendMail(mailOptions);

      return res.status(200).json({
        success: true,
        message: "Your message has been sent successfully!",
      });
    } catch (error: any) {
      const isAuthError =
        error?.code === "EAUTH" ||
        error?.responseCode === 535 ||
        String(error?.message || "").includes("535");

      if (isAuthError) {
        console.warn("SMTP authentication rejected (535). Verify SMTP_USER and SMTP_PASS.");
        return res.status(500).json({
          success: false,
          code: "SMTP_AUTH_FAILED",
          error:
            "Mail server rejected the configured login. For Gmail, set SMTP_PASS to a 16-character Google App Password (with 2-Step Verification enabled), or email info@techninja.co.ke directly.",
        });
      }

      console.warn("Contact email delivery failed:", error?.code || "UNKNOWN_ERROR");
      return res.status(500).json({
        success: false,
        error: "Failed to send email. Please try again later or email info@techninja.co.ke directly.",
      });
    }
  });

  // Vite middleware configuration for serving the asset pipeline safely
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production client bundle hosting
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // PORT and host matching configuration instructions perfectly
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
