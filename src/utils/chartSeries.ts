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
import type { CandlePoint, ChartStyle } from '../../shared/types';
import { computeHeikinAshi } from './indicators';

export interface SeriesTrendColors {
  up: string;
  down: string;
  upSoft: string;
  downSoft: string;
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
      },
      0
    );
    s.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );
    return s;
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
      },
      0
    );
    s.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );
    return s;
  }

  if (chartStyle === 'heikin-ashi') {
    const ha = computeHeikinAshi(candles);
    const s = chart.addSeries(
      CandlestickSeries,
      {
        upColor: palette.up,
        downColor: palette.down,
        borderUpColor: palette.up,
        borderDownColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
      },
      0
    );
    s.setData(
      ha.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );
    return s;
  }

  if (chartStyle === 'bar') {
    const s = chart.addSeries(
      BarSeries,
      {
        upColor: palette.up,
        downColor: palette.down,
        thinBars: false,
      },
      0
    );
    s.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );
    return s;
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
      },
      0
    );
    s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
    return s;
  }

  if (chartStyle === 'area') {
    const s = chart.addSeries(
      AreaSeries,
      {
        lineColor: primaryLineColor,
        lineWidth: 2,
        topColor: isUpOverall ? palette.upSoft : palette.downSoft,
        bottomColor: 'rgba(0, 0, 0, 0)',
      },
      0
    );
    s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
    return s;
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
      },
      0
    );
    s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
    return s;
  }

  if (chartStyle === 'curved-line') {
    const s = chart.addSeries(
      LineSeries,
      {
        color: accentColor,
        lineWidth: 2,
        lineType: LineType.Curved,
      },
      0
    );
    s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
    return s;
  }

  if (chartStyle === 'step-line') {
    const s = chart.addSeries(
      LineSeries,
      {
        color: accentColor,
        lineWidth: 2,
        lineType: LineType.WithSteps,
      },
      0
    );
    s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
    return s;
  }

  if (chartStyle === 'histogram') {
    const s = chart.addSeries(
      HistogramSeries,
      {
        priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
      },
      0
    );
    s.setData(
      candles.map((c, idx) => {
        const prev = idx > 0 ? candles[idx - 1].close : c.open;
        return {
          time: c.time as UTCTimestamp,
          value: c.close,
          color: c.close >= prev ? palette.up : palette.down,
        };
      })
    );
    return s;
  }

  const s = chart.addSeries(
    LineSeries,
    {
      color: primaryLineColor,
      lineWidth: 2,
    },
    0
  );
  s.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
  return s;
}
