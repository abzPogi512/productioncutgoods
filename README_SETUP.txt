CUT GOODS INVENTORY SYSTEM — REVISED VERSION
=============================================

This version has NO barcode scanner or barcode lookup. Product lookup is by autonumber only.

PRODUCT MASTER HEADERS (9 fields)
---------------------------------
autonumber
jonumber
style
bundle number
quantity
size
color
unit
conumber

"bundle" and "bundle number" are one field only: bundle number.
There is only one color field.

INVENTORY TRANSACTION HEADERS
-----------------------------
timestamp, sessionID, scannedBy, auditor, autonumber, jonumber, style,
bundle number, master quantity, actual quantity, size, color, unit,
conumber, category, line, remarks

A. CREATE GOOGLE SHEETS
-----------------------
1. Create a new Google Spreadsheet.
2. Extensions > Apps Script.
3. Paste Code.gs into the editor and save.
4. Run setupInventorySystem() once and authorize.
5. Two tabs are created: Product Master and Cut Goods Inventory.
6. Add product rows under the Product Master headers. Autonumbers should be unique.
   If autonumbers contain leading zeroes, format that column as Plain text.

For a previously created database, this setup adds missing columns to the end and
does not delete/reorder existing data. For the exact new column order, use a new
blank spreadsheet or manually arrange headers after backing up your data.

B. DEPLOY APPS SCRIPT
---------------------
1. Deploy > New deployment > Web app.
2. Execute as: Me.
3. Who has access: Anyone.
4. Deploy, authorize, and copy the URL ending in /exec.
5. After future Code.gs changes, Manage deployments > Edit > New version > Deploy.

C. DEPLOY NETLIFY FRONTEND
--------------------------
1. Extract this ZIP and deploy the extracted folder to Netlify.
2. In Netlify Site configuration > Environment variables, add:
   GAS_WEB_APP_URL = your Apps Script Web App /exec URL
3. Trigger a new Netlify deploy.

D. USE THE APP
--------------
1. Open the Netlify HTTPS URL.
2. Enter Person Scanning and Auditor once; click Start Inventory Session.
3. Enter autonumber and click Find Product.
4. The app displays all Product Master fields:
   autonumber, jonumber, style, bundle number, quantity, size, color, unit, conumber.
5. Enter Actual quantity in pieces; select category (Preprocess, Preparatory,
   Finished Goods, Others); enter Line and optional Remarks.
6. Click Save Inventory Count.
7. View My Auditor Records to see saved records for the active auditor.
8. Close Inventory Session when finished.

The saved inventory row includes the fetched bundle number, size, color and conumber,
as well as the other master fields and the actual counted quantity.

NOTES
-----
- The app uses sessionStorage to retain scanner and auditor names for the active tab.
- Duplicate autonumber saves are blocked within the same session.
- Camera/barcode-scanning code and controls are not included.
- The Apps Script endpoint is public when deployed with Anyone access. Keep the URL
  private and restrict access to the Netlify site as appropriate for your workplace.


E. MANUAL PRODUCT INFORMATION ENTRY
-----------------------------------
The Product Information fields are editable after a successful autonumber lookup.
If no matching product is found (or the product details are not available), click
"Enter Product Information Manually". Enter the autonumber and any available product
details directly in the form. The inventory transaction will save the entered values
to Cut Goods Inventory. This manual entry does not automatically add a new row to
Product Master; add it there separately if you want it available for future lookups.
