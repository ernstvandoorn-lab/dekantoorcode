// server.js — De Kantoorcode backend
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { createMollieClient } = require('@mollie/api-client');
const nodemailer = require('nodemailer');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname)));

const mollie = createMollieClient({ apiKey: process.env.MOLLIE_API_KEY });

// ─── PRE-SAVE E-MAILS ───
const fs = require('fs');
const PRESAVE_FILE = path.join(__dirname, 'presave_emails.txt');

app.post('/api/presave', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) return res.status(400).json({ error: 'Ongeldig e-mailadres' });
  const regel = `${new Date().toISOString()} — ${email}\n`;
  fs.appendFileSync(PRESAVE_FILE, regel);
  console.log(`📧 Pre-save: ${email}`);
  res.json({ ok: true });
});

// ─── BETALING AANMAKEN ───
app.post('/api/create-payment', async (req, res) => {
  const { amount, description, customer, items } = req.body;
  try {
    const payment = await mollie.payments.create({
      amount: { currency: 'EUR', value: amount.toFixed(2) },
      description,
      redirectUrl: `${process.env.BASE_URL}/bedankt.html`,
      webhookUrl: `${process.env.BASE_URL}/api/webhook`,
      metadata: { customer, items: JSON.stringify(items) },
    });
    res.json({ checkoutUrl: payment._links.checkout.href });
  } catch (err) {
    console.error('Mollie error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─── WEBHOOK ───
app.post('/api/webhook', async (req, res) => {
  const { id } = req.body;
  try {
    const payment = await mollie.payments.get(id);
    if (payment.status === 'paid') {
      const meta = payment.metadata;
      const items = JSON.parse(meta.items);
      const customer = meta.customer;
      console.log(`✅ Betaling ontvangen: €${payment.amount.value} van ${customer.name}`);
      await sendConfirmation(customer, items, payment.amount.value);
      await sendOrderNotification(customer, items, payment.amount.value);
    }
    res.status(200).send('OK');
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).send('Error');
  }
});

// ─── SMTP ───
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// ─── LIJST TIP ───
function lijstTip(items) {
  const formaten = items.map(i => i.size);
  if (formaten.includes('70x70')) {
    return `Voor een 70×70 cm print is Bol.com je beste optie — grootste keuze in dit formaat.`;
  } else if (formaten.includes('50x50')) {
    return `Voor een 50×50 cm lijst:
- Bol.com (grootste keuze, gratis verzending boven €20)
- Xenos of Casa (mooie houten lijsten, €8–15)`;
  } else {
    return `Voor een 30×30 cm lijst:
- Action (€3–5, wisselend assortiment)
- Xenos of Casa (mooiere opties, €8–12)
- Bol.com (grootste online keuze)

Kleine waarschuwing: IKEA heeft geen standaard 30×30 lijst. Dat is geen geruchte, dat is gewoon zo.`;
  }
}

// ─── BEVESTIGINGSMAIL ───
async function sendConfirmation(customer, items, total) {
  const itemList = items.map(i =>
    `${i.qty}× "${i.title}" (${i.size} cm) — €${i.price * i.qty}`
  ).join('\n');

  const heeftPrints = items.some(i => i.id !== 'boek');
  const heeftBoek = items.some(i => i.id === 'boek');

  const lijstBlok = heeftPrints ? `
——
Een lijst erbij?
De print wordt geleverd zonder lijst. Niet omdat we gierig zijn, maar omdat illustraties en schrijven onze corebusiness is.

${lijstTip(items)}
` : '';

  const boekBlok = heeftBoek ? `
——
Fijn dat je het boek hebt besteld. Mocht je na het lezen besluiten dat het toch meer een onderzetter is — ook prima. Het is ontworpen om te functioneren.
` : '';

  await transporter.sendMail({
    from: `"De Kantoorcode" <${process.env.SMTP_USER}>`,
    to: customer.email,
    subject: 'Bestelling ontvangen — De Kantoorcode',
    text: `Hoi ${customer.name},

Betaling ontvangen, bestelling genoteerd. We gaan aan de slag.

Jouw bestelling:
${itemList}

Totaal: €${total}

Bezorgadres:
${customer.street}
${customer.postal} ${customer.city}

Levertijd: 3–5 werkdagen. De exacte leverdatum koppelt PostNL aan je terug.
${lijstBlok}${boekBlok}
——
Factuur nodig voor de vrienden van de belastingdienst? Schiet ons even aan en we sturen hem jouw kant op.

——
Vragen? info@dekantoorcode.nl

De Kantoorcode`,
  });
}

// ─── ORDERMELDING NAAR JEZELF ───
async function sendOrderNotification(customer, items, total) {
  const itemList = items.map(i =>
    `${i.qty}× "${i.title}" (${i.size} cm) — €${i.price * i.qty}`
  ).join('\n');

  await transporter.sendMail({
    from: `"De Kantoorcode Orders" <${process.env.SMTP_USER}>`,
    to: process.env.OWNER_EMAIL,
    subject: `🖨️ Nieuwe bestelling — €${total}`,
    text: `Nieuwe bestelling!

Klant: ${customer.name}
Email: ${customer.email}
Adres: ${customer.street}, ${customer.postal} ${customer.city}

Bestelling:
${itemList}

Totaal: €${total}`,
  });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 De Kantoorcode server draait op http://localhost:${PORT}`);
});
