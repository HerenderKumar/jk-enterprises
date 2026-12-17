# Setting up enquiry emails and WhatsApp alerts

Every enquiry and quotation from the website is saved in a private Google Sheet and emailed to JK. If the customer typed an email, they get a copy too. WhatsApp alerts come on top of that.

**To launch, only Parts 3 and 4 are needed** (about 15 minutes, JK's Google account only). Leave out the three WhatsApp properties in Part 3; the sheet will say `Not set up` in the WhatsApp column. Do Parts 1, 2 and 5 later to add WhatsApp alerts (about 30 minutes more, plus Meta's checks).

**Keep the access token private.** It goes in one place only, Script Properties (Part 3). Never put it in the website files, GitHub, an email or a chat.

## Part 1: Meta, with the free test number

1. Go to https://developers.facebook.com/apps, log in with Facebook and register as a developer if asked.
2. Choose **Create App**. Name it `JK Enterprises Alerts`, pick **Connect with customers through WhatsApp**, and create a business portfolio called `JK Enterprises` when asked.
3. Choose **Start using the API** to open **API Setup**. If asked, create a WhatsApp Business account.
4. Under **From**, pick the test number. Copy the **Phone number ID** under it. This is an ID, not the phone number itself.
5. Under **To**, add the WhatsApp number that should get the alerts and type in the code WhatsApp sends to it.
6. Press **Send message**. A "Hello World" message should arrive on that phone. Don't continue until it does.

## Part 2: The alert wording and a lasting token

1. Open WhatsApp Manager (https://business.facebook.com/wa/manage/message-templates/), choose the same WhatsApp account, then **Create template**.
2. Category **Utility**, name `website_enquiry`, language **English** (not English US or UK). Paste this as the body:

   ```
   New {{1}} from the JK Enterprises website.

   Name: {{2}}
   Phone: {{3}}
   Details: {{4}}

   The full details are saved in the enquiry sheet.
   ```

3. Sample values: `quotation request`, `Ramesh Kumar`, `+919876543210`, `Sonipat, 4 rooms, 100 mm panels`. Submit it and wait until it is approved.
4. Open https://business.facebook.com/latest/settings, then **System users**, then **Add**. Name it `website-alerts`.
5. Select it, choose **Assign assets**, and give it full control of the `JK Enterprises Alerts` app and the WhatsApp account.
6. Choose **Generate token**, pick the app, set it to never expire, and tick `business_management`, `whatsapp_business_messaging` and `whatsapp_business_management`. Copy the token for Part 3.

## Part 3: Google Sheet and script

1. Sign in to JK's Google account (jkcoldstorage.snpt@gmail.com). Emails are sent from the account that owns the script, so use the one customers should see. Open https://sheets.new and name the sheet `JK website enquiries`. Keep it private.
2. Choose **Extensions > Apps Script**. Delete what's there, paste in everything from `alerts/Code.gs`, and save.
3. Open **Project Settings** (the gear), and under **Script Properties** add these. Only `ALERT_EMAIL` is needed for launch:

   | Property | Value |
   | --- | --- |
   | `ALERT_EMAIL` | the inbox that gets every enquiry, such as `jkcoldstorage.snpt@gmail.com` |
   | `WHATSAPP_TOKEN` | the token from Part 2 |
   | `PHONE_NUMBER_ID` | the ID from Part 1 |
   | `ALERT_TO` | the WhatsApp number that gets the alerts, such as `+91 95182 94533` |

4. Go back to the editor, pick `testAlert` at the top and press **Run**. Google asks for permission the first time, including to send email as you. It may say the app isn't verified, because it's your own script: choose **Advanced**, then continue.
5. An email should arrive at `ALERT_EMAIL` (and a WhatsApp alert, if those properties are set), and the sheet gets an **Enquiries** tab with a test row. If not, the red error says why.

## Part 4: Connect the website

1. In Apps Script choose **Deploy > New deployment**, type **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then deploy.
2. Copy the web app address, which ends in `/exec`, into `ENDPOINT` at the top of `dist/send-enquiry.js`. This address is safe to publish.
3. Run `npm start`, send an enquiry from http://127.0.0.1:4173 with your own email in it, and check that JK's inbox, your inbox and the sheet all have it.

If you change `Code.gs` later, paste it in again and use **Deploy > Manage deployments > Edit > New version**, so the address stays the same.

## Part 5: Before the site goes live

1. Get a second number that can take an SMS or call and isn't on WhatsApp. Don't use JK's own WhatsApp number: it would stop working in the WhatsApp app.
2. In **API Setup**, add that number and verify it, then add a payment card in Meta's billing settings.
3. Register the number. Adding it doesn't do this; it takes one call to Meta's register endpoint: https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration
4. If the new number is under a different WhatsApp account from the test number, create the `website_enquiry` template there and give `website-alerts` access to it.
5. Change `PHONE_NUMBER_ID` in Script Properties to the new number's ID and run `testAlert` again.

## If alerts stop

Look at the **WhatsApp alert**, **Email alert** and **Customer copy** columns in the sheet. Customers are saved there even when an alert fails.

Email: `Not set up` means `ALERT_EMAIL` is missing. `Failed: Service invoked too many times...` means Gmail's daily limit (about 100 emails for a free account) was used up; it resets the next day. A customer copy can also say `No email given`, `Not a usable email address`, `Already sent one to this address today` or `Daily limit reached, no copy sent` (at most 20 copies a day, so strangers can't use the form to flood other people's inboxes).

WhatsApp:

| What it says | What to do |
| --- | --- |
| `Failed: ... (190)` | The token expired. Make a new one (Part 2, step 6). |
| `Failed: ... (131030)` | The test number can only message numbers added in Part 1, step 5. |
| `Failed: ... (132001)` | The template name or language is different, or it isn't approved yet. |
| `Failed: ... (131042)` | There is a problem with the payment card. |
| `Daily limit reached` | More than 50 alerts that day. Change `DAILY_ALERTS` in the script if these were real. |
| `Looks like spam` | A hidden field was filled in. It's usually a bot, but check the row. |
| `Sent` | Meta accepted it. If it didn't arrive, check that the number in `ALERT_TO` is on WhatsApp. |
