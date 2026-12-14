// Default categories, loaded only the first time the app opens.
// Format: "Category: sub, sub, sub". A line without ":" is a category with no subcategories.
// After the first run, categories live in the phone's database and are edited from Ajustes → Categorías.
window.DEFAULT_CATEGORIES = {
  expense: `
Vivienda: Alquiler, Utilities, Móvil, Internet, Mantenimiento, Limpieza, Reparaciones, Seguro, Impuestos, AC Cleaning, Comunidad
Consumibles: Supermercado, Higiene, Hijo 1 consumibles, Hijo 2 consumibles, Otros consumibles
F&B: Restaurantes, Hawker/kopitiam, Delivery, Bares y copas, Café y té, Comida Oficina
Transporte: MRT/bus, Grab/taxi, Coche/gasolina, Seguro
Salud: Seguro médico, Médico/dentista, Farmacia, Gimnasio y deporte, Urgencias, Check-up, Embarazo
Discrecionales: Ropa, Cuidado personal, Peluquería
Ocio: Suscripciones, Videojuegos, Actividades Familia, Cine, Otros entretenimiento
Viajes: Vuelos, Alojamiento, Transporte, Actividades
Business trips: Hotels, Per diem
Educación: Hijo 1 Guardería, Hijo 2 Guardería, Excursiones, Otros gastos educación
Impuestos: Impuesto sobre la renta (IRAS), Otros
Regalos: Pareja, Hijo 1, Hijo 2, Otros
Otros: Muebles, Electrónica, Otros
`,
  income: `
Salario: Nómina, Bonus, Awards, Reembolsos, Per Diem
Alquiler
Ingresos Financieros: Dividendos, Ganancias de capital, Intereses
Otros
`,
};
