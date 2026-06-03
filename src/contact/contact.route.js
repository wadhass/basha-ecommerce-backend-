const express = require('express');
const nodemailer = require('nodemailer');
const ContactMessage = require('./contact.model');

const router = express.Router();

router.post('/send-message', async (req, res) => {
  const { name, email, message } = req.body;

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ message: 'Name, email, and message are required.' });
  }

  try {
    const savedMessage = await ContactMessage.create({
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
    });

    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const toEmail = process.env.CONTACT_TO_EMAIL || process.env.ADMIN_EMAIL || 'ahmedhassansumu@gmail.com';

    // If SMTP is configured, send an email notification. Otherwise only save to DB.
    if (smtpHost && smtpPort && smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(smtpPort),
        secure: String(smtpPort) === '465',
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const mailOptions = {
        from: `${savedMessage.name} <${savedMessage.email}>`,
        to: toEmail,
        subject: `Website contact: ${savedMessage.name}`,
        text: `Name: ${savedMessage.name}\nEmail: ${savedMessage.email}\n\nMessage:\n${savedMessage.message}`,
      };

      try {
        await transporter.sendMail(mailOptions);
      } catch (mailErr) {
        console.error('Contact email send failed:', mailErr.message);
        // don't fail the whole request if email send fails — message is saved
      }
    }

    res.status(201).json({ message: 'Message received', id: savedMessage._id });
  } catch (err) {
    console.error('Error saving contact message:', err.message);
    res.status(500).json({ message: 'Failed to send message' });
  }
});

module.exports = router;