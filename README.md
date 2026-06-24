# De Kantoorcode — Webshop

## Bestanden
```
kantoorcode/
├── index.html          ← De winkel (frontend)
├── bedankt.html        ← Betaling geslaagd pagina
├── server.js           ← Node.js backend (Mollie + mail)
├── package.json
├── .env.example        ← Kopieer naar .env en vul in
└── images/             ← Alle 20 prints
```

## Lokaal testen

```bash
# 1. Installeer dependencies
npm install

# 2. Maak .env aan
cp .env.example .env
# Vul in: MOLLIE_API_KEY, BASE_URL, SMTP_*, OWNER_EMAIL

# 3. Start de server
npm start
# → http://localhost:3000
```

## Live zetten op dekantoorcode.nl

### Optie A — VPS (aanbevolen, ~€5/mnd bij Transip/Hetzner)
```bash
# Op de server:
git clone of bestanden uploaden via SFTP
npm install --production
cp .env.example .env && nano .env   # vul live keys in

# PM2 voor altijd draaien:
npm install -g pm2
pm2 start server.js --name kantoorcode
pm2 save && pm2 startup

# Nginx als reverse proxy op port 80/443
# + SSL via Let's Encrypt (certbot)
```

### Optie B — Railway.app (geen server kennis nodig)
1. Push naar GitHub
2. Koppel repo aan Railway
3. Zet environment variables in Railway dashboard
4. Klaar — Railway geeft je automatisch een URL

## Mollie live key activeren
1. Ga naar mollie.com → Instellingen → API-sleutels  
2. Vervang `test_` key door `live_` key in .env
3. Herstart server: `pm2 restart kantoorcode`

## E-mail (SMTP)
Makkelijkste optie: Gmail met App Password
1. Google Account → Beveiliging → 2-staps verificatie aan
2. Zoek "App-wachtwoorden" → genereer wachtwoord voor "Mail"
3. Gebruik dat als SMTP_PASS

Of gebruik Mailgun (gratisniveau 1000 mails/mnd).

## Na elke nieuwe print
Voeg toe in `index.html` in het `prints` array:
```js
{ id: 'nieuwe_print', title: 'Naam van de print', file: 'images/bestand.png' }
```
