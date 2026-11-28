# AI leave parser test (TL-25)

Goal: find out early if an LLM or a rules approach can turn text like "off next Friday afternoon" into date, hours and leave type.

## Sample phrases (get 20 from the BA, include vague ones)
| # | Phrase | Expected date | Expected hours | Expected type | LLM result | Rules result |
|---|---|---|---|---|---|---|
| 1 | off next Friday afternoon | | 4 | | | |

## Results
- Accuracy (LLM): __ / 20 · Accuracy (rules, e.g. chrono-node): __ / 20
- Average response time: ______ · Cost per 100 requests: ______
- Decision and fallback: ______
- Do we need Python? ______
