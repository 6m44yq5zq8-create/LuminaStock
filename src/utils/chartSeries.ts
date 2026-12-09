import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  LineType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { getChartPriceFormat } from '../../shared/cryptoUtils';
import type { CandlePoint, ChartStyle } from '../../shared/types';
import { computeHeikinAshi } from './indicators';

export interface SeriesTrendColors {
  up: string;
  down: string;
  upSoft: string;
  downSoft: string;
}

export interface MainPriceSeriesHandle {
  series: ISeriesApi<any>;
  allSeries: ISeriesApi<any>[];
  style: ChartStyle;
  updateData: (
    candles: CandlePoint[],
    palette: SeriesTrendColors,
    accentColor: string,
    primaryLineColor: string,
    baselineValue: number,
    isUpOverall: boolean
  ) => void;
  remove: (chart: IChartApi) => void;
}

function toOhlcData(candles: CandlePoint[]) {
  return candles.map((c) => ({
    time: c.time as UTCTimestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }));
}

function toCloseData(candles: CandlePoint[]) {
  return candles.map((c) => ({
    time: c.time as UTCTimestamp,
    value: c.close,
  }));
}

/**
 * Adds the requested primary price series style (all 11 styles) onto pane 0 and returns
 * a handle supporting in-place data & palette updates without resetting viewport zoom/pan.
 */
