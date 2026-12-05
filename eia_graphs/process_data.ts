const plotNetGenDiv = "plotNetGenDiv"
const plotPercentGenDiv = "plotPercentGenDiv"
const plotPercentGrowthDiv = "plotPercentGrowthDiv"
const plotAbsoluteGrowthDiv = "plotAbsoluteGrowthDiv"
const plotPercentGrowthAccelerationDiv = "plotPercentGrowthAccelerationDiv"
const plotAbsoluteGrowthAccelerationDiv = "plotAbsoluteGrowthAccelerationDiv"
const plotForecastDiv = "plotForecastDiv"

// Y-axis titles for charts that aren't in the data set's own unit. Every other
// chart uses dataset.unit (e.g. '1,000 mwh' or 'Quadrillion Btu').
const yAxisMap = deepFreeze(new Map([
  [plotPercentGenDiv, 'Percent'],
  [plotPercentGrowthDiv, 'Percent'],
  [plotPercentGrowthAccelerationDiv, 'percentage point'],
]));

// Electricity sources by EIA fueltypeid. Keyed by id rather than description
// because several fuel types share a description (e.g. "biomass").
// The order sets the chart order, and so each source's color: add new sources at the end.
const nameMap = deepFreeze(new Map([
  ['COW', 'Coal'],         // all coal products
  ['HYC', 'Hydroelectric'], // conventional hydroelectric
  ['NGO', 'Natural Gas'],  // natural gas & other gases
  ['NUC', 'Nuclear'],
  ['WND', 'Wind'],
  ['TSN', 'Solar'],        // estimated total solar, including small-scale
  ['GEO', 'Geothermal'],
  ['BIO', 'Biomass'],      // wood and wood waste, plus other biomass
]));

// Energy series (EIA Monthly Energy Review), by series id (MSN). The tables'
// "Total ..." rows are left out because the charts stack the components.
const energyProductionNames = deepFreeze(new Map([
  ['SOTCBUS', 'Solar'],
  ['WYTCBUS', 'Wind'],
  ['NGPRBUS', 'Natural Gas'],
  ['CLPRBUS', 'Coal'],
  ['PAPRBUS', 'Crude Oil'],
  ['NLPRBUS', 'Natural Gas Plant Liquids'],
  ['HVTCBUS', 'Hydroelectric'],
  ['NUETBUS', 'Nuclear'],
  ['GETCBUS', 'Geothermal'],
  ['BMPRBUS', 'Biomass'],
]));

const energyConsumptionNames = deepFreeze(new Map([
  ['SOTCBUS', 'Solar'],
  ['WYTCBUS', 'Wind'],
  ['NNTCBUS', 'Natural Gas'],
  ['CLTCBUS', 'Coal'],
  ['PMTCBUS', 'Petroleum'],
  ['HVTCBUS', 'Hydroelectric'],
  ['NUETBUS', 'Nuclear'],
  ['GETCBUS', 'Geothermal'],
  ['BMTCBUS', 'Biomass'],
]));

// Solar and wind are 0, 1e-6 or "Not Available" in the energy tables until EIA
// starts covering them in January 1989. Starting them there keeps that jump in
// coverage from showing up as growth of thousands of percent.
const energySeriesStart = deepFreeze(new Map([
  ['SOTCBUS', '1989-01'],
  ['WYTCBUS', '1989-01'],
]));

const cat3MergeMap = deepFreeze(new Map([
  ['Coal', 'Fossil Fuels'],
  ['Wind', 'Renewables'],
  ['Solar', 'Renewables'],
  ['Nuclear', 'Nuclear'],
  ['Natural Gas', 'Fossil Fuels'],
  ['Hydroelectric', 'Renewables'],
  // Energy only
  ['Crude Oil', 'Fossil Fuels'],
  ['Natural Gas Plant Liquids', 'Fossil Fuels'],
  ['Petroleum', 'Fossil Fuels'],
  ['Geothermal', 'Renewables'],
  ['Biomass', 'Renewables'],
]));

const cat2MergeMap = deepFreeze(new Map([
  ['Coal', 'Fossil Fuels'],
  ['Wind', 'Carbon Free'],
  ['Solar', 'Carbon Free'],
  ['Nuclear', 'Carbon Free'],
  ['Natural Gas', 'Fossil Fuels'],
  ['Hydroelectric', 'Carbon Free'],
  // Energy only
  ['Crude Oil', 'Fossil Fuels'],
  ['Natural Gas Plant Liquids', 'Fossil Fuels'],
  ['Petroleum', 'Fossil Fuels'],
  ['Geothermal', 'Carbon Free'],
  // EIA counts biomass as renewable, so it's grouped with the carbon-free sources,
  // although burning it does emit CO2.
  ['Biomass', 'Carbon Free'],
]));

