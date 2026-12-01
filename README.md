# Poulton Consultancy: Referral Tracker

Logs every partner referral. Emails the partner with info@poultonconsults.com in copy, and follows up with the partner after 7 days.

## What it does
- **Website referrals** (Kidsology, Z PD, Cogniasal, Fantasia, OryxSky, Career of Tomorrow, Stella Leisure): the enquiry goes **To** the partner, **CC** info@poultonconsults.com, and **Reply-To** the enquirer. It is logged with a referral ID.
- **Partner-site widget** (e.g. on kidsology.ae): enquiries about Poulton services go **To** info@poultonconsults.com, with the partner in **CC**. They are logged as "From partners".
- **7-day follow-up**: the tracker checks every hour. When a referral has been "Sent to partner" for 7 days, the partner gets a follow-up email with you in copy. The email has one-click buttons (In contact / Meeting booked / Won / Not proceeding) that update the tracker and notify you.
- **Manual introductions**: in the *Log an introduction* tab, either log an email you already sent (pick the date), or write the introduction and send it from the tracker. Both get the follow-up.
- **No partner email yet?** The referral comes to you, marked *[Add partner email]*. Add the email in the *Partners* tab, then open the referral and press **Send to partner**.
- **Exports**: Excel (CSV), PDF, PowerPoint and HTML, of whatever is currently filtered.

## Deploy on Render
1. Push this folder to a GitHub repo, e.g. `Cliff1975/poulton-referral-tracker`.
2. In Render: **New → Blueprint**, then pick the repo. This creates the web service and a Postgres database (`render.yaml`).
3. Fill in these settings when asked:
   - `ADMIN_PASSWORD`: your dashboard password.
   - `RESEND_API_KEY`: from resend.com, after you add poultonconsults.com there and paste its DNS records into Wix (Domains → DNS records).
   - `PUBLIC_URL`: the service URL, e.g. `https://poulton-referral-tracker.onrender.com`.
4. Open `PUBLIC_URL/admin`, sign in, go to **Partners → Send me a test email**.

**Using SMTP instead of Resend?** Leave `RESEND_API_KEY` empty and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS`. Until either is set, the tracker saves referrals but sends nothing, and shows a warning banner.

## Website
In the website file, `REFERRAL_API` must equal your Render URL. If the tracker is ever unreachable, the website sends the enquiry to info@poultonconsults.com through Web3Forms. The subject starts "[Tracker offline: forward to …]", so you know to forward and log it.

## Partner widget
```html
<script src="https://poulton-referral-tracker.onrender.com/widget.js" data-partner="kidsology" defer></script>
```
`data-partner` must match the partner's key in the Partners tab. Use `data-position="right"` to put the icon bottom-right.
