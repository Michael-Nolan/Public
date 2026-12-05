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
    title: { text: string | undefined };
    fixedrange: boolean;
    tickformat?: string;
  };
  paper_bgcolor: string;
  shapes?: object[];
}

function toTraces(data: Map<string, ProcessedResult>, extra: Partial<Trace> = {}): Trace[] {
  const traces: Trace[] = [];
  structuredClone(data).forEach((value) => {
    traces.push({ ...value, type: "scatter", ...extra });
  });
  return traces;
}

function plotNetGen(name: string, data: Map<string, ProcessedResult>, plotTitle: string): void {
  Plotly.newPlot(name, toTraces(data), buildLayout(name, plotTitle), makePlotConfig());
}

function plotPercentGen(name: string, data: Map<string, ProcessedResult>, plotTitle: string): void {
  const traces = toTraces(data, { groupnorm: "percent", stackgroup: "one" });
  Plotly.newPlot(name, traces, buildLayout(name, plotTitle), makePlotConfig());
}

function plotPercentGrowth(name: string, data: Map<string, ProcessedResult>, plotTitle: string): void {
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


const latestPeriod = rawData.response.data.reduce(
  (latest, record) => (record.period > latest ? record.period : latest),
  "",
);

function buildLayout(divName: string, plotTitle: string): Layout {
  // Only add presidency overlays for plots that are not percent generation
  const excludeOverlay = [plotPercentGenDiv];

  const red = 'rgba(255,0,0,0.08)'
  const blue = 'rgba(0,0,255,0.08)'
  const presidencies = [
    { start: '2001-01', end: '2009-01', color: red }, // Bush (R)
    { start: '2009-01', end: '2017-01', color: blue }, // Obama (D)
    { start: '2017-01', end: '2021-01', color: red }, // Trump (R)
    { start: '2021-01', end: '2025-01', color: blue }, // Biden (D)
    { start: '2025-01', end: latestPeriod, color: red }, // Trump (R)
  ];

  const shapes = presidencies.map(p => ({
    type: 'rect',
    xref: 'x',
    yref: 'paper',
    x0: p.start,
    x1: p.end,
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
      minallowed: "2001-01",
    },
    yaxis: {
      title: {
        text: yAxisMap.get(divName),
      },
      fixedrange: true  // Prevent direct y-axis zooming
    },
    paper_bgcolor: "#f6f3ef",

    ...(!excludeOverlay.includes(divName) ? { shapes } : {})
  };
}