// Everything the page needs to know about one data set (electricity, or one of the
// energy tables). The charts and the growth table read the selected one.
interface Dataset {
  readonly allSourceData: SeriesMap;
  readonly twoSourceData: SeriesMap;
  readonly threeSourceData: SeriesMap;
  readonly unit: string;          // y-axis title for charts in the data's own unit
  readonly totalTitle: string;    // e.g. "Net Generation"
  readonly shareTitle: string;    // e.g. "Percent Generation"
  readonly tableSources: readonly string[]; // growth table rows, in order
  readonly firstPeriod: string;   // first month with data, YYYY-MM
  readonly latestPeriod: string;  // last month with data, YYYY-MM
}

function makeDataset(allSourceData: SeriesMap, unit: string, totalTitle: string, shareTitle: string, tableSources: readonly string[]): Dataset {
  // YYYY-MM strings sort chronologically
  const periods = [...allSourceData.values()].flatMap((series) => series.x).sort();
  const firstPeriod = periods[0];
  const latestPeriod = periods[periods.length - 1];
  assertNotUndefined(firstPeriod)
  assertNotUndefined(latestPeriod)

  return deepFreeze({
    allSourceData,
    twoSourceData: mergeCategories(allSourceData, cat2MergeMap),
    threeSourceData: mergeCategories(allSourceData, cat3MergeMap),
    unit,
    totalTitle,
    shareTitle,
    tableSources,
    firstPeriod,
    latestPeriod,
  });
}

// Builds one series per source. A series starts at its first available month
// (or its energySeriesStart, if later); download.py ensures there are no gaps after that.
function processEnergyTable(table: EnergyTable, names: ReadonlyMap<string, string>): SeriesMap {
  const result = new Map<string, ProcessedResult>();
  names.forEach((name, msn) => {
    const series = table.series[msn];
    assertNotUndefined(series)

    const minStart = energySeriesStart.get(msn) ?? "";
    const start = table.periods.findIndex((period, i) => period >= minStart && series.values[i] !== null);
    if (start === -1) {
      throw new Error(`${table.table} ${msn}: no data`);
    }

    const y = series.values.slice(start).map((value) => {
      if (value === null) {
        throw new Error(`${table.table} ${msn}: missing value after the series started`);
      }
      return value;
    });
    result.set(name, { x: table.periods.slice(start), y, name });
  });
  return deepFreeze(result);
}

const electricityDataset = makeDataset(
  processRawData(rawData.response.data), '1,000 mwh', 'Net Generation', 'Percent Generation',
  ['Solar', 'Wind', 'Natural Gas', 'Coal', 'Hydroelectric', 'Nuclear', 'Geothermal', 'Biomass']);

const energyProductionDataset = makeDataset(
  processEnergyTable(energyData.production, energyProductionNames), energyData.production.unit,
  'Primary Energy Production', 'Share of Primary Energy Production', [...energyProductionNames.values()]);

const energyConsumptionDataset = makeDataset(
  processEnergyTable(energyData.consumption, energyConsumptionNames), energyData.consumption.unit,
  'Primary Energy Consumption', 'Share of Primary Energy Consumption', [...energyConsumptionNames.values()]);


// Global State: defaults only, handleControlChange() sets these from the page on load.
let lookbackWindow = 12; // Options are 1 or 12.
let rollingWindow = 12; // Options are 1 or 12.
let dataset = electricityDataset;
let data = dataset.allSourceData;
let forcastLookbackWindow = 12;

function groupByType(data: readonly GenerationRecord[]): ReadonlyMap<string, GenerationRecord[]> {
  const groupedData = new Map<string, GenerationRecord[]>();
  data.forEach(item => {
    const fuelType = nameMap.get(item.fueltypeid);
    assertNotUndefined(fuelType)
    if (!groupedData.has(fuelType)) {
      groupedData.set(fuelType, []);
    }
    const obj = groupedData.get(fuelType)
    assertNotUndefined(obj)
    obj.push(item);
  });
  return deepFreeze(groupedData);
}

interface ProcessedResult {
  readonly x: readonly string[]; // Dates
  readonly y: readonly number[]; // Values
  readonly name: string;
}

// One series per source (or merged group), keyed by its name. Read-only so the
// compiler catches accidental mutation of the shared, frozen data.
type SeriesMap = ReadonlyMap<string, ProcessedResult>;

