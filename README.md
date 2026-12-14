# Finanzas

App personal de gastos e ingresos (PWA). Funciona offline y guarda todos los datos **solo en el móvil** (IndexedDB). En este repo está solo el código, nunca tus datos.

## Usarla

1. Abre la URL de GitHub Pages en el móvil.
2. iPhone: Compartir → *Añadir a pantalla de inicio*. Así iOS no borra los datos.
3. Haz copias de vez en cuando: Ajustes → Exportar copia.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única |
| `app.js` | Pantallas y lógica |
| `db.js` | Base de datos local (esquema y copias de seguridad) |
| `categories.js` | Categorías por defecto (solo se cargan la primera vez) |
| `app.css` | Estilos (modo claro y oscuro) |
| `sw.js` | Modo offline. **Sube `VERSION` en cada cambio** para que el móvil se actualice |

## Moneda base

Los importes se guardan siempre en su moneda original. La conversión a la moneda base (SGD, EUR…) se hace al mostrar, con el tipo de cambio de la fecha de cada movimiento. Por eso se puede cambiar la moneda base sin distorsionar el histórico.

## Plan v1.0

- [x] **Paso 1**: esqueleto PWA, base de datos local, ajustes de moneda, categorías editables, copia de seguridad JSON
- [x] **Paso 2**: Entrada: formulario de gastos e ingresos, lista, editar y borrar
- [x] **Paso 3**: Multimoneda: tipos de cambio del BCE (frankfurter.app) con corrección manual
- [x] **Paso 4**: Análisis: desglose por categoría, serie temporal, ingresos vs gastos
- [x] **Extra**: importador de Money Lover (Ajustes → Importar de Money Lover)
- [x] **Paso 5**: Presupuesto por partidas (bottom-up): cada partida con su importe, cuándo se repite y si es fija o variable; seguimiento al ritmo del mes; deshacer y rehacer; plan de 12 meses
- [x] **Paso 6**: Evaluación: semana, mes y año frente a lo previsto (pagos en su día, resto repartido por días), desviaciones por categoría, gastos e ingresos inesperados
- [ ] **Paso 7**: Exportar e importar CSV

**v2.0:** patrimonio neto, inversiones y benchmark contra índices.

- [x] **Paso 2a**: Patrimonio: cuentas (cash, inversión, inmueble), valor a fin de mes en su moneda, evolución, reparto y de dónde viene cada cambio (dinero nuevo, mercado, divisa)
- [x] **Paso 2a.1**: importar el histórico mensual de patrimonio desde Excel; vivienda revalorizada con el IPC de España (INE, `ipc-es.json`, actualizado cada mes por `.github/workflows/ipc-es.yml`)
- [ ] **Paso 2b**: posiciones y operaciones por cuenta, importadores (IBKR, Endowus, Moomoo, Renta4) y precios
- [ ] **Paso 2c**: benchmarks (S&P 500, Nasdaq 100, IBEX 35, DAX, Euro Stoxx 50, MSCI World, STI, oro) y comparativas
