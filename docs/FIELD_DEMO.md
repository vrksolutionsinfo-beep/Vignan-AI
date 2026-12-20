# Hackathon field demo and release checklist

## What judges should see in 90 seconds

1. **0–15 seconds** Open a demo farm with rice at mid-season. Switch to Telugu. State the decision clearly. “How much water could this field need, and what should I check before I act?”
2. **15–40 seconds** Open Water. Show the forecast source and date. Enter the measured area. For a clearly labelled test case, 5 mm reference ET × 1.2 − 2 mm rain gives a 4 mm estimated daily deficit. A half-hectare field has 5,000 m², giving 20,000 L. This is a volume estimate. Actual savings require measured baseline and actual irrigation.
3. **40–65 seconds** Open Crop Doctor. Compare observed rice symptoms with the university guide. Show the privacy choice and uncertainty. Run the [experimental rice classifier](RICE_PILOT.md) on the held-out brown spot example, then show an unsupported case. For an alternative, select Tomato and upload Tomato-early_blight.jpg from the [demo pack](CropDoctor-examples.zip). Show the symptom check, next action and source. Explain that the [example images](FIELD_CROP_RESULTS.md) were chosen from successful uploads. Distinguish the manual guide from model output.
4. **65–80 seconds** Record a calendar inspection and show how to capture a second observation. Demonstrate the ledger only if the farmer has a real expense.
5. **80–90 seconds** Show one result from an actual trial, or label the trial as planned. Show the difference between forecast, observation and advice.

## How a competitor would challenge the pitch

[Plantix](https://www.plantix.net/en/) already advertises photo diagnosis and treatment. India's [Agriculture Ministry annual report](https://www.agriwelfare.gov.in/Documents/AR_Eng_2024_25.pdf#page=46) describes NPSS and Kisan e-Mitra. A photo upload and chat box alone are weak differentiators. The opportunity is a Telugu-first decision that combines a local observation, transparent water calculation, farmer action and measured follow-up.

| Judge question | Credible proof |
|---|---|
| Where is the AI? | Show the actual active model version, known limits and held-out outcomes. The water equation and manual guide are deterministic. The local assistant retrieves a prior scan or a task. Optional Watson selection is disabled by default. |
| What if I upload a healthy plant or a random object? | Include healthy, look-alike deficiencies, insects and non-leaf negatives in the evaluation. Show rejection rates. Image quality filters alone cannot identify a plant. |
| How much water do you save? | Measure flow × runtime or meter readings on comparable fields. Record area, crop, stage, rainfall, yield and intervention dates. Report litres per hectare and yield per cubic metre. Do not equate net deficit with savings. |
| Can farmers trust recommendations? | Display source, review date, language, missing inputs and confidence. Test comprehension by asking farmers to explain the next action in their own words. |
| What if the network fails? | Rehearse a disconnected session, label cached timestamps and keep an offline recording. Do not promise fresh forecasts or queued photo uploads. |

## Production diagnosis requirements

The path is backend/growth.py → active_model → infer → decide → guidance. The farm crop string must match the registered model. The approved knowledge label must match the output. A working IBM text account cannot substitute for either.

1. Start with rice in one district. Specify supported varieties, diseases, healthy and other classes. Obtain permission for labelled field photos and a written label definition. Include different phones, light, stages, weather and locations. Keep a separate unseen test set by farm and season.
2. Follow ml/README.md. Prepare grouped splits, train and export ONNX. Record exact class order, input size, normalization, temperature and file digest. Include a confusion matrix, false reassurance rate, abstention rate, per-class recall, calibration and latency on the intended hardware.
3. Register under Admin → Crop Doctor models. Current defaults require at least 85% top-1 accuracy, calibration error below 0.08 and at least 100 field test photos plus 75% recall per gated disease class. Healthy, other, unclear and background are excluded from the per-class gate. Evaluate those separately. Check the saved artefact with real photos before activation.
4. Publish reviewed English and Telugu guidance for every supported diagnosis, including look-alikes, immediate nonchemical steps, recheck time, escalation criteria and sources. Keep chemical instructions subject to local crop registration, label and expert checks. A curated library can serve farmers automatically after publication.
5. Run a blind demonstration with previously unseen examples. Do not tune thresholds on the held-out set. A hosted alternative requires a licensed image endpoint, supported crops, class mapping, secure server credentials, explicit image-transfer consent, retention terms and a comparable local evaluation.

## Field references and next experiments

The symptom comparisons use [TNAU rice nursery management](https://www.agritech.tnau.ac.in/expert_system/paddy/nurserymgmt.html) and [Colorado State University tomato early blight](https://extension.colostate.edu/resource/tomato-early-blight/). Have a local agronomist and Telugu-speaking farmers check wording before public distribution.

[FAO 56](https://www.fao.org/4/X0490E/x0490e0a.htm) explains the crop coefficient method. The app rounds the daily balance, floors it at zero and assumes all forecast rain is useful. It omits carry-over, runoff, percolation and standing water. For irrigated rice, prototype a field tube measurement with a flowering-stage safeguard using [ICAR-NRRI guidance](https://www.icar-nrri.in/wp-content/uploads/2023/05/Climate-Smart-Agricultural-Tech..pdf#page=148). Validate locally before automating a pump decision.

## Priorities

- **Before judging** Confirm model availability and actual coverage. Rehearse denied permissions, a bad photo and missing weather. Hide or clearly mark empty market and hydrology panels. Keep test identities separate. Ensure secrets and uploaded media stay outside Git.
- **Next pilot** Measure time to first useful action, percent completing a follow-up, mistaken high-confidence outputs, percentage of unsupported crops and median response time. Record the denominator and sample selection. Interview Telugu speakers on low-cost phones.
- **Before public deployment** Add staff jurisdiction checks, access logs, upload limits, cache isolation checks, data retention, deletion tests, provider outage monitoring and independent agronomic validation. Run database migrations and backup restoration on staging. Keep approvals for public broadcasts and published treatment content.