function convertProcessedResultToMap(input: ProcessedResult): ReadonlyMap<string, number> {
  const output = new Map<string, number>();
  for (let idx = 0; idx < input.x.length && idx < input.y.length; idx++) {
    const date = input.x[idx];
    const value = input.y[idx];
    assertNotUndefined(date)
    assertNotUndefined(value)
    output.set(date, value);
  }

  return deepFreeze(output);
}

function convertMapLayoutToArrayLayout(data: Map<string, Map<string, number>>): SeriesMap {
  const result = new Map<string, ProcessedResult>()

  data.forEach((value, key) => {
    const x: string[] = [];
    const y: number[] = [];
    value.forEach((generation, date) => {
      x.push(date);
      y.push(generation);
    })

    result.set(key, {
      x: x,
      y: y,
      name: key,
    })

  });

  return deepFreeze(result)
}

function processRawData(data: readonly GenerationRecord[]): SeriesMap {
  const groupedData = groupByType(data)

  // One series per fuel type, in nameMap order
  const result = new Map<string, ProcessedResult>();

  nameMap.forEach((key) => {
    const value = groupedData.get(key);
    if (value === undefined) {
      throw new Error(`No electricity data for ${key}: re-run download.py`);
    }

    const dates = value.map(item => item.period)
    const values = value.map(item => parseFloat(item.generation))

    if (dates.length != values.length) {
      throw new Error(key + " :date and value arrays are not the same length");
    }

    result.set(key, {
      x: dates,
      y: values,
      name: key,
    });
  });

  return deepFreeze(result)
}

// Takes in a map with keys, and a mergeMap that maps from oldKey to newKey. 
// Converts the data to use the new key.
// If more than one oldKey maps to a newKey, then merge the data for the same month.
// The merged series covers every month any source has; a source with no data for
// a month (e.g. Solar before 2014) counts as 0, so input order doesn't matter.
function mergeCategories(data: SeriesMap, mergeMap: ReadonlyMap<string, string>): SeriesMap {
  const maps = new Map<string, Map<string, number>>();
  data.forEach((value, key) => {
    const newKey = mergeMap.get(key)
    assertNotUndefined(newKey)

    let merged = maps.get(newKey)
    if (merged === undefined) {
      merged = new Map<string, number>()
      maps.set(newKey, merged)
    }
    const target = merged

    convertProcessedResultToMap(value).forEach((generation, date) => {
      target.set(date, (target.get(date) ?? 0) + generation)
    });
  });

  // Months can arrive out of order when sources start at different dates,
  // so sort each merged series chronologically (YYYY-MM sorts as a string).
  const sorted = new Map<string, Map<string, number>>();
  maps.forEach((dateToValue, key) => {
    sorted.set(key, new Map([...dateToValue].sort(([a], [b]) => a.localeCompare(b))))
  });

  return convertMapLayoutToArrayLayout(sorted)
}

function convertToRolling(data: SeriesMap, windowSize: number): SeriesMap {
  const result = new Map<string, ProcessedResult>();

  data.forEach((value, key) => {
    const newX: string[] = [];
    const newY: number[] = [];

    // Sum each window directly. A running sum (add the new month, subtract the one
    // leaving) builds up rounding error, so a month that is really 0 comes out as
    // something like -1e-19, and growth measured from it is off by many orders of magnitude.
    for (let i = windowSize - 1; i < value.x.length; i++) {
      const sum = value.y.slice(i - windowSize + 1, i + 1).reduce((a, b) => a + b, 0);

      newY.push(sum);
      let date = value.x[i];
      assertNotUndefined(date)
      newX.push(date);
    }

    // Assign to result
    result.set(key, {
      x: newX,
      y: newY,
      name: key,
    });
  });

  return deepFreeze(result);
}


function calculatePercentGrowth(data: SeriesMap, lookback: number, windowSize: number): SeriesMap {
  const result = new Map<string, ProcessedResult>();

  data.forEach((value, key) => {
    const newX: string[] = [];
    const newY: number[] = [];

    for (let i = lookback; i < value.y.length; i++) {
      const currentValue = value.y[i];
      const oldValue = value.y[i - lookback]
      assertNotUndefined(currentValue)
      assertNotUndefined(oldValue)

      let date = value.x[i];
      assertNotUndefined(date)

      const periods: number = lookback / 12
      let growth = ((Math.pow(currentValue / oldValue, 1 / periods) - 1))

      // CAGR gives wildly misleading results on non rolling data
      if (windowSize < 12) {
        growth = (currentValue - oldValue) / oldValue
      }

      newY.push(growth);
      newX.push(date);
    }

    // Assign to result
    result.set(key, {
      x: newX,
      y: newY,
      name: key,
    });
  });

  return deepFreeze(result);
}

