# Introduction Lottie artwork

The edited files in `maskot/introduction/` are the source of truth. Run `python3 scripts/sync_onboarding_assets.py` to bundle compatible copies in `web/public/lottie/introduction/` and `mobile/assets/lottie/introduction/` without a third-party runtime request.

| Local file | Creator / source |
| --- | --- |
| `health_welcome.json` | [Health — mohamed](https://lottiefiles.com/free-animation/health-LJlzyCdlbn) |
| `doctor_patient.json` | [Medical Doctor Helps Patient — Olivia](https://lottiefiles.com/free-animation/medical-doctor-helps-patient-delQdDSVTK) |
| `document_scan.json` | [Scanner — Kate Koltunova](https://lottiefiles.com/free-animation/scanner-HclIAH7oFv) |
| `emergency_ambulance.json` | [Ambulance — Ishaan Sharma](https://lottiefiles.com/free-animation/ambulance-T2n8f2iGPl) |
| `privacy_security.json` | [Security — Mahendra](https://lottiefiles.com/free-animation/security-IFgg3kUYXZ) |

These are locally edited versions of the animations listed above. The sync script removes a duplicated alpha value from some color arrays for Flutter compatibility without changing the artwork.

License terms: [Lottie Simple License](https://lottiefiles.com/page/license). Please preserve this attribution and license note when redistributing the app or its assets.
