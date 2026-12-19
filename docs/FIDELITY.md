# Vignan AI screen review

The supplied PDF contains 23 paired desktop and mobile frames. Native-width reference renders are in design. The source SVGs were unavailable. The implementation uses the PDF for placement and the written specification for accessible type. This is a visual review of block order and responsive layout. Pixel-level equivalence remains unverified.

Browser captures were made against an isolated test database. User names, districts, alert content and acknowledgements in these captures are test inputs. Weather and map responses come from the configured providers. The browser test checks horizontal overflow at 1440, 390 and 360 CSS pixels in English and at 360 in Telugu.

| Page | Reference | Desktop | Mobile | Review |
|---|---|---|---|---|
| / | [PDF frame](../design/01.png) | [1440](screens/01-1440.png) | [390](screens/01-390.png) | MapTiler base map and source time replace sample artwork. Added sign-in path. |
| /sign-in | [PDF frame](../design/02.png) | [1440](screens/02-1440.png) | [390](screens/02-390.png) | Provider-rendered Google control. |
| /sign-up | [PDF frame](../design/03.png) | [1440](screens/03-1440.png) | [390](screens/03-390.png) | Name and password fields, Google control and privacy links. |
| /reset-password | [PDF frame](../design/04.png) | [1440](screens/04-1440.png) | [390](screens/04-390.png) | Reset confirmation requires a valid email link. |
| /onboarding | [PDF frame](../design/05.png) | [1440](screens/05-1440.png) | [390](screens/05-390.png) | Separate mandal, crop and sowing fields with location consent. |
| /home | [PDF frame](../design/06.png) | [1440](screens/06-1440.png) | [390](screens/06-390.png) | Current farm, actual forecast, test advisory and navigation. |
| /weather | [PDF frame](../design/07.png) | [1440](screens/07-1440.png) | [390](screens/07-390.png) | Daily forecast bars, sourced hourly history and data table. |
| /flood-risk | [PDF frame](../design/08.png) | [1440](screens/08-1440.png) | [390](screens/08-390.png) | Local rainfall and discharge ranks with explicit missing inputs. |
| /cyclone | [PDF frame](../design/09.png) | [1440](screens/09-1440.png) | [390](screens/09-390.png) | Archive availability varies. Official forecast path disconnected. |
| /water | [PDF frame](../design/10.png) | [1440](screens/10-1440.png) | [390](screens/10-390.png) | Mid-season rice calculation and unavailable station values. |
| /crops | [PDF frame](../design/11.png) | [1440](screens/11-1440.png) | [390](screens/11-390.png) | Officer review required before crop advice appears. |
| /assistant | [PDF frame](../design/12.png) | [1440](screens/12-1440.png) | [390](screens/12-390.png) | Blank conversation until the farmer submits a question. |
| /alerts | [PDF frame](../design/13.png) | [1440](screens/13-1440.png) | [390](screens/13-390.png) | Isolated test advisory with read, feedback and acknowledgement controls. |
| /settings | [PDF frame](../design/14.png) | [1440](screens/14-1440.png) | [390](screens/14-390.png) | Profile editing, linking, deletion and push availability. |
| /officer | [PDF frame](../design/15.png) | [1440](screens/15-1440.png) | [390](screens/15-390.png) | In-app receipts and approval log, district and mandal selector. |
| /officer/compose | [PDF frame](../design/16.png) | [1440](screens/16-1440.png) | [390](screens/16-390.png) | Separate fields for bilingual messages and actions. |
| /officer/approvals | [PDF frame](../design/17.png) | [1440](screens/17-1440.png) | [390](screens/17-390.png) | Decision note and both actions, isolated pending advisory. |
| /admin | [PDF frame](../design/18.png) | [1440](screens/18-1440.png) | [390](screens/18-390.png) | Test users, role controls, sync history and audit events. |
| /terms | [PDF frame](../design/19.png) | [1440](screens/19-1440.png) | [390](screens/19-390.png) | Draft legal copy in both languages. |
| /privacy | [PDF frame](../design/20.png) | [1440](screens/20-1440.png) | [390](screens/20-390.png) | Draft legal copy in both languages. |
| /offline | [PDF frame](../design/21.png) | [1440](screens/21-1440.png) | [390](screens/21-390.png) | IndexedDB reading view with timestamps and reconnection action. |
| /404 | [PDF frame](../design/22.png) | [1440](screens/22-1440.png) | [390](screens/22-390.png) | Missing page recovery. |
| /error | [PDF frame](../design/23.png) | [1440](screens/23-1440.png) | [390](screens/23-390.png) | Error recovery without a fabricated reference. |