function times100(data: SeriesMap): SeriesMap {
  const result = new Map<string, ProcessedResult>();
  data.forEach((value, key) => {
    result.set(key, { ...value, y: value.y.map((v) => v * 100) });
  });
  return deepFreeze(result);
}

function calculateAbsoluteGrowth(data: SeriesMap, windowSize: number): SeriesMap {
  const result = new Map<string, ProcessedResult>();

  data.forEach((value, key) => {
    const newX: string[] = [];
    const newY: number[] = [];

    for (let i = windowSize; i < value.y.length; i++) {
      // Calculate absolute difference instead of percentage change
      const currentValue = value.y[i];
      const oldValue = value.y[i - windowSize]
      const date = value.x[i]
      assertNotUndefined(currentValue)
      assertNotUndefined(oldValue)
      assertNotUndefined(date)
      newY.push(currentValue - oldValue);
      newX.push(date);
    }

    // Assign to result
    result.set(key, {
      x: newX,
      y: newY,
      name: key,
    });
  });

  return deepFreeze(result);
}

function extendDataByGrowth(data: SeriesMap, yearsToExtend = 5, lookback: number): SeriesMap {
  const result = new Map<string, ProcessedResult>();
  const monthsToExtend = yearsToExtend * 12;

  data.forEach((value, key) => {
    const x = value.x.slice();
    const y = value.y.slice();

    const len = y.length;

    const startIndex = len - 1 - lookback;
    const startVal = y[startIndex];
    const endVal = y[len - 1];

    assertNotUndefined(endVal)
    assertNotUndefined(startVal)

    let monthlyFactor = 1;

    const periods = lookback;
    monthlyFactor = Math.pow(endVal / startVal, 1 / periods);

    let lastDate = x[len - 1];
    assertNotUndefined(lastDate)
    let lastVal = endVal;

    for (let m = 0; m < monthsToExtend; m++) {
      lastVal = lastVal * monthlyFactor;


      // increment month YYYY-MM
      const dateParts: string[] = lastDate.split('-')
      const yrStr = dateParts[0]
      const moStr = dateParts[1]
      assertNotUndefined(yrStr)
      assertNotUndefined(moStr)
      let yr = parseInt(yrStr, 10);
      let mo = parseInt(moStr, 10) + 1;
      if (mo > 12) {
        mo = 1;
        yr += 1;
      }
      const newDate = `${yr.toString().padStart(4, '0')}-${mo.toString().padStart(2, '0')}`;

      x.push(newDate);
      y.push(Number(lastVal.toFixed(3)));

      lastDate = newDate;
    }

    result.set(key, { x, y, name: key });
  });

  return deepFreeze(result);
}

function assertNotUndefined<T>(value: T | undefined): asserts value is T {
  if (value === undefined) {
    throw new Error("Value is undefined");
  }
}

function assertNotNull<T>(value: T | null): T {
  if (value === null) {
    throw new Error("Value is null");
  }
  return value
}


function plotAll(): void {
  const rollingData = deepFreeze(convertToRolling(data, rollingWindow))
  const rollingData12 = deepFreeze(convertToRolling(data, 12))
  const percentGrowthData = deepFreeze(calculatePercentGrowth(rollingData, lookbackWindow, rollingWindow))
  const absoluteGrowthData = deepFreeze(calculateAbsoluteGrowth(rollingData, lookbackWindow))


  const percentAcceleration = deepFreeze(times100(calculateAbsoluteGrowth(calculatePercentGrowth(rollingData12, 12, 12), 12)));
  const absoluteAcceleration = deepFreeze(calculateAbsoluteGrowth(calculateAbsoluteGrowth(rollingData12, 12), 12));



  plotNetGen(plotNetGenDiv, rollingData, `${dataset.totalTitle} by Source ` + getRollingText());
  plotPercentGen(plotPercentGenDiv, rollingData, `${dataset.shareTitle} by Source ` + getRollingText());
  // calculatePercentGrowth annualizes month-over-month changes of trailing 12 month data
  const percentGrowthTitle = (rollingWindow == 12 && lookbackWindow == 1) ? "Annualized Percent Growth " : "Percent Growth ";
  plotPercentGrowth(plotPercentGrowthDiv, percentGrowthData, percentGrowthTitle + getLookbackText());
  plotNetGen(plotAbsoluteGrowthDiv, absoluteGrowthData, "Absolute Value Growth " + getLookbackText());
  plotNetGen(plotPercentGrowthAccelerationDiv, percentAcceleration, "Acceleration of Percent Growth (change in 12m ttm growth)");
  plotNetGen(plotAbsoluteGrowthAccelerationDiv, absoluteAcceleration, "Acceleration of Absolute Growth (change in 12m ttm growth)");


  plotNetGen(plotForecastDiv, extendDataByGrowth(rollingData12, 5, forcastLookbackWindow), `Five Year Forecast of Trailing 12 Month ${dataset.totalTitle}: Projects the Growth Rate of ` + getForecastText());
  renderCAGRTable();
}


