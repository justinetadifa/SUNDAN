<?php
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; img-src 'self' blob: data: https://server.arcgisonline.com; connect-src 'self' https://server.arcgisonline.com; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#f4f5ef">
  <title>SUNDAN · San Juan, La Union</title>
  <link rel="icon" href="assets/images/wave.svg" type="image/svg+xml">
  <link rel="preload" as="font" type="font/woff2" crossorigin href="assets/vendor/dm-sans.woff2">
  <link rel="stylesheet" href="assets/css/colors.css">
  <link rel="stylesheet" href="assets/css/app.css">
  <script type="module" src="assets/js/app.js"></script>
</head>
<body>
  <div id="shell">
    <main id="page"><div class="loading"><img width="50" src="assets/images/wave.svg" alt="">Opening SUNDAN…</div></main>
    <nav id="nav" aria-label="Main menu"></nav>
  </div>
  <dialog id="sheet" aria-labelledby="sheet-title"></dialog>
  <div id="toast" role="status"></div>
  <noscript>Enable JavaScript to use SUNDAN.</noscript>
</body>
</html>
