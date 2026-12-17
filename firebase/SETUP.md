# Setting up logins (Firebase)

Customers and admins sign in with Google. Saved quotations, bills and order status are kept in Firebase (Google's free Spark plan, which does not pause). Until these steps are done, the login, account and admin pages only work on the developer's computer, against local test copies of Firebase.

You need a Google account to own the project. Use the business account, not a personal one, so the project stays with JK Enterprises.

## 1. Create the project and add a web app

1. Open https://console.firebase.google.com and choose **Create a project**.
2. Name it, for example `jk-enterprises`. Google Analytics is not needed; you can turn it off.
3. On the project's overview page, click the web button (`</>`) to add an app. Nickname: `JK website`. Do not tick Firebase Hosting (the site is hosted on Cloudflare and GitHub Pages). Click **Register app**.

## 2. Send the four settings to the developer

The page now shows a block called `firebaseConfig`. Send the developer these four values:

- `apiKey`
- `authDomain`
- `projectId`
- `appId`

They are not secret: every visitor's browser receives them. The security comes from the rules in step 6.

The developer puts them in `src/firebase/config.js` and runs `npm run build:firebase`.

## 3. Turn on Google sign-in

1. In the left menu: **Build → Authentication → Get started**.
2. Under **Sign-in method**, choose **Google**, switch it on, pick the support email, and click **Save**.

## 4. Allow the site's addresses

In **Authentication → Settings → Authorized domains**, make sure these are listed (click **Add domain** for any that are missing):

- `jkcoldstoarge.com` and `www.jkcoldstoarge.com` (the site's own domain; add the other spelling too if it is bought)
- the Cloudflare address ending in `.workers.dev` (shown on the Cloudflare project page)
- `herenderkumar.github.io` (the GitHub Pages copy)
- `localhost`
- `127.0.0.1`

## 5. Create the database

1. **Build → Firestore Database → Create database**.
2. Location: **asia-south1 (Mumbai)**. This cannot be changed later.
3. Choose **Start in production mode**, then **Create**.

## 6. Publish the security rules

The rules decide who can read what: customers see only their own quotations, and only admins see bills. Use either way:

- **From the developer's computer:** run `npx firebase login`, then `npx firebase deploy --only firestore:rules --project <project id>`.
- **In the console:** open **Firestore Database → Rules**, replace everything with the contents of `firestore.rules` from this project, and click **Publish**.

Publish again whenever `firestore.rules` changes.

## 7. Make yourself an admin

1. Open **Firestore Database → Data** and click **Start collection**.
2. Collection ID: `admins`.
3. Document ID: your Gmail address, **all in lower case**, for example `owner@gmail.com`.
4. If the console asks for a field, add any one, for example `name` with your name. The fields are not read.
5. Click **Save**.

To add another admin later, add another document with their Gmail as the ID. To remove an admin, delete their document. Only people in this list can open the bill maker or see saved bills. Everyone else who signs in is a customer.

## 8. Test on the developer's computer before going live

Once the settings are in (step 2), pages opened on the developer's computer use the real project. Adding `?emulator` to the address switches back to the local test copies.

1. Run `npm start` and open http://127.0.0.1:4173/login.html.
2. Sign in with your admin Gmail. You should land on the home page, with **Bills** and **Sign out** in the menu. Click **Bills** to open the bill maker.
3. Save a test quotation with a customer's Gmail in the email box (a second Google account you own is easiest).
4. In another browser (or a private window), sign in with that customer Gmail. The quotation should be in **My account**. Download its PDF.
5. On the estimate page, download a quotation while signed out, then add its quotation code in **My account**.
6. Back in the bill maker, open **Saved bills**: change the test quotation's status and check that the customer sees it, then delete the test bills.

Test bills use up bill numbers. To start numbering again from 1, delete the matching document in the `counters` collection (for example `quotation-2026-27`) after deleting the test bills.

## 9. Going live

Only after the test in step 8 works: the developer publishes the login, account and admin pages, with the files the admin page needs. Each release is approved by the owner first.
