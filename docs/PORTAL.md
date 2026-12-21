# Vignan AI portal design and data

## Public website audit

This review covers the public websites and available interactions. It does not measure conversion rates, field outcomes or competitor usability with recruited participants. The local 2.0 screen review and written brief informed the route coverage. The original PDF was absent from this checkout.

| Reference | Observed approach | Decision for Vignan AI | What to check |
| --- | --- | --- | --- |
| [Plantix](https://plantix.net/en/) | Leads with photo diagnosis and routes many actions to app installation. The library has its own route. | Offer a camera shortcut on phones and a photo explanation on desktop. Keep the chosen tool through sign-in. | Tap Crop Doctor as a guest. Check sign-up retains the intended destination. |
| [AgroStar](https://corporate.agrostar.in/) | Groups advisory, inputs, access and sales under solutions, with company news prominently displayed. | Put prices beside planting history and separate editorial news from official warnings. | Compare a reported price, identify its market and date, then find the IMD link. |
| [Cropin](https://www.cropin.com/) | Large platform and industry menus support professional buyers. | Give farm and staff workflows separate navigation. Keep role management, reviews and authoring out of public navigation. | Verify role checks via direct URLs and API requests. |
| [Windy](https://www.windy.com/) | The map, zoom and units lead the experience. | Combine a geographic layer with a readable text summary and a city selector. Show measurements at known points. | Change the layer, withdraw location access, and navigate without using map gestures. |
| [IMD Amaravati](https://mausam.imd.gov.in/amaravati/) | Separates district warnings, nowcasts, observations and forecasts. | Keep official warnings distinct from experimental flood screening and editorial headlines. | Missing data should stay unknown. Always retain an official source link. |
| [e-NAM](https://www.enam.gov.in/web/dashboard/live_price) | Detailed commodity and market price lookup. | Provide a short regional summary then link to the full source. | Confirm units, dates, source, commodity and variety before interpreting any quote. |

Desktop replaces the rotating introduction and app directory with regional conditions, prices, seasonal planning, crop diagnosis, agriculture news and official bulletins. Mobile keeps quick actions and five persistent destinations. The 37 existing routes retain bilingual navigation and use the shared light glass, midnight and cyan palette. Test both languages at narrow widths, including keyboard navigation and reduced motion.

## Location and sources

- The homepage starts a browser location watch. Browsers require a secure origin and permission. Manual city selection, stopping tracking or leaving the page clears the watch. The public location is held in memory and never updates a saved farm. Weather requests use coordinates rounded to three decimals. Exclude query strings from access logs. Unsupported locations, missing permission or location errors leave city selection available. The map has a single marker for the closely spaced Vijayawada, Guntur and Amaravati group. All eight cities are individually selectable.
- The static relief was shaded and cropped from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on 21 December 2026, with [terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Administrative outlines were adapted from [geoBoundaries India ADM1](https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/) by DataMeet India under [CC BY 2.5 India](https://creativecommons.org/licenses/by/2.5/in/). The terrain and outlines are cartographic context. Only city point labels represent weather. Street mode uses OpenFreeMap with OpenStreetMap attribution.
- The regional Open-Meteo request batches eight city points, checks their observation times and refreshes at ten-minute intervals. Personal weather uses the public intelligence endpoint. Flood screening is experimental. Follow official warnings.
- Public market quotes come from the existing Agmarknet sync. The query returns a recent report per commodity in Andhra Pradesh for the last seven calendar days, excluding samples, admin uploads and future dates. Specific market comparisons and alerts stay behind sign-in.
- Relevant Google News RSS links use a fixed language and region query. Only dated links from the past week are displayed. News is editorial. Visit IMD for warnings. No news key or cloud passage selector is used.
- Supabase, sign-in, mail and locally generated Web Push keys retain their infrastructure roles. Optional data-provider credentials are limited to weather and market prices. Crop Doctor uses its existing pilot models. The assistant routes questions locally.

## Local crop planner

Training uses the supplied Indian crop production CSV. The snapshot contains 9,628 Andhra Pradesh rows before filtering. It ends in 2014 for Andhra Pradesh. It uses 13 historical districts. City defaults use the corresponding historical geography. GPS does not infer district boundaries. Check the district selector before interpreting a result.

Run `python ml/train_ap_planner.py path/to/data.csv` to reproduce the local JSON artifact. The model estimates categorical area shares for eight supported crops within each district and season. It uses positive reported hectares in Kharif and Rabi, normalizes each year's observed area, and weights years with a five-year half-life. Whole-year records are excluded. Missing crop observations and reporting changes can bias the result. Only the top three shares are displayed.

Training through 2011 identified the largest recorded area crop among those eight in 66 of 78 district-season-years during 2012–2014. An always-rice comparison scored 44 of 78. The shipped artifact is refit through 2014. These results measure historical ranking only. They cannot establish present-day suitability, profitability, yield, or individual farm outcomes. More recent public records and field validation are needed for those decisions.


## GPS place names

The on-device directory is derived from [GeoNames cities500](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The extract keeps Indian populated places, excluding neighbourhoods, abandoned and historical entries. It contains coordinates, ASCII names and available Telugu alternatives. The eight curated AP labels take precedence for matching names. Distances are approximate. Within 5 km including reported uncertainty, the closest centre supplies the label. Elsewhere a nearby label is qualified or coordinates are displayed. These names do not establish district jurisdiction or change the farm record.

## Annual district yield evaluation

Run `python ml/train_district_yield.py "path/to/ICRISAT-District Level Data.csv"` with NumPy installed. The model file in ml/district-yield.json contains fitted intercepts and slopes, validation errors and held-out scores. The planner serves precomputed one-year-ahead comparisons locally, without exposing the CSVs or invoking another service.

The supplied ICRISAT file has 5,594 district-year records, 80 columns and coverage from 2000 through 2017. The crop production file contains 246,091 rows and seven columns. Its Andhra Pradesh seasonal records end in 2014. The two sources are modeled separately. Annual observations are never duplicated as seasonal records. S.P.S. Nellore, Ananthapur and Kadapa YSR are displayed using the planner names SPSR Nellore, Anantapur and Kadapa. Historical boundaries can differ between sources.

Training uses records across the supplied states, grouped by crop and district. Rows require positive reported area and yield, a prior year and at least five past yields. Excluding zeros can underrepresent crop failures. In order, features are previous yield, trailing three- and five-observation means, historical median and mean, and trailing five-observation standard deviation. Training covers target years through 2011. Validation in 2012–2014 selects the ridge penalty per crop by mean absolute error. Coefficients are then fitted through 2014. In the rolling 2015–2017 backtest, earlier years' actual yields become available before predicting each next year. No same-year output or area enters the predictors.

| Andhra Pradesh crop | Test observations | Ridge MAE | Historical median MAE | Previous year MAE |
|---|---:|---:|---:|---:|
| Rice | 33 | 318.27 | 530.90 | 351.82 |
| Maize | 33 | 1010.52 | 1248.03 | 1083.98 |
| Groundnut | 33 | 332.59 | 703.58 | 412.48 |
| Cotton | 33 | 79.50 | 137.14 | 103.28 |
| Bengal gram | 27 | 248.04 | 248.04 | 225.95 |

All errors are kg/ha. The UI uses the previous-year estimate for Bengal gram after inspecting the comparison, so the displayed mix has no independent test score. Two districts lack comparable ICRISAT history and Bengal gram coverage is partial. The annual display does not change with the seasonal filter. No extrapolation to the current season is supported.
