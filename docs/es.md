# Navitia (redes de transporte francesas)

Siga las próximas salidas y las incidencias de la mayoría de las redes urbanas y regionales francesas mediante la API de [Navitia](https://www.navitia.io).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Navitia (réseaux de transport français)** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Cree una cuenta gratuita en [navitia.io](https://www.navitia.io/register) y copie su **clave de API**.
2. Elija la **cobertura** de su red (`sncf`, `fr-idf` para Île-de-France, `fr-se`...).
3. Enumere las **paradas** a seguir, separadas por comas o saltos de línea (por ejemplo `stop_area:SNCF:87271007|Gare de Lyon`). El `|Nombre` opcional da nombre al dispositivo. Encuentre los identificadores con la búsqueda `places` de Navitia.
4. Guarde y use **Probar la conexión con Navitia**. El intervalo de actualización es de un minuto como mínimo.

## Uso

Cada parada se convierte en un dispositivo, encontrado por el escaneo de Gladys, con: minutos hasta la próxima salida y la siguiente, un resumen de texto de las próximas salidas (línea, dirección) y las incidencias activas. Úselos en paneles y escenas.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