// Returns the selected radio button in the group with this name.
function checkedInput(name: string): HTMLInputElement {
  return assertNotNull(document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`));
}

// Parses the leading number of a control value, e.g. "12 Month Lookback" -> 12.
function parseMonths(value: string): number {
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Expected a number of months, got "${value}"`);
  }
  return parsed;
}

// Reads every control on the page into the global state, then redraws.
// It runs on page load as well as on every change: browsers may restore radio
// selections on reload while the script's state starts again at its defaults,
// so the page itself is the source of truth.
function handleControlChange(): void {
  const isEnergy = checkedInput("dataset").value === "energy";
  if (!isEnergy) {
    dataset = electricityDataset;
  } else if (checkedInput("energyTable").value === "consumption") {
    dataset = energyConsumptionDataset;
  } else {
    dataset = energyProductionDataset;
  }
  // The Production/Consumption choice and the energy note only apply to energy
  assertNotNull(document.getElementById("energyTableOptions")).hidden = !isEnergy;
  assertNotNull(document.getElementById("energyNote")).hidden = !isEnergy;

  switch (checkedInput("category").id) {
    case "category-option1":
      data = dataset.allSourceData;
      break;
    case "category-option2":
      data = dataset.twoSourceData;
      break;
    case "category-option3":
      data = dataset.threeSourceData;
      break;
    default:
      throw new Error("Unknown Group By option");
  }
  lookbackWindow = parseMonths(checkedInput("lookback").value);
  rollingWindow = parseMonths(checkedInput("rolling").value);
  forcastLookbackWindow = parseMonths(checkedInput("column").value);
  plotAll();
}

function getRollingText(): string {
  if (rollingWindow == 1) { return "(Monthly)" }
  if (rollingWindow == 12) { return "(Trailing 12 Month)" }
  throw new Error("getRollingText failed to match");
}

// Describes what the growth charts compare: which data (single month or trailing
// 12 months) and how far back it is compared against.
function getLookbackText(): string {
  if (rollingWindow == 1 && lookbackWindow == 1) { return "(Month-over-Month)" }
  if (rollingWindow == 1 && lookbackWindow == 12) { return "(Same Month, Year-over-Year)" }
  if (rollingWindow == 12 && lookbackWindow == 1) { return "(Trailing 12 Months, Month-over-Month)" }
  if (rollingWindow == 12 && lookbackWindow == 12) { return "(Trailing 12 Months, Year-over-Year)" }
  throw new Error("getLookbackText failed to match");
}

function getForecastText(): string {
  if (forcastLookbackWindow == 1) { return "the Last Month" }
  if ([12, 24, 36].includes(forcastLookbackWindow)) { return `the Last ${forcastLookbackWindow} Months` }
  throw new Error("getForecastText failed to match");
}


// Lookback months for each table column, in the same order as the header in index.html.
const cagrTableLookbacks = deepFreeze([36, 24, 12, 1]);

// Annualized growth over the last `lookback` months, formatted like "12.34%".
// CAGR = (Ending Value / Beginning Value)^(1 / Number of Years) - 1.
function formatCAGR(y: readonly number[], lookback: number): string {
  const endVal = y[y.length - 1];
  const startVal = y[y.length - 1 - lookback];
  assertNotUndefined(endVal)
  assertNotUndefined(startVal)

  const years = lookback / 12
  return ((Math.pow(endVal / startVal, 1 / years) - 1) * 100).toFixed(2) + "%";
}

// The table shows the selected data set's individual sources (dataset.tableSources),
// whichever Group By option is selected.
function renderCAGRTable(): void {
  const rolling12 = convertToRolling(dataset.allSourceData, 12);
  const tbody = assertNotNull(document.getElementById("cagrTableBody"));

  const rows = dataset.tableSources.map((source) => {
    const series = rolling12.get(source);
    assertNotUndefined(series)

    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const bold = document.createElement("b");
    bold.textContent = source;
    nameCell.append(bold);
    row.append(nameCell);

    cagrTableLookbacks.forEach((lookback) => {
      const cell = document.createElement("td");
      cell.textContent = formatCAGR(series.y, lookback);
      row.append(cell);
    });
    return row;
  });

  tbody.replaceChildren(...rows);
}
