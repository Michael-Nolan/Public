// Plotly is loaded from the CDN in index.html. This minimal declaration covers
// only what we use, so we don't need @types/plotly.js or a package manager.
declare const Plotly: {
  newPlot(divId: string, data: object[], layout: object, config: object): void;
};

interface Trace extends ProcessedResult {
  type: "scatter";
  groupnorm?: "percent";
  stackgroup?: string;
}

interface Layout {
  title: { text: string };
  xaxis: {
    title: { text: string };
    fixedrange: boolean;
    minallowed: string;
  };
  yaxis: {
    title: { text: string };
    fixedrange: boolean;
    tickformat?: string;
  };
  paper_bgcolor: string;
  shapes?: object[];
}

function toTraces(data: SeriesMap, extra: Partial<Trace> = {}): Trace[] {
  const traces: Trace[] = [];
  structuredClone(data).forEach((value) => {
    traces.push({ ...value, type: "scatter", ...extra });
  });
  return traces;
}

function plotNetGen(name: string, data: SeriesMap, plotTitle: string): void {
  Plotly.newPlot(name, toTraces(data), buildLayout(name, plotTitle), makePlotConfig());
}

function plotPercentGen(name: string, data: SeriesMap, plotTitle: string): void {
  const traces = toTraces(data, { groupnorm: "percent", stackgroup: "one" });
  Plotly.newPlot(name, traces, buildLayout(name, plotTitle), makePlotConfig());
}

function plotPercentGrowth(name: string, data: SeriesMap, plotTitle: string): void {
  const layout = buildLayout(name, plotTitle);
  layout.yaxis.tickformat = '.2%';
  Plotly.newPlot(name, toTraces(data), layout, makePlotConfig());
}

function makePlotConfig(): object {
  return {
    toImageButtonOptions: {
      format: 'svg', // one of png, svg, jpeg, webp
      filename: 'eia_graph',
      scale: 1 // Multiply title/legend/axis/canvas sizes by this factor
    },
    scrollZoom: true
  };
}


function buildLayout(divName: string, plotTitle: string): Layout {
  // Only add presidency overlays for plots that are not percent generation
  const excludeOverlay = [plotPercentGenDiv];

  const red = 'rgba(255,0,0,0.08)'
  const blue = 'rgba(0,0,255,0.08)'
  const presidencies = [
    { start: '1969-01', end: '1974-08', color: red }, // Nixon (R)
    { start: '1974-08', end: '1977-01', color: red }, // Ford (R)
    { start: '1977-01', end: '1981-01', color: blue }, // Carter (D)
    { start: '1981-01', end: '1989-01', color: red }, // Reagan (R)
    { start: '1989-01', end: '1993-01', color: red }, // Bush (R)
    { start: '1993-01', end: '2001-01', color: blue }, // Clinton (D)
    { start: '2001-01', end: '2009-01', color: red }, // Bush (R)
    { start: '2009-01', end: '2017-01', color: blue }, // Obama (D)
    { start: '2017-01', end: '2021-01', color: red }, // Trump (R)
    { start: '2021-01', end: '2025-01', color: blue }, // Biden (D)
    { start: '2025-01', end: dataset.latestPeriod, color: red }, // Trump (R)
  ];

  // Clip to the data's date range: Plotly widens the x-axis to fit every shape.
  // YYYY-MM strings compare chronologically.
  const shapes = presidencies.filter(p => p.end > dataset.firstPeriod && p.start < dataset.latestPeriod).map(p => ({
    type: 'rect',
    xref: 'x',
    yref: 'paper',
    x0: p.start > dataset.firstPeriod ? p.start : dataset.firstPeriod,
    x1: p.end < dataset.latestPeriod ? p.end : dataset.latestPeriod,
    y0: 0,
    y1: 1,
    fillcolor: p.color,
    line: { width: 0 },
    layer: 'below'
  }));

  return {
    title: {
      text: plotTitle
    },
    xaxis: {
      title: {
        text: 'month'
      },
      fixedrange: false,  // Allow zooming on x-axis
      minallowed: dataset.firstPeriod,
    },
    yaxis: {
      title: {
        text: yAxisMap.get(divName) ?? dataset.unit,
      },
      fixedrange: true  // Prevent direct y-axis zooming
    },
    paper_bgcolor: "#f6f3ef",

    ...(!excludeOverlay.includes(divName) ? { shapes } : {})
  };
}
