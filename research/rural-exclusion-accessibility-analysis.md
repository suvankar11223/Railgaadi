# Rural Exclusion & Accessibility in Indian Railway Tracking

**Research Date:** August 2026  
**Scope:** Most vulnerable railway passengers — rural, elderly, disabled, feature phone users, non-Hindi speakers

---

## Executive Summary

Indian Railways carries **7.41 billion passengers annually** (FY26) across **7,461 stations** and **69,181 km** of routes. Despite massive digital investments (IRCTC's 66 million registered users, UTS covering 9,120 stations), a significant portion of passengers remain digitally excluded. This document maps the exclusion zones and identifies the highest-impact gaps.

---

## 1. Rural India Railway Usage Patterns

### Scale of Rural Rail Usage

| Metric | Value | Source |
|--------|-------|--------|
| Total annual passengers | 7.41 billion (FY26) | IBEF/Railway Board |
| Daily passenger trains | 13,198 | Wikipedia/IR |
| Total stations | 7,461 | IR Annual Report 2024 |
| Unreserved/general coaches | Attached to most express trains | IR Coaching Stock docs |

### Who Are Rural Railway Passengers?

Rural railway passengers are predominantly:
- **Migrant workers** traveling between villages and cities for employment (construction, agriculture, domestic work)
- **Agricultural traders** moving produce to mandis and wholesale markets
- **Students** commuting to schools/colleges in nearby towns
- **Patients** traveling to district hospitals for medical care
- **Daily wage laborers** using trains for short-distance commutes
- **Elderly visiting family** — often traveling to meet children in cities

### Trains Serving Rural Areas

| Train Type | Purpose | Rural Relevance |
|------------|---------|-----------------|
| **Passenger (slow)** | Short-distance, many halts | Primary rural lifeline — stops at every small station |
| **MEMU** (Mainline Electric Multiple Unit) | Suburban/short intercity | Connects rural towns to district HQ |
| **DEMU** (Diesel Electric Multiple Unit) | Non-electrified rural routes | Serves areas not yet electrified |
| **Jan Shatabdi** | Budget-friendly express | Affordable for rural middle class |
| **Garib Rath** | AC for budget travelers | "Poor man's AC train" |
| **Antyodaya Express** | Unreserved only | Entirely general class — designed for the poorest |

### Unreserved/General Compartment Reality

- **General coaches (UR/GS)** are the most-used class by volume — they carry millions of daily commuters who cannot afford or do not plan reserved travel
- Tickets valid for **24 hours** on any train on a route — designed for flexible, short-hop travel
- Dedicated **passenger trains** may have ALL unreserved coaches
- **UTS app** now covers 9,120 stations with ~2.34 lakh tickets/day, but requires smartphone + GPS — excluding the very people who most need unreserved tickets
- Passengers often **board general coaches without tickets** in rural areas where ticket checking is sparse, creating an informal transport layer

### Key Insight
The "most common rural train passenger" is someone earning ₹200-500/day who travels unreserved, may not have a smartphone, speaks a regional language, and needs station-level information (not just train tracking).

---

## 2. Language Barriers

### India's Linguistic Diversity vs. Railway Systems

India has **22 scheduled languages** and hundreds of dialects. Railway passengers span all of them.

| Language | Speakers (millions) | Railway Relevance |
|----------|---------------------|-------------------|
| Hindi | 600+ | National railway language, app default |
| Bengali | 100+ | Eastern Railway zone |
| Telugu | 85+ | South Central Railway |
| Marathi | 83+ | Central/Western Railway |
| Tamil | 78+ | Southern Railway |
| Gujarati | 56+ | Western Railway |
| Urdu | 50+ | Significant in unreserved travel |
| Kannada | 44+ | South Western Railway |
| Odia | 38+ | East Coast Railway |
| Malayalam | 34+ | Southern Railway |
| Punjabi | 33+ | Northern Railway |
| Assamese | 15+ | Northeast Frontier Railway |

### How Station Names Appear

Station names appear on boards in **three scripts**:
1. **English** (Latin script)
2. **Hindi** (Devanagari script)
3. **Regional language** (local script)

Example: मुंबई छत्रपति शिवाजी टर्मिनस / Mumbai Chhatrapati Shivaji Terminus / मुंबई छत्रपति शिवाजी टर्मिनल

**Problems:**
- Small rural stations may only have **Hindi + English** boards, excluding speakers of Dravidian/NE languages
- App interfaces default to English or Hindi — no easy switch to Odia, Assamese, Bodo, etc.
- Train announcements at small stations are often **only in Hindi and English**, missing local language entirely
- Romanization of Hindi names causes confusion (e.g., "Mughal Sarai" vs "Deen Dayal Upadhyaya Junction" — same station, renamed)

### Official App Language Support

| App | Languages | Notes |
|-----|-----------|-------|
| IRCTC Rail Connect | English, Hindi | Limited to 2 languages |
| NTES (train tracking) | English, Hindi | No regional language option |
| UTS (unreserved tickets) | English, Hindi | GPS requirement adds barrier on top of language |
| RailOne (2025) | English, Hindi | New app, same limitation |

### Key Insight
**80% of India's internet users will access content in vernacular by 2030** (WEF), yet railway apps remain bilingual (English+Hindi). This excludes ~400 million people who speak neither as primary language.

---

## 3. Feature Phone / Low-End Device Usage

### Device Landscape

| Metric | Value | Source |
|--------|-------|--------|
| Total internet subscribers | 918 million (Sept 2023) | TRAI |
| Rural internet penetration | 41.72% | TRAI |
| Urban internet penetration | 110.03% | TRAI |
| Active smartphones in India | ~700 million (2025) | Industry estimates |
| Feature phone users | ~300-350 million | Counterpoint Research |
| Average mobile data consumption | 19.5 GB/month | TRAI/ET |

### The Feature Phone Reality

- **JioPhone** (feature phone with basic apps) has ~100 million users — can run Jio apps but not full Android apps
- **2G/3G networks** still cover many rural areas where 4G is spotty
- Feature phones **cannot run** IRCTC, NTES, or UTS apps
- USSD-based services (like *99# for banking) exist for railway inquiries but are **extremely limited**

### How Feature Phone Users Currently Track Trains

1. **SMS-based inquiry** — Send train number to 139 (Indian Railways' SMS service)
   - Returns basic status in text format
   - Limited to current train position, not real-time
   - Requires knowing the exact train number

2. **IVRS (Interactive Voice Response)** — Call 139
   - Automated voice system in Hindi/English
   - Slow, frustrating, often drops
   - Cannot provide visual tracking

3. **Station display boards** — Physical LED boards at stations showing train arrival/departure
   - Only useful if you're already at the station
   - Small stations may have non-functional or absent displays

4. **Station master inquiry** — Asking staff directly
   - Still the primary method in rural India
   - Unreliable — staff may not have real-time info either

### Data Consumption Concerns

| App | Approx. Data per Session | Notes |
|-----|--------------------------|-------|
| IRCTC Rail Connect | 2-5 MB per lookup | Heavy due to images, ads |
| NTES | 1-3 MB per query | Moderate |
| UTS | 3-8 MB | GPS-heavy, image-rich |
| RailRadar (web) | 5-10 MB | Map visualization |
| SMS (139) | ~1 KB | Negligible |
| IVRS call | Voice call charges only | No data needed |

### Key Insight
A rural worker with a ₹500 feature phone and ₹150/month data plan **cannot use any railway tracking app**. The SMS service (139) is their only digital option, and it's text-only, delayed, and requires knowing train numbers.

---

## 4. Accessibility for Elderly and Disabled Passengers

### Current Accessibility Features

| Feature | Status | Notes |
|---------|--------|-------|
| Wheelchair availability | Available at major stations | Rare at small/rural stations |
| Escalators/elevators | Major stations only | ~100 stations have been redeveloped |
| Braille signage | Being introduced | Limited implementation |
| Tactile path guidance | Pilot stages | Not widespread |
| Disability concession | 75% discount for disabled + companion | Requires UDID card |
| Senior citizen concession | Was 40% (now suspended since 2020) | Major blow to elderly |
| Divyangjan coaches | Some trains | Accessibility varies |

### What's Missing for Visually Impaired

1. **No screen reader support** in official railway apps (IRCTC, NTES, UTS)
   - Apps use custom UI components that don't follow WCAG standards
   - No ARIA labels, no semantic HTML in web versions
   - Android TalkBack/VoiceOver cannot navigate railway apps effectively

2. **No audio-based train tracking**
   - No app provides spoken train status announcements
   - IVRS (call 139) is the only audio option — and it's clunky

3. **Station navigation**
   - No audio wayfinding at stations
   - Braille on platform signs is minimal
   - No app guides visually impaired passengers through station layout

4. **Ticket booking**
   - IRCTC website/app is not WCAG 2.1 compliant
   - CAPTCHA requirements create barriers
   - No voice-based booking option

### What Elderly Passengers Struggle With

1. **Smartphone dependency** — All modern features require smartphones
2. **Small text and complex UI** — Apps designed for young, tech-savvy users
3. **Aadhaar authentication** — Now required for Tatkal, confusing for elderly
4. **Online-only processes** — Tatkal booking is 10 AM online rush — elderly can't compete
5. **Cancellation/refund complexity** — Digital-only refund processes
6. **Senior citizen concession suspended** — No financial relief since 2020
7. **Platform changes** — No real-time notification of platform changes for elderly waiting

### Key Insight
The railway digital ecosystem is designed for a **25-45 year old urban smartphone user**. A 65-year-old visually impaired person from a small town is essentially invisible to this system.

---

## 5. Station Information Gaps

### What Apps Currently Show

| Information | Shown in Apps? | Notes |
|-------------|----------------|-------|
| Train schedule | Yes | NTES, RailRadar |
| Live train status | Yes | NTES, WhereIsMyTrain |
| Platform number | Partially | Only after chart preparation |
| Station facilities (water, toilets) | **NO** | Completely absent |
| Waiting room availability | **NO** | Not digitized |
| Cloakroom/luggage storage | **NO** | Not digitized |
| Food stalls/vendors | Partially | IRCTC e-catering only at major stations |
| Wheelchair availability | **NO** | Not tracked digitally |
| Medical facilities | **NO** | First aid rooms not listed |
| Parking availability | **NO** | Not digitized |
| Exit points/last-mile info | **NO** | No integration |

### How Passengers Find Station Information Currently

1. **Ask other passengers** — Still the #1 method
2. **Station staff** — If available and willing
3. **Physical signage** — Often in Hindi/English only, may be damaged
4. **Google Maps** — Some stations appear, but facilities data is sparse
5. **Word of mouth** — "Third platform ke paas pani hai" (water is near platform 3)

### Is This Data Available from Indian Railways?

**Partially.** Indian Railways has internal databases of:
- Station categories (NSG 1-6, SG 1-3, HG 1-3) — determines minimum amenities
- Facility audits — done periodically but not publicly accessible
- Amenity codes in station databases — not exposed via APIs

**The data exists internally but is NOT available via any public API or app.**

### Key Insight
A passenger arriving at an unfamiliar rural station has **zero digital help** to find water, toilets, waiting rooms, or exits. This is a critical information gap that directly affects vulnerable passengers (elderly, women, disabled).

---

## 6. Last-Mile Connectivity

### Current Reality

| Mode | Availability | Digital Info? |
|------|-------------|---------------|
| Auto-rickshaw | Available at most stations | **NO** — no real-time info |
| Cycle-rickshaw | Common in small towns | **NO** |
| E-rickshaw | Growing in UP, Bihar, Delhi NCR | **NO** |
| Bus connectivity | Varies wildly | **NO** — no bus-rail integration |
| Ola/Uber | Tier 1-2 cities only | Partial — app shows availability |
| Walking | Often necessary in small stations | **NO** — no station-to-town maps |
| Shared autos | Common in rural areas | **NO** |
| Tonga/horse cart | Still exists in parts of UP, Bihar | **NO** |

### The Last-Mile Information Desert

- **No railway app** provides auto-rickshaw availability or fare estimates
- **No integration** between railway and state transport corporation bus schedules
- **No station area maps** showing exits, nearby landmarks, transport stands
- **Night arrival** is particularly dangerous — passengers don't know if transport is available
- **Women passengers** face safety concerns with unknown transport options at night
- **Disabled passengers** have no info on accessible transport from station

### Key Insight
The railway journey doesn't end at the platform. For rural passengers, the **station-to-destination** gap is where they're most vulnerable — to exploitation by auto drivers, to safety risks at night, and to confusion in unfamiliar towns.

---

## 7. Data Consumption & Device Constraints

### India's Data Economics

| Metric | Value |
|--------|-------|
| Average mobile data consumption | 19.5 GB/month |
| Mobile data cost | 0.65% of average salary |
| Cheapest data plan | ₹149-199/month for 1-2 GB/day |
| 2G/3G coverage in rural areas | ~60-70% |
| 4G coverage in rural areas | ~50-60% (improving) |
| Feature phone data capability | 2G only (EDGE/GPRS) |

### Acceptable Data Usage for Rail Tracking

For a rural user with 1.5 GB/day limit:
- **SMS-based inquiry**: ~1 KB (negligible) — **acceptable**
- **IVRS call**: Voice charges only — **acceptable**
- **NTES app query**: 1-3 MB — **acceptable** (if smartphone available)
- **IRCTC booking**: 2-5 MB — **acceptable** (if smartphone available)
- **RailRadar live map**: 5-10 MB per session — **heavy** for daily use
- **WhereIsMyTrain**: 2-4 MB — **moderate**
- **Continuous GPS tracking**: 10-20 MB/hour — **unacceptable** for limited data

### What's Feasible

| Approach | Data Usage | Feasibility |
|----------|------------|-------------|
| SMS alerts on delay | <1 KB per alert | High — works on any phone |
| USSD-based status check | <1 KB | High — if railway implements |
| Missed call for train status | Free (call back) | Medium — requires infrastructure |
| WhatsApp bot | 50-100 KB per interaction | Medium — WhatsApp is ubiquitous |
| Lightweight web app | 200-500 KB per page load | Medium — needs smartphone |
| Full native app | 5-15 MB per session | Low — too heavy for feature phones |

### Key Insight
The most data-efficient solutions (SMS, USSD, missed call) are also the most accessible to the most vulnerable users. Yet the railway digital strategy has invested primarily in heavy smartphone apps.

---

## 8. Impact Analysis: What Features Help Most Vulnerable Users

### Priority Matrix

| Feature | Vulnerable Group | Impact | Data Cost | Implementation Difficulty |
|---------|-----------------|--------|-----------|--------------------------|
| **SMS train status alerts** | Feature phone users, rural | ★★★★★ | <1 KB | Low |
| **IVRS in regional languages** | Elderly, non-Hindi speakers | ★★★★☆ | Voice call | Medium |
| **Station facility data** | All passengers, disabled | ★★★★★ | <100 KB | Low (data exists) |
| **Last-mile transport info** | Rural, women, disabled | ★★★★★ | <500 KB | Medium |
| **Multilingual app UI** | 400M+ vernacular speakers | ★★★★★ | Same as current | Medium |
| **Audio-based train tracking** | Visually impaired, elderly | ★★★★☆ | <1 KB | Medium |
| **WhatsApp/Telegram bot** | Everyone with basic phone | ★★★★☆ | <100 KB | Low |
| **Screen reader compatible UI** | Visually impaired | ★★★★☆ | Same as current | Medium |
| **Large font / high contrast mode** | Elderly, low vision | ★★★★☆ | Same as current | Low |
| **Offline station maps** | Rural, first-time travelers | ★★★★☆ | 0 (cached) | Medium |
| **Platform change alerts (SMS)** | Elderly, disabled | ★★★★★ | <1 KB | Low |
| **Auto-rickshaw fare estimates** | Rural, women | ★★★☆☆ | <200 KB | High |
| **Bus-rail integration** | Rural connectivity | ★★★★☆ | <500 KB | High |
| **Voice-based booking** | Illiterate, elderly, disabled | ★★★★★ | Minimal | High |

### Top 5 Highest-Impact Features (Ranked by Lives Affected)

1. **SMS-based delay/arrival alerts** — Reaches 300M+ feature phone users instantly
2. **Station facility information** (water, toilets, waiting rooms, exits) — Available to ALL passengers
3. **Multilingual support** in all apps (minimum: 12 major languages) — Unlocks digital rail for 400M+
4. **Last-mile transport information** — Solves the station-to-destination gap
5. **Platform change SMS notifications** — Prevents confusion for elderly/disabled at stations

---

## 9. Systemic Issues

### The Digital-Only Assumption

Indian Railways has progressively moved services online:
- UTS app for unreserved tickets (but requires smartphone + GPS)
- Online Tatkal booking (but requires internet + speed)
- E-catering (but requires app + digital payment)
- Grievance redressal online (but requires digital literacy)

**Each digitization step inadvertently excludes the most vulnerable.**

### The Rural-Urban Infrastructure Gap

| Aspect | Urban Station | Rural Station |
|--------|--------------|---------------|
| Staffing | Adequate | Often understaffed |
| Display boards | LED, functional | May be absent/broken |
| Waiting rooms | Multiple, AC/non-AC | One basic room (if any) |
| Water/toilets | Available | Often non-functional |
| Ticket counters | Open | May close early |
| WiFi | Available at 1,100+ stations | Almost never |
| Security | RPF presence | Minimal |
| Lighting | Adequate | Often poor |
| Accessibility features | Some | None |

### The Senior Citizen Concession Suspension

Since November 2020, the **40% concession for senior citizens** has been suspended. This was a critical financial lifeline for elderly passengers, many of whom are from rural areas and travel to meet family. Restoration has been demanded repeatedly but not implemented.

---

## 10. Recommendations for Maximum Impact

### Immediate (0-6 months, low cost)

1. **Station facility database** — Digitize existing internal data on water, toilets, waiting rooms, exits at all 7,461 stations. Expose via simple API.
2. **SMS delay alerts for all trains** — Extend existing NTES data to SMS alerts. Passengers opt-in by sending train number to 139.
3. **Platform change SMS notifications** — Critical for elderly and disabled. Send SMS when platform changes.
4. **WhatsApp bot for train status** — WhatsApp has 500M+ users in India. A simple bot showing train status on demand costs almost nothing in data.
5. **Large font / high contrast mode** in existing apps.

### Medium-term (6-18 months)

6. **Multilingual app support** — Minimum 12 scheduled languages for IRCTC, NTES, UTS.
7. **Station facility information** in apps — Show water, toilets, waiting rooms, exits, transport stands.
8. **Last-mile transport information** — Auto-rickshaw stands, bus routes, walking maps from station.
9. **Screen reader compatible redesign** of NTES and IRCTC apps (WCAG 2.1 AA compliance).
10. **Audio train status** — Allow passengers to call and hear spoken train status in their language.

### Long-term (18+ months)

11. **Offline-first lightweight app** — Works on 2G, caches station data, minimal data usage.
12. **Voice-based booking** — "Mujhe Kal Mumbai se Delhi ka ticket chahiye" (I need a ticket from Mumbai to Delhi tomorrow).
13. **Integrated rural transport** — Connect railway data with state bus corporations.
14. **Restore senior citizen concession** — Financial relief for the most vulnerable.
15. **Common Service Centre integration** — Use existing 4 lakh+ CSCs in rural India as railway booking/tracking points.

---

## 11. Data Sources

| Source | URL | Content |
|--------|-----|---------|
| Indian Railways Wikipedia | en.wikipedia.org/wiki/Indian_Railways | Network stats, rolling stock, services |
| Rail Transport in India | en.wikipedia.org/wiki/Rail_transport_in_India | Network, suburban systems, classes |
| IRCTC Wikipedia | en.wikipedia.org/wiki/IRCTC | Ticketing, services, patronage |
| IBEF Railways Report | ibef.org/industry/indian-railways | Market size, investments, initiatives |
| Internet in India | en.wikipedia.org/wiki/Internet_in_India | Connectivity, data costs, digital divide |
| Digital India | en.wikipedia.org/wiki/Digital_India | Rural connectivity, digital literacy |
| NTES Wikipedia | en.wikipedia.org/wiki/National_Train_Enquiry_System | Train tracking system |
| TRAI Reports | trai.gov.in | Telecom subscription data |
| Railway Board Annual Report | indianrailways.gov.in | Official statistics |

---

## Conclusion

The most vulnerable Indian railway passengers — rural workers, elderly, disabled, non-Hindi speakers, feature phone users — are systematically excluded from the digital railway ecosystem. The exclusion is not malicious but structural: apps assume smartphones, English/Hindi literacy, continuous internet, and urban familiarity.

**The highest-impact interventions are also the lowest-cost:** SMS alerts, station facility data, multilingual support, and WhatsApp bots. These reach the people who need help most, on the devices they already own, in the languages they speak.

The railway system's greatest strength — **its universality, serving every corner of India** — becomes a weakness when the digital layer only serves the top 30% of passengers by income and digital access.
