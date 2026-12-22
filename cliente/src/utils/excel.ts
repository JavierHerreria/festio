import type { ResumenGlobalVentas, VentasFestival } from '../types/api';

const slug = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'sin-nombre';

const fechaHoy = (): string => new Date().toISOString().slice(0, 10);

// Si el navegador soporta File System Access API permite elegir carpeta;
// en otro caso descarga vía <a download> a la carpeta por defecto.
type SaveFilePicker = (opts: {
  suggestedName: string;
  types?: { description: string; accept: Record<string, string[]> }[];
}) => Promise<{
  createWritable: () => Promise<{
    write: (data: BlobPart) => Promise<void>;
    close: () => Promise<void>;
  }>;
}>;

const guardarBlob = async (blob: Blob, suggestedName: string): Promise<void> => {
  const picker = (window as unknown as { showSaveFilePicker?: SaveFilePicker })
    .showSaveFilePicker;

  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName,
        types: [
          {
            description: 'Excel',
            accept: {
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch (err) {
      // Si el usuario cancela el diálogo (AbortError) salimos sin descargar.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Cualquier otro fallo cae al método clásico.
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const FORMATO_EUR = '#,##0.00 [$€-C0A]';

const aplicarAnchos = (ws: import('xlsx').WorkSheet, anchos: number[]): void => {
  ws['!cols'] = anchos.map((wch) => ({ wch }));
};

const formatearColumnaMoneda = (
  ws: import('xlsx').WorkSheet,
  XLSX: typeof import('xlsx'),
  columnaLetra: string,
  filaInicio: number,
  filaFin: number,
): void => {
  for (let r = filaInicio; r <= filaFin; r++) {
    const ref = `${columnaLetra}${r}`;
    const cell = ws[ref] as import('xlsx').CellObject | undefined;
    if (cell && cell.t === 'n') cell.z = FORMATO_EUR;
  }
  void XLSX;
};

export const exportarVentasFestival = async (
  data: VentasFestival,
): Promise<void> => {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();

  const resumenRows: (string | number)[][] = [
    ['KPI', 'Valor'],
    ['Festival', data.nombre],
    ['Estado', data.estado],
    ['Fecha inicio', data.fecha_ini],
    ['Fecha fin', data.fecha_fin],
    ['Aforo', data.aforo],
    ['Abonos vendidos', data.totalAbonosVendidos],
    ['Abonos reembolsados', data.totalAbonosReembolsados],
    ['Entradas generadas', data.totalEntradasGeneradas],
    ['Ocupación (%)', data.porcentajeOcupacion],
    ['Recaudación neta (€)', data.totalRecaudado],
    ['Reembolsado (€)', data.totalReembolsado],
    ['Facturación bruta (€)', data.totalBruto],
  ];
  const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
  aplicarAnchos(wsResumen, [28, 22]);
  // Las 3 últimas filas son moneda.
  formatearColumnaMoneda(wsResumen, XLSX, 'B', 12, 14);
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

  const abonosRows: (string | number)[][] = [
    [
      'Tipo de abono',
      'Precio (€)',
      'Stock bruto',
      'Stock neto',
      'Vendidos',
      'Reembolsados',
      'Recaudado (€)',
      'Reembolsado (€)',
      'Entradas generadas',
    ],
    ...data.abonos.map((a) => [
      a.tipo_abono,
      a.precio,
      a.stockBruto,
      a.stockNeto,
      a.abonosVendidos,
      a.abonosReembolsados,
      a.recaudado,
      a.reembolsado,
      a.entradasGeneradas,
    ]),
  ];
  const wsAbonos = XLSX.utils.aoa_to_sheet(abonosRows);
  aplicarAnchos(wsAbonos, [22, 12, 12, 12, 10, 14, 14, 16, 18]);
  if (data.abonos.length > 0) {
    formatearColumnaMoneda(wsAbonos, XLSX, 'B', 2, data.abonos.length + 1);
    formatearColumnaMoneda(wsAbonos, XLSX, 'G', 2, data.abonos.length + 1);
    formatearColumnaMoneda(wsAbonos, XLSX, 'H', 2, data.abonos.length + 1);
  }
  XLSX.utils.book_append_sheet(wb, wsAbonos, 'Abonos');

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await guardarBlob(blob, `ventas_${slug(data.nombre)}_${fechaHoy()}.xlsx`);
};

export const exportarVentasGlobal = async (
  resumen: ResumenGlobalVentas,
  festivales: VentasFestival[],
): Promise<void> => {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();

  const resumenRows: (string | number)[][] = [
    ['KPI', 'Valor'],
    ['Recaudación neta (€)', resumen.totalRecaudado],
    ['Reembolsado (€)', resumen.totalReembolsado],
    ['Facturación bruta (€)', resumen.totalBruto],
    ['Abonos vendidos', resumen.totalAbonosVendidos],
    ['Abonos reembolsados', resumen.totalAbonosReembolsados],
    ['Entradas generadas', resumen.totalEntradasGeneradas],
  ];
  const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
  aplicarAnchos(wsResumen, [28, 22]);
  formatearColumnaMoneda(wsResumen, XLSX, 'B', 2, 4);
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen global');

  const porFestivalRows: (string | number)[][] = [
    [
      'Festival',
      'Estado',
      'Fecha inicio',
      'Fecha fin',
      'Aforo',
      'Ocupación (%)',
      'Vendidos',
      'Reembolsados',
      'Recaudación neta (€)',
      'Reembolsado (€)',
      'Facturación bruta (€)',
    ],
    ...festivales.map((f) => [
      f.nombre,
      f.estado,
      f.fecha_ini,
      f.fecha_fin,
      f.aforo,
      f.porcentajeOcupacion,
      f.totalAbonosVendidos,
      f.totalAbonosReembolsados,
      f.totalRecaudado,
      f.totalReembolsado,
      f.totalBruto,
    ]),
  ];
  const wsFest = XLSX.utils.aoa_to_sheet(porFestivalRows);
  aplicarAnchos(wsFest, [26, 12, 14, 14, 10, 14, 12, 14, 20, 18, 20]);
  if (festivales.length > 0) {
    formatearColumnaMoneda(wsFest, XLSX, 'I', 2, festivales.length + 1);
    formatearColumnaMoneda(wsFest, XLSX, 'J', 2, festivales.length + 1);
    formatearColumnaMoneda(wsFest, XLSX, 'K', 2, festivales.length + 1);
  }
  XLSX.utils.book_append_sheet(wb, wsFest, 'Por festival');

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await guardarBlob(blob, `informe-global_${fechaHoy()}.xlsx`);
};