export function createMainPriceSeriesHandle(
  chart: IChartApi,
  candles: CandlePoint[],
  chartStyle: ChartStyle,
  palette: SeriesTrendColors,
  accentColor: string,
  primaryLineColor: string,
  baselineValue: number,
  isUpOverall: boolean
): MainPriceSeriesHandle {
  const removeSeriesList = (targetChart: IChartApi, list: ISeriesApi<any>[]) => {
    for (const item of list) {
      try {
        targetChart.removeSeries(item);
      } catch {
        // Ignore already-disposed series during teardown
      }
    }
  };
  const priceFormat = getChartPriceFormat(candles.map((c) => c.close));

  if (chartStyle === 'candlestick') {
    const s = chart.addSeries(
      CandlestickSeries,
      {
        upColor: palette.up,
        downColor: palette.down,
        borderUpColor: palette.up,
        borderDownColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
        priceFormat,
      },
      0
    );
    s.setData(toOhlcData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette) => {
        s.applyOptions({
          upColor: nextPalette.up,
          downColor: nextPalette.down,
          borderUpColor: nextPalette.up,
          borderDownColor: nextPalette.down,
          wickUpColor: nextPalette.up,
          wickDownColor: nextPalette.down,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toOhlcData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'hollow-candlestick') {
    const s = chart.addSeries(
      CandlestickSeries,
      {
        upColor: 'rgba(0,0,0,0)',
        downColor: palette.down,
        borderUpColor: palette.up,
        borderDownColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
        priceFormat,
      },
      0
    );
    s.setData(toOhlcData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette) => {
        s.applyOptions({
          upColor: 'rgba(0,0,0,0)',
          downColor: nextPalette.down,
          borderUpColor: nextPalette.up,
          borderDownColor: nextPalette.down,
          wickUpColor: nextPalette.up,
          wickDownColor: nextPalette.down,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toOhlcData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'heikin-ashi') {
    const s = chart.addSeries(
      CandlestickSeries,
      {
        upColor: palette.up,
        downColor: palette.down,
        borderUpColor: palette.up,
        borderDownColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
        priceFormat,
      },
      0
    );
    s.setData(toOhlcData(computeHeikinAshi(candles)));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette) => {
        s.applyOptions({
          upColor: nextPalette.up,
          downColor: nextPalette.down,
          borderUpColor: nextPalette.up,
          borderDownColor: nextPalette.down,
          wickUpColor: nextPalette.up,
          wickDownColor: nextPalette.down,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toOhlcData(computeHeikinAshi(nextCandles)));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'bar') {
    const s = chart.addSeries(
      BarSeries,
      {
        upColor: palette.up,
        downColor: palette.down,
        thinBars: false,
        priceFormat,
      },
      0
    );
    s.setData(toOhlcData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette) => {
        s.applyOptions({
          upColor: nextPalette.up,
          downColor: nextPalette.down,
          thinBars: false,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toOhlcData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'hlc-ribbon') {
    const highBand = chart.addSeries(
      AreaSeries,
      {
        lineColor: palette.up,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        topColor: palette.upSoft,
        bottomColor: 'rgba(0, 0, 0, 0)',
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        priceFormat,
      },
      0
    );
    highBand.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.high })));

    const lowBand = chart.addSeries(
      LineSeries,
      {
        color: palette.down,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        priceFormat,
      },
      0
    );
    lowBand.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.low })));

    const s = chart.addSeries(
      LineSeries,
      {
        color: accentColor,
        lineWidth: 2,
        lineType: LineType.Curved,
        priceFormat,
      },
      0
    );
    s.setData(toCloseData(candles));
    const list = [highBand, lowBand, s];
    return {
      series: s,
      allSeries: list,
      style: chartStyle,
      updateData: (nextCandles, nextPalette, nextAccent) => {
        const nextPf = getChartPriceFormat(nextCandles.map((c) => c.close));
        highBand.applyOptions({
          lineColor: nextPalette.up,
          topColor: nextPalette.upSoft,
          priceFormat: nextPf,
        });
        highBand.setData(
          nextCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.high }))
        );
        lowBand.applyOptions({
          color: nextPalette.down,
          priceFormat: nextPf,
        });
        lowBand.setData(
          nextCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.low }))
        );
        s.applyOptions({
          color: nextAccent,
          priceFormat: nextPf,
        });
        s.setData(toCloseData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, list),
    };
  }

  if (chartStyle === 'area') {
    const s = chart.addSeries(
      AreaSeries,
      {
        lineColor: primaryLineColor,
        lineWidth: 2,
        topColor: isUpOverall ? palette.upSoft : palette.downSoft,
        bottomColor: 'rgba(0, 0, 0, 0)',
        priceFormat,
      },
      0
    );
    s.setData(toCloseData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette, _nextAccent, nextPrimaryLineColor, _base, nextIsUp) => {
        s.applyOptions({
          lineColor: nextPrimaryLineColor,
          topColor: nextIsUp ? nextPalette.upSoft : nextPalette.downSoft,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toCloseData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'baseline') {
    const s = chart.addSeries(
      BaselineSeries,
      {
        baseValue: { type: 'price', price: baselineValue },
        topLineColor: palette.up,
        topFillColor1: palette.upSoft,
        topFillColor2: 'rgba(0, 0, 0, 0)',
        bottomLineColor: palette.down,
        bottomFillColor1: 'rgba(0, 0, 0, 0)',
        bottomFillColor2: palette.downSoft,
        lineWidth: 2,
        priceFormat,
      },
      0
    );
    s.setData(toCloseData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette, _nextAccent, _nextPrimary, nextBaseline) => {
        s.applyOptions({
          baseValue: { type: 'price', price: nextBaseline },
          topLineColor: nextPalette.up,
          topFillColor1: nextPalette.upSoft,
          bottomLineColor: nextPalette.down,
          bottomFillColor2: nextPalette.downSoft,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toCloseData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'curved-line') {
    const s = chart.addSeries(
      LineSeries,
      {
        color: accentColor,
        lineWidth: 2,
        lineType: LineType.Curved,
        priceFormat,
      },
      0
    );
    s.setData(toCloseData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, _nextPalette, nextAccent) => {
        s.applyOptions({
          color: nextAccent,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toCloseData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'step-line') {
    const s = chart.addSeries(
      LineSeries,
      {
        color: accentColor,
        lineWidth: 2,
        lineType: LineType.WithSteps,
        priceFormat,
      },
      0
    );
    s.setData(toCloseData(candles));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, _nextPalette, nextAccent) => {
        s.applyOptions({
          color: nextAccent,
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(toCloseData(nextCandles));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  if (chartStyle === 'histogram') {
    const mapHistogram = (src: CandlePoint[], p: SeriesTrendColors) =>
      src.map((c, idx) => {
        const prev = idx > 0 ? src[idx - 1].close : c.open;
        return {
          time: c.time as UTCTimestamp,
          value: c.close,
          color: c.close >= prev ? p.up : p.down,
        };
      });

    const s = chart.addSeries(
      HistogramSeries,
      {
        priceFormat,
      },
      0
    );
    s.setData(mapHistogram(candles, palette));
    return {
      series: s,
      allSeries: [s],
      style: chartStyle,
      updateData: (nextCandles, nextPalette) => {
        s.applyOptions({
          priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
        });
        s.setData(mapHistogram(nextCandles, nextPalette));
      },
      remove: (targetChart) => removeSeriesList(targetChart, [s]),
    };
  }

  const s = chart.addSeries(
    LineSeries,
    {
      color: primaryLineColor,
      lineWidth: 2,
      priceFormat,
    },
    0
  );
  s.setData(toCloseData(candles));
  return {
    series: s,
    allSeries: [s],
    style: chartStyle,
    updateData: (nextCandles, _nextPalette, _nextAccent, nextPrimaryLineColor) => {
      s.applyOptions({
        color: nextPrimaryLineColor,
        priceFormat: getChartPriceFormat(nextCandles.map((c) => c.close)),
      });
      s.setData(toCloseData(nextCandles));
    },
    remove: (targetChart) => removeSeriesList(targetChart, [s]),
  };
}

/**
 * Adds the requested primary price series style (all 11 styles) onto pane 0 of a lightweight-charts instance.
 */
export function addMainPriceSeries(
  chart: IChartApi,
  candles: CandlePoint[],
  chartStyle: ChartStyle,
  palette: SeriesTrendColors,
  accentColor: string,
  primaryLineColor: string,
  baselineValue: number,
  isUpOverall: boolean
): ISeriesApi<any> {
  return createMainPriceSeriesHandle(
    chart,
    candles,
    chartStyle,
    palette,
    accentColor,
    primaryLineColor,
    baselineValue,
    isUpOverall
  ).series;
}
