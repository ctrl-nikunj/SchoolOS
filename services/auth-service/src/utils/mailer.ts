import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

export async function sendActivationEmail(
  email: string,
  activationToken: string
) {
  const activationUrl = `${process.env.FRONTEND_URL}/activate?token=${activationToken}`;

  transporter.sendMail({
    from: `"School ERP" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Activate your account",
    html: `
    <p>Your account has been created.</p>
    <p>Click the button below to activate your account:</p>

    <a
      href="${activationUrl}"
      style="
        display: inline-block;
        padding: 12px 20px;
        background-color: #2563eb;
        color: #ffffff;
        text-decoration: none;
        border-radius: 6px;
        font-weight: 600;
        margin-top: 10px;
      "
      target="_blank"
    >
      Activate Account
    </a>

    <p style="margin-top: 16px;">
      This link is valid for 24 hours.
    </p>
  `
  }, (error, info) => {
    if (error) {
      console.error("Email send failed:", error);
    } else {
      console.log("Email sent successfully" + info.response);
    }
  });
}
