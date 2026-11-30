# Navitia (redes de transporte francesas)

Siga las próximas salidas y las incidencias de la mayoría de las redes urbanas y regionales francesas mediante la API de [Navitia](https://www.navitia.io).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Navitia (transports français)** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Cree una cuenta gratuita en [navitia.io](https://www.navitia.io/register) y copie su **clave de API**.
2. Elija la **cobertura** de su red (`sncf`, `fr-idf` para Île-de-France, `fr-se`...).
3. Enumere las **paradas** a seguir, separadas por comas o saltos de línea (por ejemplo `stop_area:SNCF:87271007|Gare de Lyon`). El `|Nombre` opcional da nombre al dispositivo. Encuentre los identificadores con la búsqueda `places` de Navitia.
4. Guarde y use **Probar la conexión con Navitia**. El intervalo de actualización es de un minuto como mínimo.

## Uso

Cada parada se convierte en un dispositivo, encontrado por el escaneo de Gladys, con: minutos hasta la próxima salida y la siguiente, un resumen de texto de las próximas salidas (línea, dirección) y las incidencias activas. Úselos en paneles y escenas, junto con los disparadores, acciones y el widget descritos abajo.

## Escenas y paneles

### Disparadores de escena

Cada uno puede limitarse a una parada (campo **Parada**). Si se deja vacío, cualquier parada inicia la escena.

- **Salidas actualizadas**: tras cada lectura de una parada (según el intervalo de actualización). Variables: nombre de la parada, próxima línea, próximo destino, minutos hasta la próxima salida y la siguiente, resumen de las próximas salidas, número de incidencias.
- **Nueva incidencia**: aparece una incidencia en las próximas salidas de una parada. Filtro opcional por **efecto** (sin servicio, servicio reducido, retrasos importantes, desvío...). Variables: nombre de la parada, mensaje, efecto, líneas afectadas, número de incidencias activas.
- **Incidencia terminada**: una incidencia deja de afectar a la parada. Mismas variables.
- **Parada inaccesible**: Navitia ya no puede leerse para una parada (clave rechazada, servicio no disponible...). Una vez por avería, de nuevo tras la recuperación. Variables: nombre de la parada, error.

Las incidencias ya en curso al arrancar la integración sirven de referencia: no activan **Nueva incidencia**.

### Acciones de escena

- **Obtener las próximas salidas**: lee una parada en el acto (una **línea** opcional, tal como se muestra, p. ej. `B`) y actualiza su dispositivo. Las acciones siguientes reciben el nombre de la parada, la línea, el destino, los minutos hasta la próxima salida y la siguiente (vacíos si no hay), el resumen de las salidas, las incidencias y su número. Por ejemplo: «El próximo RER {{line}} sale en {{minutes}} minutos».
- **Actualizar todas las paradas**: lee en el acto todas las paradas configuradas. Salidas: paradas leídas, paradas con error, número de incidencias.

Estas acciones no activan ningún disparador de la integración, para que una escena no pueda entrar en bucle.

### Widget del panel

El widget **Próximas salidas** muestra, para la parada elegida: los minutos hasta las dos próximas salidas, la lista de las próximas salidas (línea, destino, minutos), las incidencias activas y un botón **Actualizar**. Ajustes: parada, línea opcional, número de salidas mostradas (1 a 8).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
