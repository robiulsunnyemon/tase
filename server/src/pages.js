function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function page(title, body) {
  const safeTitle = escapeHtml(title);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${safeTitle}</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #f6f6f4; color: #1a1a1a; }
    main { max-width: 720px; margin: 0 auto; padding: 32px 20px 64px; }
    h1 { font-family: Arial, sans-serif; font-size: 32px; margin-bottom: 8px; }
    h2 { font-family: Arial, sans-serif; font-size: 20px; margin-top: 28px; }
    p, li { line-height: 1.55; }
    a { color: #111; }
  </style>
</head>
<body>
  <main>
    <h1>${safeTitle}</h1>
    ${body}
  </main>
</body>
</html>`;
}

export function homePage() {
  return page(
    "Tase",
    `<p>এই সার্ভার দোকানের অ্যাপকে পণ্য পাঠায়। মূল ঠিকানায় অ্যাপের স্ক্রিন নেই।</p>
    <ul>
      <li><a href="/guide">Play Console গাইড</a></li>
      <li><a href="/privacy">Privacy policy</a></li>
    </ul>`,
  );
}

export function privacyPage(shop = {}) {
  const name = escapeHtml(shop.name || "This shop");
  const email = String(shop.contactEmail || "").trim();
  const contactLine = email
    ? `<p>Contact ${name}: <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>`
    : `<p>${name} has not published a contact email yet. Ask the shop through its Shopify admin.</p>`;
  return page(
    `${shop.name || "Shop"} privacy policy`,
    `<p>Last updated 13 December 2026.</p>
    <p>This policy is for the Android app of <strong>${name}</strong>. The app is built with Tase. Checkout stays on Shopify.</p>
    <h2>Who runs the app</h2>
    <p>${name} publishes this app. Tase hosts the server that sends the shop's products to the app.</p>
    <h2>What is stored</h2>
    <ul>
      <li>The shop domain</li>
      <li>A Shopify Storefront API token, kept on the Tase server, never inside the app file</li>
      <li>The shop name, brand color, font, logo link, and this contact email</li>
      <li>Whether the shop is active or paused</li>
      <li>The shop password customers type to open the app, kept on the Tase server</li>
      <li>Whether the shop's Open shop plan is active</li>
    </ul>
    <h2>What is not stored</h2>
    <p>The app does not create a customer account. It does not store card numbers, order history, or customer profiles. Shopify processes checkout, payment, and orders on Shopify's website.</p>
    <h2>How long it is kept</h2>
    <p>Shop settings stay while ${name} uses Tase. When Shopify asks Tase to delete the shop, Tase deletes the saved settings and token. Customer data requests have no separate customer record to return or delete.</p>
    <h2>Where data goes</h2>
    <p>The app asks the Tase server for products. The server asks Shopify and sends the result back. Payment details go only to Shopify's checkout page.</p>
    <h2>Contact</h2>
    ${contactLine}`,
  );
}

export function guidePage(shop = {}) {
  const name = escapeHtml(shop.name || "দোকান");
  const privacy = escapeHtml(shop.privacyUrl || "/privacy");
  return page(
    "Play Console guide",
    `<p>এই চেকলিস্ট দিয়ে ${name} নিজের Google Play Console-এ অ্যাপ তুলবে। Tase অ্যাপ জমা দেয় না।</p>
    <h2>১. প্রাইভেসি পলিসি</h2>
    <p>Play Console-এর Privacy policy ঘরে এই https লিংক দিন:</p>
    <p><a href="${privacy}">${privacy}</a></p>
    <p>পাতায় দোকানের নাম ও ইমেইল আছে। ইমেইল Tase-এর Play পাতায় বসান। PDF চলবে না।</p>
    <h2>২. Data safety</h2>
    <ul>
      <li>কার্ড নম্বর সংগ্রহ হয় না।</li>
      <li>ক্রেতার অ্যাকাউন্ট তৈরি হয় না।</li>
      <li>অর্ডার ও পেমেন্ট Shopify-এ থাকে।</li>
      <li>চেকআউট Shopify-এর ওয়েবসাইটে খোলে।</li>
      <li>লোকেশন, কন্টাক্ট বা ক্যামেরা নেওয়া হয় না।</li>
    </ul>
    <h2>৩. রিভিউয়ার</h2>
    <p>পাসওয়ার্ড চালু থাকলে Access পাতার পাসওয়ার্ড Play-এর App access ঘরে দিন। পাসওয়ার্ড বন্ধ থাকলে লিখুন যে ঢুকতে পাসওয়ার্ড লাগে না।</p>
    <h2>৪. আসল দোকান</h2>
    <p>Shopify-তে আসল পণ্য থাকতে হবে। অ্যাপের নাম Brand পাতার নাম। খালি বা "শীঘ্রই আসছে" লিস্টিং দেবেন না।</p>
    <h2>৫. স্টোর লিস্টিং</h2>
    <p>নাম, ছোট বিবরণ, পুরো বিবরণ, আইকন, ফোনের স্ক্রিনশট, এবং বয়স রেটিং দিন। সাধারণ দোকান: সহিংসতা বা জুয়া নেই।</p>
    <h2>৬. পেমেন্ট</h2>
    <p>এটা বাস্তব জিনিসের দোকান। চেকআউট Shopify-এ হয়। Play-এর নিজের পেমেন্ট লাগবে না। কার্ড নম্বর অ্যাপে আসে না।</p>
    <h2>৭. পারমিশন</h2>
    <p>অ্যাপ শুধু ইন্টারনেট চায়। লোকেশন, কন্টাক্ট বা ক্যামেরা যোগ করবেন না।</p>
    <h2>৮. ফাইল আপলোড</h2>
    <p>Build পাতা থেকে AAB নামিয়ে নিজের Play Console-এ দিন। প্যাকেজ নাম প্রথম আপলোডের পর বদলানো যায় না। আপলোড কী আলাদা জায়গায় রাখুন।</p>`,
  );
}
