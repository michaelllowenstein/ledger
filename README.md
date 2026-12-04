# Ledger financial calculator

Seven calculators in static HTML, CSS and vanilla JavaScript. There are no runtime dependencies, external services, or build requirements for the modular edition.

## Run locally

Open `financial-calculator.html` directly in a browser to use the standalone edition offline.

To run the modular edition, extract `financial-calculator.zip` and open a terminal in the extracted `financial-calculator` folder. On WSL2 Debian, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows PowerShell with the Python launcher, run:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Open [http://localhost:8000](http://localhost:8000). The modular edition loads native JavaScript modules over HTTP.

## Deploy both editions to Vercel

1. **Prepare the repository.** Copy the standalone HTML into the extracted project alongside `index.html`. Use this folder as the repository root.

   ```text
   financial-calculator/
   ├── index.html
   ├── financial-calculator.html
   ├── styles.css
   ├── src/
   │   ├── app.mjs
   │   ├── calculators.mjs
   │   ├── chart.mjs
   │   └── finance.mjs
   └── README.md
   ```

2. **Import the repository.** Push it to GitHub. In Vercel, choose **Add New → Project** and import the repository.
3. **Configure the project.** Use the values below. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)

   | Setting | Value |
   | --- | --- |
   | Framework Preset | **Other** |
   | Root Directory | Repository root, or `financial-calculator` if the app is in a subfolder |
   | Build Command | Turn on **Override** and leave the field empty |
   | Output Directory | Turn on **Override** and enter `.` |
   | Environment Variables | Leave empty |

4. **Deploy and verify.** Click **Deploy**. Open both paths on your assigned Vercel domain and run the checks below.

   | Edition | Entry path | Example calculator link |
   | --- | --- | --- |
   | Modular | `/` | `/#retirement` |
   | Standalone | `/financial-calculator.html` | `/financial-calculator.html#retirement` |

   On each edition, open **Loan**, enter a loan amount of **1200**, an annual interest rate of **0**, a term of **1 year**, and an extra payment of **0**. Click **Calculate** and confirm the monthly outlay is **100**, the payoff takes **12 months**, and total interest is **0**. Download the CSV and verify that it contains 12 payment rows. Open the retirement link directly to confirm it loads the expected calculator.

## What the calculators cover

| Calculator | Output |
| --- | --- |
| Loan | Fixed-rate monthly outlay, interest, payoff duration, early-payment savings and amortization |
| Mortgage | Fixed-rate amortization with down payment, property tax, insurance and association fees |
| Debt payoff | Time and interest at a fixed payment, with a check for payments that fail to cover interest |
| Investment growth | Contributions, compound returns and inflation-adjusted balance |
| Savings goal | Required monthly contribution for a target future balance |
| Retirement | Projected balance and income in today's money, savings target and shortfall |
| NPV & IRR | Discounted annual cash flows and a bracketed IRR for one sign change |

Every calculator includes assumptions, a chart, a paginated schedule and full CSV export. Currency selection changes formatting and CSV headers. Treat all inputs as amounts in the selected currency. Values are never converted. Schedules use full floating-point precision internally and round for display. Lender-specific compounding conventions, statement rounding, exact dates and tax rules require additional models. Input drafts are kept in memory while you switch calculators and clear on reload.

## Architecture and React migration

| File | Responsibility | React equivalent |
| --- | --- | --- |
| `src/finance.mjs` | DOM-free financial models. Named exports take plain numeric inputs and return a shared result shape. | Import functions unchanged. |
| `src/calculators.mjs` | Calculator metadata, default values and raw-input validation. | Import the registry and parser into the React shell. |
| `src/chart.mjs` | Canvas drawing from one numeric series. | Call from a chart component using a ref, or replace the renderer. |
| `src/app.mjs` | Routes, drafts, submit/reset, formatters, pagination and DOM events. | Move these responsibilities into route state and small components. |
| `styles.css` | Color tokens, layout and component styles. | Keep the tokens and reuse styles as components migrate. |

The shared result is `{ metrics, columns, rows, series }`. A metric is `{ label, value, format }` and can use money, number or percent formatting. A null metric value displays as unavailable. A schedule row begins with a period index followed by monetary values. A series is `{ label, values }` in chronological order. Keep model results numeric so exports and future visualizations can use the same data.

1. Start with one route, such as Loan. Pass its registry entry to a React form. Call `parseInputs(spec.fields, values)` on submit and pass the parsed object to `spec.calculate`.
2. Render the result with separate metric, chart and schedule components. Use the saved result for CSV export and clear it when validation fails. Keep edited draft values separate from the last calculated result.
3. Hand the remaining routes over to React as needed. Add a calculator by exporting a model and registering its fields, assumptions and metadata. Extend the result contract explicitly if a new calculator needs multiple series or mixed schedule column types.

## Model references

- Fixed-rate amortization follows the standard monthly interest and principal split. [Fidelity amortization example](https://www.fidelity.com/learning-center/personal-finance/what-is-amortization)
- NPV and IRR assume equally spaced cash flows. The app includes the initial outlay at year zero. [Microsoft NPV and IRR overview](https://support.microsoft.com/en-gb/excel/go-with-the-cash-flow-calculate-npv-and-irr-in-excel)
