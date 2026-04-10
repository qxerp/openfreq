declare namespace Office {
  function onReady(callback?: () => void): Promise<void>;
  const context: {
    host: string;
    platform: string;
  };
}

declare namespace Excel {
  type RangeValue = string | number | boolean | null;

  interface RequestContext {
    workbook: Workbook;
    sync(): Promise<void>;
  }

  interface Workbook {
    name: string;
    worksheets: WorksheetCollection;
    tables: TableCollection;
    getSelectedRange(): Range;
  }

  interface WorksheetCollection {
    items: Worksheet[];
    load(props: string): WorksheetCollection;
    getActiveWorksheet(): Worksheet;
  }

  interface TableCollection {
    items: Table[];
    load(props: string): TableCollection;
  }

  interface ChartCollection {
    items: Chart[];
    load(props: string): ChartCollection;
  }

  interface Worksheet {
    name: string;
    tables: TableCollection;
    charts: ChartCollection;
    load(props: string): Worksheet;
  }

  interface Table {
    id: string;
    name: string;
    getRange(): Range;
    load(props: string): Table;
  }

  interface Chart {
    id: string;
    name: string;
    title: { text: string | null };
    series: { items: unknown[]; load(props: string): { items: unknown[] } };
    getImage(width?: number, height?: number, fittingMode?: string): OfficeExtension.ClientResult<string>;
    load(props: string): Chart;
  }

  interface RangeFormat {
    autofitColumns(): void;
  }

  interface Range {
    address: string;
    rowCount: number;
    columnCount: number;
    values: RangeValue[][];
    format: RangeFormat;
    load(props: string): Range;
  }

  namespace OfficeExtension {
    interface ClientResult<T> {
      value: T;
    }
  }

  function run<T>(batch: (context: RequestContext) => Promise<T>): Promise<T>;
}
