# SUNDAN

**Someone’s memory. Your next adventure.**

A mobile-first itinerary planner for San Juan, La Union. The first map covers the Urbiztondo surf area. Browse as a guest, follow a route in 3D, copy an itinerary, adjust the group size and add private quotes. Create a local account to save changes or share a completed trip.

**Local prototype.** The included prices and trips are fictional. Verify real rates, inclusions, transport, dates and locations directly with providers. Use test accounts and fictional, redacted receipt images. This version has no live reservations, payments, partnerships or reward payouts.

## 1. What you need

- **MySQL Server 8** running locally. MySQL Workbench is a client, so also install the server if needed.
- **PHP 8.1+** with `pdo_mysql`, `mysqlnd` and sessions. PHP from XAMPP works. Use a current browser with WebGL 2 for 3D. A 2D overview is available without it.
- The ZIP contains the app, seed data, local map, photos, icons and font. You need no API key, Node.js, npm install, Composer, internet connection or build step to run the app.

The steps below assume Windows and MySQL. The same PHP project works on macOS or Linux. The XAMPP control panel may call its bundled MariaDB service “MySQL”. For Oracle MySQL, run your MySQL 8 service and use XAMPP for PHP or Apache only. Keep a single database service on the chosen port.

## 2. Extract and import once

1. Extract the ZIP. It already contains a single `sundan` folder. For example, put it in `C:\Projects\sundan`. For Apache, use `C:\xampp\htdocs\sundan`. Make sure `README.md`, `app` and `public` are directly inside `sundan`.
2. Start your local MySQL service. Open a connection to it in MySQL Workbench. Use **File → Open SQL Script** to open `database\sundan.sql` and run the entire script with the lightning button. If phpMyAdmin is connected to that same server, you can instead use its server-level **Import** tab.
3. Refresh the schemas. The script creates `sundan` and eight tables, then adds two fictional authors, five itineraries, 24 stops and 15 map pins. The importing user needs permission to create the database and tables.
4. The separately supplied `sundan.sql` and the copy inside this ZIP are identical. Run **one copy once** on a fresh installation. The script contains no DROP commands. If an existing database named `sundan` has data, back it up and use a separate development instance. Apply later updates as migrations.

You can also import from Windows **Command Prompt** with the MySQL client on your PATH. Skip this command if you already imported through a GUI.

```bat
cd /d C:\Projects\sundan
mysql -h 127.0.0.1 -P 3306 -u root -p < database\sundan.sql
```

Check the import in your SQL client.

```sql
SELECT COUNT(*) AS sample_trips FROM sundan.trips WHERE is_demo = 1;
SELECT COUNT(*) AS pilot_pins FROM sundan.places;
SELECT COUNT(*) AS sample_stops FROM sundan.stops;
```

On a fresh database the results are 5, 15 and 24 respectively.

## 3. Connect PHP to MySQL

Copy `app/config.example.php` to `app/config.local.php`. Edit the copy with the MySQL host, port, username and password that work on your machine. Keep `database` set to `sundan`. The database login is separate from the user you create in the app.

For local testing, the fallback is `127.0.0.1`, port `3306`, user `root`, empty password. **Keep your existing password.** Enter it in the local config. For a dedicated account, create one in MySQL as an administrator, replacing the password below, then put those credentials in the local config.

```sql
CREATE USER 'sundan_app'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-long-unique-local-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON sundan.* TO 'sundan_app'@'127.0.0.1';
```

You can use `SUNDAN_DB_HOST`, `SUNDAN_DB_PORT`, `SUNDAN_DB_NAME`, `SUNDAN_DB_USER` and `SUNDAN_DB_PASSWORD` as environment variables instead. The local file takes precedence. Leave it out of Git, ZIPs and Codex prompts.

## 4. Start SUNDAN

Choose one of these methods. Keep MySQL running.

