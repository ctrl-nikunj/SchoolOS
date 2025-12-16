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
      <p>Click the link below to activate your account:</p>
      <button>
        <a href="${activationUrl}">
          Activate Account
        </a>
      </button>
      <p>This link is valid for 24 hours.</p>
    `
  }, (error, info) => {
    if (error) {
      console.error("Email send failed:", error);
    } else {
      console.log("Email sent successfully" + info.response);
    }
  });
}
