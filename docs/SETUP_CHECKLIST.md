# Vignan AI · service activation

Keep private settings in v2/.env or the deployment secret store. Never paste API keys in chat or put them into NEXT_PUBLIC variables. Restart the API after changing its environment. Rebuild the frontend for public build-time settings.

| Feature | Input or action required | How to confirm |
|---|---|---|
| Local Crop Doctor | No paid API or dataset. Keep backend/rice_pilot with the project. Use APP_ENV=development for the local experimental heads. | Sign in, visit /doctor, choose the matching crop and try a photo in docs/crop-examples. Production keeps the release gate. |
| Automatic prices | DATA_GOV_IN_API_KEY from [Open Government Data India](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi). Confirm MARKET_RESOURCE_ID and MARKET_STATES. | Admin → Promotions and market data → Fetch prices now. Check the actual price date and source. Verify a second import does not add duplicate quotes. |
| Manual prices | No API key. Import a verified Agmarknet export in Admin → Promotions and market data. | UTF-8 CSV under 2 MB, maximum 2,000 records. Use State,District,Market,Commodity,Variety,Arrival_Date,Min_Price,Max_Price,Modal_Price. Use DD/MM/YYYY and rupees per quintal. No duplicate date, market, commodity and variety. Do not use demo prices for trading decisions. |
| Fire map | The public [NOAA-20 South Asia FIRMS download](https://firms.modaps.eosdis.nasa.gov/content/active_fire/) supplies the regional layer without a key. The old key is unused. | Verify valid coordinates and acquisition times. A response without fires differs from missing coverage. |
| IMD warnings | The [district warning endpoint](https://mausam.imd.gov.in/api/warnings_district_api.php) requires an allowlisted outbound server IP. Obtain IMD approval and provide a district code mapping. | The UI links to official warnings now. Automated district ingestion, matching, expiry and end-to-end verification remain pending. |
| Water monitoring | Official Andhra Pradesh groundwater and reservoir dashboard links are available. Automatic station-level readings need an authorized time-stamped source, station identifiers and district mapping. | Check the date, units, station and source before using a value. Do not infer a farm's well depth from a district mean. |
| Reset email and public deletion | SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD for a STARTTLS account, plus the right CORS_ORIGINS value. | Test receipt, expiry and single-use links on a test account. |
| Web Push | One operator contact email. Use scripts/setup_push.py to create VAPID keys locally after deciding the contact. HTTPS is required outside localhost. | Test opt-in, denied permission, unsubscribe and background delivery on a physical phone. In-app notices are separate. |
| Local assistant | No key. Cloud selection is disabled by default. Only set ENABLE_WATSONX=1 with deliberate operator approval for provider processing and potential charges. | Check a crop symptom, recent check, field task and rainfall question. |
| Existing integrations | Prior checks reached Open-Meteo, OpenWeather, GloFAS, NOAA, MapTiler, Copernicus and IBM IAM. No replacement credentials requested. | Validate OAuth redirects, map restrictions, Watson inference and delivery at the final venue. IAM authentication alone does not verify model access. |

The app does not place orders, file insurance claims or issue official emergency alerts automatically.
