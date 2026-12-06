/* tema antes del primer pintado (evita el destello): claro por defecto; oscuro solo si la persona lo eligió */
var t = "light";
try { t = localStorage.getItem("criptico:tema") || t; } catch (e) { /* sin almacenamiento */ }
document.documentElement.dataset.theme = t;
var barra = document.querySelector('meta[name="theme-color"]');
if (barra) barra.content = t === "dark" ? "#1c1c1c" : "#f3f3f1";