**Windows shortcut.** Double-click `start-windows.bat`. It uses `C:\xampp\php\php.exe` if present, otherwise PHP on your PATH. It checks the installation and serves only the `public` directory on your own computer. Leave the terminal open. Go to [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Press Ctrl+C in the terminal to stop the web server. If Windows blocks the shortcut, use the commands below.

**Terminal.** In the extracted project folder, run the following with PHP on your PATH. In Windows Command Prompt you can substitute `C:\xampp\php\php.exe` for `php`.

```sh
php tests/check.php
php -S 127.0.0.1:8000 -t public
```

**XAMPP Apache.** If the folder is in `C:\xampp\htdocs\sundan`, start Apache and visit [http://localhost/sundan/public/](http://localhost/sundan/public/). If Apache uses a different port, include it in the URL. The included `.htaccess` files protect development folders when Apache allows overrides. For any shared server, set the document root to `public/`.

Use one address consistently. Sessions are tied to the site you opened. Opening `index.php` from File Explorer or using a static Live Server extension will bypass PHP. For a mobile preview in Chrome or Edge, press F12, press Ctrl+Shift+M, choose a phone width and refresh.

## 5. Try the first trip

1. On Home tap **Explore in 3D**. Pan, zoom, rotate, switch to 2D, tap a pin, replay or use the arrows. The selector at the top changes trips. The welcome screen is available under the menu.
2. Open **A weekend in Elyu**. The sample group of two spends ₱7,200, or ₱3,600 each. Tap **Copy this trip**. Change travelers to one and the estimate becomes ₱4,400 because the room still costs ₱1,600.
3. Open **Private group quote** under the room and enter `5000`. For one guest this yields ₱7,800 including the other stops. Skip the ₱250 coffee stop and the total becomes ₱7,550. Try **Map** and use Back to return. Save before reloading or switching devices.
4. Tap **Save plan → New to SUNDAN? Create account**. Pick a test username and password. Reopen **My trips → Plans**. The bookmark icon saves the original under **Saved**. Each account can maintain one customized plan per original trip.
5. Tap **Share** to publish a past trip. Choose one of the supplied photos, pick nearby pins, enter full prices, give details about promos or exclusions and confirm the declaration. Public posts appear in **See all** and **My trips → My posts**. The sample profiles Maya and Tino cannot sign in.

The map uses a local OpenStreetMap extract with 317 building outlines and estimated heights. Dotted lines show the visit order, orange highlights a leg, and pins near each other may be offset. Arrival and return pins show the local end of a transfer. The app does not plot the Manila highway journey, provide road navigation or guarantee a safe walking path. Map coverage ends near the pilot area.

## 6. Test expenses, receipts and privacy

- **One person** multiplies a price by the group size. **Shared unit** buys enough full rooms or vehicles for the party, rounding up. Enter one full unit for the entire stay or ride. For two guests sharing one ₱5,000 room, use ₱5,000 and capacity 2. Each guest's share is ₱2,500.
- **Private group quote** is the combined total for everybody at that stop. It replaces the estimate only in the signed-in person's plan. It stays fixed when group size or dates change. Recheck it with the provider.
- **Sample cost** is fictional. **Traveler reported** and **Awaiting review** are historical claims. **Receipt reviewed** records the reviewer's assessment of a historical bill. It gives no guarantee of a current price or document authenticity.
- **Price withheld** removes the disputed amount from the public budget. An incomplete trip shows a subtotal until you skip that stop or add a private quote. Sending a second receipt keeps the disputed amount hidden during review.
- Use [docs/TESTING.md](docs/TESTING.md) for a two-account walkthrough and test commands.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| 404 or PHP code displayed | Use a PHP server. Recheck the extracted folder and the `public/` URL. |
| Connection refused or access denied | Check that the same MySQL instance, port and password are configured in PHP and your SQL client. Run `php tests/check.php`. |
| Unknown database or missing table | Verify the import on that server and check whether the script reported an error. Avoid reimporting over an existing installation. |
| Could not find driver | Enable the PHP MySQL PDO extension in the active `php.ini` and restart the web server. Check `php --ini` and `php -m`. |
| Login or session error | Enable cookies, use one hostname and make sure PHP's `session.save_path` exists and is writable. Refresh before retrying. |
| Port 8000 is busy | Use `php -S 127.0.0.1:8088 -t public` and visit the matching address. |
| Only the flat map loads | Check WebGL 2 support and browser graphics acceleration. Keep all files under `public/assets/vendor` and `public/assets/map`. |
| Test image upload fails | Use a JPEG or PNG under 1 MiB and up to 12 megapixels. PHP's post and upload limits must allow the request. |

## Continue building

- [docs/CODEX_HANDOFF.md](docs/CODEX_HANDOFF.md) includes the code tour and a ready-to-paste development prompt.
- [docs/CREDITS.md](docs/CREDITS.md) covers photo attribution, the map data, rebuilding and bundled licenses.
- [docs/TESTING.md](docs/TESTING.md) covers review access, retention, testing and prelaunch work.

Run this version locally with fictitious data. Before opening it to real travelers, address the privacy, moderation, file handling and operational gaps in the testing guide.
