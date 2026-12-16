# Test the pilot

Use your local development database and test accounts. The manual checks create records. The checks in `tests/check.php` only run SELECT queries.

## Smoke checks

From the extracted `sundan` folder, run `php tests/check.php`. Check the Home screen and try a **Stays** or **Surf** filter. Use the budget walkthrough in [README.md](../README.md). Check the screens at 320, 393 and 1366 pixels wide. On a touch device, pan with one finger and use two fingers to zoom and rotate.

Optional automated tests use Node 20 or newer. No packages need to be installed.

```sh
node --test tests/budget.test.mjs
```

Expected result is six passing tests. Cases include the full cost of one shared unit, the extra room for a third guest, centavo rounding, zero quotes, skipped stops and withheld prices.

## Review an expense with two accounts

1. In a regular browser window, create a test account called `trip_demo`. Bookmark a trip. Copy it, add a private quote and save your plan.
2. Use **Share** to publish a completed test itinerary. Add a shared room for two at ₱5,000 and a snack for each guest at ₱150. The sample result should be ₱2,650 per person for two people.
3. On the published trip, choose **Attach test receipt** beside each expense. Use small fictional PNG or JPEG images. Never upload a real receipt, photo of an ID, QR code, personal address, card information or reservation code. Files go into `evidence` as BLOBs. The special image endpoint is restricted to a reviewer other than the author.
4. Open a private browser window at the same URL. Create another account called `review_demo`. Confirm that this account sees the new public trip but has no access to the author's bookmarks or quotes. It should have no **Review expenses** option yet.
5. In MySQL Workbench or phpMyAdmin, check the handle of your own second account and grant it reviewer access.

```sql
UPDATE sundan.users
SET role = 'reviewer'
WHERE handle = 'review_demo' AND role = 'traveler';
```

6. Refresh the private window. Go to **Profile → Review expenses**. Compare the historical place, dates, amount, sharing basis and inclusions with the test images. Choose **Flag price** on the room and **Matches bill** on the snack.
7. Refresh the first window. The room amount should be hidden and the itinerary should read **Budget incomplete**. The snack should read **Receipt reviewed**. Use **Copy this trip** and a ₱5,000 private group quote on the room to recover the estimate.
8. Verify the test images were removed and the decisions remain. These queries disclose no images.

```sql
SELECT COUNT(*) AS waiting_images FROM sundan.evidence;
SELECT s.title, r.outcome, r.reviewed_at
FROM sundan.reviews r JOIN sundan.stops s ON s.id = r.stop_id
ORDER BY r.id DESC LIMIT 5;
```

9. Resubmit a fictional image on the flagged item. The disputed price should stay hidden during review. Even if the author is a reviewer, the author cannot view or decide their own submission in the queue.
10. Remove the reviewer's privileges when you are done and reload the page.

```sql
UPDATE sundan.users
SET role = 'traveler'
WHERE handle = 'review_demo' AND role = 'reviewer';
```

## Retention and scope

Reviewer access expires seven days after upload. A decision deletes the BLOB in the same transaction. Expired images are cleared during the next state request or by running `php tools/cleanup.php`. An expired submission restores the previous price status. Deletion from the active database does not purge backups, logs or copies made by administrators. No background scheduler is included.

## Before a real public pilot

- Confirm the pilot pins and local transport details on site. Ask providers for rates and dates in writing. Keep sponsor placements visibly separate from reviews.
- Define who may review claims, how a dispute is appealed and how users can correct or remove public posts. The current starter has no published-post editor, reporting queue, account recovery or abuse controls.
- Add image re-encoding, metadata stripping, malware checks, stricter upload controls, encrypted storage, access logs and scheduled expiry. Set transparent consent, deletion and backup procedures before collecting personal data.
- Serve only `public/` over HTTPS. Set up limited database grants, secret management, login throttling, session limits, backups, restoration tests and monitoring.
- Add pagination and scoped queries. The pilot loads the entire public itinerary list at once. Browser totals are planning aids. Use independent server-side calculation for anything that affects money.
- Keep rewards and bookings disabled until partner authorization, pricing, disputes, cancellation and anti-abuse processes are in place.
