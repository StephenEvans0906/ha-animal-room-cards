Sample files for the spreadsheet import tests (test189). All made-up data in common hobbyist layouts; none of them claims
to be a particular app's export format (no app's export headings could be confirmed: docs/playbook/import-research.md).
When a real export from an app is confirmed, add it here with its preset and a test.
- google-sheets-export.csv: a hobbyist's Google Sheets log saved as CSV (title row, blank tank cells, Y/N, %, a TOTALS row)
- excel-windows-semicolon.csv: Excel on a European Windows PC (semicolons, decimal commas, D.M.Y dates, °C, Windows-1252)
- long-reef-log.csv: one value per row with units (dKH, meq/L, ppm, ppb, SG, °C), as reef controllers and ICP sheets give
- purchases.tsv: a tab-separated purchases list (item, cost, quantity, where)

Controller, monitor and ICP samples (test2085, test2086; 2026-12-25). Made-up readings in the layouts these exports are
described as using. The vendors' pages (neptunesystems.com, ghl.biz, seneye.com, hannainst.com, triton.de,
atiaquaristik.com, oceamo.com) were blocked by the network allow-list, so **every heading here is a guess**; the importer's
heading matcher is tolerant on purpose (see docs/playbook/import-research.md, "Controller, monitor and ICP files"):
- apex-fusion-datalog.csv: Date with time in one cell, a column per probe (Tmp, pH, ORP, Salt, Alkx4, Cax4, Mgx4), power columns (Amp_3, Watts_3)
- ghl-profilux-export.csv: semicolons, decimal commas, D.M.Y dates and a Time column, °C, numbered probes (Temp 1, pH 1, Redox 1, Conductivity 1)
- seneye-export.csv: ISO timestamps, °C, NH3 (free ammonia), light columns (Lux, PAR, Kelvin)
- hanna-lab-export.csv: one value per row (Date, Time, Meter, Parameter, Value, Unit), morning and evening alkalinity
- icp-triton-style.csv: title rows with the sample date, then Element, Symbol, Result, Unit, Min, Max; "<0.5" and "n.d." values
- icp-ati-style.csv: semicolons, decimal commas, "Name (Symbol)", a Target range and a D.M.Y Date column
- icp-oceamo-style.csv: one row per sample, one column per element symbol with its unit (mg/L or µg/L)
