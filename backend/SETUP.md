# Saving orders: one-time setup

Orders go **website → Google Sheet → your PC**. The Sheet keeps catching orders while your PC is off, and the PC copies them into `orders.db` (a SQLite database) whenever you run the order book.

## 1. Make the Google Sheet (about 5 minutes)

1. Open [sheets.new](https://sheets.new) and name the sheet **SZ Coffee Orders**.
2. **Extensions → Apps Script.** Delete the code there, paste all of [`apps-script.gs`](apps-script.gs), and press **Save**.
3. In the toolbar, pick the function **`setup`** and press **Run**. Google asks for permission: **Review permissions → your account → Advanced → Go to (project) → Allow**. It's your own script asking to edit your own sheet.
4. Open **Execution log** and copy the line `SYNC_KEY: …`. This key is private: it's what lets your PC read the orders. Don't post it anywhere.
5. **Deploy → New deployment →** gear icon **→ Web app.** Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy**. Copy the **Web app URL** (it ends in `/exec`).

"Anyone" means anyone can *send* an order, which is what the website needs. Reading the orders still needs the key.

## 2. Point the website at it

Put the Web app URL in `js/config.js`:

```js
ordersEndpoint: 'https://script.google.com/macros/s/XXXX/exec',
```

Until this is set, the site works as before (Instagram DM only).

## 3. Set up the order book on your PC

Needs Python 3.9 or newer ([python.org](https://www.python.org/downloads/), tick "Add to PATH").

1. Put `sz_orders.py` and `SZ-Orders.bat` in a folder, e.g. `business project\orders\`.
2. Double-click **SZ-Orders.bat** once. It creates `sz_orders_config.json`.
3. Open that file and fill it in:
   ```json
   { "endpoint": "https://script.google.com/macros/s/XXXX/exec", "key": "the SYNC_KEY" }
   ```
4. Double-click **SZ-Orders.bat** again. It copies new orders into `orders.db`, lists open orders, and prints the sales report.

From a terminal in that folder you can also run:

| Command | What it does |
|---|---|
| `py sz_orders.py pending` | Orders not yet delivered |
| `py sz_orders.py mark SZ-XXXX done` | Mark an order delivered (`cancelled` and `new` work too) |
| `py sz_orders.py report` | Sales: per day, sugar levels, payment, busiest hours, top customers |
| `py sz_orders.py export` | Write `orders.csv` to open in Excel |

## If you change the script later

Edit it in Apps Script, then **Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy**. The URL stays the same.
